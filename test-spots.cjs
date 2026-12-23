// node test-spots.cjs            All destinations
// node test-spots.cjs 0 3 9      Selected zero-based indices from destinations.js
const {buildSync}=require('esbuild')
const {chromium}=require('playwright')
const {existsSync}=require('node:fs')
const assert=require('node:assert/strict')

async function test(){
  const script=buildSync({
    stdin:{resolveDir:__dirname,contents:`
      import {WebGLRenderer} from 'three'
      import {makeOcean} from './ocean'
      import {destinations} from './destinations'
      import {loadWater} from './water'
      window.init=async()=>{
        await loadWater()
        const renderer=new WebGLRenderer({antialias:false,preserveDrawingBuffer:true})
        window.dive=i=>makeOcean(renderer,i,{camera:0},true)
        window.renderer=renderer
        return destinations.map(s=>s.place)
      }`},
    bundle:true,write:false,loader:{'.jpg':'dataurl'}
  }).outputFiles[0].text
  const browser=await chromium.launch({
    executablePath:process.env.CHROMIUM || (existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
    args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']
  })
  try{
    const page=await browser.newPage()
    const errors=[]
    page.on('pageerror',err=>errors.push(err.message))
    page.on('console',m=>{
      if(m.type()==='error'||/shader error|context lost/i.test(m.text()))errors.push(m.text().slice(-1200))
    })
    await page.setContent('<!doctype html><body></body>')
    await page.addScriptTag({content:script})
    const names=await page.evaluate(()=>window.init())
    const args=process.argv.slice(2)
    const indices=args.length?args.map(Number):names.map((_,i)=>i)
    for(const i of indices){
      assert.ok(Number.isInteger(i)&&names[i],'Indice de destination inconnu '+i)
      const place=i+' · '+names[i]
      const result=await page.evaluate(index=>{
        const w=320,h=180,renderer=window.renderer,gl=renderer.getContext()
        const before={...renderer.info.memory}
        const ocean=window.dive(index)
        function frame(){
          if(!Number.isFinite(ocean.depth))throw Error('Profondeur invalide')
          const pixels=new Uint8Array(w*h*4)
          gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
          const status=gl.getError()
          if(status!==gl.NO_ERROR||gl.isContextLost())throw Error('Erreur WebGL '+status)
          let lo=255,hi=0
          for(let k=0;k<pixels.length;k+=4){
            const luma=(pixels[k]+2*pixels[k+1]+pixels[k+2])/4
            lo=Math.min(lo,luma);hi=Math.max(hi,luma)
          }
          if(hi-lo<8)throw Error('Rendu uniforme')
          return pixels
        }
        try{
          ocean.resize(w,h,1)
          ocean.render(0)
          if(!ocean.follow||!ocean.subject())throw Error('Sujet hors champ au départ')
          const first=frame(),depth=ocean.depth
          ocean.render(2.5)
          const next=frame()
          let changed=0
          for(let k=0;k<first.length;k+=4){
            const delta=Math.abs(next[k]-first[k])+Math.abs(next[k+1]-first[k+1])+Math.abs(next[k+2]-first[k+2])
            if(delta>10)changed++
          }
          if(changed<w*h*.005)throw Error('Animation immobile')
          // The same tap projects back to the same pixel in either orientation.
          ocean.resize(h,w,1.5)
          ocean.swimTo(.21,-.19)
          const target=ocean.marker
          if(ocean.follow||!target||Math.abs(target.x-.21)>.001||Math.abs(target.y+.19)>.001)
            throw Error('Cible tactile décalée')
          ocean.update(.14)
          frame()
          ocean.swimTo(-.3,.28)
          if(!ocean.marker||Math.abs(ocean.marker.x+.3)>.001)
            throw Error('Changement de cap impossible')
          ocean.resize(w,h,1)
          ocean.keys.KeyZ=true
          ocean.update(.05)
          frame()
          if(ocean.follow||ocean.marker)throw Error('Nage libre inaccessible')
          ocean.keys.KeyZ=false
          ocean.follow=true
          ocean.update(.05)
          frame()
          if(!ocean.follow)throw Error('Reprise du suivi impossible')
          return {depth,change:Math.round(100*changed/(w*h))}
        }finally{
          ocean.dispose()
          const {geometries,textures}=renderer.info.memory
          if(geometries>before.geometries||textures>before.textures)
            throw Error('Ressources WebGL non libérées '+JSON.stringify({geometries,textures}))
        }
      },i).catch(err=>{throw Error(place+' — '+err.message+'\n'+errors.join('\n'))})
      assert.deepEqual(errors,[],place+' — '+errors.join('\n'))
      console.log(place,'OK',result.depth.toFixed(1)+' m',result.change+' % des pixels modifiés')
    }
    await page.evaluate(()=>window.renderer.dispose())
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
}
test().catch(err=>{console.error(err);process.exitCode=1})
