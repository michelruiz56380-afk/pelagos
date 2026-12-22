import { ico } from './icons'
import { createWorldMap } from './world-map'
import guide from './data/sites.json'
import reef from './assets/biomes/0.jpg'
import wall from './assets/biomes/1.jpg'
import wreck from './assets/biomes/2.jpg'
import cave from './assets/biomes/3.jpg'
import kelp from './assets/biomes/4.jpg'
import ocean from './assets/biomes/5.jpg'
import volcanic from './assets/biomes/6.jpg'
import night from './assets/biomes/7.jpg'
import cold from './assets/biomes/8.jpg'
import heritage from './assets/biomes/9.jpg'
import barracuda from './assets/biomes/barracuda.jpg'
import hammerheads from './assets/biomes/hammerheads.jpg'
import sardines from './assets/biomes/sardines.jpg'
import dolphins from './assets/biomes/dolphins.jpg'
import sinkhole from './assets/biomes/sinkhole.jpg'
import steps from './assets/biomes/steps.jpg'
import shark from './assets/2.jpg'

const art = [reef, wall, wreck, cave, kelp, ocean, volcanic, night, cold, heritage]
const illustrations = {
  2:barracuda, 7:wall, 13:sinkhole, 14:wall, 15:hammerheads, 20:wall,
  21:sardines, 23:wall, 28:wall, 29:dolphins, 32:steps, 33:sinkhole,
  37:shark, 41:hammerheads, 42:hammerheads, 49:barracuda
}
const picture = s => illustrations[s.id] ?? art[s.family]
const { sites, regions, families } = guide
export const atlasSize = sites.length
const modes = { dive: 'Plongée', event: 'Événement saisonnier', snorkel: 'Snorkeling uniquement' }
const num = n => String(n).padStart(2,'0')
const normalize = str => str.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim()
const index = new Map(sites.map(s => [s.id, normalize([
  num(s.id), s.name, s.country, s.feature, s.fauna, s.flora, s.topography, s.seabed,
  modes[s.mode], families[s.family].name, regions[s.region], s.history, s.note
].join(' '))]))
const key = 'pelagos1.atlas.favorites'
let saved = new Set()
try {
  const values = JSON.parse(localStorage.getItem(key))
  if (Array.isArray(values)) saved = new Set(values.filter(id => index.has(id)))
} catch { /* The atlas also works without storage. */ }

function mark(s) {
  const on = saved.has(s.id)
  const label = on ? 'Retirer des favoris' : 'Ajouter aux favoris'
  return `<button class="at-heart" data-at="mark" data-id="${s.id}" aria-pressed="${on}" aria-label="${label} · ${s.name}" title="${label}">${ico('Bookmark',18)}</button>`
}
export function favoritesLink() {
  if (!saved.size) return ''
  return `<button class="at-book" data-a="favorites">${ico('Bookmark',19)}<span>Mes favoris dans l’atlas</span><strong>${saved.size}</strong>${ico('ChevronRight',18)}</button>`
}
function dropdown(id,title,options) {
  return `<label class="at-select"><select id="${id}" aria-label="${title}">
    <option value="">${title}</option>
    ${options.map((t,i)=>`<option value="${i}">${t}</option>`).join('')}
  </select>${ico('ChevronDown',15)}</label>`
}
function details(s,dive) {
  const family = families[s.family]
  const attributes=[
    ['Relief',s.topography],['Fonds',s.seabed],['Faune citée',s.fauna?.join(', ')],
    ['Végétation et coraux',s.flora?.join(', ')],['Rencontres',s.encounters],
    ['Saison',s.seasonality],['Courants',s.currents],['Lumière',s.light],
    ['Histoire',s.history],['Protection',s.protection],['Difficulté',s.difficulty]
  ].filter(([,v])=>v && v!==s.feature)
  return `<div class="at-detail-hero" style="background-image:linear-gradient(180deg,#001c3021 15%,#001427ed 95%),url('${picture(s)}')">
    <div><small>Illustration du milieu · IA</small><h3>${family.name}</h3></div>
  </div>
  <div class="at-detail-copy">
    <div class="at-line"><span class="at-kicker">N° ${num(s.id)} &nbsp; / &nbsp; ${s.country}</span>${mark(s)}</div>
    <h2 tabindex="-1">${s.name}</h2>
    <small class="at-geo">${ico('MapPin',15)}${regions[s.region]}</small>
    <div class="at-tags"><span>${modes[s.mode]}</span>${dive?`<span>${ico('Mask',15)}Jouable en 3D</span>`:''}</div>
    <p class="at-feature">${s.feature}</p>
    ${dive?`<div class="at-launch">
      <button data-a="visit${dive.i}" class="primary">${ico('Mask',20)}Plonger en 3D</button>
      <span><small>${s.id===1?'Raja Ampat · Décor inspiré de Cape Kri':'À photographier'}</small>${dive.subject}</span>
    </div>`:''}
    ${s.note?`<p class="at-note">${s.note}</p>`:''}
    <section class="at-photo"><h3>${ico('Camera',18)}Idée de photo</h3><p>${s.photoIdea}</p></section>
    ${s.pitch?`<h3>Concept de jeu</h3><p>${s.pitch}</p>`:''}
    ${attributes.length?`<dl>${attributes.map(([k,v])=>`<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`:''}
    <details class="at-meta"><summary>Repères et sources</summary>
      <p>Les positions sont approximatives et ne permettent pas de naviguer. Coordonnées GPS, bathymétrie, profondeur, température et visibilité restent à vérifier pour ce site.</p>
      <p>Ces références générales ont inspiré la sélection. Elles ne valident pas chaque fiche individuellement.</p>
      <ul>${guide.references.map(r=>`<li>${r}</li>`).join('')}</ul>
    </details>
  </div>`
}
function demosTab(demos) {
  return `<div class="at-demos" hidden>
    <h3>Choisis ta prochaine immersion</h3>
    <p>Les paysages s’inspirent de sites réels. Les profondeurs indiquées sont celles du jeu.</p>
    <div class="at-demo-list">${demos.map((d,i)=>`
      <button data-a="go${i}">
        <img src="${d.thumb || d.img}" alt="" loading="lazy">
        <span class="at-depth">${ico('WavesArrowDown',15)}${d.depth} m</span>
        <span class="at-kicker">${d.country}</span><b>${d.place}</b>
        <span class="at-subject">${d.subject}${ico('ArrowRight',17)}</span>
      </button>`).join('')}</div>
  </div>`
}
export function createCatalogue(root, demos, favoritesOnly=false, initialId, showDemos=false) {
  const find = sel => root.querySelector(sel)
  const findAll = sel => [...root.querySelectorAll(sel)]
  // Some dives are regional experiences with no corresponding atlas entry.
  const playable = new Map()
  demos.forEach((d,i)=>{
    if(index.has(d.id))playable.set(d.id,{i,subject:d.subject})
  })
  let filter = favoritesOnly ? 'saved' : 'all'
  let selected = 1, results = [], previousFocus, beforeReading
  root.innerHTML=`
    <div class="at-head">
      <h2>${ico('Globe2',29)}Carte du monde</h2>
      <div class="at-tabs">
        <button data-at="atlas" aria-pressed="true">Atlas <b>${sites.length}</b></button>
        <button data-at="demos" aria-pressed="false">${ico('Mask',19)}Plongées 3D <b>${demos.length}</b></button>
      </div>
      <button class="round" data-a="close" aria-label="Fermer">${ico('X',19)}</button>
    </div>
    <div class="at-page">
      <div class="at-left">
        <div class="at-frame"><div class="at-map"></div><small>Repères approximatifs</small></div>
        <div class="at-preview"></div>
      </div>
      <div class="at-side">
        <div class="at-controls">
          <label class="at-search">${ico('Search',19)}<input type="search" aria-label="Rechercher un site, un pays ou une espèce" placeholder="Site, pays, espèce…" autocomplete="off"></label>
          <div class="at-filters">${dropdown('at-region','Toutes les régions',regions)}
          ${dropdown('at-family','Tous les milieux',families.map(f=>f.name))}</div>
          <div class="at-subtabs">
            <button data-at="all">Tous</button>
            <button data-at="priority" title="Sites de l’atlas disponibles en 3D">${ico('Mask',16)}Jouables</button>
            <button data-at="saved">${ico('Bookmark',15)}Favoris</button>
          </div>
        </div>
        <div class="at-total"><span aria-live="polite"></span><button data-at="reset">Réinitialiser</button></div>
        <div class="at-list"></div>
      </div>
    </div>
    ${demosTab(demos)}
    <div class="at-details" hidden>
      <div class="at-detail-nav">
        <button data-at="back">${ico('ArrowLeft',18)}Retour à la carte</button>
        <div><button data-at="copy" class="round" aria-label="Copier le lien de la fiche" title="Copier le lien de la fiche">${ico('Share2',17)}</button>
        <button data-at="prev" class="round" aria-label="Fiche précédente">${ico('ChevronLeft',17)}</button>
        <button data-at="next" class="round" aria-label="Fiche suivante">${ico('ChevronRight',17)}</button></div>
      </div>
      <div class="at-detail"></div>
    </div>
    <div class="at-warn" role="status"></div>`
  const input = find('input'), region = find('#at-region'), family = find('#at-family')
  const rows = find('.at-list'), sheet = find('.at-details'), page = find('.at-page')
  // A full world-map draw is expensive on software graphics. Defer it when
  // a direct link opens a sheet or the player only needs the dive gallery.
  let map
  function displayMap(focus=false){
    if(page.hidden||!sheet.hidden)return
    map??=createWorldMap(find('.at-map'), id => select(id, false))
    map.update(results,selected,focus)
  }
  function showTab(demosOpen){
    page.hidden=demosOpen
    find('.at-demos').hidden=!demosOpen
    for(const b of findAll('.at-tabs button')) b.setAttribute('aria-pressed',(b.dataset.at==='demos')===demosOpen)
  }
  const linked=location.hash.startsWith('#atlas') && location.protocol!=='file:'
  function setLink(hash){
    if(linked && location.hash!==hash) history.replaceState(null,'',location.pathname+location.search+hash)
  }
  const notice = find('.at-warn')
  let noticeTimer
  function notify(message) {
    clearTimeout(noticeTimer)
    notice.textContent=message
    noticeTimer=setTimeout(()=>{notice.textContent=''},3000)
  }
  async function copyLink(){
    const siteUrl=location.protocol==='file:'?'https://pelago-diving.netlify.app/':location.origin+location.pathname
    const link=siteUrl+'#atlas/'+selected
    try {
      await navigator.clipboard.writeText(link)
      notify('Lien de la fiche copié')
    } catch { window.prompt('Copie le lien de la fiche',link) }
  }
  function updateSelection(focus=false, scroll=false) {
    const s = results.find(x => x.id===selected)
    const preview = find('.at-preview')
    if(s){
      const dive=playable.get(s.id)
      preview.innerHTML=`<div class="at-picture" style="background-image:url('${picture(s)}')"></div>
        <div class="at-blurb">
          <div class="at-kicker">${s.country} &nbsp;·&nbsp; ${s.mode==='dive'?families[s.family].name:modes[s.mode]}</div>
          <h3>${s.name}</h3><p>${s.feature}</p>
          <div class="at-quick">
            <button data-at="read">Voir la fiche ${ico('ArrowRight',16)}</button>
            ${dive?`<button data-a="visit${dive.i}">${ico('Mask',16)}Plonger en 3D</button>`:''}
          </div>
        </div>${mark(s)}`
    } else preview.innerHTML='<div class="at-blurb"><h3>Aucun site sélectionné</h3><button data-at="reset">Voir les 50 sites '+ico('ArrowRight',15)+'</button></div>'
    for(const b of findAll('[data-at=pick]')) b.setAttribute('aria-pressed', Number(b.dataset.id)===selected)
    if(scroll) find('[data-at=pick][aria-pressed=true]')?.scrollIntoView({block:'nearest'})
    displayMap(focus)
  }
  function select(id,focus) {
    selected=id
    updateSelection(focus,!focus)
    if(focus && page.scrollTop>0) page.scrollTop=0
  }
  function refresh(keepSelection=false) {
    const words=normalize(input.value).split(' ')
    results=sites.filter(s=>
      (region.value===''||s.region===Number(region.value)) &&
      (family.value===''||s.family===Number(family.value)) &&
      (filter!=='saved'||saved.has(s.id)) &&
      (filter!=='priority'||playable.has(s.id)) &&
      words.every(word=>index.get(s.id).includes(word)))
    if(filter==='priority') results.sort((a,b)=>(a.priority??Infinity)-(b.priority??Infinity))
    if(!keepSelection || !results.some(s=>s.id===selected)) selected=results[0]?.id
    for(const t of findAll('.at-subtabs button')) t.setAttribute('aria-pressed', t.dataset.at===filter)
    find('.at-total span').textContent=results.length+' site'+(results.length===1?'':'s')+(filter==='priority'?' en 3D':'')
    find('.at-total [data-at=reset]').hidden=filter==='all'&&!region.value&&!family.value&&!input.value
    const before=rows.scrollTop
    rows.innerHTML=results.map(s=>{
      const [name,area] = s.name.split(' – ')
      return `<div class="at-result">
        <button data-at="pick" data-id="${s.id}" title="Localiser ${s.name}">
          <span class="at-index">${num(s.id)}</span>
          <span class="at-name"><b>${name}</b><small>${s.country}${area?' · '+area:''}</small></span>
          ${playable.has(s.id)?'<span class="at-3d">3D</span>':''}
          ${saved.has(s.id)?ico('Bookmark',15):''}
        </button>
        <button data-at="read" data-id="${s.id}" aria-label="Fiche de ${s.name}">${ico('ChevronRight',17)}</button>
      </div>`
    }).join('') || `<p>${filter==='saved' && !saved.size?'Utilise le marque-page d’une fiche pour la retrouver ici et dans ton carnet.':'Aucun site ne correspond à ces filtres.'}</p>`
    rows.scrollTop=keepSelection?before:0
    updateSelection(false,keepSelection)
  }
  function openSheet(id) {
    if(sheet.hidden) {previousFocus = document.activeElement;beforeReading=selected}
    selected=id
    const s=results.find(x=>x.id===id)
    const detail=find('.at-detail')
    detail.innerHTML=details(s,playable.get(id))
    setLink('#atlas/'+id)
    sheet.hidden=false
    page.inert=true
    find('.at-head').inert=true
    for(const btn of findAll('[data-at=prev],[data-at=next]')) btn.disabled=results.length<2
    find('.at-detail-copy h2').focus({preventScroll:true})
    detail.scrollTop=0
  }
  function back(){
    setLink('#atlas')
    sheet.hidden=true
    page.inert=false
    find('.at-head').inert=false
    if(filter==='saved') refresh(true)
    else updateSelection(beforeReading!==selected,true)
    if(previousFocus?.isConnected && beforeReading===selected) previousFocus.focus({preventScroll:true})
    else (find('[data-at=pick][aria-pressed=true]')||input).focus({preventScroll:true})
  }
  function toggle() {
    const id=selected
    saved.has(id)?saved.delete(id):saved.add(id)
    try { localStorage.setItem(key,JSON.stringify([...saved])) }
    catch {notify('Stockage indisponible. Favoris temporaires.')}
    if(sheet.hidden) {
      refresh(true)
      find('[data-at=mark]')?.focus({preventScroll:true})
    } else {
      find('.at-detail [data-at=mark]').outerHTML=mark(results.find(s=>s.id===id))
      find('.at-detail [data-at=mark]').focus({preventScroll:true})
      if(filter!=='saved') refresh(true)
    }
  }
  function click(e){
    const button=e.target.closest('button[data-at]')
    if(!button)return
    const cmd=button.dataset.at, id=Number(button.dataset.id)
    if(cmd==='demos'||cmd==='atlas'){
      showTab(cmd==='demos')
      if(cmd==='atlas'&&!map) refresh()
    }
    if(['all','priority','saved','reset'].includes(cmd)){
      if(cmd==='reset') input.value=region.value=family.value=''
      filter=cmd==='reset'?'all':cmd
      refresh()
    }
    if(cmd==='pick') select(id,true)
    if(cmd==='read') openSheet(id||selected)
    if(cmd==='mark') toggle()
    if(cmd==='copy') copyLink()
    if(cmd==='back') back()
    if(cmd==='prev'||cmd==='next'){
      const i=results.findIndex(s=>s.id===selected)
      openSheet(results[(i+(cmd==='prev'?-1:1)+results.length)%results.length].id)
    }
  }
  const cancel=e=>{ if(!sheet.hidden){e.preventDefault();back()} }
  root.addEventListener('cancel',cancel)
  root.addEventListener('click',click)
  input.oninput=region.onchange=family.onchange=()=>refresh()
  input.onkeydown=e=>{if(e.key==='Enter'&&selected)openSheet(selected)}
  if(showDemos)showTab(true)
  else if(index.has(initialId)){
    results=sites
    openSheet(initialId)
    refresh(true)
  }else refresh()
  return ()=>{
    if(!root.open) setLink('')
    clearTimeout(noticeTimer)
    map?.destroy()
    root.removeEventListener('cancel',cancel)
    root.removeEventListener('click',click)
  }
}
