// Scroll-reactive choreography, sticky phone showcase, Live Activity simulator, interactive bento demos, and Croatia map.
(() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  const root = document.documentElement;
  const header = document.querySelector('.site-header');
  const hero = document.querySelector('[data-city]');
  const lightSections = Array.from(document.querySelectorAll('.surface-light'));
  const navLinks = Array.from(document.querySelectorAll('.site-header a[href^="#"]'));
  const navTargets = navLinks.map(a => ({ a, el: document.querySelector(a.getAttribute('href')) })).filter(x => x.el);

  // --- 1. Scroll-driven sticky iPhone stage ---
  const stage = document.querySelector('[data-stage]');
  const stageSteps = stage ? Array.from(stage.querySelectorAll('[data-stage-step]')) : [];
  const stageScreens = stage ? Array.from(stage.querySelectorAll('[data-stage-screen]')) : [];
  const stageTabs = stage ? Array.from(stage.querySelectorAll('[data-stage-tab]')) : [];
  const stageDevice = stage ? stage.querySelector('.device-tilt') : null;
  const stageFloats = stage ? Array.from(stage.querySelectorAll('[data-stage-float]')) : [];
  const stageAccents = ['#5CB8FF', '#FFB347', '#5BD89E', '#FF72B6'];
  let activeStage = 0;

  const setStage = idx => {
    idx = cl(idx, 0, Math.max(0, stageScreens.length - 1));
    if (idx === activeStage && stage && stage.dataset.active === String(idx)) return;
    activeStage = idx;
    if (!stage) return;
    stage.dataset.active = String(idx);
    stage.style.setProperty('--stage-accent', stageAccents[idx] || stageAccents[0]);
    stageSteps.forEach((el, i) => {
      el.classList.toggle('is-active', i === idx);
      el.setAttribute('aria-current', i === idx ? 'step' : 'false');
    });
    stageScreens.forEach((el, i) => {
      el.classList.toggle('is-active', i === idx);
      el.classList.toggle('is-prev', i < idx);
      el.classList.toggle('is-next', i > idx);
    });
    stageTabs.forEach((el, i) => {
      el.classList.toggle('is-active', i === idx);
      el.setAttribute('aria-selected', String(i === idx));
    });
    stageFloats.forEach((el, i) => {
      el.classList.toggle('is-active', i === idx);
    });
  };

  if (stage) {
    setStage(0);
    stageSteps.forEach((el, i) => {
      el.addEventListener('click', () => {
        setStage(i);
        if (innerWidth > 900) {
          el.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'center' });
        }
      });
    });
    stageTabs.forEach((el, i) => {
      el.addEventListener('click', () => setStage(i));
    });
  }

  // --- 2. Scroll-reactive + interactive Live Activity & Dynamic Island ---
  const la = document.querySelector('[data-la]');
  const laBtns = la ? Array.from(la.querySelectorAll('[data-la-phase]')) : [];
  const laPanels = la ? Array.from(la.querySelectorAll('[data-la-panel]')) : [];
  const laIslands = la ? Array.from(la.querySelectorAll('[data-la-island]')) : [];
  const islandShell = la ? la.querySelector('[data-island-shell]') : null;
  let laManualUntil = 0;
  let activeLa = 0;

  const setLaPhase = (idx, manual = false) => {
    idx = cl(idx, 0, Math.max(0, laBtns.length - 1));
    if (manual) laManualUntil = performance.now() + 9000;
    if (idx === activeLa && la && la.dataset.phase === String(idx)) return;
    activeLa = idx;
    if (!la) return;
    la.dataset.phase = String(idx);
    laBtns.forEach((b, i) => {
      b.classList.toggle('is-active', i === idx);
      b.setAttribute('aria-pressed', String(i === idx));
    });
    laPanels.forEach((p, i) => p.classList.toggle('is-active', i === idx));
    laIslands.forEach((p, i) => p.classList.toggle('is-active', i === idx));
  };

  if (la) {
    setLaPhase(0);
    laBtns.forEach((b, i) => b.addEventListener('click', () => setLaPhase(i, true)));
    if (islandShell) {
      islandShell.addEventListener('click', () => {
        islandShell.classList.toggle('is-expanded');
        laManualUntil = performance.now() + 9000;
      });
    }
  }

  // --- 3. Unified rAF scroll choreography ---
  let ticking = false;
  const onScroll = () => {
    ticking = false;
    const y = scrollY;
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    root.style.setProperty('--scroll-p', cl(y / maxScroll).toFixed(4));

    // Hero scroll parallax & fade
    if (hero) {
      const h = hero.offsetHeight || innerHeight;
      const hp = cl(y / h);
      hero.style.setProperty('--hero-p', hp.toFixed(4));
      if (header) {
        header.classList.toggle('is-scrolled', y > 48);
        let overLight = false;
        const headerY = 36;
        for (const sec of lightSections) {
          const r = sec.getBoundingClientRect();
          if (r.top <= headerY && r.bottom >= headerY) { overLight = true; break; }
        }
        header.classList.toggle('is-light', overLight);
      }
    }

    // Active section highlight in nav
    const mid = innerHeight * 0.38;
    let currentHref = null;
    for (const item of navTargets) {
      const r = item.el.getBoundingClientRect();
      if (r.top <= mid && r.bottom >= mid) { currentHref = item.a; break; }
    }
    navLinks.forEach(a => a.classList.toggle('is-current', a === currentHref));

    // Sticky phone stage scroll tracking (desktop)
    if (stage && innerWidth > 900) {
      const r = stage.getBoundingClientRect();
      const span = Math.max(1, r.height - innerHeight);
      const p = cl(-r.top / span);
      stage.style.setProperty('--stage-p', p.toFixed(4));
      const idx = Math.min(stageSteps.length - 1, Math.floor(p * stageSteps.length * 0.999));
      setStage(idx);

      if (stageDevice && !calm) {
        // Gentle 3D breathing tilt keyed to intra-step scroll progress
        const stepFloat = p * (stageSteps.length - 1);
        const local = stepFloat - Math.round(stepFloat);
        const rotY = lerp(-7, 7, p) + local * 8;
        const rotX = 4 - Math.abs(local) * 6;
        const lift = Math.sin(p * Math.PI * 2) * 6;
        stageDevice.style.transform = `perspective(1200px) rotateY(${rotY.toFixed(2)}deg) rotateX(${rotX.toFixed(2)}deg) translateY(${lift.toFixed(1)}px)`;
      }
    } else if (stageDevice) {
      stageDevice.style.transform = '';
    }

    // Live Activity scroll-driven phase progression
    if (la && performance.now() > laManualUntil) {
      const r = la.getBoundingClientRect();
      if (r.top < innerHeight * 0.85 && r.bottom > innerHeight * 0.15) {
        const span = Math.max(1, r.height + innerHeight * 0.3);
        const p = cl((innerHeight * 0.72 - r.top) / span);
        la.style.setProperty('--la-p', p.toFixed(4));
        const phase = p < 0.36 ? 0 : p < 0.68 ? 1 : 2;
        setLaPhase(phase, false);
      }
    }
  };

  const requestTick = () => {
    if (!ticking) { ticking = true; requestAnimationFrame(onScroll); }
  };
  window.addEventListener('scroll', requestTick, { passive: true });
  window.addEventListener('resize', requestTick, { passive: true });
  onScroll();

  // --- 4. Scroll-reveal observer + animated stat counters ---
  const reveals = Array.from(document.querySelectorAll('[data-reveal]'));
  const checkReveals = () => {
    const cutoff = innerHeight * 0.98;
    for (const el of reveals) {
      if (el.classList.contains('is-in')) continue;
      if (el.getBoundingClientRect().top <= cutoff) el.classList.add('is-in');
    }
  };
  if ('IntersectionObserver' in window && !calm) {
    const revIO = new IntersectionObserver(entries => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        e.target.classList.add('is-in');
        revIO.unobserve(e.target);
      }
    }, { threshold: 0.01, rootMargin: '0px 0px 40px 0px' });
    reveals.forEach(el => revIO.observe(el));
    window.addEventListener('scroll', checkReveals, { passive: true });
    checkReveals();
  } else {
    reveals.forEach(el => el.classList.add('is-in'));
  }

  // Animated count-ups for big numbers
  const counters = Array.from(document.querySelectorAll('[data-countup]'));
  const formatNum = n => n.toLocaleString(document.documentElement.lang === 'hr' ? 'hr-HR' : 'en-US');
  const animateCount = el => {
    const target = Number(el.dataset.countup || 0);
    if (calm || !target) { el.textContent = formatNum(target); return; }
    const dur = 1100;
    const t0 = performance.now();
    const step = now => {
      const u = cl((now - t0) / dur);
      const eased = 1 - Math.pow(1 - u, 3);
      el.textContent = formatNum(Math.round(target * eased));
      if (u < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  if (counters.length) {
    if ('IntersectionObserver' in window && !calm) {
      const cntIO = new IntersectionObserver(entries => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          animateCount(e.target);
          cntIO.unobserve(e.target);
        }
      }, { threshold: 0.35 });
      counters.forEach(el => cntIO.observe(el));
    } else {
      counters.forEach(el => { el.textContent = formatNum(Number(el.dataset.countup || 0)); });
    }
  }

  // --- 5. Pointer-reactive spotlight on bento cards ---
  if (!calm && matchMedia('(pointer: fine)').matches) {
    document.querySelectorAll('.bento-card').forEach(card => {
      card.addEventListener('pointermove', e => {
        const r = card.getBoundingClientRect();
        card.style.setProperty('--mx', (e.clientX - r.left).toFixed(1) + 'px');
        card.style.setProperty('--my', (e.clientY - r.top).toFixed(1) + 'px');
      });
    });
  }

  // --- 6. Interactive Share Arrival preview ---
  const shareBox = document.querySelector('[data-share]');
  if (shareBox) {
    const btns = Array.from(shareBox.querySelectorAll('[data-share-msg]'));
    const bubble = shareBox.querySelector('[data-share-out]');
    const timeEl = shareBox.querySelector('[data-share-time-out]');
    btns.forEach(btn => {
      btn.addEventListener('click', () => {
        btns.forEach(b => {
          b.classList.toggle('is-active', b === btn);
          b.setAttribute('aria-pressed', String(b === btn));
        });
        if (bubble) {
          bubble.classList.remove('is-pop');
          void bubble.offsetWidth;
          bubble.textContent = btn.dataset.shareMsg;
          bubble.classList.add('is-pop');
        }
        if (timeEl && btn.dataset.shareTime) timeEl.textContent = btn.dataset.shareTime;
      });
    });
  }

  // --- 7. Interactive 8-city Croatia network map & cards ---
  const citiesRoot = document.querySelector('[data-cities]');
  if (citiesRoot) {
    const cards = Array.from(citiesRoot.querySelectorAll('[data-city-id]'));
    const pins = Array.from(citiesRoot.querySelectorAll('[data-pin-id]'));
    const detailName = citiesRoot.querySelector('[data-detail-name]');
    const detailOp = citiesRoot.querySelector('[data-detail-op]');
    const detailLines = citiesRoot.querySelector('[data-detail-lines]');
    const detailStops = citiesRoot.querySelector('[data-detail-stops]');
    const detailMode = citiesRoot.querySelector('[data-detail-mode]');
    const detailFeed = citiesRoot.querySelector('[data-detail-feed]');
    const detailDot = citiesRoot.querySelector('[data-detail-dot]');

    const selectCity = id => {
      let chosen = null;
      cards.forEach(c => {
        const match = c.dataset.cityId === id;
        c.classList.toggle('is-active', match);
        c.setAttribute('aria-pressed', String(match));
        if (match) chosen = c;
      });
      pins.forEach(p => {
        const match = p.dataset.pinId === id;
        p.classList.toggle('is-active', match);
      });
      if (chosen) {
        if (detailName) detailName.textContent = chosen.dataset.name || '';
        if (detailOp) detailOp.textContent = chosen.dataset.operator || '';
        if (detailLines) detailLines.textContent = chosen.dataset.lines || '';
        if (detailStops) detailStops.textContent = chosen.dataset.stops || '';
        if (detailMode) detailMode.textContent = chosen.dataset.mode || '';
        if (detailFeed) detailFeed.textContent = chosen.dataset.feed || '';
        if (detailDot) detailDot.classList.toggle('is-plan', chosen.dataset.live === '0');
      }
    };

    cards.forEach(c => {
      c.addEventListener('mouseenter', () => selectCity(c.dataset.cityId));
      c.addEventListener('focus', () => selectCity(c.dataset.cityId));
      c.addEventListener('click', () => selectCity(c.dataset.cityId));
    });
    pins.forEach(p => {
      p.addEventListener('mouseenter', () => selectCity(p.dataset.pinId));
      p.addEventListener('click', () => selectCity(p.dataset.pinId));
      p.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectCity(p.dataset.pinId); }
      });
    });
    selectCity('split');
  }
})();
