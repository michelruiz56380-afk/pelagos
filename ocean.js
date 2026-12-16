import * as T from 'three'
import {createAnimal} from './fauna'
import {createReef} from './reef'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const {sin,cos,PI,abs,sqrt,min,max}=Math
const clamp=T.MathUtils.clamp
const floorY=(x,z)=>-5.3+.38*sin(.52*x+sin(z*.66))+.42*cos(.43*z+x*.07)+.1*sin(1.7*x)*cos(z*2)+min(1.8,x*x*.017)
function makeTexture(){
  // Project a periodic field of refracted rays onto the sandy bottom.
  const n=512,p=new Float32Array(n*n),data=new Uint8Array(n*n*4)
  for(let y=0;y<n*3;y++)for(let x=0;x<n*3;x++){
    let u=x*2*PI/(n*3),v=y*2*PI/(n*3)
    let X=x/3+9*sin(7*u+3*cos(4*v))+7*sin(11*u-2*v)+5*cos(14*v+3*u)+3*sin(24*u+13*v)
    let Y=y/3+12*cos(5*v+3*sin(5*u))+7*cos(9*v+2*u)+4*sin(12*u+4*v)+3*sin(24*v+13*u)
    p[(Math.floor(X)&511)+(Math.floor(Y)&511)*n]++
  }
  for(let i=0;i<p.length;i++){
    let f=(j)=>p[(j+p.length)%p.length]
    data[i*4]=min(255,1.36*(4*p[i]+f(i-1)+f(i+1)+f(i-n)+f(i+n)))
    data[i*4+1]=Math.random()*255
    data[i*4+2]=Math.random()*255
    data[i*4+3]=255
  }
  const m=new T.DataTexture(data,n,n)
  m.wrapS=m.wrapT=T.RepeatWrapping;m.magFilter=T.LinearFilter;m.minFilter=T.LinearMipMapLinearFilter;m.generateMipmaps=true;m.needsUpdate=true
  return m
}
const glsl=`
uniform float clockTime;
uniform sampler2D pattern;
uniform vec3 deep,shallow;
varying vec3 wp;
float caustic(vec2 uv) {
  float t=clockTime*.12;
  vec2 warp=texture2D(pattern,uv*.076+vec2(.01*t,0.)).gb-.5;
  uv+=warp*.023;
  float a=texture2D(pattern,uv+vec2(t*.06,t*.04)).r;
  float b=texture2D(pattern,uv.yx*1.14-vec2(-.024*t,.075*t)).r;
  return a*b*1.7+.3*(a+b);
}
vec3 water(vec3 d){
  float l=smoothstep(-.48,.55,d.y);
  vec3 col=mix(deep,shallow,l*l);
  vec3 sun=normalize(vec3(.22,.51,-.89));
  float s=max(0.,dot(d,sun));
  float r=(d.x-.22)*.28/(.83-d.y*.86)+.15*d.y;
  float t=clockTime*.018;
  float rays=.46+.23*sin(36.*r+t*3.)+.18*sin(67.*r-t*2.)+.07*sin(147.*r+t*3.)+.06*sin(290.*r+t);
  col+=vec3(.025,.25,.24)*pow(s,4.)+vec3(.5,.4,.32)*pow(s,55.);
  col+=vec3(.45,.87,.94)*pow(s,3.)*pow(rays,2.)*(.28+.33*l);
  if(d.y>.08){
    vec2 uv=d.xz*(9.-cameraPosition.y)/d.y*.044;
    vec2 n=texture2D(pattern,uv*.049+vec2(0.,t*.03)).gb-.5;
    float w=caustic(uv*vec2(.83,1.1)+.07*n);
    vec3 surface=mix(deep,shallow,.16+w*.94)+vec3(.7,.94,1.)*pow(s,9.)*w;
    col=mix(col,surface,smoothstep(.15,.83,d.y)*.86);
  }
  return col;
}
`
function shoals(scene,site){
  const sections=[]
  const piece=(g,c)=>{g=g.index?g.toNonIndexed():g;g.deleteAttribute('uv');const colors=[],color=new T.Color(c);for(let i=0;i<g.attributes.position.count;i++) colors.push(...color.toArray());g.setAttribute('color',new T.Float32BufferAttribute(colors,3));sections.push(g)}
  piece(new T.SphereGeometry(1,9,6).scale(.36,.15,.074),0xfff9df)
  piece(new T.ConeGeometry(.154,.25,4).rotateZ(-PI/2).scale(1,1,.22).translate(-.38,0,0),0xffd75a)
  piece(new T.ConeGeometry(.087,.15,4).scale(1,1,.25).translate(-.06,.124,0),0xffda73)
  piece(new T.SphereGeometry(.027,5,4).scale(1,1,2.7).translate(.21,.036,0),0x07192c)
  const fish=new T.InstancedMesh(mergeGeometries(sections),new T.MeshStandardMaterial({vertexColors:true,roughness:.48}),187)
  const o=new T.Object3D(),prefs=[]
  for(let i=0;i<fish.count;i++){
    const group=i<54?0:i<95?1:i<151?2:3
    const color=group===1?0xff8521:group===3?0xffcd28:group===0?0xafdeed:0x688d9f
    fish.setColorAt(i,new T.Color(color).multiplyScalar(.64+Math.random()*.56))
    prefs.push([group,Math.random()*6.28,Math.random()-.5,Math.random()-.5,.49+Math.random()*.54])
  }
  scene.add(fish)
  return t=>{
    prefs.forEach(([g,a,b,c,k],i)=>{
      const h=t*[.101,.21,.069,.175][g]+a*.35
      const x=[12,2.8,16,3][g],z=[4,2.2,5,2.5][g]
      o.position.set([1,-5,0,5][g]+x*sin(h-1)+3*c,[2.8,-1.69,1.07,-1.52][g]+b*[3,1.8,4,2.4][g]+.27*sin(t*1.3+a),[-7,1,-14,0][g]+z*cos(h-1)+b+c*3)
      o.rotation.set(0,Math.atan2(z*sin(h-1),x*cos(h-1))+.18*sin(i+t*9),.12*cos(t*1.3+a))
      o.scale.setScalar(k*[1.16,.52,1.22,.63][g]);o.updateMatrix();fish.setMatrixAt(i,o.matrix)
    })
    fish.instanceMatrix.needsUpdate=true
  }
}
function bubbles(scene){
  let a=new Float32Array(4000*3)
  for(let i=0;i<a.length;i++)a[i]=(Math.random()-.5)*(i%3===1?17:64)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(a,3))
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{t:{value:0}},vertexShader:`
  uniform float t; varying float alpha;
  void main(){
    vec3 p=position;
    p.y=mod(p.y+8.+t*(.09+.05*sin(p.x*24.)),17.)-8.;p.x+=.28*sin(p.z+t*.43);
    vec4 v=modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*v;
    gl_PointSize=clamp(18./-v.z,1.,7.);
    alpha=(1.-smoothstep(4.,21.,-v.z))*.54*(.6+.4*sin(p.x*22.+t));
  }`,fragmentShader:`varying float alpha; void main(){gl_FragColor=vec4(.54,.91,1.,alpha*(1.-smoothstep(.07,.5,length(gl_PointCoord-.5))));}`})
  scene.add(new T.Points(g,m))
  return t=>m.uniforms.t.value=t
}
export function makeOcean(renderer,site,kit,lite=false){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(60,1,.06,110)
  const color=a=>new T.Vector3(...a[site])
  const uniforms={clockTime:{value:0},pattern:{value:makeTexture()},deep:{value:color([[.009,.122,.226],[.005,.161,.247],[.01,.087,.266]])},shallow:{value:color([[.04,.79,.87],[.053,.8,.76],[.065,.597,.88]])}}
  const sky=new T.Mesh(new T.SphereGeometry(82,40,25),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms,vertexShader:`
    varying vec3 wp;void main(){wp=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:glsl+`void main(){gl_FragColor=vec4(water(normalize(wp)),1.);}`}))
  sky.renderOrder=-10;scene.add(sky)
  const sun=new T.DirectionalLight(0xfff9d9,2.25)
  sun.position.set(5,12,4)
  const rim=new T.DirectionalLight(0x71dfff,1.13);rim.position.set(-5,5,-8)
  scene.add(sun,rim,new T.HemisphereLight(0xbdeeff,0x538793,1.55))
  const plane=new T.PlaneGeometry(104,104,lite?96:224,lite?96:224).rotateX(-PI/2),pos=plane.attributes.position
  for(let i=0;i<pos.count;i++)pos.setY(i,floorY(pos.getX(i),pos.getZ(i)))
  plane.computeVertexNormals()
  const sand=new T.Mesh(plane,new T.MeshStandardMaterial({color:[0xb6bda8,0xdbe2c8,0xe9e5d3][site]}))
  const reef=createReef(site,floorY,lite)
  const hero=createAnimal(['turtle','manta','shark'][site])
  scene.add(sand,reef,hero)
  const swarm=shoals(scene,site),dust=bubbles(scene)
  scene.traverse(obj=>{
    const m=obj.material
    if(!m||m.isShaderMaterial||m.transparent)return
    m.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,uniforms)
      shader.vertexShader='varying vec3 wp;\n'+shader.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        vec4 pt=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          pt=instanceMatrix*pt;
        #endif
        wp=(modelMatrix*pt).xyz;
      `)
      shader.fragmentShader=glsl+shader.fragmentShader.replace('#include <opaque_fragment>',`
        float w=caustic((wp.xz+wp.y*vec2(.35,.15))*.204);
        outgoingLight*=vec3(.86,.93,.95)+max(0.,w-.18)*vec3(1.5,1.56,1.37);
        if(wp.y<-3.5)outgoingLight*=.77+.22*sin(wp.x*.82+wp.z*.67+sin(wp.x));
        #include <opaque_fragment>
      `).replace('#include <fog_fragment>',`
        float dist=length(wp-cameraPosition);
        vec3 dir=normalize(wp-cameraPosition);
        float fog=1.-exp(-.0026*dist*dist-.007*dist);
        gl_FragColor.rgb*=vec3(exp(-dist*.026),1.,1.);
        gl_FragColor.rgb=mix(gl_FragColor.rgb,water(dir),fog);
      `)
    }
  })
  // Follow the subject until the diver takes manual control.
  let t=0,yaw=0,pitch=0,follow=true,zoom=1,keys={},axis=[0,0],height=0
  const forward=new T.Vector3(),right=new T.Vector3(),focus=new T.Vector3(),tmp=new T.Vector3()
  camera.rotation.order='YXZ'
  function render(time){
    t=time
    uniforms.clockTime.value=t
    const speed=[.202,.184,.236][site],a=t*speed-.83
    const r=[2.18,2.4,2.73][site],d=[2.3,3,3.8][site]
    hero.position.set(-sin(a)*r,[.45,1.58,1.26][site]+sin(t*.72)*.32,d*(cos(a)-1)+1.4)
    hero.rotation.set(-.1*sin(t),Math.atan2(d*sin(a),-r*cos(a)),.068*cos(t*.7),'YXZ')
    hero.userData.animate(t+.55);reef.userData.animate(t);swarm(t);dust(t)
    if(follow){
      const offset=[3.04,6.65,6.05][site]*max(.96,.88/camera.aspect)
      camera.position.set(hero.position.x*.48-1.12*cos(a),[.36,.06,1.28][site]+.45*cos(t*.57),hero.position.z+offset)
      focus.copy(hero.position);focus.y+=.015
      camera.lookAt(focus)
      yaw=camera.rotation.y;pitch=camera.rotation.x
    }
    sky.position.copy(camera.position)
    renderer.render(scene,camera)
  }
  function update(dt){
    const l=Number(!!(keys.KeyA||keys.KeyQ||keys.ArrowLeft)),r=Number(!!(keys.KeyD||keys.ArrowRight)),u=Number(!!(keys.KeyW||keys.KeyZ||keys.ArrowUp)),b=Number(!!(keys.KeyS||keys.ArrowDown))
    const dx=r-l+axis[0],dz=u-b+axis[1],dy=Number(!!keys.Space)-Number(!!(keys.ShiftLeft||keys.ShiftRight))+height
    if(dx||dz||dy)follow=false
    if(!follow){
      camera.rotation.set(pitch,yaw+sin(t*.57)*.004,0)
      camera.getWorldDirection(forward)
      right.crossVectors(forward,camera.up).normalize()
      const v=dt*(kit.fins?4:2.55)
      const p=camera.position
      p.addScaledVector(forward,dz*v).addScaledVector(right,dx*v)
      p.x=clamp(p.x,-29,29);p.z=clamp(p.z,-29,29)
      p.y=clamp(p.y+dy*v*.72,floorY(p.x,p.z)+1.26,6.7)
      // Let the diver glide along the coral ridges without passing inside them.
      for(const b of reef.userData.obstacles){
        const x=(p.x-b.x)/b.w,z=(p.z-b.z)/b.w,y=max(.01,(p.y-b.y)/b.h)
        const d=x*x+z*z+y*y
        if(d<1){
          const f=1/sqrt(d)
          p.x=b.x+x*b.w*f;p.z=b.z+z*b.w*f;p.y=min(6.7,b.y+y*b.h*f)
        }
      }
    }
    render(t+dt)
  }
  return {
    render,update,keys,axis,
    set height(x){height=x},get depth(){return 9-camera.position.y},
    get follow(){return follow},set follow(x){follow=x},
    turn(x,y){follow=false;yaw-=x*.004/zoom;pitch=clamp(pitch-y*.004/zoom,-1.48,1.48)},
    resize(w,h,z){zoom=z;camera.aspect=w/h;camera.zoom=z;camera.fov=kit.camera?53:61;camera.updateProjectionMatrix();renderer.setSize(w,h,false)},
    subject(){
      tmp.copy(hero.position).project(camera)
      return tmp.z<1&&tmp.z>0&&abs(tmp.x)<.86&&abs(tmp.y)<.86&&hero.position.distanceTo(camera.position)<15
    },
    dispose(){
      const mats=new Set()
      scene.traverse(o=>{o.geometry?.dispose();if(o.isInstancedMesh)o.dispose();if(o.material)mats.add(o.material)})
      mats.forEach(m=>{m.map?.dispose();m.dispose()})
      uniforms.pattern.value.dispose()
      renderer.renderLists.dispose()
    }
  }
}
