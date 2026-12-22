import * as T from 'three'
import {seabed} from './seabed'
import shark from './shark'
import manta from './manta'
import {seeded,rubble,shaft} from './terrain'

const {sin,cos,atan2,PI,min,max,abs}=Math
const vec=(...a)=>new T.Vector3(...a)

export function fakarava(scene,lite,stone) {
  const rand=seeded(281)
  const floor=(x,z)=>-4.9+.38*sin(.6*x+.31*z)+.27*sin(z*1.14)+min(3,.014*x*x)
  scene.add(seabed(2,floor,[],lite))
  rubble(scene,stone,rand,lite?560:1320,()=>{
    const x=rand()*42-21,z=rand()*38-25
    const r=(.04+rand()**3)*min(1.7,.13+.14*abs(x))
    return [x,floor(x,z),z,r,r*.56,r*.85,rand()>.55?0xf0dcbb:0xe1e2c6,1.3]
  })
  const hero=shark()
  hero.scale.setScalar(.81)
  scene.add(hero)
  // Stagger the swim cycles of three instanced schools. Fast water at the
  // centre of the pass, slower currents along the margins.
  const groups=[]
  for(let lane=0;lane<3;lane++){
    const count=lite?15:23,model=shark(true),body=model.children[0]
    const school=new T.InstancedMesh(body.geometry,body.material,count)
    school.frustumCulled=false
    const fish=Array.from({length:count},(_,i)=>({
      x:((i+rand()*.84)/count)*50,y:rand()*8-2.6,
      z:-4.3-5.3*lane-rand()*5,phase:rand()*PI*2,size:.43+rand()*.25
    }))
    groups.push({school,model,fish,lane})
    scene.add(school)
  }
  const obj=new T.Object3D()
  function update(t){
    const a=t*.133-.35
    hero.position.set(6.6*sin(a),.44+.42*sin(t*.71),-3.1+4.1*cos(a))
    hero.rotation.set(.05*sin(t*.8),atan2(4.1*sin(a),6.6*cos(a)),.067*cos(.71*t),'YXZ')
    hero.userData.animate(t)
    for(const {school,model,fish,lane} of groups){
      model.userData.animate(t*(.95+.07*lane)+2.32*lane)
      for(let i=0;i<fish.length;i++){
        const f=fish[i],v=.74-.11*lane,b=f.phase+t*.24
        obj.position.set((f.x+v*t)%50-25,f.y+.26*cos(b),f.z+.64*sin(b))
        obj.rotation.set(.02*sin(t),-.19*cos(b),-.072*sin(b),'YXZ')
        obj.scale.setScalar(f.size)
        obj.updateMatrix()
        school.setMatrixAt(i,obj.matrix)
      }
      school.instanceMatrix.needsUpdate=true
    }
  }
  function camera(t,eye,target,aspect){
    eye.copy(hero.position)
    eye.z+=3.8*max(1,1.07/aspect)
    eye.x+=1.34+.87*sin(.31*t)
    eye.y-=.53+.43*sin(t*.33)
    target.copy(hero.position)
    target.x+=.26*cos(t*.133)
    target.y+=.19
  }
  return {floor,focus:hero.position,update,camera}
}

export function kona(scene,lite,stone) {
  const rand=seeded(901)
  const floor=(x,z)=>-4.9+.25*cos(z)+.27*sin(x-.13*z)+min(2,.013*(x*x+z*z))
  scene.add(seabed(0,floor,[],lite))
  rubble(scene,stone,rand,lite?440:920,()=>{
    const x=rand()*28-14,z=rand()*26-15,r=.06+rand()**3*min(1.4,.15+.1*abs(x))
    return [x,floor(x,z),z,r,r*.59,r*.89,0x765d51,1.3]
  })
  const beams=[]
  const particles=[]
  for(const [x,z,r] of [[-.35,-.3,1],[4,-4,.64],[-4.5,-3,.72]]){
    const y=floor(x,z)+.44
    const lamp=new T.PointLight(0xbdeeff,146*r,11,1.96)
    lamp.position.set(x,y+.66,z)
    scene.add(lamp)
    const head=new T.Mesh(new T.CylinderGeometry(.28,.33,.68,24),
      new T.MeshStandardMaterial({color:0x101920,roughness:.25,metalness:.6}))
    const disc=new T.Mesh(new T.CircleGeometry(.242,24),new T.MeshBasicMaterial({color:0xd9fbff}))
    head.position.set(x,y,z)
    disc.rotation.x=-PI/2
    disc.position.set(x,y+.348,z)
    scene.add(head,disc)
    for(const w of [1,.46,.21]){
      beams.push(shaft(scene,vec(x,y+.38,z),vec(x*.74,7,z),.23,5*w,0x78dfff,.126*r))
    }
    for(let i=0;i<1450;i++){
      const h=rand()*7,a=rand()*2*PI,d=rand()**.48*(.3+h*.36)
      particles.push(x+cos(a)*d,y+.45+h,z+sin(a)*d)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(particles,3))
  const plankton=new T.Points(geo,new T.PointsMaterial({size:.016,color:0xbbfaff,
    transparent:true,depthWrite:false,opacity:.53,blending:T.AdditiveBlending}))
  scene.add(plankton)
  const hero=manta(),other=manta()
  other.scale.setScalar(.76)
  scene.add(hero,other)
  function update(t){
    for(const beam of beams)beam(t)
    plankton.position.set(.13*sin(.57*t),.17*sin(.45*t),.17*cos(.28*t))
    const a=t*.255+.29
    hero.position.set(2.77*cos(a),.14+.6*cos(a*2),2*sin(a)-1.34)
    hero.rotation.set(.36+.24*cos(a),atan2(-2*cos(a),-2.77*sin(a)),-.26*sin(2*a),'YXZ')
    hero.userData.animate(t+.17)
    other.position.set(-4.6*sin(a),1.85+cos(a),-6+1.79*cos(a))
    other.rotation.set(.15,atan2(1.79*sin(a),-4.6*cos(a)),.15*sin(t*.67),'YXZ')
    other.userData.animate(t+.8)
  }
  function camera(t,eye,target,aspect){
    const d=max(1,.93/aspect)
    eye.set(.57*hero.position.x+.4*sin(.4*t),-1.96+.34*cos(t*.33),hero.position.z+4.6*d)
    target.copy(hero.position)
    target.y-=.46
  }
  return {floor,focus:hero.position,update,camera}
}
