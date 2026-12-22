import * as T from 'three'

const {sin,cos,PI,sqrt,max}=Math
const TAU=2*PI

// Long, narrow body of a schooling barracuda, including the projecting lower jaw.
// Each section gives x along the body, back, belly, and half-width, in metres.
const body=[
  [-.369,.008,-.009,.003],[-.335,.016,-.016,.009],[-.265,.019,-.020,.014],
  [-.171,.037,-.038,.023],[-.037,.054,-.057,.031],[.105,.056,-.062,.034],
  [.214,.053,-.059,.034],[.295,.047,-.050,.032],[.36,.033,-.035,.025],
  [.435,.009,-.023,.014],[.476,-.002,-.018,.009],[.494,-.005,-.013,.002]
]
const membranes=[
  // Separated dorsal fins and their rear ventral counterpart.
  [[.088,.05,.077,.091],[.048,.052,.03,.075],[.009,.05,-.015,.057]],
  [[-.16,.033,-.186,.071],[-.202,.028,-.218,.043],[-.239,.017,-.26,.029]],
  [[-.173,-.031,-.197,-.064],[-.206,-.023,-.219,-.042],[-.237,-.019,-.269,-.032]],
  ...[-1,1].map(s=>[
    [-.332,0,-.392,0],[-.34,.016*s,-.418,.025*s],
    [-.392,.057*s,-.467,.075*s],[-.475,.102*s,-.506,.109*s]
  ])
]

function silverSkin(rand) {
  const canvas=document.createElement('canvas')
  canvas.width=1024
  canvas.height=256
  const c=canvas.getContext('2d')
  c.setTransform(1000,0,0,-1000,515,128)
  const dot=(x,y,r,color)=>{
    c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=color;c.fill()
  }
  const line=(x,y,u,v,col,w)=>{
    c.beginPath();c.moveTo(x,y);c.lineTo(u,v)
    c.strokeStyle=col;c.lineWidth=w;c.stroke()
  }
  c.fillStyle='#496076'; c.fillRect(-.52,-.13,1.04,.26)
  // Dark translucent-looking fins with silvery rays at irregular intervals.
  for(const fin of membranes){
    for(let i=1;i<fin.length;i++){
      const prev=fin[i-1]
      for(let j=0;j<8;j++){
        const [x,y,a,b]=fin[i].map((e,k)=>prev[k]+(e-prev[k])*j/8)
        line(x,y,a,b,j%2?'#a1bece99':'#1f2c3b88',.0016)
      }
      line(...prev.slice(2),...fin[i].slice(2),'#152335',.009)
    }
  }
  c.save()
  c.beginPath()
  body.forEach(([x,back])=>c.lineTo(x,back+.001))
  for(const [x,,belly] of [...body].reverse())c.lineTo(x,belly-.001)
  c.clip()
  const wash=c.createLinearGradient(0,.057,0,-.060)
  for(const [t,col] of [[0,'#1c3744'],[.11,'#365965'],[.39,'#9babb0'],
    [.47,'#dbe6dd'],[.54,'#8599a5'],[.68,'#cbd8d2'],[.87,'#e1e2d9'],[1,'#a6b0bd']])wash.addColorStop(t,col)
  c.fillStyle=wash;c.fillRect(-.51,-.14,1.03,.28)
  // Downward chevrons, an iridescent lateral line and a cross-hatched scale field.
  for(let x=-.311;x<=.273;x+=.031+rand()*.012){
    const y=.013*rand()-.004, w=.009+rand()*.012
    c.fillStyle=rand()<.52?'#001526ac':'#0a1f2b88'
    c.beginPath();c.moveTo(x-.009,.061);c.lineTo(x+w,.06)
    c.lineTo(x+.003,y);c.lineTo(x-w,.019);c.fill()
    if(rand()<.38)dot(x,-.018-rand()*.021,.003+rand()*.003,'#1c273487')
  }
  for(let j=-10;j<=10;j++)for(let i=-49;i<=41;i++){
    const x=i*.007+(j%2)*.0035,y=j*.006+sin(x*14)*.002
    dot(x,y,.0028,rand()<.45?'#19314236':'#fcfff638')
  }
  line(-.35,0,.305,-.005,'#e0f9fc9a',.003)
  c.beginPath(); c.moveTo(.286,.047); c.quadraticCurveTo(.239,-.031,.312,-.06)
  c.lineTo(.52,-.066); c.lineTo(.52,.05)
  c.fillStyle='#9cacabd1';c.fill()
  c.strokeStyle='#293636';c.lineWidth=.004;c.stroke()
  line(.33,-.011,.419,-.013,'#222b32',.004)
  line(.419,-.013,.495,-.006,'#121d26',.005)
  line(.369,-.017,.467,-.013,'#f2eee0',.003)
  dot(.343,.004,.020,'#243139');dot(.343,.004,.017,'#e0cf97')
  dot(.344,.004,.0125,'#071625');dot(.347,.008,.0037,'#dcf7ff')
  c.restore()
  const map=new T.CanvasTexture(canvas)
  map.flipY=false;map.colorSpace=T.SRGBColorSpace
  return map
}

function fishGeometry(lite){
  const pos=[],uv=[],faces=[],wave=[]
  function vertex(x,y,z){
    pos.push(x,y,z)
    uv.push((x+.515)/1.024,(.128-y)/.256)
    // Basis and gradient for a travelling wave along the tail.
    const u=.494-x, amplitude=.081*u*u*u, slope=.243*u*u
    const a=cos(5.1*u),b=sin(5.1*u)
    wave.push(amplitude*a,-amplitude*b,5.1*amplitude*b-slope*a,5.1*amplitude*a+slope*b)
  }
  const n=lite?6:8
  body.forEach(([x,top,bottom,r],i)=>{
    for(let j=0;j<n;j++){
      const a=TAU*j/n
      vertex(x,(top+bottom+(top-bottom)*cos(a))/2,r*sin(a))
      if(i){
        const p=i*n+j,q=i*n+(j+1)%n
        faces.push(p-n,q-n,p,p,q-n,q)
      }
    }
  })
  function fin(path){
    path.forEach(([x,y,a,b,z=0,w=0],j)=>{
      const p=pos.length/3
      vertex(x,y,z); vertex(a,b,w)
      if(j)faces.push(p-2,p-1,p,p,p-1,p+1)
    })
  }
  membranes.forEach(fin)
  for(const s of [-1,1]){
    fin([[.269,-.004,.148,-.032,.03*s,.076*s],[.25,-.016,.187,-.036,.031*s,.063*s],
      [.25,-.023,.227,-.03,.031*s,.043*s]])
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setAttribute('wave',new T.Float32BufferAttribute(wave,4))
  geo.setIndex(faces);geo.computeVertexNormals()
  return geo
}

function vortex(scene,lite,rand) {
  const shoal=[]
  // Independent lanes share the same rotating pressure wave. Their angular
  // spacing prevents the fish from overtaking neighbours on the same lane.
  const lanes=lite?38:64
  for(let i=0;i<lanes;i++){
    const h=(i+.5)/lanes
    const radial=(i*.618034%1-.5)*2
    const r=2.76+1.06*(2*h-1)**2+radial*.95
    const n=Math.floor(TAU*r/(lite?1.32:1.19))
    const speed=(.98+.24*rand())/r, phase=TAU*rand()
    for(let j=0;j<n;j++){
      const a=phase+TAU*(j+.19*rand())/n
      const k=rand()
      shoal.push({r:r+.22*(rand()-.5),y:-1.25+h*8.15+.34*(rand()-.5),
        speed,a,seed:TAU*rand(),length:.73+.28*k,rate:7.8+2.6*rand(),
        tone:.68+.62*rand(),bank:-.08-.23*rand(),steer:0})
    }
  }
  const geom=fishGeometry(lite)
  const mat=new T.MeshStandardMaterial({map:silverSkin(rand),side:T.DoubleSide,
    roughness:.32,metalness:.18})
  mat.customProgramCacheKey=()=>'sipadan-barracuda'
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='attribute vec4 wave; attribute vec2 stroke;\n'+shader.vertexShader
      .replace('#include <beginnormal_vertex>',`
        #include <beginnormal_vertex>
        objectNormal.x-=dot(wave.zw,stroke)*objectNormal.z;
      `)
      .replace('#include <begin_vertex>',`
        #include <begin_vertex>
        transformed.z+=dot(wave.xy,stroke);
      `)
    // The thin reflective scales catch light from Snell's window as the fish bank.
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 mirrorDir=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
      float skylight=smoothstep(.35,.91,mirrorDir.y);
      float glint=pow(max(0.,dot(mirrorDir,normalize(vec3(.34,1.,-.5)))),18.);
      outgoingLight+=diffuseColor.rgb*(vec3(.32,.44,.49)*skylight+vec3(2.,2.2,2.4)*glint);
      #include <opaque_fragment>
    `)
  }
  const fish=new T.InstancedMesh(geom,mat,shoal.length)
  const strokes=new T.InstancedBufferAttribute(new Float32Array(shoal.length*2),2)
  geom.setAttribute('stroke',strokes)
  strokes.setUsage(T.DynamicDrawUsage)
  fish.instanceMatrix.setUsage(T.DynamicDrawUsage)
  fish.frustumCulled=false
  const tint=new T.Color()
  shoal.forEach(({tone},i)=>fish.setColorAt(i,tint.setRGB(tone*.91,tone*.97,tone)))
  scene.add(fish)
  const o=new T.Object3D()
  return (t,diver)=>{
    for(let i=0;i<shoal.length;i++){
      const {r,y,speed,a,seed,length,rate,bank}=shoal[i]
      const theta=a+speed*t, flow=theta*2-y*.91-.48*t, wave=theta+y*.54+.24*t
      const beat=seed+rate*t+.68*sin(t*.71+seed)
      const drift=seed+t*.87
      const radius=r+.36*sin(flow)+.25*cos(wave)+.08*cos(drift)
      const dy=.22*sin(wave)+.095*cos(drift)
      const radialSpeed=.36*(2*speed-.48)*cos(flow)-.25*(speed+.24)*sin(wave)-.0696*sin(drift)
      const tangential=radius*speed
      const pitch=Math.atan2(.22*(speed+.24)*cos(wave)-.08265*sin(drift),tangential)
      const yaw=theta-Math.atan2(radialSpeed,tangential)
      const bend=.069*sin(drift)+.027*sin(beat)
      o.position.set(radius*sin(theta)+.45*sin(.47*y+.13*t),y+dy,
        radius*cos(theta)+.36*cos(.48*y+.16*t))
      o.rotation.set(bank+.24*cos(flow)+.117*sin(drift),yaw+bend,pitch,'YZX')
      // When the diver swims into the shoal, part it sideways around the mask.
      // Deflect perpendicular to the trajectory so a fish never stops mid-stroke.
      if(diver && o.position.distanceToSquared(diver)<2.89){
        const x=o.position.x-diver.x,z=o.position.z-diver.z
        const nx=sin(theta),nz=cos(theta)
        const ahead=x*nz-z*nx, offset=x*nx+z*nz
        const steer=shoal[i].steer || (offset<0?-1:1)
        shoal[i].steer=steer
        const space=.82*max(0,1-steer*offset/1.07)
        const shift=steer*space*(1-T.MathUtils.smoothstep(o.position.distanceTo(diver),.45,1.7))
        o.position.x+=nx*shift;o.position.z+=nz*shift
        o.rotation.y+=ahead*shift*1.35
      }else shoal[i].steer=0
      o.scale.setScalar(length)
      o.updateMatrix()
      fish.setMatrixAt(i,o.matrix)
      strokes.setXY(i,sin(beat),cos(beat))
    }
    fish.instanceMatrix.needsUpdate=strokes.needsUpdate=true
  }
}

function floor(x,z){
  return -10.6+9.4*T.MathUtils.smoothstep(x+sin(.51*z)+.27*cos(2.13*z),4.8,9.3)
    +.45*sin(.63*z+.64*sin(x))+.21*sin(x*.93+z*.67)+.12*sin(2.91*x)*cos(3.84*z)
}
function rockShape(lite) {
  const shape=new T.IcosahedronGeometry(1,lite?2:3)
  const {position:p,uv,normal}=shape.attributes
  for(let i=0;i<p.count;i++){
    const x=p.getX(i), y=p.getY(i), z=p.getZ(i)
    const r=1+.088*sin(9*x+2*z)*cos(y*7)+.073*cos(11*z-5*y)+.058*sin(x*17+10*z)
    p.setXYZ(i,r*x,r*y,r*z)
  }
  shape.computeVertexNormals()
  // Box projection preserves the texture's scale across the caps of the reef.
  for(let i=0;i<p.count;i++){
    const nx=Math.abs(normal.getX(i)),ny=Math.abs(normal.getY(i)),nz=Math.abs(normal.getZ(i))
    uv.setXY(i,.48*(nx>max(ny,nz)?p.getZ(i):p.getX(i)),.48*(ny>max(nx,nz)?p.getZ(i):p.getY(i)))
  }
  return shape
}

// Rim of a foliose colony, with fading pigment along its growing edge.
function plateShape(lite){
  const g=new T.SphereGeometry(1,lite?17:31,4)
  const p=g.attributes.position
  const rgb=[]
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const a=Math.atan2(z,x)
    const scallop=1+.095*sin(6*a)+.05*cos(11*a)+.12*sin(3*a)
    const r=x*x+z*z
    const v=y*.052+r*(.18+.032*sin(a*8)+.071*sin(a*3))
    p.setXYZ(i,x*scallop,v,z*scallop)
    g.attributes.uv.setXY(i,x*.37+.5,z*.37+.5)
    const edge=r>.96?1.5:0, k=.86+.59*y
    rgb.push(k+edge,k+edge*.92,k+edge)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  g.computeVertexNormals()
  return g
}

function fanShape(lite,rand){
  const pos=[],rgb=[],faces=[]
  const sides=3
  function branch(x,y,z,angle,l,d){
    const u=x+l*sin(angle),v=y+l*cos(angle),w=z+l*(rand()-.5)*.51
    for(let i=0;i<sides;i++){
      const a=i*TAU/sides,r=l*.069
      const dx=r*cos(a)*cos(angle),dy=-r*cos(a)*sin(angle),dz=r*sin(a)
      const b=pos.length/3, c=i===sides-1?b-2*i:b+2
      pos.push(x+dx,y+dy,z+dz,u+dx*.61,v+dy*.61,w+dz*.61)
      const shade=1.28-d*.17
      rgb.push(shade,shade,shade,shade+.38,shade+.48,shade+.58)
      faces.push(b,b+1,c,c,b+1,c+1)
    }
    if(d){
      for(const s of [-1,1])branch(u,v,w,.7*angle+s*(.26+rand()*.65),l*(.54+rand()*.39),d-1)
    }
  }
  for(const a of [-1,-.38,.38,1])branch(0,-.04,0,a,.34,lite?3:4)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  g.setIndex(faces);g.computeVertexNormals()
  return g
}

function rim(scene,lite,stone,rand){
  const rockMat=new T.MeshStandardMaterial({map:stone,roughness:.93,
    bumpMap:stone,bumpScale:.044,color:new T.Color().setScalar(1.38)})
  const ground=new T.PlaneGeometry(76,76,lite?84:132,lite?104:166).rotateX(-PI/2)
  const {position:p,uv}=ground.attributes
  for(let i=0;i<p.count;i++){
    const u=(p.getX(i)-7)/38
    const x=7+u*(8+u*u*38),z=p.getZ(i),y=floor(x,z)
    p.setXYZ(i,x,y,z)
    uv.setXY(i,.25*(x+y),.25*z)
  }
  ground.computeVertexNormals()
  const bottom=new T.Mesh(ground,rockMat)
  bottom.name='sand'
  scene.add(bottom)
  const rocks=[], plates=[], fans=[]
  function outcrop(x,y,z,w,h,d){
    const tint=[0xa19b7c,0xa88b69,0xbfb194,0xe4c6a9][Math.floor(4*rand())]
    rocks.push([x,y,z,w,h,d,tint,0,0])
    // Colonies settle along ledges of the vertical wall.
    const colonies=Math.abs(z)>14?1:lite?2:4
    for(let i=0;i<colonies;i++){
      const v=.93*rand(),r=sqrt(1-v*v)*.94, a=PI+(rand()-.5)*2.65
      const px=x+w*cos(a)*r,py=y+h*v,pz=z+d*sin(a)*r
      const size=(.26+.54*rand())*Math.min(1.2,w)
      const col=[0xf1a562,0xcea879,0xf57b4d,0xf6c48c,0xfa8579][Math.floor(5*rand())]
      for(let j=0;j<2;j++){
        const s=size*(.82+.31*rand()-.12*j)
        plates.push([px,py+s*(j-1)*.25,pz+(j-1)*s*.36,s,s,s,col,rand()*TAU,.26*rand()-.19])
      }
      if(i===0)fans.push([px-.11,py+.12,pz,size,size*1.22,size,
        rand()<.69?0xe76332:0xe9aa64,rand()*PI,.38])
    }
  }
  for(let i=-6;i<=6;i++){
    const z=4*i+.6,x=8.54-sin(.51*z),y=-1.85+1.23*sin(.46*z)+(i===1?1.04:0)
    outcrop(x,y-3.46,z,2.4,4.7,2.97)
    outcrop(x-.68,y-4.9,z-1.6,2.12,2.46,2.2)
    for(let j=0;j<4;j++)outcrop(x+rand()*1.27,y-.86+rand(),z+3*rand()-1.5,
      1.18+rand(),1.44+rand(),1.28+rand())
  }
  for(let i=0;i<32;i++){
    const x=rand()*27-15,z=rand()*32-16,w=.38+1.42*rand()
    rocks.push([x,floor(x,z)-.1,z,w,.73*w,w,0x998075,rand()*PI,.21])
  }
  function batch(g,m,list){
    const mesh=new T.InstancedMesh(g,m,list.length),o=new T.Object3D(),c=new T.Color()
    list.forEach(([x,y,z,w,h,d,color,yaw,roll],i)=>{
      o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.set(0,yaw,roll,'ZXY')
      o.updateMatrix()
      mesh.setMatrixAt(i,o.matrix)
      mesh.setColorAt(i,c.set(color))
    })
    scene.add(mesh)
  }
  const coral=new T.MeshStandardMaterial({roughness:.88,vertexColors:true,map:stone,
    bumpMap:stone,bumpScale:.011,color:new T.Color().setScalar(1.86)})
  const fansMat=new T.MeshStandardMaterial({roughness:.84,vertexColors:true})
  batch(rockShape(lite),rockMat,rocks)
  batch(plateShape(lite),coral,plates)
  batch(fanShape(lite,rand),fansMat,fans)
  return rocks
}

export function sipadan(scene,lite,stone) {
  let seed=814099
  const rand=()=>(seed=Math.imul(seed,48271)>>>0)/4294967296
  const swim=vortex(scene,lite,rand)
  const rocks=rim(scene,lite,stone,rand)
  const focus=new T.Vector3(0,2.1,0)
  let diver=null
  return {
    floor,focus,
    update(t){swim(t,diver)},
    camera(t,eye,target,aspect){
      diver=null
      const pan=.15*t
      const side=.5-.5*cos(pan)
      const pullback=Math.max(0,1.12-aspect)*1.8
      eye.set(-.31-.53*sin(pan)+2.46*side*side,-3.85+4.82*side*side-pullback,1.68+6.6*side)
      target.copy(focus)
    },
    constrain(p,previous){
      p.y=max(p.y,floor(p.x,p.z)+1.15)
      for(const [x,y,z,w,h,d] of rocks){
        const dx=(p.x-x)/(w+.4), dy=(p.y-y)/(h+.4), dz=(p.z-z)/(d+.4)
        const r2=dx*dx+dy*dy+dz*dz
        if(r2>=1)continue
        if(r2<.0001){p.copy(previous);break}
        const k=1/sqrt(r2)
        p.set(x+(p.x-x)*k,y+(p.y-y)*k,z+(p.z-z)*k)
      }
      p.y=max(p.y,floor(p.x,p.z)+1.15)
      diver=p
    }
  }
}
