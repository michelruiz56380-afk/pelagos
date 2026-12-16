import {createLens} from './lens'
import * as T from 'three'
import {createAnimal} from './fauna'
import {createReef} from './reef'
import {shoals} from './shoals'
import {createWater} from './water'
import {seabed} from './seabed'

const {sin,cos,abs,sqrt,min,max}=Math
const clamp=T.MathUtils.clamp
const floorY=(x,z)=>-5.3+.38*sin(.52*x+sin(z*.66))+.42*cos(.43*z+x*.07)+.1*sin(1.7*x)*cos(z*2)+min(1.8,x*x*.017)
function bubbles(scene){
  let a=new Float32Array(4000*3)
  for(let i=0;i<a.length;i++)a[i]=(Math.random()-.5)*(i%3===1?17:64)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(a,3))
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{t:{value:0}},vertexShader:`
  uniform float t; varying float alpha;
  void main(){
    vec3 p=position;
    p.y=mod(p.y+8.+t*(.019+.005*sin(p.x*24.)),17.)-8.;p.x+=.28*sin(p.z+t*.43);
    vec4 v=modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*v;
    gl_PointSize=clamp(10./-v.z,1.,6.);
    alpha=(1.-smoothstep(4.,21.,-v.z))*.39*(.6+.4*sin(p.x*22.+t));
  }`,fragmentShader:`varying float alpha; void main(){gl_FragColor=vec4(.54,.91,1.,alpha*(1.-smoothstep(.07,.5,length(gl_PointCoord-.5))));}`})
  scene.add(new T.Points(g,m))
  return t=>m.uniforms.t.value=t
}
export function makeOcean(renderer,site,kit,lite=false){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(60,1,.06,110)
  const reef=createReef(site,floorY,lite)
  const sand=seabed(site,floorY,reef.userData.obstacles,lite)
  const hero=createAnimal(['turtle','manta','shark'][site])
  scene.add(sand,reef,hero)
  const swarm=shoals(scene,site),dust=bubbles(scene)
  const water=createWater(scene,renderer,site,lite)
  const lens=createLens(renderer,camera,lite)
  // Follow the subject until the diver takes manual control.
  let t=0,yaw=0,pitch=0,follow=true,zoom=1,keys={},axis=[0,0],height=0
  const forward=new T.Vector3(),right=new T.Vector3(),focus=new T.Vector3(),tmp=new T.Vector3()
  camera.rotation.order='YXZ'
  function render(time){
    t=time
    const speed=[.151,.13,.166][site],a=t*speed-[.82,1.16,.47][site]
    const r=[2.18,2.4,2.73][site],d=[2.3,3,3.8][site]
    hero.position.set(-sin(a)*r,[.45,1.58,1.26][site]+sin(t*.72)*.32,d*(cos(a)-1)+1.4)
    hero.rotation.set(-.1*sin(t),Math.atan2(d*sin(a),-r*cos(a)),.068*cos(t*.7),'YXZ')
    hero.userData.animate(t+(site===0?.73:.55));reef.userData.animate(t);swarm(t);dust(t)
    if(follow){
      const offset=[2.55,4.25,4.35][site]*max(.98,1.29/camera.aspect)
      const drift=.3*sin(t*.38)
      camera.position.set(hero.position.x*.65+.12*cos(a)+drift,
        [.40,.07,1.22][site]+.24*cos(t*.57),hero.position.z+offset+.16*sin(.49*t))
      focus.copy(hero.position);focus.y+=.038;focus.x-=.12*cos(a)
      camera.lookAt(focus)
      yaw=camera.rotation.y;pitch=camera.rotation.x
    }
    water.update(camera,t)
    lens.render(scene,hero.position,follow)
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
      water.dispose()
      lens.dispose()
      renderer.renderLists.dispose()
    }
  }
}
