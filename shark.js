import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Grey reef shark. All fins, sensory organs and surface details share
// one continuous lateral travelling wave, including the tail fork.
export default function shark() {
  const group = new T.Group();
  const parts = [];
  const {sin,cos,PI} = Math, {smoothstep:step,lerp,clamp} = T.MathUtils;
  const V = (...a)=>new T.Vector3(...a), C = a=>new T.Color(a);
  const slate=C(0x697b87), flank=C(0x9caeae), cream=C(0xe9ebde), ink=C(0x20303a);
  function paint(geometry, fn) {
    const p = geometry.attributes.position, values=[];
    for (let i=0;i<p.count;i++) {
      let col=fn(p.getX(i),p.getY(i),p.getZ(i),i);
      values.push(col.r,col.g,col.b);
    }
    geometry.deleteAttribute('uv');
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
    [-1.25,.04,.092,.093],[-1.02,.04,.107,.099],[-.65,.042,.148,.135],
    [-.18,.047,.206,.198],[.33,.047,.277,.251],[.81,.035,.311,.282],
    [1.13,.027,.297,.272],[1.44,.023,.255,.245],[1.71,.016,.202,.215],
    [1.9,.015,.15,.187],[2.04,.018,.112,.156],[2.17,.022,.074,.114],
    [2.236,.028,.034,.052],[2.25,.029,.001,.001]
  ];
  loft(144,80,t=>sample(stations,t),([x,y,h,w],s,c)=>{
    let f=s+.022*sin(10*x)+.01*sin(32*x)-.12*step(x,1.7,2.1);
    let col=slate.clone().lerp(flank,1-step(f,-.2,1)).lerp(cream,1-step(f,-.55,-.25));
    let line=.25+.06*sin(3*x);
    let spot=sin(x*161+c*80)*sin(s*352-x*34);
    col.multiplyScalar((1+.042*spot-.045*Math.exp(-900*(s-line)**2))*(1-.09*step(x,1.05,1.33)*(1-step(x,1.45,1.95))));
    return [x,y+s*h,c*w,col];
  });
  // Each foil is defined by a series of chords, from base to tip.
  function foil(rows,direction,side=0,kind='fin') {
    loft(33,24,t=>sample(rows,t),([dist,a,b,r],s,c,t)=>{
      const x=lerp(a,b,(1+(side?1:-1)*direction*s)/2);
      const u=(x-a)/(b-a);
      const col=slate.clone();
      if(side) col.lerp(cream,1-step(c,-.5,.45));
      else if(direction<0 && kind!=='tail') col.lerp(cream,.75);
      else col.lerp(flank,step(u,.45,1)*.34);
      let black=0;
      if(kind==='tail') black=1-step(u,.065,.16+.06*t);
      if(kind==='wing') black=step(t+(.5-u)*.13,.76,.98);
      if(kind==='tip') black=step(t,.62,.9);
      col.lerp(ink,black*.91).multiplyScalar(1+.024*sin(96*u));
      if(side) return [x,side(dist,t)+c*r,direction*dist,col];
      return [x,dist,c*r,col];
    });
  }
  foil([[.255,-.02,.78,.062],[.334,.16,.7,.062],[.49,.20,.547,.048],[.64,.173,.377,.03],[.733,.119,.23,.012],[.737,.121,.126,.001]],1);
  foil([[.117,-1.15,-.79,.042],[.17,-1.06,-.85,.03],[.25,-1.045,-.94,.014],[.27,-1.065,-1.06,.001]],1,0,'tip');
  foil([[-.043,-1.18,-.89,.025],[-.117,-1.09,-.95,.024],[-.163,-1.105,-1.10,.001]],-1,0,'tip');
  foil([[.016,-1.65,-1.32,.045],[.13,-1.7,-1.432,.059],[.292,-1.81,-1.56,.04],[.509,-2.015,-1.799,.03],[.545,-2.10,-1.84,.023],[.572,-2.068,-1.88,.019],[.68,-2.213,-2.076,.012],[.72,-2.25,-2.244,.001]],1,0,'tail');
  foil([[.048,-1.635,-1.36,.04],[-.082,-1.717,-1.418,.043],[-.234,-1.858,-1.607,.031],[-.359,-1.967,-1.832,.017],[-.39,-1.991,-1.986,.001]],-1,0,'tail');
  for(const d of [-1,1]) {
    foil([[.13,.385,1.29,.056],[.282,.598,1.212,.049],[.507,.498,1.039,.042],[.759,.32,.747,.031],[.934,.13,.433,.026],[1.026,.018,.175,.012],[1.048,.002,.007,.001]],d,(z,t)=>-.09-.29*t+.025*sin(2*PI*t),'wing');
    foil([[.042,-.605,-.14,.033],[.164,-.516,-.25,.027],[.249,-.637,-.437,.017],[.28,-.696,-.69,.001]],d,(z,t)=>-.108-.115*t,'tip');
    const onSkin=(x,s,lift=0)=>{
      let a=0,b=1;
      for(let j=0;j<14;j++) {
        let q=(a+b)/2;
        if(sample(stations,q)[0]>x)b=q;else a=q;
      }
      const [,y,h,w]=sample(stations,(a+b)/2);
      return V(x,y+s*h,d*(w*Math.sqrt(Math.max(0,1-s*s))+lift));
    };
    function line(fn,r,color){
      const curve = new T.CatmullRomCurve3(Array.from({length:15},(_,j)=>fn(j/14)));
      paint(new T.TubeGeometry(curve,18,r,6,false),()=>C(color));
    }
    for(let i=0;i<5;i++){
      const gill=t=>onSkin(1.476-.058*i-.019*sin(t*PI)+.028*t,.37-.018*i-t*(.96-.04*i),-.008+.007*sin(PI*t));
      line(gill,.0075,0x344452);
      line(t=>gill(t).add(V(.010,0,0)),.0045,0x91a1a4);
    }
    const lip=t=>onSkin(1.616+.411*t,-.445-.555*t**.85,-.006*(1-t)**4);
    line(t=>lip(t).add(V(0,-.008,0)),.007,0xb5b7ad);
    line(lip,.0065,0x293740);
    line(t=>onSkin(2.083+.024*sin(t*PI),-.25-.29*t),.008,0x445159);
    function oval(center,x,y,z,color){
      paint(new T.SphereGeometry(1,18,12).scale(x,y,z).translate(...center.toArray()),()=>C(color));
    }
    const eye = onSkin(1.827,.094,-.01);
    oval(eye,.064,.043,.018,0x6a787d);
    oval(eye.add(V(.005,0,.009*d)),.044,.034,.014,0x253538);
    oval(eye.add(V(.004,0,.004*d)),.034,.029,.014,0x928976);
    oval(eye.add(V(.003,0,.005*d)),.029,.025,.012,0x07121b);
    oval(eye.add(V(.011,.013,.011*d)),.006,.005,.003,0xf3ffff);
  }
  const body=mergeGeometries(parts);
  for(const p of parts) p.dispose();
  const model=new T.Mesh(body,new T.MeshStandardMaterial({vertexColors:true,roughness:.52}));
  model.frustumCulled=false;
  group.add(model);
  const {position,normal}=body.attributes;
  const rest=position.array.slice(), dirs=normal.array.slice();
  position.setUsage(T.DynamicDrawUsage);
  normal.setUsage(T.DynamicDrawUsage);
  group.userData.animate=t=>{
    for(let i=0;i<rest.length;i+=3){
      const x=rest[i], z=rest[i+2], a=.36-x;
      const amp=.052*a*a, phase=3.45*t+x*1.78;
      const wave=sin(phase), slope=-.104*a*wave+1.78*amp*cos(phase);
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
