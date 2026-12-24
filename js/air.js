// Heat gathered from outside air, through the unit and the wall, out of a radiator.
(function () {
  'use strict';
  var root = document.querySelector('.air'), canvas = root.querySelector('canvas'), c = canvas.getContext('2d');
  var input = document.getElementById('weather'), out = root.querySelector('output');
  var cold = 0.45, w = 0, h = 0, k = 1, S = 1, geo = {}, bits = [], snow = [], spin = 0, i;
  for (i = 0; i < 150; i++) bits.push({ s: Math.random() * 3, a: Math.random(), b: Math.random(), c: Math.random() });
  for (i = 0; i < 90; i++) snow.push({ x: Math.random(), y: Math.random(), r: 1.5 + Math.random() * 3 });

  var mix = function (a, b, t) { return 'rgb(' + a.map(function (v, n) { return Math.round(v + (b[n] - v) * t); }).join(',') + ')'; };
  var ease = function (t) { return t * t * (3 - 2 * t); };
  function words() {
    var v = +input.value, s = v < 25 ? 'A mild afternoon' : v < 60 ? 'A cold morning' : v < 85 ? 'Frost on the ground' : 'Snow, well below freezing';
    out.textContent = s; input.setAttribute('aria-valuetext', s);
  }
  function measure() {
    var s = LP.size(canvas, 2); w = s.w; h = s.h; k = s.k;
    S = Math.min(1, w / 1100 + 0.18, h / 400);
    var floor = h - 34, wall = w / 2, u = 190 * S;
    geo = { floor: floor, wall: wall, thick: 26 * S, uw: u * 1.16, uh: u, ux: wall - 26 * S - u * 1.16 - 46 * S, uy: floor - u - 14 * S, rx: wall + 92 * S, rw: Math.min(230 * S, w - wall - 110 * S), rh: 140 * S };
    geo.ry = floor - geo.rh - 22 * S; geo.fx = geo.ux + geo.uw * 0.41; geo.fy = geo.uy + geo.uh * 0.5; geo.fr = u * 0.39; geo.py = geo.uy + geo.uh * 0.74;
  }
  function round(x, y, W, H, r, fill) { c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, W, H, r); c.fill(); }

  // One warm speck's journey: 0-1 outside, 1-2 through the pipe, 2-3 around the room.
  function place(b, t) {
    var g = geo, q;
    if (b.s < 1) {
      q = Math.pow(b.s, 1.7); var sx = -20 + b.a * g.ux * 0.8, sy = 10 + b.b * (g.floor - 20);
      return [sx + (g.fx - sx) * q, sy + (g.fy - sy) * q + Math.sin(t * 1.3 + b.c * 20) * 16 * (1 - q), b.s * 0.35];
    }
    if (b.s < 2) {
      q = b.s - 1; var x0 = g.ux + g.uw, x1 = g.rx + 10;
      if (q < 0.25) return [g.fx + (x0 - g.fx) * q * 4, g.fy + (g.py - g.fy) * ease(q * 4), 0.35 + q];
      return [x0 + (x1 - x0) * (q - 0.25) / 0.75, g.py + (b.c - 0.5) * 6 * S, 0.6 + (q - 0.25) * 0.53];
    }
    q = b.s - 2; var from = g.rx + g.rw * b.a, over = (w - g.wall) * (0.15 + b.b * 0.8);
    return [from + (g.wall + over - from) * ease(q) + Math.sin(q * 7 + b.c * 9) * 13, g.ry + 8 - Math.sin(Math.min(1, q * 1.25) * 1.9) * (g.ry - 20) * (0.55 + b.c * 0.4), 1];
  }

  function paint(t) {
    var g = geo, frost = Math.max(0, (cold - 0.5) * 2);
    root.style.setProperty('--sky', mix([158, 217, 241], [226, 238, 246], ease(cold)));
    c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, w, h);

    // Hills and ground outside, floor inside
    c.fillStyle = mix([132, 196, 172], [203, 222, 231], frost);
    c.beginPath(); c.moveTo(0, g.floor); c.lineTo(0, g.floor - 74 * S); c.bezierCurveTo(g.wall * 0.25, g.floor - 150 * S, g.wall * 0.42, g.floor - 20 * S, g.wall * 0.62, g.floor - 62 * S); c.quadraticCurveTo(g.wall * 0.85, g.floor - 96 * S, g.wall, g.floor - 50 * S); c.lineTo(g.wall, g.floor); c.fill();
    c.fillStyle = mix([111, 168, 48], [246, 251, 254], frost); c.fillRect(0, g.floor, g.wall, h);
    c.fillStyle = '#a9560f'; c.fillRect(g.wall, g.floor, w, h);
    var gx = g.rx + g.rw / 2, warm = c.createRadialGradient(gx, g.ry, 20, gx, g.ry, 330 * S + Math.sin(t) * 12);
    warm.addColorStop(0, 'rgba(255,240,196,.9)'); warm.addColorStop(1, 'rgba(255,214,130,0)');
    c.fillStyle = warm; c.fillRect(g.wall, 0, w - g.wall, g.floor);

    // Wall, cut away
    c.fillStyle = '#fff6e6'; c.fillRect(g.wall - g.thick, 0, g.thick * 2, g.floor + 8);
    c.fillStyle = '#c4673c'; c.fillRect(g.wall - g.thick, 0, g.thick * 0.95, g.floor + 8);
    c.fillStyle = '#e09a72'; for (var y = 0; y < g.floor; y += 24 * S) c.fillRect(g.wall - g.thick, y, g.thick * 0.95, 3 * S);

    // Pipe from the unit to the radiator
    var pipe = c.createLinearGradient(g.ux + g.uw, 0, g.rx, 0); pipe.addColorStop(0, '#7fb6c9'); pipe.addColorStop(1, '#e8590c');
    c.strokeStyle = '#7a3a12'; c.lineCap = 'butt'; c.lineWidth = 22 * S; c.beginPath(); c.moveTo(g.ux + g.uw - 4, g.py); c.lineTo(g.rx + 12, g.py); c.stroke();
    c.strokeStyle = pipe; c.lineWidth = 15 * S; c.stroke();

    // Radiator
    var fins = Math.max(4, Math.round(g.rw / (26 * S))), fw = g.rw / fins;
    round(g.rx - 4, g.ry + 16 * S, g.rw + 8, 12 * S, 5, '#e6d6bf'); round(g.rx - 4, g.ry + g.rh - 28 * S, g.rw + 8, 12 * S, 5, '#e6d6bf');
    for (var f = 0; f < fins; f++) { round(g.rx + f * fw + 2, g.ry, fw - 4, g.rh, (fw - 4) / 2, '#fffaf0'); round(g.rx + f * fw + fw * 0.58, g.ry + 8, fw * 0.2, g.rh - 16, 3, '#ecdcc4'); }

    // Heat, cool blue outside to deep orange inside
    bits.forEach(function (b) {
      var p = place(b, t), r = (3 + b.c * 4) * Math.max(0.65, S) * (b.s > 1 && b.s < 2 ? 0.7 : 1), fade = b.s < 0.15 ? b.s / 0.15 : b.s > 2.6 ? (3 - b.s) / 0.4 : 1;
      if (b.s > 0.93 && b.s < 1.25) return;
      c.globalAlpha = Math.max(0, fade);
      c.fillStyle = b.s < 1 ? mix([26, 122, 178], [240, 120, 30], b.s * 0.55) : b.s < 2 ? '#fff0c4' : mix([200, 52, 0], [255, 243, 205], b.b);
      c.beginPath(); c.arc(p[0], p[1], r, 0, 7); c.fill();
    });
    c.globalAlpha = 1;

    // The outdoor unit
    round(g.ux + 14 * S, g.floor - 16 * S, 34 * S, 18 * S, 3, '#33484f'); round(g.ux + g.uw - 48 * S, g.floor - 16 * S, 34 * S, 18 * S, 3, '#33484f');
    round(g.ux, g.uy, g.uw, g.uh, 16 * S, '#c9d5d9'); round(g.ux, g.uy, g.uw - 9 * S, g.uh - 9 * S, 16 * S, '#f7fbfc');
    for (var l = 0; l < 6; l++) round(g.ux + g.uw * 0.83, g.uy + (26 + l * 15) * S, g.uw * 0.09, 6 * S, 3, '#c2d0d5');
    c.fillStyle = '#20343b'; c.beginPath(); c.arc(g.fx, g.fy, g.fr, 0, 7); c.fill();
    c.save(); c.translate(g.fx, g.fy); c.rotate(spin); c.fillStyle = '#9ed9bd';
    for (var n = 0; n < 5; n++) { c.rotate(Math.PI * 2 / 5); c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(g.fr * 0.15, -g.fr * 0.5, g.fr * 0.1, -g.fr * 0.85, g.fr * 0.32, -g.fr * 0.88); c.bezierCurveTo(g.fr * 0.72, -g.fr * 0.7, g.fr * 0.55, -g.fr * 0.25, 0, 0); c.fill(); }
    c.fillStyle = '#f7fbfc'; c.beginPath(); c.arc(0, 0, g.fr * 0.17, 0, 7); c.fill(); c.restore();
    c.strokeStyle = 'rgba(247,251,252,.55)'; c.lineWidth = 2 * S; [0.45, 0.72, 0.98].forEach(function (r) { c.beginPath(); c.arc(g.fx, g.fy, g.fr * r, 0, 7); c.stroke(); });
    if (frost > 0.1) { c.fillStyle = '#fff'; c.beginPath(); c.roundRect(g.ux - 3, g.uy - 13 * S * frost, g.uw, 18 * S * frost, 9 * S * frost); c.fill(); }

    // Snow, which stops at the wall
    if (cold > 0.6) {
      c.fillStyle = '#fff'; c.globalAlpha = Math.min(1, (cold - 0.6) * 4);
      snow.forEach(function (s) { c.beginPath(); c.arc(s.x * (g.wall - g.thick - 6), s.y * g.floor, s.r, 0, 7); c.fill(); });
      c.globalAlpha = 1;
    }
  }
  function frame(t, dt) {
    measure(); cold += (input.value / 100 - cold) * Math.min(1, dt * 3);
    spin += dt * (2.2 + cold * 6);
    bits.forEach(function (b) { b.s += dt * (b.s > 1 && b.s < 2 ? 0.5 : 0.24); if (b.s > 3) { b.s = 0; b.a = Math.random(); b.b = Math.random(); } });
    snow.forEach(function (s) { s.y += dt * (0.1 + s.r * 0.04); s.x += Math.sin(t + s.r * 9) * dt * 0.02 + dt * 0.02; if (s.y > 1) { s.y = -0.02; s.x = Math.random(); } if (s.x > 1) s.x = 0; });
    paint(t);
  }
  var loop = LP.loop('air', canvas, frame, function () { measure(); cold = input.value / 100; paint(2); });
  input.addEventListener('input', function () { words(); loop.redraw(); });
  words();
})();
