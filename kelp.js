import * as T from 'three'

const {sin,cos,hypot,pow,sqrt,min,max,abs,PI}=Math
const TAU=2*PI
const V=T.Vector3
const color=hex=>new T.Color(hex)
const floor=(x,z)=>-4.81+.48*sin(x*.73+cos(z*.41))+.41*sin(z*.58)+.08*cos(2.42*x+z)

// Longitudinal folds run down a blade from its buoyant, swollen base.
// The darker pigment in the troughs also supplies a fine bump texture.
function makeBladeMap(rnd){
  const w=128,h=512
  const pixels=new Uint8ClampedArray(w*h*4)
  for(let j=0;j<h;j++) for(let i=0;i<w;i++){
    const u=i/w,v=j/h
    const a=TAU*(u+.016*sin(19*v+8*u)+.007*cos(45*v+3*u))
    const b=sin(14*a+.76*sin(47*v))+sin(30*a+sin(28*v))*.62
    const pore=rnd()<.012?57:0
    const c=173+14*sin(23*v+a)+20*b+15*sin(7*a+8*v)+32*(rnd()-.5)-pore
    pixels.set([c,c+9,c-8,255],4*(j*w+i))
  }
  const map=new T.DataTexture(new Uint8Array(pixels.buffer),w,h)
  map.generateMipmaps=true
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.needsUpdate=true
  return map
}

// Move vertices with a common wave field to keep every stipe and its blades
// attached. A second, faster wave travels from the pneumatocyst to the tip.
function animateKelp(material,clock){
  material.customProgramCacheKey=()=>'macrocystis-wave'
  material.onBeforeCompile=shader=>{
    shader.uniforms.surgeTime=clock
    shader.vertexShader='uniform float surgeTime; attribute vec3 surge;\n'+shader.vertexShader
      .replace('#include <begin_vertex>',`
        #include <begin_vertex>
        float wave=surgeTime*.59+.18*position.x-.24*position.z;
        float flex=surge.x;
        float drift=wave-.25*position.y;
        transformed.x+=flex*(.47*sin(drift)+.16*cos(wave*1.52-1.11));
        transformed.z+=flex*.24*cos(drift*.94);
        transformed.y+=surge.y*(.15*sin(surgeTime*1.29+surge.z)+.09*cos(drift));
        transformed.x+=surge.y*.09*cos(surgeTime*1.78+surge.z);
      `)
    shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',`
      #include <lights_fragment_end>
      // Thin, amber blades transmit light when seen against the surface.
      vec3 eyeRay=normalize(vViewPosition);
      vec3 toSun=normalize(mat3(viewMatrix)*vec3(.39,.75,-.53));
      float back=pow(max(0.,-dot(eyeRay,toSun)),3.);
      reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.,.79,.32)*(.16+.96*back);
    `)
  }
}

function forest(scene,lite,roots,rnd) {
  const pos=[],rgb=[],uv=[],wave=[],faces=[]
  const range=(a,b)=>a+rnd()*(b-a)
  const clock={value:0}
  const colors=[0xb78529,0x92741e,0xc0ad40,0x9f9228,0x908624,0xb28b25].map(color)
  const midrib=color(0x926629),bladder=color(0xa98221)
  function vertex(x,y,z,c,l,u,v,flex,bend=0,phase=0){
    pos.push(x,y,z);uv.push(u,v);rgb.push(c.r*l,c.g*l,c.b*l)
    wave.push(flex,bend,phase)
    return pos.length/3-1
  }
  function quad(a,b,c,d){faces.push(a,c,b,c,d,b)}

  for(const {x,z,y,level} of roots){
    const detail=level===0
    const stipes=detail?(lite?3:5):level===1?(lite?2:3):1
    for(let j=0;j<stipes;j++){
      const a=TAU*(j+rnd()*.81)/stipes,lean=range(.38,1.43)
      const ox=cos(a)*lean,oz=sin(a)*lean,r=range(.014,.029)
      const h=(8.62-y)*((j>0&&rnd()<.33)?range(.35,.76):range(.93,1.01))
      const canopy=y+h>7?range(2.25,4.4):0,spin=range(.4,1.27)
      // Excess length floats horizontally just below the air-water boundary.
      function spine(v) {
        const u=min(v,1),t=max(0,v-1)*h
        const s=u*spin*6.28+a
        return [x+ox*(.08+u)+.14*sin(s)+.05*sin(s*3)+.49*u*u+t*(.81+.19*cos(a)),
          y+h*u+.15*sin(t),
          z+oz*(.08+u)+.16*cos(s*.85)+.09*sin(2*s)+.47*sin(t+a)*min(1,t),
          min(1,u*2.7)]
      }
      const n=detail?5:3,N=detail?39:19
      const length=1+canopy/h
      for(let k=0;k<=N;k++){
        const u=k/N,[px,py,pz,flex]=spine(u*length)
        const w=r*(1.12-.72*u)
        for(let l=0;l<n;l++){
          const theta=l*TAU/n
          const id=vertex(px+w*cos(theta),py,pz+w*sin(theta),midrib,.66+u*.44,l/n,u,flex)
          const b=l===n-1?id+1-n:id+1
          if(k)quad(id-n,b-n,id,b)
        }
      }
      let angle=range(0,TAU)
      const spacing=detail?(lite?.38:.255):level===1?.44:.64
      for(let v=range(.01,.12);v<length;v+=range(.72,1.39)*spacing/h){
        angle+=range(2.07,3.54)
        const [px,py,pz,flex]=spine(v)
        const ax=cos(angle),az=sin(angle)
        const tilt=range(.11,.64)-(v>1?.42:0),stretch=range(.68,1.39)*(v<.14?.67:1)
        const width=range(.049,.098)*(detail?1:1.36)
        const arch=range(.03,.24),turn=range(-.34,.34),twist=range(-2.2,2.2)
        const phase=rnd()*TAU
        const pigment=colors[Math.floor(rnd()*colors.length)]
        const exposure=range(.59,1.37)
        const float=detail || (!lite&&level===1)
        const bx=px+(float?.088*ax:0),by=py+(float?.121:0),bz=pz+(float?.088*az:0)
        // Pear-shaped gas float at the junction between blade and stipe.
        if(float){
          const m=lite||!detail?4:5
          for(let k=0;k<=3;k++){
            const t=k/3,r=[.006,.032,.039,.008][k]
            for(let f=0;f<m;f++) {
              const b=f*TAU/m
              const id=vertex(px+(bx-px)*t+r*cos(b),py+.121*t,pz+(bz-pz)*t+r*sin(b),
                bladder,[.32,.81,1.5,.87][k],f/m,t,flex)
              const b2=f===m-1?id-m+1:id+1
              if(k)quad(id-m,b2-m,id,b2)
            }
          }
        }
        // Each blade is an open, pleated 3D ribbon with tapered serrated edges.
        const sections=detail?(lite?9:14):level===1?(lite?5:8):4
        const cols=detail?3:2
        for(let k=0;k<=sections;k++){
          const t=k/sections
          const w=width*(.026+pow(sin(PI*pow(t,.74)),.57))*(.96+.11*sin(16*t+phase))
          const d=angle+turn*t,roll=phase+twist*t+.28*sin(9*t+phase)
          const along=t*stretch
          const side=.047*sin(12*t+phase)*t
          const cx=bx+cos(d)*along-az*side,cz=bz+sin(d)*along+ax*side
          const cy=by+tilt*along+arch*sin(4*t)+.06*t*sin(12*t+phase)
          for(let l=0;l<cols;l++){
            const m=2*l/(cols-1)-1
            const off=m*w*(1+.14*sin(42*t+phase+m))
            const ridge=w*(m*m*.39+.074*sin(8*m+9*t))
            const lat=off*cos(roll)-ridge*sin(roll)
            const vert=off*sin(roll)+ridge*cos(roll)
            const shade=(.53+.47*sin(2.4*t)+.3*abs(m))*exposure
            const id=vertex(cx-az*lat,cy+vert,cz+ax*lat,pigment,shade,l/(cols-1),t,flex,t*t,phase-t*4.3)
            if(k&&l)quad(id-cols-1,id-cols,id-1,id)
          }
        }
      }
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geometry.setAttribute('surge',new T.Float32BufferAttribute(wave,3))
  geometry.setIndex(faces);geometry.computeVertexNormals()
  const map=makeBladeMap(rnd)
  const material=new T.MeshStandardMaterial({vertexColors:true,map,bumpMap:lite?null:map,bumpScale:.0017,roughness:.56,side:T.DoubleSide})
  animateKelp(material,clock)
  const plants=new T.Mesh(geometry,material)
  // Matching sway in the depth pass prevents shadows from detaching.
  if(!lite){
    const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide})
    animateKelp(depth,clock)
    plants.customDepthMaterial=depth
    material.addEventListener('dispose',()=>depth.dispose())
  }
  scene.add(plants)
  return time=>{clock.value=time}
}

// Purple and red urchins cling to the exposed faces of the granite.
function urchins(scene,reef,rocks,lite) {
  const shell=new T.IcosahedronGeometry(.54,lite?1:2)
  const p=shell.attributes.position
  const pos=[],rgb=[]
  const a=new V(),b=new V(),c=new V(),tip=new V()
  for(let i=0;i<p.count;i+=3){
    a.fromBufferAttribute(p,i);b.fromBufferAttribute(p,i+1);c.fromBufferAttribute(p,i+2)
    tip.copy(a).add(b).add(c).setLength(.96+.15*cos(i*4.85))
    for(const [u,v] of [[a,b],[b,c],[c,a]]){
      pos.push(u.x,u.y,u.z,v.x,v.y,v.z,tip.x,tip.y,tip.z)
      rgb.push(.09,.08,.19,.16,.17,.22,1.49,1.56,1.44)
    }
  }
  shell.dispose()
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  geo.computeVertexNormals()
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.36})
  const bed=new T.InstancedMesh(geo,mat,lite?24:48)
  const m=new T.Matrix4(),o=new T.Object3D(),surface=reef.geometry.attributes.position
  let j=0
  for(let i=0;i<rocks.length&&j<bed.count;i++){
    const {x,z,r}=rocks[i]
    if(r<.42||hypot(x,z)>9)continue
    reef.getMatrixAt(i,m)
    const k=Math.floor(surface.count*(.17+.08*sin(i*7.1)))
    o.position.fromBufferAttribute(surface,k).applyMatrix4(m)
    o.position.y+=.028
    o.rotation.set(0,i*1.573,.17*sin(i))
    o.scale.setScalar(.115+.041*sin(i*8));o.updateMatrix()
    bed.setMatrixAt(j,o.matrix)
    bed.setColorAt(j++,color(i%3?0xa670eb:0xdf4343))
  }
  bed.count=j
  scene.add(bed)
}

// A narrow swim-through bordered by granite shelves. Colonies are anchored
// to the same outcrops that constrain free swimming.
function habitat(scene,lite,stone,rnd) {
  const roots=[],rocks=[]
  const range=(a,b)=>a+rnd()*(b-a)
  const plank=(x,z,r,h,level)=>{
    const y=floor(x,z)
    rocks.push({x,y,z,r,h})
    roots.push({x,y:y+h*.68,z,level})
    for(let i=0;i<5;i++){
      const a=i*2.39,b=range(.72,1.33)*r
      const px=x+b*cos(a),pz=z+b*sin(a)
      rocks.push({x:px,y:floor(px,pz),z:pz,r:r*range(.28,.65),h:h*range(.21,.56)})
    }
  }
  for(const [x,z,r,h] of [[-2.56,.42,1.23,1.59],[2.78,-.49,1.21,1.74],[-3.63,-3.18,1.41,2.14],
    [4.83,-4.76,1.85,1.26],[-1.54,-6.07,1.41,1.04],[1.68,-7.07,.86,1.51],
    [-2.77,3.54,1.06,1.12],[3.16,4.17,1.21,1.33]]){
    plank(x,z,r,h,0)
  }
  for(let i=0;i<(lite?45:81);i++){
    const a=2.39996*i,r=sqrt(33+i*(lite?8.51:6.14))
    const x=r*cos(a),z=r*sin(a)
    if(roots.some(p=>hypot(x-p.x,z-p.z)<2.05))continue
    plank(x,z,range(.59,1.54),range(.58,2.83),r<11?1:2)
  }
  for(let i=0;i<(lite?99:206);i++){
    const a=i*2.39996,r=range(.27,12),x=r*cos(a),z=r*sin(a)
    rocks.push({x,y:floor(x,z),z,r:range(.055,.37),h:range(.055,.23)})
  }
  const geo=new T.SphereGeometry(1,lite?9:12,lite?7:9)
  const p=geo.attributes.position, shades=[]
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const fault=sin(6*x+4*z)*sin(9*y+4*x)+.43*cos(12*y+5*z)
    const r=1+.184*fault+.077*cos(7*y+3*x)
    const h=y+.13*fault+.052*cos(11*z-13*x)
    p.setXYZ(i,r*x+.15*y,h,r*z)
    const ao=max(.045,.45+.54*y+.22*fault)
    shades.push(ao*.77,ao,ao*.92)
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(shades,3))
  geo.computeVertexNormals()
  const mat=new T.MeshStandardMaterial({vertexColors:true,map:stone,bumpMap:stone,bumpScale:.043,roughness:.89})
  const reef=new T.InstancedMesh(geo,mat,rocks.length)
  const o=new T.Object3D()
  rocks.forEach(({x,y,z,r,h},i)=>{
    o.position.set(x,y,z);o.rotation.set(0,range(0,TAU),range(-.16,.16))
    o.scale.set(r,h,r*range(.68,1.08));o.updateMatrix()
    reef.setMatrixAt(i,o.matrix)
    reef.setColorAt(i,color(rnd()<.28?0xbc6580:0xc2b690).multiplyScalar(range(1.17,2.16)))
  })
  scene.add(reef)
  urchins(scene,reef,rocks,lite)
  const coast=new T.PlaneGeometry(90,90,128,128).rotateX(-PI/2)
  const v=coast.attributes.position,shade=[]
  for(let i=0;i<v.count;i++){
    const x=v.getX(i),z=v.getZ(i)
    v.setY(i,floor(x,z))
    const f=range(.39,.91)*(.84+.21*cos(z*2.1+x*.53))
    shade.push(f,f,f*.74)
  }
  coast.setAttribute('color',new T.Float32BufferAttribute(shade,3))
  coast.computeVertexNormals()
  const m=stone.clone()
  m.repeat.set(28,28);m.needsUpdate=true
  const bottom=new T.Mesh(coast,new T.MeshStandardMaterial({map:m,bumpMap:m,bumpScale:.033,vertexColors:true,roughness:.95}))
  bottom.name='sand'
  scene.add(bottom)
  const edges=rocks.filter(b=>b.r>.38)
  function constrain(p,previous){
    if(p.y>0)return
    for(const {x,y,z,r,h} of edges){
      const a=r*1.14+.26,b=h*1.13+.28,dx=p.x-x,dz=p.z-z
      if(abs(dx)>a||abs(dz)>a||p.y>y+b)continue
      const u=dx/a,v=dz/a,w=max(.001,(p.y-y)/b)
      const d=hypot(u,v,w)
      if(d<1){
        p.x=x+a*u/d;p.z=z+a*v/d;p.y=y+b*w/d
      }
    }
    p.y=max(floor(p.x,p.z)+.6,p.y)
  }
  return {roots,constrain}
}

function scales(rnd) {
  const canvas=document.createElement('canvas')
  canvas.width=1024;canvas.height=512
  const c=canvas.getContext('2d')
  c.setTransform(1024,0,0,-1024,512,256)
  const wash=c.createLinearGradient(0,.18,0,-.179)
  for(const [t,col] of [[0,'#a64214'],[.29,'#fa7918'],[.57,'#ff9126'],[.82,'#f9750e'],[1,'#ffb541']])wash.addColorStop(t,col)
  c.fillStyle=wash;c.fillRect(-.5,-.25,1,.5)
  function dot(x,y,r,fill){
    c.fillStyle=fill;c.beginPath();c.arc(x,y,r,0,TAU);c.fill()
  }
  for(let i=-17;i<17;i++)for(let j=-10;j<=14;j++){
    const x=.017*i+.008*(j%2),y=.0132*j+.036*sin(x*5+.59)
    if(x>.16-.28*y)continue
    dot(x,y,.009,rnd()<.48?'#6625096f':'#eb4a1393')
    dot(x+.003,y+.001,.007,rnd()<.55?'#ffcd565e':'#ffb04136')
  }
  c.beginPath();c.moveTo(.13,.129)
  c.bezierCurveTo(.151,.049,.10,-.009,.12,-.056)
  c.quadraticCurveTo(.141,-.119,.241,-.092)
  c.strokeStyle='#91240b';c.lineWidth=.0043;c.stroke()
  c.beginPath();c.moveTo(.31,-.02);c.lineTo(.235,-.036)
  c.strokeStyle='#842506';c.lineWidth=.004;c.stroke()
  dot(.217,.031,.035,'#b64419')
  dot(.217,.031,.029,'#f6b447')
  dot(.217,.031,.026,'#271a14')
  dot(.218,.033,.021,'#735431')
  dot(.218,.034,.017,'#130d0a')
  dot(.224,.041,.0045,'#fffed4')
  dot(.274,.009,.003,'#602516')
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4;map.flipY=false
  return map
}

// Broad sides and a blunt facial profile distinguish the garibaldi from
// fast, streamlined schooling fish. Each fin has individual stiff rays.
function garibaldi(scene,rnd){
  const pos=[],rgb=[],uv=[],faces=[]
  function vertex(x,y,z,l,u=.5+x,v=.5-y*2){
    pos.push(x,y,z);rgb.push(l,l,l);uv.push(u,v)
    return pos.length/3-1
  }
  const body=[
    [-.285,-.011,.036,.009],[-.215,-.006,.052,.023],[-.16,0,.098,.043],
    [-.08,.005,.143,.062],[0,.007,.16,.075],[.08,.004,.161,.078],
    [.15,.005,.142,.073],[.212,.006,.105,.055],[.25,.011,.078,.042],
    [.281,.003,.041,.030],[.307,-.008,.019,.016],[.31,-.01,.003,.001]]
  const curve=new T.CatmullRomCurve3(body.map(([x,y,a])=>new V(x,y,a)))
  const shape=new T.CatmullRomCurve3(body.map(([x,y,a,w])=>new V(x,y,w)))
  for(let i=0;i<=36;i++){
    const {x,y,z:h}=curve.getPoint(i/36),w=shape.getPoint(i/36).z
    for(let j=0;j<20;j++){
      const a=j*TAU/20
      const k=vertex(x,y+h*cos(a),w*sin(a),1)
      if(i){
        const b=j===19?k-19:k+1
        faces.push(k-20,b-20,k,k,b-20,b)
      }
    }
  }
  function fin(n,ray) {
    for(let i=0;i<=n;i++){
      const [x,y,z,a,b,c]=ray(i/n)
      for(let j=0;j<=4;j++){
        const s=(j/4)*(i%2?.94:1)
        const k=vertex(x+(a-x)*s,y+(b-y)*s,z+(c-z)*s,(i%2?.49:1.04)*(1.08-.3*s),.787,.5-.24*s)
        if(i*j)faces.push(k-6,k-1,k,k,k-5,k-6)
      }
    }
  }
  fin(39,t=>[-.219,-.042+.076*t,0,-.427+.048*sin(t*PI),-.116+.229*t,0])
  fin(46,t=>[.153-.331*t,.116-.076*t+.045*sin(t*PI),0,.153-.41*t,.115+.13*sin(t*2.51)-.132*t*t,0])
  fin(31,t=>[.028-.214*t,-.138+.103*t,0,.031-.265*t,-.14+.063*t-.067*sin(t*PI),0])
  for(const s of [-1,1]){
    fin(22,t=>[.116,-.024-.042*t,.066*s,-.013-.061*sin(2.93*t),-.123+.113*t,(.107+.021*sin(PI*t))*s])
    fin(9,t=>[.12-.07*t,-.135,.027*s,.045-.101*t,-.198+.053*t,.053*s])
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  geometry.setIndex(faces);geometry.computeVertexNormals()
  const map=scales(rnd)
  const material=new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.00079,vertexColors:true,roughness:.49,side:T.DoubleSide,
    emissiveMap:map,emissive:0xff7c33,emissiveIntensity:.23})
  const fish=new T.Mesh(geometry,material)
  const focus=fish.position
  scene.add(fish)
  const positions=geometry.attributes.position,rest=positions.array.slice()
  const companions=[]
  for(let i=0;i<5;i++){
    const m=new T.Mesh(geometry,material)
    m.scale.setScalar(.52+rnd()*.31);companions.push(m);scene.add(m)
  }
  function update(t){
    // Lateral body wave accelerates into a short burst at each turn.
    const phase=t*9+.31*sin(t*1.53)
    for(let i=0;i<positions.count;i++){
      const x=rest[i*3],u=max(0,.14-x)
      positions.setZ(i,rest[3*i+2]+.32*u*u*sin(phase+8.8*x))
    }
    positions.needsUpdate=true
    geometry.computeVertexNormals()
    const a=t*.375-.48
    focus.set(-.98*sin(a),-.56+.41*sin(t*.71)+.24*sin(a*2),-.47+.69*cos(a))
    fish.rotation.set(.065*sin(t*1.1),Math.atan2(.69*sin(a),-.98*cos(a))+.063*sin(phase),.15*cos(t*.71),'YXZ')
    companions.forEach((m,i)=>{
      const b=t*(.22+.013*i)+2.35*i
      m.position.set(1.48*sin(b),-1.6+i*.49+.32*sin(b*2.4),-2.55-i*.56+.81*cos(b))
      m.rotation.set(.038*cos(b),Math.atan2(.81*sin(b),1.48*cos(b))+.051*sin(phase),.16*cos(2.4*b),'YXZ')
    })
  }
  return {focus,update}
}

export function kelp(scene,lite,stone){
  let seed=81417
  const rnd=()=>(seed=Math.imul(seed,48271)>>>0)/4294967296
  const {roots,constrain}=habitat(scene,lite,stone,rnd)
  const sway=forest(scene,lite,roots,rnd)
  const school=garibaldi(scene,rnd),focus=school.focus
  return {
    floor,constrain,focus,
    update(t){sway(t);school.update(t)},
    camera(t,eye,target,aspect){
      const d=(1.64+.29*cos(t*.43))*max(.98,.89/aspect)
      const dive=pow(.5-.5*cos(t*.245),3)
      eye.set(focus.x*.76-.22+.12*sin(t*.4),focus.y-.57-.15*cos(t*.51)+1.62*dive,focus.z+d)
      target.copy(focus)
      target.y+=.105-.13*dive
      target.x-=.113*cos(.37*t)
    }
  }
}
