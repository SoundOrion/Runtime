// にぎやかモードの演出。観測データやデモの状態遷移には書き込まない。
'use strict';
function playPose(seed,active,space) {
  const phase=time+seed%277;
  const action=Math.floor(phase/3.3)%3;
  const u=(phase%3.3)/3.3;
  const envelope=Math.sin(Math.PI*u)**2;
  const gait=phase*(active?12:9);
  const run=active||action===0;
  const wave=!active&&action===1;
  const bounce=!active&&action===2;
  const dx=run?Math.sin(phase*2.35)*space*(active?1:.87)*(active?1:envelope):0;
  return {dx,dy:run?Math.cos(phase*2.35)*6:0,step:run?Math.sin(gait):0,
    lean:run?.12*Math.cos(phase*2.35):.12*envelope*Math.sin(phase*5),
    hand:wave?envelope*(20+6*Math.sin(gait)):0,
    jump:bounce?envelope*16*Math.abs(Math.sin(phase*5)):0,
    ball:bounce?envelope:0};
}
function playBall(x,y,amount,seed) {
  if(amount<.03)return;
  const b=Math.abs(Math.cos((time+seed%277)*5));
  c.save();c.translate(x,y);c.scale(amount,amount);
  oval(0,0,7,2,'#304e4344');
  c.translate(0,-7-29*b);c.rotate(time*6);
  oval(0,0,7,7,'#fff9ce');
  box(-6,-2,12,4,2,'#ec7556');
  c.restore()
}
function wildlife(dark) {
  // 橋の間を泳ぐ親子
  for(let j=0;j<3;j++){
    const y=461+49*Math.sin(time*.68-j*.25)+j*21;
    const x=stream(y)+Math.sin(time*2+j)*8;
    const s=j===0?1:.72;
    c.save();c.translate(x,y);c.scale(s,s);
    oval(0,2,17,5,'#dcffff84');
    oval(-1,-3,11,7,j?'#ffd15a':'#fffbe3');
    oval(6,-10,6,6,j?'#ffe173':'#2e7468');
    oval(8,-11,1.3,1.3,'#1a3640');
    oval(13,-8,4,2,'#ff932c');
    c.restore()
  }
  if(current==='winter')return;
  for(let i=0;i<(lively?8:3);i++){
    const x=174+125*i+39*Math.sin(time*1.15+i*2);
    const y=373+25*Math.cos(time*1.6+i*4);
    const flap=1+4*Math.abs(Math.cos(time*12+i));
    if(dark)glow(x,y,10,'#ffec80');
    else for(const d of [-1,1])oval(x+d*flap,y,flap,4,i%2?'#fff6db':'#f29443');
  }
}
