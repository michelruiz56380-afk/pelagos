import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import shark from './shark.js';
import manta from './manta.js';

const {cos,sin,pow,abs,sqrt,PI,exp}=Math, tau=2*PI;
const sq=x=>x*x;
let seed=9;
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);

function paint(size) {
  const img=document.createElement('canvas');
  img.width=img.height=size;
  return img.getContext('2d');
}

function finish(ctx) {
  const size=ctx.canvas.width;
  // Granular surface wear
  const pixels=ctx.getImageData(0,0,size,size);
  for(let i=0;i<pixels.data.length;i+=4){
    const d=(rand()-.5)*27;
    for(let k=0;k<3;k++)pixels.data[i+k]+=d;
  }
  ctx.putImageData(pixels,0,0);
  const texture=new T.CanvasTexture(ctx.canvas);
  texture.colorSpace=T.SRGBColorSpace;
  texture.flipY=false;
  texture.anisotropy=4;
  return texture;
}

function polypath(c,points) {
  c.beginPath();
  points.forEach(([x,y])=>c.lineTo(x,y));
  c.closePath();
}

function shellTexture(ventral) {
  const c=paint(ventral?512:1024);
  if(ventral)c.scale(.5,.5);
  c.fillStyle=ventral?'#cfa86c':'#402918';
  c.fillRect(0,0,1024,1024);
  c.translate(512,512);
  c.scale(497,497);
  c.lineJoin='round';
  function plate(points) {
    const sx=points.reduce((s,p)=>s+p[0],0)/points.length;
    const sy=points.reduce((s,p)=>s+p[1],0)/points.length;
    const r=Math.max(...points.map(([x,y])=>Math.hypot(x-sx,y-sy)));
    c.save();
    polypath(c,points);
    c.clip();
    const cx=sx*1.1, cy=sy+.35*r;
    const color=c.createRadialGradient(cx,cy,0,cx,cy,r*1.1);
    color.addColorStop(0,ventral?'#dfc480':'#352c19');
    color.addColorStop(.4,ventral?'#f8eab9':rand()>.45?'#725024':'#6a5423');
    color.addColorStop(1,ventral?'#e4d59f':'#bd843b');
    c.fillStyle=color;
    c.fill();
    c.strokeStyle=ventral?'#9c7a4c':'#352319';c.lineWidth=.016;c.stroke();
    if(!ventral) {
      for(let j=0;j<90;j++) {
        const a=tau*rand(), b=a+rand()*.10, t=r*rand()**2*.8;
        c.fillStyle=rand()<.48?'#feca6450':'#22170084';
        c.beginPath();
        c.moveTo(cx+t*cos(a),cy+t*sin(a));
        c.lineTo(cx+2*r*cos(a+.07),cy+2*r*sin(a+.07));
        c.lineTo(cx+2*r*cos(b+.06),cy+2*r*sin(b+.06));
        c.fill();
      }
      for(let i=0;i<27;i++) {
        c.strokeStyle=rand()<.65?'#25160360':'#ecc07452';
        c.lineWidth=.001+rand()*.007;
        const t=rand();
        polypath(c,points.map(([x,y])=>[cx+(x-cx)*t,cy+(y-cy)*t]));
        c.stroke();
      }
      for(let i=0;i<140;i++) {
        const x=sx+r*(rand()*2-1),y=sy+r*(rand()*2-1);
        c.fillStyle=rand()<.5?'#fed66773':'#2e200686';
        c.beginPath();c.ellipse(x,y,rand()*.012,.004,.52,0,tau);c.fill();
      }
      polypath(c,points);
      c.lineWidth=.024;c.strokeStyle='#372411cc';c.stroke();
      c.lineWidth=.009;c.strokeStyle='#f6d789';c.stroke();
    }
    c.restore();
  }

  const y=[-.91,-.61,-.23,.17,.55,.91];
  const w=[0,.18,.23,.22,.185,0];
  const m=[.26,.396,.384,.35,.23];
  const core=[];
  for(let i=0;i<5;i++){
    const a=[w[i],y[i]],b=[m[i],(y[i]+y[i+1])/2],d=[w[i+1],y[i+1]];
    plate([a,b,d,[-d[0],d[1]],[-b[0],b[1]],[-a[0],a[1]]]);
    core.push(a,b);
  }
  core.push([0,.91]);
  for(const s of [-1,1]) {
    const ring=(i,r)=>[s*r*sin(i*PI/12),-r*cos(i*PI/12)];
    const seams=[0,3,5,7,9,12];
    for(let i=0;i<5;i++){
      const pts=core.slice(i?2*i+1:0,i===4?11:2*i+4).map(([x,y])=>[x*s,y]);
      for(let j=seams[i+1];j>=seams[i];j--)pts.push(ring(j,.91));
      plate(pts);
    }
    for(let j=0;j<12;j++)plate([ring(j,.91),ring(j+1,.91),ring(j+1.15,1.08),ring(j+.15,1.08)]);
  }
  return finish(c);
}

// Irregular scales on ivory skin, each clipped to its closest neighbours
function skinTexture(head) {
  const c=paint(512);
  c.fillStyle='#f3d9a8'; c.fillRect(0,0,512,512);
  const points=[];
  for(let i=0;i<(head?174:225);i++) {
    const x=rand(), y=rand();
    points.push([512*x,512*y]);
  }
  for(const [x,y] of points){
    let poly=[[-80,-80],[592,-80],[592,592],[-80,592]];
    for(const [u,v] of points) {
      const dx=u-x, dy=v-y;
      if(dx===0&&dy===0 || dx*dx+dy*dy>25000)continue;
      const clipped=[];
      const d=([a,b])=>(a-(x+u)/2)*dx+(b-(y+v)/2)*dy;
      for(let j=0;j<poly.length;j++){
        const a=poly[j], b=poly[(j+1)%poly.length], da=d(a), db=d(b);
        if(da<=0)clipped.push(a);
        if(da*db<0)clipped.push([a[0]+(b[0]-a[0])*da/(da-db),a[1]+(b[1]-a[1])*da/(da-db)]);
      }
      poly=clipped;
    }
    const a=abs(y/512-.5);
    c.globalAlpha=head? Math.min(1,Math.max(.09,(.344-a)*12))*Math.min(1,Math.max(.12,(x-130)/90)) : 1;
    const col=c.createLinearGradient(x-12,y-12,x+16,y+18);
    col.addColorStop(0,rand()<.5?'#45371f':'#39291b');
    col.addColorStop(1,rand()<.65?'#8f5e29':'#c79749');
    c.fillStyle=col;
    c.strokeStyle='#f5dfaa'; c.lineWidth=head?5:3.3;
    c.beginPath();
    for(let j=0;j<poly.length;j++) {
      const a=poly[j],b=poly[(j+1)%poly.length];
      for(const s of [.16,.84])c.lineTo(a[0]+(b[0]-a[0])*s,a[1]+(b[1]-a[1])*s);
    }
    c.closePath(); c.fill(); c.stroke();
  }
  c.globalAlpha=1;
  for(let j=0;j<2200;j++) {
    c.fillStyle=rand()<.5?'#57371140':'#f9d38c57';
    c.beginPath();c.arc(rand()*512,rand()*512,rand()*1.7,0,tau);c.fill();
  }
  if(head) {
    const g=c.createLinearGradient(0,0,512,0);
    g.addColorStop(0,'#2c2219cc');g.addColorStop(.28,'#54472939');g.addColorStop(.50,'#54472900');
    g.addColorStop(.87,'#e1c28800');g.addColorStop(.97,'#eed290db');
    c.fillStyle=g;c.fillRect(0,0,512,512);
  }
  return finish(c);
}

function surface(parent,mat,n,m,point,reverse=false) {
  const geo=new T.BufferGeometry();
  const pos=[],uv=[],faces=[];
  for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
    const u=i/n,v=j/m;
    const [x,y,z,s=u,t=v]=point(u,v*tau);
    pos.push(x,y,z);uv.push(s,t);
    if(i===n||j===m)continue;
    const a=i*(m+1)+j,b=a+(reverse?1:m+1),c=a+(reverse?m+1:1),d=a+m+2;
    faces.push(a,b,c,c,b,d);
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(faces);geo.computeVertexNormals();
  const mesh=new T.Mesh(geo,mat);
  parent.add(mesh);
  return mesh;
}

function turtle() {
  seed=9;
  const actor=new T.Group();
  const textured=(map,scale)=>new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:scale,roughness:.64});
  const hide=textured(skinTexture(false),.006);
  const details=[];
  function appendDetail(geo,value) {
    const color=new T.Color(value);
    const colors=new Float32Array(geo.attributes.position.count*3);
    for(let i=0;i<colors.length;i+=3)color.toArray(colors,i);
    geo.setAttribute('color',new T.BufferAttribute(colors,3));
    details.push(geo);
  }
  function sphere(color,x,y,z,w,h,b,angle=0){
    appendDetail(new T.SphereGeometry(1,18,12).scale(w,h,b).rotateZ(angle).translate(x,y,z),color);
  }
  for(const ventral of [false,true]) {
    surface(actor,textured(shellTexture(ventral),ventral?.003:.013),30,96,(r,a)=>{
      const x=r*cos(a),z=r*sin(a),h=1-r*r;
      const ripple=pow(r,12)*.005*sin(24*a);
      const y=-.07+.024*x+.014*cos(4*a)*r*r+ripple;
      const top=.367*pow(h,.68)*(1+.20*x)+.021*h*exp(-sq(z*8));
      return [-.216+.842*x+ripple,y+(ventral?-.184*pow(h,.49):top),z*.63*(1+.175*x),.5+.485*z+.003*sin(33*x+25*z)+.002*cos(53*z),.5-.485*x+.006*sin(13*x-6*z)+.0018*sin(41*z)];
    },!ventral);
  }

  const head=new T.Group();actor.add(head);
  head.position.set(.366,-.072,0);
  // Longitudinal sections of neck, brow and curved beak
  const sections=[
    [0,0,.148,.143],[.12,.011,.158,.150],[.23,.031,.141,.135],[.304,.057,.128,.123],
    [.386,.074,.147,.149],[.49,.085,.181,.178],[.57,.087,.198,.188],
    [.675,.093,.198,.178],[.76,.097,.167,.155],[.813,.095,.138,.128],
    [.861,.09,.097,.091],[.889,.077,.068,.058],[.903,.050,.037,.031],[.91,.039,.001,.001]
  ];
  const curve=new T.CatmullRomCurve3(sections.map(([x,y,w])=>new T.Vector3(x,y,w)));
  const depth=new T.CatmullRomCurve3(sections.map(([x,y,w,d])=>new T.Vector3(x,y,d)));
  function section(t,a) {
    const {x,y,z:w}=curve.getPoint(t),d=depth.getPoint(t).z;
    const fold=.0042*sin(x*180+sin(a)*2)*exp(-sq((x-.25)*6));
    return [x,y-(w+fold)*cos(a), (d+fold)*sin(a),x/.91,a/tau];
  }
  surface(head,textured(skinTexture(true),.006),68,52,section);
  for(const s of [1,-1]){
    const mouth=[];
    for(let i=0;i<=26;i++) {
      const t=.51+.49*i/26;
      const [x,y,z]=section(t,1.21+.153*(i/26)+.10*sin(i*.27));
      mouth.push(new T.Vector3(x+.002,y,s*z*1.005));
    }
    appendDetail(new T.TubeGeometry(new T.CatmullRomCurve3(mouth),30,.005,6,false),0x402c17);
    sphere(0x402c17,.712,.158,.144*s,.073,.065,.033);
    sphere(0xe1b774,.717,.161,.151*s,.061,.053,.031);
    sphere(0x121419,.721,.161,.157*s,.048,.045,.032);
    sphere(0xefffff,.735,.179,.185*s,.008,.008,.005);
    sphere(0x402c17,.863,.151,.057*s,.015,.009,.011,-.66);
  }
  head.add(new T.Mesh(mergeGeometries(details),new T.MeshStandardMaterial({vertexColors:true,roughness:.43})));
  details.forEach(g=>g.dispose());
  const fins=[];
  for(const front of [true,false])for(const s of [1,-1]) {
    const root=new T.Group();
    root.position.set(front?.382:-.708,-.121,s*(front?.299:.211));
    actor.add(root);
    const fin=surface(root,hide,35,18,(u,a)=>{
      u=sin(u*PI*.5);
      const x=front?.159*sin(PI*u)-.435*pow(u,2.04):-.396*u;
      const r=front?.247*pow(1-u,.42)*(.64+.55*sin(2.8*u)):.193*pow(1-u,.42)*(.63+.65*sin(PI*u));
      const h=(front?.086:.065)*pow(1-u,.76);
      const l=(front?1.115:.57)*u;
      return [x+r*cos(a),h*sin(a)-.038*u,l*s,u,.56+x+r*cos(a)];
    },s===1);
    const vertices=fin.geometry.attributes.position;
    if(front){
      vertices.setUsage(T.DynamicDrawUsage);
      fin.geometry.attributes.normal.setUsage(T.DynamicDrawUsage);
    }
    fins.push({s,root,front,fin,vertices,rest:vertices.array.slice()});
  }
  actor.userData.animate=t=>{
    const f=t*2.12;
    head.rotation.z=.014+.052*sin(t*1.6);head.rotation.y=.108*sin(t*.982);
    for(const {s,root,front,fin,vertices,rest} of fins){
      if(front) {
        const phase=f+.07*s;
        root.rotation.x=-s*(.225+.729*sin(phase));
        root.rotation.y=s*(.11+.282*cos(phase));
        root.rotation.z=.12-.337*cos(phase+.3);
        for(let i=0;i<vertices.count;i++){
          const u=abs(rest[3*i+2])/1.115;
          vertices.setY(i,rest[3*i+1]-.425*u*u*cos(phase-u*.53));
        }
        vertices.needsUpdate=true;
        fin.geometry.computeVertexNormals();
      }else{
        root.rotation.x=s*(.178+.16*sin(f-1));root.rotation.y=-s*(.34+.084*cos(f));
      }
    }
  };
  actor.userData.animate(0);
  return actor;
}

export function createAnimal(type) {
  if(type==='manta')return manta();
  if(type==='shark')return shark();
  return turtle();
}
