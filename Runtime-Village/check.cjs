const {createCanvas}=require('@napi-rs/canvas'),fs=require('fs'),vm=require('vm'),assert=require('assert')
const source = process.argv.includes('--src')
const html=fs.readFileSync(source?'src/index.html':'output/index.html','utf8'),cv=createCanvas(1200,680)
let els=new Map(),elem=()=>({value:'',style:{},classList:{toggle(){}},append(){},replaceChildren(){}})
for(let m of html.matchAll(/ id="([^"]+)"/g))els.set(m[1],elem())
els.set('view',cv);els.get('kind').value='Temporal'
let ctx=vm.createContext({document:{body:elem(),getElementById:id=>els.get(id),createElement:n=>n==="canvas"?createCanvas(1,1):elem()},window:{},requestAnimationFrame(){},setInterval(){},location:{hash:''},URLSearchParams,assert,console,save:n=>fs.writeFileSync(n+'.png',cv.toBuffer('image/png')),csv:fs.readFileSync('samples/temporal.csv','utf8')})
function go(x){vm.runInContext(x,ctx)}
for (const [,file,body] of html.matchAll(/<script(?: src="([^"]+)")?>([\s\S]*?)<\/script>/g)) {
  go(file ? fs.readFileSync('src/'+file,'utf8') : body)
}
go(`assert.equal(rows.length,9);assert.equal(lastError,'');draw();save('day');light='night';draw();save('night');$('zoom').onclick();draw();save('zoom');$('zoom').onclick();light='day';simulate('add');assert.equal(rows.length,10);simulate('fault');assert(critical(rows[0]));$('attention').onclick();assert(critical(rows.find(a=>a.id===selected)));simulate('remove');assert.equal(rows.length,9);$('kind').value='Kubernetes';reset();simulate('load');assert.equal(rows.length,12);for(const id of arrivals.keys())arrivals.set(id,0);draw();save('pods');simulate('tick');assert(rows.every(x=>x.state==='Ready'));simulate('fault');assert(critical(rows[0]));simulate('fault');assert.equal(rows[0].state,'Ready');for(let i=0;i<9;i++)simulate('add');$('next').onclick();assert.equal(shown.length,9);getData(csv);console.log(lastError,rows.length,kind);assert.equal(kind,'Temporal');assert(!lastError);getData('bad');assert(lastError);console.log('OK')`)
go(`getData({kind:'PodList',items:[{metadata:{uid:'abc',namespace:'stage',name:'pod-x'},status:{phase:'Running',conditions:[{type:'Ready',status:'False'}]}}]});assert.equal(rows[0].state,'NotReady');getData({kind:'PodList',items:[]});assert.equal(rows.length,0)`)
let messages=[],receive
ctx=vm.createContext({document:{body:elem(),getElementById:id=>els.get(id),createElement:n=>n==="canvas"?createCanvas(1,1):elem()},window:{chrome:{webview:{postMessage:m=>messages.push(m),addEventListener:(n,f)=>receive=f}},runtimeAlerts:{NotifyOffline:true,NotifyFailure:true,NotifyRecovery:true}},requestAnimationFrame(){},setInterval(){},location:{hash:'#view=Village&input=Kubernetes&seconds=5'},URLSearchParams,assert,console})
for (const [,file,body] of html.matchAll(/<script(?: src="([^"]+)")?>([\s\S]*?)<\/script>/g)) {
  go(file ? fs.readFileSync('src/'+file,'utf8') : body)
}
let pods=[{uid:'a',group:'abc',name:'test',phase:'Running',ready:true,restarts:0}]
function send(){receive({data:JSON.stringify({source:'Kubernetes',at:new Date().toISOString(),pods})})}
send();pods[0].reasons=['CrashLoopBackOff'];send();send();pods[0].reasons=[];send()
assert.deepEqual(messages.filter(m=>m.runtimeMail).map(m=>m.runtimeMail[0].Kind),['要確認','復旧'])
receive({data:''});go("assert(lastError);assert.equal(rows.length,1)");console.log('bridge OK')
go(`
 const many=Array.from({length:25},(_,i)=>({id:'p'+i,name:'worker-'+i,state:i===23?'Failed':'Ready',group:'zone-'+i,restarts:0}));
 accept({items:many,kind:'Kubernetes',ns:'test',routes:[],at:new Date().toISOString()});
 assert.equal(hits.filter(h=>h.w<30).length,12);
 $('search').value='worker-0';render();assert.equal(shown.length,1);
 $('attention').onclick();assert.equal(selected,'p23');assert.equal(page,1);
 assert.equal($('search').value,'');assert.equal($('attention').disabled,false);
 $('zoom').onclick();assert(zoom);draw();assert(hits.some(h=>h.id===selected&&h.x>0&&h.x<1200));
 $('quiet').onclick();assert(quiet);
 console.log('pagination and focus OK')
`)
