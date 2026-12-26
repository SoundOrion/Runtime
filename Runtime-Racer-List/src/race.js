// Automatic mode only arms on fresh, continuously healthy live samples.
let race=null,healthySince=null,autoRace=false,waitSeconds=600,ambient=null
try{autoRace=localStorage.getItem('sr.auto')==='1';waitSeconds=Number(localStorage.getItem('sr.delay'))||600}catch{}
let returnTo='monitor'
try{if(localStorage.getItem('sr.returnTo')==='broadcast')returnTo='broadcast'}catch{}
function syncReturn(){
 for(const id of ['backLaunch','backSettings'])$(id).value=returnTo
 $('quitRace').textContent=returnTo==='broadcast'?'中継に戻る':'監視に戻る'
}
for(const id of ['backLaunch','backSettings'])$(id).onchange=()=>{
 returnTo=$(id).value==='broadcast'?'broadcast':'monitor'
 try{localStorage.setItem('sr.returnTo',returnTo)}catch{}
 syncReturn()
}
syncReturn()
function syncAuto(){
 for(let id of ['autoLaunch','autoSettings'])$(id).checked=autoRace
 for(let id of ['delayLaunch','delaySettings']){$(id).value=String(waitSeconds);$(id).disabled=!autoRace}
}
for(let suffix of ['Launch','Settings']){
 function changed(){
 autoRace=$('auto'+suffix).checked;waitSeconds=+$('delay'+suffix).value||600;healthySince=null
 try{localStorage.setItem('sr.auto',autoRace?'1':'0');localStorage.setItem('sr.delay',waitSeconds)}catch{}
 syncAuto();watchRace()
 }
 $('auto'+suffix).onchange=$('delay'+suffix).onchange=changed
}
syncAuto()
function watchRace(){
 const now=Date.now(),bad=ranked().find(h=>level(h)%3)
 const invalid=live&&(failed||now-freshTime>max(90000,period*3000)||freshTime>now+60000||now-stamp>max(90000,period*3000))
 const hazard=live&&(bad||invalid)
 if(race&&(hazard||race.auto&&(!autoRace||!live||all().some(level)))){
 leaveRace(hazard&&bad?bad.host:null,true)
 }
 let eligible=!boardOpen&&autoRace&&live&&!invalid&&!all().some(level)&&$('launch').hidden&&!$('config').open
 if(!eligible)healthySince=null
 else if(!race){
 if(healthySince===null)healthySince=now
 if(now-healthySince>=waitSeconds*1000)enterRace(true)
 }
 $('autoInfo').textContent=!autoRace?'':!live?'自動待機・未接続':!eligible?'自動待機中':'レースまで '+Math.ceil(max(0,waitSeconds-(now-(healthySince??now))/1000))+' 秒'
}
function leaveRace(host,incident=false){
 if(!race)return
 wire.raceNews(null);race=null;healthySince=null;document.body.classList.remove('racing')
 if(ambient){ambient.ctx.close();ambient=null}
 $('soundRace').textContent='音声 OFF'
 stopTour();switchTo(0)
 if(incident){
 document.body.classList.remove('wall');$('wall').classList.remove('active')
 $('launch').hidden=true
 if($('config').open)$('config').close()
 if(host){$('search').value='';$('inc').click();choose(host);switchTo(2)}
 }
 if(returnTo==='broadcast')startBroadcast(host)
 resize()
}
function enterRace(auto=false){
 if(!$('notice').hidden||live&&all().some(h=>level(h)%3)){
 $('launch').hidden=true
 let h=ranked().find(a=>level(a)%3);if(h){choose(h.host);switchTo(2)}
 return
 }
 stopTour();race={auto,course:scene,round:1};newHeat()
 document.body.classList.toggle('racing',true);$('launch').hidden=true;resize();watchRace()
}
// Reuse the monitor's stable host IDs, model assignments and paint indices.
const raceLimit=16
function newHeat(){
 const roster=Array.from(fleet.values()).sort((a,b)=>a.i-b.i)
 const groups=Math.ceil(roster.length/raceLimit)
 const page=(race.round-1)%groups
 const entries=roster.slice(floor(page*roster.length/groups),floor((page+1)*roster.length/groups))
 const count=entries.length
 const cars=entries.map(({i,h},slot)=>{
   const lanes=min(4,count)
   const lane=(slot%lanes-(lanes-1)/2)*.42
   return {i,h,slot,l:0,d:(count-1-slot)*6,s:145,target:145,lane,home:lane,skin:vehicle({h})}
 })
 Object.assign(race,{time:0,finish:0,history:[],lastLap:0,lap:1,cars,groups,page,total:roster.length})
}
$('quitRace').onclick=()=>leaveRace()
$('soundRace').onclick=async()=>{
 if(ambient){ambient.ctx.close();ambient=null;$('soundRace').textContent='音声 OFF';return}
 try{
 let ctx=new AudioContext(),gain=ctx.createGain(),filter=ctx.createBiquadFilter()
 filter.frequency.value=310;gain.gain.value=.048;filter.connect(gain);gain.connect(ctx.destination)
 let engine=[1,2,3.02].map(()=>{let o=ctx.createOscillator();o.type='sawtooth';o.connect(filter);o.start();return o})
 let buf=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate),samples=buf.getChannelData(0)
 for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
 let wind=ctx.createBufferSource(),wg=ctx.createGain();wind.buffer=buf;wind.loop=true;wind.connect(wg);wg.gain.value=.012;wg.connect(ctx.destination);wind.start()
 ambient={ctx,engine,filter,wg};$('soundRace').textContent='音声 ON';await ctx.resume()
 }catch{$('soundRace').textContent='音声利用不可'}
}
function jump(d){if(route)return route.lift(d);let u=(d%800-510)/88;return u>0&&u<1?4*u*(1-u):0}
let cameraChoice=-1
$('angleRace').onclick=()=>{
 cameraChoice=cameraChoice===2?-1:cameraChoice+1
 $('angleRace').textContent=['カメラ 自動','低空追跡','俯瞰追跡','ボンネット'][cameraChoice+1]
}
function raceFrame(dt){
 let r=race;if(!r)return
 r.time+=dt
 if(!r.finish){
 for(let a of r.cars){
 let front=r.cars.find(b=>b!==a&&b.d>a.d&&b.d-a.d<18&&abs(b.lane-a.lane)<.29)
 if(front){let lane=[-.66,-.22,.22,.66].find(x=>!r.cars.some(b=>b!==a&&abs(b.d-a.d)<16&&abs(x-b.lane)<.3));if(lane!==undefined)a.pass=lane}
 let lane=a.pass??a.home
 a.lane+=cl(lane-a.lane,-dt*.8,dt*.8)
 let boost=(a.d+73*a.i+130)%610<105
 a.thrust=(a.thrust||0)+((boost?1:0)-(a.thrust||0))*min(1,dt*6)
 a.draft=r.cars.some(b=>b!==a&&b.d>a.d+6&&b.d<a.d+31&&abs(b.lane-a.lane)<.25)
 a.boost=boost;a.target=237+30*sin(r.time*.61+a.i*3)+16*cos(a.i+r.round)+65*boost+cl((r.cars.reduce((m,b)=>m+b.d,0)/r.cars.length-a.d)*.58,-24,32)+15*a.draft-48*abs(route?route.bend(a.d+28):sin(a.d*.012))
 if(front&&abs(front.lane-a.lane)<.25&&front.d-a.d<9)a.target=min(a.target,front.s-12);a.s+=cl(a.target-a.s,-88*dt,58*dt);a.d+=a.s*dt/3.6
 }
 r.history.push({time:r.time,cars:r.cars.map(a=>({...a}))})
 while(r.history[0].time<r.time-3)r.history.shift()
 if(max(...r.cars.map(a=>a.d))>=3200)r.finish=r.time
 }else if(r.time-r.finish>=6){
 r.course=(r.course+1)%skies.length;r.round++;if(routeMode==='auto')route=makeRoute(routeNumber());newHeat()
 }
 let replay=!!r.finish,frame=replay?r.history.find(x=>x.time>=r.finish-3+(r.time-r.finish)/2)||r.history.at(-1):r
 let sorted=frame.cars.slice().sort((a,b)=>b.d-a.d)
 wire.raceNews(r,sorted[0])
 let cam=replay?1:cameraChoice>=0?cameraChoice:[0,2,0,1][floor(frame.time/9)%4]
 let v=replay?sorted[0]:cam===1?sorted[floor(sorted.length/2)]:frame.cars.at(-1)
 let old=[mode,road,scene,turn]
 mode=2;road=v.d;scene=r.course;turn=route?motion*route.bend(road):motion*(.78*sin(road*.012)+.20*sin(road*.026))
 let hood=cam===2,air=jump(v.d)
 let lens=lensFor(v.s,v.thrust||0,cam,v.lane*(hood?.78:.69))
 const eye=hood?1:cam===1?.68:.81,follow=lens.depth/eye
 c.save()
 c.translate(W/2,H/2);c.rotate(-turn*.047*lens.rush);c.scale(1.09,1.09);c.translate(-W/2,-H/2)
 let hz=H*((cam===1?.31:hood?.47:.43)+motion*(.046*(route?route.hill(road):sin(road*.022))-air*.05+.0015*sin(road*1.19)))
 const proj=highway(hz,4,lens)
 const tint=(1-cos(frame.time*PI/12))/2
 box(0,0,W,H,grad(0,H,'rgba(5,13,58,'+(.68*tint)+')','rgba(10,15,36,'+(.5*tint)+')'))
 let dusk=grad(0,H,'#ff893000','#ff893000');dusk.addColorStop(hz/H,'rgba(255,133,46,'+(.36*sin(frame.time*PI/12)**2)+')');box(0,0,W,H,dusk)

 let ramp=route?route.ramp(v.d):(510-v.d%800+800)%800
 if(ramp<185&&ramp>1){
 let edge=proj(eye*follow/(follow+ramp)),base=proj(eye*follow/(follow+max(.1,ramp-30)))
 for(let k=0;k<12;k++){
 let u=k/6-1
 c.beginPath();c.moveTo(base.x+base.r*u,base.y);c.lineTo(edge.x+edge.r*u,edge.y-edge.r*.085);c.lineTo(edge.x+edge.r*(u+1/6),edge.y-edge.r*.085);c.lineTo(base.x+base.r*(u+1/6),base.y);c.closePath();c.fillStyle=k%2?'#344457':'#40536a';c.fill()
 }
 line(edge.x-edge.r,edge.y-edge.r*.085,edge.x+edge.r,edge.y-edge.r*.085,max(2,edge.r*.018),'#7fffea')
 }
 for(let a of sorted){
 let d=a.d-v.d
 if((hood&&a===v)||d< -follow*.29||d>220)continue
 let t=eye*follow/(follow+d),b=proj(t),w=b.r*.298
 let drift=cl((abs(turn)-.62)*3,0,1)
 let x=b.x+a.lane*b.r*.79-turn*drift*w*.09,y=b.y
 let next=route?route.ramp(a.d):(510-a.d%800+800)%800
 let lift=jump(a.d)*w*.86+max(cl(1-next/30,0,1),cl(1-(1600-next)/38,0,1))*b.r*.085
 if(lift)oval(x,y,w*.55,w*.075,'#0005')
 c.save();c.translate(x,y-lift);c.rotate(turn*(.03+drift*.085))
 if(drift&&!lift&&a.skin.kind==='gt'){
 for(let u of [-1,1])for(let j=0;j<7;j++){
 let q=(r.time*1.9+j/7)%1
 c.globalAlpha=drift*.21*(1-q)
 oval(w*(u*.39+q*turn*.45),w*(q*.28-.05),w*(.04+q*.13),w*(.03+q*.09),'#edf3ff')
 }
 c.globalAlpha=1
 }
 if(a.boost&&a.skin.kind!=='jet')for(let s of [-1,1]){let X=w*s*.135;c.beginPath();c.moveTo(X-w*.04,-w*.13);c.lineTo(X+w*.04,-w*.13);c.lineTo(X,w*.34);c.fillStyle=grad(-w*.13,w*.47,'#b8fcff','#00aaff00');c.fill()}
 car(a,0,0,w,w,false);c.restore()
 }
 c.restore()
 speedLight(lens,hz)
 if(hood)frontBody()
 hits=[]
 raceHUD(sorted,v)
 const size=cl(W*.034,20,45)
 c.save();c.shadowColor='#020519';c.shadowBlur=8
 text((sorted.indexOf(v)+1)+' / '+sorted.length,78,38,size,'#ddff52')
 text('LAP '+min(2,1+floor(v.d/1600))+' / 2',78,74,15,'white')
 text(replay?'REPLAY  •  #'+(sorted[0].i+1):frame.time.toFixed(2)+' s',W/2,44,size*.78,'white')
 text('#'+(v.i+1)+'  '+v.h.host,W/2,74,15,'white',W*.36)
 const groupInfo=r.groups>1?'   •   GROUP '+(r.page+1)+'/'+r.groups+'   •   全'+r.total+'台':''
 text('RACE '+r.round+'   /   CAM 0'+(cam+1)+groupInfo,W/2,94,12,'#b4dfe9',W*.42)
 let action=jump(v.d)?'AIR':route&&ramp<125?'JUMP  '+round(ramp)+' m':v.boost?'BOOST':v.draft?'SLIPSTREAM':abs(turn)>.7?'DRIFT':''
 if(action)text(action,W/2,max(121,H*.21),size*.74,'#ddff52')
 c.restore()
 if(ambient){
 let {engine,ctx,filter,wg}=ambient
 engine.forEach((o,k)=>o.frequency.setTargetAtTime((49+v.s%55*.78)*[1,2,3.02][k],ctx.currentTime,.065))
 filter.frequency.value=170+v.s*1.4;wg.gain.value=.000045*v.s
 }
 ;[mode,road,scene,turn]=old
}
