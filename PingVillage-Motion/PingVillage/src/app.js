// 画面切替、操作イベント、デモの増減、描画ループと WebView2 受信
'use strict';
function draw() {
  if(tableModeActive){nature();return}
  hits = [];
  town();
  if (!shown.length)txt(stamp ? '表示対象なし':'データ取得待ち',600,340,24,skyMode==='night'?'#fff5dc':'#163e33')
}
function setMotion(value){
  quiet=value==='quiet';
  lively=value==='lively';
  $('motion').value=value;
  try{localStorage.setItem('ping.village.motion',value)}catch{}
  draw();
}
$('motion').onchange=e=>setMotion(e.target.value);
lively=true;
try {
  const pref=localStorage.getItem('ping.village.motion');
  if(['quiet','normal','lively'].includes(pref))setMotion(pref);
} catch {}

$('attention').onclick=()=>{
 const issues=rows.filter(a=>warn(a)||a.state==='UNKNOWN').sort((a,b)=>Number(critical(b))-Number(critical(a)));
 if(issues.length)focusItem(issues[(issues.findIndex(a=>a.id===selected)+1)%issues.length].id)
};
$('group').onchange = e => {
  filter = e.target.value;
  camera.follow=true;
  page = 0;
  render()
};
$('search').oninput = () => {
  camera.follow=true;
  page = 0;
  render()
};
$('prev').onclick = () => {
  camera.follow=true;
  page--;
  render()
};
$('next').onclick = () => {
  camera.follow=true;
  page++;
  render()
};
$('tour').onclick = () => {
  tour = !tour;
  camera.follow=tour;
  render()
};
$('full').onclick = () => document.fullscreenElement ? document.exitFullscreen(): document.documentElement.requestFullscreen();
$('file').onchange = async e => {
  let f = e.target.files[0];
  if (!f)return;
  try {
    const d=parse(await f.text());
    startView('CSV 表示',d)
  } catch(ex){error(ex.message)}
  e.target.value=''
};
$('reset').onclick=$('example').onclick=reset;
$('fault').onclick=()=>simulate(true);
$('load').onclick=()=>simulate(false);
$('weather').onchange=e=>{weather=e.target.value;draw()};
let guest=0;
function demoChange(op){
  if(origin!=='デモ')return;
  let items=rows.slice();
  if(op==='join'&&items.length<64){
    const name='GUEST-'+(++guest);
    items.push(resident(name,'up',5,0));
    filter=$('search').value='';page=Math.floor((items.length-1)/12);selected=name;
  }
  if(op==='leave'&&items.length>1)items=items.filter(a=>a.id!==selected);
  if(op==='heal')items=items.map(a=>available(a)?a:resident(a.id,'up',4,0));
  accept({at:Date.now(),items})
}
for(const op of ['join','leave','heal'])$(op).onclick=()=>demoChange(op);
// 実測には干渉せず、デモでも履歴を一定周期で進める。
setInterval(()=>{
  if(origin==='デモ')accept({at:Date.now(),items:rows})
},5000);
let prevTime = 0;

function animate(now) {
  if (now-prevTime >= (tableModeActive || quiet ? 1000 : lively ? 25 : 40)) {
    if(!quiet)time += Math.min(.1,(now-prevTime)/1000)*(lively?.86:.62);
    prevTime = now;
    draw()
  }
  requestAnimationFrame(animate)
}
if (native) {
  render();
  bridge.addEventListener('message', e => {
    if(Array.isArray(e.data?.targets)){
      addresses=new Map(e.data.targets.map(t=>[t.Name,t.Address]));
      renderMonitor()
    }else getData(e.data)
  })
} else initialView();
if(native && args.get('input')!=='Manual'){
  last=Date.now();
  setInterval(checkFreshness,1000)
}
setInterval(() => {
  if (!tableModeActive && tour && shown.length) {
    let i = shown.findIndex(x => x.id === selected) + 1;
    if (i >= shown.length) {
      page = $('next').disabled ? 0: page + 1;
      selected = ''
    } else selected = shown[i].id;
    render()
  }
}, 14000);
requestAnimationFrame(animate)

// 単体HTMLでも初回描画後に看板の文字幅を再計算する。
if(document.fonts){
  Promise.allSettled(['VillageLatin','VillageMaru'].map(f=>document.fonts.load('700 16px '+f))).then(draw)
}

// 設定を閉じても監視を継続。Esc で地図に戻る。
if(document.addEventListener){
 const prefs=$('prefs');
 document.addEventListener('pointerdown',e=>{if(!prefs.contains(e.target))prefs.open=false});
 document.addEventListener('keydown',e=>{if(e.key==='Escape')prefs.open=false});
 const logo=$('mascot').getContext('2d');
 paintWith(logo,()=>{c.translate(50,58);c.scale(1.65,1.65);face(117,false,false)});
}
