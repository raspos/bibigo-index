// Make a portable copy of this edition, including the original downloadable data.
// node tools/preview.cjs ../output/bibigo-index-preview.html
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname,'..');
const dest = path.resolve(process.argv[2] || '../output/bibigo-index-preview.html');
if (!dest.endsWith('.html') || dest === path.join(root,'index.html')) throw Error('Choose an output HTML file');
const read = file => fs.readFileSync(path.join(root,file),'utf8');
const dataUri = (file, mime) => 'data:'+mime+';base64,'+fs.readFileSync(path.join(root,file)).toString('base64');
const data = Object.fromEntries(['mandu_observations','bigmac_jul2026','fx_20261016','world_paths'].map(key=>
  [key,JSON.parse(read('data/mandu-bigmac/'+key+'.json'))]));
const icon = dataUri('assets/mandu.svg','image/svg+xml');
let doc = read('index.html')
  .replaceAll('assets/mandu.svg', icon)
  .replaceAll('assets/balance.svg', dataUri('assets/balance.svg','image/svg+xml'))
  .replaceAll('assets/traveller.svg', dataUri('assets/traveller.svg','image/svg+xml'))
  .replace(/<link rel="stylesheet" href="(assets\/[a-z-]+\.css)">/g,(_,file)=>'<style>'+read(file)+'</style>')
  .replaceAll('url("pretendard.woff2")', 'url("'+dataUri('assets/pretendard.woff2','font/woff2')+'")')
  .replace('href="assets/pretendard-OFL.txt"', 'download="pretendard-OFL.txt" href="'+dataUri('assets/pretendard-OFL.txt','text/plain')+'"')
  .replace(/href="(data\/[^"]+)"( download)?/g,(_,file,download)=>{
    const type = {csv:'text/csv',json:'application/json',txt:'text/plain'}[path.extname(file).slice(1)];
    return 'href="'+dataUri(file,type)+'" download="'+path.basename(file)+'"';
  })
  .replace(/<script>\s*window.addEventListener\("load",[\s\S]*?<\/script>/,'');
const scripts = [];
doc = doc.replace(/<script defer src="(assets\/[a-z-]+\.js)"><\/script>/g,(_,file)=>{
  scripts.push(read(file));
  return '';
});
if (scripts.length !== 6) throw Error('Missing application code');
const payload = JSON.stringify(data).replaceAll('<','\\u003c');
const embedded = ['window.surveySnapshot='+payload+';', ...scripts].map(text=>'<script>'+text+'</script>').join('\n');
doc = doc.replace('</body>',()=>embedded+'\n</body>');
fs.mkdirSync(path.dirname(dest),{recursive:true});
fs.writeFileSync(dest,doc);
console.log(dest,fs.statSync(dest).size);
