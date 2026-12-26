'use strict';
const measurement=a=>a.state==='up'?(a.ms==null?'応答あり':a.ms+' ms'):
  a.state==='UNKNOWN'?'測定値なし':'連続失敗 '+(a.count==null?'—':a.count+' 回');
const resident=(name,state,ms,count)=>({id:name,name,group:name,state,ms,count});
function parse(csv){
  if(!csv)throw Error('監視データを取得できません');
  const [header,...lines]=csv.trim().split(/\r?\n/);
  if(header!=='time,host,parent,cpu,memory,queue,latency,errors,mbps,status,failures'||!lines.length||lines.length>64)
    throw Error('ServerCity の live.csv（1～64台）を指定してください');
  const names=new Set();
  let at;
  const items=lines.map((line,i)=>{
    const cells=line.split(',');
    const [iso,name,,,,,ms,,,status,count]=cells;
    const t=Date.parse(iso);
    if(cells.length!==11||!name||name.length>64||names.has(name.toLowerCase())||
      !Number.isFinite(t)||(i&&t!==at)||!['up','warn','down','unknown'].includes(status)||
      !/^\d{0,10}$/.test(ms)||!/^\d{0,10}$/.test(count))
      throw Error('CSV の '+(i+2)+' 行目を確認してください');
    names.add(name.toLowerCase());at=t;
    return resident(name,status==='unknown'?'UNKNOWN':status,ms===''?null:Number(ms),count===''?null:Number(count))
  });
  return {at,items}
}
function accept({at,items}){
  const now=Date.now();
  if(at!==stamp)last=now;
  else if(origin!=='デモ')trend.pop();
  stamp=at;
  for(const a of items){
    const before=old.get(a.id);
    if(before && before.state!==a.state){
      const back=a.state==='up'&&before.state==='down';
      if(back)arrivals.set(a.id,now);else arrivals.delete(a.id);
      note(a.name+'　'+(back?'通信復旧・おはよう！':label[before.state]+' → '+label[a.state]))
    }
  }
  recordSamples(items,at);
  rows=items;
  const current=new Map(rows.map(a=>[a.id,a]));
  observeLife(now,old.size>0,current);
  for(const [id,t] of arrivals)if(!current.has(id)||now-t>3500)arrivals.delete(id);
  old=current;
  trend.push(rows.filter(a=>a.state==='up').length);
  trend=trend.slice(-24);
  if(!events.length)note('観測開始　'+rows.length+' 台');
  error('');render()
}
function startView(source,data){
  samples.clear();$('query').value=$('condition').value='';
  origin=source;page=0;selected=filter=$('search').value='';
  events=[];trend=[];arrivals.clear();old.clear();stamp=0;
  tour=false;camera.scale=1;placeCamera(0,0);
  accept(data)
}
function unavailable(msg){
  if(lastError===msg)return;
  rows=rows.map(a=>resident(a.id,'UNKNOWN',null,null));
  previousOK=false;streak=0;
  $('growth').textContent='測定待ち・連続記録を中断';
  greetings.clear();arrivals.clear();trip=null;workSites.clear();
  error(msg);render()
}
function getData(csv){
  try{
    const data=parse(csv);
    if(args.get('input')!=='Manual' && Date.now()-data.at>staleMs){
      if(!rows.length){rows=data.items;stamp=data.at}
      unavailable('観測時刻が古いため、現在の状態は不明です');return
    }
    if(args.get('input')!=='Manual'&&data.at<stamp)throw Error('観測時刻が逆転しました');
    accept(data)
  }catch(e){unavailable(e.message)}
}
const staleMs=Math.max(period*3000,25000);
function checkFreshness(){
  if(!lastError&&Date.now()-last>staleMs)unavailable('監視データの更新停止・現在の状態は不明です')
}
function unpack(value){
  return parse(new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(value),ch=>ch.charCodeAt(0))))
}
function initialView(){
  const snapshot='__SNAPSHOT__';
  if(!args.has('input') && snapshot && !snapshot.startsWith('_')){
    try{return startView('CSV 表示',unpack(snapshot))}
    catch(e){reset();error('snapshot.csv　'+e.message);return}
  }
  reset()
}
function reset(){
  const demo='__SYSTEM__';
  if(demo && !demo.startsWith('_')){
    const data=unpack(demo);
    data.at=Date.now();
    return startView('デモ',data)
  }
  startView('デモ',{at:Date.now(),items:['WEB-01','DB-01','NAS-01','VPN-01','MAIL-01','BACKUP-01'].map((name,i)=>
    resident(name,i===4?'down':i===2?'warn':'up',[3,6,null,18,null,8][i],i===4?3:i===2?1:0))})
}
function simulate(toggle){
  if(origin!=='デモ')return;
  const items=rows.map(a=>{
    if(a.id!==selected)return a;
    const n=toggle?(warn(a)?0:3):a.count+1;
    return resident(a.name,n>=3?'down':n?'warn':'up',n?null:4,n)
  });
  accept({at:Date.now(),items})
}
