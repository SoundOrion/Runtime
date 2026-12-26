// カメラ座標はキャンバスの内部解像度で統一する。
'use strict';
const camera = { scale:1, x:0, y:0, follow:false };
const clamp = (value, lo, hi) => Math.max(lo, Math.min(hi, value));
function canvasPoint(e) {
  const b = cv.getBoundingClientRect();
  return [(e.clientX-b.left)*cv.width/b.width, (e.clientY-b.top)*cv.height/b.height];
}
function placeCamera(x,y) {
  const k = 1-camera.scale;
  camera.x = clamp(x, cv.width*k, 0);
  camera.y = clamp(y, cv.height*k, 0);
}
function home() {
  manualCamera();
  camera.scale=1;
  camera.follow=false;
  placeCamera(0,0);
  draw();
}
function zoomAt(x,y,factor) {
  const old = camera.scale;
  camera.scale = clamp(old*factor, 1, 4);
  if(camera.scale<1.003) camera.scale=1;
  const ratio = camera.scale/old;
  placeCamera(x-(x-camera.x)*ratio,y-(y-camera.y)*ratio);
  camera.follow=false;
  draw();
}
function centerResident(lot) {
  if(!lot || camera.scale===1) return;
  const index=lot.items.findIndex(a=>a.id===selected);
  const x=lot.x+(index-(lot.items.length-1)/2)*69;
  const tx=600-x*camera.scale,ty=340-(lot.y-8)*camera.scale;
  if(!tour||quiet){placeCamera(tx,ty);return}
  // 巡回のみ滑らかに追従。手動選択・要確認への移動は即時。
  const now=performance.now();
  const dt=clamp(now-(camera.tick??now),0,90);
  camera.tick=now;
  const ease=1-Math.exp(-dt/820);
  const advance=(p,q,limit)=>{
    const diff=clamp(q,limit,0)-p;
    return Math.abs(diff)<.35?p+diff:p+diff*ease
  };
  placeCamera(advance(camera.x,tx,cv.width*(1-camera.scale)),
              advance(camera.y,ty,cv.height*(1-camera.scale)));
}
function manualCamera() {
  camera.follow=false;
  if(tour){tour=false;$('tour').textContent='自動巡回 OFF'}
}
cv.addEventListener('wheel', e=>{
  if(e.ctrlKey || e.metaKey || e.deltaY===0) return;
  e.preventDefault();
  const delta=e.deltaY*(e.deltaMode===1?20:e.deltaMode===2?340:1);
  manualCamera();
  zoomAt(...canvasPoint(e),Math.exp(-clamp(delta,-240,240)*.0022));
},{passive:false});
let drag=null;
cv.onpointerdown=e=>{
  if(e.button!==0||!e.isPrimary)return;
  const [x,y]=canvasPoint(e);
  drag={x,y,ox:camera.x,oy:camera.y,id:e.pointerId,moved:false};
  cv.setPointerCapture(e.pointerId);
};
cv.onpointermove=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const [x,y]=canvasPoint(e),dx=x-drag.x,dy=y-drag.y;
  if(!drag.moved && Math.hypot(dx,dy)<6)return;
  drag.moved=true;
  if(camera.scale===1)return;
  manualCamera();
  cv.style.cursor='grabbing';
  placeCamera(drag.ox+dx,drag.oy+dy);
  draw();
};
function endDrag(){drag=null;cv.style.cursor=''}
cv.onpointercancel=cv.onlostpointercapture=endDrag;
cv.onpointerup=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const moved=drag.moved;
  endDrag();
  if(moved)return;
  const [x,y]=canvasPoint(e);
  const hit=hits.slice().reverse().find(h=>Math.abs(h.x-x)<h.w && Math.abs(h.y-y)<h.h);
  if(hit)pick(hit.id,false);
};
cv.onkeydown=e=>{
  if(!['+','=','-','0','Home','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
  e.preventDefault();manualCamera();
  if(['Home','0'].includes(e.key))home();
  else if(e.key.startsWith('Arrow')){
    placeCamera(camera.x+(e.key==='ArrowLeft'?60:e.key==='ArrowRight'?-60:0),
      camera.y+(e.key==='ArrowUp'?60:e.key==='ArrowDown'?-60:0));
    draw();
  }else zoomAt(600,340,e.key==='-'?1/1.25:1.25);
};
$('home').onclick=home;
