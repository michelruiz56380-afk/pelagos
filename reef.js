import * as T from 'three'

// All colonies share a small library of seeded, vertex-painted geometries.
export function createReef(site, floorY, lite=false) {
  const reef = new T.Group(), V = T.Vector3, circle = Math.PI * 2
  let seed = 22703
  const rnd = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296
  const range = (lo, hi) => lo + rnd() * (hi - lo)
  const pick = arr => arr[Math.floor(rnd() * arr.length)]
  const {sin, cos, sqrt, pow, max, abs} = Math

  // Tileable value noise gives patches of encrusting algae at multiple scales.
  const tile = Float32Array.from({length: 65536}, rnd)
  function noise(x,z,period) {
    const sx = x*period/256, sz = z*period/256, i = Math.floor(sx), j = Math.floor(sz)
    const sample = (a,b) => tile[(a%period) + 256*(b%period)]
    const tx = sx-i, tz = sz-j
    return ((1-tx)*sample(i,j) + tx*sample(i+1,j))*(1-tz) +
      ((1-tx)*sample(i,j+1) + tx*sample(i+1,j+1))*tz
  }
  function map(paint) {
    const pixels = new Uint8ClampedArray(256*256*4)
    for (let i=0; i<65536; i++) pixels.set([...paint(i%256, i>>8),255], i*4)
    const tex = new T.DataTexture(new Uint8Array(pixels.buffer),256,256)
    tex.wrapS = tex.wrapT = T.RepeatWrapping
    tex.magFilter = T.LinearFilter
    tex.minFilter = T.LinearMipmapLinearFilter
    tex.generateMipmaps = true
    tex.needsUpdate = true
    return tex
  }
  const coralMap = map((x,z)=>{
    const pores=sin((x+4*noise(x,z,10))*circle/5.33)*cos((z+4*noise(x,z,8))*circle/5.33)
    const l = 160 + 78*noise(x,z,12) + range(-32,32) + 60*pores - (noise(x,z,58) > .77 ? 125 : 0)
    return [l,l,l]
  })
  const brainMap = map((x,z)=>{
    const band = sin(noise(x,z,19)*12 + 3*noise(x,z,6))
    const l = 165 + 78*band + range(-24,24)
    return [l,l,l*.85]
  })
  const material = (tex, bumpScale) => new T.MeshStandardMaterial({
    vertexColors:true, map:tex, bumpMap:tex, bumpScale, roughness:.9, side:T.DoubleSide
  })
  const rockMat = material(null,.035), coralMat = material(coralMap,.026)
  rockMat.name='limestone'
  const brainMat = material(brainMap,.032)
  const plantMat = new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.85})
  const templates = []
  function model(paint, mat=coralMat, moving=false) {
    const verts = [], colors = [], tex = [], tri = [], seams = []
    function vertex(x,y,z,c,u=0,v=0) {
      verts.push(x,y,z)
      if (typeof c === 'number') colors.push(c,c,c)
      else colors.push(...c)
      tex.push(u,v)
      return verts.length/3-1
    }
    function rings(n,rows,fn) {
      for(let j=0; j<rows; j++) for(let i=0;i<=n;i++) {
        const [x,y,z,c,u=i/n,v=j/(rows-1)] = fn(i*circle/n,j,i)
        const a = vertex(x,y,z,c,u,v)
        if (i===n) seams.push([a-n,a])
        if (j && i) tri.push(a-n-2, a-1, a-n-1, a-1, a, a-n-1)
      }
    }
    paint(rings,vertex,tri)
    const geo = new T.BufferGeometry()
    geo.setIndex(tri)
    geo.setAttribute('position',new T.Float32BufferAttribute(verts,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(tex,2))
    geo.computeVertexNormals()
    const normals=geo.attributes.normal
    for (const [a,b] of seams) {
      const n = new V().fromBufferAttribute(normals,a).add(new V().fromBufferAttribute(normals,b)).normalize()
      normals.setXYZ(a,n.x,n.y,n.z)
      normals.setXYZ(b,n.x,n.y,n.z)
    }
    const result = {geo,mat,items:[],moving}
    templates.push(result)
    return result
  }
  // Angular ledges, undercuts, channels and weathered crowns. Keep the same
  // radial grid for each outcrop so colonies can root on the actual triangles.
  function limestone(hi,bias) {
    const n=hi?(lite?20:38):11, levels=hi?(lite?12:23):6
    const m=model(rings=>rings(n,levels+1,(a,j)=>{
      const t=j/levels, y=sin((t-.5)*Math.PI)
      const r=pow(max(0,1-pow(abs(y),2.65)),.46)
      const folds=sin(a*4+bias+2*y)+.51*sin(9*a-2*y)+.42*cos(6*a+8*y)
      const shelf=sin(13*y+1.6*sin(a*2+bias))*.062
      const erosion=.128*folds+shelf+.058*sin(14*a+14*y)+.062*cos(11*a-19*y+bias)+.04*sin(19*a+43*y)+.025*cos(a*25+37*y)
      const scale=r*(1+erosion-.06*y)
      const stain=.43+.53*max(y,0)+.19*y+erosion*1.54+.073*sin(11*y-3*a)
      const light=max(.045,stain)
      return [cos(a)*scale+.1*y, y+r*(.03*folds+.05*sin(3*a+5*y)),sin(a)*scale,
        [light,light*.95+.016,light*.87+.022],a*4/circle,t*2]
    }),rockMat)
    // Barycentric evaluation of the same two triangles made by rings().
    const points = m.geo.attributes.position
    m.root=(u,t)=>{
      const i=u*n,j=t*levels
      const col=Math.floor(i),row=Math.floor(j)
      let a=row*(n+1)+col,dx=i-col,dy=j-row,step=1
      if(dx+dy>1){a+=n+2; step=-1; dx=1-dx;dy=1-dy}
      return new V().fromBufferAttribute(points,a).multiplyScalar(1-dx-dy)
        .addScaledVector(new V().fromBufferAttribute(points,a+step),dx)
        .addScaledVector(new V().fromBufferAttribute(points,a+step*(n+1)),dy)
    }
    return m
  }
  const boulders=[limestone(true,1.3),limestone(true,4.7),limestone(false,2)]
  const brain=model(rings=>rings(14,8,(a,j)=>{
    const y=sin((j/7-.5)*Math.PI), w=sqrt(1-y*y)
    const lobes=.073*sin(a*5+y*3)+.038*sin(a*9+5*y)+.041*sin(a*4-y*8)
    const r=w*(.78+lobes), v=y*.56+w*.83*lobes
    const l=max(.05,.46+.87*v+1.56*lobes)
    return [r*cos(a),v,r*sin(a),l,a*2/circle,y*.5]
  }),brainMat)
  // Tiered plating corals grow from a short dark stalk to a pale, rippled lip.
  function table(spines) {
    return model((rings,pt,idx)=>{
      const radius = a=>.84+.103*cos(3*a)+.05*sin(7*a)-.069*cos(5*a)+.036*sin(16*a)+.023*sin(23*a)
      const crown = (a,r)=>.15+.12*r*r+r*(.051*cos(5*a)+.07*sin(2*a)+.035*sin(a*8)+.018*cos(18*a))
      rings(spines?38:17,8,(a,j)=>{
        const u=[.12,.18,.72,.993,1,.95,.58,0][j], r=u*radius(a)
        const y=crown(a,u)+[-.34,-.13,-.057,-.028,0,-.015,.007,0][j]
        const l=[.105,.17,.27,.54,[1.72,2.13,2.51],.82,.57,.38][j]
        return [r*cos(a),y,r*sin(a),l,.75*r*cos(a),.75*r*sin(a)]
      })
      // Thousands of small axial corallites across the colony. Only those
      // close enough to break the silhouette need individual geometry.
      for(let i=0;i<spines;i++) {
        const a=i*2.39996,u=sqrt((i+.5)/spines)*.975
        const r=u*radius(a),x=r*cos(a),z=r*sin(a),y=crown(a,u)
        const w=range(.015,.039),h=range(.036,.104)*(1.23-u*.5)
        const p=pt(x*1.02,y+h,z*1.02,[1.37,1.56,1.77],x,z)
        for(let k=0;k<3;k++){
          const phi=a+k*circle/3
          pt(x+cos(phi)*w,y-.027,z+sin(phi)*w,.27,x,z)
          idx.push(p,p+1+(k+1)%3,p+1+k)
        }
      }
    })
  }
  const tables=[table(0),table(lite?27:131)]
  const vase=model(rings=>{
    for(const [x,z,height,rad] of [[-.17,0,.96,.20],[.085,.14,.56,.132],[.12,-.078,.72,.142]]) {
      rings(lite?7:14,10,(a,j)=>{
        const h=[-.16,.19,.51,.84,.963,1,.97,.89,.73,.31][j]
        const r=rad*[.48,.9,1.05,.84,.88,.86,.72,.68,.55,0][j]*(1+.076*cos(a*5+4*h)+.047*cos(a*8-4*h))
        return [x*(1+.94*h)+r*cos(a), h*(height+.039*sin(3*a)+.024*cos(5*a)), z*(1+.61*h)+r*sin(a),
          [.086,.27,.7,.95,.97,[1.5,1.3,1.16],.89,.32,.034,.002][j],a/circle,h*.92]
      })
    }
  })
  // Forking acropora, with dark lower stems and ivory growing tips. A shared
  // triangular stem needs six faces even when a colony has hundreds of twigs.
  function staghorn(count) {
    return model((rings,pt,idx)=>{
      function branch(base,tip,w,l,outer=false){
        const normal=tip.clone().sub(base).normalize()
        const side=new V(normal.y,-normal.x,0).normalize()
        const tangent=new V().crossVectors(normal,side)
        for(let k=0;k<3;k++){
          const a=k*circle/3
          const v=side.clone().multiplyScalar(w*cos(a)).addScaledVector(tangent,w*sin(a))
          const i=pt(base.x+v.x,base.y+v.y,base.z+v.z,l*.52)
          v.multiplyScalar(outer?.47:.74)
          pt(tip.x+v.x,tip.y+v.y,tip.z+v.z,outer?[1.6,1.87,2.17]:l)
          const b=k===2?i-4:i+2
          idx.push(i,b,i+1,i+1,b,b+1)
          if(k===2&&outer)idx.push(i-3,i-1,i+1)
        }
      }
      for(let i=0;i<count;i++){
        const a=i*2.39996, d=.68*sqrt((i+.4)/count),h=.63-.5*d*d+range(-.096,.04)
        const root=new V(0,-.075,0)
        const end=new V(cos(a)*d,h*.69,sin(a)*d)
        branch(root,end,.059,.43)
        const forks=count>7?3:2
        for(let j=0;j<forks;j++){
          const b=a+j*2.26+range(-.52,.52)
          const node=root.clone().lerp(end,1-j*.225)
          const top=node.clone().add(new V(.16*cos(b),range(.19,.28),.16*sin(b)))
          branch(node,top,.031,.78)
          const tips=count>7?3:2
          for(let k=0;k<tips;k++){
            const start=node.clone().lerp(top,1-.23*k),phi=b+k*2.46
            const finish=start.clone().add(new V(.071*cos(phi),range(.074,.21),.071*sin(phi)))
            branch(start,finish,range(.012,.024),1.01,true)
          }
        }
      }
    },plantMat)
  }
  const branches=[staghorn(5),staghorn(lite?8:15)]
  function gorgonian(depth) {
    return model((rings,pt,idx)=>{
      function twig(x,y,z,a,len,w,level) {
        const endX=x+sin(a)*len,endY=y+cos(a)*len,endZ=z+range(-.077,.077)*len*2.8
        const dx=cos(a)*w,dy=-sin(a)*w
        const l=.32+.67*y+range(-.125,.125)
        const i=pt(x-dx,y-dy,z,l)
        pt(x+dx,y+dy,z,l*.8)
        pt(endX-.68*dx,endY-.68*dy,endZ,l+.34)
        pt(endX+.68*dx,endY+.68*dy,endZ,l+.16)
        idx.push(i,i+1,i+2,i+1,i+3,i+2)
        if(level>0)for(const side of [-1,1]){
          twig(endX,endY,endZ,a*.86+side*range(.09,.62),len*range(.66,.97),w*.75,level-1)
        }
      }
      for(let i=-3;i<=3;i++) twig(0,-.056,0,i*.353,range(.192,.28),.016,depth)
    },plantMat,true)
  }
  const fans=[gorgonian(3),gorgonian(lite?4:6)]
  const grass=model((rings,pt,idx)=>{
    for(let k=0;k<11;k++) {
      const a=k*2.39,h=range(.37,1.1),d=range(.06,.68)
      for(let j=0;j<=4;j++) {
        const t=j/4,w=range(.024,.058)*(.04+sin(t*3.13)),r=t*d+.068
        const x=cos(a)*r+.091*sin(t*5+a),z=sin(a)*r,y=h*t-.14
        const i=pt(x-w*sin(a),y,z+w*cos(a),.064+t)
        pt(x+w*sin(a),y,z-w*cos(a),.068+t*.68)
        if(j)idx.push(i-2,i-1,i,i,i-1,i+1)
      }
    }
  },plantMat,true)
  // Colonies live in patches of a species and colour, with occasional
  // contrasting sponges or fans occupying the shaded margins.
  seed = 88155+19*site
  function place(model,x,y,z,w,h,d,yaw,color,slope=0,light=1) {
    const matrix = new T.Matrix4().compose(
      new V(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(0,yaw,slope,'YXZ')), new V(w,h,d))
    model.items.push({matrix,color:new T.Color('#'+color).multiplyScalar(light*range(.8,1.14))})
  }
  // The crevices cast short shadows into neighbouring colonies.
  const flora = [
    [tables,'e28c59 d98f68 c58467 e47457 c89b64 e67451','ce9862 c19471 a3976c','a98553 b5956d'],
    [branches,'ceb274 efdbb8 ad8361 a57b92 d8927a d39359','bea275 a19889 9d845a','a58d63 b4a388 8a8189'],
    [[vase,vase],'be5a25 b64125 804a43','bb7730 8d5943','b6693c a14625 754463'],
    [fans,'ea422c f7642d c72f53 db6666 e4442f','a9713d b9554b a38564','9b657f a4824f b092a0'],
    [[brain,brain],'888345 b3995f 82704a','a48c54 ac9a67','7a8347 9a905a'],
    [[grass,grass],'4d6238 717139 68662e','696436 516643','667240 5c643a']
  ].map(arr=>[arr[0],arr[site+1].split(' ')])
  const mix = [[0,0,0,1,1,1,1,2,3,4,4,5],[0,0,1,1,1,1,2,3,4,4,5],[0,1,2,2,3,3,4,4,5,5]][site]
  function growth(kind,x,y,z,size,yaw,high,color,light=1) {
    const [shape,palette]=flora[kind]
    const w=size*[1.04,1,.75,.93,.95,.77][kind]
    const h=size*[.84,.93,.83,1,.98,.92][kind]
    place(shape[high?1:0],x,y,z,w,h*range(.79,1.2),w*range(.67,1),yaw,
      color||pick(palette),range(-.17,.17),light)
  }
  const obstacles=reef.userData.obstacles=[]
  function rock(x,z,w,h,level,amount) {
    const y=floorY(x,z)-.13, rot=rnd()*circle, d=w*range(.77,1.04)
    const b=level?boulders[2]:pick([boulders[0],boulders[1]])
    if(w>.45)obstacles.push({x,y,z,w:w*1.14+.24,h:h+.51})
    place(b,x,y,z,w,h,d,rot,pick(['d6bf9e','e0d1b3','c7ba9c','b7c3a0','e6dcc4']))
    const family=pick(mix),tint=pick(flora[family][1])
    for(let i=0;i<amount;i++) {
      const t=(i+.6)/amount, u=(i*.618034+rot)%1
      const v=.51+.485*(1-sqrt(t))
      const q = b.root(u,v)
      const ox=q.x*w,oz=q.z*d
      const px=x+ox*cos(rot)+oz*sin(rot),pz=z+oz*cos(rot)-ox*sin(rot)
      const slope=q.y
      let k=rnd()<.33?family:pick(mix)
      if(slope<.44) k=pick([0,1,1,2,3,3,4,5])
      const s=range(.56,1.21)*Math.min(1.09,w*.74)*[.92,.85,.82,1.17,.73,.6][k]
      const py=y+h*q.y-s*(k===4?.13:.075)
      if(py<floorY(px,pz)-.02)continue
      const yaw=k===3?range(-.98,.98):u*circle-rot
      const high=!level && s>(lite?.87:.58) && Math.abs(px)<6.2 && pz<2.1 && pz>-9
      const c=k===family?(rnd()<.81?tint:undefined):undefined
      const ambient=(.94+.74*slope)*(k===3||k===1||k===2?1.84:1.)
      growth(k,px,py,pz,s,yaw,high,c,ambient)
      if(!level && w>(lite?2.16:1.18) && pz<2 && pz>-13 && Math.abs(px)<8 && slope>.18){
        // Smaller offshoots give the reef a broken silhouette on all sides.
        const side=range(-.45,.45)
        const sx=px+.43*s*Math.sin(yaw+side),sz=pz-.43*s*Math.cos(yaw+side)
        const kind=k===3?1:k===4?0:k===0?1:k
        growth(kind,sx,py-.085,sz,s*range(.48,.82),yaw+1.6,false,c,ambient)
        place(boulders[2],px,py-s*.24,pz,s*.64,s*.31,s*.57,yaw,'e0cba0')
      }
      if(high&&k===0&&slope<.73&&rnd()<.52){
        // Shelves overlap in shingled bands along the face of the wall.
        growth(k,px,py-.146*s,pz,s*1.16,yaw+.33,false,c,ambient*.73)
      }
    }
  }
  function garden(x,z,w,h,level) {
    const n=lite?(level?2:3):[6,5,3][level]
    const density=(site===0?1.18:.85)*(level?.72:1)
    rock(x,z,w,h,level,Math.round((lite?[19,5,0]:[34,9,1])[level]*density))
    for(let i=0; i<n; i++) {
      const a=circle*(i+.33)/n + range(-.28,.28)
      const r=w*range(.79,1.13), scale=w*range(.32,.68)
      const xx=x+cos(a)*r
      const l=level||i%2
      rock(xx,z+sin(a)*r,scale,h*range(.28,.71),l,(lite?[4,1,0]:[9,3,0])[l])
    }
  }

  // Raja Ampat has a high, densely colonised drop-off east of the channel.
  // Baa and Exuma open onto broad sandy clearings for the pelagic species.
  if(site===0){
    garden(6.85,-2.65,2.18,5.25,0)
    garden(6.62,-5.7,2.46,6.88,0)
    garden(5.5,-9.6,2.91,6.13,0)
    garden(6.5,-13.7,3.8,5.5,1)
    rock(4.37,-3.74,1.32,4.46,0,lite?23:47)
    rock(3.66,-6.8,1.41,4.88,0,lite?19:36)
    rock(2.42,-9.7,1.2,3.96,0,lite?12:21)
    garden(-6.9,-4.75,2.37,4.15,0)
    garden(-4.4,-9.4,2.28,3.65,1)
    garden(-7.3,-11.9,3.1,5.61,1)
    for(const sign of [-1,1]){
      rock(3.83*sign,-.91,1.28,2.27,0,lite?9:18)
      rock(3.03*sign,2.4,1.01,2.35,0,lite?6:11)
      rock(3.75*sign,4.2,1.36,2.24,0,lite?8:15)
      rock(2.89*sign,-5.04,.93,1.18,1,7)
    }
  }else{
    for(const sign of [-1,1]){
      garden(9.2*sign,-6.8,3.16,site===1?3.5:4.7,0)
      garden(6.4*sign,-10.85,2.75,site===1?2.45:3.34,0)
      garden(5.62*sign,-4,1.88,site===1?1.86:2.72,0)
      garden(9.46*sign,-15.08,3.33,4.3,1)
    }
  }
  for(const sign of [-1,1]){
    const x=site===0?5.15:6.42
    garden(x*sign,1.47,1.93,site===0?3.67:2.41,0)
    garden((x+.73)*sign,5.36,2.32,site===1?2.34:3.37,1)
    garden(4.5*sign,9,1.55,1.77,1)
    garden(10.47*sign,5.6,2.91,4.3,1)
  }
  for(let i=0;i<(lite?9:38);i++) {
    const a=2.39996*i+site*.96,d=sqrt(i*31+228)
    if(abs(cos(a)*d)<3.6 && sin(a)<0) continue
    garden(cos(a)*d,sin(a)*d,range(1.78,4.36),range(1.83,6.97),i<10?1:2)
  }
  // Rubble and short algae soften the transition from reef to sand.
  for(let i=0;i<(lite?95:220);i++){
    const x=pick([-1,1])*range(site===0?1.21:2.89,8),z=range(-12,8),w=range(.047,.395)
    const y=floorY(x,z)
    place(boulders[2],x,y,z,w,.73*w,w*.9,rnd()*circle,'d6ceae')
    if(rnd()<.44)growth(5,x,y,z,w*1.69,rnd()*circle,false)
  }
  // Tufts of small corals in the shallows around the channel.
  if(site===0){
    for(const [x,z,r,h] of [[3.71,-1.47,.84,3.35],[4.36,-.92,.94,3.74],[-3.4,-3.87,.93,2.72]]){
      const y=floorY(x,z)
      obstacles.push({x,y,z,w:r+.31,h:h+.47})
      place(boulders[0],x,y,z,r,h,r,1.16,'ded1ac')
      for(let j=0;j<(lite?10:17);j++){
        const a=j*2.39996,rr=.84*r*sqrt(j/19),px=x+rr*cos(a),pz=z+rr*sin(a)
        const py=y+h*(1-.38*rr*rr)-.19
        const kind=j%4===0?3:j%3===0?2:1
        growth(kind,px,py,pz,range(.43,.88)*(kind===3?1.62:1),range(-.9,.9),!lite,
          pick(kind===3?['ef5b32','d93628','d45035']:kind===2?['ff972d','f48730']:['f8d59b','d98269','ff8878']),2.1)
      }
    }
  }
  const animated=[]
  for(const {geo,mat,items,moving} of templates) {
    const mesh=new T.InstancedMesh(geo,mat,items.length)
    items.forEach(({matrix,color},i)=>{
      mesh.setMatrixAt(i,matrix)
      mesh.setColorAt(i,color)
    })
    if(moving) animated.push({mesh,items})
    reef.add(mesh)
  }
  const bend=new T.Matrix4()
  reef.userData.animate=t=>{
    for(const {mesh,items} of animated) {
      items.forEach(({matrix},i)=>{
        bend.makeRotationZ(.031*sin(t*1.14+i*2.317)+.023*sin(t*.71))
        bend.premultiply(matrix)
        mesh.setMatrixAt(i,bend)
      })
      mesh.instanceMatrix.needsUpdate=true
    }
  }
  return reef
}
