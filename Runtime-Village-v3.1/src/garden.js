'use strict';
function flower(x,y,r,col){
 for(let j=0;j<5;j++)oval(x+Math.cos(j*TAU/5)*r,y+Math.sin(j*TAU/5)*r,r*.78,r*.82,col);
 oval(x,y,r*.59,r*.59,'#ffbc39')
}
function orchard(lots){
 if(lots.length>6)return;
 for(const l of lots){
   for(let d of [-1,1]){
     const u=l.x+d*98,v=l.y+6;
     for(let j=0;j<4;j++){
       const x=u+(j-1.5)*13,y=v+Math.cos(j)*4;
       oval(x,y,14,9,'#428065');oval(x,y-4,13,9,'#81b960');
       if(current==='winter')oval(x,y-9,11,5,'#f6f9ee');
       else flower(x,y-9,3.7,j%2?'#fff2cf':'#ffa397')
     }
     if(d===-1)pine(u-5,v-24,.73,2);
     else{
       box(u-3,v-32,6,32,3,'#8d5840');box(u-13,v-35,26,17,6,'#ac5843');
       box(u-15,v-38,30,14,6,'#eb8055');box(u-9,v-33,17,3,1,'#854438')
     }
   }
 }
 for(let i=0;i<15;i++){
   const x=221+i*64,y=337+Math.sin(i)*5;
   if(i===6||i===7||i===8)continue;
   for(let d of [-1,1]){
     oval(x+d*9,y+28,10,5,'#5b9c68');flower(x+d*8,y+22,4,current==='winter'?'#f9fffe':i%2?'#fffbe2':'#ffab9d')
   }
 }
}
function roofTiles(roof,num,glass){
 const type=num%3;
 c.save();c.translate(0,-53);
 oval(0,0,78,12,'#764d3845');
 for(let tier=0;tier<3;tier++){
   const y=-27+tier*13,w=51+tier*12;
   c.beginPath();c.moveTo(-w,y);
   c.quadraticCurveTo(-w*.8,-55-tier*1.6,0,-57-tier*1.6);
   c.quadraticCurveTo(w*.8,-55-tier*1.6,w,y);
   c.closePath();c.fillStyle=roof;c.fill();
   c.fillStyle=shade(-56,57,'#ffffff35','#57213438');c.fill();
   const n=7+2*tier;
   for(let j=0;j<n;j++){
     const u=(j+.5)*2*w/n-w;
     oval(u,y,w/n+1,8,'#6b393c65');oval(u,y-3,w/n+1,8,roof);
     oval(u-1,y-6,w/n*.65,2,'#fff8bf45')
   }
 }
 if(type===1){
   oval(0,-29,17,18,'#8a573e');oval(0,-30,15,15,'#ffeece');
   oval(0,-30,11,11,glass);
   line([-11,-30],[11,-30],'#fff4d4',3);line([0,-41],[0,-19],'#fff4d4',3)
 }else if(type===2){
   for(let i=-1;i<=1;i++)flower(i*17,-30+Math.abs(i)*6,5,'#fff6d6')
 }else{
   fill([[-30,0],[0,-36],[30,0]],'#fff0cd');
   for(let d of [-1,1])line([0,-36],[32*d,-1],'#85523d',6);
   oval(0,-13,8,8,'#a7754e');oval(0,-13,5,5,glass)
 }
 if(current==='winter'){
   oval(0,-55,37,8,'#f9fdff');
   for(let i=-5;i<=5;i++)oval(i*13,-4,9,5,'#eaf6f9')
 }
 c.restore()
}
function lights(lots){
 if(!nightAmount)return;
 c.save();c.globalAlpha=nightAmount;
 for(let l of lots){
   if(!l.live)continue;
   glow(l.x,l.y+8,125*l.scale,'#ffbb5769');
   for(let d of [-1,1])if(d===1||!l.partialOut)glow(l.x+34*d*l.scale,l.y-27*l.scale,56*l.scale,'#ffc24388');
   if(lots.length<=6){
     const x=l.x-91,y=l.y+21;
     line([x,y],[x,y-44],'#71493a',5);
     box(x-8,y-52,16,19,5,'#feb758');box(x-5,y-50,10,15,4,'#fff5b5');
     fill([[x-12,y-52],[x,y-63],[x+12,y-52]],'#365969');glow(x,y-42,61,'#ffce60cf')
   }
 }
 c.restore()
}
