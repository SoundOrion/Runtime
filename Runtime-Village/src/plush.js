// 住民の立ち絵は村と名簿で共用。顔の配色・耳は ID に固定。
'use strict';
const coats=[
 ['#fff5de','#f3b773','#ffe7c7'],['#ffdc98','#bc7040','#fff1d9'],
 ['#fdf8ec','#4b4147','#fff9ec'],['#fff8f3','#f3a898','#fff6f5'],
 ['#ec9050','#92503d','#fff2d5'],['#85bcc8','#386884','#fff7e3'],
 ['#d9a2aa','#945667','#ffe2df'],['#e5cc9b','#956347','#fff1cc']
];
function shade(y,h,a,b){
 const g=c.createLinearGradient(0,y,0,y+h);g.addColorStop(0,a);g.addColorStop(1,b);return g
}
function face(seed,stress,blink){
 const type=species(seed),[fur,tip,cream]=coats[type],ink='#493235';
 const bunny=type===3,cat=type===0||type===4;
 for(const d of [-1,1]){
   c.save();c.translate(16*d,-14);c.rotate(d*.33);
   if(cat){
     c.beginPath();c.moveTo(-10,1);c.quadraticCurveTo(0,-31,8,0);c.fillStyle=tip;c.fill();
     fill([[-5,-3],[0,-12],[5,-3]],'#ffa594')
   }else if(type!==5){
     const r=bunny?17:10;
     oval(0,bunny?-6:0,bunny?8:10,r,tip);
     oval(0,bunny?-6:0,5,r*.67,bunny?'#ffdfda':'#f5b197')
   }
   c.restore()
 }
 oval(0,1,26,22,shade(-21,44,fur,tip));
 oval(0,-1,25.8,20.5,fur);
 if(type===5||type===4||type===0){
   for(let d of [-1,1])oval(d*9,5,13.6,type===5?15:11,cream)
 }
 if(type===0)for(let j=-1;j<2;j++)oval(j*6,-16,2.4,4-j*j,tip);
 if(type===1||type===7||type===6)oval(0,7,11,8,cream);
 for(let d of [-1,1]){
   if(type===2)oval(d*11,-1,7,8,tip);
   if(type===7)oval(d*25,-2,6.5,13,tip);
   oval(d*16,6,5.2,2.9,'#f18978ab');
   if(stress)line([d*7,-9],[d*14,-6],ink,2.4);
   if(blink){
     c.strokeStyle=type===2?'#fff2db':ink;c.lineWidth=2.3;c.beginPath();
     c.moveTo(d*7,0);c.quadraticCurveTo(d*11,4,d*15,0);c.stroke()
   }
   else{
     oval(d*11,0,3.6,4.8,type===2?'#211b25':ink);
     oval(d*11-1,-1.8,1.35,1.55,'#fff')
   }
 }
 oval(0,4,type===5?5:3,2.2,type===5?'#ec973e':ink);
 c.strokeStyle=ink;c.lineWidth=1.65;c.beginPath();
 c.moveTo(-4,9);c.quadraticCurveTo(0,stress?4:14,4,9);c.stroke();
 if(type===6||type===3){
   for(let j=0;j<5;j++)oval(14+5*Math.cos(j*TAU/5),-16+5*Math.sin(j*TAU/5),3.5,3.5,'#fff7d5');
   oval(14,-16,3.5,3.5,'#ffb739')
 }else if(type===5||type===1){
   oval(0,-19,13,5,'#3b927d');oval(-2,-22,9,5,'#60bc8f');oval(-3,-27,2.5,2,'#ffc851')
 }
}
const portraitCache=new Map();
function portrait(a){
 const pic=document.createElement('canvas');
 if(!pic.getContext||!pic.toDataURL)return null;
 pic.width=pic.height=80;pic.className='portrait';
 const seed=hash(a.id),key=species(seed)+(critical(a)?8:warn(a)?16:0);
 if(!portraitCache.has(key)){
   const ctx=pic.getContext('2d');
   paintWith(ctx,()=>{c.translate(40,46);c.scale(1.29,1.29);face(seed,warn(a)&&!critical(a),critical(a))});
   if(portraitCache.size<24)portraitCache.set(key,pic)
 }else pic.getContext('2d').drawImage(portraitCache.get(key),0,0);
 return pic
}
function paintWith(ctx,fn){const prev=c;try{c=ctx;fn()}finally{c=prev}}
function plush(seed,bad,active,coat,pose,walk,moving){
 const phase=time+seed%47;
 box(-15,-31,30,27,11,coat);
 box(-13,-14,26,4,2,'#ffefc2');
 for(let d of [-1,1]){
   let v=d===1&&pose?pose.hand:0;
   oval(d*15,-15+walk*d*3-v,5.8,6.5,'#ffebc9')
 }
 c.save();c.translate(0,-42+(moving?1.3*Math.sin(phase*2):0));
 c.rotate(bad?-.13:moving?.068*Math.sin(phase*1.6):0);
 face(seed,bad,moving&&!quiet&&phase%4.8<.135);
 c.restore();
 if(active){
   box(3,-22,23,18,3,'#87492a');box(4,-21,21,15,2,'#efac56');
   box(13,-21,4,15,1,'#fff1aa');oval(23,-10,4.3,4.4,'#ffeac3')
 }
}
function species(n){return (Math.imul(n,2654444965)>>>29)}
