const {chromium}=require('playwright'),fs=require('fs')
;(async()=>{
let b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
for(let v=0;v<=1;v++){
const p=await b.newPage({viewport:v?{width:432,height:768}:{width:1536,height:864},deviceScaleFactor:v?2.5:1.25})
const shoot=async(n)=>p.screenshot({path:'/tmp/reel'+v+n+'.png',omitBackground:true})
await p.goto('http://127.0.0.1:3000/')
await p.waitForTimeout(1000)
await shoot('home')
await p.locator('[data-a=gear]').click()
await p.locator('[data-a=camera1]').click()
await p.waitForTimeout(350)
await shoot('gear')
await p.locator('.close').click()
await p.waitForTimeout(250)
const logo=await p.locator('.logo').innerHTML()
const pin=await p.locator('.country svg').evaluate(e=>e.outerHTML)
const pics=[1059,1161,1248].map(n=>'data:image/jpeg;base64,'+fs.readFileSync('/tmp/frames/f'+n+'.jpg').toString('base64'))
const arr=[['Raja Ampat','Indonésie','Tortue imbriquée'],['Baa Atoll','Maldives','Raie manta'],['Exuma','Bahamas','Requin de récif']]
await p.addStyleTag({content:`
  html,body,main{background:transparent!important}
  .tag{position:absolute;inset:0;background:linear-gradient(180deg,#00162a59,transparent 23%,transparent 50%,#00101ac9)}
  .tag .country{font-size:${v?12:19}px}
  .tag h2{color:#fff;font-size:${v?40:76}px;font-weight:650;letter-spacing:-.05em}
  .loc{position:absolute;bottom:${v?19:10}%;left:7%;text-shadow:0 2px 6px #0004}
  .tag .logo{display:flex;align-items:center;font-size:${v?14:20}px;position:absolute;top:10%;left:7%}
  .tag .logo svg{width:${v?35:48}px}
  .post{position:absolute;inset:0;background:radial-gradient(ellipse at 70% 0%,#095165,#031526 70%);display:flex;flex-direction:column;justify-content:center;align-items:center;padding-bottom:${v?6:1}vh}
  .post .country{font-size:${v?11:18}px}
  .post h2{font-size:${v?33:70}px;margin:1vh 0 4vh}
  .album{display:flex;flex-direction:${v?'column':'row'};width:${v?82:83}%;gap:${v?1.8:3}vh}
  .plate{border-radius:1.5vh;border:1px solid #beeefc38;overflow:hidden;position:relative;flex:1;background:#000}
  .plate img{width:100%;height:${v?18:43}vh;object-fit:cover;display:block}
  .plate div{position:absolute;inset:0;background:linear-gradient(transparent 46%,#001020eb);display:flex;flex-direction:column;justify-content:end;align-items:start;padding:${v?1.3:3}vh ${v?1.8:3}vh;font:650 ${v?16:26}px Manrope}
  .plate small{font-size:${v?10:17}px;color:var(--accent);line-height:1.2}
  .out{position:absolute;inset:0;background:${v?'linear-gradient(#00152a33,#00152a00 30%,#00152aee 77%)':'linear-gradient(90deg,#00152afa,#00152ab9 36%,transparent 83%)'};display:flex;align-items:center;justify-content:${v?'center':'start'}}
  .out section{margin:${v?'50vh 0 0':'0 0 0 9vw'};text-align:center}
  .out .logo{display:flex;justify-content:center;align-items:center;flex-direction:column;font-size:${v?40:72}px;gap:0;line-height:1.1}
  .out .logo svg{width:${v?84:168}px}
  .out p{font-size:${v?18:32}px;color:var(--accent);margin:2.4vh 0 0;letter-spacing:-.035em;font-weight:550}
  .out img{width:100%;height:100%;object-fit:cover}
`})
for(let i=0;i<3;i++){
await p.locator('main').evaluate((e,s)=>e.innerHTML=s,`<div class="tag"><div class="logo">${logo}</div><div class="loc"><div class="country">${pin}${arr[i][1]}</div><h2>${arr[i][0]}</h2></div></div>`)
await shoot('tag'+i)
}
for(let i=0;i<3;i++){
await p.locator('main').evaluate((e,s)=>e.innerHTML=s,`<div class="post"><div class="country">3 sites &nbsp; / &nbsp; 3 rencontres</div><h2>Carnet de plongée</h2><div class="album">${arr.map(([spot,country,animal],idx)=>`<section class="plate" style="visibility:${idx<=i?'visible':'hidden'}"><img src="${pics[idx]}"><div>${animal}<small>${spot}</small></div></section>`).join('')}</div></div>`)
await p.waitForTimeout(140);await shoot('album'+i)
}
let src='data:image/jpeg;base64,'+fs.readFileSync('assets/0.jpg').toString('base64')
await p.locator('main').evaluate((e,s)=>e.innerHTML=s,`<img style="height:${v?78:100}%;width:100%;object-fit:cover;object-position:72% 45%" src="${src}"><div class="out"><section><div class="logo">${logo}</div></section></div>`)
await p.waitForTimeout(140);await shoot('end')
await p.close()
}
await b.close()
})().catch(err=>{console.error(err);process.exit(1)})
