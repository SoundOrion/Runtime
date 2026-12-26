// 受信したスナップショット同士の差分だけを使用。絞り込みでは発火しない。
'use strict';
let trip=null, greetings=new Map(), workSites=new Map(), weather='clear';
let villageKey='', total=0, streak=0, previousOK=false, lastSample=0, stored=true;
const available=a=>a.state==='up';
const wakeTimes=arrivals;
const dayMs=86400000;
function observeLife(now,prior,current){
 const demo=origin==='デモ',single=origin==='CSV 表示';
 const key='ping.life.1.'+JSON.stringify([origin,args.get('input'),'ping']);
 if(!prior||key!==villageKey){
   trip=null;greetings.clear();workSites.clear();
   villageKey=key;total=streak=lastSample=0;previousOK=false;stored=true;
   if(native&&!single)try{
     const n=Number(localStorage.getItem(key));if(Number.isSafeInteger(n)&&n>0)total=n
   }catch{stored=false}
 }
 const ok=rows.length>0&&rows.every(available);
 const dt=stamp-lastSample;
 if(!single&&ok&&previousOK&&dt>0&&dt<=(demo?10000:period*2500)){
   const span=demo?dt*dayMs/5000:dt;
   streak+=span;total+=span;
   if(native&&!single)try{localStorage.setItem(key,String(total))}catch{stored=false}
 }else if(!ok||!previousOK||dt<0||dt>(demo?10000:period*2500))streak=0;
 previousOK=ok;lastSample=stamp;
 const days=Math.floor(total/dayMs);
 const format=n=>n>=dayMs?Math.floor(n/dayMs)+'日':Math.floor(n/60000)+'分';
 $('growth').textContent=single?'単一時点の記録':
   (demo?'デモ 5秒＝1日　':'')+'全台応答　累計 '+format(total)+' ／ 連続 '+format(streak)+(stored?'':'（保存不可）');
 $('milestone').textContent=single?'':days>=100?'100日記念の金の星':days>=30?'記念樹が満開です':days>=7?'記念樹が育ちました':days>=1?'花壇ができました':'1日で花壇ができます';
 if(!prior)return;
 const added=rows.filter(a=>!old.has(a.id));
 const gone=[...old.values()].filter(a=>!current.has(a.id));
 for(const [id,t] of greetings)if(!current.has(id)||now-t>4000)greetings.delete(id);
 for(const [id,t] of workSites)if(!current.has(id)||now-t>5000)workSites.delete(id);
 for(const a of rows){
   const before=old.get(a.id);
   if(!before)workSites.set(a.id,now);
   if(available(a)&&(!before||!available(before)))greetings.set(a.id,now);
 }
 if(added.length||gone.length){
   const next=added[0],prev=gone[0];
   trip={at:now,next,prev,inCount:added.length,outCount:gone.length};
   note('引っ越し　'+[added.length?'参加 '+added.length+' 件':'',gone.length?'退出 '+gone.length+' 件':''].filter(Boolean).join(' ／ '))
 }
}
function recent(map,id,ms){return Date.now()-(map.get(id)??-Infinity)<ms}
function friend(seed,x,y,s,wave=0){
 c.save();c.translate(x,y);c.scale(s,s);
 oval(0,1,21,6,'#29392b45');
 for(const d of [-1,1])oval(6*d,-4,5,6,'#594139');
 plush(seed,false,false,paints[seed%6],{hand:wave},0,true);c.restore()
}
function moveVan(){
 if(!trip||quiet)return;
 const t=(Date.now()-trip.at)/4800;
 if(t<0||t>=1)return;
 const leaving=!trip.next;
 const x=leaving?151-260*t*t:-102+271*(1-(1-t)**3);
 c.save();c.translate(x,360);
 c.globalAlpha=Math.min(1,(1-t)*5);
 if(trip.prev)friend(hash(trip.prev.id),-19,-16,.61,18+7*Math.sin(t*30));
 if(trip.next)friend(hash(trip.next.id),trip.prev?17:0,-16,.6,16+6*Math.sin(t*28));
 const caption=trip.next&&trip.prev?'出入り':leaving?'またね':'ようこそ';
 plaque(caption+(trip.inCount+trip.outCount>1?'  '+(trip.next?'+'+trip.inCount:'')+(trip.prev?' −'+trip.outCount:''):''),0,-81,'#fff4cb','#673e2e',14);
 if(leaving)c.scale(-1,1);
 box(-53,-26,84,26,5,'#ca7040');box(-52,-23,80,6,2,'#ffdd84');
 box(27,-43,35,42,8,'#38867a');box(32,-38,24,18,5,'#c5f0ec');
 box(55,-15,9,7,2,'#fff192');box(-55,-6,120,8,4,'#654335');
 for(const d of [-33,42]){
   oval(d,1,11,11,'#39323b');oval(d,1,6,6,'#fff0bc');
   oval(d+3*Math.cos(t*40),1+3*Math.sin(t*40),2,2,'#af7946')
 }
 c.restore()
}
function buildSite(l){
 const pending=l.items.some(a=>a.state==='warn');
 if(!pending&&(quiet||!l.items.some(a=>recent(workSites,a.id,2500))))return;
 c.save();c.translate(l.x,l.y);c.scale(l.scale,l.scale);
 for(const d of [-1,1]){
   const u=d*84;
   line([u,-104],[u,1],'#775239',6);
   line([u,-104],[u,-88],'#ffd767',8);
   for(let i=0;i<3;i++)line([u-10,-76+i*27],[u+10,-76+i*27],'#ffcd65',5)
 }
 line([-88,-103],[88,-103],'#946042',5);
 for(let j=0;j<11;j++)fill([[-82+j*15,-101],[-70+j*15,-101],[-76+j*15,-90]],j%2?'#ffe4a4':'#ed8147');
 c.restore()
}
function helmet(){
 oval(0,-61,24,15,'#f9b631');box(-26,-63,52,6,3,'#ffdc4b');
 box(-3,-76,6,14,2,'#ffec87');box(-10,-69,20,4,2,'#fff8d5')
}
function gardenLife(dark){
 const days=Math.floor(total/dayMs);
 c.save();c.translate(199,218);
 if(days>=1)for(let j=0;j<6;j++)flower(-27+j*11,7+Math.sin(j)*4,4,j%2?'#fffbee':'#ff9a80');
 if(days>=7)pine(0,0,days>=30?.88:.58,2);
 if(days>=30)for(let i=0;i<5;i++)flower(i*10-20,-48+7*Math.sin(i*5),4,'#fff7ba');
 if(days>=100){
   glow(0,-81,44,'#ffdc79b9');
   fill(Array.from({length:10},(_,j)=>[Math.sin(j*Math.PI/5)*(j%2?8:17),-81-Math.cos(j*Math.PI/5)*(j%2?8:17)]),'#ffdb51');
   plaque('100',0,1,'#ffdd80','#754730',13)
 }
 c.restore();
 if(quiet)return;
 // 河岸の案内役は名簿に入らない。ひかえめでは非表示。
 c.save();c.translate(188,497);
 const s=Math.sin(time*2);
 if(weather==='rain'){
   friend(7,0,0,.69);
   line([12,-20],[12,-60],'#694e3c',3);
   c.beginPath();c.arc(10,-53,33,Math.PI,TAU);c.fillStyle='#f78564';c.fill();
   for(let i=-1;i<=1;i++)oval(10+i*22,-53,11,5,'#ed7660');
 }else if(dark){
   friend(7,-40,0,.59);friend(6,40,0,.58);
   glow(0,-12,70,'#ffb642b9');
   for(const d of [-1,1])line([-13,d*5],[13,-d*5],'#905539',6);
   for(let i=-1;i<=1;i++)oval(i*6,-10,7,12+4*Math.sin(time*5+i),'#fa813a');
   oval(0,-8,6,8+s,'#ffeb93')
 }else if(Math.floor(time/10)%3===0){
   friend(7,0,0,.65);
   line([-6,-12],[-48,-55+s*2],'#75512c',3);line([-48,-55+s*2],[-68,6+s],'#fffcdf',1);
   oval(-68,6+s,4,5,'#f46347');oval(-68,8+s,4,2,'#fff')
 }else if(Math.floor(time/10)%3===1){
   friend(7,-12,0,.65);box(0,-18,18,13,4,'#478fb0');line([14,-12],[29,-20],'#478fb0',5);
   for(let i=0;i<6;i++)oval(30+i*2, -18+20*((time+i/6)%1),1.6,2.5,'#abebff');
   for(let i=0;i<3;i++)flower(25+i*10,4,4,'#ffcca8')
 }else{
   box(-35,-20,70,19,4,'#ac643d');box(-39,-3,78,7,3,'#d5a362');
   friend(7,-18,0,.56,10+s*9);friend(6,18,0,.56,10-s*9);
   for(let j=0;j<3;j++)oval(-8+8*j,-49+s,2,2,'#ffffe0')
 }
 c.restore()
}
function shower(){
 if(weather!=='rain')return;
 tint(.13,'#395871');
 if(!quiet)for(let i=0;i<115;i++){
   const y=(time*226+i*137)%715-15,x=(i*257+1250-y*.17)%1230;
   line([x,y],[x-2,y+10],'#e0f5ff8a',1.6)
 }
}
