'use strict';
let tableModeActive=false, addresses=new Map();
const samples=new Map();
const priority={down:0,warn:1,UNKNOWN:2,up:3};
function recordSamples(items,at){
  const active=new Set(items.map(a=>a.id));
  for(const key of samples.keys())if(!active.has(key))samples.delete(key);
  for(const a of items){
    let log=samples.get(a.id);
    if(!log||log.at>at)log={points:[],success:null};
    if(log.at===at && origin!=='デモ')log.points.pop();
    log.points.push({state:a.state,at,ms:a.ms});
    if(log.points.length>24)log.points.shift();
    log.at=at;
    if(available(a))log.success=at;
    samples.set(a.id,log)
  }
}
function changeScreen(show){
  tableModeActive=show;
  $('mapLayout').hidden=show;
  $('monitor').hidden=!show;
  $('mapMode').setAttribute('aria-pressed',String(!show));
  $('tableMode').setAttribute('aria-pressed',String(show));
  $(show?'demoTable':'demoMap').append($('demo'));
  try{localStorage.setItem('ping.screen',show?'table':'map')}catch{}
}
function switchTo(show){changeScreen(show);render()}
$('mapMode').onclick=()=>switchTo(false);
$('tableMode').onclick=()=>switchTo(true);
try{if(localStorage.getItem('ping.screen')==='table')changeScreen(true)}catch{}
$('query').oninput=$('condition').onchange=$('order').onchange=renderMonitor;
function monitorRows(){
  const term=$('query').value.trim().toLowerCase(),status=$('condition').value;
  const results=rows.filter(a=>(!status||(status==='issues'?!available(a):status===a.state))&&
    (a.name+' '+(addresses.get(a.id)||'')).toLowerCase().includes(term));
  const compare={
    priority:(a,b)=>priority[a.state]-priority[b.state],
    name:(a,b)=>a.name.localeCompare(b.name,'ja',{numeric:true}),
    latency:(a,b)=>(available(b)?b.ms??-1:-1)-(available(a)?a.ms??-1:-1),
    count:(a,b)=>(b.count??-1)-(a.count??-1)
  }[$('order').value];
  return compare?results.sort(compare):results
}
function formatSample(at){
  if(at==null)return '—';
  const d=new Date(at);
  return (d.toDateString()===new Date().toDateString()?'':d.toLocaleDateString('ja-JP')+' ')+d.toLocaleTimeString('ja-JP')
}
function monitorRow(a){
  const tr=el('tr',''),log=samples.get(a.id);
  const cell=(content='')=>{const td=el('td',content);tr.append(td);return td};
  const host=el('button',''),name=el('span',a.name),address=addresses.get(a.id);
  if(address)name.append(el('small',address));
  host.className='host';
  const facePic=portrait(a);
  if(facePic)host.append(facePic);
  host.append(name);
  host.setAttribute('data-host',a.id);
  host.title='選択する';
  host.onclick=()=>focusItem(a.id);
  cell().append(host);
  if(a.id===selected)tr.className='selectedHost';
  const badge=el('span',({up:'● ',warn:'▲ ',down:'× ',UNKNOWN:'？ '})[a.state]+label[a.state]);
  badge.className='pill '+a.state;
  cell().append(badge);
  cell(available(a)&&a.ms!=null?a.ms+' ms':'—');
  cell(a.count==null?'—':a.count+' 回');
  const history=el('div','');history.className='trace';
  for(const point of log?.points||[]){
    const bar=el('i','');bar.className=point.state;
    bar.title=formatSample(point.at)+' '+label[point.state]+(point.ms!=null?' '+point.ms+' ms':'');
    history.append(bar)
  }
  cell().append(history);
  cell(formatSample(log?.success));
  const locate=el('button','村へ');
  locate.setAttribute('data-host',a.id);
  locate.title=a.name+' の家を表示';
  locate.onclick=()=>{changeScreen(false);focusItem(a.id);$('view').focus()};
  cell().append(locate);
  return tr
}
function renderMonitor(){
  $('demoTarget').textContent=selected?selected+' で試す':'選択した家で試す';
  if(!tableModeActive)return;
  const matches=monitorRows();
  const activeButton=document.activeElement;
  const focusId=activeButton?.dataset?.host;
  const focusType=activeButton?.className;
  $('matchCount').textContent=matches.length+' / '+rows.length+' 台';
  $('hosts').replaceChildren(...matches.map(monitorRow));
  if(focusId){
    for(const b of $('hosts').querySelectorAll('button')){
      if(b.dataset.host===focusId&&b.className===focusType)b.focus({preventScroll:true})
    }
  }
  $('noHosts').hidden=matches.length>0;
  $('noHosts').textContent=rows.length?'条件に合う機器がありません':'データ取得待ち'
}
