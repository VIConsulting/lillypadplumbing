// Shared animation loop, business details, pad transitions, contact letter.
(function () {
  'use strict';
  var cfg = window.LILLYPAD || {};
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var calm = matchMedia('(prefers-reduced-motion: reduce)');

  // LP.loop runs frame(time, delta) only while the element is on screen and the
  // tab is visible. With reduced motion it calls still() for a single picture.
  var LP = window.LP = {
    calm: function () { return calm.matches; },
    running: {},
    quality: {},
    size: function (canvas, cap, quality) {
      var k = Math.min(devicePixelRatio || 1, cap || 2) * (quality || 1);
      var w = canvas.clientWidth, h = canvas.clientHeight;
      var W = Math.max(1, Math.round(w * k)), H = Math.max(1, Math.round(h * k));
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      return { w: w, h: h, k: W / Math.max(1, w) };
    },
    loop: function (name, el, frame, still) {
      var seen = false, id = 0, last = 0, slow = 0, count = 0;
      LP.quality[name] = 1;
      function tick(now) {
        id = requestAnimationFrame(tick);
        var dt = Math.min(0.05, (now - last) / 1000 || 0.016);
        last = now;
        // Struggling device: draw fewer pixels, never fewer frames.
        slow += dt; count++;
        if (count === 45) {
          if (slow / count > 0.024 && LP.quality[name] > 0.45) LP.quality[name] *= 0.78;
          slow = count = 0;
        }
        frame(now / 1000, dt);
      }
      function update() {
        var go = seen && !document.hidden && !calm.matches;
        if (go && !id) { last = performance.now(); id = requestAnimationFrame(tick); }
        if (!go && id) { cancelAnimationFrame(id); id = 0; }
        LP.running[name] = go;
        if (seen && calm.matches) still();
      }
      new IntersectionObserver(function (list) {
        seen = list[list.length - 1].isIntersecting; update();
      }).observe(el);
      new ResizeObserver(function () { if (calm.matches && seen) still(); }).observe(el);
      document.addEventListener('visibilitychange', update);
      calm.addEventListener('change', update);
      return { redraw: function () { if (calm.matches) still(); } };
    }
  };

  // Business details
  var labels = {
    phone: 'add phone number', whatsapp: 'add WhatsApp number', email: 'add email address',
    area: 'add area covered', gasSafeNumber: 'add Gas Safe number'
  };
  var digits = function (s) { return String(s || '').replace(/[^\d+]/g, ''); };
  var waNumber = function () { return digits(cfg.whatsapp).replace(/^\+|^00/, '').replace(/\+/g, ''); };
  $$('[data-detail]').forEach(function (el) {
    var key = el.dataset.detail;
    el.textContent = cfg[key] || labels[key];
    el.classList.toggle('missing', !cfg[key]);
  });
  $$('[data-link]').forEach(function (a) {
    var key = a.dataset.link;
    if (!cfg[key]) { a.title = 'Fill this in: js/config.js'; if (a.closest('.dock')) a.href = '#contact'; return; }
    if (key === 'phone') a.href = 'tel:' + digits(cfg.phone).replace(/^0/, '+44');
    if (key === 'whatsapp') a.href = 'https://wa.me/' + waNumber();
    if (key === 'email') a.href = 'mailto:' + cfg.email;
  });
  var missing = Object.keys(labels).filter(function (k) { return !cfg[k]; });
  if (missing.length) console.warn('Lillypad: still to fill in js/config.js: ' + missing.join(', '));

  var badge = $('.badge-slot');
  if (badge && cfg.gasSafeBadge) {
    var img = new Image(); img.src = cfg.gasSafeBadge; img.alt = 'Gas Safe Register'; badge.append(img);
  }
  if ($('.pond') && cfg.phone) {
    var ld = { '@context': 'https://schema.org', '@type': ['Plumber', 'HVACBusiness'], name: 'Lillypad Plumbing and Heating', telephone: cfg.phone };
    if (cfg.email) ld.email = cfg.email;
    if (cfg.area) ld.areaServed = cfg.area;
    if (cfg.website) ld.url = cfg.website;
    var tag = document.createElement('script');
    tag.type = 'application/ld+json'; tag.textContent = JSON.stringify(ld);
    document.head.append(tag);
  }
  if (!$('.pond')) return;

  // Pad names become separate letters hovering over the leaf, each with its own shadow.
  $$('.pad span').forEach(function (label) {
    var name = label.textContent, n = 0;
    label.parentNode.setAttribute('aria-label', name);
    label.setAttribute('aria-hidden', 'true');
    label.textContent = '';
    name.split(' ').forEach(function (word, w) {
      var box = document.createElement('b');
      word.split('').forEach(function (ch) {
        var slot = document.createElement('i'), face = document.createElement('em');
        slot.dataset.c = face.textContent = ch;
        slot.style.setProperty('--d', (-(n * 0.37) % 4.2).toFixed(2) + 's');
        slot.style.setProperty('--tilt', [-5, 4, -3, 6, -4, 3][n % 6] + 'deg');
        slot.append(face); box.append(slot); n++;
      });
      label.append(w ? ' ' : '', box);
    });
  });

  // Pressing a pad: its section's colour opens out from the pad, then fades.
  var wipe = $('.wipe'), busy = false;
  $$('.pad').forEach(function (pad) {
    pad.addEventListener('click', function (e) {
      if (e.ctrlKey || e.metaKey || e.shiftKey || calm.matches || !wipe.animate) return;
      e.preventDefault();
      if (busy) return;
      busy = true;
      var r = pad.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      var far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      var at = 'px at ' + x + 'px ' + y + 'px)';
      var target = $(pad.hash);
      wipe.style.background = pad.dataset.fill;
      wipe.style.visibility = 'visible';
      wipe.animate(
        [{ clipPath: 'circle(' + r.width * 0.2 + at, opacity: 0 }, { clipPath: 'circle(' + r.width * 0.5 + at, opacity: 1, offset: 0.35 }, { clipPath: 'circle(' + far + at, opacity: 1 }],
        { duration: 620, easing: 'cubic-bezier(.6,0,.3,1)', fill: 'forwards' }
      ).finished.then(function () {
        history.pushState(null, '', pad.hash);
        target.scrollIntoView({ behavior: 'instant' });
        target.focus({ preventScroll: true });
        return wipe.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 380, fill: 'forwards' }).finished;
      }).catch(function () {}).then(function () {
        wipe.getAnimations().forEach(function (a) { a.cancel(); });
        wipe.style.visibility = ''; busy = false;
      });
    });
  });

  // Quick links appear once the opening screen has gone, and step aside for the letter.
  var dock = $('.dock'), over = { top: true, contact: false };
  dock.classList.add('away');
  var dockWatch = new IntersectionObserver(function (list) {
    list.forEach(function (i) { over[i.target.id] = i.isIntersecting; });
    dock.classList.toggle('away', over.top || over.contact);
  }, { rootMargin: '-25% 0px' });
  dockWatch.observe($('#top')); dockWatch.observe($('#contact'));

  // Contact letter
  var form = $('.letter'), error = $('.form-error'), now = $('[data-send=now]');
  var opened = performance.now(), sending = false;
  if (cfg.formEndpoint) {
    now.hidden = false;
    $('.send-note').textContent = '"Send it now" emails us straight from here. The other two open your own app with the letter written out.';
  }
  function say(text, good) { error.textContent = text; error.classList.toggle('good', !!good); }
  $$('[data-send=whatsapp],[data-send=email]').forEach(function (b) {
    if (!cfg[b.dataset.send]) { b.disabled = true; b.innerHTML += ' <span class="missing">' + labels[b.dataset.send] + '</span>'; }
  });
  function letter() {
    var f = form.elements, more = f.more.value.trim();
    return 'Hello Lillypad, I am ' + f.name.value.trim() + ' and I live in ' + f.place.value.trim() +
      '. I need help with ' + f.topic.value + '. You can reach me on ' + f.reach.value.trim() + '.' + (more ? '\n\n' + more : '');
  }
  LP.links = function () {
    var text = encodeURIComponent(letter());
    return {
      whatsapp: 'https://wa.me/' + waNumber() + '?text=' + text,
      email: 'mailto:' + cfg.email + '?subject=' + encodeURIComponent('Help with ' + form.elements.topic.value) + '&body=' + text.replace(/%0A/g, '%0D%0A')
    };
  };
  form.addEventListener('input', function (e) { e.target.removeAttribute('aria-invalid'); say(''); });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (sending) return;
    var how = (e.submitter || now).dataset.send, bad = null;
    $$('[required]', form).forEach(function (i) {
      var empty = !i.value.trim();
      i.toggleAttribute('aria-invalid', false);
      if (empty) { i.setAttribute('aria-invalid', 'true'); bad = bad || i; }
    });
    say(bad ? 'Fill in the gaps so we know who to ring back.' : '');
    var reach = form.elements.reach;
    if (!bad && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(reach.value.trim()) && reach.value.replace(/\D/g, '').length < 10) {
      bad = reach; reach.setAttribute('aria-invalid', 'true'); say('Please check your phone number or email.');
    }
    if (bad) { bad.focus(); return; }
    if (how === 'email') { location.href = LP.links().email; return; }
    if (how === 'whatsapp') { window.open(LP.links().whatsapp, '_blank', 'noopener'); return; }
    if (!cfg.formEndpoint) return;
    var f = form.elements, failed = 'That did not send. Please ring instead, or try again in a minute.';
    sending = true; now.setAttribute('aria-disabled', 'true'); now.textContent = 'Sending';
    fetch(cfg.formEndpoint, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        name: f.name.value, place: f.place.value, topic: f.topic.value, reach: f.reach.value, more: f.more.value,
        leave_blank: f.leave_blank.value, seconds: Math.round((performance.now() - opened) / 1000)
      })
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        // Only an explicit yes counts as sent, so a server fault never looks like success.
        if (r.ok && d.ok === true) { form.reset(); say('Sent, thank you. We will be in touch.', true); }
        else say(typeof d.error === 'string' ? d.error : failed);
      });
    }).catch(function () { say(failed); }).then(function () {
      sending = false; now.removeAttribute('aria-disabled'); now.textContent = 'Send it now';
    });
  });
})();
