// 道路と車両、待ち行列、経路番号
'use strict';
function rect(x, y, w, h, r, col) {
  c.fillStyle = col;
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill()
}

function circuit() {
  let g = c.createLinearGradient(0, 0, 1200, 680);
  g.addColorStop(0, '#0b2631');
  g.addColorStop(1, '#07131c');
  c.fillStyle = g;
  c.fillRect(0, 0, 1200, 680);
  for (let x = 10; x < 1200; x += 30)for (let y = 10; y < 680; y += 30)rect(x, y, 2, 2, 1, '#a9ecf019');
  let lanes = subset(), h = Math.min(175, 610/Math.max(1, lanes.length)), top = (680-h*lanes.length)/2;
  lanes.forEach(( {name, items}, i) => {
    let y = top + h*(i + .5), q = items[0], bad = items.every(critical), tone = bad ? '#ef7d6e': '#74b9c4', w = Math.min(83, h*.74);
    let road = x => y + Math.sin((x-284)/830*TAU)*w*.23;
    for (let [size, col] of [[w + 6, '#09151d'], [w + 3, tone], [w, '#233a48'], [2, '#98b7c1']]) {
      c.beginPath();
      for (let x = 284; x <= 1114; x += 5)c.lineTo(x, road(x));
      c.lineWidth = size;
      c.strokeStyle = col;
      c.setLineDash(size === 2 ? [17, 14]: []);
      c.stroke();
      c.setLineDash([])
    }
    txt(name.length > 23 ? name.slice(0, 21) + '…': name, 22, y-9, 16, '#ebf5f8', 'left');
    txt(kind === 'Temporal' ? '待ち ' + (q.wait ?? '未取得') + '　枠 ' + items.length: 'Pod ' + items.length + '　Ready ' + items.filter(x => x.state === 'Ready').length, 22, y + 12, 14, (q.wait > 0 ? '#ffc16c': '#8db8bf'), 'left');
    if (q.wait > 0)for (let j = 0; j < Math.min(q.wait, 15); j++)rect(270 + j*12, y-w*.5-6, 8, 8, 2, '#ffd379');
    for (let k = 0; k < 4; k++)for (let l = 0; l < 2; l++)rect(1105 + l*8, y-16 + k*8, 8, 8, 0, (k + l)%2 ? '#102333': '#c9e1e4');
    let activeRun = routes.find(r => r.run === run);
    if (activeRun) {
      let steps = [activeRun.queue + ' / Workflow', ...activeRun.steps.map(s => s.queue + ' / Activity')];
      let n = steps.indexOf(name);
      if (n !== -1) {
        oval(1155, y, 16, 16, '#e2ed8e');
        txt(n + 1, 1155, y, 13, '#1d3f3b');
        if (n > 0 && !(n > 1 && activeRun.steps[n-1]?.batch && activeRun.steps[n-1].batch === activeRun.steps[n-2]?.batch)) {
          let before = lanes.findIndex(l => l.name === steps[n-1]);
          if (before >= 0 && before !== i) {
            c.beginPath();
            c.moveTo(1172, top + h*(before + .5));
            c.lineTo(1183, top + h*(before + .5));
            c.lineTo(1183, y);
            c.lineTo(1172, y);
            c.strokeStyle = '#e2ed8e';
            c.lineWidth = 2;
            c.stroke()
          }
        }
      }
    }
    if (bad) {
      rect(288, y-w*.48, 9, w*.96, 1, '#ff756e');
      for (let j = 0; j < w-7; j += 12)rect(288, y-w*.48 + j, 9, 5, 0, '#ffeedd')
    }
    items.forEach((a, j) => {
      const n = shown.indexOf(a), moving = ['RUNNING', 'Ready'].includes(a.state), span = 780/items.length;
      let x = 315 + span*(j + .5) + (moving ? Math.sin(time*1.4 + n)*Math.min(115, span*.32): 0), z = road(x);
      let co = color(a.state);
      if (a.id === selected) {
        c.shadowColor = '#80ffeb';
        c.shadowBlur = 16;
        rect(x-30, z-16, 60, 32, 10, '#acfff0');
        c.shadowBlur = 0
      }
      if (moving)for (let b = 0; b < 3; b++)rect(x-27-b*8, z-5 + b*4, 6 + b*3, 2, 1, '#7af6de');
      rect(x-26, z-13, 52, 26, 8, '#091820');
      rect(x-24, z-11, 48, 22, 6, co);
      rect(x-8, z-9, 19, 18, 4, '#123042');
      rect(x + 16, z-8, 4, 5, 1, 'white');
      rect(x + 16, z + 4, 4, 5, 1, 'white');
      rect(x-24, z-12, 4, 24, 1, '#dce4dc');
      txt(String(n + 1), x + 1, z, 11, 'white');
      if (h > 90)txt(a.name.slice(0, Math.min(23, Math.floor(span/8))), x, z + 30, 13, '#f0f6f7');
      if (critical(a))for (let b = 0; b < 5; b++) {
        let t = (time*.7 + b*.2)%1;
        oval(x-20-t*16, z-t*32, 5 + t*8, 5 + t*7, 'rgba(0,0,0,' + (.8-t*.7) + ')')
      }
      hits.push( {id: a.id, x, y: z})
    })
  })
}
