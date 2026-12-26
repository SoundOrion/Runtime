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


function render() {

  $('attention').disabled=!rows.some(a=>warn(a)||a.state==='UNKNOWN');
  document.body.classList.toggle('issues',!$('attention').disabled);
  $('badge').textContent = origin;
  $('local').hidden = !!native;
  $('demo').hidden = origin !== 'デモ';

  $('scope').textContent = native && args.get('input')!=='Manual'?period+' 秒周期':'PING';
  $('status').textContent = stamp ? '観測 ' + new Date(stamp).toLocaleString('ja-JP'): '取得待ち';
  groups = [...new Set(rows.map(x => x.group))];
  if (!groups.includes(filter))filter = '';
  const total=s=>rows.filter(a=>a.state===s).length;
  let stats=[['監視対象',rows.length],['応答あり',total('up')],['再確認中',total('warn')],['応答なし / 不明',total('down')+' / '+total('UNKNOWN')]];
  $('stats').replaceChildren(...stats.map(([label, v],i) => {
    let e = el('article', '');
    e.append(el('small', label), el('b', stamp ? v: '—'));
    if(i===1&&trend.length>1){
      const graph=el('span',''),high=Math.max(1,...trend);
      graph.className='spark';
      graph.title='直近の応答台数 '+trend.join(' → ');
      for(const n of trend){
        const bar=el('i','');bar.style.height=Math.max(2,30*n/high)+'px';graph.append(bar)
      }
      e.append(graph)
    }
    return e
  }));
  $('group').replaceChildren(...['', ...groups].map(x => {
    let o = el('option', x || 'すべての家');
    o.value = x;
    return o
  }));
  $('group').value = filter;
  let term = $('search').value.trim().toLowerCase(), matches = rows.filter(a => (!filter || filter === a.group) && [a.name, label[a.state], a.state, a.id].join(' ').toLowerCase().includes(term));
  let pages = Math.max(1, Math.ceil(matches.length/12));
  page = Math.max(0, Math.min(page, pages-1));
  shown = matches.slice(page*12, page*12 + 12);
  if (!shown.some(a => a.id === selected))selected = shown[0]?.id || '';
  $('page').textContent = (page + 1) + ' / ' + pages;
  $('prev').disabled = !page;
  $('next').disabled = page === pages-1;
  $('tour').textContent = '自動巡回 ' + (tour ? 'ON': 'OFF');
  $('inspect').textContent = 'HOST' + '　/　' + matches.length + ' 件';
  let sc = $('list').scrollTop;
  $('list').replaceChildren(...shown.map(a => {
    let b = el('button', '');
    b.className = selected === a.id ? 'chosen': '';
    let t = el('span', (warn(a)?'! ':'') + '#' + (shown.indexOf(a) + 1) + '  ' + a.name), v = el('b', label[a.state]);
    v.style.color = color(a.state);
    t.append(document.createElement('br'), el('small', measurement(a)));
    const pic=portrait(a);
    if(pic)b.append(pic);
    b.append(t, v);
    b.onclick = () => pick(a.id);
    return b
  }));
  $('list').scrollTop = sc;
  let a = shown.find(x => x.id === selected);
  $('detail').textContent = a ? [a.name+'　'+label[a.state],a.state==='up'?measurement(a):'応答時間　—','連続失敗　'+(a.count==null?'—':a.count+' 回')].join('\n'):'表示対象なし';
  $('legend').textContent='点灯  応答あり　｜　薄明かり  再確認中　｜　消灯・Zzz  応答なし';
  $('fault').disabled = $('load').disabled = !a;
  $('fault').textContent=a&&warn(a)?'通信を復旧':'通信を停止';
  $('join').disabled=rows.length>=64;
  $('leave').disabled=!a||rows.length<=1;
  $('load').disabled=!a||critical(a);
  renderMonitor();
  draw()
}
