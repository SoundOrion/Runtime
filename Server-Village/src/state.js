// 共通状態、DOM 参照、監視ステータスの色
'use strict';
const $ = id => document.getElementById(id), cv = $('view'), TAU = Math.PI*2;
let c=cv.getContext('2d');
const args = new URLSearchParams(location.hash.slice(1)), bridge = window.chrome?.webview, native = bridge && args.has('input') && args.get('input') !== 'Demo', period = Number(args.get('seconds')) || 5;
let lively = false, quiet = false, light = 'day';
let arrivals = new Map(), trend = [];
let origin = native ? ({Ping:'監視中',Manual:'CSV 表示',File:'CSV 監視',Http:'HTTP 監視'})[args.get('input')]: 'デモ';
let rows = [];
let selected = '';
let filter = '';
let page = 0;
let time = 0;
let hits = [];
let shown = [];
let events = [];
let last = 0;
let stamp = 0;
let tour = false;
let old = new Map();
let lastError = '';
let groups = [];
const critical=a=>a.state==='down', warn=a=>critical(a)||a.state==='warn';
const label={up:'応答あり',warn:'再確認中',down:'応答なし',UNKNOWN:'不明'};
const color=s=>'var(--'+({up:'ok',warn:'warn',down:'error',UNKNOWN:'muted'})[s]+')';
const el = (n, t) => {
  let x = document.createElement(n);
  x.textContent = t;
  return x
}, clock = () => new Date().toLocaleTimeString('ja-JP');

function note(msg) {
  events.unshift(clock() + '  ' + msg);
  events.length = Math.min(events.length, 64);
  $('log').replaceChildren(...events.map(x => el('div', x)))
}

function error(msg) {
  if (msg !== lastError && msg)note(msg);
  lastError = msg;
  $('warning').hidden = !msg;
  $('warning').textContent = msg
}
