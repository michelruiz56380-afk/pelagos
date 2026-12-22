import * as T from 'three'
import {seabed} from './seabed'
import {shoals} from './shoals'

const {sin,cos,PI,abs,sqrt,max,min}=Math
const TAU=2*PI
const point=(x,y,z)=>new T.Vector3(x,y,z)
const clamp=T.MathUtils.clamp
const up=point(0,1,0)
const q=new T.Quaternion(), matrix=new T.Matrix4()

// The same steel is alternately bare, oxidised and coated in calcareous growth.
// Periodic octaves keep the seams between neighbouring riveted plates subtle.
function corrosion(rand){
  const n=512, pixels=new Uint8ClampedArray(n*n*4)
  const field=Float32Array.from({length:65536},()=>rand()-.5)
  function noise(x,y,w,h=w){
    x=x*w/n; y=y*h/n
    const a=Math.floor(x),b=Math.floor(y),u=x-a,v=y-b
    const i=a&(w-1),j=(a+1)&(w-1),k=256*(b&(h-1)),l=256*((b+1)&(h-1))
    return (field[i+k]*(1-u)+field[j+k]*u)*(1-v)+(field[i+l]*(1-u)+field[j+l]*u)*v
  }
  for(let y=0;y<n;y++) for(let x=0;x<n;x++){
    const pits=noise(x,y,128), flakes=noise(x,y,64), spots=noise(x,y,32)
    const metal=noise(x,y,8)+.73*noise(x,y,16)+.56*spots+.47*flakes+.36*pits
    const streak=noise(x,y,128,8)
    const rust=clamp(.17+metal*1.72+streak*.4,0,1)
    const l=156+metal*21+68*flakes+70*pits+streak*40+118*(rand()-.5)
    const shell=clamp((abs(metal+.14*spots)-.48)*360,0,92)
    const scar=rand()>.976?66:0
    const c=l+shell+scar
    const offset=4*(x+y*n)
    pixels[offset]=c+47*rust
    pixels[offset+1]=c+6-54*rust
    pixels[offset+2]=c-7-83*rust
    pixels[offset+3]=255
  }
  const map=new T.DataTexture(new Uint8Array(pixels.buffer),n,n)
  map.colorSpace=T.SRGBColorSpace
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.generateMipmaps=true
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.needsUpdate=true
  return map
}

// Compact interpretation of the forward cargo section and bridge. The
// dimensions and layout are for exploration, not an archaeological survey.
export function wreck(scene,lite,stone){
  let seed=57642
  const rand=()=>(seed=Math.imul(seed,48271)>>>0)/4294967296
  const jitter=()=>rand()*2-1
  const pos=[], norms=[], tint=[], uv=[], indices=[]
  const thisPoint=new T.Vector3(), normal=new T.Vector3(), rot=new T.Matrix3(), shade=new T.Color()
  const cube=new T.BoxGeometry(), pipe=new T.CylinderGeometry(1,1,1,lite?7:10)
  const cable=new T.CylinderGeometry(1,1,1,5,1,true)
  const stonelet=new T.IcosahedronGeometry(1,0)
  const coarse=new T.IcosahedronGeometry(1,1)
  const rings=new Map()
  function emit(p,n,c,f){
    pos.push(p.x,p.y,p.z)
    norms.push(n.x,n.y,n.z)
    tint.push(c.r*f,c.g*f,c.b*f)
    // Project in world units so small and large ironwork share a grain size.
    if(abs(n.y)>.68)uv.push(.32*p.x,.32*p.z)
    else uv.push(.32*(n.z*p.x-n.x*p.z)+.032*p.y,.31*p.y)
  }
  function put(g,c,p,scale,quaternion){
    matrix.compose(p,quaternion,scale)
    rot.getNormalMatrix(matrix)
    const start=pos.length/3, a=g.attributes
    shade.setHex(c)
    for(let i=0;i<a.position.count;i++){
      thisPoint.fromBufferAttribute(a.position,i).applyMatrix4(matrix)
      normal.fromBufferAttribute(a.normal,i).applyMatrix3(rot).normalize()
      emit(thisPoint,normal,shade,.9+.14*normal.y+.12*jitter())
      if(!g.index)indices.push(start+i)
    }
    if(g.index) for(const j of g.index.array)indices.push(start+j)
  }
  function box(x,y,z,w,h,d,c,ry=0,rz=0,rx=0){
    put(cube,c,point(x,y,z),point(w,h,d),q.setFromEuler(new T.Euler(rx,ry,rz,'YXZ')))
  }
  function beam(a,b,r,c,thin=false){
    const len=b.distanceTo(a)
    if(len<.0001)return
    put(thin?cable:pipe,c,a.clone().lerp(b,.5),point(r,len,r),
      q.setFromUnitVectors(up,b.clone().sub(a).normalize()))
  }
  function wire(a,b,r,c,sag=.08){
    const m=a.clone().lerp(b,.5)
    m.y-=sag
    beam(a,m,r,c,true); beam(m,b,r,c,true)
  }
  function ring(p,rad,thick,c,ry=0,rx=0,rz=0,sx=1){
    const ratio=thick/rad
    if(!rings.has(ratio))rings.set(ratio,new T.TorusGeometry(1,ratio,lite?5:7,lite?12:19))
    put(rings.get(ratio),c,p,point(rad*sx,rad,rad),q.setFromEuler(new T.Euler(rx,ry,rz,'ZXY')))
  }
  function quad(a,b,c,d,colour,l=1,h=1){
    const start=pos.length/3
    normal.crossVectors(b.clone().sub(a),c.clone().sub(a)).normalize()
    shade.setHex(colour)
    emit(a,normal,shade,l);emit(b,normal,shade,l);emit(c,normal,shade,h);emit(d,normal,shade,h)
    indices.push(start,start+1,start+2,start,start+2,start+3)
  }
  const iron=0xaa8363, oxide=0xc16e39, dark=0x48352a, black=0x211c1c
  const brass=0xe8c384, flake=0xf2dab0, moss=0x9ca578, white=0xede6d3
  const growth=[0xcc632e,0xd78f32,0xc34128,0xdb5744,0xf2ba62,0x862d16]
  function crust(p,size,colour,high=false){
    put(high?coarse:stonelet,colour,p,point(size,size*(.58+.35*rand()),size*(.76+.4*rand())),
      q.setFromEuler(new T.Euler(jitter(),jitter()*3,jitter())))
  }
  function fans(p,size,angle){
    const side=point(cos(angle),0,sin(angle))
    const col=growth[Math.floor(rand()*growth.length)]
    function split(start,theta,len,w,level){
      const end=start.clone().addScaledVector(side,len*sin(theta))
      end.y+=len*cos(theta)
      end.z+=len*.29*jitter()
      const a=side.clone().multiplyScalar(w*cos(theta));a.y=-w*sin(theta)
      quad(start.clone().sub(a),start.clone().add(a),end.clone().add(a),end.clone().sub(a),col,level?.64:.99,1.56)
      if(level)for(const d of [-1,1])split(end,.79*theta+d*(.13+.48*rand()),len*(.74+.23*rand()),w*.73,level-1)
    }
    for(let i=-2;i<=2;i++)split(p,.44*i,.29*size,.019*size,lite?3:5)
  }

  // Hull stations run aft from the raked stem, with a raised forecastle.
  function halfWidth(z){
    const u=clamp((6.4-z)/7.6,0,1)
    return .055+4.65*(1-(1-u)**1.39)
  }
  function edge(s,z,y){
    const drop=clamp((1.1-y)/7.65,0,1)
    return point(s*halfWidth(z)*(1-.18*drop**3),y,z-1.6*drop*(1-clamp((6.4-z)/8,0,1)))
  }
  const forwardZ=6.4, step=.8, end=-26.4
  const hull=[0xb68e74,0xa88e72,0xaa8468,0x9d7c65,0xa97b64]
  for(const s of [-1,1]){
    let rail=null
    for(let j=0;j<41;j++){
      const z=forwardZ-j*step, next=z-step, deck=j<9?1.12:-.58
      const top=edge(s,z,deck), aft=edge(s,next,deck)
      for(let y=-6.66;y<deck-.001;y+=1.3){
        const y2=min(deck,y+1.3)
        const a=edge(s,z,y),b=edge(s,next,y),c=edge(s,next,y2),d=edge(s,z,y2)
        const light=.21+.74*clamp((y+6.6)/4,0,1)
        quad(a,b,c,d,hull[Math.floor(rand()*hull.length)],light*.87,light)
        beam(c,d,y2===deck?.085:.023,y2===deck?iron:dark,true)
        if((j+Math.round(y))%3===0)beam(a,d,.018,dark,true)
        if(j<26&&rand()>.35){
          const p=a.clone().lerp(c,rand())
          for(let k=0;k<(lite?3:7);k++)crust(p.clone().add(point(jitter()*.046,jitter()*.095,jitter()*.126)),.06+.084*rand(),rand()<.77?iron:oxide)
        }
      }
      if(j<9){
        quad(point(0,deck,z),top,aft,point(0,deck,next),0xbab398)
        beam(point(0,deck,z),top,.019,dark,true)
      }
      for(let k=0;k<(lite?3:7);k++){
        const p=top.clone().lerp(aft,rand())
        const c=rand()<.56?moss:rand()<.46?oxide:flake
        crust(p,.068+rand()*.106,c)
        if(j<28&&rand()<.077)fans(p,.25+.75*rand(),jitter()*2)
      }
      if(j%2===0||j===9){
        const bent=j===6||j===16||j===26
        const base=top.clone()
        const post=base.clone().add(point(s*(bent?.48:.062*jitter()),bent?.47:.94+.051*jitter(),.1*jitter()))
        beam(base,post,.041,iron)
        if(rail&&j!==10&&j!==9&&j!==14&&j!==22){
          beam(post,rail.post,.034,flake)
          wire(base.clone().lerp(post,.51),rail.base.clone().lerp(rail.post,.51),.019,iron,.04+rand()*.09)
        }
        rail={base,post}
      }
    }
    // Side deck beside the two holds.
    box(s*3.88,-.707,-13.6,1.65,.25,25.6,0xb7af8d)
    for(let z=-2;z>-25;z-=2){
      const p=point(4.708*s,-1.37,z)
      ring(p,.178,.035,0xd5a169,s*PI/2)
      beam(p.clone().add(point(-s*.04,0,0)),p.clone().add(point(s*.016,0,0)),.158,black)
    }
    for(const z of [-1.52,-6.8,-11.65,-19.35]){
      box(s*4.06,-.53,z,.72,.125,1.4,dark)
      for(const dz of [-.35,.35]){
        const x=s*4.06
        beam(point(x,-.51,z+dz),point(x,-.125,z+dz),.157,iron)
        beam(point(x,-.15,z+dz),point(x,-.064,z+dz),.209,flake)
      }
    }
  }
  // Close the exposed bulkhead at the back of the playable bow section.
  for(let y=-6.66;y<-.58;y+=1.3){
    const top=min(-.58,y+1.3)
    const a=edge(-1,end,y),b=edge(1,end,y),c=edge(1,end,top),d=edge(-1,end,top)
    quad(a,b,c,d,iron,.42,.67)
    beam(c,d,.058,dark,true)
  }
  for(let i=-3;i<=3;i++)box(i*1.23,-3.48,end-.04,.135,5.78,.11,dark)
  // Hawse pipes, alternating studded chain links and stocked anchors.
  beam(point(0,-6.48,4.84),point(0,1.19,6.43),.12,oxide)
  box(0,.27,-.8,9.42,1.71,.12,iron)
  for(const s of [-1,1]){
    const c=edge(s,3.8,.22)
    const angle=s*.98
    const at=(u,v,d)=>c.clone().add(point(cos(angle)*u+sin(angle)*d,v,-sin(angle)*u+cos(angle)*d))
    ring(at(0,0,.03),.36,.127,brass,angle)
    beam(at(0,0,-.045),at(0,0,.079),.35,black)
    for(let j=0;j<5;j++)ring(at(0,-.178*j,.18),.13,.044,iron,angle+(j%2?PI/2:0),.02,.08,.56)
    beam(at(0,-.81,.18),at(-.08,-2.61,.12),.122,oxide)
    beam(at(-.68,-1.04,.18),at(.68,-1.04,.18),.088,iron)
    for(const sign of [-1,1]){
      const arm=at(.59*sign,-2.38,.14),lip=at(.93*sign,-1.87,.17)
      beam(at(-.08,-2.61,.12),arm,.143,iron)
      beam(arm,lip,.103,iron)
      quad(arm,at(.57*sign,-2.23,.33),at(.94*sign,-1.67,.31),at(1.05*sign,-1.94,.18),oxide)
    }
  }
  // Windlass, flanged cable drums, warping heads and chain runs.
  function windlass(z,y){
    box(0,y+.112,z,3.47,.224,1.36,dark)
    beam(point(-1.92,y+.56,z),point(1.92,y+.56,z),.14,iron)
    for(const s of [-1,1]){
      box(s*.32,y+.48,z,.21,.64,1.1,iron)
      for(const [a,b,r,c] of [[.45,1.28,.32,dark],[.44,.55,.49,flake],[1.24,1.35,.49,iron],[1.53,1.88,.26,oxide],[1.81,1.92,.337,brass]])
        beam(point(s*a,y+.56,z),point(s*b,y+.56,z),r,c)
      for(let i=0;i<8;i++)ring(point(s*(.59+.084*i),y+.56,z),.324,.035,iron,s*PI/2)
    }
  }
  windlass(.61,1.12)
  for(const s of [-1,1]){
    for(let j=0;j<21;j++){
      const f=j/20
      ring(point(s*(.97+.19*f),1.198+.35*(1-f)**14,1.12+j*.154),.117,.03,iron,0,PI/2,j%2?PI/2:0,.68)
    }
    const p=point(s*1.13,1.16,4.15)
    ring(p,.278,.092,brass,0,PI/2)
    beam(p,point(p.x,1.19,p.z),.27,black)
    beam(point(3.14*s,-.62,-1.41),point(3.14*s,1.16,-.74),.063,oxide)
    for(let i=0;i<7;i++)box(3.55*s,-.47+i*.235,-1.52+i*.103,.78,.062,.293,iron)
  }
  const flag=point(0,3.41,5.78)
  beam(point(0,1.08,5.76),flag,.068,iron)
  wire(flag,point(-1.27,1.71,4.67),.012,iron,.21)
  // Sunshine enters the open hatchways. The unlit hold sides carry the
  // silhouettes of the vertical frames and two rows of vehicles.
  const holds=[-4.77,-14.06]
  for(const z of holds){
    box(0,-3.85,z,6.42,.25,5.91,0x443832)
    for(const s of [-1,1]){
      box(s*3.12,-2.09,z,.14,3.39,5.91,0x624b3b)
      box(0,-2.09,z+s*2.88,6.34,3.39,.14,0x534031)
      box(3.13*s,-.23,z,.23,.69,5.98,oxide)
      box(0,-.23,z+2.88*s,6.04,.69,.22,iron)
      box(3.13*s,.097,z,.37,.11,6.1,flake)
      box(0,.097,z+2.88*s,6.17,.11,.34,flake)
      for(let j=0;j<7;j++){
        box(3*s,-1.95,z+2.47-j*.83,.143,3.39,.102,0x8a6e53)
        box(2.51-j*.837,-1.95,z+s*2.751,.106,3.39,.147,0x7f604d)
      }
    }
  }
  for(const [z,d] of [[-1.355,1.11],[-9.424,3.61],[-21.677,9.52]]){
    box(0,-.709,z,6.17,.26,d,0xb5a082)
    for(let i=0;i<12;i++)box(-2.75+i*.5,-.563,z,.021,.022,d,0x746043)
  }

  function truck(x,z,colour){
    const base=-3.72
    function panel(a,b,c,w,h,d,col,ry=0,rz=0){box(x+a,base+b,z+c,w,h,d,col,ry,rz)}
    panel(0,.53,0,1.5,.23,4.14,dark)
    panel(0,.93,1.24,1.04,.62,1.56,colour)
    panel(0,1.19,.76,1.65,.83,1.22,colour)
    panel(0,.99,1.81,1.11,.69,.58,colour)
    panel(0,.97,2.113,.88,.57,.04,black)
    for(let n=0;n<11;n++)panel((n-5)*.084,.968,2.136,.032,.51,.041,iron)
    panel(0,.56,2.215,1.85,.16,.135,iron)
    panel(0,1.47,.73,1.43,.28,.84,0x534433)
    panel(0,1.892,.129,1.58,.72,.10,iron)
    panel(0,1.92,1.37,.043,.66,.055,iron)
    panel(0,2.295,.73,1.79,.084,1.45,0xce9661,.032,-.019)
    panel(0,.87,-1.12,1.83,.162,2.32,0x5d4931)
    panel(0,1.13,-2.213,1.81,.59,.071,colour)
    for(const s of [-1,1]){
      panel(.75*s,.95,1.58,.48,.13,.89,iron)
      panel(.78*s,1.93,1.33,.09,.71,.084,colour)
      panel(.78*s,1.93,.2,.11,.71,.084,colour)
      panel(.79*s,1.19,.74,.121,.83,1.15,colour)
      panel(.9*s,.76,.61,.32,.13,1.14,iron)
      panel(.864*s,1.42,.36,.078,.062,.197,black)
      for(const d of [1.49,-1.67]){
        const hub=point(x+.825*s,base+.444,z+d)
        ring(hub,.328,.118,0x251f1b,PI/2)
        beam(hub.clone().add(point(-.13,0,0)),hub.clone().add(point(.13,0,0)),.228,iron)
        beam(hub.clone().add(point(s*.09,0,0)),hub.clone().add(point(s*.16,0,0)),.128,dark)
      }
      beam(point(x+.659*s,base+1.238,z+1.796),point(x+.659*s,base+1.238,z+1.97),.111,iron)
      beam(point(x+.659*s,base+1.238,z+1.97),point(x+.659*s,base+1.238,z+1.994),.092,brass)
      for(let j=0;j<3;j++)panel(.862*s,1.039+j*.183,-1.143,.096,.14,2.22,colour)
      for(let j=0;j<4;j++)panel(.858*s,1.23,-.14-j*.64,.112,.77,.081,iron)
    }
    const hub=point(x+.4,base+1.71,z+1.06)
    beam(hub,point(x+.4,base+1.4,z+1.35),.032,dark)
    ring(hub,.203,.024,0x3e372a,0,-.78)
    for(let j=0;j<31;j++)crust(point(x+.84*jitter(),base+2.34,z+.73+.662*jitter()),.016+rand()*.082,rand()<.6?moss:oxide)
  }
  truck(-1.51,-4.75,0xc17c47)
  truck(1.37,-4.92,0x95935a)
  for(const x of [-1.57,1.38])truck(x,-14.12,0x7b8465)
  // Tubular cargo derrick, crosstrees, stays, running tackle and pulleys.
  windlass(-8.57,-.58)
  const mast=point(.18,7.88,-9.6)
  beam(point(0,-.63,-9.74),mast,.217,iron)
  beam(point(-1.74,6.82,-9.61),point(1.94,6.82,-9.61),.077,flake)
  for(let j=0;j<8;j++){
    const y=.18+.986*j
    beam(point(.02*y,y,-9.728+.016*y),point(.02*y,y+.07,-9.728+.016*y),.263,brass)
  }
  for(const s of [-1,1]){
    const cap=point(3.13*s,s<0?3.5:4.83,s<0?-5.31:-13.46)
    beam(point(s*.18,.24,-9.69),cap,.121,iron)
    beam(cap,cap.clone().add(point(0,.095,0)),.225,oxide)
    wire(mast,cap,.023,dark,.125)
    wire(point(1.71*s,6.82,-9.61),point(4.5*s,-.45,-9.69),.035,iron,.073)
    wire(mast,point(s*4.4,-.17,-17.32),.025,iron,.24)
    wire(point(.21*s,6.75,-9.56),point(3.94*s,1.12,-.66),.016,iron,.17)
    wire(cap,point(cap.x,.56,cap.z+.224),.017,dark,.065)
    ring(point(cap.x,.52,cap.z+.224),.165,.046,brass)
  }
  for(let i=0;i<22;i++)beam(point(-.26+.008*i,.11+.295*i,-9.39),point(.28+.008*i,.11+.295*i,-9.39),.023,flake,true)
  for(const s of [-1,1])beam(point(.241*s,0,-9.39),point(.241*s+.18,6.6,-9.39),.021,iron,true)

  // Ruptured wheelhouse. Empty apertures leave a legible silhouette.
  box(0,.149,-21.38,8.48,1.46,6.52,0xc7ac86)
  box(0,1.866,-22.67,7.28,1.98,3.766,iron)
  for(const s of [-1,1]){
    box(4.095*s,1.824,-21.48,.24,1.9,6.48,iron)
    for(let j=0;j<5;j++){
      const p=point(4.26*s,.27,-18.95-j*1.061)
      ring(p,.256,.049,brass,s*PI/2)
      beam(p.clone().add(point(-s*.056,0,0)),p.clone().add(point(.015*s,0,0)),.237,black)
    }
  }
  for(let i=-4;i<=4;i++)box(i,1.728,-18.236,.134,1.886,.22,flake,0,.026*jitter())
  box(0,2.716,-21.19,9.31,.172,7.427,0xb6a984)
  box(0,3.12,-21.34,7.48,.83,4.19,0xa59171)
  box(0,4.23,-23.32,7.43,1.49,.12,0x453731)
  for(const s of [-1,1]){
    box(3.64*s,4.23,-22.29,.129,1.47,2.1,0x635346)
    box(3.66*s,4.26,-20.56,.127,1.57,.14,iron)
    beam(point(3.59*s,3.39,-19.35),point(3.64*s,4.99,-22.12),.071,iron)
  }
  // Helm and spokes visible through the broken windows of the bridge.
  beam(point(1.37,.91,-18.96),point(1.37,1.75,-18.96),.149,oxide)
  beam(point(1.37,1.76,-19.12),point(1.37,1.76,-18.66),.114,brass)
  ring(point(1.37,1.76,-18.77),.44,.032,iron)
  for(let i=0;i<8;i++){
    const a=PI*i/4
    beam(point(1.37,1.76,-18.77),point(1.37+.566*cos(a),1.76+.566*sin(a),-18.77),.025,brass)
  }
  for(let i=-4;i<=3;i++)box(i*.934,4.23,-19.35,.143,1.62,.171,oxide,0,.066*jitter())
  box(-.62,5.03,-21.34,7.91,.127,4.46,0xb2a47e,.062,.058)
  for(const s of [-1,1]){
    const center=point(1.58*s,5.069,-21.8)
    beam(center,center.clone().add(point(0,.9,0)),.251,iron)
    beam(center.clone().add(point(0,.91,0)),center.clone().add(point(0,.91,.23)),.351,black)
    ring(center.clone().add(point(0,.91,.25)),.369,.064,flake)
  }
  beam(point(.22,4.98,-22.18),point(.84,7.62,-22.82),.12,iron)
  wire(mast,point(.84,7.62,-22.82),.023,dark,.81)
  for(let j=0;j<73;j++){
    const p=point(4.3*jitter(),2.861,-17.63+.09*jitter())
    crust(p,.064+.165*rand(),rand()<.5?moss:iron)
    if(rand()<.13)fans(p,.25+.69*rand(),jitter()*1.979)
  }

  const floor=(x,z)=>-6.11+.28*sin(.38*x+.15*sin(z))+.149*cos(.73*z-.26*x)+.07*sin(2.7*x+.35*z)
  const bases=[]
  for(let j=0;j<7;j++)bases.push({x:0,z:1-j*4.4,w:j===0?4.3:5.38})
  // Rubble and broken platework in the sand, avoiding the bow camera path.
  for(let i=0;i<(lite?140:285);i++){
    const side=rand()<.5?-1:1, z=-7+21*jitter(), x=side*(max(.9,halfWidth(z))+rand()*11)
    const s=.052+rand()**3*.71, p=point(x,floor(x,z),z)
    if(i%17===0)box(x,p.y+.052,z,.34+rand(),.067,1.27+rand(),iron,jitter()*PI,jitter()*.25)
    else crust(p,s,rand()<.25?oxide:0xbab198,s>.334)
    if(i%9===1)fans(point(x,p.y+.19,z),.4+rand()*.5,jitter()*2)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('normal',new T.Float32BufferAttribute(norms,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(tint,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(indices)
  const map=corrosion(rand)
  const material=new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.018,roughness:.89,
    vertexColors:true,side:T.DoubleSide})
  const hullMesh=new T.Mesh(geo,material)
  hullMesh.name='Thistlegorm'
  scene.add(hullMesh,seabed(0,floor,bases,lite))
  const schools=new T.Group()
  schools.position.set(-1.85,.19,9.71)
  schools.scale.setScalar(.81)
  const swim=shoals(schools,11)
  scene.add(schools)

  // Keep the diver outside the hull, with open access above both cargo hatches.
  const barriers=[
    [0,-9.6,.72,.56,8],[0,-8.56,2.14,1.08,.72],[0,.61,2.21,1.06,2.47],
    [0,5.78,.44,.49,3.81],[0,-21.29,4.81,4.1,3.18],[0,-21.36,4.29,2.62,5.72]
  ]
  function constrain(p,previous){
    const radius=.49
    // Slide along the raised forecastle instead of snapping to its sides.
    const stepZ=-.8-radius
    if(previous?.z<=stepZ&&p.z>stepZ&&abs(p.x)<4.71+radius&&p.y<1.12+radius)p.z=stepZ
    const deck=p.z>stepZ?1.12:-.58
    const w=halfWidth(p.z)+radius
    const bow=6.4+radius
    const aft=end-radius
    if(p.z>aft&&p.z<bow&&abs(p.x)<w&&p.y<deck+radius){
      const inHold=abs(p.x)<2.7&&holds.some(z=>abs(z-p.z)<2.46)
      const minHeight=inHold?-.93:deck+radius
      const side=w-abs(p.x)
      if(p.y<minHeight){
        if(p.y>deck-.91&&side>.24)p.y=minHeight
        else if(p.z-aft<side)p.z=aft
        else if(bow-p.z<side)p.z=bow
        else p.x=(Math.sign(p.x)||Math.sign(previous?.x)||1)*w
      }
    }
    for(const [x,z,r,d,h] of barriers){
      const dx=r-abs(p.x-x),dz=d-abs(p.z-z)
      if(p.y>=h||dx<=0||dz<=0)continue
      if(h-p.y<min(dx,dz))p.y=h
      else if(dx<dz)p.x=x+(Math.sign(p.x-x)||1)*r
      else p.z=z+(Math.sign(p.z-z)||1)*d
    }
  }

  // Closed track around the hawse, windlass, cargo and bridge. Position
  // and gaze have separate splines to make each turn precede the swim.
  const route=[
    [-6.4,.42,11.91,-.76,.05,2.625],[-5.63,-.44,6.51,-2.14,-.46,3.78],
    [-5.16,1.33,4.51,-2.38,.67,3.48],[-3.14,3.78,3.08,.15,1.17,.54],
    [-1.14,4.14,-.38,-1.23,-.81,-4.29],[-.64,2.21,-1.78,-1.43,-2.13,-4.17],
    [-.11,-.66,-2.65,-1.46,-2.31,-4.13],[.21,.17,-4.03,-1.16,-1.52,-5.22],
    [1.71,2.48,-6.56,-.11,1.27,-9.68],[2.65,3.65,-9.97,.49,2.24,-17.35],
    [2.17,1.89,-13.75,1.37,1.94,-18.77],[5.62,2.66,-15.86,2.47,1.77,-18.68],
    [7.28,.45,-14.38,4.02,-.51,-15.74],[7.92,-.91,-9.37,4.21,-.68,-7.75],
    [7.81,-1.75,-1.31,3.94,-1.32,.42],[6.68,-.69,5.21,2.17,-.55,3.68],
    [4.67,.74,10.03,.4,.32,4.6],[-.89,1.66,13.07,.04,.62,3.41]
  ]
  const path=new T.CatmullRomCurve3(route.map(a=>point(...a)),true)
  const gaze=new T.CatmullRomCurve3(route.map(a=>point(...a.slice(3))),true)
  const focus=point(-.76,.05,2.625)
  function camera(t,eye,target,aspect){
    const phase=t/(route.length*5)%1
    path.getPoint(phase,eye);gaze.getPoint(phase,target)
    eye.y+=.091*sin(.91*t)
    target.y+=.051*sin(.65*t)
    if(aspect<1)eye.lerp(target,-.12*(1-aspect))
    focus.copy(target)
  }
  return {update:swim,camera,constrain,floor,focus}
}
