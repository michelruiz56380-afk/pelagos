// The scene has its own pointer capture. Buttons, the joystick and the black
// bars outside the camera frame never initiate a trip.
export function bindView(view,canvas,ocean,onTap){
  let press=null
  view.onpointerdown=e=>{
    if(press){press=null;return}
    if(e.target!==canvas||e.button!==0||!e.isPrimary)return
    view.setPointerCapture(e.pointerId)
    press={id:e.pointerId,x:e.clientX,y:e.clientY,time:e.timeStamp,
      threshold:e.pointerType==='mouse'?4:10,dragging:false}
  }
  function move(e){
    if(press?.id!==e.pointerId)return
    const dx=e.clientX-press.x,dy=e.clientY-press.y
    if(!press.dragging && Math.hypot(dx,dy)<press.threshold)return
    press.dragging=true
    press.x=e.clientX;press.y=e.clientY
    if(dx||dy)ocean.turn(dx,dy)
  }
  view.onpointermove=move
  view.onpointerup=e=>{
    if(press?.id!==e.pointerId)return
    move(e)
    const tap=!press.dragging && e.timeStamp-press.time<=450
    press=null
    if(!tap)return
    // CSS pixels, independent of render resolution, device density and zoom.
    const rect=canvas.getBoundingClientRect()
    const u=(e.clientX-rect.left)/rect.width,v=(e.clientY-rect.top)/rect.height
    if(u>=0&&u<=1&&v>=0&&v<=1){
      ocean.swimTo(2*u-1,1-2*v)
      onTap()
    }
  }
  view.onpointercancel=view.onlostpointercapture=e=>{
    if(press?.id===e.pointerId)press=null
  }
}
