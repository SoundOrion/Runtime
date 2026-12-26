// 共通状態、DOM 参照、監視ステータスの色
'use strict';
const $ = id => document.getElementById(id), cv = $('view'), TAU = Math.PI*2;
let c=cv.getContext('2d');
const args = new URLSearchParams(location.hash.slice(1)), bridge = window.chrome?.webview, native = bridge && args.has('input') && args.get('input') !== 'Demo', period = Number(args.get('seconds')) || 5;
let lively = false, quiet = false, light = 'day';
let arrivals = new Map(), trend = [];
let origin = native ? '監視': 'デモ';
let kind = 'Temporal';
let rows = [];
let routes = [];
let selected = '';
let filter = '';
let page = 0;
let run = '';
let time = 0;
let hits = [];
let shown = [];
let events = [];
let last = 0;
let stamp = 0;
let partial = false;
let tour = false;
let seq = 0;
let namespace = '';
let demoTick = 0;
let old = new Map();
let alerts = new Map();
let lastError = '';
let groups = [];
// 色を変えても通知や集計の判定が変わらないように分離する。
const failures = new Set(['Failed', 'CrashLoopBackOff', 'ImagePullBackOff', 'OFFLINE', 'Error', 'ErrImagePull']);
const warnings = new Set(['Pending', 'NotReady', 'Late', 'Stale', 'BUSY']);
const critical = item => failures.has(item.state);
const warn = item => critical(item) || warnings.has(item.state) ||
  item.pressure === 'High' || item.pressure === 'Critical';

function color(state) {
  if (failures.has(state)) return 'var(--error)';
  if (warnings.has(state)) return 'var(--warn)';
  if (['UNKNOWN', 'Terminating', 'Succeeded'].includes(state)) return 'var(--muted)';
  return 'var(--ok)';
}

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
  if(msg){previousOK=false;streak=0;trip=null;if($('growth'))$('growth').textContent='観測中断・前回の庭を保持'}
  lastError = msg;
  $('warning').hidden = !msg;
  $('warning').textContent = msg
}
