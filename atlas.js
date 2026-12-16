import land from 'world-atlas/land-110m.json'
import {feature} from 'topojson-client'
const lines=feature(land,land.objects.land.geometries[0]).geometry.coordinates.map(p=>p[0])
const rad=Math.PI/180
function line(ctx,pts,f){
  let started=false
  ctx.beginPath()
  for(let p of pts){let a=f(...p);if(!a){started=false;continue}ctx[started?'lineTo':'moveTo'](...a);started=true}
}
export function globe(canvas,place){
  const c=canvas.getContext('2d'),n=canvas.width=canvas.height=440
  c.translate(220,220)
  c.lineWidth=1.6;c.strokeStyle='#e7ffff8a'
  c.beginPath();c.arc(0,0,191,0,2*Math.PI);c.stroke()
  const b=(place.lat+12)*rad
  const proj=(x,y)=>{
    const a=(x-place.lon+21)*rad
    y*=rad
    const z=Math.cos(y)*Math.cos(a),q=Math.sin(y)
    if(z*Math.cos(b)+q*Math.sin(b)<0)return null
    return [191*Math.cos(y)*Math.sin(a),191*(z*Math.sin(b)-q*Math.cos(b))]
  }
  c.strokeStyle='#d5ffff42'
  const arc=Array.from({length:181},(_,i)=>i-90)
  for(let i=-180;i<=180;i+=30){line(c,arc.map(y=>[i,y]),proj);c.stroke()}
  for(let i=-60;i<=60;i+=30){line(c,arc.map(x=>[x*2,i]),proj);c.stroke()}
  c.lineWidth=2.3;c.strokeStyle='#f0ffffb0'
  for(let a of lines){line(c,a,proj);c.stroke()}
  const [x,y]=proj(place.lon,place.lat)
  c.shadowBlur=23;c.shadowColor=c.fillStyle=c.strokeStyle='#4effda'
  c.beginPath();c.arc(x,y,13,0,6.29);c.fill()
  c.beginPath();c.arc(x,y,26,0,6.29);c.stroke()
}
export function atlas(c){
  c.width=1600;c.height=720
  const x=c.getContext('2d')
  x.strokeStyle='#50b6ca30'
  for(let i=0;i<20;i++){x.strokeRect(i*80,0,80,720);if(i<9)x.strokeRect(0,i*80,1600,80)}
  x.strokeStyle='#73d4da77';x.fillStyle='#175165'
  for(let a of lines){
    line(x,a,(lon,lat)=>[(180+lon)*1600/360,(88-lat)*720/162]);x.fill();x.stroke()
  }
}
