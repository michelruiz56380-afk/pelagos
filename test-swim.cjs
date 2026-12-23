const assert=require('node:assert/strict')
const T=require('three')
const {createSwim}=require('./swim.js')
const {bindView}=require('./gestures.js')

const camera=new T.PerspectiveCamera(61,1.8,.06,110)
camera.rotation.order='YXZ'
const scene=new T.Scene()
function wall(z,depthWrite=true){
  const mesh=new T.Mesh(new T.PlaneGeometry(30,30),new T.MeshBasicMaterial({depthWrite}))
  mesh.position.z=z
  scene.add(mesh)
}
wall(-2,false) // transparent beam
wall(-7)
wall(-15)
scene.updateMatrixWorld()
const swim=createSwim(scene,camera)
function finish(course,constrain=()=>{},dt=1/60){
  let frames=0
  while(course.active){
    assert.ok(++frames*dt<12,'Le trajet doit se terminer')
    course.step(dt,2.55,constrain)
    camera.updateMatrixWorld()
  }
  assert.equal(course.marker,null)
  return frames*dt
}
function reset(){
  camera.position.set(0,0,0)
  camera.rotation.set(0,0,0)
  camera.updateMatrixWorld()
}

// Stop at the first solid surface even when zoomed and off centre.
for(const dt of [1/60,.25]){
  reset()
  camera.zoom=1.5
  camera.updateProjectionMatrix()
  const tap={x:.65,y:-.38}
  const ray=new T.Raycaster()
  ray.setFromCamera(tap,camera)
  const hit=ray.ray.at(-7/ray.ray.direction.z,new T.Vector3())
  swim.start(tap.x,tap.y)
  finish(swim,undefined,dt)
  const clearance=camera.position.distanceTo(hit)
  assert.ok(clearance>=1.1 && clearance<1.15)
  assert.ok(camera.getWorldDirection(new T.Vector3()).dot(ray.ray.direction)>.999)
}
reset()
const open=createSwim(new T.Scene(),camera)
open.start(-.6,.1)
open.step(.1,2.55,()=>{})
camera.updateMatrixWorld()
const from=camera.position.clone()
open.start(.72,.15)
finish(open)
assert.ok(camera.position.x>0)
assert.ok(Math.abs(from.distanceTo(camera.position)-5)<.05)
reset()
open.start(0,0)
const duration=finish(open,p=>{p.z=Math.max(-1,p.z)})
assert.equal(camera.position.z,-1)
assert.ok(duration<1.3,'Arrêt attendu en cas de blocage')

// Finger jitter must not rotate the camera. A drag back to the start,
// a long press, a cancelled gesture or a second finger must not navigate.
const view={setPointerCapture(){}}
const canvas={getBoundingClientRect:()=>({left:50,top:25,width:200,height:400})}
const taps=[],turns=[]
bindView(view,canvas,{swimTo:(...p)=>taps.push(p),turn:(...p)=>turns.push(p)},()=>{})
const touch=(x,y,timeStamp=0)=>({clientX:x,clientY:y,timeStamp,pointerType:'touch',
  isPrimary:true,button:0,target:canvas,pointerId:1})
view.onpointerdown(touch(102,123))
view.onpointermove(touch(105,124))
view.onpointerup(touch(100,125,75))
assert.deepEqual(taps,[[-.5,.5]])
assert.equal(turns.length,0)
view.onpointerdown(touch(100,125))
view.onpointermove(touch(120,125))
view.onpointerup(touch(100,125,90))
assert.equal(turns.length,2)
view.onpointerdown(touch(100,125))
view.onpointerup(touch(100,125,600))
view.onpointerdown(touch(100,125))
view.onpointercancel(touch(100,125))
view.onpointerup(touch(100,125,50))
view.onpointerdown(touch(100,125))
view.onpointerdown({...touch(130,125),pointerId:2,isPrimary:false})
view.onpointerup(touch(100,125,50))
assert.equal(taps.length,1)
console.log('Nage validée · cible 3D, arrêt devant une paroi, pleine eau, blocage et gestes involontaires.')
