const {createCanvas}=require('@napi-rs/canvas'),fs=require('fs'),vm=require('vm'),assert=require('assert')
const src=process.argv.includes('--src')
const html=fs.readFileSync(src?'src/index.html':'output/index.html','utf8')
let els=new Map(),elem=()=>({value:'',children:[],style:{},classList:{toggle(){}},append(...n){this.children.push(...n)},replaceChildren(...n){this.children=n},setAttribute(){},querySelector(){return null},focus(){}})
for(let m of html.matchAll(/ id="([^"]+)"/g))els.set(m[1],elem())
const cv=createCanvas(1200,680);Object.assign(cv,{style:{},classList:{toggle(){}},addEventListener(){},focus(){}})
els.set('view',cv);if(els.has('kind'))els.get('kind').value='Temporal'
const ctx=vm.createContext({document:{body:elem(),getElementById:id=>els.get(id),createElement:n=>n==='canvas'?createCanvas(1,1):elem()},window:{},requestAnimationFrame(){},setInterval(){},location:{hash:''},URLSearchParams,assert,console})
function go(s){vm.runInContext(s,ctx)}
for(const [,file,body] of html.matchAll(/<script(?: src="([^"]+)")?>([\s\S]*?)<\/script>/g))go(file?fs.readFileSync('src/'+file,'utf8'):body)
go(`
 assert(rows.length>0);const initial=JSON.stringify(rows), start=stamp;
 $('order').value='priority';switchTo(true);
 assert.equal($('hosts').children.length,rows.length);
 if(pingView){
  assert.equal(monitorRows()[0].id,'MAIL-01');
  assert.equal(mood(monitorRows()[0]),'睡眠中');
  assert.equal(mood(monitorRows()[1]),'点検中');
  $('condition').value='issues';renderMonitor();assert.equal(monitorRows().length,2);
  clearTable()
 }
 const target=monitorRows().at(-1).id;
 $('hosts').children.at(-1).children.at(-1).children[0].onclick();
 assert(!tableModeActive);assert.equal(selected,target);
 switchTo(true);assert.equal(stamp,start);assert.equal(initial,JSON.stringify(rows));assert.equal(samples.get(target).points.length,1);
 $('query').value='not-found';renderMonitor();assert.equal(monitorRows().length,0);reveal();assert(monitorRows().length);
 if(pingView){
  const many=Array.from({length:64},(_,i)=>resident('a'+i,'up',i,0));
  startView('CSV 表示',{items:many,at:100});
  focusItem('a63');switchTo(false);assert.equal(page,5);assert.equal(selected,'a63');
  switchTo(true);
  for(let i=1;i<=26;i++)recordSamples(many,100+i);
  recordSamples(many,126);assert.equal(samples.get('a0').points.length,24);
  recordSamples([resident('a0','down',null,3)],126);assert.equal(samples.get('a0').success,125);
  unavailable('stale');assert(rows.every(x=>x.state==='UNKNOWN'));assert.equal(mood(rows[0]),'未確認');
 }else{
  assert.equal(kind,'Temporal');assert.equal(metric(rows[4]),12);
  $('kind').value='Kubernetes';reset();assert.equal(kind,'Kubernetes');assert.equal(metric(rows[0]),0);
  simulate('fault');assert.equal(mood(monitorRows()[0]),'睡眠中');
  simulate('fault');assert.equal(mood(rows[0]),'元気');
 }
 console.log('Table and map OK',kind)
`)
