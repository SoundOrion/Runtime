// Temporal CSV / PodList / live.json の取り込み、状態変化とメール通知
'use strict';
function csvLine(s) {
  let a = [], q = false, v = '';
  for (let i = 0; i < s.length; i++) {
    let x = s[i];
    if (x === '"') {
      if (q && s[i + 1] === '"') {
        v += '"';
        i++
      } else q = !q
    } else if (x === ',' && !q) {
      a.push(v);
      v = ''
    } else v += x
  }
  if (q)throw Error('CSV の引用符');
  return [...a, v]
}

function parse(raw) {
  let d = typeof raw === 'string' ? (raw.trim().startsWith('{') ? JSON.parse(raw): {source: 'Temporal', csv: raw, partial: true}): raw;
  if (d.kind === 'PodList' && Array.isArray(d.items) && !native) {
    const ns = [...new Set(d.items.map(p => p.metadata.namespace))];
    d = {
      source: 'Kubernetes',
      at: new Date().toISOString(),
      ns: ns.join(', '),
      context: 'PodList 読込時点',
      pods: d.items.map(p => {
        let m = p.metadata, s = p.status || {}, all = [...s.containerStatuses || [], ...s.initContainerStatuses || []];
        return {
          uid: m.uid,
          name: m.name,
          group: (ns.length > 1 ? m.namespace + ' / ': '') + (m.labels?.['app.kubernetes.io/name'] || m.labels?.app || m.ownerReferences?.find(x => x.controller)?.name || 'standalone'),
          phase: s.phase,
          terminating: !!m.deletionTimestamp,
          node: p.spec?.nodeName,
          ready: s.conditions?.some(x => x.type === 'Ready' && x.status === 'True') || false,
          restarts: all.reduce((n, x) => n + (x.restartCount || 0), 0),
          reasons: all.map(x => x.state?.waiting?.reason).filter(Boolean)
        }
      })
    }
  }
  if (d.source === 'Temporal') {
    let lines = d.csv.trim().split(/\r?\n/), header = lines.shift().split(',');
    if (header.join(',') !== 'time,namespace,queue,type,slot,identity,lastAccess,rate,backlog,minimum,missing,state,pressure,execution' || !lines.length)throw Error('Temporal CSV の形式');
    let records = lines.map(l => {
      let fields = csvLine(l);
      if (fields.length !== 14)throw Error('列数');
      return Object.fromEntries(header.map((k, i) => [k, fields[i]]))
    });
    let at = records.at(-1).time;
    let items = records.filter(x => x.time === at).map(x => {
      let group = x.queue + ' / ' + x.type, id = JSON.stringify([x.namespace, x.queue, x.type, x.slot]), state = x.state === 'Lost' ? 'OFFLINE': x.state === 'Missing' ? 'UNKNOWN': x.state !== 'Running' ? (['Stale', 'Late'].includes(x.state) ? x.state: 'UNKNOWN'): x.execution === 'Active' ? 'RUNNING': ['Partial', 'Off'].includes(x.execution) ? 'UNKNOWN': 'IDLE';
      return {
        id,
        name: x.identity || x.type[0] + x.slot + ' 未検出',
        group,
        state,
        pressure: x.pressure,
        wait: x.backlog === '' ? null: + x.backlog,
        extra: '枠 ' + x.type[0] + x.slot + '　未検出 ' + x.missing + ' 回\n最終 Poll ' + (x.lastAccess || '不明') + '\n実行確認 ' + x.execution + '　滞留 ' + x.pressure
      }
    });
    return {
      items,
      kind: d.source,
      at,
      ns: records.at(-1).namespace,
      routes: d.routes || [],
      partial: d.partial ?? true
    }
  }
  if (d.source !== 'Kubernetes' || !Array.isArray(d.pods))throw Error('データ形式');
  return {
    kind: d.source,
    ns: [d.context, d.ns].filter(Boolean).join(' / '),
    at: d.at,
    routes: [],
    items: d.pods.map(p => {
      let state = p.terminating ? 'Terminating': ['Failed', 'Succeeded'].includes(p.phase) ? p.phase: p.reasons?.find(r => ['CrashLoopBackOff', 'ImagePullBackOff', 'ErrImagePull', 'Error'].includes(r)) || (p.phase === 'Running' ? (p.ready ? 'Ready': 'NotReady'): p.phase === 'Pending' ? 'Pending': 'UNKNOWN');
      return {
        id: p.uid,
        name: p.name,
        group: p.group,
        state,
        restarts: p.restarts,
        extra: 'Node ' + (p.node || '未配置') + '　再起動 ' + p.restarts + ' 回\n' + p.phase + ' / Ready ' + p.ready + '\n' + (p.reasons || []).join(' ') + '\nUID ' + p.uid
      }
    })
  }
}

// 復旧演出は監視枠の状態遷移に限定し、通知とは分離する。
const wakeTimes=new Map();
const available=a=>['IDLE','RUNNING','Ready'].includes(a.state)&&!warn(a);
function accept(d) {
  let t = Date.parse(d.at);
  if (!Number.isFinite(t) || d.items.some(x => !x.id || !x.group || !x.name) || new Set(d.items.map(x => x.id)).size !== d.items.length || !Array.isArray(d.routes) || d.routes.some(r => !Array.isArray(r.steps)))throw Error('識別子・日時・経路を確認してください');
  if (native && (Date.now()-t > Math.max(period*3000, 90000) || t > Date.now() + 60000 || t < stamp))throw Error('更新時刻が範囲外');
  let messages = [], mail = [], opts = window.runtimeAlerts, now = Date.now();
  if (kind !== d.kind || namespace !== d.ns) {
    stamp = 0;
    trend = [];events = [];arrivals.clear();
    old.clear();wakeTimes.clear();
    alerts.clear();
    filter = '';
    page = 0;
    selected = ''
  }
  if(!stamp)samples.clear();
  recordSamples(d.items,t);
  kind = d.kind;
  namespace = d.ns;
  rows = d.items;
  routes = d.routes;
  partial = d.partial;
  const prior = stamp;
  if(t!==stamp || trend.at(-1)!==rows.length){
    trend.push(rows.length);
    if(trend.length>40)trend.shift();
  }
  stamp = t;
  last = now;
  error('');
  let current = new Map(rows.map(x => [x.id, x]));
  for (let a of rows) {
    let prev = old.get(a.id);
    if(!prev||!available(a))wakeTimes.delete(a.id);
    else if(critical(prev)){
      wakeTimes.set(a.id,now);
      arrivals.delete(a.id);
    }
    if (!prev && prior && origin !== 'ファイル表示'){
      arrivals.set(a.id,now);
      messages.push(a.name + ' が参加')
    } else if (prev && (prev.state !== a.state || prev.name !== a.name || prev.restarts !== a.restarts))messages.push(a.name + '　' + prev.state + ' → ' + a.state + (a.restarts !== prev.restarts ? ' 再起動 ' + a.restarts + ' 回': ''));
    if (native && opts) {
      let before = alerts.get(a.id), bad = critical(a), notify = bad ? (a.state === 'OFFLINE' ? opts.NotifyOffline: opts.NotifyFailure): warn(a) && opts.NotifyWarning;
      let type = '';
      if (notify && (!before || before.bad !== bad || opts.ReminderMinutes > 0 && now-before.at >= opts.ReminderMinutes*60000)) {
        type = before && before.bad === bad ? '継続': bad ? '要確認': '警告';
        alerts.set(a.id, {bad, at: now, start: before?.start ?? now})
      }
      else if (before && !warn(a) && ['Ready', 'IDLE', 'RUNNING'].includes(a.state)) {
        alerts.delete(a.id);
        if (opts.NotifyRecovery)type = '復旧'
      }
      if (type)mail.push( {
        Host: a.id,
        Kind: type,
        Text: [a.name, a.group, a.state, a.extra, before ? '経過 ' + Math.floor((now-before.start)/1000) + ' 秒': ''].join(' / ')
      })
    }
  }
  for (let [id, a] of old)if (!current.has(id)) {
    messages.push(a.name + ' が退出');
    wakeTimes.delete(id);
    alerts.delete(id)
  }
  for(const id of arrivals.keys())if(!current.has(id))arrivals.delete(id);
  observeLife(now,prior,current);
  old = current;
  messages.slice(-64).forEach(note);
  if (!events.length)note('観測開始　' + rows.length + ' 件');
  if (native && messages.length)bridge.postMessage( {monitorEvents: messages.map(message => ( {source: '監視', at: d.at, message}))});
  render();
  if (mail.length)for (let i = 0; i < mail.length; i += 64)bridge.postMessage( {runtimeMail: mail.slice(i, i + 64)})
}

function getData(raw) {
  try {
    if (!raw)throw Error('データ取得失敗');
    accept(parse(raw))
  } catch (e) {
    error(e.message + '　前回表示を保持')
  }
}
