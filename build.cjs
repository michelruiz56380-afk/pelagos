const fs=require('fs'),esbuild=require('esbuild')
const js=esbuild.buildSync({entryPoints:['app.js'],bundle:true,minify:true,write:false,loader:{'.jpg':'dataurl','.mp3':'dataurl'},legalComments:'inline'}).outputFiles[0].text
const css=esbuild.buildSync({entryPoints:['style.css'],bundle:true,minify:true,write:false,loader:{'.woff2':'dataurl'}}).outputFiles[0].text
fs.mkdirSync('public',{recursive:true})
const notices=['three','lucide','topojson-client','@fontsource-variable/inter','@fontsource-variable/manrope'].map(name=>name+'\n'+fs.readFileSync('node_modules/'+name+'/LICENSE','utf8')).join('\n\n')
fs.writeFileSync('Licences.txt',notices)
const html='<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#041725"><link rel="icon" href="data:,"><title>Pelagos — Exploration sous-marine</title><style>'+css+'</style></head><body><main></main><dialog></dialog><div id="toast" role="status"></div><script>'+js.replaceAll('</script','<\\/script')+'</script><!-- '+notices+' --></body></html>'
fs.writeFileSync('public/index.html',html)
fs.copyFileSync('public/index.html','Pelagos.html')
