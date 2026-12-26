// Optional Node.js builder. No npm dependencies.
const fs = require('node:fs');
const path = require('node:path');
const read = name => {
  const s = fs.readFileSync(path.join(__dirname,'src',name),'utf8').replace(/^\uFEFF/,'').replace(/\r\n/g,'\n');
  if (!s.trim()) throw Error('Empty source: '+name);
  return s;
};
const css = read('style.css');
const link = '<link rel="stylesheet" href="style.css">';
let html = read('index.html');
if (!html.includes(link) || /<\/style/i.test(css)) throw Error('Invalid stylesheet');
html = html.replace(link, () => '<style>\n'+css+'</style>');
const pattern = /<script src="([A-Za-z0-9_.-]+\.js)"><\/script>/g;
const tags = [...html.matchAll(pattern)];
if (!tags.length) throw Error('No scripts');
const body = tags.map(([,name]) => {
  const js = read(name);
  if (/<\/script/i.test(js)) throw Error('Closing script tag in '+name);
  return '// src/'+name+'\n'+js+'\n;';
}).join('\n');
const start = tags[0].index, end = tags.at(-1).index + tags.at(-1)[0].length;
if (html.slice(start,end).replace(pattern,'').trim()) throw Error('Keep script tags together');
html = html.slice(0,start)+'<script>\n'+body+'\n</script>'+html.slice(end);
if (/<script\s+[^>]*src=|<link\s+[^>]*href=/i.test(html)) throw Error('Unbundled dependency');
new (require('node:vm').Script)(body);
const out = path.join(__dirname,'output');
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'index.html'),html);
console.log('Ready: '+out);
