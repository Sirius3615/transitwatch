// The hero: TransitWatch's own 3D model of Split (four pictures) with every bus of the day's timetable driving over it.
// Upgraded with interactive 24-hour time scrubbing, live HUD telemetry, glowing trails, and rich line tooltips.
(() => {
  const root = document.querySelector('[data-city]'), D = window.SPLIT;
  if (!root || !D) return;
  const $ = s => root.querySelector(s), cv = $('canvas'), c = cv.getContext('2d');
  const hr = document.documentElement.lang === 'hr';
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const sm = x => x * x * (3 - 2 * x);

  // The clock in Split, wherever the visitor is
  const getSplitNow = () => {
    const parts = Object.fromEntries(
      new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Europe/Zagreb', weekday: 'short', day: 'numeric', month: 'numeric',
        hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
      }).formatToParts(new Date()).map(p => [p.type, p.value])
    );
    return { parts, mins: +parts.hour * 60 + +parts.minute };
  };

  const initial = getSplitNow();
  const parts = initial.parts;
  const holiday = ['1.1', '6.1', '1.5', '30.5', '22.6', '5.8', '15.8', '1.11', '18.11', '25.12', '26.12']
    .includes(+parts.day + '.' + +parts.month);
  const bit = holiday || parts.weekday === 'Sun' ? 4 : parts.weekday === 'Sat' ? 2 : 1;

  // Sunrise and sunset for Split today, in local minutes
  const now = new Date();
  const doy = Math.floor((now - new Date(now.getFullYear(), 0, 0)) / 864e5);
  const dec = -.4093 * Math.cos(2 * Math.PI * (doy + 10) / 365);
  const lat = 43.51 * Math.PI / 180;
  const half = Math.acos(cl(-Math.tan(lat) * Math.tan(dec), -1, 1)) * 720 / Math.PI;
  const off = Math.round((new Date(now.toLocaleString('en-US', { timeZone: 'Europe/Zagreb' })) - new Date(now.toLocaleString('en-US', { timeZone: 'UTC' }))) / 6e4);
  const B = 2 * Math.PI * (doy - 81) / 364;
  const noon = 720 - 4 * 16.44 + off - (9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B));
  const rise = noon - half, set = noon + half;
  const daylight = t => sm(cl((t - rise + 25) / 60)) * (1 - sm(cl((t - set + 35) / 60)));

  const trips = [];
  D.lines.forEach(l => l.d.forEach(d => {
    d.line = l; d.cum = [0];
    for (let i = 2; i < d.p.length; i += 2) {
      d.cum.push(d.cum[d.cum.length - 1] + Math.hypot(d.p[i] - d.p[i - 2], d.p[i + 1] - d.p[i - 1]));
    }
    d.t.forEach(t => { if (t[1] & bit) trips.push({ d, t: t[0], a: t[2] || 0, b: t[3] ?? d.o[d.o.length - 1] }); });
  }));

  const seek = (a, x) => {
    let lo = 0, hi = a.length - 1;
    while (hi - lo > 1) { const m = lo + hi >> 1; a[m] <= x ? lo = m : hi = m; }
    return lo;
  };
  const at = (d, m) => {
    const i = seek(d.o, m);
    const s = d.s[i] + (d.s[i + 1] - d.s[i]) * cl((m - d.o[i]) / ((d.o[i + 1] - d.o[i]) || 1));
    const j = seek(d.cum, s);
    const u = cl((s - d.cum[j]) / ((d.cum[j + 1] - d.cum[j]) || 1));
    return [d.p[j * 2] + (d.p[j * 2 + 2] - d.p[j * 2]) * u, d.p[j * 2 + 1] + (d.p[j * 2 + 3] - d.p[j * 2 + 1]) * u];
  };
  const out = t => {
    const r = [];
    for (const x of trips) {
      for (const m of [t - x.t, t - x.t + 1440]) {
        if (m >= x.a && m < x.b) r.push([x, m]);
      }
    }
    return r;
  };

  let W, H, M, k, ox, oy, iw, ih, dpr;
  const net = document.createElement('canvas');
  let on = true, hot = null, ptr = null, scrubbing = false, wasPlaying = false;
  let t = initial.mins, play = !calm;
  if (out(t).length < 8) t = 7 * 60 + 10;

  const px = (x, z) => {
    const w = M[3] * x + M[11] * z + M[15];
    if (w < 60) return null;
    return [
      ((M[0] * x + M[8] * z + M[12]) / w * .5 + .5) * iw * k + ox,
      (.5 - (M[1] * x + M[9] * z + M[13]) / w * .5) * ih * k + oy
    ];
  };

  const route = (g, d) => {
    g.beginPath(); let pen = false;
    for (let i = 0; i < d.p.length; i += 2) {
      const q = px(d.p[i], d.p[i + 1]);
      if (!q) { pen = false; continue; }
      pen ? g.lineTo(...q) : g.moveTo(...q);
      pen = true;
    }
  };

  const size = () => {
    const r = cv.getBoundingClientRect(), tall = innerWidth <= 760;
    W = r.width; H = r.height; dpr = Math.min(devicePixelRatio || 1, 2);
    [iw, ih] = tall ? [860, 1529] : [2200, 1238];
    M = D.cams[tall ? 'p' : 'w'];
    k = Math.max(W / iw, H / ih);
    ox = (W - iw * k) / 2;
    oy = (H - ih * k) * .5;
    for (const e of [cv, net]) { e.width = W * dpr; e.height = H * dpr; }
    const g = net.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.lineJoin = 'round'; g.lineWidth = 1.35;
    D.lines.forEach(l => l.d.forEach(d => { g.strokeStyle = l.n; route(g, d); g.stroke(); }));
  };

  const btn = $('[data-toggle]') || $('button');
  const nowBtn = $('[data-now]');
  const scrub = $('[data-scrub]');
  const clockEl = $('[data-clock]');
  const countEl = $('[data-count]');
  const tip = $('.city-tip');
  const tipBadge = tip ? tip.querySelector('.tip-badge') : null;
  const tipDest = tip ? tip.querySelector('.tip-dest') : null;

  const fmtTime = mins => {
    const m = ((Math.floor(mins) % 1440) + 1440) % 1440;
    return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  };

  const label = () => {
    if (!btn) return;
    btn.setAttribute('aria-pressed', String(!play));
    const lbl = btn.querySelector('.btn-label');
    const txt = play ? (hr ? 'Zaustavi' : 'Pause') : (hr ? 'Pokreni' : 'Play');
    if (lbl) lbl.textContent = txt; else btn.textContent = txt;
    btn.classList.toggle('is-paused', !play);
  };

  let lastHudMin = -1, lastCount = -1;
  const updateHud = count => {
    const m = Math.floor(t);
    if (m !== lastHudMin) {
      lastHudMin = m;
      if (clockEl) clockEl.textContent = fmtTime(m);
      if (scrub && !scrubbing) {
        scrub.value = String(((m % 1440) + 1440) % 1440);
        scrub.style.setProperty('--pct', ((m % 1440) / 1439 * 100).toFixed(2) + '%');
      }
    }
    if (count !== lastCount) {
      lastCount = count;
      if (countEl) {
        countEl.textContent = hr ? `${count} u vožnji` : `${count} active`;
      }
    }
  };

  let pulsePhase = 0;
  const draw = () => {
    const day = daylight(t);
    root.style.setProperty('--day', day.toFixed(3));
    document.body.classList.toggle('city-day', day > .5 && scrollY < root.offsetHeight - 80);

    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, W, H);
    c.globalAlpha = .30 + .22 * day;
    c.drawImage(net, 0, 0, W, H);

    const L = out(t);
    updateHud(L.length);
    let near = null, best = 28;
    c.lineCap = 'round';

    if (hot) {
      c.save();
      c.globalAlpha = day > .5 ? .28 : .42;
      c.strokeStyle = hot.d.line.n;
      c.lineWidth = 9;
      route(c, hot.d);
      c.stroke();
      c.globalAlpha = 1;
      c.lineWidth = 3;
      route(c, hot.d);
      c.stroke();
      c.restore();
    }

    for (const [x, m] of L) {
      const q = px(...at(x.d, m));
      if (!q || q[0] < -24 || q[0] > W + 24) continue;
      const isHot = hot === x;
      c.strokeStyle = c.fillStyle = x.d.line.n;
      let p = q;
      for (let i = 1; i <= 8; i++) {
        const b = Math.max(x.a, m - i * .22), n = px(...at(x.d, b));
        if (!n) break;
        c.globalAlpha = (1 - i / 9) * (isHot ? .95 : .78);
        c.lineWidth = (isHot ? 4.4 : 3.4) - i * .28;
        c.beginPath(); c.moveTo(...p); c.lineTo(...n); c.stroke();
        p = n;
      }

      if (isHot) {
        const ringR = 11 + Math.sin(pulsePhase * 4) * 3.5;
        c.globalAlpha = .36;
        c.beginPath(); c.arc(q[0], q[1], ringR, 0, Math.PI * 2); c.fill();
      } else if (day < .5) {
        c.globalAlpha = .2;
        c.beginPath(); c.arc(q[0], q[1], 7.5, 0, Math.PI * 2); c.fill();
      }

      c.globalAlpha = 1;
      c.beginPath(); c.arc(q[0], q[1], isHot ? 6.8 : 4.2, 0, Math.PI * 2); c.fill();
      c.lineWidth = isHot ? 2 : 1.4;
      c.strokeStyle = day > .5 ? '#121212' : '#fff';
      c.stroke();

      if (ptr) {
        const e = Math.hypot(q[0] - ptr[0], q[1] - ptr[1]);
        if (e < best) { best = e; near = x; }
      }
      x.q = q;
    }

    if (ptr) hot = near;
    if (hot && !L.some(e => e[0] === hot)) hot = null;
    if (tip) {
      tip.hidden = !hot;
      if (hot) {
        if (tipBadge && tipDest) {
          tipBadge.textContent = hot.d.line.c;
          tipBadge.style.background = hot.d.line.n;
          tipDest.textContent = `${hr ? '→' : 'to'} ${hot.d.to}`;
        } else {
          tip.textContent = `${hot.d.line.c} ${hr ? '→' : 'to'} ${hot.d.to}`;
        }
        tip.style.transform = `translate(${cl(hot.q[0], 110, W - 110)}px,${Math.max(76, hot.q[1] - 20)}px) translate(-50%,-100%)`;
      }
    }
  };

  let last = 0;
  const tick = n => {
    requestAnimationFrame(tick);
    const dt = Math.min(.05, (n - last) / 1000);
    last = n;
    if (!on || !W) return;
    pulsePhase += dt;
    if (!scrubbing) {
      if (play && !(hot && ptr)) t = (t + dt * 1.15) % 1440;
      else if (play) t = (t + dt * .25) % 1440;
    }
    draw();
  };

  if (btn) btn.addEventListener('click', () => { play = !play; label(); });
  if (nowBtn) nowBtn.addEventListener('click', () => {
    const cur = getSplitNow().mins;
    t = out(cur).length < 4 ? 7 * 60 + 10 : cur;
    lastHudMin = -1;
    draw();
  });
  if (scrub) {
    scrub.addEventListener('pointerdown', () => { scrubbing = true; wasPlaying = play; });
    scrub.addEventListener('input', () => {
      t = +scrub.value;
      scrub.style.setProperty('--pct', (t / 1439 * 100).toFixed(2) + '%');
      lastHudMin = -1;
      draw();
    });
    const endScrub = () => { if (!scrubbing) return; scrubbing = false; play = wasPlaying; };
    scrub.addEventListener('pointerup', endScrub);
    scrub.addEventListener('change', endScrub);
    window.addEventListener('pointerup', endScrub);
  }

  root.addEventListener('pointermove', e => {
    const r = cv.getBoundingClientRect();
    ptr = e.target.closest('.city-bar, .city-hud') ? null : [e.clientX - r.left, e.clientY - r.top];
  });
  root.addEventListener('pointerdown', e => {
    const r = cv.getBoundingClientRect();
    if (!e.target.closest('.city-bar, .city-hud')) ptr = [e.clientX - r.left, e.clientY - r.top];
  });
  root.addEventListener('pointerleave', () => { ptr = null; hot = null; });

  new IntersectionObserver(e => {
    on = e[0].isIntersecting;
    if (!on) document.body.classList.remove('city-day');
  }).observe(root);
  new ResizeObserver(() => { size(); draw(); }).observe(cv);

  size(); label(); root.classList.add('is-on'); requestAnimationFrame(tick);
})();
