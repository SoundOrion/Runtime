// 共通描画とアイソメトリック座標
'use strict';
function fill(points, col) {
  c.beginPath();
  points.forEach(([x, y], i) => i ? c.lineTo(x, y): c.moveTo(x, y));
  c.closePath();
  c.fillStyle = col;
  c.fill()
}

function iso(x, y, z = 0) {
  return [600 + (x-y)*44, 88 + (x + y)*25-z]
}

function ground(x, y, w, d, col) {
  fill([iso(x, y), iso(x + w, y), iso(x + w, y + d), iso(x, y + d)], col)
}

function oval(x, y, rx, ry, col) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, TAU);
  c.fillStyle = col;
  c.fill()
}

function txt(s, x, y, size = 13, col = '#35533d', align = 'center') {
  c.font = '700 ' + size + 'px system-ui,sans-serif';
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.fillStyle = col;
  c.fillText(s, x, y)
}

function line(a, b, color, w = 2) {
  c.beginPath();
  c.moveTo(...a);
  c.lineTo(...b);
  c.strokeStyle = color;
  c.lineWidth = w;
  c.lineCap = 'round';
  c.stroke()
}

function subset() {
  return [...new Set(shown.map(x => x.group))].map(name => ( {name, items: shown.filter(x => x.group === name)}))
}
