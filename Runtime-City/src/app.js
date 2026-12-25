'use strict'
const $=id=>document.getElementById(id),seed=$('seed').textContent,canvas=$('view'),c=canvas.getContext('2d',{alpha:false})
const {sin,cos,PI,max,min,abs,floor,round}=Math,cl=(x,a,b)=>max(a,min(b,x)),rnd=x=>Math.abs(sin(x*33.71+4)*13258.1)%1
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
let limits=[85,90,200]
const args=new URLSearchParams(location.hash.slice(1))
const nativeMode=window.chrome?.webview?(args.get('input')||'File'):null
const locked=['Temporal','Nomad','File','Http','Manual'].includes(nativeMode)
const kindName={Temporal:'Temporal',Nomad:'Nomad',File:'外部 CSV',Http:'HTTP CSV',Manual:'手動 CSV',Demo:'デモ'}[nativeMode]
if(locked){
 $('waiting').hidden=false
 $('waiting').textContent=kindName+'　／　初回データ待機中'
 $('imports').hidden=true
}
const paint=['#45e7c1','#ffbc52','#ff526c','#a69bff'],state=['正常','警告','障害','整備'],num=x=>x.toLocaleString('ja-JP',{maximumFractionDigits:1})
const icon=d=>'<svg width="17" height="17" viewBox="0 0 24 24" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7" fill="none"><path d="'+d+'"/></svg>'
for(let [id,d] of Object.entries({full:'M8 4H4V8 M16 4H20V8 M20 16V20H16 M8 20H4V16',wall:'M3 4H21V20H3Z M15 4V20',tour:'M21 11a9 9 0 1 1-4-7L21 8M21 2V8H15 M10 9L15 12 10 15Z',settings:'M3 7H7M11 7H21M3 17H13M17 17H21M7 4V10H11V4ZM13 14V20H17V14Z',export:'M12 3V15M7 10L12 15 17 10M4 16V21H20V16'})){$(id).innerHTML=icon(d)+$(id).innerHTML;$(id).setAttribute('aria-label',$(id).title||$(id).textContent)}
let blink=!matchMedia('(prefers-reduced-motion: reduce)').matches
$('blink').checked=blink
const header='time,host,parent,cpu,memory,queue,latency,errors'
const workLabels={Active:'実行中',Recent:'直近に完了',None:'実行の観測なし',Partial:'一部未取得',Off:'照会なし'}
let workStyle='both',lastWorkFrame=null
const recentAt=new Map()
try{workStyle=localStorage.getItem('work.v3')||'both'}catch{}
$('workMode').value=workStyle
$('workMode').onchange=()=>{
 workStyle=$('workMode').value
 try{localStorage.setItem('work.v3',workStyle)}catch{}
}
function sampleWork(){
 let f=cur()
 if(f===lastWorkFrame)return
 const prev=lastWorkFrame
 lastWorkFrame=f
 for(const h of f.g.values()){
  if(h.temp?.execution==='Recent'){
   if(prev?.g.get(h.host)?.temp?.execution!=='Recent')recentAt.set(h.host,Date.now())
  }else recentAt.delete(h.host)
 }
 const workers=[...f.g.values()].filter(h=>h.temp)
 $('workMode').hidden=!workers.length
 $('workCount').hidden=!workers.length
 const congested=new Set(workers.filter(h=>['High','Critical'].includes(h.temp.pressure)).map(h=>h.temp.bucket))
 $('workCount').textContent='実行中 '+workers.filter(h=>activity(h.temp)==='RUNNING').length+' 枠'+(congested.size?' ・ BUSY '+congested.size+' 系統':'')+(workers.some(h=>h.temp.execution==='Partial')?' ・ 一部未取得':workers.every(h=>h.temp.execution==='Off')?' ・ 照会なし':'')
}
function work(h){
 if(!h||workStyle==='off'||!h.temp||level(h)===2||source==='監視停止'||!$('notice').hidden)return 0
 if(live&&Date.now()-freshTime>Math.max(12000,period*2200))return 0
 if(activity(h.temp)==='RUNNING')return 1
 if(h.temp.state!=='Running')return 0
 return h.temp.execution==='Recent'&&Date.now()-(recentAt.get(h.host)||0)<1450?2:0
}
function energy(size,seed,mode,city,host){
 const t=blink?phase:0,fire=mode===1&&workStyle!=='prism',prism=workStyle!=='jet'||mode===2
 c.save();c.scale(size,size);c.globalCompositeOperation='lighter'
 const cy=city?0:-.23
 if(mode===2){
  const u=blink?Math.min(1,(Date.now()-recentAt.get(host.host))/1450):.4
  const scale=(city?.34:.53)*(1+.34*(1-(1-u)**3))
  c.globalAlpha=1-u*u
  c.lineWidth=.022;c.strokeStyle='#79ffda';c.shadowColor='#15edb8';c.shadowBlur=size*.055
  c.beginPath();c.ellipse(0,cy,scale,scale*.46,0,0,2*PI);c.stroke()
  c.translate(0,city?-.34:-.58)
  c.globalCompositeOperation='source-over';c.fillStyle='#073738';c.beginPath();c.arc(0,0,.112,0,PI*2);c.fill()
  c.lineCap='round';c.lineJoin='round';c.lineWidth=.029;c.strokeStyle='#94ffe0'
  c.beginPath();c.moveTo(-.056,0);c.lineTo(-.014,.041);c.lineTo(.057,-.043);c.stroke()
  c.restore();return
 }
 if(workStyle==='quiet'){
  c.strokeStyle='#7ffaff';c.lineWidth=.025
  c.beginPath();c.ellipse(0,cy,city?.34:.56,city?.17:.26,0,2*PI);c.stroke()
  c.restore();return
 }
 if(fire&&city){
  const beam=c.createLinearGradient(0,0,0,-.79)
  beam.addColorStop(0,'#c4ffff');beam.addColorStop(.23,'#22caffbb');beam.addColorStop(1,'#2170ff00')
  c.fillStyle=beam;c.fillRect(-.08,-.79,.16,.79);c.fillRect(-.016,-.79,.032,.79)
  for(let j=0;j<3;j++){
   const a=(j/3+t*.72+seed)%1
   c.globalAlpha=1-a;c.strokeStyle='#78ffff';c.lineWidth=.014
   c.beginPath();c.ellipse(0,-.55*a,.17+.13*a,.05+.035*a,0,0,2*PI);c.stroke()
  }
  c.globalAlpha=1
 }
 if(fire&&!city){
  for(const u of [-1,1]){
   c.save();c.translate(u*(city?.09:.14),city?0:-.115)
   if(city)c.rotate(Math.PI)
   const len=(city?.57:.365)+.04*sin(t*19+u+seed)+.024*cos(t*37+seed)
   const flame=c.createLinearGradient(0,0,0,len)
   flame.addColorStop(0,'#fff8ae');flame.addColorStop(.19,'#ff9b18');flame.addColorStop(.49,'#ff2a00');flame.addColorStop(1,'#f5002700')
   c.shadowColor='#ff2500';c.shadowBlur=size*.065;c.fillStyle=flame
   c.beginPath();c.moveTo(-.068,0);c.quadraticCurveTo(-.035,len*.8,.016*u,len);c.quadraticCurveTo(.052,len*.5,.068,0);c.fill()
   c.fillStyle='#fff7c4';c.beginPath();c.ellipse(0,.025,.034,.077,0,0,PI*2);c.fill();c.restore()
  }
 }
 if(fire&&blink&&size>38){
  c.save()
  for(let j=0;j<10;j++){
   const u=(t*(city?.78:1.65)+j*.31+seed*.07)%1,side=j%2?1:-1
   const x=side*(city?.13+.08*sin(j+u*4):.14+.055*sin(j+u*3)),y=city?-.76*u:.04+.42*u
   c.globalAlpha=(1-u)*.88;c.fillStyle=city?'#95faff':'#ffba53'
   c.fillRect(x,y,.012,(city?-1:1)*(.022+.039*u))
  }
  c.restore()
 }
 if(prism){
  c.lineWidth=.014;c.shadowBlur=size*.035
  for(let i=0;i<14;i++){
   const a=i*PI/7+t*1.9+seed
   c.strokeStyle=c.shadowColor='hsl('+i*25+' 95% 59%)'
   c.beginPath();c.ellipse(0,cy,city?.31:.545,city?.17:.245,0,a,a+.34);c.stroke()
   if(i%2)continue
   const r=.019+.029*(1+sin(i+t*6))*.5,x=cos(a)*(city?.38:.58),y=cy+sin(a)*(city?.28:.30)
   c.fillStyle='#fff';c.beginPath()
   for(let j=0;j<8;j++){let d=j%2?r*.26:r;c.lineTo(x+cos(j*PI/4)*d,y+sin(j*PI/4)*d*1.35)}
   c.closePath();c.fill()
  }
 }
 c.restore()
}

const temporalHeader='time,namespace,queue,type,slot,identity,lastAccess,rate,backlog,minimum,missing,state,pressure'
const pulse={Running:'ポーリング確認',Late:'更新遅延',Missing:'未検出',Lost:'連続未検出',Stale:'長時間更新なし',Unknown:'時刻不明'}
const loadName={Normal:'通常',High:'滞留',Critical:'大量滞留',Unknown:'件数不明'}
const qPalette=['#ff667a','#54bafa','#fbc34d','#ba90ff','#37ecd2','#bdee62','#ff93da','#c3d2ef']
// Poll and execution evidence are independent of queue pressure.
function activity(t){
 if(t.state==='Lost')return 'OFFLINE'
 if(t.state==='Missing')return 'UNKNOWN'
 if(t.execution==='Active')return 'RUNNING'
 if(t.state!=='Running'||t.execution==='Partial'||t.execution==='Off')return 'UNKNOWN'
 return 'IDLE'
}
const busy=t=>t.pressure==='High'||t.pressure==='Critical'
const slotLabel=t=>activity(t)+(busy(t)?' + BUSY':'')
const slotInfo={IDLE:'待機相当',RUNNING:'実行を確認',UNKNOWN:'状況未確認',OFFLINE:'連続未検出'}
function workload(g){
 const workers=[...g.values()].filter(h=>h.temp)
 const count=key=>workers.filter(h=>activity(h.temp)===key).length
 return '待機 '+count('IDLE')+' ・ 実行 '+count('RUNNING')+' ・ 不明 '+count('UNKNOWN')+' ・ 未検出 '+count('OFFLINE')
}
function parseTemporal(lines,live,extended=false){
 const keys=(extended?temporalHeader+',execution':temporalHeader).split(','),framesByTime=new Map(),ids=new Set(),queues=new Map()
 let ns
 const natural=s=>/^\d+$/.test(s)&&Number.isSafeInteger(+s)
 const date=s=>/^\d{4}-\d\d-\d\dT.*(Z|[+-]\d\d:\d\d)$/.test(s)&&Number.isFinite(Date.parse(s))
 for(let line of lines){
  if(!line.trim())continue
  const fields=readFields(line)
  if(fields.length!==keys.length)throw Error('Temporal CSV の列数が不正です')
  const t=Object.fromEntries(keys.map((k,i)=>[k,fields[i]]))
  if(!extended)t.execution='Off'
  if(!Object.hasOwn(workLabels,t.execution))throw Error('実行状態の列を確認してください')
  ns??=t.namespace
  if(!ns||ns!==t.namespace||!t.queue||!['Workflow','Activity'].includes(t.type)||!natural(t.slot)||+t.slot<1||
     !natural(t.minimum)||+t.minimum<1||+t.minimum>64||!natural(t.missing)||!Object.hasOwn(pulse,t.state)||!Object.hasOwn(loadName,t.pressure)||
     (t.backlog!==''&&!natural(t.backlog))||(t.backlog==='')!==(t.pressure==='Unknown')||!date(t.time)||t.lastAccess&&!date(t.lastAccess)||
     t.rate!==''&&!Number.isFinite(+t.rate)||(!t.identity||+t.missing>0)!==['Missing','Lost'].includes(t.state))throw Error('Temporal CSV の項目が不正です')
  if(!queues.has(t.queue))queues.set(t.queue,queues.size)
  t.index=queues.get(t.queue);t.bucket=t.queue+' / '+t.type
  const host=t.queue+' '+t.type[0]+Number(t.slot)
  ids.add(host)
  if(!framesByTime.has(t.time))framesByTime.set(t.time,new Map())
  const g=framesByTime.get(t.time)
  if(g.has(host)||ids.size>64||framesByTime.size>1440)throw Error('監視枠は重複なしで1～64件、最大1440時点です')
  const status=t.state!=='Running'||busy(t)?'warn':'up'
  g.set(host,{host,parent:'',temp:t,status,q:t.backlog===''?null:+t.backlog,cpu:null,mem:null,lag:null,mb:null,err:null,failures:null})
 }
 if(!ids.size)throw Error('Temporal データがありません')
 return [...framesByTime].map(([time,g])=>{
   if(g.size!==ids.size)throw Error('時系列内の監視枠を揃えてください')
   const buckets=new Map(),last=new Map()
   for(const h of g.values()){
    let t=h.temp
    if(!buckets.has(t.bucket))buckets.set(t.bucket,[])
    buckets.get(t.bucket).push(h)
    h.parent=last.get(t.queue)||'';last.set(t.queue,h.host)
   }
   for(const members of buckets.values()){
    const a=members[0].temp,seen=members.filter(h=>!Number(h.temp.missing))
    if(members.length<+a.minimum||members.some(h=>h.temp.minimum!==a.minimum||h.temp.backlog!==a.backlog||h.temp.pressure!==a.pressure)||
       new Set(seen.map(h=>h.temp.identity)).size!==seen.length)throw Error('キュー内の監視枠・最低数・滞留件数を確認してください')
    for(const h of members){h.temp.visible=seen.length;h.temp.active=members.filter(x=>x.temp.state==='Running').length}
   }
   return {time,g}
 }).sort((a,b)=>Date.parse(a.time)-Date.parse(b.time))
}
function tempReason(h){
 const t=h.temp
 return [activity(t)+' '+slotInfo[activity(t)],t.state==='Lost'?'':pulse[t.state],busy(t)?'BUSY':'',t.pressure!=='Normal'?loadName[t.pressure]:'',t.visible===0?'検出ゼロ':t.visible<+t.minimum?'最低数未満':''].filter(Boolean).join(' ・ ')
}
function tempSummary(){
 const data=frames.slice(max(0,idx-40),idx+1).map(f=>{
  const arr=[...f.g.values()],buckets=[...new Map(arr.map(h=>[h.temp.bucket,h])).values()]
  return [...['IDLE','RUNNING','UNKNOWN','OFFLINE'].map(key=>arr.filter(h=>activity(h.temp)===key).length),buckets.some(h=>h.q==null)?null:buckets.reduce((v,h)=>v+h.q,0)]
 })
 $('stats').innerHTML=['IDLE 待機相当','RUNNING 実行中','UNKNOWN 不明','OFFLINE 未検出','Backlog 概算'].map((name,i)=>{
   const color=['#93badb',paint[0],'#c3a6ff',paint[1],'#65c7ff'][i]
   const values=data.map(a=>a[i])
   return '<div class="stat"><div><small>'+name+'</small><div class="number" style="color:'+color+'">'+(values.at(-1)==null?'—':num(values.at(-1)))+'</div></div>'+spark(values,color)+'</div>'
 }).join('')
}
function tempDetail(h,rows){
 const t=h.temp,col=paint[level(h)],history=rows.slice(0,idx+1),prev=history.at(-2)
 const diff=prev?.q!=null&&h.q!=null?h.q-prev.q:null
 const age=t.lastAccess?round((Date.parse(t.time)-Date.parse(t.lastAccess))/1000):null
 const last=history.slice(0,-1).reverse().find(x=>x.temp.identity&&x.temp.identity!==t.identity)
 const info=[['処理（取得時）',workLabels[t.execution]],['種別',t.type],['名前空間',t.namespace],['検出 / 最低数',t.visible+' / '+t.minimum],['直近ポーリング',t.active+' 枠'],['連続未検出',t.missing+' 回'],['最終ポーリング',t.lastAccess?new Date(t.lastAccess).toLocaleString('ja-JP'):'—'],['経過（取得時）',age==null?'—':age+' 秒'],['Rate 設定値',t.rate||'—'],['前の Identity',last?.temp.identity||'—']]
 const chart=spark(history.map(x=>x.q),'#63cbff',300,54).replace('<svg ','<svg width="100%" height="100%" ')
 $('detail').innerHTML='<div class="over" style="color:'+qPalette[t.index%8]+'">TEMPORAL　 /　'+esc(t.type.toUpperCase())+'</div><div class="row"><h2 style="overflow-wrap:anywhere">'+esc(t.queue)+'</h2><b class="pill" style="color:'+col+'">'+esc(t.type[0]+t.slot)+'</b></div><div id="reason" style="color:'+col+'">'+esc(tempReason(h))+'</div><div class="event"><strong>'+esc(t.identity||'待機枠 ・ Worker 未検出')+'</strong><p>Backlog 概算　'+(h.q==null?'—':num(h.q))+(diff==null?'':'　前回比 '+(diff>0?'+':'')+num(diff))+'</p><div style="height:54px">'+chart+'</div></div><dl>'+info.map(([a,b])=>'<dt>'+a+'</dt><dd>'+esc(b)+'</dd>').join('')+'</dl>'
}
function tempCsv(){
 const cell=x=>'"'+String(x).replaceAll('"','""')+'"'
 const out=temporalHeader+',execution'
 return [out,...all().map(h=>out.split(',').map(k=>cell(h.temp[k])).join(','))].join('\r\n')
}

const taskColumns='status,exe,job,namespace,group,task,server,restarts,startedAt,finishedAt,lastEvent,lastEventMessage,allocationId,allocationName,jobVersion,desiredStatus,clientStatus,command'
const taskHeader='time,slot,'+taskColumns
const taskStates={Running:['up','稼働中'],Pending:['warn','起動待ち'],Unknown:['warn','状態不明'],Stopped:['maintenance','停止・完了'],Failed:['down','障害']}
function readFields(line){
 let out=[],v='',inside=false
 for(let i=0;i<line.length;i++){
  let ch=line[i]
  if(ch==='"'){
   if(inside&&line[i+1]==='"'){v+='"';i++}else inside=!inside
  }else if(ch===','&&!inside){out.push(v);v=''}else v+=ch
 }
 if(inside)throw Error('CSV の引用符が閉じていません')
 return [...out,v]
}
function parseTasks(lines,head,live){
 const simple=head===taskColumns
 if(simple&&live)throw Error('自動監視には time,slot 付きの Nomad CSV が必要です')
 const groups=new Map(),ids=new Map()
 for(const line of lines){
  if(!line.trim())continue
  const fields=readFields(line)
  if(fields.length!==head.split(',').length)throw Error('Nomad CSV の列数が不正です')
  const row=Object.fromEntries(head.split(',').map((k,i)=>[k,fields[i]]))
  const time=simple?'手動読込':row.time
  if(!time||live&&(!/^\d{4}-\d\d-\d\dT.*(Z|[+-]\d\d:\d\d)$/.test(time)||!Number.isFinite(Date.parse(time))))throw Error('測定時刻が不正です')
  if(!Object.hasOwn(taskStates,row.status)||!row.task||!row.exe||!/^\d+$/.test(row.restarts)||!Number.isSafeInteger(+row.restarts))throw Error('タスク名、状態または再起動回数を確認してください')
  const slot=simple?JSON.stringify([row.namespace,row.job,row.group,row.allocationId,row.task]):row.slot
  if(!slot)throw Error('タスク識別子が空です')
  let hash=2166136261
  for(let j=0;j<slot.length;j++)hash=Math.imul(hash^slot.charCodeAt(j),16777619)
  const host=row.exe.replace(/\.exe$/i,'').slice(0,24)+' · '+(hash>>>0).toString(36).padStart(7,'0').slice(-5)
  if(ids.has(host)&&ids.get(host)!==slot)throw Error('タスクの短縮名が重複しました。フィルタで対象を絞ってください')
  ids.set(host,slot)
  if(!groups.has(time))groups.set(time,new Map())
  let g=groups.get(time)
  if(g.has(host))throw Error('同じタスクの行が重複しています')
  g.set(host,{host,parent:'',cpu:null,mem:null,q:null,lag:null,err:null,mb:null,failures:null,status:taskStates[row.status][0],nomad:{...row,time,slot}})
 }
 if(!groups.size||groups.size>1440||ids.size>64)throw Error('対象は1～64タスク、最大1440時点です')
 const result=[...groups].map(([time,g])=>({time,g}))
 if(result.some(f=>f.g.size!==ids.size))throw Error('時系列内のタスク構成を統一してください')
 return live?result.sort((a,b)=>Date.parse(a.time)-Date.parse(b.time)):result
}
function taskDetail(h,rows){
 const t=h.nomad, l=level(h), col=paint[l]
 const info=[['サーバー',t.server],['ジョブ',t.job],['名前空間',t.namespace],['グループ',t.group],['タスク',t.task],['開始',t.startedAt],['終了',t.finishedAt],['割り当て',t.allocationName],['Allocation ID',t.allocationId],['ジョブ版',t.jobVersion],['要求 / 実際',t.desiredStatus+' / '+t.clientStatus],['コマンド',t.command]]
 const counts=rows.map(x=>+x.nomad.restarts)
 $('detail').innerHTML='<div class="over">NOMAD　/　RAW EXEC</div><div class="row"><h2>'+esc(t.exe)+'</h2><span class="pill" style="color:'+col+'">'+esc(t.status)+'</span></div><div id="reason" style="color:'+col+'">'+esc(taskStates[t.status][1])+'　・　再起動 '+num(+t.restarts)+' 回</div><div class="event"><strong>'+esc(t.lastEvent||'イベントなし')+'</strong><p>'+esc(t.lastEventMessage||'')+'</p></div><dl>'+info.slice(0,5).map(([k,v])=>'<dt>'+k+'</dt><dd>'+esc(v||'—')+'</dd>').join('')+'</dl><details '+(expanded?'open':'')+' id="moreTask"><summary>時刻・割り当て・コマンド</summary><dl>'+info.slice(5).map(([k,v])=>'<dt>'+k+'</dt><dd>'+esc(v||'—')+'</dd>').join('')+'</dl></details><small>再起動回数　／　'+rows.length+' 時点</small><div style="height:40px">'+spark(counts,col,300,40).replace('<svg ','<svg width="100%" height="100%" ')+'</div>'
 $('moreTask').ontoggle=e=>{if(e.target===$('moreTask'))expanded=e.target.open}
}
let expanded=false
function taskSummary(){
 const list=all()
 $('stats').innerHTML=[['Running','稼働中',paint[0]],['Pending','起動待ち',paint[1]],['Failed','障害',paint[2]],['Unknown','状態不明','#ff9954'],['Stopped','停止・完了',paint[3]]].map(([key,label,col])=>{
  const count=list.filter(h=>h.nomad.status===key).length
  const data=frames.slice(max(0,idx-40),idx+1).map(f=>[...f.g.values()].filter(h=>h.nomad.status===key).length)
  return '<div class="stat" title="'+key+'"><div><small>'+label+'</small><div class="number" style="color:'+col+'">'+count+'<small> 件</small></div></div>'+spark(data,col,110,40,list.length)+'</div>'
 }).join('')
}
function taskCsv(){
 const quote=x=>'"'+String(x??'').replaceAll('"','""')+'"'
 return [taskHeader,...all().map(h=>taskHeader.split(',').map(k=>quote(h.nomad[k])).join(','))].join('\r\n')
}

function parse(raw,live=false){
 if(!raw.trim()||raw.length>16000000)throw Error('CSV が空、または1,600万文字を超えています')
 let [head,...lines]=raw.replace(/^\uFEFF/,'').trim().split(/\r?\n/)
 if(head.startsWith('"'))head=readFields(head).join(',')
 if(head===temporalHeader+',execution')return parseTemporal(lines,live,true)
 if(head===temporalHeader)return parseTemporal(lines,live)
 if(head===taskHeader||head===taskColumns){
   const records=[]
   let acc=[],inside=false
   for(const line of lines){
    for(const ch of line)if(ch==='"')inside=!inside
    acc.push(line)
    if(!inside){records.push(acc.join(' '));acc=[]}
   }
   if(inside)throw Error('CSV の引用符が閉じていません')
   return parseTasks(records,head,live)
 }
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
 if(h.temp)return tempReason(h)
 if(h.nomad)return taskStates[h.nomad.status][1]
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
const level=h=>h.temp?(h.status==="down"?2:h.status==="warn"?1:0):h.nomad&&h.nomad.status==='Running'?0:h.status==='maintenance'?3:h.status==='offline'||h.status==='down'||h.err>0?2:reason(h)?1:0
function description(h){
 const parts=[reason(h)]
 if(h.failures>0)parts.push('連続失敗 '+h.failures+' 回')
 return parts.filter(Boolean).join(' ・ ')||'正常'
}
const bundled=$('bundle').textContent.trim()
let frames=parse(seed),idx=0,selected=[...frames[0].g.values()].find(h=>level(h)===2)?.host??frames[0].g.keys().next().value,tab=0,source='デモ再生',playing=!locked&&blink,live=false,labels=true,tour=false,tourStep=0,stamp=0,age=0,last=0,elapsed=0,phase=0
const cur=()=>frames[idx],all=()=>[...cur().g.values()],short=s=>s.includes('T')&&Number.isFinite(Date.parse(s))?new Date(s).toLocaleTimeString('ja-JP'):s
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
   if(n&&(l!==level(frames[n-1].g.get(h.host))||h.temp&&["identity","state","pressure"].some(k=>h.temp[k]!==frames[n-1].g.get(h.host).temp?.[k])||h.nomad&&["status","restarts","server","allocationId"].some(k=>h.nomad[k]!==frames[n-1].g.get(h.host).nomad?.[k])))changes.push({n,time,h,l})
  }
  if(count)v[3]=sum/count
  metrics.push(v)
 })
}
function summary(){
 if(all()[0].temp)return tempSummary()
 if(all()[0].nomad)return taskSummary()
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
 
 const h=cur().g.get(selected),l=level(h),col=paint[l],rows=frames.map(f=>f.g.get(selected))
 if(h.temp)return tempDetail(h,rows)
 if(h.nomad)return taskDetail(h,rows)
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
 let q=$('search').value.toLowerCase(),g=ranked(),bad=g.filter(h=>level(h)%3);
 $('inc').textContent='異常 '+bad.length
 let shown=tab===2?changes.filter(o=>o.n<=idx).reverse():(tab?g:bad).map(h=>({h,l:level(h)}))
 shown=shown.filter(({h})=>[h.host,h.temp?.identity,h.temp?.type,h.temp?.namespace,h.temp?slotLabel(h.temp):'',h.nomad?.server,h.nomad?.exe,h.nomad?.job,h.nomad?.task,h.nomad?.namespace,h.nomad?.allocationName].join(' ').toLowerCase().includes(q)).slice(0,120)
 $('items').innerHTML=shown.map(({h,n,time,l},k)=>'<button class="item '+(h.host===selected?'selected':'')+'" data-id="'+k+'"><i class="dot" style="color:'+paint[l]+'"></i><div><strong>'+'#'+(all().indexOf(h)+1)+' '+esc(h.host)+'</strong><small>'+esc(h.temp?tempReason(h)+" ・ "+(h.temp.identity||"空き枠"):h.nomad?description(h)+' ・ '+h.nomad.server+' ・ ↻'+h.nomad.restarts:time?state[l]+'　'+(reason(h)||'復旧'):reason(h)?description(h):h.cpu==null?description(h):'CPU '+num(h.cpu)+'%')+'</small></div><span class="push" style="color:'+paint[l]+'">'+esc(time?short(time):h.temp?"Q "+(h.q??"—"):h.nomad?h.nomad.status:measured(h.lag,' ms'))+'</span></button>').join('')||'<p style="padding:20px 0">該当する項目はありません</p>'
 if(!shown.length)$('items').innerHTML='<p style="padding:18px 0">'+(q?'一致するホストがありません':tab===2?'表示中の期間に状態の変化はありません':!$('notice').hidden?'データの更新状況を確認してください':'警告・障害はありません')+'</p>'
 $('items').onclick=e=>{let b=e.target.closest('button');if(!b)return;let o=shown[b.dataset.id];if(o.time&&!live)seek(o.n);choose(o.h.host)}
}
$('roster').onclick=()=>$('roster').hidden=true
// Session event logger. Monitoring samples and simulated race results are independent.
const wire=(()=>{
 const racing=false,storeKey=racing?'racer.wire':'city.wire'
 const entries=[],types=['状況','警告','障害','休止','復旧','取得異常','レース'],colors=['#82cdff','#ffbf5b','#ff7282','#ccbaff','#5eefd1','#ff8895','#dcfa55']
 let prior=null,issue='',paused=false,session=0,active=null,heat=null,latest=null,queue=[],until=0
 const el=$('wire'),dlg=$('wireLog'),tone=$('wireTone'),on=$('wireOn')
 try{const p=JSON.parse(localStorage.getItem(storeKey));if(p){on.checked=p.on!==false;tone.value=p.tone==='plain'?'plain':'show'}}catch{}
 function msg(e){return tone.value==='plain'?e.fact:e.story}
 function paintEntry(e){
  active=e
  if(!e)return
  el.style.setProperty('--air',colors[e.severity])
  $('wireType').textContent=e.source+' / '+types[e.severity]
  $('wireTime').textContent=e.clock
  $('wireText').textContent=msg(e)
  $('wireOpen').title=msg(e)+'　｜　履歴と設定'
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)$('wireText').animate?.([{opacity:.2,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:240})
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
 function open(){render();dlg.showModal()}
 $('wireSettings').onclick=$('wireOpen').onclick=open
 $('wireClose').onclick=()=>dlg.close()
 $('wireFilter').onchange=render
 tone.onchange=on.onchange=options
 $('wireSave').onclick=()=>{
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(render(),null,2)],{type:'application/json'}))
  a.download=(racing?'racer':'city')+'-events-'+Date.now()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)
 }
 options()
 const priority=[0,3,4,1,2,5,0]
 function send(batch){
  if(!batch.length)return
  const now=new Date()
  for(const e of batch){
   e.recordedAt=now.toISOString();e.session=session
   e.clock=e.sampleTime?short(e.sampleTime):now.toLocaleTimeString('ja-JP')
   e.label=types[e.severity]
   entries.unshift(e)
  }
  if(locked && nativeMode!=='Manual'){
   const monitorEvents=batch.filter(e=>e.source==='監視')
   if(monitorEvents.length)try{window.chrome?.webview?.postMessage?.({monitorEvents})}catch{ $('wireSettings').title='ログ送信失敗' }
  }
  if(entries.length>500)entries.length=500
  if(dlg.open)render()
  batch.sort((a,b)=>priority[b.severity]-priority[a.severity])
  if(batch[0].severity!==6)latest=batch[0]
  queue=batch.slice(1,4)
  paintEntry(batch[0])
 }
 setInterval(()=>{
  if(Date.now()<until)return
  if(queue.length){paintEntry(queue.shift());return}
  if(!prior||issue||!active||active.severity===6||Date.now()-until<11000||(!live&&!playing))return
  const levels=[...prior.levels.values()]
  const counts=[0,1,2,3].map(n=>levels.filter(x=>x===n).length)
  const fact=all()[0].temp?workload(prior.g):'全'+levels.length+'枠　正常 '+counts[0]+' ・ 警告 '+counts[1]+' ・ 障害 '+counts[2]+' ・ 停止 '+counts[3]
  const story=all()[0].temp?fact:prior.healthy?(racing?'全車、順調に走行中です。':'街の全施設が通常稼働中です。')+'　'+counts[0]+'枠を確認。':fact
  paintEntry(make(counts[2]?2:counts[1]?1:0,'summary','',fact,story,cur().time))
 },500)
 function make(severity,event,target,fact,story,time,src){
  return {severity,event,target,fact,story:story||fact,sampleTime:time||null,source:src||(live?'監視':source==='デモ再生'?'デモ':'再生'),origin:live?kindName||'HTTP CSV':source}
 }
 function reset(){prior=null;session++;queue=[];latest=null}
 function observe(){
  if(locked&&!live&&source==='デモ再生')return
  if(source==='監視停止'){if(!paused){paused=true;reset();send([make(0,'stop','','定期監視を停止しました。','',null,'操作')])}return}
  paused=false
  if(!live&&prior&&(idx<prior.index||idx>prior.index+1))reset()
  const frame=cur(),g=frame.g,time=frame.time,batch=[],buckets=new Map(),levels=new Map()
  const emit=(...args)=>batch.push(make(...args,time))
  let normal=0,bad=0,warn=0,off=0
  for(const h of g.values()){
   const l=level(h),t=h.temp,n=h.nomad,id=h.host
   levels.set(id,l)
   if(l===0)normal++;else if(l===1)warn++;else if(l===2)bad++;else off++
   if(t)buckets.set(t.bucket,h)
   if(!prior)continue
   const before=prior.g.get(id),old=prior.levels.get(id)
   const why=t?tempReason(h):reason(h)||'正常'
   const name=n?n.exe+' ('+id+')':id
   const note=(severity,key,text,story)=>emit(severity,key,id,name+'　'+text,story)
   if(t&&before?.temp&&t.execution!==before.temp.execution&&t.execution==='Active'&&l!==2)
    note(0,'work',t.type+' タスク実行中',name+(racing?' がタスクを受け取りました！':' で処理を確認しました。')+' '+t.type+' 実行中。')
   if(!before){
    note(l,'added','監視対象に追加 ・ '+description(h),name+(racing?' が新たにエントリー。':' を新たに観測。')+description(h))
    continue
   }
   if(t&&before.temp&&t.identity!==before.temp.identity&&t.identity)
    note(0,'identity','Identity '+(before.temp.identity||'未検出')+' → '+t.identity,'')
   if(n&&before.nomad){
    if(n.server!==before.nomad.server)note(0,'moved','配置先 '+before.nomad.server+' → '+n.server,'')
    if(+n.restarts>+before.nomad.restarts)note(0,'restart','再起動回数 '+n.restarts+' 回',name+' の再起動を確認。累計 '+n.restarts+' 回です。')
   }
   if(t&&before.temp){
    if(t.state!==before.temp.state){
     if(t.state!=='Running')note(1,'warning',why,name+'　'+why+'。')
     else note(l===1?1:4,'up',why,name+' のポーリングを再確認。'+why+'。')
    }else if(activity(t)!==activity(before.temp)&&activity(t)!=='RUNNING')
     note(0,'activity',why,name+'　'+why+'。')
    continue
   }
   const changed=t?t.state!==before.temp?.state:n?n.status!==before.nomad?.status:l!==old
   if(!changed)continue
   if(l===2)note(2,'down',why,racing?'おっと、'+name+' がストップ！ '+why+'。':name+' で異常を検出。'+why+'。')
   else if(l===3)note(3,'stopped',why,name+(racing?' はピットへ。':' は休止中。')+why+'。')
   else if(l===1&&(!t||t.state!=='Running'))note(1,'warning',why,name+(racing?' がペースダウン。':' に注意報。')+why+'。')
   else if(old!==0||t&&before.temp.state!=='Running'){
    const detail=l===1?'ポーリング再開、滞留は継続':old===3?'稼働開始':'正常を確認'
    note(l===1?1:4,l===1?'partial':'up',detail,name+(l===1?' のポーリングが戻りました。滞留は継続中です。':racing?' が走行に復帰！':' が通常稼働に戻りました。'))
   }
  }
  if(prior){
   for(const id of prior.g.keys())if(!g.has(id))emit(0,'removed',id,id+' が監視対象から外れました。','')
   for(const [id,h] of buckets){
    const b=prior.buckets.get(id),p=h.temp.pressure
    if(!b||b.temp.pressure===p)continue
    const severity=p==='Normal'?(b.temp.pressure==='Unknown'?0:4):p==='Unknown'?0:1
    const fact=id+'　'+loadName[p]+' ・ Backlog '+(h.q??'—')+'（概算）'
    const story=b.temp.pressure==='Unknown'?fact:p==='Normal'?id+' の滞留が警告基準を下回りました。推定 '+h.q+' 件。':p==='Unknown'?fact:id+(racing?'、処理待ちでペースダウン。':' 地区に渋滞情報。')+loadName[p]+' ・ 推定 '+h.q+' 件。'
    emit(severity,'backlog',id,fact,story)
   }
  }
  const summary=buckets.size?workload(g):'全'+g.size+'枠　正常 '+normal+' ・ 警告 '+warn+' ・ 障害 '+bad+(off?' ・ 停止 '+off:'')
  if(!prior)emit(bad?2:warn?1:0,'snapshot','',summary,(racing?'コース状況をお伝えします。':'街の稼働状況です。')+summary)
  else if(normal===g.size&&!prior.healthy&&g.size===prior.g.size&&[...g.keys()].every(id=>prior.g.has(id)))
   emit(4,'healthy','',summary,buckets.size?'全監視枠でポーリングを確認。滞留警告なし。':racing?'全車、正常走行に戻りました！ 全'+normal+'枠が正常です。':'街の全'+normal+'枠で正常稼働を確認しました。')
  prior={g,index:idx,buckets,levels,healthy:normal===g.size}
  if(live&&Date.now()-Date.parse(time)>max(90000,3000*period)){prior=null;return}
  send(batch)
 }
 function signal(message){
  if(message===issue)return
  const was=issue;issue=message
  if(message)send([make(5,'fetch_error','',message,'',null,live||locked?'監視':'操作')])
  else if(was&&live)send([make(4,'fetch_ok','','監視データの取得が再開しました。対象の状態は各表示をご確認ください。','')])
 }
 function raceNews(r,leader){
  if(!r){heat=null;queue=[];if(latest)paintEntry(latest);return}
  const winner=r.finish?r.cars.reduce((a,b)=>a.d>b.d?a:b):leader
  const name=winner.h.host
  let text=''
  if(!heat||heat.round!==r.round){heat={round:r.round,first:name,at:0};text='第'+r.round+'レース、'+r.cars.length+'台がスタート！'}
  else if(r.finish&&!heat.done){heat.done=true;text=name+' が先頭でフィニッシュ！'}
  else if(!r.finish&&r.time-heat.at>5){
   if(heat.first!==name){text=name+' が現在トップ！';heat.first=name}
   else if(winner.d>=1600&&!heat.lap){text=name+' が最終ラップを走行中！';heat.lap=true}
   if(text)heat.at=r.time
  }
  if(text)send([make(6,'race',name,text,'',null,'演出')])
 }
 return {observe,reset,signal,raceNews}
})()

function update(){
 sampleWork()
 wire.observe()
 $('legendOff').textContent=all()[0].nomad?'停止・完了':'整備'
 const temporal=!!all()[0].temp
 $('search').placeholder=temporal?'キュー・状態・Identityを検索　/':all()[0].nomad?'EXE・ジョブ・サーバーを検索　/':'ホストを検索　/'
 $('names').textContent=temporal?'監視枠名':'ホスト名'
 $('metricNote').hidden=!all()[0].nomad&&!temporal
 $('metricNote').textContent=temporal?'Temporal の判定は targets.json の Temporal 設定を使用。以下は汎用 CSV 用です。':'Nomad はタスク状態で判定。以下は汎用 CSV 用です。'
 $('legendOff').parentElement.hidden=temporal
 $('faultLegend').hidden=temporal

 $('key').lastElementChild.textContent=temporal?'街区＝キュー　高さ・渋滞＝Backlog 概算　W / A＝Workflow / Activity':all()[0].nomad?'1棟 1タスク　／　高さは再起動回数':'高さ CPU（未計測は固定） ／ 車 通信量 ／ 渋滞 遅延'
 $('clock').textContent=short(cur().time);$('first').textContent=short(frames[0].time);$('last').textContent=short(frames.at(-1).time)
 $('seek').max=frames.length-1;$('seek').value=idx
 $('source').textContent=source;$('status').textContent=live?'最終取得 '+new Date(stamp).toLocaleTimeString('ja-JP'):cur().time+'　／　'+frames.length+' 時点'
 $('play').innerHTML=icon(playing?'M9 5V19M15 5V19':'M6 4L19 12 6 20Z')
 for(let n of ['seek','play','speed','latest'])$(n).disabled=live||frames.length===1
 summary();detail();list();layout();liveStatus()
}
function seek(n){playing=false;idx=cl(n,0,frames.length-1);age=0;update()}
function choose(name){stopTour();selected=name;detail();list();focusOn(name)}
$('play').onclick=()=>{playing=!playing;age=0;update()}
$('seek').oninput=e=>seek(+e.target.value);$('latest').onclick=()=>seek(frames.length-1)
$('search').oninput=list
const tabs=['inc','all','events']
tabs.forEach((id,n)=>$(id).onclick=()=>{tab=n;tabs.forEach((a,k)=>$(a).classList.toggle('active',k===n));list()})
// World coordinates are in city blocks. Hosts occupy fixed lots across snapshots.
let W,H,S,blocks=[],links=[],hits=[],labelsHit=[],routes=[],position=new Map(),cols,rows,drag=null,angle=-.55,tilt=.704,zoom=1,tx=0,ty=0,goal=null,panX=0,panY=0,hover=''
function layout(){
 let g=all();cols=Math.ceil(Math.sqrt(g.length));rows=Math.ceil(g.length/cols)
 const districts=new Map()
 if(g[0].temp){
  for(const h of g){if(!districts.has(h.temp.queue))districts.set(h.temp.queue,[]);districts.get(h.temp.queue).push(h)}
  cols=max(...[...districts.values()].map(a=>a.length));rows=districts.size
  if(cols>8||rows>8)districts.clear()
  if(!districts.size){cols=Math.ceil(Math.sqrt(g.length));rows=Math.ceil(g.length/cols)}
 }
 position.clear();blocks=g.map((h,n)=>{
 let b={h,n,x:n%cols-(cols-1)/2,y:floor(n/cols)-(rows-1)/2}
 if(districts.size){b.x=districts.get(h.temp.queue).indexOf(h)-(districts.get(h.temp.queue).length-1)/2;b.y=h.temp.index-(rows-1)/2}
 position.set(h.host,b);return b})
 links=blocks.filter(b=>b.h.parent).map(b=>{
 let a=position.get(b.h.parent),points=[[a.x,a.y]],dx=b.x-a.x,dy=b.y-a.y
 if(abs(dx)+abs(dy)>1){
 let y=a.y+(dy>=0?.5:-.5),x=b.x+(dx>=0?-.5:.5)
 points.push([a.x,y],[x,y],[x,b.y])
 }
 points.push([b.x,b.y])
 return {b,points}
 })
}
let ca,sa,st,ct
function P(x,y,z=0){
 x-=tx;y-=ty
 return [W*.5+panX+S*(x*ca-y*sa),H*.54+panY+S*((x*sa+y*ca)*st-z*ct)]
}
function poly(a,col,stroke,w=1){
 c.beginPath();for(let p of a)c.lineTo(p[0],p[1]);c.closePath();c.fillStyle=col;c.fill()
 if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke()}
}
function path(a,col,w=1){
 c.beginPath();for(let p of a)c.lineTo(p[0],p[1]);c.strokeStyle=col;c.lineWidth=w;c.stroke()
}
function line(a,b,col,w=1){path([a,b],col,w)}
function dot(p,r,col){c.fillStyle=col;c.beginPath();c.arc(p[0],p[1],r,0,PI*2);c.fill()}
function glow(p,r,col){
 const g=c.createRadialGradient(...p,0,...p,r);g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');c.fillStyle=g;c.fillRect(p[0]-r,p[1]-r,2*r,2*r)
}
function square(x,y,z,w,d=w){return [[-w,-d],[w,-d],[w,d],[-w,d]].map(([a,b])=>P(x+a,y+b,z))}
function box(x,y,z,w,d,h,roof,left,right,edge){
 let top=square(x,y,z+h,w,d),base=square(x,y,z,w,d)
 for(let k of [sa>=0?1:3,ca>=0?2:0]){
 let l=(k+1)%4;poly([base[k],base[l],top[l],top[k]],top[k][0]<top[l][0]?left:right,edge,.65)
 }
 poly(top,roof,edge,.8);return top
}
function ground(){
 let grad=c.createRadialGradient(W*.5,H*.5,0,W*.5,H*.5,max(W,H)*.71)
 grad.addColorStop(0,'#163353');grad.addColorStop(.65,'#0b1c32');grad.addColorStop(1,'#050c17');c.fillStyle=grad;c.fillRect(0,0,W,H)
 const far=18
 for(let i=-far;i<=far;i++){
 line(P(-far,i/2),P(far,i/2),'#42618a36');line(P(i/2,-far),P(i/2,far),'#42618a36')
 }
 for(let a=-6;a<cols+6;a++)for(let b=-6;b<rows+6;b++){
 if(a>=0&&a<cols&&b>=0&&b<rows)continue
 let x=a-(cols-1)/2,y=b-(rows-1)/2,p=P(x,y)
 if(p[0]<-S||p[0]>W+S||p[1]<-S||p[1]>H+S)continue
 poly(square(x,y,0,.455),'#091524','#192d46')
 for(let j=0;j<6;j++){
 let n=a*273+b*37+j,u=x+(j%3-1)*.27,v=y+(j<3?-.19:.19),h=.015+.18*rnd(n)
 box(u,v,0,.11,.157,h,'#12263b','#0b1a2a','#0e2034','#21374b')
 if(rnd(n+3)>.5)line(P(u-.09,v,h),P(u+.04,v,h),'#40668b',1)
 }
 }
 poly(square(0,0,0,cols/2,rows/2),'#0a192b','#284c66')
 for(let b of blocks){
 const {x,y}=b
 poly(square(x,y,0,.464),'#102337','#254561')
 for(let s of [-1,1])for(let l of [-1,1]){
 let u=x+s*.32,v=y+l*.32
 poly(square(u,v,.003,.11),'#0b1b2b','#273e59',.6)
 for(let j=-1;j<2;j++)line(P(u-.065,v+.045*j),P(u+.065,v+.045*j),'#234059',.8)
 dot(P(u,v),1,'#85abbf')
 }
 }
}
function roads(){
 routes=[]
 for(let {b,points} of links){
  let arr=points.map(p=>P(...p)),h=b.h,col=h.temp?(level(h)?paint[level(h)]:qPalette[h.temp.index%8]):h.status==='down'?'#ff536e':h.lag>=limits[2]?'#ffb54b':'#60d6ff',w=max(6,S*.156)
  let hot=h.host===selected||hover===h.host
  path(arr,hot?'#b0edff':h.lag>=limits[2]?'#ff9846':'#648bac',w+2);path(arr,'#07111f',w)
  c.setLineDash([4,5]);path(arr,'#657b8d',.9);c.setLineDash([])
  for(let n=1;n<points.length;n++){
   const [x,y]=points[n-1],[a,d]=points[n],len=Math.hypot(a-x,d-y);if(!len)continue
   routes.push({a:arr[n-1],b:arr[n],h})
   let slow=h.lag==null?.5:cl(h.lag/limits[2],.1,5),count=cl(round((h.mb==null?0:2+Math.log2(1+h.mb)) *len),1,20)
   if(h.temp){
    slow=h.temp.pressure==='Critical'?5:h.temp.pressure==='High'?2:.25
    count=cl(round(2+1.45*Math.log2(1+(h.q??0))),2,20)
   }else if(['offline','down','maintenance'].includes(h.status)||h.mb==null||h.mb===0)continue
   for(let j=0;j<count;j++){
    let r=(phase*(.55/(1+slow*1.8))/len+j/count+rnd(b.n))%1
    if(slow>=1)r=.60+(r-.5)*.36+(r-.5)**5*3.4
    let dx=(a-x)/len,dy=(d-y)/len,u=x+(a-x)*r-dy*.028,v=y+(d-y)*r+dx*.028
    let p=P(u,v,.016),q=P(u+.055*dx,v+.055*dy,.016)
    glow(p,max(4,S*.073),col+'aa');line(p,q,'#06111c',max(4,S*.049));line(p,q,col,max(2.4,S*.031));dot(q,1.26,'#ffffff');dot(p,1,'#ff6a57')
   }
  }
 }
}
function tower(b){
 let {x,y,h,n}=b,l=level(h),col=paint[l],hot=h.host===selected,top=h.temp?.32+min(.88,.078*Math.log2(1+(h.q??0))):h.nomad?.62+min(.49,Math.log2(1+Number(h.nomad.restarts))*.11):h.cpu==null?.65:.14+h.cpu*.0124,w=.152+(n%3)*.014
 const p=P(x,y),q=P(x,y,top)
 if(p[0]<-S||p[0]>W+S||p[1]<-S||q[1]>H+S)return
 glow(p,S*.53,col+(hot?'66':'24'))
 poly(square(x,y,.012,.295),'#0e2031',hot?'#ffffff':col+'9e',hot?2:1)
 box(x,y,.015,.248,.248,.06,'#21374c','#0b1624','#101e32',col+'91')
 const bottom=square(x,y,.077,w),roof=square(x,y,top,w),floors=max(3,round(top*19)),faces=[]
 for(let k of [sa>=0?1:3,ca>=0?2:0]){
  let a=bottom[k],d=bottom[(k+1)%4],u=roof[k],v=roof[(k+1)%4],face=[a,d,v,u]
  faces.push(face)
  let g=c.createLinearGradient(...a,...u)
  g.addColorStop(0,'#071221');g.addColorStop(.68,k%2?'#153550':'#0b2439');g.addColorStop(1,col+(k%2?'98':'67'))
  poly(face,g,col+'a0')
  let pt=(t,r)=>[a[0]+t*(d[0]-a[0]),a[1]+t*(d[1]-a[1])+r*(u[1]-a[1])]
  if(abs(a[0]-d[0])>3){
   for(let j=0;j<floors;j++){
    let r=(j+.45)/floors
    line(pt(0,r),pt(1,r),'#020d1b9c',max(.8,S*.014))
    for(let i=0;i<5;i++){
     let f=rnd(223*n+j*7+i+k)
     if(f>.32&&h.temp?.state!=='Lost')line(pt((i+.14)/5,r),pt((i+.82)/5,r),f>.88?'#d5f7ff':col+(f>.56?'c7':'55'),max(1,S*.018))
    }
   }
   for(let j of [.035,.965])line(pt(j,0),pt(j,1),col+'ad',1)
  }
 }
 poly(roof,col+'bb','#d1ffff',1)
 box(x,y,top+.002,w*.73,w*.73,.034,'#182f42','#0a1829','#1b334d',col)
 for(let s of [-1,1])box(x+s*w*.3,y,top+.04,w*.2,w*.42,.032,'#527388','#183045','#12243a')
 if((h.lag!=null||h.nomad||h.temp)&&blink&&l===0){
 const t=(phase*.62+n*.21)%1
 const p=P(x,y,top+.17)
 c.save();c.globalAlpha=.76*(1-t);c.beginPath();c.ellipse(...p,S*.33*t,S*.33*t*st,0,0,2*PI);c.strokeStyle=col;c.lineWidth=1.6;c.stroke();c.restore()
 }
 if(h.temp&&l===2){
  c.save()
  for(let j=0;j<12;j++){
   let u=((blink?phase*.38:0)+j/12+n*.2)%1
   const [a,d]=P(x+u*.27+.07*sin(7*u+n),y,top+.12+u*.72),r=S*(.04+.16*u)
   let g=c.createRadialGradient(a,d,0,a,d,r)
   g.addColorStop(0,'#080c13');g.addColorStop(.54,'#3b404bdd');g.addColorStop(1,'#80889700')
   c.globalAlpha=.91*(1-u*u);c.fillStyle=g;c.fillRect(a-r,d-r,2*r,2*r)
  }
  c.restore()
 }
 const working=work(h)
 if(working){c.save();c.translate(q[0],q[1]);energy(S*.88,n,working,true,h);c.restore()}
 let end=P(x,y,top+.17)
 line(q,end,'#c6eaff',1.2)
 const pulse=l===2&&blink?.5+.5*sin(phase*4):.5
 glow(end,(.1+pulse*.13)*S,col+'af');dot(end,l===2?2+2*pulse:2,col)
 if(l===2){glow(q,.51*S,'#ff294c'+(pulse>.45?'59':'21'));poly(square(x,y,.025,.31+.08*pulse),'#ff394414','#ff667eac',1.4)}
 hits.push({b,faces:[...faces,roof,square(x,y,0,.27)],end,p,l,col,hot})
}
function tag(){
 labelsHit=[]
 for(let o of [...hits].sort((a,b)=>Number(b.hot)-Number(a.hot)||b.l-a.l)){
  if(!labels&&!o.hot&&o.b.h.host!==hover)continue
  let {b,end,col,hot}=o,name=b.h.host
  c.font=(hot?'bold ':'')+'12px Arial'
  let text=name.length>17?name.slice(0,15)+'…':name
  if(b.h.temp)text+='  '+slotLabel(b.h.temp)
  else if(b.h.nomad)text+=' '+b.h.nomad.status+' ↻'+b.h.nomad.restarts
  else if(hot||b.h.cpu==null)text+='  '+(b.h.failures>0?'失敗 '+b.h.failures:b.h.cpu!=null?num(b.h.cpu)+'%':measured(b.h.lag,' ms'))
  let w=c.measureText(text).width+27,h=23,x=end[0]-w/2,y=end[1]-31
  if(x<-w||x>W||y<48||y>H-95)continue
  if(labelsHit.some(r=>abs(x+w/2-r.x-r.w/2)<(w+r.w)/2+4&&abs(y-r.y)<26))continue
  labelsHit.push({x,y,w,h,b})
  c.beginPath();c.roundRect(x,y,w,h,5);c.fillStyle=hot?'#f0f7ff':'#071321ee';c.fill();c.strokeStyle=hot?'#ffffff':col+'88';c.lineWidth=1;c.stroke()
  dot([x+10,y+11],3,col);c.fillStyle=hot?'#0a1828':'#ebf6ff';c.fillText(text,x+18,y+15.5)
 }
}
let cacheKey='',backdrop=null
function backdropDraw(){
 const key=[W,H,S,tx,ty,angle,tilt,panX,panY,cols,rows,blocks.length].join()
 if(key===cacheKey&&backdrop){c.drawImage(backdrop,0,0,W,H);return}
 ground()
 if(!tour&&!drag&&(!goal||goal.z===zoom)){
  if(!backdrop)backdrop=document.createElement('canvas')
  backdrop.width=canvas.width;backdrop.height=canvas.height
  backdrop.getContext('2d').drawImage(canvas,0,0);cacheKey=key
 }
}
function draw(){
 ca=cos(angle);sa=sin(angle);ct=cos(tilt);st=sin(tilt)
 S=min(W/(Math.hypot(cols,rows)+.55),(H-125)/(Math.hypot(cols,rows)*st+1.6*ct))*zoom
 hits=[];backdropDraw();roads()
 ;[...blocks].sort((a,b)=>(a.x-b.x)*sa+(a.y-b.y)*ca).forEach(tower)
 let g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,'#040d1aee');g.addColorStop(.22,'#06102200');g.addColorStop(.76,'#06102200');g.addColorStop(1,'#040d1afc')
 c.fillStyle=g;c.fillRect(0,0,W,H);tag()
}
function resize(){
 W=canvas.clientWidth;H=canvas.clientHeight;let d=min(devicePixelRatio,1.7,Math.sqrt(4500000/(W*H)))
 canvas.width=round(W*d);canvas.height=round(H*d);c.setTransform(d,0,0,d,0,0);draw()
}
function focusOn(name){
 let b=position.get(name)
 if(!b)return
 goal={x:b.x,y:b.y,z:cols===1?1.05:cl(1.15+cols*.12,1.3,2.2)}
 $('focus').textContent=hostInfo(b.h)
}
function stopTour(){
 if(automatic)panel(true);automatic=false;resuming=false;healthySince=null;holdUntil=Date.now()+1000
 tour=false;goal=null;$('tour').classList.remove('active');$('focus').textContent=''
}
function overview(){
 stopTour();zoom=1;angle=-.55;tilt=.704;panX=panY=tx=ty=0
}
function nextTour(){
 let a=ranked()
 if($('tourMode').selectedIndex===0&&a.some(h=>level(h)%3))a=a.filter(h=>level(h)%3)
 if($('tourMode').selectedIndex===2||tourStep%4===3){goal={x:0,y:0,z:1};$('focus').textContent='全景巡回'}
 else{
  let n=tourStep-floor(tourStep/4);selected=a[n%a.length].host;focusOn(selected);detail();list()
 }
 tourStep++;elapsed=0
}
$('tour').onclick=()=>{if(tour)stopTour();else{tour=true;tourStep=0;tilt=.76;$('tour').classList.add('active');nextTour()}}
$('tourMode').onchange=()=>{saveCity();if(tour){tourStep=0;nextTour()}else $('tour').click()}
$('reset').onclick=overview;$('top').onclick=()=>{overview();angle=0;tilt=1.47}
$('names').onclick=()=>{$('names').classList.toggle('active',labels=!labels)}
function scale(f){stopTour();zoom=cl(zoom*f,.55,4)}
$('plus').onclick=()=>scale(1.18);$('minus').onclick=()=>scale(1/1.18)
$('wall').onclick=()=>$('wall').classList.toggle('active',document.body.classList.toggle('wall'))
$('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{alert('全画面表示にはブラウザの F11 をお使いください')}}
function inside(x,y,a){
 let yes=false
 for(let n=0,m=a.length-1;n<a.length;m=n++){
  let [u,v]=a[n],[w,d]=a[m];if((v>y)!==(d>y)&&x<(w-u)*(y-v)/(d-v)+u)yes=!yes
 }return yes
}
function pick(e){
 const x=e.offsetX,y=e.offsetY
 for(let r of labelsHit)if(x>=r.x&&x<=r.x+r.w&&y>=r.y&&y<=r.y+r.h)return r.b.h
 for(let h of [...hits].reverse())if(h.faces.some(f=>inside(x,y,f)))return h.b.h
 for(let {a,b,h} of routes){
  let dx=b[0]-a[0],dy=b[1]-a[1],r=cl(((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1),0,1)
  if(Math.hypot(x-a[0]-r*dx,y-a[1]-r*dy)<max(5,.06*S))return h
 }
}
canvas.onwheel=e=>{e.preventDefault();scale(Math.exp(-e.deltaY*.001))}
canvas.onpointerdown=e=>{stopTour();drag=[e.clientX,e.clientY,angle,tilt,panX,panY,e.shiftKey||e.button===2];canvas.setPointerCapture(e.pointerId);$('hover').hidden=true}
canvas.oncontextmenu=e=>e.preventDefault()
canvas.onpointermove=e=>{
 let tip=$('hover')
 if(drag){
  let x=e.clientX-drag[0],y=e.clientY-drag[1]
  if(drag[6]){panX=drag[4]+x;panY=drag[5]+y}
  else{angle=drag[2]+x*.007;tilt=cl(drag[3]+y*.005,.26,1.51)}
  return
 }
 let h=pick(e);hover=h?.host||'';tip.hidden=!h;canvas.style.cursor=h?'pointer':'grab'
 if(h){
  tip.textContent=hostInfo(h)+(h.temp?'':'　通信量 '+measured(h.mb,' Mbps'))
  tip.style.left=max(4,min(e.offsetX+10,W-tip.offsetWidth-8))+'px';tip.style.top=max(4,e.offsetY-42)+'px'
 }
}
canvas.onpointerleave=()=>{hover='';$('hover').hidden=true}
canvas.onpointerup=e=>{if(drag&&Math.hypot(e.clientX-drag[0],e.clientY-drag[1])<5){let h=pick(e);if(h)choose(h.host)}drag=null}
canvas.onpointercancel=()=>drag=null
let resuming=false,healthySince=null,automatic=false,lastProblem='',holdUntil=0
const defaults={autoCity:false,cityDelay:'60',returnCity:'overview',tourMode:'0',dwell:'9',incidentFocus:true}
function saveCity(){
 const config={}
 for(const k in defaults)config[k]=typeof defaults[k]==='boolean'?$(k).checked:$(k).value
 try{localStorage.setItem('city.patrol',JSON.stringify(config))}catch{}
 healthySince=null
 if(automatic&&!config.autoCity)overview()
}
let savedCity={}
try{savedCity=JSON.parse(localStorage.getItem('city.patrol'))||{}}catch{}
for(const k in defaults){
 const el=$(k),val=savedCity[k]??defaults[k]
 if(typeof defaults[k]==='boolean')el.checked=val
 else el.value=val
 if(k!=='tourMode')el.onchange=saveCity
}
function panel(show){
 document.body.classList.toggle('wall',!show)
 $('wall').classList.toggle('active',!show)
}
function patrol(){
 const now=Date.now()
 const bad=ranked().find(h=>level(h)%3)
 const stale=live&&(failed||!$('notice').hidden||now-freshTime>max(90000,period*3000))
 const problem=!live?'':stale?'data':bad?level(bad)+'/'+bad.host:''
 if(problem&&problem!==lastProblem&&($('incidentFocus').checked||automatic||resuming)){
   const resume=(automatic||resuming)&&$('returnCity').value==='tour'
   overview();panel(true)
   if(bad&&!stale){
     $('search').value='';$('inc').click();choose(bad.host)
   }
   if(resume){resuming=true;tour=true;elapsed=0;tourStep=0;$('tour').classList.add('active')}
 }
 lastProblem=problem
 if(tour&&!automatic&&lastProblem===''&&resuming){overview();resuming=false}
 const healthy=live&&!problem&&!all().some(level)
 if(automatic&&!healthy){overview();panel(true)}
 if(!healthy||!$('autoCity').checked||$('config').open||drag||tour||now<holdUntil)healthySince=null
 else{
   healthySince??=now
   if(now-healthySince>=Number($('cityDelay').value)*1000){
    overview();tour=automatic=true;tourStep=0;elapsed=0
    $('tour').classList.add('active');panel(false);nextTour()
   }
 }
 $('autoText').textContent=automatic?'自動巡回中':healthySince!==null?'巡回まで '+Math.ceil(max(0,Number($('cityDelay').value)-(now-healthySince)/1000))+'秒':''
}
function hostInfo(h){
 if(h.temp)return h.host+' ・ '+(h.temp.identity||'空き枠')+' ・ '+tempReason(h)+' ・ Backlog '+(h.q??'—')
 if(h.nomad)return h.nomad.exe+" ・ "+h.nomad.server+" ・ "+description(h)+" ・ 再起動 "+h.nomad.restarts+"回"
 return h.host+'　／　'+state[level(h)]+'　CPU '+measured(h.cpu,'%')+'　遅延 '+measured(h.lag,' ms')+(h.failures>0?'　連続失敗 '+h.failures+' 回':'')
}
function showAlert(msg){if(msg&&all()[0]?.temp)$('workCount').textContent='実行状況 未確認';wire.signal(msg);if(msg){healthySince=null}$('notice').textContent=msg;$('notice').hidden=!msg;liveStatus();if(msg&&live)patrol()}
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
function install(data,name,at,run=false,wireContinuing=false){
 lastProblem="";
 if(!live||!wireContinuing)wire.reset()
 frames=data;idx=at;source=name;playing=run;age=0;overview()
 selected=ranked()[0].host;$('search').value='';analyze();update();$('inc').click()
}
function ingest(data){
   const ts=Date.parse(data.at(-1).time)
   if(ts>Date.now()+60000)throw Error('未来のデータです。時計を確認してください')
   if(live&&ts<freshTime)throw Error('受信時刻が以前のデータに戻りました')
   const stable=live&&!!all()[0].temp===!!data.at(-1).g.values().next().value.temp&&!!all()[0].nomad===!!data.at(-1).g.values().next().value.nomad&&data.at(-1).g.size===cur().g.size&&all().every(h=>data.at(-1).g.has(h.host))
   if(live&&!stable&&!(all()[0].temp&&data.at(-1).g.values().next().value.temp)&&!(all()[0].nomad&&data.at(-1).g.values().next().value.nomad)){
    let missing=all().filter(h=>!data.at(-1).g.has(h.host)).map(h=>h.host)
    throw Error(missing.length?'ホスト欠落 '+missing.join(' / '):'構成変更を検出。確認後に監視を再開してください')
   }
   if(live&&!stable){
    const before=all().length,after=data.at(-1).g.size
    $('roster').textContent='構成変更　'+before+' → '+after+' 件　／　履歴を再開'
    $('roster').hidden=false
   }
   failed='';freshTime=ts;stamp=Date.now()
   if(stable){
    const order=all().map(h=>h.host)
    const merge=new Map(frames.map(f=>[Date.parse(f.time),f]))
    for(let f of data)merge.set(Date.parse(f.time),{time:f.time,g:new Map(order.map(n=>[n,f.g.get(n)]))})
    frames=[...merge.values()].sort((a,b)=>Date.parse(a.time)-Date.parse(b.time)).slice(-1440)
    idx=frames.length-1;analyze();update()
   }else{const continuing=live;live=true;const resume=tour;install(data,'監視中',data.length-1,false,continuing);if(resume)$('tour').click();$('config').close()}
   freshness();patrol()

}
// Called only after a successful native live import. Never process demo or replay.
const mailOpen=new Map()
function mailObserve(rows,opts,now=Date.now()){
 const changes=[]
 for(const h of rows){
  const t=h.temp,n=h.nomad,id=t?'T:'+JSON.stringify([t.namespace,h.host]):n?'N:'+n.slot:'H:'+h.host
  const state=t?activity(t):n?n.status:h.status
  const prev=mailOpen.get(id)
  if(t&&state==='UNKNOWN'&&(!busy(t)||prev?.sev===2)||!t&&level(h)===3)continue
  const sev=t?(state==='OFFLINE'?2:busy(t)?1:0):level(h)
  const enabled=sev===2?(t?opts.NotifyOffline:opts.NotifyFailure):sev===1?opts.NotifyWarning:false
  const info=t?[t.namespace,t.queue,t.type,t.identity||'ID未確認','未検出 '+t.missing+' 回',t.pressure].join(' / '):n?[n.namespace,n.job,n.group,n.task,n.server].join(' / '):''
  let kind=''
  if(!sev){
   if(!prev)continue
   mailOpen.delete(id)
   if(opts.NotifyRecovery)kind='復旧'
  }else{
   if(!enabled)continue
   if(!prev||prev.sev!==sev)kind=sev===2?(t?'連続未検出':'障害'):'警告'
   else if(opts.ReminderMinutes>0&&now-prev.last>=opts.ReminderMinutes*60000)kind='継続'
   else continue
   mailOpen.set(id,{start:prev?.start??now,last:now,sev})
  }
  if(kind)changes.push({Host:h.host,Kind:kind,Rank:sev,Text:[state,info,reason(h),prev?'経過 '+Math.floor((now-prev.start)/1000)+' 秒':''].filter(Boolean).join('  ')})
 }
 return changes.sort((a,b)=>b.Rank-a.Rank)
}
function mailScan(){
 const opts=window.runtimeAlerts
 if(!opts||!live||!$('notice').hidden)return
 const changes=mailObserve(all(),opts)
 if(changes.length)window.chrome.webview.postMessage({runtimeMail:changes})
}
window.mailFocus=name=>{
 if(!live||!cur().g.has(name)||!$('notice').hidden)return false
 if(typeof race!=='undefined'&&race)leaveRace(name,true)
 $('launch').hidden=true
 if($('config').open)$('config').close()
 if(resuming){selected=name;detail();list();focusOn(name)}else followHost(name)
 return true
}

let bridge=false, muted=false
window.chrome?.webview?.addEventListener('message',e=>{
 if(muted)return
 if(!e.data){$('waiting').textContent=kindName+'　／　取得失敗。'+(nativeMode==='Manual'?'ファイルを確認して再起動してください。':['Nomad','Temporal'].includes(nativeMode)?'画面下の接続・保存エラーを確認してください。':'再試行中です。CSV の場所とアクセス権を確認してください。');failed=['Nomad','Temporal'].includes(nativeMode)?kindName+' の取得・保存失敗　／　前回値を保持。画面下を確認してください':'CSV を取得できません。取得元を確認してください';showAlert(failed);return}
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
 ingest(data);$('waiting').hidden=true;try{mailScan()}catch(ex){console.error(ex)}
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
$('demo').onclick=()=>{muted=true;disconnect();install(parse(seed),'デモ再生',0,blink);$('config').close()}
if(location.protocol==='file:'){$('connect').disabled=true;$('url').disabled=$('interval').disabled=true}
function download(s,name){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff',s],{type:'text/csv;charset=utf-8'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)
}
$('example').onclick=()=>download(seed,'system.csv')
$('export').onclick=()=>{
 if(all()[0].temp)return download(tempCsv(),'temporal.csv')
 if(all()[0].nomad)return download(taskCsv(),'tasks.csv')
 let withFailures=all().some(h=>h.failures!=null)
 const cell=s=>typeof s==='string'&&/^[=+@-]/.test(s)?"'"+s:s
 download([header+',mbps,status'+(withFailures?',failures':''),...all().map(h=>[cur().time,h.host,h.parent,h.cpu,h.mem,h.q,h.lag,h.err,h.mb,h.status,...(withFailures?[h.failures]:[])].map(cell).join(','))].join('\r\n'),'snapshot.csv')
}
const panelIds=['Data','Alert','Patrol','Help']
function openPanel(which){
 for(const key of panelIds){
  $('panel'+key).hidden=key!==which
  $('tab'+key).classList.toggle('active',key===which)
  $('tab'+key).setAttribute('aria-pressed',String(key===which))
 }
 $('error').textContent=''
 $('dataStatus').textContent=sourceLabel()+'　／　'+all().length+' 件'+(live?'　／　'+period+' 秒周期':'　／　自動取得なし')
 if(!locked&&location.protocol==='file:'){
 $('hostGuide').hidden=false
 $('hostGuide').textContent='ローカル起動中です。CSV は手動で開けます。定期監視には HTML と CSV を同じ Web サーバーから配信してください。'
 }
 if(locked){
  $('hostGuide').hidden=false
  $('hostGuide').textContent=kindName==='外部 CSV'&&args.get('input')===null?'Windows 側の CSV 設定を確認してください。':'取得方法は Windows 側で設定します。起動時に Shift を押しておくと、今回だけ取得方法を選べます。監視対象や既定値は targets.json を編集し、再起動してください。'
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
 $('source').textContent=sourceLabel()
 if(!live)return
 const levels=all().map(level),bad=levels.filter(v=>v===2).length,warn=levels.filter(v=>v===1).length
 const maintenance=levels.filter(v=>v===3).length
 const issue=!$('notice').hidden
 $('health').textContent=issue?'更新を確認':all()[0].temp?'要確認 '+warn+' 枠':bad||warn?'障害 '+bad+' 件 ・ 警告 '+warn+' 件':maintenance?'停止・整備 '+maintenance+' 件':'全 '+levels.length+' 件 正常'
 $('health').style.color=issue||bad?paint[2]:warn?paint[1]:maintenance?paint[3]:paint[0]
 $('sample').textContent='データ '+new Date(freshTime).toLocaleTimeString('ja-JP')+'　／　'+period+' 秒周期'
 $('nextIssue').disabled=!(bad+warn)
 $('nextIssue').textContent=bad+warn>1?'次の異常を追跡':'異常を追跡'
}
function followHost(host){
 document.body.classList.remove('wall');$('wall').classList.remove('active')
 choose(host)
 $('detail').parentElement?.scrollTo?.(0,0)
}
$('nextIssue').onclick=()=>{
 const bad=ranked().filter(h=>level(h)%3)
 if(!bad.length)return
 $('search').value='';$('inc').click()
 let at=bad.findIndex(h=>h.host===selected)
 followHost(bad[goal?(at+1)%bad.length:0].host)
}
$('backPack').onclick=()=>{overview()}
$('search').oninput=()=>{if($('search').value&&tab===0)$('all').click();list()}
$('search').onkeydown=e=>{
 if(e.key==='Enter'){
 const item=$('items').querySelector('button')
 if(item){item.click();followHost(selected);$('search').blur()}
 }
 if(e.key==='Escape'){$('search').value='';list();$('search').blur();e.stopPropagation()}
}
const prefKey='city.rules'
try{
 const pref=JSON.parse(localStorage.getItem(prefKey))
 if(pref&&Array.isArray(pref.values)&&pref.values.length===3&&pref.values.every((v,i)=>Number.isInteger(v)&&v>=1&&(i===2||v<=100))){
 limits=pref.values
 ;['cpu','mem','lag'].forEach((key,i)=>$(key).value=limits[i])
 blink=$('blink').checked=!!pref.blink
 }
}catch{}
$('notice').setAttribute('aria-live','polite')

function loop(now){
 if(now-last<32){requestAnimationFrame(loop);return}
 const dt=min(.12,(now-last)/1000);last=now;phase+=dt
 if(playing){
  age+=dt*parseFloat($('speed').value)
  if(age>=3){age=0;idx=(idx+1)%frames.length;update()}
 }
 if(tour){angle+=dt*.064;elapsed+=dt;if(elapsed>Number($("dwell").value))nextTour()}
 if(goal){
  let f=1-Math.exp(-dt*3)
  tx+=(goal.x-tx)*f;ty+=(goal.y-ty)*f;zoom+=(goal.z-zoom)*f;panX*=1-f;panY*=1-f
  if(!tour&&abs(goal.x-tx)+abs(goal.y-ty)+abs(goal.z-zoom)<.0005){tx=goal.x;ty=goal.y;zoom=goal.z;panX=panY=0}
  if(goal.z>1)$('focus').textContent=hostInfo(cur().g.get(selected))
 }
 draw();requestAnimationFrame(loop)
}
analyze();update();resize();new ResizeObserver(resize).observe(canvas)
setInterval(()=>{freshness();patrol()},1000);requestAnimationFrame(loop)
if(bundled&&!nativeMode){
 try{let bytes=Uint8Array.from(atob(bundled),x=>x.charCodeAt(0)),d=parse(new TextDecoder().decode(bytes));install(d,'組込 CSV',d.length-1);draw()}
 catch(e){showAlert('組込データの読み込み失敗　'+e.message)}
}
const flags=new URLSearchParams(location.search)
if(flags.get('wall')==='1')$('wall').click()
if(flags.get('tour')==='1')$('tour').click()
if(!locked&&flags.get('live')==='1'){
 playing=false;update();monitor()
}
window.addEventListener('keydown',e=>{
 if($('wireLog').open)return
 if(locked&&!$('waiting').hidden)return

 if($('config').open)return
 if(e.key==='Escape'){overview();return}
 if(e.key==='/'&&!['INPUT','SELECT'].includes(e.target.tagName)){
 e.preventDefault();document.body.classList.remove('wall');$('wall').classList.remove('active');$('all').click();$('search').focus();return}
 if(e.code==='Space'&&e.target.tagName==='BUTTON')return
 if(['INPUT','SELECT'].includes(e.target.tagName)||e.ctrlKey||e.metaKey||e.altKey)return
 let id={Space:'play',KeyR:'reset',KeyT:'tour',KeyF:'full',KeyW:'wall',KeyN:'names'}[e.code]
 if(id){e.preventDefault();if(!e.repeat)$(id).click()}
})
