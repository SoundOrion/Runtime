const {createCanvas}=require('@napi-rs/canvas'),fs=require('fs'),vm=require('vm'),assert=require('assert')
require('@napi-rs/canvas').GlobalFonts.register(Buffer.from(fs.readFileSync('src/style.css','utf8').match(/font\/ttf;base64,([A-Za-z0-9+/=]+)/)[1],'base64'),'VillageLatin');
const jp="/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc"; if(fs.existsSync(jp))require("@napi-rs/canvas").GlobalFonts.registerFromPath(jp,"Noto Sans CJK JP");
const source = process.argv.includes('--src')
const html=fs.readFileSync(source?'src/index.html':'output/index.html','utf8'),cv=createCanvas(1200,680)
let els=new Map(),elem=()=>({value:'',style:{},classList:{toggle(){}},append(){},replaceChildren(){}})
for(let m of html.matchAll(/ id="([^"]+)"/g))els.set(m[1],elem())
cv.style={};cv.classList={toggle(){}};
cv.getBoundingClientRect=()=>({left:10,top:20,width:600,height:340});
cv.setPointerCapture=()=>{};
cv.addEventListener=(name,f)=>cv['on'+name]=f;
els.set('view',cv);els.get('kind').value='Temporal'
let ctx=vm.createContext({document:{body:elem(),getElementById:id=>els.get(id),createElement:n=>n==="canvas"?createCanvas(1,1):elem()},window:{},requestAnimationFrame(){},setInterval(){},location:{hash:''},URLSearchParams,assert,console,save:n=>fs.writeFileSync(n+'.png',cv.toBuffer('image/png')),csv:fs.readFileSync('samples/temporal.csv','utf8')})
function go(x){vm.runInContext(x,ctx)}
for (const [,file,body] of html.matchAll(/<script(?: src="([^"]+)")?>([\s\S]*?)<\/script>/g)) {
  go(file ? fs.readFileSync('src/'+file,'utf8') : body)
}
go(`assert.equal(rows.length,9);assert.equal(lastError,'');
assert.equal(light,'auto');assert.equal(season,'auto');
for(let m=0;m<12;m++){
 nature(new Date(2026,m,4,12));assert.equal(current,['winter','winter','spring','spring','spring','summer','summer','summer','autumn','autumn','autumn','winter'][m]);assert.equal(nightAmount,0)
}
nature(new Date(2026,11,1,21));assert.equal(nightAmount,1);
const snapshot=JSON.stringify(rows);
for(let [s,h] of [['spring','day'],['summer','day'],['autumn','sunset'],['winter','night']]){
 $('season').value=s;$('season').onchange();$('light').value=h;$('light').onchange();assert.equal(season,s);assert.equal(light,h);draw();save(s)
}
assert.equal(JSON.stringify(rows),snapshot);
season='summer';light='day';draw();save('day');setMotion('lively');time=2.4;draw();save('lively');setMotion('normal');light='night';draw();save('night');simulate('fault');pick(rows[3].id);simulate('fault');save('sleep');simulate('fault');pick(rows[0].id);simulate('fault');save('wake');zoomAt(320,230,2);draw();save('zoom');$('home').onclick();light='day';simulate('add');assert.equal(rows.length,10);simulate('fault');assert(critical(rows[0]));$('attention').onclick();assert(critical(rows.find(a=>a.id===selected)));simulate('remove');assert.equal(rows.length,9);$('kind').value='Kubernetes';reset();simulate('load');assert.equal(rows.length,12);for(const id of arrivals.keys())arrivals.set(id,0);draw();save('pods');workSites.clear();simulate('tick');assert(rows.every(x=>x.state==='Ready'));simulate('fault');assert(critical(rows[0]));simulate('fault');assert.equal(rows[0].state,'Ready');for(let i=0;i<9;i++)simulate('add');$('next').onclick();assert.equal(shown.length,9);getData(csv);console.log(lastError,rows.length,kind);assert.equal(kind,'Temporal');assert(!lastError);getData('bad');assert(lastError);console.log('OK')`)
go(`getData({kind:'PodList',items:[{metadata:{uid:'abc',namespace:'stage',name:'pod-x'},status:{phase:'Running',conditions:[{type:'Ready',status:'False'}]}}]});assert.equal(rows[0].state,'NotReady');getData({kind:'PodList',items:[]});assert.equal(rows.length,0)`)
go(`
 $('kind').value='Kubernetes';reset();light='day';season='spring';setMotion('lively');
 simulate('swap');assert(trip.prev&&trip.next);trip.at-=2400;draw();save('welcome');
 workSites.clear();simulate('tick');assert(greetings.has(selected));weather='rain';draw();save('rain');
 simulate('remove');assert(!trip.next&&trip.prev);trip.at-=1250;draw();save('farewell');
 reset();assert(!trip);total=100*dayMs;light='night';weather='clear';draw();save('festival');
 console.log('Village life OK')
`)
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
 zoomAt(600,340,2);focusItem('p23');assert.equal(camera.scale,2);draw();assert(hits.some(h=>h.id===selected&&h.x>0&&h.x<1200));
 setMotion('quiet');assert(quiet);
 console.log('pagination and focus OK')
`)

go(`
 $('home').onclick();
 let blocked=false;
 cv.onwheel({clientX:160,clientY:120,deltaMode:0,deltaY:-120,preventDefault(){blocked=true}});
 assert(blocked);assert(camera.scale>1);
 assert(Math.abs(camera.x+300*camera.scale-300)<.001);
 assert(Math.abs(camera.y+200*camera.scale-200)<.001);
 const px=camera.x;
 const e={clientX:100,clientY:100,pointerId:1,button:0,isPrimary:true};
 cv.onpointerdown(e);cv.onpointermove({...e,clientX:90});cv.onpointerup(e);
 assert.equal(camera.x,px-20);
 zoomAt(300,200,10);assert.equal(camera.scale,4);
 zoomAt(300,200,.01);assert.equal(camera.scale,1);
 assert.equal(camera.x,0);assert.equal(camera.y,0);
 const original=JSON.stringify(rows);
 setMotion('lively');assert(!quiet&&lively);
 for(let i=0;i<12;i++){time=i/2;draw()}
 assert.equal(JSON.stringify(rows),original);
 setMotion('normal');assert(!quiet&&!lively);
 console.log('Camera and animation OK');
`)

ctx.performance={now:()=>2470}
go(`zoomAt(600,340,2);tour=true;camera.tick=2400;
const before=camera.x;
centerResident({items:[{id:selected}],x:100,y:100});
assert(camera.x>before&&camera.x<0);
manualCamera();assert(!tour);
setMotion('quiet');const frozen=time;animate(10000);assert.equal(frozen,time);
console.log('Seasons, camera easing and quiet mode OK')`)
go(`
  const batch=states=>accept({kind:'Kubernetes',ns:'wake',routes:[],at:new Date().toISOString(),items:states.map((state,i)=>({id:'m'+i,name:'pod'+i,state,group:'shop',restarts:0}))});
  home();batch(['Failed','Ready','NotReady']);
  assert(!wakeTimes.has('m0'));
  batch(['Ready','Ready','Ready']);assert(wakeTimes.has('m0'));assert(!wakeTimes.has('m2'));
  const woke=wakeTimes.get('m0');batch(['Ready','Ready','Ready']);assert.equal(wakeTimes.get('m0'),woke);
  batch(['Failed','Failed','Failed']);assert(!wakeTimes.has('m0'));
  batch([]);assert(!wakeTimes.size);console.log('Mixed, outage and recovery OK')
`)
go(`
 const stableAt=Date.now();
 const observe=(s,delta)=>accept({kind:'Kubernetes',ns:'test3',routes:[],at:new Date(stableAt+delta).toISOString(),items:[{id:'a',name:'A',group:'q',state:s}]});
 observe('Ready',0);observe('Ready',5000);assert.equal(total,5000);
 observe('Pending',6000);assert.equal(streak,0);
 observe('Ready',7000);assert.equal(total,5000);assert(greetings.has('a'));
 observe('Ready',8000);assert.equal(total,6000);
 error('offline');observe('Ready',9000);assert.equal(total,6000);
 console.log('Growth OK')
`)
