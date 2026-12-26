// 集計、ページ切替、詳細パネル、Workflow 実行経路
'use strict';
function pick(id,follow=true) {
  camera.follow=follow;
  selected = id;
  tour = false;
  render()
}

function focusItem(id) {
  if (!rows.some(a => a.id === id))return false;
  filter = '';
  $('search').value = '';
  page = Math.floor(rows.findIndex(x => x.id === id)/12);
  pick(id);
  return true
}
window.mailFocus = id => !lastError && focusItem(id);

function render() {
  let k = kind === 'Kubernetes';
  $('attention').disabled=!rows.some(a=>warn(a)||a.state==='UNKNOWN');
  document.body.classList.toggle('issues',!$('attention').disabled);
  $('badge').textContent = origin;
  $('local').hidden = !!native;
  $('demo').hidden = origin !== 'デモ';
  $('swap').hidden=!k;
  $('kind').value = kind;
  $('scope').textContent = kind + '　/　' + namespace;
  $('status').textContent = stamp ? '観測 ' + new Date(stamp).toLocaleString('ja-JP'): '取得待ち';
  groups = [...new Set(rows.map(x => x.group))];
  if (!groups.includes(filter))filter = '';
  let waits = groups.map(g => rows.find(x => x.group === g).wait);
  let stats = [[k ? 'Pod 数': '監視枠', rows.length], [k ? 'Ready': '処理中', rows.filter(a => a.state === (k ? 'Ready': 'RUNNING')).length], [k ? '再起動 合計': 'Backlog 概算', k ? rows.reduce((s, a) => s + a.restarts, 0): waits.some(x => x == null) ? '不明': waits.reduce((a, b) => a + b, 0)], ['要確認 / 不明', rows.filter(warn).length + ' / ' + rows.filter(a => a.state === 'UNKNOWN').length]];
  $('stats').replaceChildren(...stats.map(([label, v],i) => {
    let e = el('article', '');
    e.append(el('small', label), el('b', stamp ? v: '—'));
    if(i===0&&trend.length>1){
      const graph=el('span',''),high=Math.max(1,...trend);
      graph.className='spark';
      graph.title='直近の観測数 '+trend.join(' → ');
      for(const n of trend){
        const bar=el('i','');bar.style.height=Math.max(2,30*n/high)+'px';graph.append(bar)
      }
      e.append(graph)
    }
    return e
  }));
  $('group').replaceChildren(...['', ...groups].map(x => {
    let o = el('option', x || 'すべての職場');
    o.value = x;
    return o
  }));
  $('group').value = filter;
  let term = $('search').value.trim().toLowerCase(), matches = rows.filter(a => (!filter || filter === a.group) && [a.name, a.group, a.state, a.id].join(' ').toLowerCase().includes(term));
  let pages = Math.max(1, Math.ceil(matches.length/12));
  page = Math.max(0, Math.min(page, pages-1));
  shown = matches.slice(page*12, page*12 + 12);
  if (!shown.some(a => a.id === selected))selected = shown[0]?.id || '';
  $('page').textContent = (page + 1) + ' / ' + pages;
  $('prev').disabled = !page;
  $('next').disabled = page === pages-1;
  $('tour').textContent = '自動巡回 ' + (tour ? 'ON': 'OFF');
  $('inspect').textContent = (k ? 'POD': 'WORKER') + '　/　' + matches.length + ' 件';
  let sc = $('list').scrollTop;
  $('list').replaceChildren(...shown.map(a => {
    let b = el('button', '');
    b.className = selected === a.id ? 'chosen': '';
    let t = el('span', (warn(a)?'! ':'') + '#' + (shown.indexOf(a) + 1) + '  ' + a.name), v = el('b', a.state);
    v.style.color = color(a.state);
    t.append(document.createElement('br'), el('small', a.group));
    const pic=portrait(a);
    if(pic)b.append(pic);
    b.append(t, v);
    b.onclick = () => pick(a.id);
    return b
  }));
  $('list').scrollTop = sc;
  let a = shown.find(x => x.id === selected);
  $('detail').textContent = a ? [a.name, a.group, a.state, a.extra].join('\n'): '表示対象なし';
  $('legend').textContent = '屋根で住民を選択　｜　! 要確認　? 未確認　＋ 新規　毛布は障害';
  if(!k)$('legend').textContent+='　｜　荷物は処理中　W は Workflow、A は Activity、屋根の +数値 は待ち件数';
  $('history').hidden = k;
  if (!k) {
    if (!routes.some(r => r.run === run))run = routes[0]?.run || '';
    $('runs').replaceChildren(...routes.map(r => {
      let o = el('option', r.id + ' · ' + r.state + ' / ' + r.run);
      o.value = r.run;
      return o
    }));
    $('runs').value = run;
    let r = routes.find(r => r.run === run);
    $('path').replaceChildren();
    let batch = null, stack = null, index = 0;
    if (r)for (let step of [ {name: r.truncated ? 'Workflow（抜粋）': '開始', queue: r.queue, state: 'Workflow'}, ...r.steps, {name: r.state === 'Completed' ? '完了': '現在の状態', state: r.state}]) {
      if (!stack || !step.batch || step.batch !== batch) {
        if (stack) {
          let arrow = el('strong', '→');
          arrow.style.alignSelf = 'center';
          $('path').append(arrow)
        }
        stack = el('div', '');
        stack.style.display = 'grid';
        stack.style.gap = '5px';
        $('path').append(stack);
        batch = step.batch
      }
      let button = el('button', (++index) + '  ' + (step.name || 'Activity'));
      button.style.borderLeft = '4px solid ' + (step.state?.includes('Completed') ? '#46bf9d': step.state?.includes('Failed') ? '#ed705f': '#dfa646');
      button.append(el('small', [step.queue, step.state, step.worker, step.at ? new Date(step.at).toLocaleTimeString('ja-JP'): ''].filter(Boolean).join(' · ')));
      let g = step.queue + ' / ' + (step.state === 'Workflow' ? 'Workflow': 'Activity');
      button.disabled = !groups.includes(g);
      button.onclick = () => {
        camera.follow=true;
        filter = g;
        const members=rows.filter(x=>x.group===g);
        const n=members.findIndex(x=>x.name===step.worker);
        page=Math.max(0,Math.floor(n/12));
        selected=members[n]?.id||'';
        $('search').value = '';
        render()
      };
      stack.append(button)
    }
    $('explain').textContent = (partial ? '取得範囲は限定的です。 ': '') + (r ? (r.truncated ? '直近の履歴のみ。 ': '') + '登録順で表示。同じ Workflow Task で登録した処理は縦に並びます。クリックで絞り込み。': '対象履歴なし / 未取得')
  }
  $('swap').disabled=!a;
  $('fault').disabled = $('remove').disabled = !a;
  renderMonitor();
  draw()
}
