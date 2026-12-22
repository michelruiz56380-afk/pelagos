import * as T from 'three'

const {sin,cos,PI}=Math
const tau=2*PI

// Longitudinal sections of a fusilier. Coordinates are fractions of total
// length, with the nose along +X. Use the same profile to paint the flank.
const profile=[
  // x, top, belly, half breadth
  [-.35,.012,-.012,.003],[-.317,.024,-.024,.012],[-.27,.026,-.026,.018],
  [-.19,.041,-.044,.026],[-.105,.068,-.073,.038],[.01,.094,-.097,.05],
  [.11,.106,-.11,.056],[.19,.104,-.107,.057],[.255,.093,-.092,.052],
  [.323,.073,-.067,.042],[.386,.047,-.044,.029],[.424,.023,-.026,.018],
  [.457,.009,-.013,.009],[.47,-.001,-.003,.002]
]
// Inner and outer contours of fin membranes.
const fins=[
  [[.183,.094,.155,.137],[.145,.096,.112,.128],[.04,.086,.005,.112],
   [-.06,.062,-.087,.098],[-.135,.045,-.168,.077],[-.189,.035,-.227,.047]],
  [[-.035,-.081,-.079,-.121],[-.088,-.066,-.13,-.101],
   [-.15,-.044,-.185,-.076],[-.185,-.034,-.219,-.049]],
  ...[1,-1].map(s=>[
    [-.325,0,-.394,.003*s],[-.318,.023*s,-.418,.043*s],
    [-.365,.044*s,-.468,.09*s],[-.413,.083*s,-.506,.123*s],
    [-.474,.121*s,-.517,.134*s],[-.501,.132*s,-.517,.134*s]
  ])
]

function skin(random){
  const canvas=document.createElement('canvas'), size=768
  canvas.width=size;canvas.height=size/2
  const c=canvas.getContext('2d')
  c.setTransform(size,0,0,-size,.52*size,.25*size)
  function line(a,b,u,v,tint,width){
    c.beginPath();c.moveTo(a,b);c.lineTo(u,v)
    c.lineWidth=width;c.strokeStyle=tint;c.stroke()
  }
  function dot(x,y,r,color){
    c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=color;c.fill()
  }
  c.fillStyle='#809696';c.fillRect(-.52,-.25,1,.5)
  c.fillStyle='#a5a36d';c.fillRect(-.52,-.25,.214,.5)
  for(const fin of fins){
    for(let i=1;i<fin.length;i++){
      const prev=fin[i-1]
      for(let j=0;j<5;j++){
        const [x,y,a,b]=fin[i].map((v,k)=>prev[k]+(v-prev[k])*j/5)
        line(x,y,a,b,j%2?'#253c4696':'#eedb8e88',.0018)
      }
      line(...prev.slice(2),...fin[i].slice(2),'#21313e',.009)
    }
  }

  c.save()
  c.beginPath()
  for(const [x,top] of profile)c.lineTo(x,top+.001)
  for(const [x,,belly] of [...profile].reverse())c.lineTo(x,belly-.001)
  c.clip()
  const wash=c.createLinearGradient(0,.1,0,-.105)
  for(const [t,col] of [[0,'#1c344b'],[.2,'#345979'],[.4,'#7395aa'],[.51,'#abbec2'],
    [.67,'#c7cfc2'],[.84,'#e5e3d6'],[1,'#aaaead']])wash.addColorStop(t,col)
  c.fillStyle=wash;c.fillRect(-.4,-.23,1,.46)
  // Staggered reflective scales. The mip chain blends these at a distance.
  for(let j=-11;j<=11;j++){
    for(let i=-26;i<=18;i++){
      const x=.013*i+.0065*(j%2),y=.009*j+.019*sin(x*5+.68)
      dot(x,y,.006,random()<.45?'#153b482a':'#e2eeee1c')
      line(x-.004,y-.003,x+.001,y-.005,'#f3fcfa35',.001)
    }
  }
  for(const [y,col,w] of [[.009,'#273b4699',.004],[0,'#c3ab5c',.012],[-.009,'#e7e5d7',.003]]){
    c.beginPath();c.moveTo(-.35,y)
    c.bezierCurveTo(-.1,y-.002,.082,y+.05,.32,y+.025)
    c.strokeStyle=col;c.lineWidth=w;c.stroke()
  }
  c.beginPath();c.moveTo(.244,.083)
  c.quadraticCurveTo(.198,-.006,.237,-.095)
  c.lineTo(.48,-.1);c.lineTo(.48,.1)
  c.fillStyle='#80999ec9';c.fill();c.strokeStyle='#1b3c53';c.lineWidth=.004;c.stroke()
  c.beginPath();c.moveTo(.265,.05);c.quadraticCurveTo(.208,-.055,.287,-.062)
  c.strokeStyle='#e3eddda6';c.lineWidth=.01;c.stroke()
  line(.465,-.002,.398,-.014,'#202935',.006)
  dot(.343,.02,.025,'#1a2f3d');dot(.343,.02,.021,'#baae7c')
  dot(.345,.02,.016,'#091522');dot(.351,.026,.004,'#dbe5e4')
  c.restore()
  const map=new T.CanvasTexture(canvas)
  map.flipY=false
  map.colorSpace=T.SRGBColorSpace
  return map
}

function fusilier(){
  const positions=[],uv=[],faces=[],wave=[]
  function add(x,y,z){
    positions.push(x,y,z)
    uv.push(x+.52,.5-2*y)
    // Travelling bending wave and its derivative for the surface normals.
    const u=.47-x, a=.092*u*u*u, b=.276*u*u, s=sin(5*u), c=cos(5*u)
    wave.push(a*c,-a*s,5*a*s-b*c,5*a*c+b*s)
  }
  const n=10
  profile.forEach(([x,top,base,r],i)=>{
    for(let j=0;j<n;j++){
      const a=tau*j/n
      add(x,(top+base+(top-base)*cos(a))/2,r*sin(a))
      if(!i)continue
      const k=i*n+j,l=i*n+(j+1)%n
      faces.push(k-n,l-n,k,k,l-n,l)
    }
  })
  function membrane(strip){
    strip.forEach(([x,y,a,b,z=0,w=0],i)=>{
      const k=positions.length/3
      add(x,y,z);add(a,b,w)
      if(i)faces.push(k-2,k-1,k,k,k-1,k+1)
    })
  }
  for(const fin of fins)membrane(fin)
  for(const s of [-1,1]){
    membrane([[.21,-.004,.036,-.018,.049*s,.097*s],
      [.19,-.026,.087,-.036,.05*s,.089*s],[.166,-.036,.15,-.04,.05*s,.067*s]])
    membrane([[.13,-.08,.034,-.126,.027*s,.04*s],[.07,-.086,.075,-.101,.027*s,.033*s]])
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setAttribute('wave',new T.Float32BufferAttribute(wave,4))
  geo.setIndex(faces);geo.computeVertexNormals()
  return geo
}

export function shoals(scene,site,paths){
  let seed=341+67*site
  const random=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
  const signed=()=>2*random()-1
  // Spread each school along its path, with a tighter cross-section at either end.
  const groups=paths||[
    // count, centre, radii, speed, initial heading, spread, length, tint
    [46,1,3.57,-9,10,3.1,-.114,.43,.65,.41,0xacc7d7],
    [62,0,1.76,-16,13,3.4,.08,-.41,.56,.47,0x819fb4],
    [19,-5,.04,1,2.1,2.9,.26,-1.2,.73,.19,0xe5bd84],
    [15,5,-.35,.2,2.1,2.7,-.29,-.5,.75,.22,0xe3c892]
  ]
  const fish=[]
  for(const [count,x,y,z,rx,rz,speed,start,span,size,tint] of groups){
    for(let i=0;i<count;i++){
      const s=signed(), r=Math.sqrt((1-s*s)*random()),a=tau*random()
      const width=size*3.1*r*cos(a),height=size*2.7*r*sin(a)
      fish.push({x,y:y+height,z,rx:rx+width,rz:rz+width,speed,
        start:start+span*s,phase:tau*random(),length:size*(1+.25*signed()),
        depth:.92+.15*signed(),rate:13+2.3*signed(),color:new T.Color(tint).multiplyScalar(.69+.26*signed())})
    }
  }
  const material=new T.MeshStandardMaterial({map:skin(random),roughness:.36,metalness:.09,side:T.DoubleSide})
  material.customProgramCacheKey=()=>'pelagos-fusilier'
  material.onBeforeCompile=shader=>{
    shader.vertexShader='attribute vec4 wave; attribute vec2 stroke;\n'+shader.vertexShader
      .replace('#include <beginnormal_vertex>',`
        #include <beginnormal_vertex>
        float slope=dot(wave.zw,stroke);
        objectNormal.x-=slope*objectNormal.z;
      `)
      .replace('#include <begin_vertex>',`
        #include <begin_vertex>
        transformed.z+=dot(wave.xy,stroke);
      `)
  }
  const school=new T.InstancedMesh(fusilier(),material,fish.length)
  const stroke=new T.InstancedBufferAttribute(new Float32Array(fish.length*2),2)
  stroke.setUsage(T.DynamicDrawUsage)
  school.geometry.setAttribute('stroke',stroke)
  school.instanceMatrix.setUsage(T.DynamicDrawUsage)
  // The school spans the whole scene and constantly changes its bounds.
  school.frustumCulled=false
  fish.forEach((f,i)=>school.setColorAt(i,f.color))
  scene.add(school)
  const o=new T.Object3D()
  return t=>{
    fish.forEach(({x,y,z,rx,rz,speed,start,phase,length,depth,rate},i)=>{
      const a=t*speed+start, drift=t*.77+phase, swell=2.7*a+t*.34
      const dx=rx*speed*cos(a),dz=-rz*speed*sin(a)
      const beat=t*rate+phase+.64*sin(drift)
      stroke.setXY(i,sin(beat),cos(beat))
      o.position.set(x+rx*sin(a)+.11*sin(drift),
        y+.36*sin(swell)+.13*cos(drift),z+rz*cos(a)+.16*cos(1.61*drift))
      const pitch=Math.atan2(.36*(2.7*speed+.34)*cos(swell)-.1*sin(drift),Math.hypot(dx,dz))
      o.rotation.set(.16*sin(1.2*drift),Math.atan2(-dz,dx)+.09*sin(drift)+.027*sin(beat),pitch,'YZX')
      o.scale.set(length,length*depth,length)
      o.updateMatrix()
      school.setMatrixAt(i,o.matrix)
    })
    stroke.needsUpdate=school.instanceMatrix.needsUpdate=true
  }
}
