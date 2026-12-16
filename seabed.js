import * as T from 'three'

// Ripple trains and scattered shell gravel. Albedo and relief use the same
// periodic field, so the fine texture follows the ridges of sand.
function makeSand() {
  let seed=48831
  const rand=()=>(seed=Math.imul(seed,48271)>>>0)/4294967296
  const n=512, pixels=new Uint8ClampedArray(n*n*4)
  const {sin,cos,PI}=Math
  for(let y=0;y<n;y++) for(let x=0;x<n;x++){
    const u=x*2*PI/n,v=y*2*PI/n
    const phase=v*14+3*sin(u)+1.2*sin(2*u+3*v)+sin(4*u-2*v)+.55*cos(8*u-4*v)
    const lee=sin(phase)+.47*sin(2*phase+.3)
    const patch=sin(4*u-3*v)*cos(v*5+sin(2*u))+.52*cos(8*u-2*v)+.4*sin(u*16+v*12)
    const shells=rand()<.026?rand()*109:0
    const c=166+lee*20+patch*11+76*(rand()-.5)-shells
    pixels.set([c+12,c,c-22,255],4*(x+y*n))
  }
  const tex=new T.DataTexture(new Uint8Array(pixels.buffer),n,n)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.repeat.set(23,23)
  tex.magFilter=T.LinearFilter
  tex.minFilter=T.LinearMipmapLinearFilter
  tex.generateMipmaps=true
  tex.needsUpdate=true
  return tex
}

export function seabed(site, floorY, obstacles, lite) {
  const edges=lite?128:256
  const plane=new T.PlaneGeometry(104,104,edges,edges).rotateX(-Math.PI/2)
  const pos=plane.attributes.position
  const shade=new Float32Array(pos.count*3).fill(1)
  for(let i=0;i<pos.count;i++)pos.setY(i,floorY(pos.getX(i),pos.getZ(i)))
  // Bake contact occlusion near the actual bases of the colonies.
  const scale=edges/104
  for(const {x,z,w} of obstacles) {
    const cx=(52+x)*scale,cz=(52+z)*scale,r=(w-.08)*scale
    const margin=Math.ceil(r*1.52)
    for(let i=-margin;i<=margin;i++)for(let j=-margin;j<=margin;j++){
      const a=Math.round(cx+i),b=Math.round(cz+j)
      const dist=Math.hypot(a-cx,b-cz)/r
      const k=T.MathUtils.smoothstep(dist,.38,1.52)
      const at=(a+b*(edges+1))*3
      if(at<0||at>=shade.length)continue
      const f=Math.min(shade[at],.038+.962*k*k)
      shade[at]=shade[at+1]=shade[at+2]=f
    }
  }
  plane.setAttribute('color',new T.BufferAttribute(shade,3))
  plane.computeVertexNormals()
  const map=makeSand()
  const sand=new T.Mesh(plane,new T.MeshStandardMaterial({
    color:[0xc6c3a9,0xe5e5d4,0xfff8ec][site],vertexColors:true,
    map,bumpMap:map,bumpScale:.043,roughness:.94
  }))
  sand.name='sand'
  return sand
}
