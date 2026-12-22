import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {seeded,rubble,grid,stoneMesh,shaft} from './terrain'
import {seabed} from './seabed'
import {shoals} from './shoals'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
const {sin,cos,hypot,min,max,abs,PI,floor,pow}=Math
const TAU=2*PI,V=(...a)=>new T.Vector3(...a), C=(hex,n=1)=>new T.Color(hex).multiplyScalar(n)
const clamp=T.MathUtils.clamp
export {angelita,silfra,yonaguni,blueHole}

// Lava walls and joints in the sandstone share this chipped slab primitive.
// Texture scale is metric and joint shade increases towards the lower seam.
function slab(x,y,z,w,h,d,angle,color,wear){
  const g=new RoundedBoxGeometry(w,h,d,2,min(w,h,d)*.11)
  const {position:p,normal:n,uv}=g.attributes
  const colors=new T.BufferAttribute(new Float32Array(p.count*3),3)
  for(let i=0;i<p.count;i++){
    const a=p.getX(i),b=p.getY(i),c=p.getZ(i)
    const crack=sin(a*7+z+b)*sin(c*2.7+x+a)+.43*sin(c*14+b*12)+.32*sin(a*22+c)
    const edge=max(abs(a)/w,abs(c)/d,abs(b)/h)
    const off=wear*crack*(.3+edge)
    p.setXYZ(i,a+off*.65,b+off*.48,c+off)
    const up=abs(n.getY(i))>.65
    uv.setXY(i,(x+(abs(n.getX(i))>.65?c:a))*.36,(z+(up?c:b))*.4)
    const k=(.54+.43*(b/h+.5)+.22*n.getY(i))*(.96+.12*crack+.07*sin(33*b))
    colors.setXYZ(i,color.r*k,color.g*k,color.b*k)
  }
  g.setAttribute('color',colors)
  g.computeVertexNormals()
  g.rotateY(angle).translate(x,y,z)
  return g
}

function silfra(scene,lite,stone){
  const rand=seeded(623),parts=[]
  const mid=z=>1.15*sin(z*.18)+.36*cos(z*.4)
  const width=z=>3.6+.58*sin(.55*z)+.77*sin(.26*z+1)
  const bed=(x,z)=>-5.7+.44*cos(z*.37)+.19*sin(x*1.1+z*.87)+.065*(x-mid(z))**2
  scene.add(seabed(1,bed,[],lite))
  for(const s of [-1,1]){
    for(let z=-34;z<33;){
      const d=1.1+rand()*2.2,k=z+d*.5
      const x=mid(k)+s*(width(k)+1.5)
      const basalt=rand()<.68?0x779ba0:0x797e71
      for(let y=-6;y<10;){
        const h=1.2+rand()*4.1,r=rand()-.5
        const hue=C(basalt,.58+rand()*.45)
        // The fissure widens upwards as the walls lean away from the floor.
        parts.push(slab(x+s*(r+.093*y),y+h*.5,k,3.8,h+.1,d+.36,.15*r,hue,.16))
        y+=h
      }
      z+=d
    }
    stoneMesh(scene,stone,grid(92,14,(u,v)=>{
      const z=76*u-38,y=v*20-7
      return [mid(z)+s*(width(z)+1.4+.4*sin(2*z+y)),y,z,z*.33,y*.37,C(0x536866)]
    }))
  }
  stoneMesh(scene,stone,mergeGeometries(parts),1.25)
  rubble(scene,stone,rand,lite?850:1760,i=>{
    const z=rand()*57-30,sgn=i%2?1:-1
    const dist=width(z)
    const x=mid(z)+sgn*dist*rand()**.59
    const r=(.04+rand()**2*.86)*(.31+abs(x-mid(z))/dist)
    return [x,bed(x,z),z,r,r*(.5+rand()*.51),r*1.3,rand()>.67?0x93a86d:0xc2cdbe,1.08]
  })
  // Thin green mats on projections in the upper, sunlit part of the rift.
  const threads=[],greens=[]
  rubble(scene,stone,rand,lite?220:390,i=>{
    const z=rand()*52-28,side=i%2?1:-1,r=.2+rand()*.76
    const y=rand()*8-2.7
    const x=mid(z)+side*(width(z)-.23+y*.09)
    for(let k=0;k<(lite?7:15);k++){
      const tx=x-side*.9*r,tz=z+(rand()-.5)*r*1.63,len=r*(.43+rand()*.96)
      const phase=rand()*6.28,green=C(rand()<.4?0x659223:0x96a337,.21+rand()*.36)
      let bx=tx,by=y+.2*r,bz=tz
      for(let j=1;j<=6;j++){
        const d=j/6,px=tx-side*.2*sin(d*3+phase*.14)*r,py=y+.2*r-len*d,pz=tz+.15*sin(d*6+phase)+.44*d*d
        const w=.026*(1.12-d)
        threads.push(bx,by,bz-w,px,py,pz-w,bx,by,bz+w,bx,by,bz+w,px,py,pz-w,px,py,pz+w)
        for(let v=0;v<6;v++)greens.push(green.r,green.g,green.b)
        bx=px;by=py;bz=pz
      }
    }
    return [x,y,z,r,r*.39,r*1.36,
      rand()<.63?0xa4be50:0x759540,1.54,-.22,.4*sin(z),.17]
  })
  const algae=new T.BufferGeometry()
  algae.setAttribute('position',new T.Float32BufferAttribute(threads,3))
  algae.setAttribute('color',new T.Float32BufferAttribute(greens,3))
  algae.computeVertexNormals()
  const stems=new T.Mesh(algae,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide}))
  stems.userData.noShadow=true
  scene.add(stems)
  const focus=V()
  function camera(t,eye,target){
    const z=4-10*sin(t*.097)
    eye.set(mid(z)+.27*sin(t*.43),-.62+.94*sin(t*.22),z)
    target.set(mid(z-6),-.92+1.6*cos(t*.21),z-6)
    focus.copy(target)
  }
  function constrain(p){
    const m=mid(p.z),r=max(.8,min(width(p.z-1),width(p.z),width(p.z+1))-1.55)
    p.x=clamp(p.x,m-r,m+r)
    p.y=max(p.y,bed(p.x,p.z)+1.04)
  }
  return {camera,focus,floor:bed,constrain,update(t){stems.position.z=.044*sin(t*1.47)}}
}

function yonaguni(scene,lite,stone){
  const rand=seeded(320),parts=[],platforms=[]
  function platform(x,z,w,d,y){
    platforms.push({x,z,w,d,y})
    // Substantial megaliths, fractured at intervals along the tread.
    let at=x-w*.5
    while(at<x+w*.5-.05){
      const rem=x+w*.5-at
      const len=rem<6?rem:min(rem,2.1+rand()*5.4)
      const top=.17+rand()*.38
      parts.push(slab(at+len*.5,y-top*.5,z,len-.018,top,d,.004*rand(),C(0xe4d4a3,1.1+rand()*.43),.083))
      parts.push(slab(at+len*.5,(y-top-7)*.5,z-.08,len+.01,7+y-top,d-.04,.013*rand(),C(0xa6a08b,.93+rand()*.37),.122))
      at+=len
    }
  }
  platform(-.7,2.9,17,3.8,-4.43)
  platform(-2.2,-.63,22,3.38,-3.85)
  platform(-.83,-3.59,14.4,2.56,-1.7)
  platform(7.7,-3.41,2.73,2.76,-2.62)
  platform(-1.55,-5.27,12.76,.86,-1.12)
  platform(.7,-7.21,17.4,3.04,-.48)
  platform(2.6,-9.6,13.8,1.85,1.65)
  platform(-5.4,-9.79,2.5,2.2,1.23)
  platform(-4.3,-4.68,6.45,3.24,.05)
  platform(-4.3,-6.84,6.43,1.2,.89)
  platform(1,-15,23,9.25,3.05)
  platform(-10,-8,6,12,4.2)
  platform(-9.7,.35,4,5,-.05)
  platform(10.2,-4,4.5,9,-2.36)
  platform(12.1,-13,4,6,2.43)
  stoneMesh(scene,stone,mergeGeometries(parts),1.35)
  const bed=(x,z)=>-6.2+.22*sin(.74*x+z)
  function floor(x,z){
    let h=bed(x,z)
    for(const p of platforms)
      if(abs(x-p.x)<p.w*.5+.32&&abs(z-p.z)<p.d*.5+.32)h=max(h,p.y)
    return h
  }
  scene.add(seabed(2,bed,[],lite))
  rubble(scene,stone,rand,lite?570:1100,()=>{
    const x=rand()*32-16,z=rand()*28-17,y=floor(x,z)
    const r=(y< -5?.98:.135)*(.08+rand()**2)
    return [x,y,z,r,r*.33,r*1.26,0xd1bb93,1.65]
  })
  const swim=shoals(scene,10,[
    [34,0,4.9,-9,7,2.1,-.12,.43,.79,.43,0xacc7d7],
    [23,1,.95,-2,7,1.2,.15,.41,.38,.28,0x819fb4],
    [13,4,-1.12,2,2,1.65,.21,-.57,.82,.22,0xf5c380]
  ])
  const focus=V()
  function camera(t,eye,target,aspect){
    const a=t*.121
    const z=3.82+3.73*cos(a),x=8.83*cos(.63*a)
    eye.set(x,1.51-.69*cos(a)+.33*sin(t*.36),z)
    target.set(x*.24,-.56-.15*cos(a),z-10*max(1,.7/aspect))
    focus.copy(target)
  }
  return {camera,focus,floor,update:swim}
}

// A radial limestone shaft with an undercut lip. The same profile defines
// the swimming envelope as well as the visible rock.
function well(scene,lite,stone,radius,top,base,brightness) {
  const geo=grid(lite?160:278,lite?60:108,(u,v)=>{
    const a=TAU*u,h=base+(top-base)*v
    const stripe=.42*sin(16*a+h*.25)+.17*sin(37*a-h*.8)+.11*sin(79*a+h*3)
    const r=radius(h)+stripe+.13*sin(88*a)*sin(h*4)+.48*cos(7*a+.3*h)
    const y=h+.23*cos(a*8)+.18*sin(a*22+h)
    return [r*cos(a),y,r*sin(a),u*23,y*.29,C(0xa6a090,brightness*(.84+.19*sin(7*h+stripe)-.24*stripe))]
  })
  stoneMesh(scene,stone,geo)
}
function radialLimit(p,maxR){
  const k=min(1,maxR/max(.01,hypot(p.x,p.z)))
  p.x*=k;p.z*=k
}

function angelita(scene,lite,stone){
  const rand=seeded(623)
  well(scene,lite,stone,y=>12.5+.66*cos(y),16,-5,.87)
  // Exposed talus of the island rises through the halocline.
  const bed=(x,z)=>-2.42+1.89*Math.exp(-.122*(x*x+z*z))+.12*sin(x*3)*cos(z*2.7)
  const hill=grid(65,65,(u,v)=>{
    const x=12*u-6,z=12*v-6
    return [x,bed(x,z),z,x*.57,z*.55,C(0xb29667,.89+rand()*.65)]
  })
  stoneMesh(scene,stone,hill)
  rubble(scene,stone,rand,lite?166:360,()=>{
    const x=rand()*6-3,z=rand()*6-3,r=rand()**3*.36+.033
    return [x,bed(x,z),z,r,r*.49,r*.75,0x76584b,.95]
  })
  // Eroded trunks with taper, asymmetric forks and exposed root systems.
  const parts=[]
  function fork(p,heading,len,width,depth){
    let h=heading.clone().normalize(),r=width
    const count=depth<2?3:6
    for(let i=0;i<count;i++){
      h.add(V(rand()-.5,rand()-.5,rand()-.5).multiplyScalar(.48)).normalize()
      const d=len/count*(.6+rand()*.7),q=p.clone().addScaledVector(h,d)
      const g=new T.CylinderGeometry(r*.81,r*1.08,d+r*.37,depth<2?5:10,1,true)
      g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),h))
      g.translate((p.x+q.x)/2,(p.y+q.y)/2,(p.z+q.z)/2)
      parts.push(g)
      if(depth&&i>=1&&i%2===1){
        const branch=V(rand()-.5,rand()-.5,rand()-.5).normalize().addScaledVector(h,.48)
        fork(q,branch,len*(.33+rand()*.34),r*.57,depth-1)
      }
      r*=.81;p=q
    }
  }
  for(const [x,z,h,dx,dz] of [[-.8,.25,4.35,-.19,-.12],[1,-.46,3.8,.73,-.12],[-.4,-1.24,2.1,-.85,-.44],[.6,.5,2,.81,.56],[-3.9,-4.5,4.4,-.14,.2],[3.2,-4.2,2,.55,.3]]){
    const base=V(x,bed(x,z)-.1,z)
    fork(base,V(dx,1,dz),h,.07*h,lite?2:3)
    for(let i=0;i<6;i++)fork(base,V(sin(i),-.27,cos(i)),rand()+1.3,.113,1)
  }
  const wood=new T.Mesh(mergeGeometries(parts),new T.MeshStandardMaterial({
    color:0x684930,map:stone,bumpMap:stone,bumpScale:.042,side:T.DoubleSide
  }))
  scene.add(wood)
  // The cloud is a moving, opaque lower layer with translucent banks above.
  const time={value:0}
  for(let i=0;i<3;i++){
    const mist=new T.ShaderMaterial({
      uniforms:{time,layer:{value:i}},transparent:i>0,depthWrite:i===0,side:T.DoubleSide,
      vertexShader:`
        uniform float time,layer;
        varying vec3 wp;
        void main(){
          wp=position;
          wp.y=-1.87+layer*.26+.13*sin(wp.x*1.83-time*.31+layer)*cos(wp.z*1.56+time*.21)
            +.064*sin(wp.x*2.7+wp.z*3.1+time*.36);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(wp,1.);
        }`,
      fragmentShader:`
        varying vec3 wp;
        uniform float time,layer;
        float hash(vec2 p){return fract(sin(dot(mod(p,200.),vec2(41.37,67.18)))*1253.34);}
        float noise(vec2 p){
          vec2 b=floor(p),f=fract(p);
          f=f*f*(3.-2.*f);
          return mix(mix(hash(b),hash(b+vec2(1.,0.)),f.x),
                     mix(hash(b+vec2(0.,1.)),hash(b+1.),f.x),f.y);
        }
        float mist(vec2 q){
          float s=0.,w=.54;
          for(int i=0;i<5;i++){
            s+=w*noise(q);
            q=mat2(1.7,-1.08,1.08,1.7)*q+.33;
            w*=.5;
          }
          return s;
        }
        void main(){
          vec2 p=wp.xz*.78+time*vec2(.018,-.015)+layer*2.7;
          float cloud=mist(p+1.9*mist(p*.77+time*.04));
          float d=distance(wp,cameraPosition);
          float lit=1.-smoothstep(2.,11.,length(wp.xz+vec2(1.,.3)));
          vec3 fog=mix(vec3(.086,.232,.207),vec3(.69,.85,.66),cloud*(.39+lit*.58)+.078*layer);
          fog=mix(fog,vec3(.008,.142,.19),smoothstep(3.,16.,d));
          gl_FragColor=vec4(fog,layer<.5?1.:smoothstep(.31,.77,cloud)*.85);
        }`
    })
    const fog=new T.Mesh(new T.PlaneGeometry(34,34,88,88).rotateX(-PI/2),mist)
    fog.renderOrder=i
    scene.add(fog)
  }
  const beams=Array.from({length:11},()=>{
    const x=rand()*8-4,z=rand()*6-5,w=.29+rand()*1.23
    return shaft(scene,V(x+3.3,12,z-2),V(x-1.6,-4,z+1),w*.47,w,0xb6ffca,.078)
  })
  const focus=V(0,.42,0)
  function camera(t,eye,target,aspect){
    const a=t*.095+.36,d=min(9.4,6.32*max(1,.83/aspect))+.66*sin(.23*t)
    eye.set(d*sin(a),1.2+1.29*cos(t*.27),d*cos(a))
    target.copy(focus)
  }
  function constrain(p){
    radialLimit(p,10.3)
    const d=hypot(p.x,p.z)
    if(d<3.36&&p.y<4){
      p.x*=3.36/max(.01,d);p.z*=3.36/max(.01,d)
    }
  }
  return {camera,focus,floor:(x,z)=>max(-1.6,bed(x,z)),constrain,
    update(t){time.value=t;beams.forEach(light=>light(t))}}
}

function blueHole(scene,lite,stone){
  const rand=seeded(330)
  const radius=y=>11.6-4.9*Math.tanh((y-3.68)*.99)+.64*sin(.61*y)
  well(scene,lite,stone,radius,14,-30,1.35)
  const pieces=[],spikes=[]
  function stalactite(x,z,w,len,y){
    const freq=4+floor(5*rand()),angle=TAU*rand()
    const dx=.18*len*(rand()-.5),dz=.14*len*(rand()-.5)
    pieces.push(grid(lite?10:17,lite?13:24,(u,t)=>{
      const a=TAU*u
      const ridges=.107*cos(freq*a+t*3)+.087*sin(7*a-3*t)+.049*sin(24*a+2*t)
      const band=.053*sin(53*t+3*cos(a*3))+.047*cos(t*117+2*cos(a*5))
      const girth=w*(.022+pow(1-t,1.22)*(.89+band+ridges)+.51*pow(1-t,9))
      return [x+t*dx+cos(a)*girth,y-len*t,z+t*dz+sin(a)*girth,
        u*2.7+angle,t*len*.35,C(0xe4cda9,1.24+2*ridges+1.79*band)]
    }))
    spikes.push({x,z,w,y:y-len,dx,dz})
  }
  for(let i=0;i<59;i++){
    const a=TAU*i/59,r=8.5+rand()*5.37
    const x=cos(a)*r,z=sin(a)*r
    const w=.41+rand()**1.6*1.41,len=3+rand()**1.42*9.36
    stalactite(x,z,w,len,5.63)
    for(let j=0;j<(lite?2:5);j++){
      const b=j*2.4+a
      stalactite(x+w*cos(b),z+w*sin(b),w*(.18+rand()*.41),len*(.26+rand()*.55),5.58)
    }
  }
  stoneMesh(scene,stone,mergeGeometries(pieces),1.43)
  const beams=Array.from({length:15},()=>{
    const x=rand()*8-4,z=rand()*6-3,w=.35+rand()*1.66
    return shaft(scene,V(x+2,11,z-2),V(x-3,-14,z+3),w*.61,w*1.72,0x68cfff,.078)
  })
  const focus=V()
  function camera(t,eye,target){
    const a=.43+.081*t,b=a+1.84+.49*sin(t*.23)
    eye.set(5.65*sin(a),-2.31+.86*cos(.25*t),5.65*cos(a))
    target.set(9.2*sin(b),1.91+.6*cos(.27*t),9.2*cos(b))
    focus.copy(target)
  }
  function constrain(p){
    radialLimit(p,radius(p.y)-1.96)
    for(const s of spikes){
      if(p.y<s.y-.4)continue
      const k=clamp((5.6-p.y)/(5.6-s.y),0,1),x=s.x+k*s.dx,z=s.z+k*s.dz
      const d=hypot(p.x-x,p.z-z),r=.44+1.19*s.w*(1-k)
      if(d<r&&d>.001){
        p.x=x+(p.x-x)*r/d;p.z=z+(p.z-z)*r/d
      }
    }
  }
  return {camera,focus,floor:()=>-11,constrain,update(t){beams.forEach(light=>light(t))}}
}
