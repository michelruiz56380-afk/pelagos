import land from 'world-atlas/land-50m.json'
import { feature } from 'topojson-client'

const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
const wrap = x => x - Math.floor((x + 180) / 360) * 360
const maxZoom = 64
const labels = [
  [-140, -23, 'PACIFIQUE'], [-17, -25, 'ATLANTIQUE'], [81, -26, 'OCÉAN INDIEN'],
  [161, 31, 'PACIFIQUE'], [-37, 31, 'ATLANTIQUE']
]

// Lazily precompute the coastline once, in degrees. Coarser outlines speed up overview panning.
let coastlines
function coast(detail) {
  if (!coastlines) {
    const polys = feature(land, land.objects.land.geometries[0]).geometry.coordinates
    coastlines = [.23, 0].map(tolerance => {
      const path = new Path2D()
      for (const poly of polys) for (const ring of poly) {
        // The dataset joins Siberia and several islands across ±180°.
        // Unwrap each coastline before repeating the map across the seam.
        let [start,b] = ring[0]
        if (start===-180 && b>-60) start=180
        let a=start
        path.moveTo(a,-b)
        for (const [lon,y] of ring) {
          const x=a+wrap(lon-a)
          if (Math.abs(x-a)+Math.abs(y-b)<tolerance) continue
          path.lineTo(x,-y)
          a=x; b=y
        }
        if(Math.abs(a-start)>180) { // Antarctic coastline closes at the pole.
          path.lineTo(a,90)
          path.lineTo(start,90)
        }
        path.closePath()
      }
      return path
    })
  }
  return coastlines[detail ? 1 : 0]
}

// Decorative marine texture only, not bathymetry.
function grain(ctx) {
  const tile = document.createElement('canvas')
  tile.width=tile.height=160
  const p=tile.getContext('2d')
  const pixels=p.createImageData(160,160)
  let seed=73
  for (let i=0;i<pixels.data.length;i+=4) {
    seed=Math.imul(seed,48271)>>>0
    pixels.data[i]=117; pixels.data[i+1]=226; pixels.data[i+2]=240
    pixels.data[i+3]=seed>>>28
  }
  p.putImageData(pixels,0,0)
  return ctx.createPattern(tile,'repeat')
}

// Merge the closest screen neighbours first. This avoids grouping a whole
// coastline into one large cluster by chaining together near neighbours.
function groups(points) {
  const list=points.map(({x,y,site})=>({x,y,sites:[site]}))
  for (;;) {
    let a,b,d=31*31
    for (let i=0;i<list.length;i++) for(let j=i+1;j<list.length;j++) {
      const r=(list[i].x-list[j].x)**2+(list[i].y-list[j].y)**2
      if (r<d) { d=r; a=list[i]; b=list[j] }
    }
    if (!a) return list
    const weight=b.sites.length/(a.sites.length+b.sites.length)
    a.x+=(b.x-a.x)*weight
    a.y+=(b.y-a.y)*weight
    a.sites.push(...b.sites)
    list.splice(list.indexOf(b),1)
  }
}

export function createWorldMap(container,onSelect) {
  const view=document.createElement('div')
  view.className='wm-world'
  view.tabIndex=0
  view.setAttribute('role','group')
  view.setAttribute('aria-label','Carte des sites. Déplacement avec les flèches, zoom avec + et −.')
  const controls=[
    ['in','Zoom avant','M3 9h12 M9 3v12'],
    ['out','Zoom arrière','M3 9h12'],
    ['home','Recentrer le monde','M2 7V2h5 M11 2h5v5 M16 11v5h-5 M7 16H2v-5']
  ]
  view.innerHTML=`
    <canvas class="wm-base" aria-hidden="true"></canvas>
    <div class="wm-tools">${controls.map(([action,label,path])=>`
      <button type="button" data-zoom="${action}" title="${label}" aria-label="${label}">
        <svg width="16" height="16" viewBox="0 0 18 18" fill="none" stroke="currentColor"
          stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>
      </button>`).join('')}
    </div>
    <div class="wm-markers"></div>
    <div class="wm-tip" hidden></div>
    <div class="wm-list" hidden></div>`
  container.append(view)
  // Prefer CPU rasterization for the thousands of short coastline segments.
  const canvas=view.querySelector('canvas'), ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true})
  const texture=grain(ctx)
  const markers=view.querySelector('.wm-markers'), tip=view.querySelector('.wm-tip')
  const menu=view.querySelector('.wm-list')
  const inc=view.querySelector('[data-zoom=in]'), dec=view.querySelector('[data-zoom=out]')
  let w=0,h=0,zoom=1,lon=11,lat=7,sites=[],current=null,frame=0
  const sx=()=>w*zoom/360, sy=()=>h*zoom/158
  const px=x=>w/2+wrap(x-lon)*sx(), py=y=>h/2-(y-lat)*sy()

  function background(pins) {
    const water=ctx.createRadialGradient(w*.52,h*.45,0,w*.5,h*.48,w*.6)
    water.addColorStop(0,'#0b4657'); water.addColorStop(.58,'#063247');water.addColorStop(1,'#021c32')
    ctx.fillStyle=water
    ctx.fillRect(0,0,w,h)
    const earth=coast(zoom>3)
    const landColor=ctx.createLinearGradient(0,0,0,h)
    landColor.addColorStop(0,'#245467');landColor.addColorStop(.46,'#237781');landColor.addColorStop(1,'#164355')
    // Repeat across the antimeridian so islands on either side stay close.
    const continent=new Path2D()
    for(const delta of [-360,0,360]){
      const x=w/2+(delta-lon)*sx()
      if (x+195*sx()<0 || x-180*sx()>w) continue
      continent.addPath(earth,new DOMMatrix([sx(),0,0,sy(),x,h/2+lat*sy()]))
    }
    ctx.lineJoin='round'
    for(const [color,width] of [['#34b6c015',13],['#45c8ca24',6],['#66f3e52e',3]]){
      ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke(continent)
    }
    ctx.fillStyle=landColor
    ctx.fill(continent,'evenodd')
    ctx.lineWidth=.85;ctx.strokeStyle='#7ed9cf9e';ctx.stroke(continent)
    ctx.fillStyle=texture;ctx.fillRect(0,0,w,h)
    const step=zoom<1.6?30:zoom<4?15:zoom<9?5:zoom<24?2:1
    ctx.lineWidth=.6;ctx.strokeStyle='#8cdde42c';ctx.beginPath()
    for (let x=-180;x<180;x+=step) {ctx.moveTo(px(x),0);ctx.lineTo(px(x),h)}
    for (let y=-90;y<90;y+=step) {ctx.moveTo(0,py(y));ctx.lineTo(w,py(y))}
    ctx.stroke()
    ctx.textAlign='center';ctx.textBaseline='middle'
    ctx.font='550 '+clamp(w/78,8,11)+'px Inter, sans-serif'
    ctx.fillStyle='#badfe19e'
    if (w*zoom<455 || zoom>5) return
    for (const [lon,lat,label] of labels) {
      const x=px(lon),y=py(lat),text=label.split('').join(' ')
      const half=ctx.measureText(text).width/2
      if (x-half<7||x+half>w-7||y<8||y>h-8||(x-half<116&&y>h-52)) continue
      if (pins.some(p=>Math.abs(p.x-x)<half+18 && Math.abs(p.y-y)<21)) continue
      ctx.fillText(text,x,y)
    }
  }

  function showTip(label,x,y) {
    tip.hidden=false;tip.textContent=label
    tip.style.left=clamp(x-tip.offsetWidth/2,4,w-tip.offsetWidth-4)+'px'
    tip.style.top=(y-tip.offsetHeight>21?y-tip.offsetHeight-18:y+18)+'px'
  }

  function choose({sites:members,x,y}) {
    tip.hidden=true
    if (members.length===1) { onSelect(members[0].id);return }
    if (zoom<maxZoom) {
      lon=wrap(lon+(x-w/2)/sx()); lat-=(y-h/2)/sy()
      zoom=Math.min(zoom*3,maxZoom)
      draw()
      view.focus({preventScroll:true})
      return
    }
    // Sites may have the same approximate location; every one remains selectable.
    menu.replaceChildren()
    for (const site of members) {
      const b=document.createElement('button')
      b.type='button'; b.textContent=site.name
      b.onclick=()=>{menu.hidden=true;onSelect(site.id)}
      menu.append(b)
    }
    menu.hidden=false
    menu.firstChild.focus({preventScroll:true})
  }

  function draw() {
    cancelAnimationFrame(frame);frame=0
    if (!w || !h) return
    const edge=90-h/2/sy()
    lat=clamp(lat,-edge,edge)
    lon=wrap(lon)
    tip.hidden=menu.hidden=true
    inc.disabled=zoom>=maxZoom;dec.disabled=zoom<=1
    const points=sites.map(site=>({site,x:px(site.map.lon),y:py(site.map.lat)}))
      .filter(({x,y})=>x>=0&&x<w&&y>=0&&y<h)
    const pins=groups(points)
    background(pins)
    const focused=markers.contains(document.activeElement)?document.activeElement.dataset.pin:null
    markers.replaceChildren()
    for (const pin of pins) {
      const {x,y,sites:members}=pin
      const many=members.length>1,chosen=members.some(s=>s.id===current)
      const title=many?members.length+' sites · '+(zoom<maxZoom?'Agrandir':'Choisir'):members[0].name
      const label=many&&chosen?members.find(s=>s.id===current).name+' · '+title:title
      const button=document.createElement('button')
      button.type='button';button.className='wm-dot'+(many?' wm-bunch':'')+(chosen?' wm-chosen':'')
      button.setAttribute('aria-label',label)
      if(!many)button.setAttribute('aria-pressed',String(chosen))
      button.dataset.pin=members.map(s=>s.id).join('-')
      button.style.left=x+'px';button.style.top=y+'px'
      const dot=document.createElement('span')
      if (many)dot.textContent=members.length
      button.append(dot)
      button.onclick=()=>choose(pin)
      button.onmouseenter=()=>showTip(label,x,y)
      button.onfocus=()=>{if(button.matches(':focus-visible'))showTip(label,x,y)}
      button.onblur=button.onmouseleave=()=>{tip.hidden=true}
      markers.append(button)
      if (focused===button.dataset.pin) button.focus({preventScroll:true})
    }
  }

  function resize() {
    w=view.clientWidth;h=view.clientHeight
    const dpr=clamp(devicePixelRatio,1.5,2.5)
    canvas.width=w*dpr;canvas.height=h*dpr
    ctx.setTransform(dpr,0,0,dpr,0,0)
    draw()
  }
  function changeZoom(next,x=w/2,y=h/2) {
    const factor=1-zoom/clamp(next,1,maxZoom)
    lon+=(x-w/2)*factor/sx();lat-=(y-h/2)*factor/sy()
    zoom=clamp(next,1,maxZoom)
    draw()
  }
  function reset() {lon=11;lat=7;zoom=1;draw()}
  inc.onclick=()=>changeZoom(zoom*2)
  dec.onclick=()=>changeZoom(zoom/2)
  view.querySelector('[data-zoom=home]').onclick=reset
  view.onwheel=e=>{
    if (e.target.closest('.wm-list')) return
    e.preventDefault()
    const box=view.getBoundingClientRect()
    changeZoom(zoom*Math.exp(-clamp(e.deltaY,-95,95)*.005),e.clientX-box.left,e.clientY-box.top)
  }
  view.onkeydown=e=>{
    if(e.key==='Escape'&&!menu.hidden) { e.preventDefault();menu.hidden=true;view.focus();return }
    const moves={ArrowLeft:-1,ArrowRight:1,ArrowUp:1,ArrowDown:-1}
    if(e.key==='+'||e.key==='=') changeZoom(zoom*2)
    else if(e.key==='-') changeZoom(zoom/2)
    else if(e.key==='Home') reset()
    else if(e.key in moves) {
      if(e.key==='ArrowLeft'||e.key==='ArrowRight') lon+=moves[e.key]*w*.15/sx()
      else lat+=moves[e.key]*h*.15/sy()
      draw()
    } else return
    e.preventDefault()
  }

  const fingers=new Map()
  function gesture() {
    const [a,b=a]=fingers.values()
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))}
  }
  view.onpointerdown=e=>{
    if(e.button!==0||e.target.closest('button,.wm-list'))return
    menu.hidden=true
    view.setPointerCapture(e.pointerId)
    fingers.set(e.pointerId,e)
  }
  view.onpointermove=e=>{
    if(!fingers.has(e.pointerId))return
    const before=gesture()
    fingers.set(e.pointerId,e)
    const after=gesture(),box=view.getBoundingClientRect()
    const z=clamp(zoom*after.d/before.d,1,maxZoom)
    lon+=(before.x-box.left-w/2-(after.x-box.left-w/2)*zoom/z)/sx()
    lat-=(before.y-box.top-h/2-(after.y-box.top-h/2)*zoom/z)/sy()
    zoom=z
    if(!frame)frame=requestAnimationFrame(draw)
  }
  view.onlostpointercapture=e=>fingers.delete(e.pointerId)

  const observer=new ResizeObserver(resize)
  observer.observe(view)
  resize()
  return {
    update(list,id,focus=false) {
      const changed=list.length!==sites.length||list.some((p,i)=>p.id!==sites[i].id)
      sites=list;current=id
      const s=sites.find(p=>p.id===id)
      if (focus&&s&&w&&h) {
        lon=s.map.lon;lat=s.map.lat
        // Frame the selected pin with regional context and resolve nearby sites.
        const nearest=Math.min(...sites.filter(p=>p.id!==id).map(p=>Math.hypot(
          wrap(p.map.lon-lon)*w/360, (p.map.lat-lat)*h/158
        )))
        zoom=clamp(38/nearest,2.4,maxZoom)
      } else if (changed) return reset()
      draw()
    },
    destroy() {
      observer.disconnect()
      cancelAnimationFrame(frame)
      view.remove()
    }
  }
}
