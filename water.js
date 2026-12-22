import * as T from 'three'
import surfaceURL from './assets/surface.jpg'
import limestoneURL from './assets/limestone.jpg'

// Decode embedded images before the first frame, even when playing from file://.
let images
export async function loadWater(){
  if(!images) images=[surfaceURL,limestoneURL].map(url=>{
    const img=new Image()
    img.src=url
    return img
  })
  await Promise.all(images.map(img=>img.decode()))
}
function texture(image) {
  const tex=new T.Texture(image)
  tex.wrapS=tex.wrapT=T.MirroredRepeatWrapping
  tex.needsUpdate=true
  return tex
}

const {sin,cos,PI,min}=Math
function makeTexture(){
  // Project a periodic field of refracted rays onto the sandy bottom.
  const n=512,p=new Float32Array(n*n),data=new Uint8Array(n*n*4)
  for(let y=0;y<n*3;y++)for(let x=0;x<n*3;x++){
    let u=x*2*PI/(n*3),v=y*2*PI/(n*3)
    let X=x/3+9*sin(7*u+3*cos(4*v))+7*sin(11*u-2*v)+5*cos(14*v+3*u)+3*sin(24*u+13*v)
    let Y=y/3+12*cos(5*v+3*sin(5*u))+7*cos(9*v+2*u)+4*sin(12*u+4*v)+3*sin(24*v+13*u)
    p[(Math.floor(X)&511)+(Math.floor(Y)&511)*n]++
  }
  let seed=365
  const rnd=()=>(seed=Math.imul(seed,48271)>>>0)/4294967296
  for(let i=0;i<p.length;i++){
    let f=(j)=>p[(j+p.length)%p.length]
    data[i*4]=min(255,1.36*(4*p[i]+f(i-1)+f(i+1)+f(i-n)+f(i+n)))
    data[i*4+1]=rnd()*255
    data[i*4+2]=rnd()*255
    data[i*4+3]=255
  }
  const m=new T.DataTexture(data,n,n)
  m.wrapS=m.wrapT=T.RepeatWrapping;m.magFilter=T.LinearFilter;m.minFilter=T.LinearMipMapLinearFilter;m.generateMipmaps=true;m.needsUpdate=true
  return m
}
// The sky takes its radiance from a panoramic environment. A separate
// world-space wave field at the air/water boundary modulates specular light.
const optics=`
uniform float clockTime;
uniform sampler2D pattern, horizon;
uniform vec3 tint;
uniform float extinction, surfaceLevel;
varying vec3 wp;
float caustic(vec2 uv) {
  float t=clockTime;
  vec2 warp=texture2D(pattern,uv*.024+vec2(.0006*t,0.)).gb-.5;
  uv+=warp*.014;
  float a=texture2D(pattern,uv+vec2(t*.012,t*.007)).r;
  float b=texture2D(pattern,uv.yx*1.14-vec2(-.008*t,.014*t)).r;
  return a*b*1.45+.36*(a+b);
}
const vec3 lightAxis=vec3(.39,.57,-.72);
vec3 water(vec3 d){
  float t=clockTime;
  float y=clamp(d.y,-1.,1.);
  float a=atan(d.x,-d.z)*.15915494;
  float v=.425+.522*(1.-exp(-2.16*max(0.,y)))+.46*min(0.,y);
  vec2 uv=vec2(.514+a,v);
  // Hide the panorama seam on the anti-solar side, including at the pole.
  vec3 env=texture2D(horizon,uv).rgb;
  float fade=max(smoothstep(.419,.50,abs(a)),smoothstep(.88,1.,abs(y)));
  vec3 distant=mix(vec3(.002,.047,.125),vec3(.022,.295,.496),smoothstep(-.75,.15,y));
  env=mix(env,distant+vec3(.19,.28,.29)*smoothstep(.25,1.,y),fade);
  float glare=max(0.,dot(d,normalize(lightAxis)));
  float rays=0.;
  if(y>-.3){
    vec2 p=d.xz*(9.-cameraPosition.y)/max(.08,y);
    vec2 w=p*.081;
    vec2 n=texture2D(pattern,w*.071+vec2(.001,-.003)*t).gb-.5;
    float ripple=caustic(w+vec2(.032,.01)*t);
    float wave=.7*sin(dot(p,vec2(4.2,2.1))+3.1*t+n.x)+
       .3*cos(dot(p,vec2(1.7,-8.2))-4.63*t+2.*n.y);
    float spec=smoothstep(.23,.8,y)*smoothstep(.17,.95,env.g);
    env+=spec*(vec3(.22,.255,.24)*wave+vec3(.45,.5,.5)*(ripple-.24));
    // Optical depth through moving bands of sunlight projected from above.
    vec2 q=(d.xz-vec2(.39,-.72))/(1.29-y);
    vec2 beam=texture2D(pattern,vec2(.075*q.x+.017*q.y+.00061*t,.006*q.y+.024)).gb;
    rays=smoothstep(-.30,.45,y)*pow(glare,4.)*(.015+.102*beam.x+.081*beam.y);
  }
  float depth=exp(clamp(cameraPosition.y,-6.,7.)*.044);
  env*=mix(tint,vec3(1.),smoothstep(.5,1.,env.g));
  env+=vec3(.60,.82,.92)*(rays+.065*pow(glare,18.));
  return env*depth*.958*surfaceLevel;
}
vec3 glass(vec3 c,vec3 d){
  float axis=max(0.,-dot(d,vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z)));
  float lens=.78+.22*smoothstep(.44,.996,axis);
  float grain=fract(52.982*fract(dot(vec2(.06711056,.00583715),gl_FragCoord.xy)));
  return c*lens+(grain-.5)*.010;
}`

// Wavelength-dependent attenuation between the subject and the lens.
// Use the same radiance at infinity on all terrain, animals and the sky.
const attenuation=`
  vec3 ray=wp-cameraPosition;
  float metres=length(ray);
  vec3 sight=ray/max(metres,.001);
  vec3 haze=water(sight);
  // Close range is lit by the diver's housing, distant water stays blue.

  float density=extinction*metres;
  vec3 tr=exp(-vec3(.082,.036,.023)*density -vec3(.069,.034,.015));
  vec3 filtered=gl_FragColor.rgb*min(vec3(1.),tr);
  float scatter=1.-exp(-density*(.018+.0041*density));
  vec3 veil=mix(haze,vec3(.01,.268,.42)*tint*surfaceLevel,.49*(1.-scatter));
  filtered=filtered*(1.-.91*scatter)+veil*scatter;
  filtered=mix(filtered,haze,smoothstep(9.,22.,density));
  gl_FragColor.rgb=glass(filtered,sight);
`
const lighting=`
  vec3 wn=inverseTransformDirection(normal,viewMatrix);
  vec2 projection=(wp.xz-wp.y*vec2(.34,-.5))*.15;
  float ca=caustic(projection);
  float incidence=max(0.,dot(wn,normalize(vec3(.34,1.,-.50))));
  float ripple=max(-.19,ca-.31);
  float power=clamp(.72+.057*wp.y,.22,1.);
  outgoingLight*=vec3(.96,1.,1.)+vec3(1.92,1.84,1.67)*ripple*incidence*power;
  // Grazing reflection of skylight on curved, wet surfaces.
  float fres=pow(clamp(1.-dot(normal,normalize(vViewPosition)),0.,1.),4.);
  outgoingLight+=surfaceLevel*fres*max(.0,.38+wn.y*.62)*vec3(.057,.114,.135)*(1.12-roughnessFactor);
  float deep=max(0.,-wp.y);
  outgoingLight*=exp(-deep*vec3(.083,.047,.034));
  // Soft shoulder retains texture in bright caustics.
  vec3 high=max(outgoingLight-.54,0.);
  outgoingLight=min(outgoingLight,vec3(.54))+high/(1.+high*1.84);
  #include <opaque_fragment>
`
export function rockTexture(lite){
  const stone=texture(images[1])
  stone.colorSpace=T.SRGBColorSpace
  stone.anisotropy=lite?1:2
  return stone
}

export function createWater(scene,renderer,profile,lite,stone) {
  const {tint,extinction,lamp:lampPower,surface=1,sun:sunPower=1,ambient=1}=profile
  const horizon=texture(images[0])
  const uniforms={
    clockTime:{value:0},pattern:{value:makeTexture()},horizon:{value:horizon},
    tint:{value:new T.Vector3(...tint)},surfaceLevel:{value:surface},
    extinction:{value:extinction}
  }
  const sky=new T.Mesh(new T.SphereGeometry(82,40,25),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms,
    vertexShader:`varying vec3 wp;void main(){wp=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:optics+`void main(){vec3 d=normalize(wp);gl_FragColor=vec4(glass(water(d),d),1.);}`
  }))
  sky.renderOrder=10
  scene.add(sky)
  const sun=new T.DirectionalLight(0xfff4dd,3.68*sunPower)
  sun.position.set(6.8,20,-10)
  sun.castShadow=true
  const span=lite?12:15
  const shadow=sun.shadow
  Object.assign(shadow.camera,{left:-span,right:span,top:span,bottom:-span,near:1,far:48})
  shadow.camera.updateProjectionMatrix()
  shadow.mapSize.setScalar(lite?768:2048)
  shadow.autoUpdate=!lite
  shadow.needsUpdate=true
  shadow.bias=-.00022
  shadow.normalBias=.018
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=lite?T.BasicShadowMap:T.PCFSoftShadowMap
  const fill=new T.DirectionalLight(0xffefd6,1.42*ambient)
  fill.position.set(-5,5,4)
  const lamp=new T.PointLight(0xffedd5,0,9,1.95)
  scene.add(sun,fill,lamp,new T.HemisphereLight(0xa6d7fd,0x78a9c1,.87*ambient))
  const materials=new Set()
  scene.traverse(obj=>{
    const m=obj.material
    if(!m?.isMeshStandardMaterial)return
    obj.receiveShadow=true
    obj.castShadow=!obj.userData.noShadow && obj.name!=='sand' && (obj.isInstancedMesh?!obj.geometry.attributes.stroke:!lite)
    if(materials.has(m))return
    materials.add(m)
    if(m.name==='limestone'){
      m.map=stone
      m.bumpMap=stone
      m.bumpScale=.035
      m.color.setScalar(1.86)
    }
    if(lite && obj.isInstancedMesh)m.bumpMap=null
    const previous=m.onBeforeCompile
    m.onBeforeCompile=function(shader,gl){
      previous.call(this,shader,gl)
      Object.assign(shader.uniforms,uniforms)
      shader.vertexShader='varying vec3 wp;\n'+shader.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        vec4 pt=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          pt=instanceMatrix*pt;
        #endif
        wp=(modelMatrix*pt).xyz;
      `)
      shader.fragmentShader=optics+'\n'+shader.fragmentShader
        .replace('#include <colorspace_fragment>', 'gl_FragColor=sRGBTransferOETF(gl_FragColor);')
        .replace('#include <opaque_fragment>',lighting)
        .replace('#include <fog_fragment>',lite
          ? attenuation.replace('vec3 haze=water(sight);',
            'vec3 haze=mix(vec3(.002,.05,.15),vec3(.034,.32,.50),smoothstep(-.68,.22,sight.y))*tint*surfaceLevel;')
          : attenuation)
    }
  })
  return {
    update(camera,t){
      uniforms.clockTime.value=t
      sky.position.copy(camera.position)
      lamp.position.set(-.42,.45,.05).applyQuaternion(camera.quaternion).add(camera.position)
      lamp.intensity=lampPower
    },
    dispose(){
      shadow.dispose()
      uniforms.pattern.value.dispose()
      stone.dispose()
      horizon.dispose()
    }
  }
}
