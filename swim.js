import {Raycaster,Vector3,MathUtils} from 'three'

const {atan2,cos,sin,hypot,min,max,exp,abs}=Math

// Match the tap to the last frame the diver actually saw. A hit is a
// fixed location, even when the fish that was there has swum away.
export function createSwim(scene,camera){
  const ray=new Raycaster()
  const solids=[]
  scene.traverseVisible(obj=>{
    // Skip suspended particles, shafts of light, fog and the sky sphere.
    if(obj.isMesh && obj.material.depthWrite && !obj.material.isShaderMaterial)solids.push(obj)
  })
  const goal=new Vector3(),point=new Vector3(),projected=new Vector3()
  const direction=new Vector3(),previous=new Vector3()
  let active=false,elapsed=0,stalled=0,initial=0
  const stop=()=>{active=false}

  function start(x,y){
    ray.setFromCamera({x,y},camera)
    ray.near=camera.near
    ray.far=25
    // Moving schools do not have a fixed bounding sphere.
    for(const obj of solids)if(obj.isInstancedMesh&&!obj.frustumCulled)obj.computeBoundingSphere()
    const hit=ray.intersectObjects(solids,false)[0]
    // Keep room for the mask at a reef or hull. In open water take one
    // short swim, so a tap on the horizon never sends us across the site.
    const distance=hit?max(0,hit.distance-1.1):5
    ray.ray.at(distance,goal)
    ray.ray.at(hit?hit.distance:distance+1.1,point)
    initial=distance
    elapsed=stalled=0
    active=true
  }

  function step(dt,speed,constrain){
    const p=camera.position
    elapsed+=dt
    const before=p.distanceTo(goal)
    const advance=min(speed*dt*(1-exp(-elapsed*6)),before*(1-exp(-dt*5)))
    if(advance>0){
      direction.subVectors(goal,p).normalize()
      // Substeps preserve the same hull and rock constraints on slow phones.
      const count=Math.ceil(advance/.16)
      for(let i=0;i<count;i++){
        previous.copy(p)
        p.addScaledVector(direction,advance/count)
        constrain(p,previous)
      }
    }
    const remaining=p.distanceTo(goal)
    if(advance>0)stalled=before-remaining<advance*.06?stalled+dt:0

    // Turn gradually, following the short way around the yaw discontinuity.
    direction.subVectors(point,p)
    const horizontal=hypot(direction.x,direction.z)
    const turn=atan2(-direction.x,-direction.z)-camera.rotation.y
    const tilt=MathUtils.clamp(atan2(direction.y,horizontal),-1.555,1.555)
    const blend=1-exp(-dt*6.5)
    if(horizontal>.015)camera.rotation.y+=atan2(sin(turn),cos(turn))*blend
    camera.rotation.x+=(tilt-camera.rotation.x)*blend

    if((remaining<.035 && elapsed>.5)||stalled>.42||elapsed>initial/speed+2.5)stop()
  }

  return {
    start,step,stop,
    get active(){return active},
    get marker(){
      if(!active)return null
      projected.copy(point).project(camera)
      if(projected.z>1||projected.z<0||abs(projected.x)>1||abs(projected.y)>1)return null
      return projected
    }
  }
}
