const fs=require('fs'),{chromium}=require('playwright')
;(async()=>{
let b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader']})
let p=await b.newPage()
p.on('pageerror',m=>console.log(m))
p.on('console',m=>{if(m.type()=='error')console.log(m.text())})
await p.setContent('<body style="margin:0"></body>')
await p.addScriptTag({path:'/tmp/render.js'})
let full=process.argv.includes('full')
for(let i=0;i<3;i++){
let init=full?[i,1280,1280,[.66,.86,.75][i]]:[i,504,504,.7]
await p.evaluate(a=>window.start(...a),init)
let times=full?Array.from({length:78},(_,k)=>[.25,1.42,1.95][i]+k/24):[0,2,4,6]
for(let j=0;j<times.length;j++){
const data=await p.evaluate(t=>render(t),times[j])
fs.writeFileSync('/tmp/'+(full?'frames/f'+(1000+i*96+j):'sample'+i+'_'+j)+'.jpg',Buffer.from(data,'base64'))
if(j%12===0)console.log(Date.now(),i,j)
}
}
await b.close()
})().catch(err=>{console.error(err);process.exit(1)})
