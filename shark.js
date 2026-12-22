import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Grey reef shark. All fins, sensory organs and surface details share
// one continuous lateral travelling wave, including the tail fork.
export default function shark(coarse=false) {
  const group = new T.Group();
  const parts = [];
  const {sin,cos,PI,abs,exp,sqrt,pow} = Math, {smoothstep:step,lerp,clamp} = T.MathUtils;
  const V = (...a)=>new T.Vector3(...a), C = a=>new T.Color(a);
  const slate=C(0x495464), flank=C(0x818583), cream=C(0xfff9df), ink=C(0x101a24);
  // Denticles, marbling, a few tiny scratches. Texture coordinates are
  // attached to the rest pose so markings stay in place as the body bends.
  let seed=41471;
  const rand=()=>(seed=seed*16807%2147483647)/2147483647;
  const size=512, pixels=new Uint8ClampedArray(size*size*4);
  const texture=new T.DataTexture(new Uint8Array(pixels.buffer),size,size);
  for(let y=0;y<size;y++) for(let x=0;x<size;x++){
    const fine=106*(rand()-.5)+9*sin(y*2+sin(x*.6));
    const cloud=14*sin(y*.24+sin(x*.27))*sin(x*.09+sin(.18*y))+9*sin(x*.047+y*.081);
    const scratch=abs(y-227-.07*x-.0006*(x-286)**2)<1 && x>220 && x<351;
    const c=185+fine+cloud+(scratch ? 59:0);
    pixels.set([c,c,c,255],4*(x+y*size));
  }
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.magFilter=T.LinearFilter;
  texture.minFilter=T.LinearMipmapLinearFilter;
  texture.generateMipmaps=true;
  texture.needsUpdate=true;
  const gaussian=x=>exp(-x*x);
  function paint(geometry, fn) {
    const p = geometry.attributes.position, values=[];
    for (let i=0;i<p.count;i++) {
      let col=fn(p.getX(i),p.getY(i),p.getZ(i),i);
      values.push(col.r,col.g,col.b);
    }
    const uv=[];
    for(let i=0;i<p.count;i++){
      const x=p.getX(i), y=p.getY(i), z=p.getZ(i);
      uv.push(x*1.94+.49*z, y*2.7+z*2.9);
    }
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geometry.setAttribute('color',new T.Float32BufferAttribute(values,3));
    parts.push(geometry);
  }
  function loft(n,m,profile,surface) {
    const xyz=[], indices=[], colors=[];
    for (let i=0;i<=n;i++) {
      const row=profile(i/n);
      for (let j=0;j<m;j++) {
        const a=2*PI*j/m, k=i*m+j, l=i*m+(j+1)%m;
        const [x,y,z,col]=surface(row,sin(a),cos(a),i/n);
        xyz.push(x,y,z);
        colors.push(col);
        if(i<n) indices.push(k,k+m,l,l,k+m,l+m);
      }
    }
    const geo = new T.BufferGeometry();
    geo.setIndex(indices);
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    geo.computeVertexNormals();
    paint(geo,(x,y,z,i)=>colors[i]);
  }
  const sample = (rows,t) => {
    const k=t*(rows.length-1), i=Math.floor(k), f=k-i;
    const at = j=>rows[clamp(i+j,0,rows.length-1)];
    return rows[i].map((b,j)=>{
      const a=at(-1)[j],c=at(1)[j],d=at(2)[j];
      return b+f*.5*((c-a)+f*((2*a-5*b+4*c-d)+f*(3*(b-c)+d-a)));
    });
  };
  // Longitudinal stations: axis, centre line, half height, half width.
  const stations=[
    [-1.59,.18,.002,.001],[-1.5,.105,.07,.042],[-1.39,.045,.086,.084],
    [-1.25,.04,.092,.093],[-1.02,.04,.112,.099],[-.65,.042,.162,.135],
    [-.18,.047,.236,.214],[.33,.047,.320,.269],[.81,.035,.361,.303],
    [1.13,.027,.337,.290],[1.44,.023,.281,.245],[1.71,.017,.217,.223],
    [1.896,.015,.150,.191],[2.034,.022,.096,.156],[2.176,.043,.058,.094],
    [2.236,.042,.028,.049],[2.25,.046,.001,.001]
  ];
  // Five curved branchial openings on each side, with a folded leading edge.
  const gillX=(i,u)=>1.481-.066*i-.026*sin(u*PI)+.032*u+.003*sin(u*6+i);
  const gillTop=i=>.45-.023*i, gillLength=i=>1.044-.04*i;
  const nearDetails=(x,s)=>{
    let dz=0,light=1;
    if(x>1.13&&x<1.6){
      for(let i=0;i<5;i++){
        const u=(gillTop(i)-s)/gillLength(i);
        if(u<=0 || u>=1) continue;
        const d=x-gillX(i,u), f=sin(u*PI)**.56;
        dz+=f*(.013*gaussian((d-.014)*64)-.007*gaussian((d+.006)*73));
        light*=1-.47*f*gaussian((d+.005)*54);
      }
    }
    if(x>1.64&&x<2.0){
      const orbit=gaussian((x-1.837)*13)*gaussian((s-.12)*2.8);
      dz+=.006*orbit+.004*sin((x-1.81)*15)*orbit;
      light*=1-.68*orbit;
    }
    return [dz,light];
  };
  loft(coarse?30:204,coarse?12:92,t=>sample(stations,t),([x,y,h,w],s,c)=>{
    const [rise,shade]=nearDetails(x,s);
    const head=step(x,1.52,2.14);
    const f=s+.022*sin(10*x)+.016*sin(59*x)+.016*sin(112*x)-.36*head;
    const spot=rand()-.5;
    const band=f+.044*spot+.016*sin(x*234+s*45);
    const col=slate.clone().lerp(flank,1-step(f,-.2,1)).lerp(cream,1-step(band,-.38,-.24));
    const line=.24+.055*sin(3*x);
    const back=1-.19*gaussian((s-line)*18)*step(x,-1.47,-1.09);
    const rostrum=1-head*.3*gaussian((s-.11)*12);
    const shoulder=gaussian((x-1.02)*3.9)*gaussian((s+.34)*5.5);
    col.multiplyScalar((1+.115*spot)*shade*back*rostrum*(1-.59*shoulder));
    // Flatten the tip of the snout and broaden the lower jaw.
    const jaw=.017*gaussian((x-1.86)*13)*step(-s,.45,.95);
    return [x,y+s*h-jaw,(w+rise+.018*shoulder)*c,col];
  });
  // Each foil is defined by a series of chords, from base to tip.
  function foil(rows,direction,side=0,kind='fin') {
    loft(coarse?8:33,coarse?6:24,t=>sample(rows,t),([dist,a,b,r],s,c,t)=>{
      const x=lerp(a,b,(1+(side?1:-1)*direction*s)/2);
      const u=(x-a)/(b-a);
      const col=slate.clone().lerp(flank, .34+.2*sin(t*PI));
      if(side) col.lerp(cream,1-step(c,-.5,.45));
      else if(direction<0 && kind!=='tail') col.lerp(cream,.75);
      else col.lerp(flank,step(u,.45,1)*.34);
      let black=0;
      if(kind==='tail') black=1-step(u,.065,.16+.06*t);
      if(kind==='wing') black=step(t+(.5-u)*.13,.71,.99);
      if(kind==='dorsal') black=.33*(1-step(u,.05,.22))+.3*step(t,.61,.985);
      if(kind==='tip') black=step(t,.62,.9);
      col.lerp(ink,black*.95).multiplyScalar((1+.08*sin(92*u+t*4)+.065*(rand()-.5))*
        (.55+.45*step(t,0,.37)));
      if(side) return [x,side(dist,t)+c*r,direction*dist,col];
      return [x,dist,c*r,col];
    });
  }
  foil([[.256,-.04,.854,.11],[.375,.119,.718,.078],[.52,.184,.582,.046],[.706,.156,.414,.027],[.793,.136,.241,.012],[.805,.144,.152,.001]],1,0,'dorsal');
  foil([[.117,-1.15,-.79,.042],[.17,-1.06,-.85,.03],[.25,-1.045,-.94,.014],[.27,-1.065,-1.06,.001]],1,0,'tip');
  foil([[-.043,-1.18,-.89,.025],[-.117,-1.09,-.95,.024],[-.163,-1.105,-1.10,.001]],-1,0,'tip');
  foil([[.016,-1.65,-1.32,.045],[.13,-1.7,-1.432,.059],[.292,-1.81,-1.56,.04],[.509,-2.015,-1.799,.03],[.545,-2.10,-1.84,.023],[.572,-2.068,-1.88,.019],[.68,-2.213,-2.076,.012],[.72,-2.25,-2.244,.001]],1,0,'tail');
  foil([[.048,-1.635,-1.36,.04],[-.082,-1.717,-1.418,.043],[-.234,-1.858,-1.607,.031],[-.359,-1.967,-1.832,.017],[-.39,-1.991,-1.986,.001]],-1,0,'tail');
  for(const d of [-1,1]) {
    foil([[.13,.461,1.29,.102],[.266,.584,1.219,.068],[.36,.58,1.171,.051],[.528,.488,.982,.042],[.794,.275,.694,.029],[.944,.095,.417,.019],[1.085,-.021,.151,.011],[1.116,-.04,-.032,.001]],d,(z,t)=>-.068-.416*t+.033*sin(2*PI*t),'wing');
    foil([[.042,-.605,-.14,.033],[.164,-.516,-.25,.027],[.249,-.637,-.437,.017],[.28,-.696,-.69,.001]],d,(z,t)=>-.108-.115*t,'tip');
    if(coarse)continue
    const onSkin=(x,s,lift=0)=>{
      let a=0,b=1;
      for(let j=0;j<14;j++) {
        let q=(a+b)/2;
        if(sample(stations,q)[0]>x)b=q;else a=q;
      }
      const [,y,h,w]=sample(stations,(a+b)/2);
      return V(x,y+s*h-.017*gaussian((x-1.86)*13)*step(-s,.45,.95),d*((w+nearDetails(x,s)[0])*sqrt(Math.max(0,1-s*s))+lift));
    };
    // Taper both ends of each skin fold to leave clean silhouettes at close range.
    function fold(path,n=30,segments=8){
      const xyz=[], indices=[], colors=[];
      for(let i=0;i<=n;i++)for(let j=0;j<=segments;j++){
        const [p,col]=path(i/n,j/segments);
        xyz.push(p.x,p.y,p.z);colors.push(C(col));
        if(i*j){
          const a=i*(segments+1)+j;
          indices.push(a-segments-2,a-1,a,a-segments-2,a,a-segments-1);
        }
      }
      const g=new T.BufferGeometry();
      g.setIndex(indices);g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
      g.computeVertexNormals();
      paint(g,(x,y,z,i)=>colors[i]);
    }
    for(let i=0;i<5;i++){
      fold((t,v)=>{
        const f=.001+sin(t*PI)**.53;
        const x=gillX(i,t)+d*(v-.5)*.021*f;
        const s=gillTop(i)-gillLength(i)*t;
        return [onSkin(x,s,.0014+.0006*sin(v*PI)),v*d-d*.5>.4?0x4d4642:0x15151b];
      });
    }
    // Subterminal crescent mouth at the junction of the snout and jaw.
    fold((u,v)=>{
      const t=1-(1-u)**2;
      const x=1.658+.349*t;
      const f=step(t,0,.53), g=1-step(u,.6,1);
      const s=-.46-.54*t**1.42-.038*sin(t*2*PI);
      const p=onSkin(x,s,.0015);
      const a=.5+d*(v-.5);
      const width=(.001+.031*(f*.71+.29*g))*step(t,0,.24);
      p.y+=(a-.69)*width-.004*t;
      p.x+=.005*t;
      p.z+=d*Math.max(0,1-t)*.002;
      return [p,a<.14?0xc1bba4:a>.94?0x766e6b:0x221f23];
    },42,14);
    fold((t,v)=>[onSkin(2.069+.018*sin(t*PI)+.012*(v-.5)*d*sin(PI*t),-.34-.211*t,.001),0x352f30]);
    // Dark pores of the electroreceptor canals on the rostrum.
    for(let i=0;i<114;i++){
      const x=1.911+.29*rand(),s=.13-rand()*.79;
      const r=.0007+.0014*rand(),p=onSkin(x,s);
      paint(new T.SphereGeometry(r,5,4).translate(...p.toArray()),()=>C(0x756e60));
    }
    function oval(center,x,y,z,color){
      paint(new T.SphereGeometry(1,28,16).scale(x,y,z).rotateY(-d*.2).translate(...center.toArray()),()=>C(color));
    }
    const eye = onSkin(1.837,.115,-.009);
    oval(eye,.061,.041,.018,0x414340);
    oval(eye.add(V(.004,0,.006*d)),.039,.034,.018,0x151c24);
    oval(eye.add(V(.004,0,.005*d)),.031,.028,.017,0xecc470);
    oval(eye.add(V(.001,0,.005*d)),.021,.021,.015,0x02060d);
    oval(eye.add(V(.007,.009,.012*d)),.004,.003,.002,0xb7ecf7);
  }
  const body=mergeGeometries(parts);
  for(const p of parts) p.dispose();
  const model=new T.Mesh(body,new T.MeshStandardMaterial({vertexColors:true,map:texture,bumpMap:texture,bumpScale:.0013,roughness:.44}));
  model.frustumCulled=false;
  group.add(model);
  const {position,normal}=body.attributes;
  const rest=position.array.slice(), dirs=normal.array.slice();
  position.setUsage(T.DynamicDrawUsage);
  normal.setUsage(T.DynamicDrawUsage);
  group.userData.animate=t=>{
    for(let i=0;i<rest.length;i+=3){
      const x=rest[i], z=rest[i+2], a=.36-x;
      const amp=.062*a*a, phase=2.69*t+x*1.82;
      const wave=sin(phase), slope=-.124*a*wave+1.82*amp*cos(phase);
      const c=1/Math.sqrt(1+slope*slope), s=c*slope;
      position.array[i]=x-z*s;
      position.array[i+2]=amp*wave+z*c;
      normal.array[i]=dirs[i]*c-dirs[i+2]*s;
      normal.array[i+2]=dirs[i]*s+dirs[i+2]*c;
    }
    position.needsUpdate=normal.needsUpdate=true;
    model.rotation.z=.022*sin(.85*t);
  };
  return group;
}
