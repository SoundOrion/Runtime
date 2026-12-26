// 時間と季節は表示専用。監視データには触れない。
'use strict';
const landscapes={
 spring:['#bed699','#a87570','#d88f92','#eda7a6','#ffccc2','#fcaeb1'],
 summer:['#accf95','#528365','#649775','#7caf76','#9ac984','#fff5bd'],
 autumn:['#d7c686','#995b46','#bd6746','#df8852','#f6ba64','#d46533'],
 winter:['#dbe7e6','#739392','#98b4b7','#bfd4d7','#f6faf5','#fff']
};
let season='auto',current='summer',palette=landscapes.summer,skyMode='',nightAmount=0;
function nature(d=new Date()){
  current=season==='auto'?['winter','spring','summer','autumn'][Math.floor(((d.getMonth()+1)%12)/3)]:season;
  palette=landscapes[current];
  const hour=d.getHours()+d.getMinutes()/60;
  const fade=(start,end)=>clamp((hour-start)/(end-start),0,1);
  nightAmount=light==='auto'?1-fade(5,7)+fade(17,19):Number(light==='night');
  const amber=light==='auto'?Math.max(0,1-Math.abs(hour-6)/1.5,1-Math.abs(hour-17)/2):Number(light==='sunset');
  const mode=nightAmount>=.55?'night':amber>.25?'sunset':'day';
  if(mode!==skyMode){
    skyMode=mode;
    document.body.classList.toggle('night',mode==='night');
    document.body.classList.toggle('sunset',mode==='sunset');
  }
  return amber
}
function terrainId(lots){return current+lots.map(l=>l.x+','+l.y).join('|')}
function drift(){
  if(quiet||current==='summer')return;
  const snow=current==='winter';
  for(let i=0;i<(snow?45:19);i++){
    const t=time*(snow?10:14)+i*97;
    const y=t%730-20,x=(i*233+t*.31+22*Math.sin(t*.023+i))%1260-30;
    c.save();c.translate(x,y);c.rotate(i+t*.036);
    c.globalAlpha=.74*Math.min(1,(y+20)/70,(710-y)/60);
    oval(0,0,snow?2:5,2.3,palette[5]);c.restore()
  }
}
function snowman(x,y){
  oval(x+5,y+2,24,6,'#79949a55');
  oval(x,y-12,17,16,'#f8fcfa');oval(x,y-34,13,13,'#fffef6');
  box(x-14,y-27,28,6,3,'#b15340');box(x+6,y-26,6,15,2,'#c86448');
  for(const a of [-1,1]){
    oval(x+a*5,y-36,1.7,2,'#383d49');
    line([x+a*14,y-16],[x+a*25,y-23],'#886047',2)
  }
  fill([[x,y-33],[x-10,y-30],[x,y-29]],'#ed9355');
  box(x-11,y-55,22,13,6,'#438880');box(x-14,y-45,28,5,2,'#316057');
  oval(x,y-56,4,4,'#fff')
}
function tint(amount,col){
  if(!amount)return;
  c.save();c.globalAlpha=amount;box(0,0,1200,680,0,col);c.restore()
}
for(const id of ['season','light']){
  const control=$(id);
  function change(value){
    if(id==='light')light=value;else season=value;
    control.value=value
  }
  let pref;
  try{pref=localStorage.getItem('ping.village.'+id)}catch{}
  change(Array.from(control.options||[]).some(o=>o.value===pref)?pref:(id==='light'&&!native?'night':'auto'));
  control.onchange=()=>{
    change(control.value);
    try{localStorage.setItem('ping.village.'+id,control.value)}catch{}
    draw()
  }
}
