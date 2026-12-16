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
  const stoneMap = map((x,z)=>{
    const l = 84 + 95*noise(x,z,6) + 90*noise(x,z,19) + 145*noise(x,z,60) -
      148*noise(x,z,104) + range(-80,80)
    const warm = 76*sin(12*noise(x,z,6)+2*noise(x,z,32))
    return [l+warm,l,l-warm]
  })
  const coralMap = map((x,z)=>{
    const pores=sin((x+4*noise(x,z,10))*circle/5.33)*cos((z+4*noise(x,z,8))*circle/5.33)
    const l = 160 + 78*noise(x,z,12) + range(-32,32) + 60*pores - (noise(x,z,58) > .77 ? 125 : 0)
    return [l,l,l]
  })
  const brainMap = map((x,z)=>{
    const band = sin(noise(x,z,38)*14 + 3*noise(x,z,6))
    const l = 165 + 78*band + range(-24,24)
    return [l,l,l*.85]
  })
  const material = (tex, bumpScale) => new T.MeshStandardMaterial({
    vertexColors:true, map:tex, bumpMap:tex, bumpScale, roughness:.9, side:T.DoubleSide
  })
  const rockMat = material(stoneMap,.22), coralMat = material(coralMap,.095)
  const brainMat = material(brainMap,.14)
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
  function mound(smooth,low) {
    const steps = low ? 5 : smooth?6:9
    return model((rings)=>rings(low?8:smooth?11:16,steps+1,(a,j)=>{
      const h = Math.PI*(j/steps-.5), y = sin(h), r = cos(h)
      const d = (sin(3*a+4*y)+.6*sin(6*a-2*y)+.4*sin(9*a+y*9))
      const w = r*(1+d*(smooth?.025:.17)), l = (.15+.95*max(0,y))*(1+.27*d)
      return [cos(a)*w, y + r*d*(smooth?.03:.124), sin(a)*w,
        [l, l*.89+.075, l*.74+.15]]
    }),smooth?brainMat:rockMat)
  }
  const boulders=[mound(false,false),mound(false,true)], brain=mound(true,false)
  const plate = model(rings=>rings(32,8,(a,j)=>{
    const wave = cos(a*5)+.6*sin(a*8)+.3*cos(4*a)+.5*sin(a*11)
    const r=[.19,.25,.68,.99,1,.94,.5,0][j]*(1+.1*wave+.022*sin(15*a))
    const y=[-.16,.07,.17,.27,.325,.302,.23,.21][j] + (.055*wave+.08*sin(a*2))*r
    const l=[.28,.22,.35,.82,[2.25,3,3.8],1.14,.79,.43][j]
    return [r*cos(a),y,r*sin(a),l,r*cos(a)*.55,r*sin(a)*.55]
  }))
  const tubes = model(rings=>{
    for(const [x,z,height,rad] of [[-.15,0,1,.177],[.15,.12,.65,.14],[.13,-.17,.82,.127]]) {
      rings(8,7,(a,j)=>{
        const h=[-.12,.36,.78,1,.987,.87,.43][j]
        const r=rad*[.75,1,1.06,1.15,.8,.7,.1][j]
        return [x*(1+.77*h)+r*cos(a), h*height+.016*sin(3*a), z*(1+.77*h)+r*sin(a),
          [.22,.72,.92,[1.58,1.58,1.46],1,.18,.018][j]]
      })
    }
  })
  const antler = model(rings=>{
    function twig(x,y,z,a,h,r,lean,tip) {
      rings(4,3,(phi,j)=>{
        const t=j/2, bend=lean*(1.3*t-.3*t*t)
        const w=r*[1,.70,.25][j]
        return [x+bend*cos(a)+w*cos(phi),y+h*t,z+bend*sin(a)+w*sin(phi),
          j===2&&tip?[1.85,2.1,2.3]:.46+.76*(y+h*t)]
      })
    }
    for(let i=0; i<6; i++) {
      const a=i*circle/6, d=range(.24,.62), h=.66-.56*d+range(-.06,.04)
      twig(0,-.08,0,a,h+.08,.088,d,false)
      for(let k=0;k<4;k++) {
        const t=k===0?1:range(.35,.91)
        twig(cos(a)*d*t*(1.3-.3*t), h*t-.066, sin(a)*d*t*(1.3-.3*t), a+range(-1.5,1.5),
          range(.22,.38),range(.041,.064),range(.01,.25),true)
      }
    }
  })
  const fan = model((rings,pt,idx)=>{
    function branch(x,y,z,a,len,w,level) {
      const endX=x+sin(a)*len, endY=y+cos(a)*len, endZ=z+range(-.047,.047)
      const dx=cos(a)*w, dy=-sin(a)*w
      const shade=.42+.85*y
      const i=pt(x-dx,y-dy,z,shade)
      pt(x+dx,y+dy,z,shade)
      pt(endX-.62*dx,endY-.62*dy,endZ,shade+.38)
      pt(endX+.62*dx,endY+.62*dy,endZ,shade+.38)
      idx.push(i,i+1,i+2,i+1,i+3,i+2)
      if(level>0) for(const side of [-1,1]) {
        branch(endX,endY,endZ,a*.79+side*range(.13,.56),len*range(.71,.96),.76*w,level-1)
      }
    }
    for(let i=-3;i<=3;i++) branch(0,-.05,0,i*.315,.26,.021,4)
  },plantMat,true)
  const grass=model((rings,pt,idx)=>{
    for(let k=0;k<9;k++) {
      const a=k*2.39, h=range(.53,1.17), d=range(.12,.52)
      for(let j=0;j<=5;j++) {
        const t=j/5, w=.064*(.1+sin(t*3.13)), r=t*d+.07
        const x=cos(a)*r+.056*sin(t*7+a), z=sin(a)*r, y=h*t-.08
        const i=pt(x-w*sin(a),y,z+w*cos(a),.28+t)
        pt(x+w*sin(a),y,z-w*cos(a),.2+t*.8)
        if(j)idx.push(i-2,i-1,i,i,i-1,i+1)
      }
    }
  },plantMat,true)
  const shadowMat = new T.MeshBasicMaterial({transparent:true,opacity:.64,depthWrite:false,
    color:0x001623,side:T.DoubleSide,alphaMap:map((x,z)=>{
      const a = 255*pow(max(0,1-((x-128)**2+(z-128)**2)/16384),2)
      return [a,a,a]
    })})
  const shadow = model((rings,pt,idx)=>{
    pt(-1,0,-1,1,0,0); pt(1,0,-1,1,1,0); pt(-1,0,1,1,0,1); pt(1,0,1,1,1,1)
    idx.push(0,2,1,1,2,3)
  },shadowMat)

  seed = 88155+19*site
  function place(model,x,y,z,w,h,d,yaw,color,slope=0) {
    const matrix = new T.Matrix4().compose(
      new V(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(0,yaw,slope,'YXZ')), new V(w,h,d))
    model.items.push({matrix,color:new T.Color('#'+color).multiplyScalar(range(.83,1.17))})
  }
  const flora = [
    [plate,'ff774b f74838 f83655 fa8f46 f55664 ff9b34','ffb640 d2b274 69c5ef f5e6ae','cc8748 b0c585 fea344'],
    [antler,'ff9960 f7d5a5 ea6375 d890db f79482','ffb74c 96b7ff 368ae8 f0d79d','ffa855 c0a58c 939fca'],
    [tubes,'ffb220 ff5315 b77bf9','ffc02f 538fff 9292ff','ff9b23 df5128 af75fe'],
    [fan,'f51152 f15493 c447ee ff3d22','e165ff f8ae28 4b64f9','9e55c3 dfa947 c2a3ed'],
    [brain,'a6c45f ffd37a d8bc71','d9c584 aabb51 afd897','9aa969 ceaf78 89beaf'],
    [grass,'88ab43 1cad80 42916e','4aa778 96af4f 3ba99c','96ab69 b09c43 65996c']
  ].map(arr=>[arr[0],arr[site+1].split(' ')])
  const mix = [[0,0,1,1,1,2,3,4,5,5],[0,0,1,1,1,1,2,3,4,4,5],[0,1,2,2,2,3,3,4,5,5,5]][site]
  function growth(kind,x,y,z,size,yaw,forceColor) {
    const [shape,palette]=flora[kind]
    const w = size*(kind===0?.92:1)
    place(shape,x,y,z,w,size*range(.8,1.22),w*range(.7,1),yaw,forceColor||pick(palette),range(-.17,.17))
  }
  // Root each colony on the actual irregular surface of the boulder.
  const obstacles=reef.userData.obstacles=[]
  const rocks=boulders.map(b=>new T.Mesh(b.geo,b.mat))
  const ray = new T.Raycaster()
  function rock(x,z,w,h,d,lod,amount) {
    const y=floorY(x,z)
    if(w>.43)obstacles.push({x,y,z,w:w*1.14+.26,h:h+.53})
    const rot=rnd()*circle
    place(boulders[lod?1:0],x,y-.08,z,w,h,d,rot,pick(['77896b','436e61','507952','576755','809474','306150']))
    place(shadow,x,y+.055,z,w*1.95,1,d*1.95,rot,'ffffff')
    const family=pick(mix)
    for(let i=0;i<amount;i++) {
      const r=.99*sqrt((i+.6)/amount), a=i*2.4+rot
      const k=rnd()<.33?family:pick(mix)
      const dir = new V(r*cos(a),sqrt(1-r*r),r*sin(a))
      ray.set(dir.clone().multiplyScalar(2),dir.negate())
      const hit = ray.intersectObject(rocks[lod?1:0],false)[0]
      if(!hit) continue
      const ox=hit.point.x*w,oz=hit.point.z*d
      const s=range(.46,1.05)*Math.min(1.17,w*.77)*(k===4?.54:k===3?1.32:1)
      const px=x+ox*cos(rot)+oz*sin(rot), pz=z+oz*cos(rot)-ox*sin(rot)
      const py=y+h*hit.point.y-.08-s*(k===4?.16:.015)
      const yaw=k===3?range(-.79,.79):a
      growth(k,px,py,pz,s,yaw)
    }
  }
  function garden(x,z,w,h,level) {
    const n=lite?4:[7,5,4][level]
    rock(x,z,w,h,w*.92,level,lite?[12,6,2][level]:[23,8,2][level])
    for(let i=0; i<n; i++) {
      const a=circle*(i+.33)/n + range(-.28,.28)
      const r=w*range(.9,1.37), scale=w*range(.36,.71)
      rock(x+cos(a)*r,z+sin(a)*r,scale,h*range(.22,.72),scale*.88,level,[5,1,0][level])
    }
  }
  for(const sign of [-1,1]) {
    garden(4.75*sign,4.35+site*sign*.4,1.72,2.41,0)
    garden((6.3+site*.78)*sign,.17-site,2.27,site===1?2.45:sign===1?3.5:3.98,0)
    garden((8.7-site*.7)*sign,-5-site,2.84,site===1?2.8:range(3.2,5.1),0)
    garden(5.1*sign,-7.2,1.75,2,1)
    garden(4.55*sign,9,1.62,1.88,1)
    garden(10.7*sign,6,2.75,4.5,1)
    for(const [x,z,s] of [[3.25,.9,1.32],[3.03,3.4,1.12],[2.9,5.3,.77],[4,-2,1.24],[3,-5,.65]]) {
      rock(x*sign,z,s,s*range(.9,1.36),s,0,8)
    }
  }
  for(let i=0;i<(lite?11:38);i++) {
    const a=2.39996*i+site*.96, d=sqrt(i*31+201)
    if(abs(cos(a)*d)<3.6 && sin(a)<0) continue
    garden(cos(a)*d,sin(a)*d,range(1.78,4.36),range(1.83,6.97),i<10?1:2)
  }
  for(let i=0;i<100;i++){
    const x=pick([-1,1])*range(1.3,8),z=range(-9,8),w=range(.06,.38)
    const y=floorY(x,z)
    place(boulders[1],x,y,z,w,.73*w,w*.9,rnd()*circle,'7f9684')
    if(rnd()<.46)growth(5,x,y,z,w*1.8,rnd()*circle)
  }
  // Soft corals on the outer lip catch the light as the diver swims by.
  for (const sign of [-1,1]) {
    const x=sign===1?2.88:-3.24,z=sign===1?2.45:3.74
    const y=floorY(x,z)
    obstacles.push({x,y,z,w:1.04,h:2.33})
    place(boulders[0],x,y,z,.74,1.96,.81,sign*1.6,'4e755a')
    growth(3,x,y+1.86,z,(site===1?1.27:2.08)*(sign>0?1:1.13),.46*sign,
      site===0&&sign<0?'ff50a4':pick(flora[3][1]))
    growth(3,x,y+1.82,z+.14,1.3,-.67*sign)
    growth(2,x,y+1.75,z+.19,.87,-.33*sign,
      site===0&&sign<0?'ffae24':pick(flora[2][1]))
    for(let i=0;i<18;i++) {
      const xx=sign*range(1.43,2.52),zz=range(-7,4.35)
      const s=range(.14,.46)
      for(let j=0;j<4;j++) {
        const px=xx+range(-.33,.33),pz=zz+range(-.33,.33)
        growth(5,px,floorY(px,pz),pz,s*range(.6,1.3),rnd()*circle)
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
        bend.makeRotationZ(.094*sin(t*1.14+i*2.317)+.048*sin(t*.71))
        bend.premultiply(matrix)
        mesh.setMatrixAt(i,bend)
      })
      mesh.instanceMatrix.needsUpdate=true
    }
  }
  return reef
}
