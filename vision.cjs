const fs=require('fs'),{chromium}=require('playwright')
const areas=[
['Asie du Sud-Est','Raja Ampat • Indonésie*|Komodo • Indonésie|Lembeh • Indonésie|Bunaken • Indonésie|Tulamben • Bali|Sipadan • Malaisie|Tubbataha • Philippines|Malapascua • Philippines|Coron • Philippines|Richelieu Rock • Thaïlande'],
['Océan Indien et mer Rouge','Atoll de Baa • Maldives*|Atoll d’Ari • Maldives|Aldabra • Seychelles|Île Plate • Maurice|Nosy Be • Madagascar|Tofo • Mozambique|Aliwal Shoal • Afrique du Sud|Mnemba • Tanzanie|Ras Mohammed • Égypte|Détroit de Tiran • mer Rouge'],
['Pacifique et Océanie','Ribbon Reefs • Australie|Ningaloo • Australie|Poor Knights • Nouvelle-Zélande|Passe de Boulari • Nouvelle-Calédonie|Beqa • Fidji|Blue Corner • Palaos|Lagon de Chuuk • Micronésie|Tiputa • Rangiroa|Passe sud • Fakarava|Moorea • Polynésie française'],
['Caraïbes et Atlantique','Exuma • Bahamas*|Cozumel • Mexique|Great Blue Hole • Belize|Roatán • Honduras|Little Cayman • îles Caïmans|Bonaire • Pays-Bas caribéens|Jardines de la Reina • Cuba|Statia • Pays-Bas caribéens|Fernando de Noronha • Brésil|Banc Princess Alice • Açores'],
['Europe et Méditerranée','La Gabinière • Port-Cros|Le Donator • Hyères|Réserve de Cerbère-Banyuls • France|Îles Medes • Espagne|Îles Columbretes • Espagne|Blue Hole • Gozo|Zenobia • Chypre|Vis • Croatie|Silfra • Islande|Orcades • Écosse'],
['Amériques, du nord au sud','Browning Pass • Canada|Baie de Monterey • Californie|Île Catalina • Californie|Kona • Hawaï|Cabo Pulmo • Mexique|Socorro • Mexique|Dos Ojos • Mexique|Île Cocos • Costa Rica|Malpelo • Colombie|Île Darwin • Galápagos']
]
const data=(path,ext='image/jpeg')=>'data:'+ext+';base64,'+fs.readFileSync(path).toString('base64')
const header=(s,i)=>`<header>PELAGOS <span>${s} &nbsp; / &nbsp; 0${i}</span></header>`
const pages=[`
<section class="cover" style="background-image:linear-gradient(90deg,#00162bed,transparent 85%),url(${data('assets/0.jpg')})">
${header('VISION',1)}
<div class="block"><em>Jeu d’exploration sous-marine</em><h1>Le monde<br>dans ton carnet.</h1>
<p>Choisis un récif, prépare ton matériel et nage à ton rythme. Quand une tortue traverse un rayon de lumière, trouver le bon angle devient toute l’aventure.</p></div>
<footer>3 destinations jouables &nbsp; · &nbsp; 60 envisagées &nbsp; · &nbsp; Prototype pour navigateur</footer></section>`,
`<section>${header('ESSAI DU PROTOTYPE',2)}<h2>Ta première plongée en trois minutes</h2>
<div class="grid">${[
['Choisis ton angle','À Raja Ampat, laisse la tortue s’approcher. Glisse sur l’écran pour changer de regard. Nage avec ZQSD, WASD ou le joystick.'],
['Suis la manta','Aux Maldives, essaie les palmes Carbone. Monte avec Espace et descends avec Maj. Sur mobile, utilise les chevrons. Appuie sur F pour retrouver la raie.'],
['Rapporte un souvenir','À Exuma, passe au format vertical. Appuie sur P pour la photo ou V pour filmer jusqu’à 15 secondes. Remonte et télécharge ta meilleure prise dans le carnet.']
].map(([a,b],i)=>`<article><img src="${data('/tmp/frames/f'+[1046,1140,1244][i]+'.jpg')}"><h3>${a}</h3><p>${b}</p></article>`).join('')}</div>
<footer>Les captures restent dans le navigateur utilisé. Ce jeu ne reproduit pas les règles de sécurité d’une vraie plongée.</footer></section>`,
`<section>${header('PLAN DE PRODUCTION',3)}<h2>Passer de trois sites à soixante</h2>
<div class="grid route">${[
['01','Tester le plaisir de nager','Fais jouer cinq plongeurs et cinq personnes qui ne plongent pas. Donne un seul objectif, rapporter une image dont ils sont fiers. Observe sans intervenir.','Premier seuil proposé','Au moins 7 sur 10 retrouvent leur photo en moins de trois minutes et 5 repartent spontanément plonger.'],
['02','Construire un site de référence','Choisis un seul site avec un club local. Documente la lumière, les reliefs et les espèces. Ajoute trois itinéraires et une rencontre qui récompense la patience.','Équipe de départ','Un développeur 3D, un artiste environnement, un spécialiste de l’animation animale et un plongeur référent.'],
['03','Ouvrir de nouvelles régions','Crée six sites très différents, du récif à l’épave. Mesure le coût réel de chacun avant de programmer les suivants. Réutilise les outils de terrain et de courant.','Cap sur le monde ouvert','Relie les régions par un bateau, des ports et des missions photo. Les publications financent les voyages et les améliorations du matériel dans le jeu.']
].map(([i,a,b,c,d])=>`<article><em>${i}</em><h3>${a}</h3><p>${b}</p><h4>${c}</h4><p>${d}</p></article>`).join('')}</div>
<footer>Avant une diffusion commerciale, vérifie la disponibilité du nom, les autorisations et les droits des visuels et des marques.</footer></section>`,
...[0,1].map(n=>`<section>${header('ATLAS PROPOSÉ',n+4)}<h2>${n?'Des Caraïbes aux Galápagos':'Des récifs d’Asie au Pacifique'}</h2><div class="grid">${areas.slice(3*n,3*n+3).map(([zone,places],j)=>`<article><h3>${zone}</h3>${places.split('|').map((site,i)=>`<div class="spot ${site.includes('*')?'done':''}"><b>${('0'+(n*30+j*10+i+1)).slice(-2)}</b>${site.replace(' • ',' · ')}</div>`).join('')}</article>`).join('')}</div><footer>* Ces trois destinations inspirent les décors jouables. Les 57 autres sont des pistes à valider avec les communautés locales.</footer></section>`)
]
const css=`
@page{size:1360px 810px;margin:0}*{box-sizing:border-box}
@font-face{font-family:Manrope;src:url(${data('assets/manrope.woff2','font/woff2')})}
@font-face{font-family:Inter;src:url(${data('assets/inter.woff2','font/woff2')})}
body{margin:0;color:#f7fdff;font:19px Inter}
section{background:radial-gradient(ellipse at 91% -38%,#0a5262,#041c2e 59%,#031524);height:810px;padding:52px 72px;position:relative;break-inside:avoid}
.cover{background-size:cover;background-position:center}
header{display:flex;align-items:center;justify-content:space-between;font:800 21px Manrope;letter-spacing:.18em}
header span,em{font:650 15px Inter;color:#5df2d4;letter-spacing:.15em;text-transform:uppercase}
footer{position:absolute;bottom:40px;left:72px;color:#bdd1de;font-size:17px}
.block{margin-top:130px}h1{font:720 86px/1.04 Manrope;letter-spacing:-.05em;margin:19px 0 32px}.cover p{max-width:570px;font-size:24px;color:#fff}
h2{font:680 52px Manrope;letter-spacing:-.045em;margin:39px 0 34px}
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:38px}
p{font:430 20px/1.5 Inter;color:#dae8f0;margin:13px 0}
img{width:100%;height:222px;object-fit:cover;border-radius:20px;display:block;margin:0 0 20px}
h3{font:680 26px/1.25 Manrope;letter-spacing:-.032em;margin:0 0 19px}
h4{color:#5bf4d3;font-weight:600;margin:27px 0 0}
.spot{border-top:1px solid #abe3f533;padding:10px 0;font-size:18px;white-space:nowrap}b{color:#86b1c9;font:500 15px Inter;display:inline-block;width:38px}.done{color:#5bf4d3}
.route em{font-size:38px;font-weight:500;letter-spacing:-.04em}.route h3{margin:18px 0}.route p{font-size:19px}
`
;(async()=>{const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
const page=await browser.newPage({viewport:{width:1360,height:810}})
await page.setContent('<!doctype html><meta charset="utf-8"><title>Pelagos · Vision et atlas</title><style>'+css+'</style>'+pages.join(''))
await page.evaluate(()=>document.fonts.ready)
await page.pdf({path:'Pelagos-vision.pdf',preferCSSPageSize:true,printBackground:true})
await browser.close()})()
