import * as T from 'three'

// One optical pass on the real depth buffer. The focus distance follows the
// subject during tracking and stays broad when the diver takes the controls.
export function createLens(renderer,camera,lite) {
  if(lite)return {render:scene=>renderer.render(scene,camera),dispose(){}}
  const size=new T.Vector2()
  const target=new T.WebGLRenderTarget(1,1,{
    depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType),
    samples:Math.min(matchMedia('(pointer: coarse)').matches?2:4,renderer.capabilities.maxSamples)
  })
  const uniforms={
    photo:{value:target.texture},zbuffer:{value:target.depthTexture},
    limits:{value:new T.Vector2(camera.near,camera.far)},
    stepUV:{value:new T.Vector2()},focus:{value:3},aperture:{value:1}
  }
  const lens=new T.ShaderMaterial({
    depthTest:false,depthWrite:false,uniforms,
    vertexShader:`
      varying vec2 coord;
      void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}
    `,
    fragmentShader:`
      varying vec2 coord;
      uniform sampler2D photo,zbuffer;
      uniform vec2 limits,stepUV;
      uniform float focus,aperture;

      float depthAt(vec2 uv) {
        float z=texture2D(zbuffer,uv).r;
        return limits.x*limits.y/(limits.y-z*(limits.y-limits.x));
      }
      void main(){
        float z=depthAt(coord);
        float blur=smoothstep(.15,.83,1.-focus/z)*aperture;
        blur+=smoothstep(1.05,2.1,focus/z)*aperture;
        float rnd=fract(52.982*fract(dot(vec2(.06711056,.00583715),gl_FragCoord.xy)));
        vec2 dir=vec2(cos(6.283*rnd),sin(6.283*rnd));
        vec3 center=texture2D(photo,coord).rgb;
        vec3 accum=center,bloom=vec3(0.);
        float weight=1.,contact=0.;
        for(int i=0;i<12;i++){
          float r=(float(i)+1.)/12.;
          vec2 off=stepUV*dir;
          vec2 uv=coord+off*sqrt(r)*(.19+blur*2.7);
          // Keep distant light off the sharply focused silhouette.
          float tap=depthAt(uv);
          float k=1.-.94*smoothstep(.22,.62,abs(z-tap));
          accum+=texture2D(photo,uv).rgb*k;
          weight+=k;
          vec2 around=coord+off*(2.+r*13.);
          vec3 halo=texture2D(photo,around).rgb;
          bloom+=max(vec3(0.),halo-.69)*(.98-.57*r);
          float dz=z-depthAt(around);
          contact+=smoothstep(.045,.15,dz)*(1.-smoothstep(.16,.88,dz));
          dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
        }
        vec3 c=accum/weight;
        c*=1.-.038*contact;
        c+=bloom*.044;
        // A small S-curve and sensor grain avoid flat, posterised gradients.
        c=mix(c,smoothstep(vec3(.016),vec3(.985),c),vec3(.24,.17,.14));
        c+=vec3(.004,.012,.022)+(rnd-.5)*.014;
        gl_FragColor=vec4(c,1.);
      }
    `
  })
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),lens)
  quad.frustumCulled=false
  const screen=new T.OrthographicCamera(-1,1,1,-1,0,1)
  return {
    render(scene,subject,tracking) {
      renderer.getDrawingBufferSize(size)
      if(size.x!==target.width||size.y!==target.height) {
        target.setSize(size.x,size.y)
        const unit=Math.max(size.x,size.y)/1520
        uniforms.stepUV.value.set(unit/size.x,unit/size.y)
      }
      uniforms.focus.value=tracking?camera.position.distanceTo(subject):2.4
      uniforms.aperture.value=tracking?.95:.27
      renderer.setRenderTarget(target)
      renderer.render(scene,camera)
      renderer.setRenderTarget(null)
      renderer.render(quad,screen)
    },
    dispose(){target.dispose();quad.geometry.dispose();lens.dispose()}
  }
}
