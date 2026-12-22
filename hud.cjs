const {chromium}=require('playwright')
;(async()=>{
let b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
let p=await b.newPage({viewport:{width:640,height:360}})
await p.goto('http://127.0.0.1:3000/#spot/1')
await p.locator('main [data-a=dive]').click()
await p.waitForSelector('.shutter')
const content=await p.evaluate(()=>'<style>'+document.querySelector('style').textContent+'</style><main>'+document.querySelector('main').innerHTML+'</main>')
await p.close()
for(let v=0;v<=1;v++){
const p=await b.newPage({viewport:v?{width:432,height:768}:{width:1536,height:864},deviceScaleFactor:v?2.5:1.25})
await p.setContent(content)
await p.addStyleTag({content:'html, body, main, .dive {background:transparent!important}#view{display:none}.hudbottom{bottom:'+(v?14:7)+'vh}.hudtop{top:'+(v?10:6)+'vh}#reticle{opacity:.7}.dive.focus #reticle{width:48px;height:40px;color:var(--accent)}.dive.focus #reticle i{border-color:var(--accent)}.dive.focus .shutter{background:var(--accent);border-color:var(--accent);outline-color:var(--accent);box-shadow:0 0 0 19px #55f4d045;scale:.86}.dive.focus .zoom{color:var(--accent)}'})
await p.evaluate(()=>document.fonts.ready)
for(let i=0;i<4;i++){
 await p.evaluate(i=>{document.querySelector('#meter').textContent=['8.2 m  ·  00:00','8.1 m  ·  00:01','8.0 m  ·  00:02','8.0 m  ·  00:02'][i];document.querySelector('.dive').classList.toggle('focus',i===3)},i)
 if(i===3)await p.waitForTimeout(300)
 await p.screenshot({path:'/tmp/reel'+v+'hud'+i+'.png',omitBackground:true})
}
await p.close()
}
await b.close()
})().catch(err=>{console.error(err);process.exit(1)})
