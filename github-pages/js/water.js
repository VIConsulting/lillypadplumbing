// A sprung waterline. The tap pours into it, the level follows, the jobs float on it.
(function () {
  'use strict';
  var root = document.querySelector('.water'), canvas = root.querySelector('canvas'), c = canvas.getContext('2d');
  var basin = root.querySelector('.basin'), tap = root.querySelector('.tap'), wheel = root.querySelector('.tap-wheel');
  var input = document.getElementById('tap'), floats = Array.prototype.slice.call(root.querySelectorAll('.floats li')), list = root.querySelector('.floats');
  var GAP = 9, MAX = 84, y = [], v = [], level = 0.35, flow = 0.35, w = 0, h = 0, k = 1, line = 0, spout = { x: 0, y: 0 }, drops = [], spots = [], reach = 0;

  function measure() {
    var s = LP.size(canvas, 2), n = Math.ceil(s.w / GAP) + 1;
    if (s.w === w && s.h === h && y.length === n) return;
    w = s.w; h = s.h; k = s.k;
    while (y.length < n) { y.push(0); v.push(0); }
    y.length = v.length = n;
    line = basin.offsetTop;
    var a = root.getBoundingClientRect(), t = tap.querySelector('svg').getBoundingClientRect();
    spout.x = t.left - a.left + t.width * 112 / 420; spout.y = t.top - a.top + t.height * 222 / 240;
    spout.r = t.width * 25 / 420;
    spots = floats.map(function (f) { return { x: list.offsetLeft + f.offsetLeft + f.offsetWidth / 2, y: f.offsetTop, w: f.offsetWidth }; });
  }
  function at(x) {
    var i = Math.max(0, Math.min(y.length - 1.001, x / GAP)), n = Math.floor(i);
    return y[n] + (y[n + 1] - y[n]) * (i - n);
  }
  function poke(x, force, wide) {
    var n = Math.round(x / GAP);
    for (var i = -wide; i <= wide; i++) if (v[n + i] !== undefined) v[n + i] += force * (1 - Math.abs(i) / (wide + 1));
  }
  function physics(t, dt) {
    var turn = input.value / 100;
    flow += (turn - flow) * Math.min(1, dt * 4);
    level += ((turn < 0.02 ? 0 : 0.12 + turn * 0.88) - level) * Math.min(1, dt * 0.55);
    if (reach >= 1 && flow > 0.02) {
      poke(spout.x + Math.sin(t * 9) * 5, (28 + Math.random() * 90) * flow, 2);
      if (Math.random() < flow * dt * 60) drops.push({ x: spout.x, y: 0, u: (Math.random() - 0.5) * 220 * (0.4 + flow), v: -90 - Math.random() * 210 * flow, r: 1.5 + Math.random() * 4 });
    }
    reach = flow > 0.02 ? Math.min(1, reach + dt * 3.2) : Math.max(0, reach - dt * 3);
    for (var s = 0; s < 2; s++) {
      var d = dt / 2, i;
      for (i = 0; i < y.length; i++) {
        var l = y[i ? i - 1 : 0], r = y[i < y.length - 1 ? i + 1 : i];
        v[i] += (-16 * y[i] + 1500 * (l + r - 2 * y[i])) * d; v[i] *= 1 - 1.5 * d;
      }
      for (i = 0; i < y.length; i++) y[i] = Math.max(-46, Math.min(46, y[i] + v[i] * d));
    }
    drops = drops.filter(function (p) {
      p.v += 760 * dt; p.x += p.u * dt; p.y += p.v * dt;
      if (p.y > 4 && p.v > 0) { poke(p.x, p.r * 6, 1); return false; }
      return true;
    });
  }
  function surface(t, top, amp, speed) {
    c.beginPath(); c.moveTo(0, h);
    for (var i = 0; i < y.length; i++) { var x = i * GAP; c.lineTo(x, top + y[i] * amp + Math.sin(x * 0.011 + t * speed) * 5 + Math.sin(x * 0.023 - t * speed * 0.7) * 3); }
    c.lineTo(w + GAP, h); c.closePath();
  }
  function paint(t) {
    var top = line - level * MAX;
    c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, w, h);
    c.fillStyle = '#b4e1f4'; surface(t + 5, top - 13, 0.5, 0.8); c.fill();

    if (reach > 0) {
      var end = spout.y + (top + 6 - spout.y) * reach, start = flow > 0.02 ? spout.y : spout.y + (top - spout.y) * (1 - reach);
      if (flow <= 0.02) end = top + 6;
      var half = spout.r * (0.22 + 0.68 * flow), n = 14, i, q, yy;
      var edge = function (side, q) {
        var pinch = 1 - 0.34 * Math.sqrt(q);
        return spout.x + side * half * pinch + Math.sin(q * 13 - t * 15 + side) * (0.6 + 2.2 * q);
      };
      c.beginPath();
      for (i = 0; i <= n; i++) { q = i / n; yy = start + (end - start) * q; c.lineTo(edge(-1, q), yy); }
      for (i = n; i >= 0; i--) { q = i / n; yy = start + (end - start) * q; c.lineTo(edge(1, q), yy); }
      c.closePath(); c.fillStyle = '#5bbde4'; c.fill();
      c.beginPath();
      for (i = 0; i <= n; i++) { q = i / n; c.lineTo(edge(-1, q) + half * 0.55, start + (end - start) * q); }
      c.strokeStyle = '#e4f7ff'; c.lineWidth = Math.max(1.5, half * 0.28); c.lineCap = 'round'; c.stroke();
    }

    var g = c.createLinearGradient(0, top, 0, h);
    g.addColorStop(0, '#74cbec'); g.addColorStop(1, '#4fb0d8');
    surface(t, top, 1, 1.1); c.fillStyle = g; c.fill();
    c.save(); c.clip();
    if (reach >= 1 && flow > 0.02) for (var b = 0; b < 16; b++) {
      var z = (t * (0.5 + b % 5 * 0.13) + b * 0.37) % 1, depth = 30 + 120 * flow;
      c.beginPath(); c.arc(spout.x + Math.sin(b * 7.1) * 46 * (0.3 + z), top + depth * (1 - z), 2 + b % 4 * 1.6, 0, 7);
      c.fillStyle = 'rgba(226,247,255,' + 0.75 * z + ')'; c.fill();
    }
    c.restore();
    c.beginPath();
    for (var j = 0; j < y.length; j++) { var x = j * GAP; c.lineTo(x, top + 3 + y[j] + Math.sin(x * 0.011 + t * 1.1) * 5 + Math.sin(x * 0.023 - t * 0.77) * 3); }
    c.strokeStyle = '#e9f9ff'; c.lineWidth = 5; c.stroke();
    c.fillStyle = '#5bbde4';
    drops.forEach(function (p) { c.beginPath(); c.arc(p.x, top + p.y, p.r, 0, 7); c.fill(); });

    wheel.style.transform = 'rotate(' + (flow * 180) + 'deg) scaleX(1)';
    floats.forEach(function (f, n) {
      var s = spots[n], calm = 1 / (1 + s.y / 70);
      var lift = Math.max(-13, Math.min(13, at(s.x) * 0.6 + Math.sin(s.x * 0.011 + t * 1.1) * 5)) * calm + Math.sin(t * 0.9 + n * 1.7) * 3 * (1 - calm);
      var tilt = Math.atan2(at(s.x + s.w * 0.4) - at(s.x - s.w * 0.4), s.w * 0.8) * calm + Math.sin(t * 0.8 + n * 2) * 0.012;
      f.style.transform = 'translateY(' + (lift - level * MAX).toFixed(2) + 'px) rotate(' + Math.max(-0.07, Math.min(0.07, tilt)).toFixed(4) + 'rad)';
    });
  }
  function frame(t, dt) { measure(); physics(t, dt); paint(t); }
  function still() {
    measure(); flow = input.value / 100; level = flow < 0.02 ? 0 : 0.12 + flow * 0.88; reach = flow > 0.02 ? 1 : 0;
    y.fill(0); drops = []; paint(1);
  }
  root.addEventListener('pointermove', function (e) {
    var a = root.getBoundingClientRect(), py = e.clientY - a.top;
    if (Math.abs(py - (line - level * MAX)) < 45) poke(e.clientX - a.left, (e.movementY || 0) * 5, 2);
  });
  var loop = LP.loop('water', root, frame, still);
  input.addEventListener('input', loop.redraw);
})();
