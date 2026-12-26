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
  try{localStorage.setItem('runtime.village.motion',value)}catch{}
  draw();
}
$('motion').onchange=e=>setMotion(e.target.value);
try {
  const pref=localStorage.getItem('runtime.village.motion');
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
$('runs').onchange = e => {
  run = e.target.value;
  render()
};
$('full').onclick = () => document.fullscreenElement ? document.exitFullscreen(): document.documentElement.requestFullscreen();
$('file').onchange = async e => {
  let f = e.target.files[0];
  if (!f)return;
  try {
    let d = parse(await f.text());
    origin = 'ファイル表示';
    stamp=0;trend=[];events=[];arrivals.clear();old.clear();wakeTimes.clear();
    accept(d)
  } catch (ex) {
    error(ex.message)
  }
  e.target.value = ''
};
$('kind').onchange = $('reset').onclick = $('example').onclick = reset;

function simulate(op) {
  if (origin !== 'デモ')return;
  let items = rows.map(x => ( {...x})), a = items.find(x => x.id === selected), k = kind === 'Kubernetes';
  if(op==='swap'&&a&&k){
    const id='replacement-'+(++seq);
    items[items.indexOf(a)]={...a,id,name:id,restarts:0,state:'Pending',extra:'交代デモ'};
    selected=id
  }
  if (op === 'add') {
    let id = 'extra-' + (++seq);
    items.push( {
      id,
      name: id,
      state: k ? 'Pending': 'IDLE',
      group: a?.group || groups[0] || 'default',
      extra: '増設デモ',
      restarts: 0,
      wait: a?.wait ?? 0
    })
  }
  if (op === 'remove')items = items.filter(x => x !== a);
  if (op === 'fault' && a) {
    a.state = critical(a) ? (k ? 'Ready': 'IDLE'): (k ? 'CrashLoopBackOff': 'OFFLINE');
    if (k && critical(a)) {
      a.restarts++;
      a.extra = 'デモ / 再起動 ' + a.restarts + ' 回'
    } else a.extra = 'デモ / ' + a.state
  }
  if (op === 'load' && k)for (let i = 0; i < 3; i++) {
    let id = 'pod-' + (++seq);
    items.push( {
      id,
      name: id,
      state: 'Pending',
      group: a?.group || 'default',
      extra: '増設準備',
      restarts: 0
    })
  }
  for (let b of items) {
    if (op === 'tick' && b.state === 'Pending' && !recent(workSites,b.id,3000)) {
      b.state = 'Ready';
      b.extra = '準備完了'
    }
    if (!k && !critical(b)) {
      b.extra = 'デモ / ' + b.group;
      if (op === 'load') {
        b.wait = 60;
        b.state = 'RUNNING'
      }
      if (op === 'tick') {
        b.wait = Math.max(0, b.wait-4);
        b.state = Math.random() > .55 ? 'RUNNING': 'IDLE'
      }
    }
  }
  if (!k && op === 'tick' && routes[0]) {
    let r = routes[0], i = (++demoTick)%5;
    r.state = i === 4 ? 'Completed': 'Running';
    r.steps.forEach((x, n) => x.state = i > n ? 'ActivityTaskCompleted': i === n ? 'Started': 'Scheduled')
  }
  accept( {items, kind, ns: namespace, routes, at: new Date().toISOString()})
}
for (let op of ['swap','add', 'remove', 'fault', 'load'])$(op).onclick = () => simulate(op);
$('weather').onchange=e=>{weather=e.target.value;draw()};
let auto = false, up = true;
$('auto').onclick = () => {
  auto = !auto;
  $('auto').textContent = auto ? '自動増減 ON': '自動増減 OFF';
  $('auto').classList.toggle('on', auto)
};
setInterval(() => {
  if (!tableModeActive && auto && origin === 'デモ') {
    if (rows.length >= 12)up = false;
    if (rows.length <= 4)up = true;
    if (!up) {
      filter = '';
      $('search').value = '';
      selected = rows.at(-1).id
    }
    simulate(up ? 'add': 'remove')
  }
}, 3500);
let prevTime = 0;

function animate(now) {
  if (now-prevTime >= (tableModeActive||quiet ? 1000 : lively ? 25 : 40)) {
    if(!quiet)time += Math.min(.1,(now-prevTime)/1000)*(lively?.86:.62);
    prevTime = now;
    draw()
  }
  requestAnimationFrame(animate)
}
if (native) {
  render();
  bridge.addEventListener('message', e => getData(e.data))
} else reset();
setInterval(() => simulate('tick'), 4500);
setInterval(() => {
  if (native && Date.now()-last > Math.max(period*3000, 90000) && last && !lastError)error('データ更新停止　前回表示を保持')
}, 2000);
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
$('century').onclick=()=>{
 if(origin!=='デモ'||native)return;
 total=100*dayMs;
 simulate('preview');
 note('デモ用に累計を100日に設定しました')
};
