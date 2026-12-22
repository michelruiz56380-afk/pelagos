import guide from './data/sites.json'

// Append new destinations at the end. The local logbook stores the index.
const original=[
  {place:'Raja Ampat',id:1,country:'Indonésie',subject:'Tortue imbriquée',depth:18,temp:28,eye:30,lat:-.23,lon:130.52,coord:'00°14′ S  ·  130°31′ E',tint:[.67,1.085,1.04],extinction:1.07,lamp:4.9},
  {place:'Baa Atoll',country:'Maldives',subject:'Raie manta',depth:15,temp:29,eye:25,lat:5.15,lon:73.13,coord:'05°09′ N  ·  73°08′ E',tint:[.74,1.165,1.04],extinction:1,lamp:17},
  {place:'Exuma',country:'Bahamas',subject:'Requin de récif',depth:22,temp:26,eye:35,lat:23.53,lon:-75.8,coord:'23°32′ N  ·  75°48′ O',tint:[.79,1.01,1.08],extinction:.87,lamp:15}
]
// All depths and water conditions here are game settings. Verified physical
// data, if available, belongs in the atlas, never inherited from this table.
const additions=[
  {id:2,place:'Barracuda Point',subject:'Banc de barracudas',depth:24,temp:28,eye:30,level:12,tint:[.8,1.15,1.1],extinction:.76,lamp:14},
  {id:11,place:'SS Thistlegorm',subject:'Épave du Thistlegorm',depth:30,temp:25,eye:28,level:22,tint:[.75,1.08,1.05],extinction:.78,lamp:18,surface:.75},
  {id:28,place:'Fakarava',subject:'Mur de requins',depth:27,temp:27,eye:35,level:14,tint:[.68,.96,1.16],extinction:.64,lamp:11},
  {id:34,place:'Cenote Angelita',subject:'Rivière de brume',depth:32,temp:25,eye:16,level:26,tint:[.57,1.20,.83],extinction:1.07,lamp:10,surface:.5,sun:.45,ambient:.34},
  {id:45,place:'Silfra',subject:'Faille de basalte',depth:17,temp:3,eye:60,level:8,tint:[.53,1.30,1.29],extinction:.41,lamp:8,sun:1.3,ambient:1.3},
  {id:30,place:'Kona',subject:'Manta de nuit',depth:19,temp:25,eye:15,level:11,tint:[.65,.78,1.37],extinction:.84,lamp:4,surface:.057,sun:.021,ambient:.065},
  {id:44,place:'Point Lobos',subject:'Garibaldi',depth:21,temp:13,eye:18,level:11,tint:[.86,1.37,.78],extinction:1.16,lamp:7,surface:.89,sun:.86,ambient:.86},
  {id:32,place:'Yonaguni',subject:'Terrasses de pierre',depth:25,temp:24,eye:32,level:14,tint:[.65,1.24,1.08],extinction:.64,lamp:9},
  {id:33,place:'Great Blue Hole',subject:'Stalactites',depth:42,temp:26,eye:25,level:30,tint:[.56,1.02,1.38],extinction:.74,lamp:26,surface:.62,ambient:.52,sun:.35}
]
export const destinations=[...original,...additions.map(d=>{
  const {country,map:{lat,lon}}=guide.sites.find(s=>s.id===d.id)
  const coord='≈ '+Math.abs(lat)+'° '+(lat<0?'S':'N')+' · '+Math.abs(lon)+'° '+(lon<0?'O':'E')
  return {...d,country,coord,lat,lon}
})]
