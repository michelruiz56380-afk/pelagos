import * as THREE from 'three'

// Oceanic manta. Spanwise sections include the long tapered tips of the fins.
export default function manta() {
  const { PI, sin, cos, abs, pow, max, min, sqrt } = Math
  const group = new THREE.Group()
  const colors = [], positions = [], indices = []
  const ink = new THREE.Color('#061424'), blue = new THREE.Color('#263e54')
  const silver = new THREE.Color('#94b2bc'), milk = new THREE.Color('#e3f7f5')
  const black = new THREE.Color('#01070d'), rim = new THREE.Color('#496979')
  const color = new THREE.Color()
  const smooth = (l,h,x) => {
    const t = max(0, min(1, (x-l)/(h-l)))
    return t*t*(3-2*t)
  }
  let seed=5
  const random=()=> (seed=seed*16807%2147483647)/2147483647
  // Each patch has duplicated edges to keep the gills and mouth sharply defined.
  function patch(n,m,point,reverse=false) {
    const base=positions.length/3
    for(let i=0;i<=n;i++) for(let j=0;j<=m;j++) {
      const [x,y,z,c] = point(i/n,j/m)
      positions.push(x,y,z)
      colors.push(c.r,c.g,c.b)
      if(i*j) {
        const d=base+i*(m+1)+j, b=d-m-1, a=b-1, e=d-1
        if(reverse) indices.push(a,b,d,a,d,e)
        else indices.push(a,e,d,a,d,b)
      }
    }
  }
  const interpolate=(v,t)=>{
    const u=min(v.length-1.00001,t*(v.length-1)), i=Math.floor(u), p=u-i
    const a=v[max(i-1,0)],b=v[i],c=v[i+1],d=v[min(i+2,v.length-1)]
    return b+0.5*p*(c-a+p*(2*a-5*b+4*c-d+p*(3*b-a-3*c+d)))
  }
  const section = z => {
    const q=abs(z)/2.75
    const nose=interpolate([1.13,1.12,1.003,.82,.62,.40,.175,-.051,-.274,-.486,-.69],q)
    const rear=interpolate([-1.26,-1.23,-1.004,-.849,-.72,-.635,-.595,-.565,-.578,-.601,-.692],q)
    const thick=interpolate([.317,.300,.210,.119,.078,.057,.044,.032,.021,.014,.001],q)
    return [nose,rear,thick]
  }
  const spots = Array.from({length:36},()=>[random()*.85-.7,random()*.52,random()*.023+.012])
  function body(u,v) {
    const z=(v-.5)*5.5,w=abs(z), a=2*PI*u
    const [nose,rear,h]=section(z)
    const k=(1-cos(a))/2, x=nose-k*(nose-rear)
    const y=h*(sin(a)*(.63+.65*(1-k))+.11*sin(a)**2)-k*.07+.025*sin(3*w)
    const fleck=random()-.5
    if(a<=PI) {
      // Signature mirrored shoulders, ash grey trailing edges and navy dorsum.
      const distance = abs(x - (.82-.25*w-.68*w*w+.012*sin(25*w)))
      const stripe = smooth(.18,.28,w)*smooth(.97,.6,w)*
        smooth(.14+.15*w,.06*w,distance+.025*fleck)
      const edge = smooth(.94,1,k)*.36+smooth(.017,.0,k)*.23
      color.copy(ink).lerp(blue,.4+sin(x*3-w)*.17+.28*fleck+.18*sin(a))
        .lerp(silver,edge+.07*smooth(.9,2.4,w)).lerp(milk,stripe*.87)
    } else {
      const dark = max(smooth(.68,.997,k),smooth(2,2.7,w),smooth(.85,1.14,x))
      color.copy(milk).lerp(silver,.2+.20*fleck).lerp(blue,dark*.98)
      if(w<.58 && x<.2) for(const [sx,sz,sr] of spots) {
        if((x-sx)**2+(w-sz)**2<sr*sr) color.copy(blue)
      }
    }
    return [x,y,z,color]
  }
  patch(92,152,body)
  // Wide open mouth and soft white lower lip
  patch(42,8,(u,v)=>{
    const z=(u-.5)*.81, f=sqrt(max(0,1-(u*2-1)**2))
    const y=f*(v-.5)*.207+.028*abs(z/.4)
    return [1.143-.03*(z/.4)**2-.22*y*y,y,z,v<.14?silver:black]
  },true)
  function oval(x,y,z,rx,ry,rz,c) {
    patch(16,12,(u,v)=>[x+rx*cos(u*2*PI)*sin(v*PI),
      y+ry*sin(u*2*PI)*sin(v*PI),z-rz*cos(v*PI),c])
  }
  for(const s of [-1,1]) {
    // Cephalic fins unfurl towards the food stream.
    patch(26,24,(u,v)=>{
      const a=2*PI*v
      const r=(.125-.064*u)*sqrt(1-u**6)
      const bend=sin(u*PI*.95)
      const x=.924+u*.785
      const y=-.068-.092*bend+.105*u+r*sin(a)
      const z=.405+.096*bend-.103*u+r*cos(a)*1.24
      color.copy(blue).lerp(silver,smooth(.05,-.65,sin(a)+.72*cos(a)))
      return [x,y,z*s,color]
    },s===-1)
    // Eye socket, iris, pupil, glint
    oval(.981,.036,s*.478,.139,.118,.123,blue)
    oval(1.007,.036,s*.562,.084,.084,.055,rim)
    oval(1.009,.036,s*.574,.064,.064,.055,black)
    oval(1.031,.066,s*.617,.016,.016,.012,milk)
    // Gill slits follow the ventral surface.
    for(let n=0;n<5;n++) patch(20,4,(u,v)=>{
      const z=.115+.385*u, [nose,rear]=section(z)
      const x=.67-.16*n-.15*u*u+.035*v*sin(PI*u)
      const theta=2*PI-Math.acos(1-2*(nose-x)/(nose-rear))
      return [x,body(theta/(2*PI),.5+z/5.5)[1]-.004,z*s,v<.76?ink:silver]
    },s===1)
    // Pelvic fins
    patch(17,12,(u,v)=>{
      const a=2*PI*v
      return [-.9-.53*u, -.046+.061*sin(a)*(1-u),
        s*(.242+.13*u+.183*cos(a)*(1-u*u)), cos(a)>.8?rim:blue]
    },s===1)
  }
  // Trailing dorsal fin and a long, slender, flexible tail.
  patch(14,14,(u,v)=>{
    const a=2*PI*v, f=1-u**1.25
    return [-.886-.34*u+.227*f*cos(a), .025+.286*u, .047*f*sin(a),blue]
  })
  patch(44,10,(u,v)=>{
    const a=2*PI*v, r=.014+.066*(1-u)**10-.011*u
    return [-1-2.27*u,-.042+r*sin(a),r*cos(a),ink]
  },true)
  const geometry=new THREE.BufferGeometry()
  const position = new THREE.Float32BufferAttribute(positions,3)
  geometry.setAttribute('position',position)
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3))
  geometry.setIndex(indices)
  const mesh = new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({
    vertexColors:true,roughness:.55,side:THREE.DoubleSide
  }))
  group.add(mesh)

  // Integrate local tangent angles outwards to keep wing lengths constant
  // while a slower travelling wave moves from each shoulder to its tip.
  const steps=96, step=2.75/steps, points=new Float32Array(2*(steps+1))
  const original=position.array.slice()
  geometry.computeVertexNormals()
  const normal=geometry.getAttribute('normal'), rest=normal.array.slice()
  const slopes=new Float32Array(points.length)
  position.setUsage(THREE.DynamicDrawUsage)
  normal.setUsage(THREE.DynamicDrawUsage)
  group.userData.animate = time => {
    const phase=time*1.85
    for(let i=0;i<=steps;i++){
      const q=i/steps, k=2*i
      const angle=(1.03*sin(phase-1.82*q)-.085+.1*q)*smooth(.13,.74,q)
      slopes[k]=sin(angle)
      slopes[k+1]=cos(angle)
      if(i){
        points[k]=points[k-2]+step*.5*(slopes[k-2]+slopes[k])
        points[k+1]=points[k-1]+step*.5*(slopes[k-1]+slopes[k+1])
      }
    }
    // Transport the original normals with the local wing tangents.
    const p=position.array, normals=normal.array
    for(let i=0;i<p.length;i+=3) {
      const x=original[i], y=original[i+1], z=original[i+2]
      if(abs(z)>.34){
        const u=abs(z)/step, n=min(Math.floor(u),steps-1), f=u-n, k=n*2
        p[i+1]=y+points[k]*(1-f)+points[k+2]*f
        if (x<0) {
          const wave=.081*smooth(.36,1.75,abs(z))
          p[i+1]+=wave*x*sin(phase-x)
          normals[i]=rest[i]-wave*rest[i+1]*(sin(phase-x)-x*cos(phase-x))
        }
        p[i+2]=Math.sign(z)*(points[k+1]*(1-f)+points[k+3]*f)
        const slope=slopes[k]*(1-f)+slopes[k+2]*f
        const run=slopes[k+1]*(1-f)+slopes[k+3]*f
        normals[i+2]=(rest[i+2]-Math.sign(z)*slope*rest[i+1])/run
      } else if (x< -1.2) {
        const a=-1.2-x
        p[i+2]=z+.09*a*sin(phase*.56-a)
        p[i+1]=y+.044*a*sin(phase-a)
      }
    }
    position.needsUpdate=true
    normal.needsUpdate=true
  }
  group.userData.animate(0)
  return group
}
