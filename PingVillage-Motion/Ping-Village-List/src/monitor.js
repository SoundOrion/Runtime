'use strict';
const pingView=true,kind='Ping';
let tableModeActive=false,addresses=new Map();
const samples=new Map(),modeKey=pingView?'ping.screen':'runtime.screen';
const priority={down:0,warn:1,UNKNOWN:2,up:3};
function severity(a){return critical(a)?'down':warn(a)?'warn':available(a)?'up':'UNKNOWN'}
function exact(a){return pingView?label[a.state]:a.state+(['High','Critical'].includes(a.pressure)?' / '+a.pressure:'')}
function mood(a){
 if(critical(a))return '睡眠中';
 if(a.state==='Pending')return '工事中';
 if(a.state==='Terminating')return 'お引っ越し';
 if(a.state==='Succeeded')return '終了';
 if(a.state==='UNKNOWN')return '未確認';
 if(warn(a))return pingView?'点検中':'要確認';
 return a.state==='RUNNING'?'お仕事中':a.state==='IDLE'?'待機中':'元気'
}
function metric(a){return kind==='Temporal'?a.wait:a.restarts}
function recordSamples(items,at){
 const ids=new Set(items.map(a=>a.id));
 for(const id of samples.keys())if(!ids.has(id))samples.delete(id);
 for(const a of items){
   let log=samples.get(a.id);
   if(!log||at<log.at)log={points:[],success:null};
   if(log.at===at&&origin!=='デモ'){
     log.points.pop();log.success=log.prior
   }
   log.prior=log.success;
   if(available(a))log.success=at;
   log.points.push({at,state:severity(a),text:exact(a)+(pingView&&available(a)&&a.ms!=null?' '+a.ms+' ms':'')});
   if(log.points.length>24)log.points.shift();
   log.at=at;samples.set(a.id,log)
 }
}
function changeScreen(show){
 tableModeActive=show;
 $('mapLayout').hidden=show;$('monitor').hidden=!show;
 $('mapMode').setAttribute('aria-pressed',String(!show));
 $('tableMode').setAttribute('aria-pressed',String(show));
 $(show?'demoTable':'demoMap').append($('demo'));
 try{localStorage.setItem(modeKey,show?'table':'map')}catch{}
}
function reveal(){
 if(!monitorRows().some(a=>a.id===selected))clearTable();
 $('hosts').querySelector('.selectedHost')?.scrollIntoView({block:'nearest',inline:'nearest'})
}
function switchTo(show){
 if(show===tableModeActive)return;
 changeScreen(show);
 if(!show&&selected)focusItem(selected);else render();
 if(show&&selected&&monitorRows().some(a=>a.id===selected))reveal()
}
function clearTable(){$('query').value=$('condition').value='';renderMonitor()}
$('mapMode').onclick=()=>switchTo(false);
$('tableMode').onclick=()=>switchTo(true);
$('clearTable').onclick=clearTable;$('revealHost').onclick=reveal;
try{if(localStorage.getItem(modeKey)==='table')changeScreen(true)}catch{}
$('query').oninput=$('condition').onchange=$('order').onchange=renderMonitor;
function monitorRows(){
 const term=$('query').value.trim().toLowerCase(),f=$('condition').value;
 const matches=rows.filter(a=>(!f||(f==='issues'?warn(a)||a.state==='UNKNOWN':a.state===f))&&
 [a.name,a.group,addresses.get(a.id),exact(a),mood(a)].join(' ').toLowerCase().includes(term));
 const sort={
  priority:(a,b)=>priority[severity(a)]-priority[severity(b)],
  name:(a,b)=>a.name.localeCompare(b.name,'ja',{numeric:true}),
  group:(a,b)=>a.group.localeCompare(b.group,'ja',{numeric:true}),
  metric:(a,b)=>(metric(b)??-1)-(metric(a)??-1),
  latency:(a,b)=>(available(b)?b.ms??-1:-1)-(available(a)?a.ms??-1:-1),
  count:(a,b)=>(b.count??-1)-(a.count??-1)
 }[$('order').value];
 return sort?matches.sort(sort):matches
}
function formatSample(at){
 if(at==null)return '—';
 const d=new Date(at);
 return (d.toDateString()===new Date().toDateString()?'':d.toLocaleDateString('ja-JP')+' ')+d.toLocaleTimeString('ja-JP')
}
function monitorRow(a){
 const tr=el('tr',''),log=samples.get(a.id);
 const cell=(v='')=>{const td=el('td',v);tr.append(td);return td};
 const host=el('button',''),name=el('span',a.name),address=addresses.get(a.id);
 if(address)name.append(el('small',address));
 host.className='host';
 const pic=portrait(a);if(pic)host.append(pic);
 host.append(name);host.setAttribute('data-host',a.id);host.title='選択する';
 host.onclick=()=>focusItem(a.id);cell().append(host);
 if(a.id===selected)tr.className='selectedHost';
 const level=severity(a);
 const badge=el('span',({up:'● ',warn:'▲ ',down:'× ',UNKNOWN:'◇ '})[level]+exact(a));
 badge.className='pill '+level;cell().append(badge);
 if(pingView){
  cell(available(a)&&a.ms!=null?a.ms+' ms':'—');
  cell(a.count==null?'—':a.count+' 回')
 }else{
  cell(a.group);cell(metric(a)==null?'—':metric(a)+(kind==='Temporal'?' 件':' 回'))
 }
 const history=el('div','');history.className='trace';
 for(const point of log?.points||[]){
  const bar=el('i','');bar.className=point.state;
  bar.title=formatSample(point.at)+' '+point.text;history.append(bar)
 }
 history.setAttribute('aria-label',(log?.points||[]).map(x=>x.text).join(' → '));
 cell().append(history);
 if(pingView)cell(formatSample(log?.success));
 cell(mood(a)).className='vibe';
 const locate=el('button','村へ →');locate.className='locate';
 locate.setAttribute('data-host',a.id);locate.title=a.name+' の家を表示';
 locate.onclick=()=>{changeScreen(false);focusItem(a.id);$('view').focus()};
 cell().append(locate);return tr
}
function renderMonitor(){
 const a=rows.find(x=>x.id===selected);
 $('demoTarget').textContent=a?a.name+' で試す':'選択なし';
 if(!tableModeActive)return;
 if(!pingView){
  if(renderMonitor.source!==kind){
    $('condition').value='';$('query').value='';renderMonitor.source=kind
  }
  const k=kind==='Kubernetes';
  $('groupHead').textContent=k?'グループ':'Task Queue / 種別';
  $('metricHead').textContent=k?'再起動':'待ち概算';
  $('metricOrder').textContent=k?'再起動が多い順':'待ち件数が多い順';
  $('tableHint').textContent=k?'再起動数は Pod 単位です。':'待ち件数はキュー単位の概算です。同じキューの行は合算しません。';
  const control=$('condition'),lastFilter=control.value;
  const options=['','issues',...new Set(rows.map(x=>x.state))];
  if(lastFilter&&!options.includes(lastFilter))options.push(lastFilter);
  control.replaceChildren(...options.map(x=>{const o=el('option',x==='issues'?'要確認のみ':x||'すべての状態');o.value=x;return o}));
  control.value=lastFilter
 }
 const matches=monitorRows(),visible=matches.some(x=>x.id===selected);
 $('shared').textContent=a?[a.name,exact(a),pingView&&available(a)&&a.ms!=null?a.ms+' ms':'',mood(a),visible?'':'絞り込み対象外'].filter(Boolean).join('　／　'):'選択なし';
 $('revealHost').disabled=!a;
 $('revealHost').textContent=a&&!visible?'絞り込みを解除して選択行へ':'選択行へ';
 $('clearTable').disabled=!$('query').value&&!$('condition').value;
 const focus=document.activeElement;
 $('matchCount').textContent=matches.length+' / '+rows.length+(pingView?' 台':' 件');
 $('hosts').replaceChildren(...matches.map(monitorRow));
 if(focus?.dataset?.host)for(const b of $('hosts').querySelectorAll('button')){
   if(b.dataset.host===focus.dataset.host&&b.className===focus.className)b.focus({preventScroll:true})
 }
 $('noHosts').hidden=!!matches.length;
 $('noHosts').textContent=rows.length?'条件に合う対象がありません':stamp?'監視対象なし':'データ取得待ち'
}
