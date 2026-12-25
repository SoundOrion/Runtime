// 村の地形、木、家、住民、職場の配置
'use strict';
function path(x, y, u, v, w = 1) {
  let a = iso(x, y), b = iso(u, v);
  line(a, b, '#819b6477', w*40 + 5);
  line(a, b, '#dfcba1', w*40);
  line(a, b, '#e9d9b7', w*33)
}

function cuboid(x, y, w, d, h, col, side, front) {
  fill([iso(x + w, y), iso(x + w, y + d), iso(x + w, y + d, h), iso(x + w, y, h)], side);
  fill([iso(x, y + d), iso(x + w, y + d), iso(x + w, y + d, h), iso(x, y + d, h)], front);
  fill([iso(x, y, h), iso(x + w, y, h), iso(x + w, y + d, h), iso(x, y + d, h)], col)
}

function tree(x, y, i) {
  let [a, b] = iso(x, y);
  oval(a + 13, b + 5, 32, 12, '#466b4133');
  line([a, b], [a, b-64], '#947151', 9);
  oval(a, b-54, 26, 29, '#6d9456');
  oval(a-14, b-47, 23, 22, '#8ab16a');
  oval(a + 14, b-50, 22, 24, '#83a861');
  oval(a, b-72, 21, 21, '#9fbd77');
  if (i%3 === 0)for (let j = 0; j < 4; j++)oval(a-15 + j*11, b-53 + (j%2)*13, 3.9, 4.3, '#ec9e67')
}

function label(s, x, y, active = true) {
  c.font = 'bold 13px system-ui';
  let w = c.measureText(s).width + 22;
  c.fillStyle = '#fffff1ed';
  c.beginPath();
  c.roundRect(x-w/2, y-12, w, 24, 10);
  c.fill();
  txt(s, x, y, 13, active ? '#506749': '#aa6659')
}

function house(zone, i) {
  let {x, y, color} = zone, w = 1.52, d = 1.3, h = 62;
  let [ax, ay] = iso(x + .75, y + .7);
  oval(ax + 12, ay + 13, 78, 28, '#41643c2b');
  ground(x-.35, y-.3, 2.3, 2.05, '#cad9a7');
  cuboid(x, y, w, d, h, '#fff7e3', '#dfcfb2', '#f4e8ca');
  let over = .13, ridge = 96;
  fill([iso(x-over, y-over, h), iso(x + w/2, y-over, ridge), iso(x + w/2, y + d + over, ridge), iso(x-over, y + d + over, h)], color);
  fill([iso(x + w/2, y-over, ridge), iso(x + w + over, y-over, h), iso(x + w + over, y + d + over, h), iso(x + w/2, y + d + over, ridge)], color);
  fill([iso(x-over, y + d + over, h), iso(x + w/2, y + d + over, ridge), iso(x + w + over, y + d + over, h)], '#ddbd9b');
  for (let j = 0; j < 6; j++) {
    let t = j/6;
    line(iso(x + w/2, y + t*d, ridge + 1), iso(x + w + over, y + t*d, h + 1), '#ffffff35', 2)
  }
  let face = (u, z) => iso(x + u, y + d + .02, z);
  fill([face(.62, 0), face(1.0, 0), face(1.0, 32), face(.62, 32)], '#896b50');
  for (let u of [.16, 1.1]) {
    fill([face(u, 20), face(u + .25, 20), face(u + .25, 42), face(u, 42)], '#8fb7ae');
    line(face(u + .12, 20), face(u + .12, 42), '#fff4da', 2);
    line(face(u, 31), face(u + .25, 31), '#fff4da', 2)
  }
  let bad = zone.bad;
  label(zone.name + (bad ? '  !': ''), ax, ay-120, !bad);
}

function person(a, x, y, selectedFlag) {
  let [u, v] = iso(x, y);
  let offline = warn(a) || a.state === 'UNKNOWN' || a.state === 'Succeeded' || a.state === 'Terminating', working = a.state === 'RUNNING', step = offline ? 0: Math.sin(time*6 + a.phase)*3;
  oval(u, v + 1, 17, 7, '#3f5c3433');
  if (selectedFlag) {
    c.strokeStyle = '#ffefaa';
    c.lineWidth = 3;
    c.beginPath();
    c.ellipse(u, v, 22, 10, 0, 0, TAU);
    c.stroke()
  }
  oval(u-5, v-4, 5, 7, '#614c43');
  oval(u + 5, v-4, 5, 7, '#614c43');
  oval(u, v-16 + step, 12, 15, a.color);
  oval(u-11, v-13 + step, 5, 7, '#f3d3a4');
  oval(u + 11, v-13 + step, 5, 7, '#f3d3a4');
  oval(u, v-35 + step, 13, 15, '#e9c49a');
  oval(u-12, v-36 + step, 5, 6, '#e9c49a');
  oval(u + 12, v-36 + step, 5, 6, '#e9c49a');
  oval(u, v-42 + step, 14, 8, '#785c47');
  oval(u-4, v-34 + step, 1.6, 2, '#493d36');
  oval(u + 4, v-34 + step, 1.6, 2, '#493d36');
  oval(u-7, v-30 + step, 2.5, 1.5, '#d99f91');
  oval(u + 7, v-30 + step, 2.5, 1.5, '#d99f91');
  if (working) {
    c.fillStyle = '#c49559';
    c.fillRect(u + 8, v-22 + step, 14, 12);
    c.strokeStyle = '#eed7a9';
    c.strokeRect(u + 8, v-22 + step, 14, 12)
  }
  let co = a.state === 'UNKNOWN' ? '#96a4b3': offline ? '#cc765e': working ? '#e8b94f': a.state === 'Pending' ? '#e8b94f': a.state === 'UNKNOWN' ? '#96a4b3': '#69af66';
  oval(u, v-57 + step, 7, 7, '#fffdf1');
  oval(u, v-57 + step, 4.5, 4.5, co);
  if (offline)txt(a.state === 'UNKNOWN' ? '?': '!', u, v-57 + step, 9, '#fff');
  if (selectedFlag || offline)label(a.tag, u, v + 15, !offline);
  hits.push( {id: a.id, x: u, y: v-25})
}

function villageBase() {
  let g = c.createLinearGradient(0, 0, 0, 680);
  g.addColorStop(0, '#d9ead1');
  g.addColorStop(1, '#b5cc97');
  c.fillStyle = g;
  c.fillRect(0, 0, 1200, 680);
  ground(-1, -1, 14, 14, '#738c58');
  ground(-1, -1, 13.8, 13.8, '#92b672');
  for (let i = 0; i < 13; i++)for (let j = 0; j < 13; j++) {
    ground(i-1, j-1, .99, .99, (i + j)%2 ? '#aacf8a': '#a4c983');
    if ((i*11 + j*7)%8 === 0) {
      let [x, y] = iso(i-.55, j-.55);
      for (let k = 0; k < 4; k++)oval(x + k*5, y + Math.sin(k)*4, 2, 2, '#fff3ba')
    }
  }
  path(.5, 6.3, 11.8, 6.3, 1.2);
  path(4.5, 1, 4.5, 10.6, .9);
  path(9.8, 1.2, 9.8, 10.6, .85);
  ground(4.6, 5.5, 2.4, 2.2, '#dfcda6');
  let [fx, fy] = iso(5.8, 6.5);
  oval(fx, fy, 47, 25, '#b29b7e');
  oval(fx, fy-6, 42, 22, '#e9ddd0');
  oval(fx, fy-7, 34, 17, '#82bbbe');
  oval(fx, fy-8, 28, 14, '#a4d6d1');
  line([fx, fy-9], [fx, fy-34 + 3*Math.sin(time*3)], '#edfafe', 4);
  oval(fx, fy-34 + 3*Math.sin(time*3), 3, 4, '#fff');
  for (let i = 0; i < 11; i++)ground(i + .4, 11.0, 1.02, 1.5, '#93c5c6');
  for (let i = 0; i < 12; i++) {
    let [x, y] = iso(i + .65, 11.7);
    line([x-12, y], [x + 8, y-3], '#d2e9df', 2)
  }
}
const paints = ['#db805e', '#599d93', '#d6ac63', '#8f88b8', '#568bb0', '#bc7581'];

function town() {
  c.fillStyle = '#cde1ba';
  c.fillRect(0, 0, 1200, 680);
  c.save();
  c.translate(36, 0);
  c.scale(.94, .94);
  villageBase();
  let objects = [], lots = [];
  for (let g of subset())for (let i = 0; i < g.items.length; i += 3)lots.push( {name: g.name, items: g.items.slice(i, i + 3)});
  let sites = [[2, 2], [7.6, 2], [7.5, 7.6], [2, 7.6]];
  if (lots.length > 4)sites = Array.from( {length: 12}, (_, i) => [.25 + (i%4)*3, 1 + Math.floor(i/4)*3.75]);
  lots.forEach(( {name, items}, i) => {
    let [x, y] = sites[i], color = paints[groups.indexOf(name)%6], short = name.length > 19 ? name.slice(0, 17) + '…': name;
    objects.push( {
      depth: x + y + 1.45,
      run: () => house( {x, y, color, name: short, bad: items.some(warn)}, i)
    });
    items.forEach((a, j) => {
      let n = shown.indexOf(a), p = time*(a.state === 'RUNNING' ? 1.8: .53) + n*2.1, r = warn(a) || ['UNKNOWN', 'Succeeded', 'Terminating'].includes(a.state) ? 0: .36;
      let xx = x + .15 + j*.79 + r*Math.cos(p), yy = y + 1.95 + r*Math.sin(p);
      objects.push( {
        depth: xx + yy,
        run: () => person( {...a, color, tag: '#' + (n + 1), phase: n}, xx, yy, a.id === selected)
      })
    })
  });
  for (let [x, y] of [[.3, 4.8], [4, 10.3], [6.7, .1], [11.7, 7.1], [1, 9.3], [9, 10.6]])objects.push( {depth: x + y, run: () => tree(x, y, 3)});
  objects.sort((a, b) => a.depth-b.depth).forEach(o => o.run());
  c.restore();
  hits.forEach(h => {
    h.x = h.x*.94 + 36;
    h.y *= .94
  })
}
