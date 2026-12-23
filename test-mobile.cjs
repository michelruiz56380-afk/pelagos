const assert=require('node:assert/strict')
const path=require('node:path')
const {chromium}=require('playwright')

async function test(){
  const browser=await chromium.launch({
    executablePath:process.env.CHROMIUM || '/usr/bin/chromium',
    args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']
  })
  try{
    const p=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:390,height:844}})
    p.setDefaultTimeout(75000)
    const errors=[]
    p.on('pageerror',err=>errors.push(err.message))
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-800))})
    const url=process.env.PELAGOS_URL || 'http://127.0.0.1:3917/'
    if(!process.env.PELAGOS_URL) await p.route(url,r=>r.fulfill({
      path:path.join(__dirname,'public/index.html'),contentType:'text/html; charset=UTF-8'
    }))
    const canvas=p.locator('#view canvas')
    const tapButton=name=>p.locator('[data-a="'+name+'"]').tap()
    // Sample just after the next rendered frame. Waiting for the marker to
    // disappear would also pass if the journey finished instead of cancelling.
    async function checkState(guided,moving){
      const state=await p.evaluate(async()=>{
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
        return {
          guided:document.querySelector('[data-a=follow]').classList.contains('active'),
          moving:!document.querySelector('#swim-target').hidden
        }
      })
      assert.deepEqual(state,{guided,moving})
    }
    await p.goto(url+'#spot/2')
    await tapButton('dive')
    await canvas.waitFor()
    await checkState(true,false)

    // Sipadan starts with an upward view through the centre of the shoal.
    // Read the depth just as the tap is released, before any swim frames.
    await p.evaluate(()=>window.addEventListener('pointerup',()=>{
      window.depthAtTap=parseFloat(document.querySelector('#meter').textContent)
    },{once:true,capture:true}))
    await p.touchscreen.tap(205,349)
    await checkState(false,true)
    await p.waitForFunction(()=>parseFloat(document.querySelector('#meter').textContent)<window.depthAtTap)

    // Dispatch a genuine touch drag, including the release. A mistaken tap
    // on release would leave a new destination visible.
    const cdp=await p.context().newCDPSession(p)
    const touch=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
    await touch('touchStart',{x:110,y:420})
    await touch('touchMove',{x:223,y:408})
    await touch('touchEnd')
    await cdp.detach()
    await checkState(false,false)
    await tapButton('follow')
    await checkState(true,false)

    // In landscape, the 9:16 recording frame has non-interactive side bars.
    await p.setViewportSize({width:844,height:390})
    await p.waitForFunction(()=>document.querySelector('#view canvas').clientWidth===innerWidth)
    await tapButton('portrait')
    const frame=await canvas.boundingBox()
    assert.ok(frame.x>0 && frame.width<frame.height)
    await p.touchscreen.tap(Math.round(frame.x/2),195)
    await checkState(true,false)
    await p.touchscreen.tap(Math.round(frame.x+frame.width*.55),165)
    await checkState(false,true)
    await tapButton('follow')
    await checkState(true,false)
    assert.deepEqual(errors,[])
    console.log('Mobile validé · nage au toucher, profondeur, glissement, suivi et cadrage 9:16 en paysage.')
  }finally{await browser.close()}
}
test().catch(error=>{console.error(error);process.exitCode=1})
