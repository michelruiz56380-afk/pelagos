import {ico,logo} from './icons'
import {globe} from './atlas'
import {createCatalogue,favoritesLink,atlasSize} from './catalogue'
import {makeOcean} from './ocean'
import {bindView} from './gestures'
import {loadWater} from './water'
import {WebGLRenderer} from 'three'
import bg0 from './assets/0.jpg'
import bg1 from './assets/1.jpg'
import bg2 from './assets/2.jpg'
import p0 from './assets/place0.jpg'
import p1 from './assets/place1.jpg'
import p2 from './assets/place2.jpg'
import k0 from './assets/kit0.jpg'
import k1 from './assets/kit1.jpg'
import k2 from './assets/kit2.jpg'
import k3 from './assets/kit3.jpg'
import clickSound from './assets/click.mp3'
import song from './assets/song.mp3'
import {destinations} from './destinations'
import view3 from './assets/dives/3.jpg'
import view4 from './assets/dives/4.jpg'
import view5 from './assets/dives/5.jpg'
import view6 from './assets/dives/6.jpg'
import view7 from './assets/dives/7.jpg'
import view8 from './assets/dives/8.jpg'
import view9 from './assets/dives/9.jpg'
import view10 from './assets/dives/10.jpg'
import view11 from './assets/dives/11.jpg'
const views=[bg0,bg1,bg2,view3,view4,view5,view6,view7,view8,view9,view10,view11]
const spots=destinations.map((d,i)=>({...d,img:views[i],thumb:[p0,p1,p2][i]||views[i]}))
const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)],main=$('main'),dialog=$('dialog')
const get=(k,fallback)=>{try{return JSON.parse(localStorage.getItem('pelagos1.'+k))??fallback}catch{return fallback}}
const put=(k,v)=>{try{localStorage.setItem('pelagos1.'+k,JSON.stringify(v))}catch{}}
let site=get('site',3),kit=get('kit',{camera:0,fins:0}),logs=get('logs',[]),media=[],sound=false,screen='home',toastTimer,loadId=0
let leaving=false,lite=false,ocean,renderer,started,session,run=0,zoom=1,video,portrait=false,elapsed=0,videoStart,prev,paused=false
const db=new Promise(resolve=>{
  try{const req=indexedDB.open('pelagos',1)
  req.onupgradeneeded=()=>req.result.createObjectStore('captures',{keyPath:'id'})
  req.onsuccess=()=>resolve(req.result)
  req.onerror=()=>resolve(null)}catch{resolve(null)}
})
async function store(method,arg){
  try{const d=await db;if(!d)return null
  return await new Promise(resolve=>{let tx=d.transaction('captures',method==='getAll'?'readonly':'readwrite'),req=tx.objectStore('captures')[method](arg)
    tx.oncomplete=()=>resolve(req.result??true);tx.onabort=tx.onerror=()=>resolve(null)
  })}catch{return null}
}
const ready=store('getAll').then(a=>{if(a)media=a.reverse().map(x=>({...x,url:URL.createObjectURL(x.blob)}))})
const shutterSound=new Audio(clickSound);shutterSound.volume=.6;const tune=new Audio(song);tune.volume=.48;tune.loop=true
const time=s=>[Math.floor(s/60),Math.floor(s%60)].map(n=>String(n).padStart(2,'0')).join(':')
function toast(s){clearTimeout(toastTimer);$('#toast').textContent=s;$('#toast').className='show';toastTimer=setTimeout(()=>$('#toast').className='',3100)}
const btn=(id,icon,label,cls='round',size=21)=>`<button data-a="${id}" class="${cls}" title="${label}" aria-label="${label}">${ico(icon,size)}</button>`
const close=()=>btn('close','X','Fermer','round close')
const audio=()=>btn('audio',sound?'Volume2':'VolumeX',sound?'Couper le son':'Activer le son','round sound')
let disposeMap
function modal(html,cls=''){
  disposeMap?.();disposeMap=null
  dialog.className=cls;dialog.innerHTML=html;if(!dialog.open)dialog.showModal()
  if(ocean&&!video)paused=true
}
dialog.onclose=()=>{if(dialog.open)return;disposeMap?.();disposeMap=null;paused=false;dialog.innerHTML=''}
dialog.onclick=e=>{if(e.target===dialog&&(!e.target.matches(':hover')||e.offsetX<0||e.offsetX>dialog.clientWidth||e.offsetY<0||e.offsetY>dialog.clientHeight))dialog.close()}
function home(){
  screen='home'
  main.innerHTML=`
    <div class="back">${spots.map((s,i)=>`<img alt="" class="sea sea${i}" src="${s.img}">`).join('')}</div>
    <div id="haze"></div>
    <header><button class="logo" data-a="explore" aria-label="Pelagos · accueil">${logo}</button>
    <nav><button data-a="explore" class="selected">${ico('Compass',20)}Explorer</button><button data-a="gear">${ico('Backpack',20)}Équipement</button><button data-a="book">${ico('BookOpen',20)}Carnet</button></nav>
    <div class="tools">${audio()}${btn('full',document.fullscreenElement?'Minimize':'Maximize','Plein écran','round fullscreen',19)}</div></header>
    <article></article>
    <footer><section class="chooser"><div class="eyebrow">Destinations <span></span><b id="idx"></b><button data-a="dives">Tout voir ${ico('ArrowUpRight',15)}</button></div>
    <div class="cards"><div class="strip" role="group" aria-label="Choisir une plongée">${spots.map((s,i)=>`<button class="card" data-a="go${i}"><img src="${s.thumb}" alt=""><strong>${s.place}</strong></button>`).join('')}
    </div><div class="arrows">${btn('prev','ChevronLeft','Destination précédente')}${btn('next','ChevronRight','Destination suivante')}</div>
    </div></section>
    <button class="globe" data-a="map" aria-label="Ouvrir la carte du monde"><canvas></canvas><span></span></button></footer>`
  select(site)
}
function exposeSelection(){
  const strip=$('.strip')
  if(!strip)return
  const card=strip.children[site],left=card.offsetLeft
  if(left<strip.scrollLeft+5||left+card.offsetWidth>strip.scrollLeft+strip.clientWidth-5){
    const step=strip.children[1].offsetLeft-strip.children[0].offsetLeft
    // Select a whole card boundary, including after a phone rotates.
    strip.scrollLeft=Math.max(0,(site-1)*step)
  }
}
function select(i){
  site=Number.isInteger(i)?(i+spots.length)%spots.length:3;put('site',site)
  const s=spots[site]
  all('.sea').forEach((el,j)=>el.classList.toggle('on',j===site))
  all('.card').forEach((el,j)=>el.setAttribute('aria-pressed',j===site))
  exposeSelection()
  $('#idx').innerHTML=String(site+1).padStart(2,'0')+' <i>/</i> <em>'+spots.length+'</em>'
  $('article').innerHTML=`<div class="hero"><div class="country">${ico('MapPin',20)}${s.country}</div>
   <h1 style="--chars:${s.place.length}">${s.place}</h1>
   <div class="objective">${ico('Scan',19)}${s.subject}</div>
   <div class="stats"><span title="Profondeur du site">${ico('WavesArrowDown',23)}${s.depth} m</span><span title="Température de l’eau">${ico('Thermometer')}${s.temp} °C</span><span title="Visibilité">${ico('Eye')}${s.eye} m</span></div>
   <div class="actions"><button class="primary" data-a="dive">${ico('Mask',26)}Plonger</button><button class="glass" data-a="map">${ico('Globe2',21)}Carte du monde <b class="at-count">${atlasSize}</b></button></div></div>`
  globe($('.globe canvas'),s);$('.globe span').textContent=s.coord
}
function map(favoritesOnly=false,initialId,showDemos=false){
  modal('', 'catalogue')
  disposeMap=createCatalogue(dialog, spots, favoritesOnly, initialId, showDemos)
  if(dialog.querySelector('.at-details').hidden) dialog.querySelector('.at-tabs [aria-pressed=true]').focus({preventScroll:true})
}
function gear(){
  modal(`${close()}<div class="eyebrow">Préparer la plongée</div><h2>Équipement</h2><div class="gear">
  ${[['fins','Palmes','Lagoon','Nage tranquille','Carbone','Nage rapide · +57 %'],['camera','Appareil photo','Compact','Grand-angle · zoom 1,5×','Dôme Pro','Cadrage serré · zoom 3×']].map(([key,title,a,b,c,d],j)=>`<section><h3>${title}</h3>${[0,1].map(n=>`<button data-a="${key+n}" aria-pressed="${kit[key]===n}"><img src="${[k0,k1,k2,k3][j*2+n]}" alt=""><div>${n?c:a}<small>${n?d:b}</small></div><i>${ico('Check',14)}</i></button>`).join('')}</section>`).join('')}</div>
  <div class="bar"><small>Les choix sont enregistrés automatiquement.</small><button class="primary" data-a="close">${ico('Check',18)}Terminé</button></div>`,'wide')
}
const stamp=id=>new Date(id).toLocaleDateString('fr-FR',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})
async function book(){
  await ready
  const count=logs.length
  modal(`${close()}<div class="eyebrow">Mes explorations</div><h2>Carnet de plongée</h2>
  <div class="data"><span>${count} plongée${count===1?'':'s'}</span><span>${new Set(logs.map(x=>x.site)).size} / ${spots.length} sites</span><span>${new Set(media.filter(x=>x.subject).map(x=>x.site)).size} / ${spots.length} sujets cadrés</span></div>
  ${favoritesLink()}
  ${count?logs.map(l=>{
    const captures=media.filter(x=>x.session===l.id),s=spots[l.site]
    return `<div class="entry"><h3>${s.place} <small>${stamp(l.id)}</small></h3><div class="meta">${ico('Clock',15)} ${time(l.length)} &nbsp; ${ico('WavesArrowDown',16)} ${l.depth.toFixed(1)} m &nbsp; ${ico('Thermometer',15)} ${s.temp} °C</div>
    ${captures.length?`<div class="gallery">${captures.map(x=>`<button data-a="open${x.id}"><img src="${x.cover||x.url}" alt="${x.subject?s.subject:'Paysage'}">${ico(x.movie?'Play':'Camera',18)}</button>`).join('')}</div>`:'<small>Aucune prise de vue</small>'}</div>`
  }).join(''):`<div class="empty">${ico('BookOpen',46)}<h3>Ta première immersion</h3><p>Photographie la faune ou filme le paysage. Chaque plongée et ses images seront conservées sur cet appareil.</p><button class="primary" data-a="dive">${ico('Mask')}Plonger à ${spots[site].place}</button></div>`}`,'wide')
}
function showCapture(id){
  const m=media.find(x=>x.id===id),s=spots[m.site]
  modal(`<div class="bar top">${btn(ocean?'close':'book','ArrowLeft',ocean?'Reprendre':'Carnet')}<div><b>${m.subject?s.subject:s.place}</b><small>${s.place} · ${stamp(m.id)}</small></div>${btn('delete'+id,'Trash2','Supprimer')}</div>
  <div class="preview">${m.movie?`<video controls playsinline src="${m.url}"></video>`:`<img src="${m.url}" alt="${s.place}">`}</div>
  <div class="bar">${navigator.share?btn('share'+id,'Share2','Partager'):''}<button data-a="save${id}" class="primary">${ico('Download',18)}Télécharger</button></div>`,'wide viewer')
}
function download(id,share){
  const m=media.find(x=>x.id===id),name='Pelagos-'+spots[m.site].place.replace(' ','-')+'-'+id+(m.movie?(m.blob.type.includes('mp4')?'.mp4':'.webm'):'.jpg')
  const files=[new File([m.blob],name,{type:m.blob.type.split(';')[0]})]
  if(share&&navigator.canShare?.({files})){navigator.share({files}).catch(()=>{});return}
  let a=document.createElement('a');a.href=m.url;a.download=name;a.click()
}
home()
function hud(){
  const s=spots[site]
  main.innerHTML=`<div class="dive"><div id="view"><div id="frame"><i id="swim-target" hidden aria-hidden="true"></i></div></div><div class="shade"></div>
  <div class="hudtop"><button data-a="end" class="glass">${ico('ArrowLeft',18)}<span>Remonter</span></button>
  <div class="place"><strong>${s.place}</strong><small id="meter">Immersion</small></div>
  <div class="tools">${audio()}${btn('cinema','Eye','Masquer les commandes · C')}${btn('help','HelpCircle','Commandes')}</div></div>
  <div id="reticle"><i></i><i></i><i></i><i></i></div>
  <div id="record" hidden></div>
  <div class="hudbottom"><div class="movement"><div class="stick" aria-label="Joystick"><i></i></div><div class="depth">${btn('up','ChevronUp','Monter · Espace')}${btn('down','ChevronDown','Descendre · Maj')}</div></div>
  <div class="camera"><div class="tools">${btn('follow','Focus','Visite guidée · F','round active')}<button class="round zoom" data-a="zoom" title="Zoom">1×</button>${btn('portrait','Smartphone','Cadre vertical 9:16')}</div>
  <div class="shoot">${btn('movie','Video','Filmer · V','round movie',24)}${btn('photo','Camera','Prendre une photo · P','shutter',30)}<button data-a="last" class="round last" aria-label="Dernière prise" disabled>${ico('Image',23)}</button></div></div>
  <div class="subject">${ico('Scan',19)}<div><small>Sujet</small>${s.subject}</div></div></div>
  <div class="flash"></div></div>`
  $('#frame').prepend(renderer.domElement)
  renderer.domElement.style.touchAction='none'
}
// Reduce only live resolution when a device misses its frame budget.
// Captures use the full resolution of the chosen graphics profile.
let liveScale=1,frames=0,seconds=0
function resize(still=false){
  if(!ocean||video)return
  let w=innerWidth,h=innerHeight
  if(portrait){w=Math.min(w,h*9/16);h=w*16/9}
  const el=renderer.domElement
  el.style.width=w+'px';el.style.height=h+'px'
  const maxSide=lite?720:matchMedia('(pointer: coarse)').matches?1440:1920
  const scale=maxSide*(still===true?1:liveScale)/Math.max(w,h)
  ocean.resize(Math.round(w*scale/2)*2,Math.round(h*scale/2)*2,zoom)
}
// A DOM overlay keeps the destination out of exported photos and videos.
function showDestination(){
  const target=$('#swim-target'),point=ocean.marker
  if(!point){if(!target.hidden)target.hidden=true;return}
  if(target.hidden)target.hidden=false
  target.style.left=(1+point.x)*50+'%'
  target.style.top=(1-point.y)*50+'%'
}
function tick(now){
  if(!ocean)return
  const delta=Math.max(0,(now-prev)/1000),dt=Math.min(.25,delta)
  prev=now
  if(!paused){
    if(!video && delta>0 && !document.hidden) {
      seconds+=delta
      frames++
      if(frames>=(lite?5:42)){
        const frameTime=seconds/frames
        const next=frameTime>.043?Math.max(.60,liveScale-.14):frameTime<.022?Math.min(1,liveScale+.08):liveScale
        if(next!==liveScale){liveScale=next;resize()}
        frames=seconds=0
      }
    }
    elapsed+=delta;ocean.update(dt)
    showDestination()
    session.length=elapsed;session.depth=Math.max(session.depth,ocean.depth)
    $('#meter').textContent=ocean.depth.toFixed(1)+' m  ·  '+time(elapsed)
    $('[data-a=follow]').classList.toggle('active',ocean.follow)
    $('.subject').classList.toggle('found',ocean.subject())
    if(video){$('#record').textContent='●  '+time((now-videoStart)/1000)+' / 00:15';if(now-videoStart>=15000)stop()}
  }
  run=requestAnimationFrame(tick)
}
async function dive(){
  dialog.close();screen='loading';const id=++loadId
  main.insertAdjacentHTML('beforeend',`<div id="loading"><div class="logo">${logo}</div><span>Immersion à ${spots[site].place}…</span></div>`)
  await new Promise(r=>setTimeout(r,120))
  if(id!==loadId)return
  try{
    await loadWater()
    if(id!==loadId)return
    if(!renderer){
      const ctx=document.createElement('canvas').getContext('webgl2')
      if(!ctx)throw Error('WebGL 2')
      const ext=ctx.getExtension('WEBGL_debug_renderer_info')
      lite=/swiftshader|llvmpipe|software/i.test(ext?ctx.getParameter(ext.UNMASKED_RENDERER_WEBGL):'')
      ctx.getExtension('WEBGL_lose_context')?.loseContext()
      renderer=new WebGLRenderer({antialias:false,preserveDrawingBuffer:true,powerPreference:'high-performance'})
    }
    ocean=makeOcean(renderer,site,kit,lite)
    zoom=1;elapsed=0;portrait=false;paused=false
    liveScale=lite?.86:1;frames=seconds=0
    hud();resize();ocean.update(0)
    started=Date.now();session={id:started,site,depth:ocean.depth,length:0}
    logs.unshift(session);put('logs',logs)
    screen='dive';controls()
    prev=performance.now();run=requestAnimationFrame(tick)
    toast('Touche un point pour nager · Glisse pour regarder')
  }catch(e){console.error(e);ocean?.dispose();ocean=null;home();modal(`${close()}<h2>Plongée indisponible</h2><p>Le moteur 3D nécessite WebGL 2. Essaie Chrome ou Safari à jour avec l’accélération graphique activée.</p>`)}
}
function end(){
  if(screen==='loading'){++loadId;home();return}
  if(!ocean)return
  if(video){leaving=true;stop();return}
  put('logs',logs)
  dialog.close();cancelAnimationFrame(run)
  ocean.dispose();ocean=null;home()
  $('#toast').className=''
  const c=media.filter(x=>x.session===session.id)
  modal(`${close()}<div class="eyebrow">Retour en surface</div><h2>${spots[site].place}</h2><div class="data"><span>${time(session.length)}</span><span>${session.depth.toFixed(1)} m max.</span><span>${c.length} capture${c.length>1?'s':''}</span></div>
  ${c.length?`<div class="gallery">${c.map(x=>`<button data-a="open${x.id}"><img src="${x.cover||x.url}" alt="Voir la capture">${ico(x.movie?'Play':'Camera',18)}</button>`).join('')}</div>`:'<p>Plongée ajoutée au carnet.</p>'}
  <div class="bar"><button class="glass" data-a="close">Explorer</button><button class="primary" data-a="book">${ico('BookOpen',18)}Carnet</button></div>`)
}
function help(){
  modal(`${close()}<div class="eyebrow">Immersion</div><h2>Commandes</h2><p>Touche un point pour nager vers lui. Touche ailleurs pour changer de cap. En pleine eau, tu avances de quelques mètres. Glisse pour t’arrêter et regarder autour de toi.</p>
  <dl>${[['Nager vers un point','Toucher ou cliquer'],['Nage manuelle','Joystick · ZQSD / WASD'],['Monter / descendre','Chevrons · Espace / Maj'],['Visite guidée','Viseur · F'],['Masquer les commandes','Œil · C'],['Photographier','Déclencheur · P'],['Filmer 15 s max.','Caméra · V'],['Format vertical','Icône téléphone'],['Remonter','Échap']].map(([a,b])=>`<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl><small>Ce jeu d’exploration ne simule pas les procédures de plongée réelles.</small>`)
}
function clear(){
  if(!ocean)return
  for(const key in ocean.keys)ocean.keys[key]=false
  ocean.height=0;ocean.axis.fill(0);$('.stick i').style.transform=''
}
function controls(){
  function drag(el,move,release){
    el.onpointerdown=e=>{
      ocean.stopSwim()
      el.setPointerCapture(e.pointerId)
      let x=e.clientX,y=e.clientY
      el.onpointermove=a=>{move(a,a.clientX-x,a.clientY-y);x=a.clientX;y=a.clientY}
      el.onlostpointercapture=()=>{el.onpointermove=null;release?.()}
      move(e,0,0)
    }
  }
  bindView($('#view'),renderer.domElement,ocean,()=>{
    showDestination()
    const target=$('#swim-target')
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
      target.animate([{scale:1.75,opacity:.65},{scale:1,opacity:1}],{duration:420,easing:'ease-out'})
  })
  drag($('.stick'),e=>{
    let box=$('.stick').getBoundingClientRect(),x=e.clientX-box.x-box.width/2,y=e.clientY-box.y-box.height/2
    const l=Math.max(26,Math.hypot(x,y))
    ocean.axis[0]=x/l;ocean.axis[1]=-y/l
    $('.stick i').style.transform='translate('+x/l*27+'px,'+y/l*27+'px)'
  },clear)
  for(const a of ['up','down'])drag($('[data-a='+a+']'),()=>ocean.height=a==='up'?1:-1,()=>{if(ocean)ocean.height=0})
}
function snapshot(movie=false){
  return {id:Date.now(),session:session.id,site,subject:ocean.subject(),movie}
}
async function save(m,blob){
  if(!blob?.size){toast('Capture indisponible');return}
  await ready
  m.blob=blob
  const success=await store('put',m)
  m.url=URL.createObjectURL(blob);media.unshift(m)
  put('logs',logs)
  if(ocean&&session.id===m.session){
    const l=$('.last');l.disabled=false;l.dataset.a='open'+m.id;l.innerHTML='<img alt="Prise de vue" src="'+(m.cover||m.url)+'">'
  }
  toast(success?(m.movie?'Vidéo':'Photo')+' ajoutée au carnet':'Mémoire indisponible · Télécharge ta capture maintenant')
}
function photo(){
  if(!ocean||paused||video)return
  const m=snapshot()
  if(sound){shutterSound.currentTime=0;shutterSound.play().catch(()=>{})}
  if(liveScale<1){resize(true);ocean.update(0)}
  renderer.domElement.toBlob(blob=>save(m,blob),'image/jpeg',.965)
  if(liveScale<1)resize()
  $('.flash').animate([{opacity:.74},{opacity:0}],{duration:270})
}
function stop(){if(video?.state==='recording')video.stop()}
function movie(){
  if(paused)return
  if(video){stop();return}
  try{
    if(liveScale<1){resize(true);ocean.update(0)}
    const c=renderer.domElement,m=snapshot(true),data=[]
    const type=['video/mp4;codecs=avc1.42E01E','video/mp4','video/webm;codecs=vp9','video/webm'].find(t=>MediaRecorder.isTypeSupported(t))
    let stream=c.captureStream(30)
    const rec=new MediaRecorder(stream,{...(type&&{mimeType:type}),videoBitsPerSecond:9000000})
    m.cover=c.toDataURL('image/jpeg',.67)
    rec.ondataavailable=e=>{if(e.data.size)data.push(e.data)}
    rec.onstop=async()=>{
      stream.getTracks().forEach(x=>x.stop());video=null
      await save(m,new Blob(data,{type:rec.mimeType||type}))
      $('.movie').innerHTML=ico('Video',24);$('.movie').classList.remove('red');$('#record').hidden=true
      all('[data-a=zoom],[data-a=portrait],.last,[data-a=help],.shutter').forEach(x=>x.disabled=x.dataset.a==='last')
      resize()
      if(leaving){leaving=false;end()}
    }
    rec.start();video=rec;videoStart=performance.now()
    $('.movie').innerHTML=ico('Square',21);$('.movie').classList.add('red');$('#record').hidden=false
    all('[data-a=zoom],[data-a=portrait],.last,[data-a=help],.shutter').forEach(x=>x.disabled=true)
    setTimeout(()=>{if(rec.state==='recording')rec.stop()},15000)
  }catch{video=null;resize();toast('Vidéo indisponible dans ce navigateur · Essaie Chrome ou Safari')}
}
function action(a){
  if(a==='close')return dialog.close()
  if(a==='audio'){
    sound=!sound
    if(sound)tune.play().catch(()=>{sound=false;$('.sound').outerHTML=audio();toast('Lecture audio indisponible')})
    else tune.pause()
    $('.sound').outerHTML=audio();return
  }
  if(a==='full'){
    if(document.fullscreenElement)document.exitFullscreen()
    else if(document.fullscreenEnabled)document.documentElement.requestFullscreen().catch(()=>toast('Plein écran indisponible'))
    else toast('Plein écran indisponible')
  }
  if(a==='next'||a==='prev')select(site+(a==='next'?1:-1))
  if(a==='explore')dialog.close()
  if(a.startsWith('go')){dialog.close();select(Number(a.slice(2)))}
  if(a==='map')map()
  if(a==='dives')map(false,undefined,true)
  if(a.startsWith('visit')){dialog.close();select(Number(a.slice(5)));dive()}
  if(a==='favorites')map(true)
  if(a==='gear')gear()
  if(a==='book')book()
  if(a==='dive')dive()
  if(a==='photo')photo()
  if(a==='movie')movie()
  if(a==='help'){clear();ocean.stopSwim();showDestination();help()}
  if(a==='cinema'&&ocean){
    const hidden=$('.dive').classList.toggle('cinema')
    const eye=$('[data-a=cinema]')
    eye.setAttribute('aria-pressed',hidden)
    eye.title=hidden?'Afficher les commandes · C':'Masquer les commandes · C'
    eye.setAttribute('aria-label',eye.title)
    if(hidden){clear();$('#toast').className=''}
  }
  if(a==='follow')ocean.follow=!ocean.follow
  if(a==='end')end()
  if(a==='portrait'){portrait=!portrait;$('[data-a=portrait]').classList.toggle('active',portrait);resize();toast(portrait?'Cadre vertical · 9:16':'Cadre plein écran')}
  if(a==='zoom'){zoom=zoom>=(kit.camera?3:1.5)?1:zoom+.5;$('.zoom').textContent=String(zoom).replace('.',',')+'×';resize()}
  if(/^(fins|camera)\d/.test(a)){kit[a.slice(0,-1)]=Number(a.at(-1));put('kit',kit);gear()}
  if(a.startsWith('open'))showCapture(+a.slice(4))
  if(a.startsWith('save')||a.startsWith('share'))download(+a.match(/\d+/)[0],a.startsWith('share'))
  if(a.startsWith('delete')){
    const id=+a.slice(6)
    modal(`<h3>Supprimer cette capture ?</h3><div class="bar"><button data-a="open${id}" class="glass">Annuler</button><button data-a="erase${id}" class="primary">Supprimer</button></div>`)
  }
  if(a.startsWith('erase')){
    const id=+a.slice(5);store('delete',id);URL.revokeObjectURL(media.find(m=>m.id===id).url)
    media=media.filter(m=>m.id!==id)
    if(ocean){$('.last').disabled=true;$('.last').innerHTML=ico('Image');$('.last').dataset.a='last';dialog.close()}else book()
  }
}
document.addEventListener('click',e=>{const b=e.target.closest('button[data-a]');if(b&&!b.disabled&&screen!=='loading')action(b.dataset.a)})
document.onfullscreenchange=()=>{if($('.fullscreen'))$('.fullscreen').innerHTML=ico(document.fullscreenElement?'Minimize':'Maximize',19)}
window.onresize=()=>{resize();exposeSelection()}
window.onblur=()=>{clear();ocean?.stopSwim()}
window.onpagehide=()=>{put('logs',logs);stop()}
document.onkeydown=e=>{
  if(dialog.open||e.altKey||e.ctrlKey||e.metaKey)return
  if(e.code==='Escape'&&screen!=='home'){
    // Keep this same keystroke from dismissing the freshly opened summary.
    e.preventDefault()
    return end()
  }
  if(screen==='home'&&['ArrowLeft','ArrowRight'].includes(e.code))return select(site+(e.code==='ArrowRight'?1:-1))
  if(!ocean||e.repeat)return
  if(e.code==='Space')e.preventDefault()
  ocean.keys[e.code]=true
  if(e.code==='KeyP')photo()
  if(e.code==='KeyV')movie()
  if(e.code==='KeyF')action('follow')
  if(e.code==='KeyC')action('cinema')
}
document.onkeyup=e=>{if(ocean)ocean.keys[e.code]=false}

function openAtlasLink(){
  const spot=location.hash.match(/^#spot\/(\d{1,2})$/)
  if(spot&&screen==='home'){
    const index=spots.findIndex(d=>d.id===Number(spot[1]))
    if(index>=0){dialog.close();select(index)}
    history.replaceState(null,'',location.pathname+location.search)
    return
  }
  const route=location.hash.match(/^#atlas(?:\/(\d{1,2}))?$/)
  if(route && screen==='home')map(false, Number(route[1]))
}
window.addEventListener('hashchange',openAtlasLink)
openAtlasLink()
