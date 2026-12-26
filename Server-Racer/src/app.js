'use strict'
const $=id=>document.getElementById(id),seed=$('seed').textContent,canvas=$('view'),c=canvas.getContext('2d',{alpha:false})
const {sin,cos,PI,max,min,abs,floor,round}=Math,cl=(x,a,b)=>max(a,min(b,x)),rnd=x=>Math.abs(sin(x*33.71+4)*13258.1)%1
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
let limits=[85,90,200]
const args=new URLSearchParams(location.hash.slice(1))
const nativeMode=window.chrome?.webview?(args.get('input')||'File'):null
const locked=['Ping','File','Http','Manual'].includes(nativeMode)
const kindName={Ping:'内蔵 Ping',File:'外部 CSV',Http:'HTTP CSV',Manual:'手動 CSV',Demo:'デモ'}[nativeMode]
if(locked){
 $('waiting').hidden=false
 $('waiting').textContent=kindName+'　／　初回データ待機中'
 $('imports').hidden=true
 for(const id of ['loadWeb','loadOnce','useSample'])$(id).hidden=true
}
const paint=['#45e7c1','#ffbc52','#ff526c','#a69bff'],state=['正常','警告','障害','整備'],num=x=>x.toLocaleString('ja-JP',{maximumFractionDigits:1})
const icon=d=>'<svg width="17" height="17" viewBox="0 0 24 24" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7" fill="none"><path d="'+d+'"/></svg>'
for(let [id,d] of Object.entries({full:'M8 4H4V8 M16 4H20V8 M20 16V20H16 M8 20H4V16',wall:'M3 4H21V20H3Z M15 4V20',tour:'M21 11a9 9 0 1 1-4-7L21 8M21 2V8H15 M10 9L15 12 10 15Z',settings:'M3 7H7M11 7H21M3 17H13M17 17H21M7 4V10H11V4ZM13 14V20H17V14Z',export:'M12 3V15M7 10L12 15 17 10M4 16V21H20V16'})){$(id).innerHTML=icon(d)+$(id).innerHTML;$(id).setAttribute('aria-label',$(id).title||$(id).textContent)}
let blink=!matchMedia('(prefers-reduced-motion: reduce)').matches
$('blink').checked=blink
const header='time,host,parent,cpu,memory,queue,latency,errors'
function parse(raw,live=false){
 if(!raw.trim()||raw.length>16000000)throw Error('CSV が空、または1,600万文字を超えています')
 let [head,...lines]=raw.replace(/^\uFEFF/,'').trim().split(/\r?\n/)
 const width=[header,header+',mbps,status',header+',mbps,status,failures'].indexOf(head)
 if(width<0)throw Error('CSV の列名を見本に合わせてください')
 const extended=width>0
 const value=x=>x==null||x===''?null:Number(x)
 const records=new Map(),hosts=new Set()
 for(let [n,line] of lines.entries()){
  if(!line.trim())continue
  let a=line.split(',').map(x=>x.trim()),[time,host,parent,...r]=a
  let fail=()=>{throw Error((n+2)+' 行目の形式、数値、重複を確認してください')}
  if(a.length!==[8,10,11][width]||!time||!host||host.length>64||time.length>40||parent===host)fail()
  const numbers=r.slice(0,extended?6:5).map(value)
  const failures=value(r[7])
  if(numbers.some(x=>x!=null&&(!Number.isFinite(x)||x<0))||numbers[0]>100||numbers[1]>100)fail()
  if(failures!=null&&(!Number.isSafeInteger(failures)||failures<0))fail()
  if(extended&&!['up','down','warn','maintenance','offline'].includes(r[6]))fail()
  if(!extended&&numbers.every(x=>x==null))fail()
  if(live&&(!/^\d{4}-\d\d-\d\dT.*(Z|[+-]\d\d:\d\d)$/.test(time)||!Number.isFinite(Date.parse(time))))throw Error('監視にはタイムゾーン付きの ISO 日時が必要です')
  if(!records.has(time))records.set(time,new Map())
  let group=records.get(time);if(group.has(host))fail()
  const [cpu,mem,q,lag,err,mb=null]=numbers
  group.set(host,{host,parent,cpu,mem,q,lag,err,mb,status:r[6]||'up',failures})
  hosts.add(host)
 }
 if(!hosts.size||hosts.size>64||records.size>1440)throw Error('1〜64 ホスト、1〜1440 時点に対応します')
 let frames=[]
 for(let [time,g] of records){
  if(g.size!==hosts.size||[...g.values()].some(h=>h.parent&&!g.has(h.parent)))throw Error(time+' のホスト一覧または上流名が一致しません')
  frames.push({time,g})
 }
 if(live)frames.sort((a,b)=>Date.parse(a.time)-Date.parse(b.time))
 return frames
}
const measured=(v,unit='')=>v==null?'—':num(v)+unit
function reason(h){
 if(h.status==='maintenance')return '計画整備'
 const a=[]
 if(h.status==='offline')a.push('通信断')
 if(h.status==='down')a.push('障害報告')
 if(h.status==='warn')a.push('警告報告')
 if(h.err>0)a.push('エラー '+h.err+' 件')
 if(h.cpu!=null&&h.cpu>=limits[0])a.push('CPU '+num(h.cpu)+'%')
 if(h.mem!=null&&h.mem>=limits[1])a.push('メモリ '+num(h.mem)+'%')
 if(h.lag!=null&&h.lag>=limits[2])a.push('遅延 '+num(h.lag)+' ms')
 return a.join(' ・ ')
}
const level=h=>h.status==='maintenance'?3:h.status==='offline'||h.status==='down'||h.err>0?2:reason(h)?1:0
function description(h){
 const parts=[reason(h)]
 if(h.failures>0)parts.push('連続失敗 '+h.failures+' 回')
 return parts.filter(Boolean).join(' ・ ')||'正常'
}
const bundled=$('bundle').textContent.trim()
let frames=parse(seed),idx=39,selected='db-core',tab=0,source='デモ再生',playing=!locked&&blink,live=false,labels=true,tour=false,tourStep=0,stamp=0,age=0,last=0,elapsed=0,phase=0
const cur=()=>frames[idx],all=()=>[...cur().g.values()],short=s=>s.includes('T')?s.slice(11,19):s
const ranked=()=>all().sort((a,b)=>level(b)%3-level(a)%3||(b.lag??-1)-(a.lag??-1)||(b.cpu??-1)-(a.cpu??-1))
function spark(arr,col,w=110,h=40,fixed=0){
 const values=arr.filter(v=>v!=null)
 if(!values.length)return ''
 const hi=fixed||max(1,...values),step=(w-4)/max(1,arr.length-1)
 let paths=[],points=[]
 function finish(){
  if(!points.length)return
  if(points.length===1)paths.push('<circle cx="'+points[0][0]+'" cy="'+points[0][1]+'" r="2" fill="'+col+'"/>')
  else{
   const line=points.join(' ')
   paths.push('<polygon fill="'+col+'18" points="'+points[0][0]+','+h+' '+line+' '+points.at(-1)[0]+','+h+'"/><polyline fill="none" stroke="'+col+'" stroke-width="1.8" points="'+line+'"/>')
  }
  points=[]
 }
 arr.forEach((v,i)=>{if(v==null)finish();else points.push([2+i*step,h-3-(h-7)*(v/hi)])})
 finish()
 return '<svg viewBox="0 0 '+w+' '+h+'" preserveAspectRatio="none">'+paths.join('')+'</svg>'
}
let changes=[],metrics=[]
function analyze(){
 changes=[];metrics=[]
 frames.forEach(({time,g},n)=>{
  const hosts=[...g.values()],v=[hosts.length,0,0,null,null]
  let sum=0,count=0
  for(const h of hosts){
   const l=level(h)
   if(l===1||l===2)v[l]++
   if(h.cpu!=null){sum+=h.cpu;count++}
   if(h.lag!=null&&(v[4]==null||v[4]<h.lag))v[4]=h.lag
   if(n&&l!==level(frames[n-1].g.get(h.host)))changes.push({n,time,h,l})
  }
  if(count)v[3]=sum/count
  metrics.push(v)
 })
}
function summary(){
 const v=metrics[idx],recent=metrics.slice(max(0,idx-40),idx+1)
 $('stats').innerHTML=['監視対象','警告','障害','平均 CPU','最大遅延'].map((s,n)=>{
  const col=['#78baff',paint[1],paint[2],paint[0],'#a89aff'][n]
  const unit=v[n]==null?'':['台','台','台','%','ms'][n]
  const label=n<3?s:s+'（計測済み '+all().filter(h=>h[n===3?'cpu':'lag']!=null).length+' 台）'
  return '<div class="stat" title="'+label+'"><div><small>'+s+'</small><div class="number" style="color:'+col+'">'+measured(v[n])+'<small>'+unit+'</small></div></div>'+spark(recent.map(a=>a[n]),col,110,40,n===3?100:0)+'</div>'
 }).join('')
}
let historyKey=''
const fields={cpu:'CPU %',mem:'メモリ %',lag:'遅延 ms',q:'待ち件数',err:'エラー',mb:'通信 Mbps',failures:'連続失敗'}
function detail(){
 $('individual').selectedIndex=choices.get(selected)||0
 const h=cur().g.get(selected),l=level(h),col=paint[l],rows=frames.map(f=>f.g.get(selected))
 const metric=historyKey||['cpu','lag','failures','mem','mb','q','err'].find(k=>rows.some(row=>row[k]!=null))||'lag'
 const meter=(s,x,n)=>'<div class="meter"><small>'+s+'</small><b>'+measured(x,'%')+'</b><div class="track"><div style="width:'+(x??0)+'%;background:'+(x>=limits[n]?paint[1]:n?'#76aaff':paint[0])+'"></div></div></div>'
 $('detail').innerHTML='<div class="over">HOST INSPECTOR</div><div class="row"><h2>'+esc(selected)+'</h2><span class="pill" style="color:'+col+';background:'+col+'18">'+state[l]+'</span></div><div id="reason" style="color:'+col+'">'+esc(description(h))+'</div><div class="meters">'+meter('CPU',h.cpu,0)+meter('メモリ',h.mem,1)+'</div><div class="values">'+['lag','q','err','failures'].map(k=>'<div><small>'+fields[k]+'</small><b>'+measured(h[k])+'</b></div>').join('')+'</div><div class="row"><small>上流</small><button class="textbtn" id="parent" '+(!h.parent?'disabled':'')+'>'+esc(h.parent||'—')+'</button><small class="push">通信量 '+measured(h.mb,' Mbps')+'</small></div><div class="row" style="margin-top:19px"><h3>推移</h3><select class="push" aria-label="推移の指標" style="padding:4px 7px" id="field">'+Object.entries(fields).map(([k,s])=>'<option value="'+k+'" '+(metric===k?'selected':'')+'>'+s+'</option>').join('')+'</select></div><div id="history"></div><div class="row"><small id="readout"></small><small class="push">'+rows.length+' 時点</small></div>'
 $('parent').onclick=()=>choose(h.parent)
 $('field').onchange=e=>{historyKey=e.target.value;detail()}
 const chart=$('history'),arr=rows.map(row=>row[metric]),x=2+idx*296/max(1,arr.length-1)
 chart.innerHTML=spark(arr,col,300,72,['cpu','mem'].includes(metric)?100:0).replace('<svg ','<svg width="100%" height="100%" ').replace('</svg>','<path stroke="white" stroke-dasharray="3 3" d="M'+x+' 0v72"/></svg>')||'<p>この期間の計測値はありません</p>'
 function read(n){$('readout').textContent=short(frames[n].time)+'　'+measured(arr[n])}
 read(idx)
 const pos=e=>cl(round((e.clientX-chart.getBoundingClientRect().left)/chart.clientWidth*(rows.length-1)),0,rows.length-1)
 chart.onpointermove=e=>read(pos(e));chart.onpointerleave=()=>read(idx);chart.onclick=e=>{if(!live)seek(pos(e))}
}
function list(){
 let q=$('search').value.toLowerCase(),g=ranked(),bad=g.filter(h=>level(h)%3);if(tab===1)g.sort((a,b)=>speed(b)-speed(a))
 $('inc').textContent='異常 '+bad.length
 let shown=tab===2?changes.filter(o=>o.n<=idx).reverse():(tab?g:bad).map(h=>({h,l:level(h)}))
 shown=shown.filter(({h})=>h.host.toLowerCase().includes(q)).slice(0,120)
 $('items').innerHTML=shown.map(({h,n,time,l},k)=>'<button class="item '+(h.host===selected?'selected':'')+'" data-id="'+k+'"><i class="dot" style="color:'+paint[l]+'"></i><div><strong>'+'#'+(fleet.get(h.host)?.i+1||all().indexOf(h)+1)+' '+esc(h.host)+'</strong><small>'+esc(time?state[l]+'　'+(reason(h)||'復旧'):reason(h)?description(h):h.cpu==null?description(h):'CPU '+num(h.cpu)+'%')+'</small></div><span class="push" style="color:'+paint[l]+'">'+esc(time?short(time):tab===1?speed(h)+' km/h':measured(h.lag,' ms'))+'</span></button>').join('')||'<p style="padding:20px 0">該当する項目はありません</p>'
 if(!shown.length)$('items').innerHTML='<p style="padding:18px 0">'+(q?'一致するホストがありません':tab===2?'表示中の期間に状態の変化はありません':!$('notice').hidden?'データの更新状況を確認してください':'警告・障害はありません')+'</p>'
 $('items').onclick=e=>{let b=e.target.closest('button');if(!b)return;let o=shown[b.dataset.id];if(o.time&&!live)seek(o.n);choose(o.h.host)}
}

// PIT RADIO — monitoring events are factual; race broadcasts are simulation.
const wire=(()=>{
 const entries=[],types=['状況','警告','障害','整備','復旧','取得異常','レース'],colors=['#82cdff','#ffbf5b','#ff7282','#ccbaff','#5eefd1','#ff8895','#dcfa55']
 const priority=[0,3,4,1,2,5,0],storeKey='racer.wire'
 let prior=null,issue='',paused=false,session=0,active=null,heat=null,latest=null,queue=[],until=0
 const el=$('wire'),dlg=$('wireLog'),tone=$('wireTone'),on=$('wireOn')
 try{const p=JSON.parse(localStorage.getItem(storeKey));if(p){on.checked=p.on!==false;tone.value=p.tone==='plain'?'plain':'show'}}catch{}
 function msg(e){return tone.value==='plain'?e.fact:e.story}
 function make(severity,event,target,fact,story,time,src){
  return {severity,event,target,fact,story:story||fact,sampleTime:time||null,source:src||(live?'監視':source==='デモ再生'?'デモ':'再生'),origin:live?kindName||'HTTP CSV':source}
 }
 function stampEntry(e,now=new Date()){
  e.recordedAt=now.toISOString();e.session=session
  e.clock=e.sampleTime?short(e.sampleTime):now.toLocaleTimeString('ja-JP')
  e.label=types[e.severity]
  return e
 }
 function paintEntry(e){
  if(!e)return
  active=e
  el.style.setProperty('--air',colors[e.severity])
  $('wireType').textContent=e.source+' / '+types[e.severity]
  $('wireTime').textContent=e.clock
  $('wireText').textContent=msg(e)
  $('wireOpen').title=msg(e)+'　｜　履歴と設定'
  if(on.checked&&!matchMedia('(prefers-reduced-motion: reduce)').matches)$('wireText').animate?.([{opacity:.2,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:240})
  until=Date.now()+3700
 }
 function options(){
  document.body.classList.toggle('quietAir',!on.checked)
  if(active)paintEntry(active)
  if(dlg.open)render()
  try{localStorage.setItem(storeKey,JSON.stringify({on:on.checked,tone:tone.value}))}catch{}
 }
 function render(){
  const filter=$('wireFilter').value
  const shown=entries.filter(e=>filter==='all'||filter==='live'&&e.source==='監視'||filter==='issue'&&[1,2,5].includes(e.severity)||filter==='recovery'&&e.severity===4)
  $('wireNote').textContent='この画面で直近500件まで保持　／　表示中 '+shown.length+' 件を保存可能　／　再読み込みで消去'
  $('wireSave').disabled=!shown.length
  $('wireRows').innerHTML=shown.map(e=>'<article><small><b style="color:'+colors[e.severity]+'">'+types[e.severity]+'</b>'+esc(e.source+'　'+e.clock+'　'+e.origin)+'</small><div>'+esc(msg(e))+'</div></article>').join('')||'該当する記録はありません'
  return shown
 }
 function open(){render();if(!dlg.open)dlg.showModal()}
 $('wireSettings').onclick=$('wireOpen').onclick=$('wireRaceSettings').onclick=open
 $('wireClose').onclick=()=>dlg.close()
 $('wireFilter').onchange=render
 tone.onchange=on.onchange=options
 $('wireSave').onclick=()=>{
  const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(render(),null,2)],{type:'application/json'}))
  a.href=url;a.download='racer-events-'+Date.now()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),10000)
 }
 options()
 function send(batch){
  if(!batch.length)return
  const now=new Date()
  for(const e of batch){stampEntry(e,now);entries.unshift(e)}
  if(entries.length>500)entries.length=500
  if(dlg.open)render()
  batch.sort((a,b)=>priority[b.severity]-priority[a.severity])
  const monitor=batch.filter(e=>e.severity!==6)
  if(monitor.length)latest=monitor[0]
  // Keep a current read error visible; the following recovery event can replace it.
  if(issue&&active?.severity===5&&batch[0].severity!==5)return
  queue=batch.slice(1,4)
  paintEntry(batch[0])
 }
 function summaryText(levels){
  const counts=[0,1,2,3].map(n=>levels.filter(x=>x===n).length)
  const fact='全'+levels.length+'台　正常 '+counts[0]+' ・ 警告 '+counts[1]+' ・ 障害 '+counts[2]+' ・ 整備 '+counts[3]
  return {counts,fact}
 }
 setInterval(()=>{
  if(issue||Date.now()<until)return
  if(queue.length){paintEntry(queue.shift());return}
  if(!prior||!active||active.severity===6||Date.now()-until<11000||(!live&&!playing))return
  const {counts,fact}=summaryText([...prior.levels.values()])
  const story=prior.healthy?'全車、順調に走行中です。　'+counts[0]+'台を確認。':fact
  paintEntry(stampEntry(make(counts[2]?2:counts[1]?1:counts[3]?3:0,'summary','',fact,story,cur().time)))
 },500)
 function reset(){prior=null;session++;queue=[];latest=null}
 function observe(){
  if(locked&&!live&&source==='デモ再生'){
   if(!active)paintEntry(stampEntry(make(0,'waiting','','監視データの到着を待っています。','',null,'操作')))
   return
  }
  if(source==='監視停止'){
   if(!paused){paused=true;reset();send([make(0,'stop','','定期監視を停止しました。','',null,'操作')])}
   return
  }
  paused=false
  if(!live&&prior&&(idx<prior.index||idx>prior.index+1))reset()
  const frame=cur(),g=frame.g,time=frame.time,batch=[],levels=new Map()
  const emit=(severity,event,target,fact,story)=>batch.push(make(severity,event,target,fact,story,time))
  for(const h of g.values()){
   const l=level(h),id=h.host
   levels.set(id,l)
   if(!prior)continue
   const before=prior.g.get(id),old=prior.levels.get(id)
   if(!before){emit(l,'added',id,id+'　監視対象に追加 ・ '+description(h),id+' が新たにエントリー。'+description(h));continue}
   if(l===old)continue
   const why=description(h)
   if(l===2)emit(2,'down',id,id+'　'+why,'おっと、'+id+' にトラブル発生！ '+why+'。')
   else if(l===3)emit(3,'stopped',id,id+'　'+why,id+' はピットへ。'+why+'。')
   else if(l===1)emit(1,'warning',id,id+'　'+why,id+' がペースダウン。'+why+'。')
   else emit(4,'up',id,id+'　正常を確認',id+' が走行に復帰！ 正常を確認しました。')
  }
  if(prior)for(const id of prior.g.keys())if(!g.has(id))emit(0,'removed',id,id+' が監視対象から外れました。','')
  const {counts,fact}=summaryText([...levels.values()])
  const healthy=counts[0]===g.size
  if(!prior)emit(counts[2]?2:counts[1]?1:counts[3]?3:0,'snapshot','',fact,'コース状況をお伝えします。'+fact)
  else if(healthy&&!prior.healthy&&g.size===prior.g.size&&[...g.keys()].every(id=>prior.g.has(id)))
   emit(4,'healthy','',fact,'全車、正常走行に戻りました！ 全'+counts[0]+'台が正常です。')
  if(live&&Date.now()-Date.parse(time)>max(90000,3000*period)){prior=null;return}
  prior={g,index:idx,levels,healthy}
  send(batch)
 }
 function signal(message){
  if(message===issue)return
  const was=issue;issue=message
  if(message)send([make(5,'fetch_error','',message,'',null,live||locked?'監視':'操作')])
  else if(was&&live)send([make(4,'fetch_ok','','監視データの取得が再開しました。対象の状態は各表示をご確認ください。','')])
  else if(was&&latest&&latest.severity!==5)paintEntry(latest)
  else if(was){
   const e=stampEntry(make(0,'notice_clear','','取得エラーの表示を解除しました。','',null,'操作'))
   paintEntry(e)
  }
 }
 function raceNews(r,leader){
  if(!r){
   heat=null
   if(!issue){queue=queue.filter(e=>e.severity!==6);if(latest)paintEntry(latest)}
   return
  }
  const winner=r.finish?r.cars.reduce((a,b)=>a.d>b.d?a:b):leader
  const name=winner.h.host
  let fact='',story='',event=''
  if(!heat||heat.round!==r.round){
   heat={round:r.round,first:name,at:0};event='race_start'
   fact='第'+r.round+'レース　'+r.cars.length+'台で開始'+(route?'　コース '+route.code:'　従来コース')
   story='第'+r.round+'レース、'+r.cars.length+'台がスタート！'+(route?' コース '+route.code+'。':'')
  }else if(r.finish&&!heat.done){
   heat.done=true;event='race_finish';fact=name+'　首位でフィニッシュ';story=name+' が先頭でフィニッシュ！'
  }else if(!r.finish&&r.time-heat.at>5){
   if(heat.first!==name){event='race_lead';fact=name+'　現在首位';story=name+' が現在トップ！';heat.first=name}
   else if(winner.d>=1600&&!heat.lap){event='race_lap';fact=name+'　最終ラップ';story=name+' が最終ラップを走行中！';heat.lap=true}
   if(event)heat.at=r.time
  }
  if(event)send([make(6,event,name,fact,story,null,'演出')])
 }
 return {observe,reset,signal,raceNews}
})()

function update(){
 wire.observe()
 $('key').lastElementChild.textContent='速度は演出値 (km/h)　／　白煙 メモリ高負荷　黒煙 障害'
 $('clock').textContent=short(cur().time);$('first').textContent=short(frames[0].time);$('last').textContent=short(frames.at(-1).time)
 $('seek').max=frames.length-1;$('seek').value=idx
 $('inputState').textContent=locked?kindName:source; $('source').textContent=source;$('status').textContent=live?'最終取得 '+new Date(stamp).toLocaleTimeString('ja-JP'):cur().time+'　／　'+frames.length+' 時点'
 $('play').innerHTML=icon(playing?'M9 5V19M15 5V19':'M6 4L19 12 6 20Z')
 for(let n of ['seek','play','speed','latest'])$(n).disabled=live||frames.length===1
 layout();summary();detail();list();watchRace();liveStatus();renderBoard()
}
function seek(n){playing=false;idx=cl(n,0,frames.length-1);age=0;update()}
function choose(name){stopTour();selected=name;detail();list();focusOn(name)}
$('play').onclick=()=>{playing=!playing;age=0;update()}
$('seek').oninput=e=>seek(+e.target.value);$('latest').onclick=()=>seek(frames.length-1)
$('search').oninput=list
const tabs=['inc','all','events']
tabs.forEach((id,n)=>$(id).onclick=()=>{tab=n;tabs.forEach((a,k)=>$(a).classList.toggle('active',k===n));list()})
/*BOARD_JS*/
/*ASSET_JS*/
let W,H,mode=0,hits=[],fleet=new Map(),road=0
function resize(){
 W=canvas.clientWidth;H=canvas.clientHeight
 let d=min(devicePixelRatio,2);canvas.width=W*d;canvas.height=H*d;c.setTransform(d,0,0,d,0,0);draw()
}
function speed(h){
 if(['maintenance','down','offline'].includes(h.status))return 0
 return round((176+min(120,(h.mb??55)*1.25))/(1+(h.lag??0)/350+(h.q??0)/140+(h.err??0)*.36)*(h.status==='warn'?.62:1))
}
function layout(){
 let fault
 for(let [i,h] of all().entries()){
  let v=fleet.get(h.host),l=level(h)
  if(!v){v={i,d:i*25,s:speed(h)};fleet.set(h.host,v)}
  if(tour&&v.l!==undefined&&v.l!==2&&l===2)fault=h.host
  Object.assign(v,{h,l,target:speed(h)})
  if(!v.target)v.s=0
 }
 if(fault)broadcast(fault)
}
function switchTo(n){mode=n;$('mode').selectedIndex=n}
function overview(){stopTour();switchTo(0);fleet.clear();road=0}
function stopTour(){tour=false;$('tour').classList.remove('active')}
function focusOn(){if(mode===1)switchTo(2)}
function broadcast(name){
 elapsed=0
 let n=name?2:[0,2,3,2,1][tourStep++%5]
 if(n>=2){
 let group=ranked().filter(h=>[1,2].includes(level(h)))
 if(!group.length||n===3)group=all().filter(speed)
 selected=name||(group[floor(tourStep/2)%group.length]||all()[0]).host
 detail();list()
 }
 switchTo(n)
}
function startBroadcast(host){
 tour=true;tourStep=0;$('tour').classList.toggle('active',true);broadcast(host)
}
$('tour').onclick=()=>tour?stopTour():startBroadcast()
$('mode').onchange=e=>{stopTour();switchTo(e.target.selectedIndex)}
$('scene').onchange=e=>scene=e.target.selectedIndex
$('names').onclick=()=>$('names').classList.toggle('active',labels=!labels)
$('reset').onclick=()=>{stopTour();switchTo(0)}
canvas.onclick=e=>{let p=hits.slice().reverse().find(([x,y,w,h])=>abs(e.offsetX-x)<=w/2&&abs(e.offsetY-y)<=h/2);if(p)choose(p[4])}
function box(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
function line(x,y,X,Y,w,color){c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke()}
function oval(x,y,w,h,col){c.beginPath();c.ellipse(x,y,w,h,0,0,PI*2);c.fillStyle=col;c.fill()}
function text(s,x,y,size,col,w=W){c.font='bold '+size+'px Arial, sans-serif';c.fillStyle=col;c.textAlign='center';c.textBaseline='middle';c.fillText(s,x,y,max(1,w))}
function grad(y,h,a,b){let g=c.createLinearGradient(0,y,0,y+h);g.addColorStop(0,a);g.addColorStop(1,b);return g}
/*TRACK_JS*/
function car(v,x,y,w,limit,tag){
 let {h,l,i}=v,col=paint[l],sel=h.host===selected
 const {img:gt,skins,kind}=v.skin||vehicle(v)
 c.save();c.translate(x,y)
 const airborne=kind==='jet', lift=airborne?w*(.075+.012*sin(phase*3+i)):0;
 // Contact shadow stays on the road; only the vehicle banks and floats.
 c.save();c.scale(1,.24);let shadow=c.createRadialGradient(0,0,0,0,0,w*.59);shadow.addColorStop(0,'rgba(0,0,0,.56)');shadow.addColorStop(.55,'rgba(0,0,0,.30)');shadow.addColorStop(1,'rgba(0,0,0,0)');oval(0,0,w*.59,w*.59,shadow);c.restore();
 if(airborne&&v.s>0){c.save();c.scale(1,.19);let glow=c.createRadialGradient(0,0,0,0,0,w*.48);glow.addColorStop(0,'rgba(54,224,255,.27)');glow.addColorStop(1,'rgba(54,224,255,0)');oval(0,0,w*.48,w*.48,glow);c.restore()}
 c.translate(0,-lift);c.rotate(turn*(mode===0?.018:.028)*v.s/230);
 if(sel){for(let u of [-1,1])line(u*w*.59,-w*.21,u*w*.51,-w*.21,3,'white')}
 let k=policy?8:[0,3,4,5,6,7,1,2][i%8]
 if(gt.complete!==false&&gt.width){
 if(!skins[k]){
 let g=document.createElement('canvas');g.width=780;g.height=390
 let p=g.getContext('2d');p.filter=k===8?'none':['none','hue-rotate(49deg) brightness(1.55)','grayscale(1)','hue-rotate(182deg) brightness(1.6)','hue-rotate(220deg) brightness(1.65)','hue-rotate(150deg) brightness(1.5)','grayscale(1) brightness(2.1)','hue-rotate(274deg) brightness(1.5)'][k]
 let z=min(780/gt.width,390/gt.height);p.drawImage(gt,(780-gt.width*z)/2,390-gt.height*z,gt.width*z,gt.height*z);skins[k]=g
 }
 c.drawImage(skins[k],-w/2,-w*.5,w,w*.5)
 }
 for(let u of [-1,1]){
 if(airborne&&v.s>0){
 let X=w*.145*u,Y=-w*.135,r=w*(.08+.035*v.s/300)
 let g=c.createRadialGradient(X,Y,0,X,Y,r);g.addColorStop(0,'#f0ffff');g.addColorStop(.24,'#59feffb0');g.addColorStop(1,'#09bfff00')
 oval(X,Y,r,r,g)
 let len=w*(.06+.25*v.s/300+.014*sin(phase*24+i))
 c.beginPath();c.moveTo(X-r*.48,Y);c.lineTo(X+r*.48,Y);c.lineTo(X,Y+len);c.fillStyle=grad(Y,len,'#68fbffab','#2191ff00');c.fill()
 }else if(kind==='gt'&&v.s>v.target+4){
 c.shadowBlur=w*.05;c.shadowColor='#ff2700';line(u*w*.22,-w*.245,u*w*.4,-w*.245,max(1,w*.011),'#ff563d');c.shadowBlur=0
 }
 if(l===2&&blink&&sin(phase*6)>0){c.shadowColor='#ffb43c';c.shadowBlur=w*.06;oval(u*w*.36,-w*.18,w*.025,w*.014,'#ffc45a');c.shadowBlur=0}
 if(h.cpu>=limits[0]&&v.s&&kind==='jet'){
 let X=u*w*.12
 for(let j=0;j<5;j++)oval(X,-w*.07+j*w*.021,w*(.025-.004*j),w*.023,j<2?'#fff5a7':'#ff882496')
 }
 }
 if(l===2||h.mem>=limits[1])for(let j=0;j<14;j++){
 let t=(phase*.75+j/14)%1;c.globalAlpha=(1-t)**2*.48;let sx=w*(.12+.22*t+.08*sin(j*24)),sy=w*(-.13-t*.66),r=w*(.055+.12*t);let smoke=c.createRadialGradient(sx,sy,0,sx,sy,r);smoke.addColorStop(0,l===2?'#20232b':'#e1e8ec');smoke.addColorStop(1,'#aab0b000');oval(sx,sy,r,r,smoke)
 }
 c.globalAlpha=1
 let fs=min(14,max(7,w*.145)),bw=min(limit,w*1.72),by=-w*.51-fs*.86
 if(tag&&(labels||sel||l)){
 box(-bw/2,by-fs*.76,bw,fs*1.52,sel?'#f1fbff':'#050d1fef');box(-bw/2,by-fs*.76,3,fs*1.52,col)
 text(h.host+'   '+(l===3?'PIT':!v.target?'STOP':round(v.s)),0,by,fs,sel?'#061123':'#effaff',bw-9)
 }
 c.restore();hits.push([x,y+by/2,tag?max(w,bw):w,-by+fs,h.host])
}
function circuit(arr,v){
 box(0,0,W,H,grad(0,H,'#152b49','#050d18'))
 for(let i=0;i<W;i+=32)line(i,0,i,H,1,'#96dafa0e')
 for(let i=0;i<H;i+=32)line(0,i,W,i,1,'#96dafa0e')
 let x=W/2,y=(H-20)/2,rx=W*.39,ry=max(25,(H-290)*.42)
 for(let [w,col] of [[50,'#52dbed'],[47,'#202e43'],[1,'#99ccdc']]){
 c.beginPath()
 if(route){
 for(let i=0;i<=320;i++){const [u,v]=route.point(i*5);c.lineTo(x+u*rx/64,y+v*ry/43)}
 c.closePath()
 }else c.ellipse(x,y,rx,ry,0,0,PI*2);c.strokeStyle=col;c.lineWidth=w;c.stroke()
 }
 text(v.h.host,x,y-15,17,'white',W*.48);text('LAP '+(1+floor(v.d/1600))+'   /   '+round(v.s)+' KM/H',x,y+12,14,paint[v.l])
 arr.sort((a,b)=>(a===v)-(b===v)).forEach(a=>{
 let t=a.d/1600*PI*2,r=(a.i%3-1)*13,X=x+(rx+r)*sin(t),Y=y-(ry+r)*cos(t)
 if(route){
 const [u,z]=route.point(a.d),[u1,z1]=route.point(a.d+4)
 let dx=(u1-u)*rx/64,dy=(z1-z)*ry/43,n=Math.hypot(dx,dy)||1
 X=x+u*rx/64-r*dy/n;Y=y+z*ry/43+r*dx/n
 }
 oval(X,Y,10,10,a===v?'white':'#020b16');oval(X,Y,8,8,paint[a.l]);text(a.i+1,X,Y,10,'black')
 hits.push([X,Y,22,22,a.h.host])
 })
}
function draw(){
 if(boardOpen)return
 if(race){raceFrame(0);return}
 let arr=[...fleet.values()],v=fleet.get(selected);if(!v||!W||!H)return
 hits=[]
 turn=route?motion*route.bend(road):motion*(.74*sin(road*.012)+.26*sin(road*.024+.6))
 let hz=max(105,H*((mode===0?.285:.424)+motion*(route?.052*route.hill(road):.037*sin(road*.017)+.022*sin(road*.029))))

 $('focus').textContent=(tour?'● ON AIR   /   ':'')+['PACK','CIRCUIT','CHASE','COCKPIT'][mode]+'   /   #'+(v.i+1)+' '+selected+'   ·   '+round(v.s)+' km/h   ·   LAP '+(floor(v.d/1600)+1)
 if(mode===1)return circuit(arr,v)
 if(mode===0){
 packCars(arr,hz)
 }else{
 const lens=tour?lensFor(v.s,0,mode===3?2:0):null
 const proj=highway(hz,4,lens)
 arr.map(a=>[a,(a.d-v.d+1600000)%1600]).filter(([a,d])=>a!==v&&d<160&&d>6).sort((a,b)=>b[1]-a[1]).forEach(([a,d])=>{
 let t=28/(28+d),b=proj(lens?lens.depth/(lens.depth/.74+d):t*(H-hz-120)/(H-hz))
 car(a,b.x+[-.74,-.26,.26,.74][a.i%4]*b.r,b.y,lens?b.r*.29:W*.19*t,W*.23*t,true)
 })
 if(mode===2)car(v,W*(.5-turn*.046),H-141+motion*sin(v.d*.18)*2,min(W*.265,max(20,(H-hz-135)*1.38)),W*.65,false)
 else{
 oval(W/2,H,W*.84,H*.35,'#080c15');oval(W/2,H,W*.45,H*.33,'#213453');oval(W/2,H,W*.44,H*.32,'#080f19')
 let r=min(W*.21,H*.23)
 c.beginPath();c.arc(W/2,H-75,r,PI,2*PI);c.lineWidth=20;c.strokeStyle='#02050b';c.stroke()
 for(let i=0;i<45;i++){let t=PI*(1+i/44);line(W/2+cos(t)*r*.79,H-75+sin(t)*r*.79,W/2+cos(t)*r*.86,H-75+sin(t)*r*.86,3,i<v.s*.15?paint[v.l]:'#24334a')}
 }
 if(lens)speedLight(lens,hz)
 if(mode===2)raceHUD(arr,v);else text(round(v.s)+' KM/H',W/2,H-119,21,paint[v.l])
 }
}
function loop(now){
 const dt=min(.1,(now-last)/1000);last=now;phase+=dt;delta=dt
 if(!$('launch').hidden){requestAnimationFrame(loop);return}
 if(playing&&(age+=dt*parseFloat($('speed').value))>=3){age=0;idx=(idx+1)%frames.length;update()}
 if(tour&&(elapsed+=dt)>8)broadcast()
 for(let a of fleet.values()){a.s+=cl(a.target-a.s,-65*dt,38*dt);a.d+=dt*a.s/3.6}
 road+=dt*motion*1.04*(mode<2?Math.max(...[...fleet.values()].map(a=>a.s)):fleet.get(selected).s)/3.6
 if(race)raceFrame(dt);else draw();requestAnimationFrame(loop)
}
$('wall').onclick=()=>$('wall').classList.toggle('active',document.body.classList.toggle('wall'))
$('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{alert('全画面表示にはブラウザの F11 をお使いください')}}
function showAlert(msg){wire.signal(msg);if(msg){healthySince=null;if(race)leaveRace(null,true)}$('notice').textContent=msg;$('notice').hidden=!msg;liveStatus()}
let job=0,pollTimer,failed='',freshTime=0,period=locked?Number(args.get("seconds"))||5:15
function freshness(){
 if(!live)return
 let delta=Date.now()-freshTime
 const text=failed||(delta>max(90000,3000*period)?'データ更新停止の可能性　最終データ '+cur().time:delta< -60000?'データ時刻が未来です。時計を確認してください':'')
 showAlert(text);$('source').style.color=text?paint[2]:paint[0]
}
function disconnect(){
 bridge=false;job++;clearTimeout(pollTimer);if(live){live=false;source='監視停止';playing=false;update()}
 $('source').style.color='';$('connect').disabled=location.protocol==='file:';showAlert('')
}
function install(data,name,at,run=false){
 $('grade').value=$('findHost').value=''
 if(race)leaveRace()
 wire.reset()
 frames=data;idx=at;source=name;playing=run;age=0;overview()
 selected=ranked()[0].host;$('search').value='';analyze();update();$('inc').click()
}
function ingest(data){
   const ts=Date.parse(data.at(-1).time)
   if(ts>Date.now()+60000)throw Error('未来のデータです。時計を確認してください')
   if(live&&ts<freshTime)throw Error('受信時刻が以前のデータに戻りました')
   const stable=live&&data.at(-1).g.size===cur().g.size&&all().every(h=>data.at(-1).g.has(h.host))
   if(live&&!stable){
    let missing=all().filter(h=>!data.at(-1).g.has(h.host)).map(h=>h.host)
    throw Error(missing.length?'ホスト欠落 '+missing.join(' / '):'構成変更を検出。確認後に監視を再開してください')
   }
   failed='';freshTime=ts;stamp=Date.now()
   if(stable){
    const order=all().map(h=>h.host)
    const merge=new Map(frames.map(f=>[Date.parse(f.time),f]))
    for(let f of data)merge.set(Date.parse(f.time),{time:f.time,g:new Map(order.map(n=>[n,f.g.get(n)]))})
    frames=[...merge.values()].sort((a,b)=>Date.parse(a.time)-Date.parse(b.time)).slice(-1440)
    idx=frames.length-1;analyze();update()
   }else{live=true;const resume=tour;install(data,'監視中',data.length-1);if(resume)$('tour').click();$('config').close();$('launch').hidden=true}
   freshness()

}
let bridge=false, muted=false
window.chrome?.webview?.addEventListener('message',e=>{
 if(muted)return
 if(!e.data){$('waiting').textContent=kindName+'　／　取得失敗。'+(nativeMode==='Manual'?'ファイルを確認して再起動してください。':'再試行中です。CSV の場所とアクセス権を確認してください。');failed='WebView2  CSV を読み込めません。取得元を確認してください';showAlert(failed);return}
 if(typeof e.data!=='string')return
 try{
 if(nativeMode==='Manual'){
    const snapshot=parse(e.data)
    install(snapshot,'CSV 再生',snapshot.length-1)
    $('waiting').hidden=true
    return
 }
 const data=parse(e.data,true)
 if(!bridge){disconnect();bridge=true}
 ingest(data);$('waiting').hidden=true
 }catch(err){$('waiting').textContent='CSV 読込失敗　'+err.message;failed='WebView2 受信失敗 '+err.message;showAlert(failed)}
})
async function monitor(){
 $('error').textContent=''
 let url
 try{url=new URL($('url').value,location.href);if(!['http:','https:'].includes(url.protocol)||url.origin!==location.origin||url.username||url.password)throw Error()}catch{$('error').textContent='監視は社内 Web サーバーで開き、同一配信元の URL を指定してください。';return}
 muted=true;disconnect();period=+$('interval').value;const token=job,delay=period*1000
 $('connect').disabled=true;$('disconnect').disabled=false;$('error').textContent='CSV を取得中…'
 async function poll(){
  try{
   const res=await fetch(url,{cache:'no-store',mode:'same-origin',redirect:'error',signal:AbortSignal.timeout(10000)})
   if(!res.ok)throw Error('HTTP '+res.status)
   const data=parse(await res.text(),true);if(token!==job)return
   ingest(data);$('error').textContent=''
  }catch(e){
   if(token!==job)return
   if(!live){$('error').textContent='監視未接続　'+e.message+'　／　再試行中（現在は '+source+'）';showAlert($('error').textContent);pollTimer=setTimeout(poll,delay);return}
   failed='取得失敗・最終成功時の表示を保持　'+e.message;freshness()
  }
  if(token===job)pollTimer=setTimeout(poll,delay)
 }
 poll()
}
$('connect').onclick=monitor;$('disconnect').onclick=()=>{muted=true;disconnect();openPanel('Data')}
$('settings').onclick=()=>{
 ;['cpu','mem','lag'].forEach((key,i)=>$(key).value=limits[i])
 $('blink').checked=blink
 openPanel(locked?'Alert':'Data')
 $('config').showModal()
}
$('close').onclick=()=>$('config').close()
$('apply').onclick=()=>{
 let inputs=['cpu','mem','lag'].map($)
 if(inputs.some(a=>!a.value||!a.checkValidity())){$('error').textContent='しきい値の範囲を確認してください';return}
 limits=inputs.map(a=>+a.value);blink=$('blink').checked
 try{localStorage.setItem(prefKey,JSON.stringify({values:limits,blink}))}catch{
 analyze();update();$('error').textContent='この画面に適用しました。ブラウザの保存領域が利用できないため次回は再設定が必要です。';return}
 analyze();update();$('config').close()
}
$('file').onchange=async e=>{
 const file=e.target.files[0];if(!file)return
 try{const data=parse(await file.text());muted=true;disconnect();install(data,'CSV 再生',data.length-1);$('config').close()}catch(err){if(!$('config').open)$('settings').click();openPanel('Data');$('error').textContent=err.message}
 e.target.value=''
}
$('demo').onclick=()=>{muted=true;disconnect();install(parse(seed),'デモ再生',39,blink);$('config').close()}
$('loadOnce').onclick=()=>$('file').click()
$('useSample').onclick=()=>$('demo').click()
$('loadWeb').onclick=()=>{
 $('settings').click()
 $('url').focus()
 if(location.protocol==='file:')$('error').textContent='HTTP 監視には nginx 等から HTML と CSV を同じ配信元で開いてください。'
}
if(nativeMode==='Demo'){$('loadWeb').hidden=true;$('launch').hidden=false}
if(location.protocol==='file:'){
 $('connect').disabled=true
 $('loadWeb').textContent='HTTP 監視の使い方'
 $('url').disabled=$('interval').disabled=true
}
function download(s,name){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff',s],{type:'text/csv;charset=utf-8'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)
}
$('example').onclick=()=>download(seed,'system.csv')
$('export').onclick=()=>{
 let withFailures=all().some(h=>h.failures!=null)
 const cell=s=>typeof s==='string'&&/^[=+@-]/.test(s)?"'"+s:s
 download([header+',mbps,status'+(withFailures?',failures':''),...all().map(h=>[cur().time,h.host,h.parent,h.cpu,h.mem,h.q,h.lag,h.err,h.mb,h.status,...(withFailures?[h.failures]:[])].map(cell).join(','))].join('\r\n'),'snapshot.csv')
}
/*RACE_JS*/
const panelIds=['Data','Alert','Race','Help']
function openPanel(which){
 for(const key of panelIds){
  $('panel'+key).hidden=key!==which
  $('tab'+key).classList.toggle('active',key===which)
  $('tab'+key).setAttribute('aria-pressed',String(key===which))
 }
 $('error').textContent=''
 $('dataStatus').textContent=sourceLabel()+'　／　'+all().length+' 台'+(live?'　／　'+period+' 秒周期':'　／　自動取得なし')
 if(!locked&&location.protocol==='file:'){
 $('hostGuide').hidden=false
 $('hostGuide').textContent='ローカル起動中です。CSV は手動で開けます。定期監視には HTML と CSV を同じ Web サーバーから配信してください。'
 }
 if(locked){
  $('hostGuide').hidden=false
  $('hostGuide').textContent=kindName==='外部 CSV'&&args.get('input')===null?'Windows が live.csv を読み込みます。保存先は %LOCALAPPDATA% の ServerRacer フォルダです。':'取得方法は Windows 側で設定します。起動時に Shift を押しておくと、今回だけ取得方法を選べます。監視対象や既定値は targets.json を編集し、再起動してください。'
 }
}
for(const key of panelIds)$('tab'+key).onclick=()=>openPanel(key)
function sourceLabel(){
 if(live)return (kindName||'HTTP CSV')+' ・ '+($('notice').hidden?'監視中':'要確認')
 if(source==='デモ再生')return 'デモ ・ 監視なし'
 if(source==='監視停止')return '監視停止'
 return source+' ・ 監視なし'
}
function liveStatus(){
 $('timeline').hidden=live
 $('liveBar').hidden=!live
 $('disconnect').disabled=locked||location.protocol==='file:'||!live&&!$('connect').disabled
 $('inputState').textContent=$('source').textContent=sourceLabel()
 const choice=$('runMode').selectedIndex
 const n=all().length
 const blocked=live&&(all().some(h=>level(h)%3)||!$('notice').hidden)
 $('modeHint').textContent=choice===2?(blocked?'警告・障害または取得エラーがあるため、レースを開始できません。':n+' 台で自動走行'+(n>raceLimit?' ・ '+Math.ceil(n/raceLimit)+' 組で交代':'')+'。速度と順位は演出です。'):choice===3?'数値と判定理由を確認し、選んだ車両を追跡できます。':choice===1?'全景と追跡を自動で切り替えます。':'監視対象 '+n+' 台を一覧で表示します。'
 $('startRace').disabled=choice===2&&!!blocked
 if(!live)return
 const levels=all().map(level),bad=levels.filter(v=>v===2).length,warn=levels.filter(v=>v===1).length
 const maintenance=levels.filter(v=>v===3).length
 const issue=!$('notice').hidden
 $('health').textContent=issue?'更新を確認':bad||warn?'障害 '+bad+' 台 ・ 警告 '+warn+' 台':maintenance?'整備 '+maintenance+' 台':'全 '+levels.length+' 台 正常'
 $('health').style.color=issue||bad?paint[2]:warn?paint[1]:maintenance?paint[3]:paint[0]
 $('sample').textContent='データ '+new Date(freshTime).toLocaleTimeString('ja-JP')+'　／　'+period+' 秒周期'
 $('nextIssue').disabled=!(bad+warn)
 $('nextIssue').textContent=bad+warn>1?'次の異常を追跡':'異常を追跡'
}
function followHost(host){
 if(boardOpen)showBoard(false)
 document.body.classList.remove('wall');$('wall').classList.remove('active')
 choose(host);switchTo(2)
 $('detail').parentElement?.scrollTo?.(0,0)
}
$('nextIssue').onclick=()=>{
 const bad=ranked().filter(h=>level(h)%3)
 if(!bad.length)return
 $('search').value='';$('inc').click()
 let at=bad.findIndex(h=>h.host===selected)
 followHost(bad[mode===2?(at+1)%bad.length:0].host)
}
$('backPack').onclick=()=>{stopTour();switchTo(0)}
$('search').oninput=()=>{if($('search').value&&tab===0)$('all').click();list()}
$('search').onkeydown=e=>{
 if(e.key==='Enter'){
 const item=$('items').querySelector('button')
 if(item){item.click();followHost(selected);$('search').blur()}
 }
 if(e.key==='Escape'){$('search').value='';list();$('search').blur();e.stopPropagation()}
}
function selectDisplay(n){
 $('runMode').selectedIndex=n
 for(let i=0;i<4;i++){
  $('drive'+i).classList.toggle('active',i===n)
  $('drive'+i).setAttribute('aria-pressed',String(i===n))
 }
 $('startRace').textContent=['全車を表示','自動中継を開始','レースを開始','一覧を表示'][n]+' →'
 liveStatus()
}
for(let n=0;n<4;n++)$('drive'+n).onclick=()=>selectDisplay(n)
let initialBoard=false
try{initialBoard=localStorage.getItem('sr.listing')==='1'}catch{}
selectDisplay(initialBoard?3:0)
const openGarage=$('garage').onclick
$('garage').onclick=()=>{openGarage();selectDisplay(boardOpen?3:tour?1:0)}
const prefKey='sr.rules'
try{
 const pref=JSON.parse(localStorage.getItem(prefKey))
 if(pref&&Array.isArray(pref.values)&&pref.values.length===3&&pref.values.every((v,i)=>Number.isInteger(v)&&v>=1&&(i===2||v<=100))){
 limits=pref.values
 ;['cpu','mem','lag'].forEach((key,i)=>$(key).value=limits[i])
 blink=$('blink').checked=!!pref.blink
 }
}catch{}
$('notice').setAttribute('aria-live','polite')

analyze();update();resize();new ResizeObserver(resize).observe(canvas)
setInterval(()=>{freshness();watchRace()},1000);requestAnimationFrame(loop)

if(bundled&&!nativeMode){
 try{let bytes=Uint8Array.from(atob(bundled),x=>x.charCodeAt(0)),d=parse(new TextDecoder().decode(bytes));install(d,'組込 CSV',d.length-1);draw()}
 catch(e){showAlert('組込データの読み込み失敗　'+e.message)}
}
const flags=new URLSearchParams(location.search)
if(flags.get('list')==='1')$('launch').hidden=true
if((initialBoard||flags.get('list')==='1')&&!flags.has('tour')&&!flags.has('wall'))showBoard(true,false)
if(flags.get('wall')==='1')$('wall').click()
if(flags.get('tour')==='1')$('tour').click()
if(!locked&&flags.get('live')==='1'){
 playing=false;update();monitor()
}
window.addEventListener('keydown',e=>{
 if(locked&&!$('waiting').hidden)return
 if($('wireLog').open)return
 if(race){if(e.code==='Escape')leaveRace();return}
 if($('config').open)return
 if(boardOpen&&$('launch').hidden){if(e.key==='Escape'&&e.target.tagName!=='INPUT')showBoard(false);return}
 if(e.key==='Escape'){if(!$('launch').hidden)$('launch').hidden=true;else $('backPack').click();return}
 if(e.key==='/'&&$('launch').hidden&&!['INPUT','SELECT'].includes(e.target.tagName)){
 e.preventDefault();document.body.classList.remove('wall');$('wall').classList.remove('active');$('all').click();$('search').focus();return}
 if(e.code==='Space'&&e.target.tagName==='BUTTON')return
 if(!$('launch').hidden||['INPUT','SELECT'].includes(e.target.tagName)||e.ctrlKey||e.metaKey||e.altKey)return
 let id={Space:'play',KeyR:'reset',KeyT:'tour',KeyF:'full',KeyW:'wall',KeyN:'names'}[e.code]
 if(id){e.preventDefault();if(!e.repeat)$(id).click()}
})
