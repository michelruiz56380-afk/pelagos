import * as T from 'three'

export function seeded(seed) {
  return ()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
}

// Build a continuous surface in parameter space. Independent texture
// coordinates let us map strata around cliffs, arches and rock needles.
export function grid(n,m,sample) {
  const geo=new T.PlaneGeometry(1,1,n,m)
  const {position,uv}=geo.attributes, color=new T.BufferAttribute(new Float32Array(position.count*3),3)
  for(let j=0,k=0;j<=m;j++)for(let i=0;i<=n;i++,k++){
    const [x,y,z,u,v,c]=sample(i/n,j/m)
    position.setXYZ(k,x,y,z)
    uv.setXY(k,u,v)
    color.setXYZ(k,c.r,c.g,c.b)
  }
  geo.setAttribute('color',color)
  geo.computeVertexNormals()
  return geo
}

export function stoneMesh(scene,stone,geo,boost=1) {
  const mat=new T.MeshStandardMaterial({map:stone,bumpMap:stone,bumpScale:.043,
    vertexColors:true,side:T.DoubleSide,roughness:.89})
  mat.color.setScalar(boost)
  const mesh=new T.Mesh(geo,mat)
  scene.add(mesh)
  return mesh
}

// A few different fractured shapes share GPU buffers across the whole site.
export function rubble(scene,stone,rand,count,sample,detail=1) {
  const transform=new T.Object3D()
  const mat=new T.MeshStandardMaterial({map:stone,bumpMap:stone,bumpScale:.04,roughness:.93})
  for(let k=0;k<4;k++){
    const geo=new T.DodecahedronGeometry(1,detail), p=geo.attributes.position
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
      const r=1+.14*Math.sin(6*x+k)*Math.cos(5*y+z*2)+.09*Math.sin(z*12+k*5+y)
      p.setXYZ(i,r*x+.16*y,r*y,r*z)
    }
    geo.computeVertexNormals()
    const mesh=new T.InstancedMesh(geo,mat,Math.ceil((count-k)/4))
    const color=new T.Color()
    for(let j=0;j<mesh.count;j++){
      const [x,y,z,w,h,d,c,b=1,pitch=rand()*.65-.32,yaw=rand()*6.28,roll=rand()*.64-.32]=sample(k+j*4)
      transform.position.set(x,y,z)
      transform.scale.set(w,h,d)
      transform.rotation.set(pitch,yaw,roll)
      transform.updateMatrix()
      mesh.setMatrixAt(j,transform.matrix)
      mesh.setColorAt(j,color.set(c).multiplyScalar(b))
    }
    scene.add(mesh)
  }
}

// Scattering in the water column. Fade the grazing edges and vary density
// across each shaft as the surface moves. The depth test masks foreground rock.
export function shaft(scene,top,bottom,rTop,rBottom,color,opacity) {
  const delta=top.clone().sub(bottom)
  const time={value:0}
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{time,color:{value:new T.Color(color)},opacity:{value:opacity}},
    vertexShader:`
      varying vec3 v,n; varying vec2 coord;
      void main(){
        coord=uv;
        v=(modelViewMatrix*vec4(position,1.)).xyz;
        n=normalMatrix*normal;
        gl_Position=projectionMatrix*vec4(v,1.);
      }`,
    fragmentShader:`
      varying vec3 v,n; varying vec2 coord;
      uniform float time,opacity;
      uniform vec3 color;
      void main(){
        float line=coord.x*6.2831853;
        float ripples=.88+.075*sin(line*19.+time*.8)+.045*sin(line*47.-time*1.1);
        float edge=max(0.,dot(normalize(-v),normalize(n)));
        float fade=smoothstep(.0,.54,coord.y)*(1.-smoothstep(.88,1.,coord.y));
        gl_FragColor=vec4(color,opacity*ripples*edge*edge*fade*(1.-smoothstep(10.,27.,length(v))));
      }`
  })
  const beam=new T.Mesh(new T.CylinderGeometry(rTop,rBottom,delta.length(),48,1,true),mat)
  beam.position.lerpVectors(top,bottom,.5)
  beam.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize())
  scene.add(beam)
  return t=>time.value=t
}
