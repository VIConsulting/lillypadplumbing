// A house cut open: sludge is flushed from two radiators, one at a time, then the rooms warm up.
// The house is drawn on a 640 x 640 grid and scaled to fit the .flush-house box.
(function () {
  'use strict';
  var root = document.querySelector('.flush'), canvas = root.querySelector('canvas'), c = canvas.getContext('2d');
  var slot = root.querySelector('.flush-house'), input = document.getElementById('flush-run'), out = root.querySelector('output'), button = root.querySelector('.flush-play');
  var GROUND = 520, p = 0, run = 0, playing = false, touched = false, stage = -1, spin = 0;
  var w = 0, h = 0, k = 1, S = 1, ox = 0, oy = 0, i;

  var steps = [
    [0, 'Muck in the radiators', 'Rust and sludge settle at the bottom, so the radiator stays cold down there and the room never quite warms up.'],
    [0.12, 'Flushing upstairs', 'The machine sends water round fast. Every other radiator is shut off, so the full force goes through one and shifts the muck.'],
    [0.42, 'Flushing downstairs', 'Then the next radiator gets its turn, until each one has been done.'],
    [0.7, 'Rinsing through', 'Fresh water follows until what comes out runs clear.'],
    [0.86, 'Clean and protected', 'A treatment goes in, shown in green, to help stop rust coming back. The machine is packed away and heat can reach the whole radiator.']
  ];
  var rads = [{ x: 130, y: 232, w: 230, h: 92, on: 1 }, { x: 110, y: 404, w: 230, h: 92, on: 1 }];
  // Each route: out of the machine, up the left, through a radiator, back down the right.
  var routes = [
    [[440, 508], [80, 508], [80, 314], [130, 314], [175, 268], [245, 256], [315, 268], [360, 314], [390, 314], [390, 430], [440, 430]],
    [[440, 508], [80, 508], [80, 486], [110, 486], [155, 440], [225, 428], [295, 440], [340, 486], [390, 486], [390, 430], [440, 430]]
  ].map(function (pts) {
    var at = [0];
    for (var n = 1; n < pts.length; n++) at.push(at[n - 1] + Math.hypot(pts[n][0] - pts[n - 1][0], pts[n][1] - pts[n - 1][1]));
    return { pts: pts, at: at, len: at[at.length - 1] };
  });
  var bits = [], blobs = [], heat = [];
  for (i = 0; i < 120; i++) bits.push({ r: i % 2, d: Math.random() * routes[i % 2].len, a: Math.random() * 2 - 1, b: Math.random(), kind: Math.random() < 0.5 ? 'muck' : 'water' });
  for (i = 0; i < 54; i++) { var row = i < 22 ? 0 : i < 41 ? 1 : 2, n0 = [22, 19, 13][row], c0 = i - [0, 22, 41][row]; blobs.push({ x: (c0 + 0.5) / n0, y: row, r: 7.5 + Math.random() * 3, gone: (2 - row) * 0.22 + Math.random() * 0.5 }); }
  for (i = 0; i < 46; i++) heat.push({ s: Math.random(), a: Math.random(), b: Math.random(), r: i % 2 });

  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var mix = function (a, b, t) { return 'rgb(' + a.map(function (v, n) { return Math.round(lerp(v, b[n], t)); }).join(',') + ')'; };
  var ramp = function (a, b, v) { var t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  function box(x, y, W, H, r, fill) { c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, W, H, r); c.fill(); }
  function poly(pts, fill) { c.fillStyle = fill; c.beginPath(); pts.forEach(function (q) { c.lineTo(q[0], q[1]); }); c.closePath(); c.fill(); }
  function dot(x, y, r, fill) { c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }

  // Everything on screen follows from how far through the flush we are.
  function state() {
    var s = { sludge: [1 - ramp(0.13, 0.41, p), 1 - ramp(0.43, 0.69, p)] };
    s.murk = lerp(0.5, 0.95, ramp(0.1, 0.2, p)) * (1 - ramp(0.68, 0.84, p));
    s.green = ramp(0.86, 0.95, p);
    s.warm = 0.3 * (1 - ramp(0.06, 0.14, p)) + ramp(0.88, 1, p);
    s.top = Math.max(s.warm, 1 - ramp(0.06, 0.14, p)); // before the flush only the tops get hot
    s.done = ramp(0.93, 0.98, p); // machine away, boiler back
    s.open = [p < 0.42 || p >= 0.7 ? 1 : 0, p < 0.12 || p >= 0.42 ? 1 : 0];
    s.fast = p > 0.12 && p < 0.86;
    return s;
  }
  function words() {
    var v = playing ? run : input.value / 100, n = 0;
    steps.forEach(function (s, m) { if (v >= s[0]) n = m; });
    if (n !== stage) {
      stage = n; out.textContent = '';
      var b = document.createElement('b'); b.textContent = steps[n][1];
      out.append(b, ' ' + steps[n][2]);
      input.setAttribute('aria-valuetext', steps[n][1]);
    }
    var label = playing ? 'Pause' : LP.calm() ? (n === steps.length - 1 ? 'Start again' : 'Next step') : v >= 1 ? 'Flush it again' : v > 0 ? 'Carry on' : 'Flush it';
    if (button.textContent !== label) button.textContent = label;
  }
  function measure() {
    var s = LP.size(canvas, 2), a = canvas.getBoundingClientRect(), b = slot.getBoundingClientRect();
    w = s.w; h = s.h; k = s.k;
    S = Math.min(b.width / 640, b.height / 640);
    ox = b.left - a.left + (b.width - 640 * S) / 2; oy = b.bottom - a.top - 640 * S;
  }
  function place(b) {
    var q = routes[b.r], n = 1;
    while (n < q.at.length - 1 && q.at[n] < b.d) n++;
    var t = (b.d - q.at[n - 1]) / (q.at[n] - q.at[n - 1]), u = q.pts[n - 1], v = q.pts[n];
    var inside = n === 5 || n === 6 ? 1 : n === 4 ? t : n === 7 ? 1 - t : 0, side = b.a * lerp(4, 24, inside);
    var L = Math.hypot(v[0] - u[0], v[1] - u[1]), nx = -(v[1] - u[1]) / L, ny = (v[0] - u[0]) / L;
    return [lerp(u[0], v[0], t) + nx * side * (1 - inside), lerp(u[1], v[1], t) + lerp(ny, 1, inside) * side, n];
  }

  function radiator(r, n, s, water) {
    var lowHeat = p < 0.5 ? 0 : s.warm;
    var skin = c.createLinearGradient(0, r.y, 0, r.y + r.h);
    skin.addColorStop(0, mix([238, 240, 234], [247, 147, 30], s.top)); skin.addColorStop(0.3, mix([238, 240, 234], [247, 147, 30], s.top));
    skin.addColorStop(0.62, mix([196, 216, 228], [247, 147, 30], lowHeat)); skin.addColorStop(1, mix([196, 216, 228], [247, 147, 30], lowHeat));
    box(r.x + 26, r.y + r.h - 4, 12, 15, 3, '#8b9aa0'); box(r.x + r.w - 38, r.y + r.h - 4, 12, 15, 3, '#8b9aa0');
    box(r.x, r.y, r.w, r.h, 15, skin);
    c.save(); c.beginPath(); c.roundRect(r.x + 7, r.y + 7, r.w - 14, r.h - 14, 9); c.clip();
    c.fillStyle = water; c.fillRect(r.x, r.y, r.w, r.h);
    var left = s.sludge[n];
    blobs.forEach(function (b) {
      var size = Math.max(0, Math.min(1, (b.gone + 0.28 - (1 - left)) / 0.28)); if (left < 0.01 || !size) return;
      var x = r.x + 8 + b.x * (r.w - 16), y = r.y + r.h - 13 - b.y * 12;
      dot(x, y, b.r * size + 1.5, '#5b2d0c'); dot(x - 0.8, y - 1.2, b.r * size, '#a8611f');
    });
    c.restore();
  }
  function ribs(r) {
    for (var x = r.x + r.w / 7; x < r.x + r.w - 8; x += r.w / 7) box(x - 2, r.y + 7, 4, r.h - 14, 2, 'rgba(255,255,255,.4)');
  }
  function valve(r, open) {
    [[r.x - 12, 1], [r.x + r.w + 12, -1]].forEach(function (v) {
      c.save(); c.translate(v[0], r.y + r.h - 10); c.rotate(open ? 0 : Math.PI / 2);
      box(-13, -5, 26, 10, 5, open ? '#8cc63f' : '#d8402a'); dot(0, 0, 4, '#fff'); c.restore();
    });
  }

  function paint(t) {
    var s = state(), cosy = Math.min(1, s.warm), water = mix([122, 200, 236], [150, 118, 82], s.murk);
    c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, w, h);
    var gy = oy + GROUND * S;
    c.fillStyle = '#3a271b'; c.fillRect(0, gy, w, h - gy);
    c.fillStyle = '#5c9630'; c.fillRect(0, gy, w, 13 * S);
    c.translate(ox, oy); c.scale(S, S);

    // Roof, loft and brick walls, cut away
    box(452, 48, 44, 90, 4, '#a24d2b'); box(446, 42, 56, 14, 4, '#7d3820');
    poly([[320, 14], [632, 166], [620, 184], [20, 184], [8, 166]], '#8f3f24');
    poly([[320, 46], [572, 168], [68, 168]], '#3b2c2b');
    for (var j = 0; j < 9; j++) { c.beginPath(); c.arc(116 + j * 51, 170, 27, Math.PI, 0); c.fillStyle = j % 2 ? '#e3b3a0' : '#d9a28d'; c.fill(); }
    box(40, 168, 560, GROUND - 168, 0, '#c4673c');
    c.fillStyle = '#e09a72'; for (j = 184; j < GROUND; j += 16) { c.fillRect(40, j, 16, 2); c.fillRect(584, j, 16, 2); }

    // Rooms, chilly to cosy
    var wall = mix([160, 184, 196], [255, 225, 168], cosy), wall2 = mix([146, 174, 184], [252, 212, 146], cosy);
    box(56, 180, 528, 160, 0, wall); box(56, 354, 528, 166, 0, wall2);
    box(40, 168, 560, 12, 0, '#fff6e6'); box(56, 340, 528, 14, 0, '#8a5a34'); box(56, 512, 528, 8, 0, '#8a5a34');
    rads.forEach(function (r) {
      var gx = r.x + r.w / 2, g = c.createRadialGradient(gx, r.y + 20, 10, gx, r.y + 20, 230);
      g.addColorStop(0, 'rgba(255,140,40,' + 0.6 * cosy + ')'); g.addColorStop(1, 'rgba(255,170,70,0)');
      c.save(); c.beginPath(); c.rect(56, r === rads[0] ? 180 : 354, 528, r === rads[0] ? 160 : 158); c.clip(); c.fillStyle = g; c.fillRect(56, 180, 528, 340); c.restore();
    });

    // A bed, and a lily pad in a frame
    box(446, 250, 12, 90, 5, '#6d4426'); box(446, 302, 130, 24, 6, '#6d4426'); box(566, 292, 11, 48, 5, '#6d4426');
    box(460, 284, 106, 24, 9, '#fffaf0'); box(462, 272, 36, 17, 8, '#fff'); box(496, 280, 72, 30, 9, '#4d9cc0');
    box(462, 200, 54, 42, 4, '#fff6e6'); box(467, 205, 44, 32, 2, '#14604b');
    c.fillStyle = '#8cc63f'; c.beginPath(); c.moveTo(489, 221); c.arc(489, 221, 12, -0.4, 5.1); c.fill();

    // Pipes
    c.lineJoin = 'round'; c.lineCap = 'butt';
    var pipes = function () {
      c.beginPath();
      c.moveTo(445, 508); c.lineTo(80, 508); c.lineTo(80, 314); c.lineTo(134, 314);
      c.moveTo(80, 486); c.lineTo(114, 486);
      c.moveTo(356, 314); c.lineTo(390, 314); c.lineTo(390, 430); c.lineTo(445, 430);
      c.moveTo(336, 486); c.lineTo(390, 486); c.lineTo(390, 426);
    };
    var tube = function (fill) {
      c.strokeStyle = '#7a3a12'; c.lineWidth = 19; c.stroke();
      c.strokeStyle = '#d98a4e'; c.lineWidth = 15; c.stroke();
      c.strokeStyle = fill; c.lineWidth = 11; c.stroke();
    };
    pipes(); tube(water);
    c.globalAlpha = 1 - s.done;
    c.beginPath(); c.moveTo(470, 505); c.lineTo(470, 650); tube(water);
    c.beginPath(); c.moveTo(536, 505); c.lineTo(536, 650); tube('#7ac8ec');
    c.globalAlpha = 1;

    rads.forEach(function (r, n) { radiator(r, n, s, water); });
    var paints = { muck: '#5b2d0c', water: '#0f69a8', green: '#2f7d1f' };
    bits.forEach(function (b) { var q = place(b); dot(q[0], q[1], b.kind === 'muck' ? 4.6 : 3.8, paints[b.kind]); });
    for (j = 0; j < 7; j++) {
      var y = (j / 7 * 130 + t * (s.fast ? 150 : 0)) % 130;
      if (s.fast) { dot(470 + Math.sin(j * 9) * 2.5, 520 + y, 4.4, s.murk > (j % 5) / 6 ? paints.muck : paints.water); dot(536 + Math.sin(j * 5) * 2.5, 650 - y, 3.8, paints.water); }
    }
    rads.forEach(function (r, n) { ribs(r); valve(r, s.open[n]); });

    // Heat rising once the radiators are clear
    if (p > 0.86) heat.forEach(function (b) {
      var r = rads[b.r], top = b.r ? 360 : 186;
      c.globalAlpha = Math.max(0, cosy * Math.sin(b.s * Math.PI));
      dot(r.x + b.a * r.w + Math.sin(b.s * 6 + b.b * 9) * 12, lerp(r.y - 2, top, b.s), 2.5 + b.b * 3, b.b > 0.5 ? '#e8590c' : '#fff3cd');
    });
    c.globalAlpha = 1;

    // The boiler stands behind and is revealed when the machine goes
    var f = Math.max(17, 13 / S);
    c.font = '800 ' + f + 'px "M PLUS Rounded 1c", sans-serif'; c.textBaseline = 'middle';
    if (s.done > 0) {
      c.globalAlpha = s.done;
      box(440, 404, 126, 108, 12, '#c9d5d9'); box(440, 404, 121, 103, 12, '#f7fbfc');
      box(474, 424, 54, 40, 10, '#101317'); box(474, 480, 54, 7, 3, '#c2d0d5');
      for (j = 0; j < 4; j++) {
        var fx = 484 + j * 11.3, fh = 19 + Math.sin(t * 9 + j * 2) * 2.5;
        ['#2e74ff', '#a9ddf3'].forEach(function (col, m) {
          var q = m ? 0.5 : 1; c.fillStyle = col; c.beginPath(); c.moveTo(fx, 460 - fh * q);
          c.quadraticCurveTo(fx + 8 * q, 460, fx, 460); c.quadraticCurveTo(fx - 8 * q, 460, fx, 460 - fh * q); c.fill();
        });
      }
      c.fillStyle = '#0f2a20'; c.textAlign = 'center'; c.fillText('Boiler', 500, 390 - f * 0.75);
    }
    if (s.done >= 1) { c.globalAlpha = 1; return; }

    // The machine
    c.globalAlpha = 1 - s.done;
    dot(462, 512, 9, '#0c2119'); dot(546, 512, 9, '#0c2119');
    box(440, 404, 126, 106, 16, '#08291f'); box(440, 404, 126, 99, 16, '#14604b');
    box(482, 392, 42, 14, 6, '#08291f');
    dot(503, 454, 37, '#08291f');
    c.save(); c.translate(503, 454); c.rotate(spin);
    c.fillStyle = '#8cc63f'; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 30, 0.3, 5.9); c.closePath(); c.fill();
    c.strokeStyle = '#5c9630'; c.lineWidth = 3; c.lineCap = 'round';
    for (j = 1; j < 7; j++) { var an = 0.1 + j * 0.86; c.beginPath(); c.moveTo(Math.cos(an) * 5, Math.sin(an) * 5); c.lineTo(Math.cos(an) * 23, Math.sin(an) * 23); c.stroke(); }
    c.restore();

    // Names, never smaller than 13px on screen
    c.fillStyle = '#0f2a20'; c.textAlign = 'center'; c.fillText('Power flusher', 500, 390 - f * 0.75);
    c.fillStyle = '#fff'; c.textAlign = 'right'; c.fillText('Muck out', 452, 590); c.textAlign = 'left'; c.fillText('Fresh in', 554, 590);
    c.globalAlpha = 1;
  }

  function move(dt) {
    var s = state(), speed = s.fast ? 330 : 95;
    spin += dt * (s.fast ? 7 : 0.9);
    bits.forEach(function (b) {
      var q = routes[b.r], was = b.d;
      if (p > 0.84 && b.kind === 'muck' && Math.random() < dt * 4) b.kind = 'water'; // after a jump on the slider
      b.d += dt * speed * (0.85 + b.b * 0.3);
      if (was < q.at[5] && b.d >= q.at[5] && s.fast && s.sludge[b.r] > 0.03 && Math.random() < 0.85) b.kind = 'muck';
      if (b.d >= q.len) {
        b.d %= q.len;
        b.r = s.open[0] && s.open[1] ? (Math.random() < 0.5 ? 0 : 1) : s.open[0] ? 0 : 1;
        b.kind = p < 0.12 ? (Math.random() < 0.5 ? 'muck' : 'water') : Math.random() < s.green * 0.6 ? 'green' : 'water';
      } else if (!s.open[b.r] && b.d < q.at[1]) { // before the pipe splits, take the open way
        b.r = 1 - b.r;
      }
    });
    heat.forEach(function (b) { b.s += dt * (0.22 + b.b * 0.16); if (b.s > 1) { b.s = 0; b.a = Math.random(); } });
  }
  function frame(t, dt) {
    if (playing) {
      run = Math.min(1, run + dt / 22); input.value = Math.round(run * 100);
      if (run >= 1) playing = false;
      words();
    }
    measure(); p += ((playing ? run : input.value / 100) - p) * Math.min(1, dt * 5);
    if (p > 0.995) p = 1;
    move(dt); paint(t);
  }
  function still() {
    playing = false; measure(); p = input.value / 100;
    var s = state();
    bits.forEach(function (b, n) {
      b.r = s.open[0] && s.open[1] ? n % 2 : s.open[0] ? 0 : 1; b.d = (n * 0.618 % 1) * routes[b.r].len;
      b.kind = n % 10 / 10 < s.murk ? 'muck' : n % 5 / 5 < s.green * 0.6 ? 'green' : 'water';
    });
    words(); paint(2);
  }

  var loop = LP.loop('flush', canvas, frame, still);
  input.addEventListener('input', function () { touched = true; playing = false; words(); loop.redraw(); });
  button.addEventListener('click', function () {
    touched = true;
    if (LP.calm()) {
      var next = (stage + 1) % steps.length;
      input.value = next ? Math.round((steps[next][0] + (next === 4 ? 1 : steps[next + 1][0])) * 50 + (next === 4 ? 7 : 0)) : 0;
      loop.redraw(); return;
    }
    playing = !playing;
    if (playing) { run = input.value / 100; if (run >= 1) { run = 0; input.value = 0; } }
    words();
  });
  // Plays through once by itself the first time the house is properly in view.
  var watch = new IntersectionObserver(function (list) {
    if (!list[list.length - 1].isIntersecting) return;
    watch.disconnect();
    if (!touched && !LP.calm()) { playing = true; run = 0; words(); }
  }, { threshold: 0.7 });
  watch.observe(slot);
  document.fonts.ready.then(function () { loop.redraw(); });
  words();
})();
