// 村の風景と職場。固定の地形は初回と区画変更時だけ描画する。
'use strict';
const paints=['#d86f4a','#488f89','#d79c37','#796d9b','#527fac','#bc6372'];
let terrain, terrainKey='', houseHits=[];
function hash(s){
  let n=117;
  for(const ch of s)n=(Math.imul(n,31)+ch.charCodeAt(0))>>>0;
  return n
}
function box(x,y,w,h,r,col){
  c.fillStyle=col;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()
}
function glow(x,y,r,col){
  let g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,col);g.addColorStop(1,'#ffcc6600');oval(x,y,r,r,g)
}
function pine(x,y,s,n){
  c.save();c.translate(x,y);c.scale(s,s);
  oval(12,0,35,10,'#24553938');
  box(-5,-37,10,40,4,'#926340');
  if(n%3===0){
    for(let j=0;j<3;j++){
      let dy=-16-20*j,w=32-j*6;
      fill([[-w,dy],[0,dy-52],[w,dy],[0,dy+8]],['#286454','#387f60','#5d9a62'][j]);
      fill([[0,dy-52],[w,dy],[0,dy+8]],'#194a4336')
    }
    if(current==='winter')fill([[-15,-72],[0,-108],[15,-72],[0,-78]],'#f0f6f3');
  }else{
    for(let [dx,dy,r,col] of [[3,-40,33,palette[1]],[-17,-43,22,palette[2]],[15,-54,23,palette[3]],[-4,-69,24,palette[4]],[-12,-76,13,'#ffffff20']])oval(dx,dy,r,r,col);
    if(current==='spring'||(n%4===0&&current!=='winter'))for(let j=0;j<5;j++)oval(-21+j*10,-43-(j*13%31),3,3,current==='spring'?'#fff1e3':'#ef9650')
  }
  c.restore()
}
function stream(y){return 90+Math.sin(y*.014)*39+Math.sin(y*.005)*40}
function background(lots){
  let key=terrainId(lots);
  if(terrain&&terrainKey===key){c.drawImage(terrain,0,0);return}
  terrainKey=key;
  let seed=907, rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  let sky=c.createLinearGradient(0,0,0,680);
  sky.addColorStop(0,'#89c8cf');sky.addColorStop(.2,'#ffebc0');sky.addColorStop(1,'#c4dd96');
  c.fillStyle=sky;c.fillRect(0,0,1200,680);
  for(let i=0;i<22;i++)oval(i*65,125,120,50+rand()*70,current==='winter'?'#adc7c9':i%2?'#83b292':'#9ac2a1');
  oval(610,580,1180,500,palette[0]);
  for(let i=0;i<48;i++)pine(i*28-30,112+rand()*20,.5+rand()*.54,i);
  for(let i=0;i<1850;i++){
    let x=rand()*1200,y=132+rand()*560;
    oval(x,y,rand()*7+1,rand()*2+1,i%2?'#f1ef9b40':'#4a905126');
    if(i%14===0&&current!=='winter')for(let j=0;j<3;j++)oval(x+j*5,y-j%2*4,2.5,2.4,['#fff7cf','#ffae72','#fefbf0'][i%3])
  }
  function trail(points,w,col){
    c.beginPath();for(let p of points)c.lineTo(...p);
    c.lineJoin='round';c.lineCap='round';c.strokeStyle=col;c.lineWidth=w;c.stroke()
  }
  let roads=[];
  for(let l of lots)roads.push([[l.x,l.y-5],[l.x+12,l.y+44],[l.x,l.y+65],[590,l.y+65]]);
  roads.push([[580,158],[595,330],[590,675]],[[0,355],[590,355]]);
  for(let [width,col] of [[42,'#b6ad66'],[38,'#e0bd81'],[32,'#f0d298']])for(let road of roads)trail(road,width,col);
  // 小さな野菜畑と柵
  for(const px of [166,1040]){
    let py=lots.length>6?645:391;
    if(current==='winter'){snowman(px+44,py+14);continue}
    box(px,py-23,93,38,10,'#a98552');
    for(let k=0;k<6;k++)for(let j=0;j<2;j++){
      let u=px+8+k*15,v=py-13+j*16;
      oval(u,v,7,5,'#4e873e');oval(u-2,v-3,5,4,'#82b647');oval(u+3,v-2,3,3,k%2?'#f5e288':'#fe8449')
    }
    line([px,py+20],[px+95,py+20],'#fff5d7',5);
    for(let k=0;k<6;k++)box(px+k*18,py+11,6,17,2,'#ffefcb')
  }
  let river=Array.from({length:77},(_,i)=>[stream(i*8+94),i*8+94]);
  for(let [w,col] of [[100,'#629b68'],[90,'#e6d599'],[78,'#8ce0ca'],[66,'#50bfbd'],[43,'#38aab7']])trail(river,w,col);
  let ox=stream(94);
  for(let j=-3;j<=3;j++)oval(ox+j*17,88+3*j*j,19,26-j, j%2?'#637c76':'#82978b');
  oval(ox,96,31,21,'#37535a');
  box(ox-24,95,48,43,6,'#9ee6df');
  for(let j=-2;j<=2;j++)line([ox+j*10,97],[ox+j*11,137],'#ffffff93',4);
  for(let j=-3;j<=3;j++)oval(ox+j*9,136+4*Math.cos(j),10,6,'#d1f9ec');
  for(let j=0;j<2;j++){
    let y=j?580:355,x=stream(y);
    if(j){trail([[x+35,y],[230,y+55]],25,'#e8c98c')}
    for(let i=-6;i<=6;i++)box(x+i*10-5,y-22,9.8,45,2,i%2?'#bd8855':'#d8a563');
    for(let a of [-1,1]){
      line([x-66,y+a*20-7],[x+66,y+a*20-7],'#885d3e',5);
      for(let k=-1;k<2;k++)box(x+60*k-4,y+a*20-15,8,20,3,'#91633c')
    }
  }
  for(let i=0;i<15;i++)pine(1150+rand()*70,130+i*43,.7+rand()*.48,i);
  for(let i=0;i<9;i++)pine(i*146,704,.82+rand()*.45,i);
  for(let i=0;i<6;i++)pine(7,120+i*100,.8,i);
  orchard(lots);
  // 保存するのは静止背景のみ。画面拡大時も同じ座標系を使う。
  terrain=document.createElement('canvas');terrain.width=1200;terrain.height=680;
  terrain.getContext('2d').drawImage(cv,0,0)
}
function plaque(s,x,y,bg,fg,size=16){
  c.font='700 '+size+'px VillageLatin,VillageMaru,"Noto Sans CJK JP",system-ui,sans-serif';
  let w=Math.min(220,c.measureText(s).width+22);
  box(x-w/2-2,y-15,w+4,34,16,'#60423147');
  box(x-w/2-1,y-15,w+2,31,15,'#fff6ce');
  box(x-w/2,y-14,w,29,14,bg);
  c.textAlign='center';c.textBaseline='middle';c.fillStyle=fg;c.fillText(s,x,y,w-12)
}
function cottage(l,dark){
  const {x,y,items,name}=l,roof=l.out?"#515970":paints[groups.indexOf(name)%paints.length];
  c.save();c.translate(x,y);c.scale(l.scale,l.scale);
  oval(10,1,94,24,'#37633f42');
  // 屋根、煙突、木組み、玄関、窓
  box(-58,-70,119,74,5,'#8e6648');
  box(-54,-65,111,63,3,'#fff0c9');
  fill([[57,-63],[80,-77],[80,-12],[57,3]],'#b99972');
  box(27,-113,17,48,2,'#965d47');box(23,-116,25,7,2,'#eed5a9');
  const glass=l.out?'#182238':l.caution?'#d6974d':l.uncertain?'#8195a0':l.live?(dark?'#ffde76':'#ffecab'):'#8ec8cb';
  roofTiles(roof,groups.indexOf(name),glass);
  if(hash(name)%3===0){
    box(-57,-50,114,9,3,'#884f43');
    for(let j=0;j<12;j++)box(-57+9.5*j,-51,9.6,13,3,j%2?roof:'#fff2cf')
  }else{
    line([-41,-93],[-41,-122],'#72594b',3);
    fill([[-40,-122],[-14,-116],[-40,-109]],roof)
  }
  box(-13,-37,26,40,9,'#865e45');box(-10,-34,20,37,7,roof);oval(6,-13,2,2,'#ffe0a1');
  for(let a of [-1,1]){
    let X=34*a;
    box(X-14,-41,28,26,4,'#956342');box(X-11,-38,22,20,2,l.partialOut&&a===-1?'#182238':glass);
    line([X,-38],[X,-17],'#fdf0d3',2);line([X-10,-28],[X+10,-28],'#fdf0d3',2);
    box(X-17,-15,34,7,2,'#9a6550');
    for(let j=0;j<6;j++)oval(X-13+5*j,-17-j%2*3,3.4,3.4,j%2?'#69a14a':'#ff8b78');
    if(l.live&&(!l.partialOut||a===1))glow(X,-28,28,'#ffd9756b')
  }
  box(-19,0,38,6,2,'#b48b61');
  if(items.some(a=>available(a)))for(let i=0;i<3;i++){
    let p=(time*.35+i/3)%1;oval(37+23*p,-120-36*p,5+p*7,5+p*7,'rgba(255,250,230,'+(.72-p*.7)+')')
  }
  let wait=items[0].wait;
  if(wait>0)for(let j=0;j<Math.min(6,wait);j++){
    let u=65+j%3*13,v=-Math.floor(j/3)*13;
    box(u,v-12,12,12,1,'#bc7634');box(u+4,v-12,3,11,0,'#f5cd85')
  }
  c.restore();
  let target=items.find(critical)||items.find(warn)||items.find(a=>a.state==='UNKNOWN')||items[0];
  houseHits.push({id:target.id,x,y:y-55*l.scale,w:82*l.scale,h:66*l.scale})
}
function citizen(a,x,y,i,scale,count,social){
  const seed=hash(a.id), coat=paints[seed%6],active=false,bad=warn(a),fresh=arrivals.has(a.id)&&Date.now()-arrivals.get(a.id)<3000;
  const moving=!bad&&!['UNKNOWN','Terminating','Succeeded'].includes(a.state);
  let p=time*(active?6:2.5)+seed%17,walk=moving?Math.sin(p):0;
  const pose=lively&&moving&&!social?playPose(seed,active,count===1?40:count===2?10:6):null;
  if(social&&moving&&!active&&!quiet){
    c.save();c.translate(x,y);c.scale(scale,scale);
    const lift=5*Math.sin(4*time+seed%7);
    for(let j=0;j<3;j++)oval(-7+7*j,-83+lift,2.5,2.5,'#ffffd5');
    c.restore()
  }
  if(pose){
    x+=pose.dx; y+=pose.dy;
    walk=pose.step;
  }else if(moving)x+=Math.sin(p*.36)*(active?7:4);
  
  c.save();c.translate(x,y);c.scale(scale,scale);
  oval(0,0,22,7,'#3f593546');
  if(selected===a.id){
    c.strokeStyle='#fffabe';c.lineWidth=4;c.beginPath();c.ellipse(0,0,25,9,0,0,TAU);c.stroke()
  }
  if(critical(a)){
    if(count>1)c.scale(.74,.84);
    // 毛布にくるまって寝息を立てる
    const breath=Math.sin(time*3+seed%23);
    c.save();c.translate(-10,-23+breath*1.4);c.rotate(-.30);face(seed,false,true);c.restore();
    oval(16,-10,26,15+breath,'#444d83');
    oval(16,-12,25,13+breath,'#8794d5');
    for(const dx of [4,16,28])oval(dx,-11,2.4,2.4,'#fff2bc');
    line([-4,-19],[-8,-5],'#fff3dc',7);
    for(let j=0;j<3;j++){
      const v=-34-j*12+3*Math.sin(time*2-j);
      txt(j===2?'Z':'z',18+j*6,v,16+j*3,'#243456');
      txt(j===2?'Z':'z',17+j*6,v-2,16+j*3,'#fff9e4')
    }
  }else{
  const elapsed=Date.now()-(wakeTimes.get(a.id)??-Infinity);
  if(!quiet&&elapsed>=0&&elapsed<2400&&available(a)){
    const t=elapsed/2400, strength=Math.sin(Math.PI*t);
    c.translate(0,-10*strength*Math.abs(Math.sin(t*2*Math.PI)));
    for(let d of [-1,1]){
      const u=d*23,v=-60-21*t;
      c.save();c.translate(u,v);c.scale(strength,strength);
      fill([[0,-9],[2,-2],[7,0],[2,2],[0,9],[-2,2],[-7,0],[-2,-2]],'#fff9ad');
      c.restore()
    }
  }
  for(let side of [-1,1])oval(side*6,-4+walk*side*3,5,6,'#503e37');
  if(pose){
    playBall(22,0,pose.ball,seed);
    if(active)for(let j=0;j<3;j++){
      let u=(time*2+j/3)%1;
      oval(-10-u*12,2-u*8,2+u*2,2+u*2,'rgba(255,250,213,'+(.7-u*.7)+')')
    }
    c.translate(0,-pose.jump);c.rotate(pose.lean);
  }
  c.translate(0,-Math.abs(walk)*(pose?4:2.6));
  const wave=!quiet&&((social&&moving&&!active)||a.state==='Terminating');
  plush(seed,bad,active,coat,wave?{hand:19+7*Math.sin(time*8)}:pose,walk,moving);
  if(a.state==='warn'){
    helmet();
    const pulse=quiet?0:(time*1.8)%1;
    c.save();c.globalAlpha=1-pulse;
    c.strokeStyle='#ffda65';c.lineWidth=3;c.beginPath();
    c.arc(24,-54,9+16*pulse,-.9,.9);c.stroke();c.restore()
  }
  if(a.state==='Terminating'){
    box(15,-17,20,18,3,'#945e42');box(18,-14,14,11,2,'#fcbd61')
  }
  }
  c.restore();c.save();c.translate(x,y);c.scale(scale,scale);
  c.translate(0,87);
  box(-10,-83,20,19,9,bad?(critical(a)?'#9e402d':'#935716'):a.state==='UNKNOWN'?'#526272':fresh?'#296eac':'#234f41');
  txt(bad?'!':a.state==='UNKNOWN'?'?':fresh?'+':String(i+1),0,-73,13,'white');
  c.restore();
  hits.push({id:a.id,x,y:y-30*scale,w:29*scale,h:55*scale})
}
function town(){
  let lots=[];
  for(const g of subset())for(let j=0;j<g.items.length;j+=3)lots.push({name:g.name,items:g.items.slice(j,j+3)});
  const cols=lots.length<=4?2:lots.length<=9?3:4;
  const levels=Math.ceil(lots.length/cols),scale=levels>2?.78:1;
  lots.forEach((l,i)=>{
    const n=Math.min(cols,lots.length-Math.floor(i/cols)*cols);
    l.x=171+(i%cols+.5)*952/n;
    l.y=levels===1?354:levels===2?245+291*Math.floor(i/cols):158+205*Math.floor(i/cols);
    l.out=l.items.every(critical);
    l.live=l.items.some(available);
    l.partialOut=!l.out&&l.items.some(critical);
    l.caution=l.items.some(warn);
    l.uncertain=l.items.some(a=>a.state==='UNKNOWN');
    l.scale=scale
  });
  const amber=nature();
  const dark=nightAmount>.48;
  const focus=lots.find(l=>l.items.some(a=>a.id===selected));
  if(camera.follow)centerResident(focus);
  const {scale:z,x:dx,y:dy}=camera;
  const percent=Math.round(100*z)+'%';
  if($('percent').textContent!==percent){
    $('percent').textContent=percent;
    cv.classList.toggle('magnified',z>1);
  }
  // 地形を等倍でキャッシュした後、ズームを適用
  if(z===1||!terrain||terrainKey!==terrainId(lots))background(lots);
  c.save();c.translate(dx,dy);c.scale(z,z);
  if(z!==1)c.drawImage(terrain,0,0);
  for(let i=0;i<40;i++){
    let y=130+i*14;if(Math.abs(y-355)<29||Math.abs(y-580)<29)continue;
    let x=stream(y)+Math.sin(i*47+time)*22;
    line([x-6,y],[x+6,y],'#d1ffff9a',2)
  }
  tint(amber*.29,'#ec874c');
  tint(nightAmount*.64,'#182356');
  lights(lots);
  drift();
  if(dark&&current==='summer')for(let i=0;i<18;i++)glow((i*173)%1200,190+i*17+8*Math.sin(time+i),6,'#fffe84');
  for(let i=0;i<2;i++){
    const u=stream(355)+(i?61:-61);
    line([u,330],[u,293],'#574e3e',5);
    box(u-8,285,16,20,4,'#654b35');
    box(u-5,288,10,14,2,dark?'#ffec8b':'#fff6cb');
    fill([[u-12,285],[u,274],[u+12,285]],'#3c6159');
    if(dark)glow(u,295,54,'#ffd464bd')
  }
  if(!quiet)wildlife(dark);
  gardenLife(dark);
  shower();
  moveVan();
  houseHits=[];
  // 一軒一匹なので、同じ段で隣り合う家の間で遊ぶ。
  const partners=new Set();
  if(lively&&!quiet)for(let j=1;j<lots.length;j++){
    const left=lots[j-1],right=lots[j];
    if(left.y!==right.y||partners.has(left))continue;
    if(![left,right].every(l=>l.live&&!recent(greetings,l.items[0].id,3400)))continue;
    const phase=(time+(j===1?0:hash(left.name)%15))%18;
    if(phase>=6)continue;
    partners.add(left);partners.add(right);
    const u=(1-Math.cos(phase*Math.PI))/2;
    const x=left.x+20+u*(right.x-left.x-40);
    const h=4*u*(1-u);
    const y=left.y+42*scale-h*58*scale;
    oval(x,left.y+59*scale,8-4*h,3,'#25332e55');
    c.save();c.translate(x,y);c.rotate(phase*7);
    oval(0,0,9,9,'#fff6d5');box(-8,-2,16,4,2,'#e87058');c.restore()
  }
  for(let l of lots){
    cottage(l,dark);buildSite(l);
    if(nightAmount>0&&l.live){
      c.save();c.translate(l.x,l.y);c.scale(scale,scale);
      c.globalAlpha=nightAmount;
      for(const X of [-34,34])if(X>0||!l.partialOut)glow(X,-28,45,'#ffe68d86');
      c.restore()
    }
    let bad=l.items.some(warn),unknown=l.items.some(a=>a.state==='UNKNOWN'),sel=l===focus;
    let name=l.name.replace(/ \/ Workflow$/,' · W').replace(/ \/ Activity$/,' · A');
    let wait=l.items[0].wait;
    plaque((bad?'!  ':unknown?'?  ':'')+(name.length>16?name.slice(0,15)+'…':name)+(wait>0?'  +'+wait:''),l.x,l.y-135*scale,bad?(l.out?'#a33a30':'#935716'):unknown?'#46576c':sel?'#184f42':dark?'#304558':'#fffae8',bad||unknown||sel||dark?'white':'#304e39',16);
    houseHits.push({id:l.items.find(critical)?.id||l.items.find(warn)?.id||l.items.find(a=>a.state==='UNKNOWN')?.id||l.items[0].id,x:l.x,y:l.y-135*scale,w:82,h:14});
    const hello=l.items.some(a=>recent(greetings,a.id,3400));
    const play=partners.has(l);
    l.items.forEach((a,i)=>citizen(a,l.x+(i-(l.items.length-1)/2)*69,l.y+60*scale,shown.indexOf(a),scale,l.items.length,hello||play))
  }
  c.restore();
  hits=[...houseHits,...hits].map(h=>({...h,x:h.x*z+dx,y:h.y*z+dy,w:h.w*z,h:h.h*z}))
}
