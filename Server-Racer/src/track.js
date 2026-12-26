// Closed polar spline sampled at equal travel distances (1 sample per 5 m).
function makeRoute(code){
 let seed=code
 const rand=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296)
 const phases=Array.from({length:8},()=>rand()*2*PI)
 const aspect=.55+.31*rand(),direction=rand()<.5?-1:1
 const amp=[.1+.14*rand(),.08+.09*rand(),.04+.07*rand(),.025+.042*rand()]
 const raw=[],lengths=[0]
 for(let i=0;i<=1280;i++){
  const t=direction*i*PI/640
  let radius=1
  for(let j=0;j<4;j++)radius+=amp[j]*cos((j+2)*t+phases[j])
  const x=radius*cos(t),y=aspect*radius*sin(t)
  if(i)lengths.push(lengths[i-1]+Math.hypot(x-raw[i-1][0],y-raw[i-1][1]))
  raw.push([x,y])
 }
 const path=[]
 for(let i=0,j=1;i<320;i++){
  let s=i*lengths[1280]/320
  while(lengths[j]<s)j++
  let f=(s-lengths[j-1])/(lengths[j]-lengths[j-1])
  path.push(raw[j].map((x,k)=>raw[j-1][k]*(1-f)+x*f))
 }
 function at(i){return path[(i+320)%320]}
 const angles=path.map(([x,y],i)=>{
  const [a,b]=at(i-6),[u,v]=at(i+6)
  return Math.atan2((x-a)*(v-y)-(y-b)*(u-x),(x-a)*(u-x)+(y-b)*(v-y))
 })
 const turns=angles.map((_,i)=>{
  let sum=0
  for(let j=-9;j<=9;j++)sum+=(10-abs(j))*angles[(320+i+j)%320]
  return Math.tanh(sum*.041)
 })
 let start=0
 for(let i=1;i<320;i++)if(abs(turns[i])<abs(turns[start]))start=i
 const hills=path.map((_,i)=>.64*sin(i*PI/80+phases[4])+.36*sin(i*PI/32+phases[5]))
 function sample(table,d){
  let t=((d/5+start)%320+320)%320,i=floor(t)
  return table[i]+(table[(i+1)%320]-table[i])*(t-i)
 }
 const bend=d=>sample(turns,d),hill=d=>sample(hills,d)
 const ramps=[]
 for(let n=0,count=1+floor(rand()*3);n<count;n++){
  let best=Infinity
  for(let j=0;j<32;j++){
   let d=round((210+n*1300/count+rand()*(1300/count-210))/5)*5
   let score=abs(bend(d))+abs(bend(d+40))+abs(bend(d+85))
   if(score<best){best=score;ramps[n]=d}
  }
 }
 function ramp(d){return min(...ramps.map(x=>((x-d)%1600+1600)%1600))}
 function lift(d){
  for(const x of ramps){
   const u=(((d-x)%1600+1600)%1600)/88
   if(u<=1)return 4*u*(1-u)
  }
  return 0
 }
 const xs=path.map(p=>p[0]),ys=path.map(p=>p[1])
 const cx=(min(...xs)+max(...xs))/2,cy=(min(...ys)+max(...ys))/2
 const scale=min(128/(max(...xs)-min(...xs)),86/(max(...ys)-min(...ys)))
 return {code,bend,hill,ramps,ramp,lift,point:d=>[(sample(xs,d)-cx)*scale,(sample(ys,d)-cy)*scale]}
}
// Auto uses a fresh seed for each heat; pin reproduces exactly the same 1.6 km circuit.
function routeNumber(previous){
 const code=100000+floor(Math.random()*900000)
 return code===previous?(previous===999999?100000:previous+1):code
}
const routePrefKey='sr.route.v1'
let routeMode='auto',route=makeRoute(routeNumber()),routeUsed=false
try{
 const pref=JSON.parse(localStorage.getItem(routePrefKey))
 if(pref?.mode==='pin'&&/^[1-9]\d{5}$/.test(pref.code)){
  routeMode='pin';route=makeRoute(+pref.code)
 }else if(pref?.mode==='classic'){
  routeMode='classic';route=null
 }
}catch{}
function nextRaceRoute(){
 if(routeMode==='auto'&&routeUsed)route=makeRoute(routeNumber(route?.code))
 routeUsed=true
}
function routePreview(){
 const a=$('routeMap'),p=a.getContext('2d'),mode=$('routeMode').value,code=$('routeCode').value
 $('routeCode').disabled=mode==='classic'
 p.clearRect(0,0,a.width,a.height)
 if(mode!=='classic'&&!/^[1-9]\d{5}$/.test(code)){
  $('routeCode').setAttribute('aria-invalid','true');return
 }
 $('routeCode').removeAttribute('aria-invalid')
 const r=mode==='classic'?null:makeRoute(+code)
 p.beginPath()
 if(r){
  for(let i=0;i<=320;i++){let [x,y]=r.point(i*5);p.lineTo(80+x,52+y)}
  p.closePath()
 }else p.ellipse(80,52,64,43,0,0,2*PI)
 p.strokeStyle='#66efd2';p.lineWidth=4;p.stroke()
 if(r)for(const d of [0,...r.ramps]){
  let [x,y]=r.point(d);p.fillStyle=d?'#ffba50':'#fff';p.fillRect(x+76,y+48,8,8)
 }
}
function editRoute(){
 $('routeMode').value=routeMode
 $('routeCode').value=String(routeMode==='auto'&&routeUsed?routeNumber(route?.code):route?.code||routeNumber())
 routePreview()
}
$('routeMode').onchange=routePreview
$('routeCode').oninput=()=>{$('routeMode').value='pin';routePreview()}
$('shuffleRoute').onclick=()=>{$('routeCode').value=String(routeNumber(+$('routeCode').value));if($('routeMode').value==='classic')$('routeMode').value='auto';routePreview()}
function commitRoute(){
 const mode=$('routeMode').value,code=$('routeCode').value
 if(mode!=='classic'&&!/^[1-9]\d{5}$/.test(code)){alert('コース番号は100000〜999999で指定してください');$('routeCode').focus();return false}
 routeMode=mode;route=mode==='classic'?null:makeRoute(+code);routeUsed=false
 try{localStorage.setItem(routePrefKey,JSON.stringify({mode,code}))}catch{}
 return true
}
editRoute()
let turn=0,motion=1,delta=.016
$('motion').onchange=e=>motion=[1,.42,0][e.target.selectedIndex]
const noise=rnd,tau=2*PI,clamp=cl
function foliage(){
 let tex=document.createElement('canvas');tex.width=340;tex.height=370
 let m=tex.getContext('2d')
 m.fillStyle='#413523';m.fillRect(162,150,14,220)
 for(let i=0;i<60;i++){
 let a=noise(i)*tau,r=Math.sqrt(noise(i+922))*122,cx=170+r*Math.cos(a),cy=162+r*Math.sin(a)*.92
 m.strokeStyle='#463c22';m.lineWidth=4;m.beginPath();m.moveTo(168,310);m.lineTo(cx,cy);m.stroke()
 }
 for(let i=0;i<145;i++){
 let a=noise(i)*tau,r=Math.sqrt(noise(i+922))*118,cx=170+r*Math.cos(a),cy=167+r*Math.sin(a)*.96
 let sun=clamp((cx*.6-cy+150)*.12,0,29)
 for(let j=0;j<95;j++){
 let b=noise(i*150+j)*tau,d=noise(i+j*45)*45,u=Math.floor(sun+noise(i*j+2)*9-d*.12-Math.sin(b)*9)
 m.fillStyle='hsl('+(103-u*.52)+',44%,'+Math.max(12,13+u)+'%)'
 m.beginPath();m.arc(cx+Math.cos(b)*d,cy+Math.sin(b)*d,2+noise(i*48+j)*6,0,tau);m.fill()
 }
 }
 return tex
}
function grandstand(){
 let tex=document.createElement('canvas');tex.width=768;tex.height=336
 let m=tex.getContext('2d')
 m.fillStyle='#19283e';m.fillRect(0,0,768,336)
 for(let i=0;i<9000;i++){
 let a=noise(i)*768,b=48+noise(i*7)*202
 m.fillStyle=['#dbe3eb','#484975','#dae7fd','#244893','#ce392e','#d5a485','#071126','#7495a8'][i%8]
 m.fillRect(a,b,3+noise(i+21)*4,5)
 }
 for(let i=0;i<8;i++){
 m.fillStyle='#121b34';m.fillRect(i*96,0,6,290)
 m.fillStyle='#d4e5ec';m.fillRect(i*96,0,3,290)
 }
 m.fillStyle='#d5e2ed';m.fillRect(0,0,768,17)
 m.fillStyle='#131d2b9c';m.fillRect(0,17,768,90)
 m.fillStyle='#b9cadd';m.fillRect(0,244,768,5)
 m.fillStyle='#e22c25';m.fillRect(0,259,768,70)
 m.fillStyle='#fff';m.font='italic 900 44px Arial';m.fillText('SERVER   ///   RACER',30,310)
 return tex
}
const oak=foliage(),stand=grandstand()
const textures=new Map()
function texture(key,w,h,paint){
 if(!textures.has(key)){
 const cv=document.createElement('canvas');cv.width=w;cv.height=h;paint(cv.getContext('2d'));textures.set(key,cv)
 }
 return textures.get(key)
}
function tower(n){
 return texture('city'+n,200,540,p=>{
 let g=p.createLinearGradient(0,0,200,0)
 for(let [x,col] of [[0,'#132448'],[.58,'#324069'],[.6,'#121533'],[1,'#080e26']])g.addColorStop(x,col)
 p.fillStyle=g;p.fillRect(0,12,200,528)
 p.fillStyle='#16213a';p.fillRect(28,4,95,10)
 let neon=['#f95cb6','#67d7ff','#ff9457'][n%3]
 for(let i=0;i<43;i++){
 p.fillStyle='#060e24a9';p.fillRect(0,17+12*i,200,9)
 for(let j=0;j<18;j++){
 let f=rnd(i*101+n*521+j)
 p.fillStyle=f<.52?'#253353':f<.68?'#658aba':f<.93?'#b2ddff':'#ffe5a5'
 p.fillRect(4+j*11,18+i*12,7,5)
 }}
 p.shadowBlur=9;p.shadowColor=neon;p.fillStyle=neon;p.fillRect(0,12,200,3);p.fillRect(119,12,2,523);p.fillRect(27,1,4,3)
 })
}
function reef(n){
 return texture('reef'+n,360,360,p=>{
 let k=n*151
 const r=()=>rnd(++k)
 function branch(x,y,a,len,level){
 let X=x+sin(a)*len,Y=y-cos(a)*len
 p.beginPath();p.moveTo(x,y);p.lineTo(X,Y);p.strokeStyle=['#ffb896','#ff7593','#ec677d','#b24677','#784c76','#453860','#203554'][level];p.lineCap='round';p.lineWidth=1+level*1.6;p.stroke()
 if(level)for(let u of [-1,1])branch(X,Y,a*.79+u*(.24+r()*.55),len*(.6+r()*.24),level-1)
 }
 for(let i=0;i<15;i++){
 let x=r()*330,y=120+r()*158;p.fillStyle='#075466'
 p.beginPath();p.moveTo(x,360);p.quadraticCurveTo(x+80,300,x,y);p.quadraticCurveTo(x+40,300,x-15,360);p.fill()
 }
 for(let i=0;i<7;i++)branch(60+r()*235,352,r()-.5,45+r()*40,6)
 for(let i=0;i<260;i++){
 let x=r()*360,y=352-r()*65;p.fillStyle=['#144668','#156078','#048990','#253455'][i%4]
 p.beginPath();p.arc(x,y,3+r()*12,0,tau);p.fill()
 }
 })
}
function themedEdge(style,s,id,j,b,h,panel,strip){
 let sea=style===5,city=style===2,orbit=style===3
 let light=sea?'#74fff3':city?(s<0?'#ff4384':'#66ccff'):orbit?'#5fffee':'#bbd1de'
 strip(1,50,sea?'#04516b':city?'#101533':orbit?'#544477':'#404851')
 strip(.94,1,id%5<3?'#1f354b':light);strip(.934,.94,'#e0fcff')
 strip(1,1.07,'#1b2a42')
 strip(.78,.93,light+'0c')
 let x=b.x+s*b.r*1.17,y=b.y,seed=id+s*37
 if(j<48){
 if(city&&id%3===0&&x>-h*.2&&x<W+h*.2){
 let w=h*(.37+.24*rnd(seed+10)),height=h*(.58+1.1*rnd(seed))
 c.drawImage(tower(abs(seed)%7),x+s*w*.36-w*.5,y-height,w,height)
 }else if(orbit&&id%6===0){
 c.save();c.translate(x,y);c.scale(s*h,h)
 c.beginPath();c.moveTo(0,0);c.lineTo(.14,-1.12);c.lineTo(.37,-1.39);c.lineTo(.35,0);c.closePath();c.fillStyle=grad(-1.39,1.39,'#444365','#0f1930');c.fill()
 line(.05,0,.176,-1.09,.012,light);line(.34,0,.356,-1.36,.017,'#b1a3e4')
 for(let i=0;i<7;i++)line(.18,-.3-i*.055,.31,-.34-i*.055,.009,'#8ca4c5')
 c.restore()
 }else if(sea&&id%2===0&&x>-h*.3&&x<W+h*.3){
 let w=h*(.42+.53*rnd(seed))
 c.drawImage(reef(abs(seed)%5),x+s*w*.29-w/2,y-w,w,w)
 for(let k=0;k<4;k++){
 let z=(phase*.19+rnd(seed+k))%1
 oval(x+s*w*(.14+.1*sin(z*7+k)),y-w*(.5+z),h*.009,h*.009,'#b2ffff6c')
 }
 }
 }
 for(let [u,v,col] of [[0,.135,sea?'#052d48aa':'#152038'],[.072,.095,light],[.127,.135,'#f1f7ff']])panel(s*1.06,s*1.06,u,v,col)
 if(id%5===0&&j<32)panel(s*1.06,s*1.06,0,.133,'#0a182a')
}
function atmosphere(hz,style){
 const sea=style===5
 const tone=sea?'#49d6f0':style===2?'#a09cff':style===3?'#ffd7d7':'#f9e3bd'
 box(0,hz-H*.14,W,H*.14,grad(hz-H*.14,H*.14,tone+'00',tone+'55'))
 box(0,hz,W,H*.24,grad(hz,H*.24,tone+'55',tone+'00'))
 if(sea){
 c.save();c.globalCompositeOperation='screen'
 for(let i=0;i<17;i++){
 let x=W*(rnd(i)*1.6-.3+.03*sin(phase*.55+i))
 c.beginPath();c.moveTo(x,0);c.lineTo(x+W*.028,0);c.lineTo(x-W*.19,H);c.lineTo(x-W*.31,H);c.fillStyle=grad(0,H,'#6effff15','#35dfff00');c.fill()
 }
 c.restore()
 }
 const shade=c.createRadialGradient(W*.5,H*.46,0,W*.5,H*.46,Math.hypot(W,H)*.54)
 shade.addColorStop(.5,'#08111e00');shade.addColorStop(1,'#03091c89');box(0,0,W,H,shade)
}

// Forward projection. One metre of road and one metre of traffic use the same depth scale.
function lensFor(speed,boost,view,lane=0){
 const rush=cl(speed/300,0,1),power=(race?1:.58)*motion
 const wide=(rush*.20+.075*boost)*power
 const depth=(view===1?11.8:view===2?4.6:7.5)*(1-wide)
 const width=(view===1?.68:view===2?1.34:1.04)*cl(H*1.66/W,.79,1.34)
 return {depth,width,power,rush,boost,lane,view}
}
function speedLight(cam,hz){
 const k=cam.power*cl((cam.rush-.25)*1.3,0,1)
 if(!k)return
 let vx=W*(.5+turn*.16),vy=hz
 c.save()
 for(let i=0;i<64;i++){
 let u=(rnd(i+202)+road*.017)%1
 let x=(i%2?1:-1)*W*.68,y=H*(rnd(i*17)-.46)
 if(i%4===0){x=W*(rnd(i+33)-.5);y=H*.76}
 let t=.47+.57*u,d=(.046+cam.boost*.095)*k*(.55+u)
 c.globalAlpha=u*k*(.27+.33*cam.boost)
 line(vx+x*t,vy+y*t,vx+x*(t+d),vy+y*(t+d),.55+u*1.15,'#e1f9ff')
 }
 c.globalAlpha=k
 let g=c.createRadialGradient(W*.5,hz,0,W*.5,hz,Math.hypot(W,H)*.54)
 g.addColorStop(.48,'#03102200');g.addColorStop(1,cam.boost>.3?'#00bbed72':'#0711235c')
 box(0,0,W,H,g);c.restore()
}
function bridgeAt(b,id,style){
 let x=b.x,y=b.y-b.r*.78,w=b.r*1.08,h=b.r*.125
 if(y+h<0||w<32)return
 const tint=style===1?'#e83834':style===2?'#ff468b':'#36e1eb'
 for(let s of [-1,1]){
 line(x+s*w,b.y,x+s*w,y,w*.029,'#152338')
 line(x+s*w*.99,b.y,x+s*w*.99,y,w*.007,tint)
 }
 box(x-w,y-h,2*w,h*1.4,grad(y-h,h*1.4,'#445065','#091220'))
 box(x-w,y+h*.32,2*w,h*.08,tint)
 for(let s of [-1,1])for(let j=0;j<5;j++)box(x+s*w*(.70+j*.048),y-h*.81,w*.022,h*.88,j%2?tint:'#daeaff')
 text(id%40?'S E R V E R    /    R A C E R':'A P E X    •    G T',x,y-h*.31,h*.72,'white',w*1.1)
}
function frontBody(){
 let y=H*.894
 c.beginPath();c.moveTo(0,H);c.lineTo(0,y);c.bezierCurveTo(W*.19,y-26,W*.24,y+24,W*.5,y+13);c.bezierCurveTo(W*.76,y+24,W*.81,y-26,W,y);c.lineTo(W,H)
 c.fillStyle=grad(y-10,H-y,'#8396b2','#061022');c.fill()
 for(let s of [-1,1]){
 let x=W*(.5+.31*s)
 line(x,y+7,x+s*W*.095,H,H*.024,'#101725')
 line(x,y+7,x+s*W*.095,H,H*.004,'#89e6ff')
 }
}

function highway(hz,lanes,cam=null){
 const pack=mode===0,L=H-hz,{img,i,count,title}=skies[scene]
 const style=roadside(),night=style===2||style===3||style===5
 const drift=turn*W*(pack?.103:.235)
 box(0,0,W,H,'#23344d')
 if(img.complete!==false&&img.width){
 let tile=img.height/count,sw=min(img.width,img.width*.72+W*.06),sh=min(tile,sw*hz/W*1.35)
 c.drawImage(img,(img.width-sw)*(.5-.46*turn),i*tile+(tile-sh)*.28,sw,sh,-2,-1,W+4,hz+3)
 }
 box(0,0,W,hz,grad(0,hz,'#08173642','#ffe2ab08'))
 box(0,hz,W,L,grad(hz,L,style===5?'#287994':night?'#4d4863':'#73757a',style===5?'#04253a':night?'#090e21':'#34363c'))
 function project(t){
  if(cam){
   const z=cam.depth*(1/max(.0001,t)-1)
   const r=W*(.006+cam.width*t)
   const sweep=(1-t)**2*(.32+.68*z/(z+24))
   const bend=route?motion*(.15*route.bend(road)+.16*route.bend(road+cl(z,0,110))):turn*.28+cam.power*.076*(sin(road*.023+z*.013)-sin(road*.023))*min(1,t*12)
   const x=W*.5+W*bend*sweep-r*cam.lane
   const rise=H*.079*cam.power*(route?route.hill(road+min(z,110)):sin(road*.022+min(z,110)*.016))*4*t*(1-t)
   return {x,y:hz+L*t+rise,r,t}
  }
  const x=W/2+drift*(1-t)**2
  return {x,y:hz+L*t,r:W*(pack?.165+.403*t:.033+.91*t),t}
 }
 let step=(road+(cam?1600:0))/4,offset=step-floor(step),a=project(0)
 const scale=cam?min(H*1.98,W*cam.width*1.11):min(H,W*.83)*(pack?1.15:1.39)
 for(let j=55;j>=0;j--){
  let t=cam?cam.depth/(cam.depth+4*(j-offset)):1/(1+(j-offset)*(pack?.115:.215)),b=project(t),id=j+floor(step)
  function panel(u,v,h,k,color){
   c.beginPath();c.moveTo(a.x+a.r*u,a.y-h*scale*a.t-.4);c.lineTo(a.x+a.r*v,a.y-k*scale*a.t-.4)
   c.lineTo(b.x+b.r*v,b.y-k*scale*b.t);c.lineTo(b.x+b.r*u,b.y-h*scale*b.t);c.closePath();c.fillStyle=color;c.fill()
  }
  if(cam){
   for(let s of [-1,1]){
    panel(.84*s,.94*s,0,0,'#04102225')
    panel(.86*s,.87*s,0,0,'#fdfdfd66')
   }
  }
  panel(-1,1,0,0,id%2?'#ffffff04':'#03092108')
  if(j<24){
   for(let k=0;k<16;k++){
    let x=(rnd(id*37+k)*2-1)*.92,d=.0007+.001*t
    panel(x,x+d,0,0,k%2?'#ffffff0d':'#00000012')
   }
  }
  for(let l=0;l<lanes;l++){
   let u=(l+.5)*2/lanes-1
   for(let d of [-1,1])panel(u+d*.27/lanes,u+d*.41/lanes,0,0,'#05051a12')
   if(l&&id%5<2)panel(u-1/lanes-.004,u-1/lanes+.004,0,0,'#f6f6ebbf')
  }
  for(let s of [-1,1]){
   const strip=(u,v,color)=>panel(s*u,s*v,0,0,color)
   if(![1,4].includes(style)){themedEdge(style,s,id,j,b,t*scale,panel,strip);continue}
   strip(1,50,style===3?'#17263d':style===5?'#24586a':style===2?'#343a48':'#73904e')
   strip(.94,1,style===3?(id%4<2?'#24c9db':'#202b42'):style===2?(id%4<2?'#c83c68':'#30384a'):style===5?'#4a9aaa':id%4<2?'#e3332e':'#ede8d7')
   strip(.933,.94,'#fffbea')
   strip(1,1.075,night?'#367882':'#7ab0a2')
   let x=b.x+s*b.r*1.16,X=a.x+s*a.r*1.16,h=t*scale,A=a.t*scale
   const tier=style===1&&id%56<35&&j<38
   if(tier){
    let w=abs(x-X)+1.5,src=s>0?7-id%8:id%8
    let y=b.y-h*.92,Y=a.y-A*.92
    if(min(x,X)<W&&max(x,X)>0){
     c.save();c.beginPath();c.moveTo(X,Y);c.lineTo(x,y);c.lineTo(x,b.y);c.lineTo(X,a.y);c.closePath();c.clip()
     // Subdivide the facade so the advertising strip follows the kerb.
     let n=cl(Math.ceil(w/10),1,40)
     for(let m=0;m<n;m++){
      let f=(m+.5)/n
      let z=x<X?f:1-f
      let left=min(x,X)+w*m/n
      if(left>W||left+w/n<0)continue
      let bottom=b.y+(a.y-b.y)*z,top=y+(Y-y)*z
      if(bottom>top+.01)c.drawImage(stand,src*96+96*m/n,0,96/n,336,left,top,w/n+1,bottom-top)
     }
     c.restore();line(X,Y,x,y,max(1,h*.03),"#c2d1dc")
    }
   }else if((style===1||style===4)&&j<52){
    let w=h*(.62+rnd(id)*.3),cx=x+s*w*.27
    if(cx+w*.5>0&&cx-w*.5<W)c.drawImage(oak,cx-w*.5,b.y-w,w,w*1.05)
   }
   panel(1.078*s,1.078*s,0,.118,night?'#324562':id%2?'#ede8d9':'#d4d3c9')
   panel(1.078*s,1.078*s,.076,.098,night?'#47ecff':id%8<4?'#273f5c':'#cf3332')
   panel(1.078*s,1.078*s,.115,.123,'#fffefa')
   if(j>38)continue
   let bx=b.x+s*b.r*1.065
   if(id%5===0){
    let y=b.y-h*.72
    line(bx,b.y,bx,y,1+h*.011,'#253145')
    line(bx,y,bx-s*h*.17,y-h*.025,1+h*.012,'#31394b')
    line(bx-s*h*.12,y-h*.018,bx-s*h*.19,y-h*.028,1+h*.014,'#fffddd')
    if(night)line(bx-s*h*.12,y-h*.018,bx-s*h*.19,y-h*.028,2+h*.05,'#6bdaff38')
   }
   if(id%4===0&&abs(turn)>.22){
    let z=b.y-h*.218,d=turn<0?-1:1
    box(bx-h*.055,z-h*.09,h*.11,h*.18,'#111b2d')
    line(bx-d*h*.036,z-h*.062,bx+d*h*.032,z,h*.027,'#ffbf2a')
    line(bx+d*h*.032,z,bx-d*h*.036,z+h*.062,h*.027,'#ffbf2a')
   }
  }
  if(cam&&id%20===0&&j<36&&style!==5&&style!==6)bridgeAt(b,id,style)
  a=b
 }
 atmosphere(hz,style)
 return project
}
function packCars(arr,hz){
 let area=max(40,H-hz-110),n=arr.length,cols=cl(round(Math.sqrt(n*W*.44/area)),1,n),rows=Math.ceil(n/cols),dy=area/rows
 const proj=highway(hz,cols)
 arr.sort((a,b)=>a.i-b.i)
 arr.forEach((a,i)=>{
 let row=floor(i/cols),count=min(cols,n-row*cols)
 let p=(row+.86)/rows
 let bob=a.s?motion*.058*sin(a.d*.038+a.i*4):0
 let y=hz+dy*(row+.96+bob-.16*a.s/300)
 let anchor=proj((y-hz)/(H-hz)),dx=min(W*.965,anchor.r*1.87)/cols
 let x=anchor.x+dx*(i%cols-(count-1)/2+.055*motion*sin(a.d*.031+a.i))
 let w=min(dx*.68,dy*(.76+.26*p))
 let f=1-Math.exp(-delta*6)
 if(a.layout!==W+':'+H||!motion){a.x=x;a.y=y;a.layout=W+':'+H}
 a.x+=(x-a.x)*f;a.y+=(y-a.y)*f
 a.w=w;a.limit=dx*.94
 })
 arr.sort((a,b)=>a.y-b.y).forEach(a=>car(a,a.x,a.y,a.w,a.limit,true))
}

function raceHUD(arr,v){
 const k=cl(W/1080,.62,1.35)
 c.save();c.translate(W-24,H-107);c.scale(k,k)
 c.textAlign='right';c.textBaseline='bottom';c.shadowColor='#0c1423';c.shadowBlur=6
 c.fillStyle='white';c.font='italic 900 48px Arial';c.fillText(round(v.s),-50,-8)
 c.font='bold italic 14px Arial';c.fillText('KM/H',0,-14)
 box(-152,-6,152,5,'#0b1527');box(-152,-6,152*min(1,v.s/300),5,v.l?paint[v.l]:'#d3ff43')
 c.restore()
 if(W<690||H<520)return
 c.save();c.translate(94,145);c.scale(.85,.85)
 function point(d){if(route)return route.point(d);let r=2*PI*d/1600;return [60*cos(r)+10*sin(3*r),34*sin(r)+11*sin(2*r)+8*cos(3*r)]}
 c.beginPath()
 for(let i=0;i<=160;i++)c.lineTo(...point(i*10))
 c.closePath()
 for(const [w,color] of [[9,'#071327ae'],[4,'#f5fbff']]){c.strokeStyle=color;c.lineWidth=w;c.stroke()}
 if(route){
  for(let d of route.ramps)oval(...point(d),4,4,'#ffae38')
  oval(...point(0),4,4,'#64ffe5')
  text('CIRCUIT  '+route.code,0,68,14,'#fff')
 }
 for(let a of arr)oval(...point(a.d),3,3,paint[a.l])
 oval(...point(v.d),7,7,'#0b1827');oval(...point(v.d),5,5,'#deff36')
 c.restore()
}
