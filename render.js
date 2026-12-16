import {loadWater} from './water'
import {makeOcean} from './ocean'
import {WebGLRenderer} from 'three'
let renderer=new WebGLRenderer({antialias:false,preserveDrawingBuffer:true}),o
document.body.appendChild(renderer.domElement)
window.start=async(i,w,h,z)=>{await loadWater();o?.dispose();o=makeOcean(renderer,i,{camera:0});o.resize(w,h,z)}
window.render=t=>{o.render(t);return renderer.domElement.toDataURL('image/jpeg',.965).split(',')[1]}
