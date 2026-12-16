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

const clamp = (x,lo=0,hi=1)=>Math.max(lo,Math.min(x,hi));
const smooth=x=>clamp(x)**2*(3-2*clamp(x));

// Break up the pigment boundaries and give the keratin a worn, mottled finish.
// Sample a periodic fractal field at several scales, including a fine pore layer.
function finish(ctx, shell=false) {
  const size=ctx.canvas.width;
  const pixels=ctx.getImageData(0,0,size,size), data=pixels.data, src=data.slice();
  const noise=Float32Array.from({length:65536},()=>rand()-.5);
  function n(x,y) {
    const i=x|0, j=y|0, a=x-i, b=y-j;
    const k=(i+j*256)&65535;
    return (noise[k]*(1-a)+noise[k+1&65535]*a)*(1-b)+
      (noise[k+256&65535]*(1-a)+noise[k+257&65535]*a)*b;
  }
  for(let y=0;y<size;y++)for(let x=0;x<size;x++) {
    const i=(x+y*size)*4;
    const a=n(x/24,y/24), b=n(x/9,y/9), f=n(x/3,y/3);
    const u=clamp(Math.round(x+4*a+2*b+2*f),0,size-1);
    const v=clamp(Math.round(y+3*n(y/27,x/27)+2*n(y/6,x/6)+f),0,size-1);
    const j=(v*size+u)*4;
    const grain=(rand()-.5)*31;
    const cloud=a*.7+b*.52+f*.42;
    const dye=clamp(cloud*.75+.55)*clamp((178-src[j])/100);
    const patina=shell?clamp((cloud+.33*n(x/60,y/60)+.32*n(x/1.6,y/1.6)) * 4)*dye:0;
    const m=1+.38*cloud+.22*f;
    data[i]=src[j]*m+grain+patina*134;
    data[i+1]=src[j+1]*m+grain+patina*73;
    data[i+2]=src[j+2]*m+grain+patina*14;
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
  return finish(c,!ventral);
}

// Neck, cheek and paired prefrontal shields share cylindrical UVs. On flippers
// the small scales cluster along the shoulder and widen towards the leading edge.
function skinTexture(head) {
  const size=768, c=paint(size);
  const fade=c.createLinearGradient(0,0,0,size);
  for(const [p,col] of [[0,'#d7c597'],[.18,'#f8e6b6'],[.36,'#d1ac69'],[.52,'#ae894c'],[.68,'#d6b478'],[.82,'#f2dfb6'],[1,'#d7c597']])fade.addColorStop(p,col);
  c.fillStyle=fade;c.fillRect(0,0,size,size);
  const points=[];
  if(head) {
    for(let i=0;i<600;i++) {
      const x=rand(),y=rand();
      if(x<.55 || x<.67 && (y<.27||y>.73)) points.push([size*x,size*y]);
    }
    for(const sign of [-1,1]) {
      for(const [x,y] of [[.62,.45],[.69,.42],[.73,.49],[.79,.396],[.84,.46],[.92,.47],
          [.62,.34],[.62,.26],[.68,.288],[.70,.20],[.81,.286],[.88,.32],[.935,.34],
          [.59,.183],[.64,.21],[.76,.12],[.735,.015],[.87,.15],[.9,.05]]) {
        points.push([x*size,(.5+sign*(.5-y))*size]);
      }
    }
  } else {
    for(let i=0;i<640;i++){
      const x=rand();
      if(x<.20||rand()>.72) points.push([x*size,rand()*size]);
    }
  }
  for(const [x,y] of points){
    let poly=[[-80,-80],[size+80,-80],[size+80,size+80],[-80,size+80]];
    for(const [u,v] of points) {
      const dx=u-x, dy=v-y;
      if(dx===0&&dy===0 || dx*dx+dy*dy>95000)continue;
      const clipped=[];
      const d=([a,b])=>(a-(x+u)/2)*dx+(b-(y+v)/2)*dy;
      for(let j=0;j<poly.length;j++){
        const a=poly[j], b=poly[(j+1)%poly.length], da=d(a), db=d(b);
        if(da<=0)clipped.push(a);
        if(da*db<0)clipped.push([a[0]+(b[0]-a[0])*da/(da-db),a[1]+(b[1]-a[1])*da/(da-db)]);
      }
      poly=clipped;
    }
    const a=abs(y/size-.5),u=x/size;
    const nape=head && u<.56;
    c.globalAlpha=nape?.05+.57*rand()*smooth((.48-a)*5):head?.87+.13*rand():.99;
    if(head&&u>.56&&a>.33)c.globalAlpha*=.06;
    if(head&&u>.88&&a>.15)c.globalAlpha*=.08;
    const col=c.createLinearGradient(x-18,y-25,x+24,y+31);
    col.addColorStop(0,rand()<.5?'#231912':'#483525');
    col.addColorStop(.63,rand()<.65?'#251d15':'#21191a');
    col.addColorStop(1,rand()<.65?'#664329':'#91602d');
    c.fillStyle=col;
    c.strokeStyle='#edd19b'; c.lineWidth=head?(nape?2:6+rand()*5):2+rand()*4;
    const shrink=nape?.86:head?.975:.985;
    const pts=poly.map(([px,py])=>[x+(px-x)*shrink,y+(py-y)*shrink]);
    c.beginPath();
    for(let j=0;j<pts.length;j++) {
      const a=pts[j],b=pts[(j+1)%pts.length];
      if(!j)c.moveTo(a[0],a[1]);
      c.lineTo(a[0]*.32+b[0]*.68,a[1]*.32+b[1]*.68);
      const e=pts[(j+2)%pts.length];
      c.quadraticCurveTo(b[0],b[1],b[0]*.68+e[0]*.32,b[1]*.68+e[1]*.32);
    }
    c.closePath(); c.fill(); c.stroke();
  }
  c.globalAlpha=1;
  for(let j=0;j<(head?6400:3200);j++) {
    const x=rand()*size,y=rand()*size;
    c.fillStyle=rand()<.6?'#35221676':'#f9d38c57';
    c.beginPath();c.arc(x,y,rand()*(head&&x<size*.5?3:1.55),0,tau);c.fill();
  }
  if(head) {
    // Mineral staining along the keratin beak and compressed skin in neck folds.
    for(const sign of [-1,1]){
      for(let j=0;j<340;j++){
        const x=rand()*.16+.79;
        const y=.5+sign*(.265-.44*(x-.79)-rand()*.038);
        const width=1+rand()*2.2;
        c.fillStyle='#4228167d';
        c.beginPath();c.ellipse(x*size,y*size,width,width*(2+3*rand()),.34*sign,0,tau);c.fill();
      }
    }
    for(let j=0;j<31;j++){
      const x=105+j*9.5+rand()*4;
      for(const offset of [2,0]){
        c.lineWidth=1+2*rand();
        c.strokeStyle=offset?'#fff5b968':'#3319096a';
        c.beginPath();
        for(let i=0;i<=size;i+=5)c.lineTo(x+offset+8*sin(i*.019+j*.24)+4*cos(i*.06+j*.36),i);
        c.stroke();
      }
    }
  }
  const shade=c.createLinearGradient(0,0,size,0);
  shade.addColorStop(0,'#150f08ed');
  shade.addColorStop(head?.26:.15,'#2d1f15a0');
  shade.addColorStop(head?.49:.38,'#4e342000');
  shade.addColorStop(.92,'#ffb45400');
  shade.addColorStop(1,'#ecc58745');
  c.fillStyle=shade;c.fillRect(0,0,size,size);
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
      const notch=pow(r,9)*(.004+.012*(1-x))*sin(24*a+.6*sin(5*a))
      const ripple=pow(r,12)*.006*sin(24*a);
      const y=-.07+.024*x+.014*cos(4*a)*r*r+ripple;
      const top=.352*pow(h,.68)*(1+.20*x)+.021*h*exp(-sq(z*8));
      return [-.216+.842*x+notch,y+(ventral?-.171*pow(h,.49):top),z*(.637+notch)*(1+.175*x),.5+.485*z+.003*sin(33*x+25*z)+.002*cos(53*z),.5-.485*x+.006*sin(13*x-6*z)+.0018*sin(41*z)];
    },!ventral);
  }

  // Wider paired shoulders meet just under the shell. The throat, orbital
  // slope and downturned point of the beak are one continuous mesh.
  const head=new T.Group();actor.add(head);
  head.position.set(.302,-.063,0);
  const sections=[
    // x, crown, throat, half-width
    [0,.163,-.142,.226],[.13,.159,-.149,.204],[.225,.166,-.121,.164],
    [.321,.182,-.092,.133],[.4,.202,-.081,.131],[.49,.222,-.083,.153],
    [.575,.24,-.078,.172],[.65,.242,-.069,.173],[.71,.228,-.056,.157],
    [.77,.208,-.041,.13],[.815,.188,-.029,.11],[.865,.155,-.009,.088],
    [.899,.119,.008,.062],[.925,.073,.003,.036],[.942,.036,-.006,.014],
    [.946,.012,.011,.0001]
  ];
  function profile(x) {
    let i=0;
    while(i<sections.length-2&&sections[i+1][0]<x)i++;
    const a=sections[Math.max(i-1,0)],b=sections[i],c=sections[i+1],d=sections[Math.min(i+2,sections.length-1)];
    const dx=c[0]-b[0],t=(x-b[0])/dx;
    return [1,2,3].map(k=>{
      const v0=dx*(c[k]-a[k])/(c[0]-a[0]), v1=dx*(d[k]-b[k])/(d[0]-b[0]);
      return b[k]+(c[k]-b[k])*smooth(t)+v0*t*sq(1-t)-v1*sq(t)*(1-t);
    });
  }
  const eyeX=.725,eyeY=.126;
  function halfWidth(x,y) {
    const [top,bottom,w]=profile(x);
    const ny=2*(y-bottom)/(top-bottom)-1;
    const orbit=exp(-sq((x-eyeX)/.073)-sq((y-.154)/.047));
    const muzzle=smooth((x-.8)*9);
    return w*pow(clamp(1-ny*ny),.42-.1*muzzle)* (1-.083*ny)
      +.012*orbit;
  }
  const section=(u,a)=>{
    const x=.946*(1-pow(1-u,1.52));
    const [top,bottom]=profile(x);
    const fold=exp(-sq((x-.321)*7.65));
    const ridge=sin(187*x+2*cos(a*3)+cos(x*56+sin(a*9)))+.53*cos(x*289+cos(a*5)*3)+.55*cos(x*86+sin(a*2));
    const skin=fold*.0039*ridge;
    const y=bottom+(top-bottom)*(.5-.5*cos(a));
    const z=halfWidth(x,y)*Math.sign(sin(a));
    return [x,y-skin*cos(a),z+skin*sin(a),x/.946,a/tau];
  };
  surface(head,textured(skinTexture(true),.0025),118,60,section);
  for(const s of [-1,1]) {
    // Layer concentric lid folds on the slope of the orbit. A flatter, glossy
    // cornea sits inside them, not a spherical eye on top of the face.
    function socket(rings,kind){
      const shape=new T.BufferGeometry(),pts=[],rgb=[],idx=[];
      const n=48;
      for(let j=0;j<rings.length;j++){
        const [rx,ry,z,tint]=rings[j];
        for(let i=0;i<n;i++){
          const a=tau*i/n, da=rx*cos(a),db=ry*sin(a);
          const x=eyeX+da,y=eyeY+db+.12*da;
          const grain=kind==='lid'?(.45+rand()*.84):(.85+rand()*.24);
          const c=new T.Color(tint).multiplyScalar(grain);
          rgb.push(c.r,c.g,c.b);
          pts.push(x,y,s*(halfWidth(x,y)+z+(kind==='lid'? .0015*cos(17*a):0)));
          if(!j)continue;
          const k=n*j+i,m=n*j+(i+1)%n;
          if(s>0)idx.push(k-n,k,m,m,m-n,k-n);else idx.push(k-n,m,k,m,k-n,m-n);
        }
      }
      shape.setIndex(idx);shape.setAttribute('position',new T.Float32BufferAttribute(pts,3));
      shape.setAttribute('color',new T.Float32BufferAttribute(rgb,3));shape.computeVertexNormals();
      const mesh=new T.Mesh(shape,new T.MeshStandardMaterial({vertexColors:true,roughness:kind==='lid'?.61:.18}));
      head.add(mesh);
    }
    socket([
      [.0001,.0001,.0177,0x030507],[.012,.011,.017,0x040608],
      [.019,.016,.0154,0x090d13],[.021,.017,.0143,0x58402b],
      [.026,.022,.0125,0x453123],[.03,.024,.0096,0x140e0b],[.034,.029,.005,0x171513]
    ],'cornea');
    socket([
      [.029,.021,.0093,0x100e0b],[.033,.026,.014,0x372721],[.036,.029,.014,0x9d7951],
      [.039,.035,.01,0x302412],[.042,.038,.007,0x351e10],[.047,.042,.01,0xb99868],
      [.05,.046,.006,0x50371f],[.053,.05,.003,0x392615],[.06,.056,-.004,0xbba681]
    ],'lid');
    const lip=[],jaw=[],crease=[];
    for(let i=0;i<=42;i++) {
      const t=i/42,x=.574+.365*t;
      const y=.035+.024*sin(t*PI*.86)-.041*pow(t,6);
      lip.push(new T.Vector3(x,y,s*halfWidth(x,y)));
      jaw.push(new T.Vector3(x,y-.009,s*halfWidth(x,y-.009)));
      if(t<.76)crease.push(new T.Vector3(x,y-.036,s*halfWidth(x,y-.036)));
    }
    for(const [pts,r,col] of [[lip,.0037,0x2d1f17],[jaw,.0034,0xe3c68a],[crease,.0017,0x926b3d]]) {
      appendDetail(new T.TubeGeometry(new T.CatmullRomCurve3(pts),52,r,6,false),col);
    }
    // Raised rim, recessed nares, narrow glint along the top of the cornea.
    const nose=.881,ny=.114,nz=halfWidth(nose,ny);
    const disk=(r,d,col)=>appendDetail(new T.SphereGeometry(1,20,10)
      .scale(r,r*.74,r*.43).rotateZ(-.62).rotateX(-.65*s).rotateY(.94*s)
      .translate(nose+d,ny+d,s*(nz+d)),col);
    disk(.017,.0001,0x977044);disk(.012,.002,0x1f1913);
    sphere(0x9eb8b6,eyeX+.008,eyeY+.009,s*(halfWidth(eyeX+.008,eyeY+.009)+.017),.0033,.0013,.0017,.12);
  }
  head.add(new T.Mesh(mergeGeometries(details),new T.MeshStandardMaterial({vertexColors:true,roughness:.5})));
  details.forEach(g=>g.dispose());

  const fins=[];
  for(const front of [true,false])for(const s of [1,-1]) {
    const root=new T.Group();
    root.position.set(front?.382:-.708,-.121,s*(front?.299:.211));
    actor.add(root);
    const fin=surface(root,hide,35,18,(u,a)=>{
      u=sin(u*PI*.5);
      const x=front?.158*sin(PI*u)-.493*pow(u,2.04):-.441*u;
      const r=front?.247*pow(1-u,.42)*(.64+.55*sin(2.8*u)):.193*pow(1-u,.42)*(.63+.65*sin(PI*u));
      const h=(front?.097:.074)*pow(1-u,.78)*(1-.24*sin(u*PI));
      const l=(front?1.115:.57)*u;
      return [x+r*cos(a),h*sin(a)-.047*u,l*s,u,.56+x+r*cos(a)];
    },s===1);
    const vertices=fin.geometry.attributes.position;
    if(front){
      vertices.setUsage(T.DynamicDrawUsage);
      fin.geometry.attributes.normal.setUsage(T.DynamicDrawUsage);
    }
    fins.push({s,root,front,fin,vertices,rest:vertices.array.slice()});
  }
  actor.userData.animate=t=>{
    // Turtles alternate a firm downstroke, a short recovery and a glide.
    const f=t*1.75+.39*sin(t*1.75-.8)+.22*sin(t*.71);
    head.rotation.z=.028+.052*sin(t*1.26);head.rotation.y=.106*sin(t*.93);
    for(const {s,root,front,fin,vertices,rest} of fins){
      if(front) {
        const phase=f+.12*s;
        root.rotation.x=-s*(.053+.685*sin(phase));
        root.rotation.y=s*(-.012+.272*cos(phase));
        root.rotation.z=.12-.337*cos(phase+.3);
        for(let i=0;i<vertices.count;i++){
          const u=abs(rest[3*i+2])/1.115;
          vertices.setY(i,rest[3*i+1]-.46*u*u*cos(phase-u*.72)+.046*u*sin(phase-1.42*u));
          vertices.setX(i,rest[3*i]-.071*u*u*cos(phase-1.45*u));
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
