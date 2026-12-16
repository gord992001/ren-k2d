const fs=require('fs'),read=n=>fs.readFileSync('docs/'+n,'utf8')
let source=read('index.html').replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+read('style.css')+'</style>').replace('href="Ren.k2d?v=2" download','id="dl" download="Ren.k2d"').replace('href="FORGE-LICENSE.txt"','href="data:text/plain;charset=utf-8,'+encodeURIComponent(read('FORGE-LICENSE.txt'))+'" download="FORGE-LICENSE.txt"')
let inline='const localModel="data:application/octet-stream;base64,'+fs.readFileSync('docs/Ren.k2d').toString('base64')+'";document.querySelector("#dl").href=localModel;'+read('app.js').replace('fetch("Ren.k2d?v=2")','fetch(localModel)')
fs.writeFileSync('../Ren-v2.html',source.replace('<script src="app.js?v=2" defer></script>',()=>'<script>'+inline+'</script>'))
