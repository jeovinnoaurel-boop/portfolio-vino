(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const root = document.documentElement;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* ---------------- theme ---------------- */
  const themeBtn = $('#theme-toggle');
  themeBtn.addEventListener('click', () => {
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch (e) { /* storage blocked */ }
  });

  /* ---------------- smooth scroll ---------------- */
  let lenis = null;
  if (!reduceMotion && window.Lenis) {
    lenis = new window.Lenis({ lerp: 0.09, smoothWheel: true, wheelMultiplier: 1 });
  }
  const scrollToTarget = (hash) => {
    const el = hash === '#top' ? 0 : $(hash);
    if (el === null) return;
    const behavior = reduceMotion ? 'auto' : 'smooth';
    if (lenis) lenis.scrollTo(el, { offset: 0, duration: 1.4 });
    else if (el === 0) window.scrollTo({ top: 0, behavior });
    else el.scrollIntoView({ behavior });
  };
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const hash = a.getAttribute('href');
    if (hash.length < 2) return;
    e.preventDefault();
    closeMenu();
    scrollToTarget(hash);
    history.replaceState(null, '', hash === '#top' ? location.pathname : hash);
  });

  /* ---------------- frame loop ---------------- */
  const tickers = new Set();
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (lenis) lenis.raf(now);
    tickers.forEach((fn) => fn(dt, now));
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  /* ---------------- scroll-driven UI ---------------- */
  const nav = $('#nav');
  const bar = $('.progress span');
  let lastY = window.scrollY;
  let velocity = 0;
  function onScroll() {
    const y = window.scrollY;
    const max = document.documentElement.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
    nav.classList.toggle('is-scrolled', y > 20);
    const menuOpen = $('#mobile-menu').classList.contains('is-open');
    if (!menuOpen) nav.classList.toggle('is-hidden', y > lastY && y > 400);
    velocity = y - lastY;
    lastY = y;
    scrub();
  }
  if (lenis) lenis.on('scroll', onScroll); else addEventListener('scroll', onScroll, { passive: true });

  // active nav link
  const links = $$('.nav__links a');
  const spy = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      links.forEach((l) => l.classList.toggle('is-active', l.getAttribute('href') === '#' + en.target.id));
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  ['work', 'about', 'skills', 'journey', 'contact', 'top'].forEach((id) => { const s = document.getElementById(id); if (s) spy.observe(s); });

  // reveal on scroll
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });
  $$('[data-reveal]').forEach((el) => {
    const sibs = $$(':scope > [data-reveal]', el.parentElement);
    const i = sibs.indexOf(el);
    if (i > 0) el.style.setProperty('--d', `${Math.min(i, 5) * 0.07}s`);
    io.observe(el);
  });

  // about paragraph: words light up as you read
  const scrubEl = $('[data-scrub]');
  let words = [];
  if (scrubEl) {
    const text = scrubEl.textContent.trim().replace(/\s+/g, ' ');
    scrubEl.setAttribute('aria-label', text);
    scrubEl.innerHTML = text.split(' ').map((w) => `<span class="w" aria-hidden="true">${w}</span>`).join(' ');
    words = $$('.w', scrubEl);
  }
  function scrub() {
    if (!words.length || reduceMotion) return;
    const r = scrubEl.getBoundingClientRect();
    const p = clamp((innerHeight * 0.85 - r.top) / (r.height + innerHeight * 0.25), 0, 1);
    const lit = p * words.length * 1.15;
    words.forEach((w, i) => { w.style.opacity = (0.16 + clamp(lit - i, 0, 1) * 0.84).toFixed(3); });
  }
  scrub();

  /* ---------------- hero ---------------- */
  requestAnimationFrame(() => setTimeout(() => document.body.classList.add('is-loaded'), 60));

  const swapWords = $$('.swap__word');
  const swapHost = $('.swap');
  if (swapWords.length > 1 && !reduceMotion) {
    let i = 0;
    setInterval(() => {
      const cur = swapWords[i];
      i = (i + 1) % swapWords.length;
      const nxt = swapWords[i];
      cur.classList.remove('is-active'); cur.classList.add('is-leaving');
      setTimeout(() => cur.classList.remove('is-leaving'), 900);
      nxt.classList.add('is-active');
      swapHost.setAttribute('aria-label', nxt.textContent);
    }, 2800);
  }

  // clocks
  const fmt = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' });
  const tickClock = () => $$('[data-clock]').forEach((el) => { el.textContent = fmt.format(new Date()); });
  tickClock(); setInterval(tickClock, 15000);

  /* ---------------- mobile menu ---------------- */
  const menuBtn = $('#menu-toggle');
  const menu = $('#mobile-menu');
  function closeMenu() {
    if (!menu.classList.contains('is-open')) return;
    menu.classList.remove('is-open'); menu.setAttribute('aria-hidden', 'true');
    menuBtn.setAttribute('aria-expanded', 'false'); menuBtn.setAttribute('aria-label', 'Open menu');
    if (lenis) lenis.start();
  }
  menuBtn.addEventListener('click', () => {
    if (menu.classList.contains('is-open')) return closeMenu();
    menu.classList.add('is-open'); menu.setAttribute('aria-hidden', 'false');
    menuBtn.setAttribute('aria-expanded', 'true'); menuBtn.setAttribute('aria-label', 'Close menu');
    nav.classList.remove('is-hidden');
    if (lenis) lenis.stop();
  });

  /* ---------------- marquee ---------------- */
  const track = $('#marquee');
  if (track) {
    track.innerHTML += track.innerHTML;
    let x = 0, dir = 1, visible = true, half = 0;
    const measure = () => { half = track.scrollWidth / 2; };
    measure(); addEventListener('resize', measure);
    new IntersectionObserver(([en]) => { visible = en.isIntersecting; }).observe(track);
    if (!reduceMotion) tickers.add((dt) => {
      if (!visible || !half) return;
      if (velocity > 0.5) dir = 1; else if (velocity < -0.5) dir = -1;
      const boost = Math.min(Math.abs(velocity) * 6, 400);
      velocity *= 0.9;
      x -= (60 + boost) * dt * dir;
      if (x <= -half) x += half;
      if (x > 0) x -= half;
      track.style.transform = `translate3d(${x}px,0,0)`;
    });
  }

  /* ---------------- magnetic buttons ---------------- */
  if (finePointer && !reduceMotion) {
    $$('.magnetic').forEach((el) => {
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2);
        const dy = e.clientY - (r.top + r.height / 2);
        el.style.transform = `translate(${dx * 0.18}px, ${dy * 0.3}px)`;
      });
      el.addEventListener('pointerleave', () => { el.style.transform = ''; });
    });
  }

  /* ---------------- projects ---------------- */
  const ORACLE_CODE = `<div class="code-thumb"><i>-- Oracle 19c · multitenant setup</i><br><b>CREATE PLUGGABLE DATABASE</b> pdb_sales<br>&nbsp;&nbsp;ADMIN USER pdb_admin IDENTIFIED BY ****;<br><b>ALTER PLUGGABLE DATABASE</b> pdb_sales OPEN;<br><br><b>CREATE TABLESPACE</b> ts_app<br>&nbsp;&nbsp;DATAFILE 'ts_app01.dbf' SIZE 200M<br>&nbsp;&nbsp;AUTOEXTEND ON;<br><br><b>GRANT</b> CREATE SESSION, CREATE TABLE <b>TO</b> app_user;<br><i>-- expdp app_user DIRECTORY=bkp DUMPFILE=app.dmp</i></div>`;
  const projects = [
    {
      id: 'coffee', title: 'Coffee Origin AI — Arabica Bean Classifier',
      tech: ['Python', 'TensorFlow / Keras', 'ResNet-50', 'DenseNet-121', 'Grad-CAM', 'Gradio', 'Hugging Face'],
      desc: 'A deep learning model that guesses where a roasted Arabica bean comes from (Aceh, Sidikalang or Toraja) from a single photo. We compared fine-tuned ResNet-50 and DenseNet-121 with transfer learning, validated with 5-fold cross-validation, and deployed the best model as a web app that also shows a Grad-CAM heatmap of what the model looked at. Built for IS794 Deep Learning at UMN with my team (Group 2).',
      stats: [['95.74%', 'hold-out test accuracy'], ['95.45%', '5-fold CV accuracy (330 images)'], ['0.99', 'macro ROC-AUC']],
      features: ['Self-collected dataset of three single-origin coffees', 'Transfer learning + fine-tuning of the conv5 block', 'Model comparison: ResNet-50 vs DenseNet-121', 'Grad-CAM explanations for every prediction', 'Deployed web app for live predictions'],
      links: [['Try the live demo', 'https://huggingface.co/spaces/vinos-pro/klasifikasi-kopi'], ['View code on GitHub', 'https://github.com/jeovinnoaurel-boop/klasifikasi-kopi']],
      images: ['DL1', 'DL2', 'DL3', 'DL4', 'DL5'], fit: 'contain',
    },
    {
      id: 'energy', title: 'Global Energy Consumption & Sustainability Analysis',
      tech: ['Tableau', 'Tableau Public', 'Forecasting', 'Time series', 'Geo mapping', 'Calculated fields'],
      desc: 'A group project for IS402 Data Visualization: four interactive Tableau dashboards that explore global energy use from 2000 to 2024. The story moves from a regional overview to country-level detail, then to trends, a five-year forecast, and the link between carbon emissions and renewable energy share.',
      stats: [['4', 'interactive dashboards'], ['2000–2024', 'historical data, 5-year forecast'], ['10', 'countries across 5 regions']],
      features: ['Regional overview with a year-range filter', 'Country-level comparison with region and country filters', 'Energy consumption forecast with uncertainty bands', 'Sustainability heatmap of renewable energy share', 'Global map sized by energy use, colored by emissions'],
      links: [['Open on Tableau Public', 'https://public.tableau.com/app/profile/muhammad.irfan.prasetyo.ardana/viz/GlobalEnergyConsumptionandSustainabilityAnalysis/GlobalEnergyConsumptionandSustainabilityAnalysis']],
      images: ['TB1', 'TB2', 'TB3', 'TB4', 'TB5'], fit: 'contain',
    },
    {
      id: 'foodonate', title: 'FooDonate — Food Donation Platform',
      tech: ['HTML', 'CSS', 'JavaScript', 'PHP', 'MySQL', 'Laravel', 'Bootstrap'],
      desc: 'A food donation platform that connects donors, couriers and recipients. Users can list available food, track donation status, manage pickups, and build trust through ratings and verification.',
      features: ['Donor, courier and admin roles', 'Donation listing and availability management', 'Pickup confirmation and status tracking', 'Rating system and verification'],
      images: ['fd1', 'fd3', 'fd5', 'fd6', 'fd7', 'fd8'],
    },
    {
      id: 'retail', title: 'Retail Management System — C# WinForms',
      tech: ['C#', 'Visual Studio', 'WinForms', 'SQL Database', 'ADO.NET', 'LINQ to SQL', 'Crystal Report'],
      desc: 'A desktop retail management system built in C# with Windows Forms. It covers products, transactions, stock reports, sales history, user roles and data management.',
      features: ['Cashier and owner roles', 'Product CRUD and category management', 'Transaction recording and stock management', 'Sales history, stock report and export to Excel'],
      images: ['vsp', 'vsp2', 'vsp3'],
    },
    {
      id: 'ml', title: 'Data Analysis & Machine Learning',
      tech: ['Python', 'Pandas', 'NumPy', 'Scikit-learn', 'Jupyter', 'Tableau', 'Excel'],
      desc: 'A data analysis project covering preprocessing, exploratory analysis, model training, evaluation and visualization, focused on understanding dataset patterns and comparing model performance.',
      features: ['Data cleaning and exploratory data analysis', 'Regression, classification, clustering and forecasting', 'Model comparison with evaluation metrics', 'Data visualization and analytical report'],
      images: ['ML1', 'ML2'],
    },
    {
      id: 'oracle', title: 'Oracle Database Administration',
      tech: ['Oracle SQL', 'PL/SQL', 'Oracle Database 19c', 'Oracle APEX', 'SQL*Plus', 'Toad for Oracle'],
      desc: 'Configuring, managing and securing an Oracle Database: user and privilege management, tablespace allocation, backup and recovery, and performance tuning with Oracle tooling.',
      features: ['CDB and PDB configuration', 'Oracle listener setup and user management', 'Tablespace monitoring, backup and export', 'Oracle APEX application setup'],
      images: [], code: ORACLE_CODE,
    },
    {
      id: 'vape', title: 'Vape & Coffee E-Commerce + POS',
      tech: ['PHP', 'MySQL', 'HTML', 'CSS', 'JavaScript'],
      desc: 'A college project combining an e-commerce website and a point-of-sale system for a hybrid vape store and coffee shop, handling online orders and in-store transactions in one place.',
      features: ['E-commerce storefront', 'POS transaction system', 'Product and inventory management', 'Sales reporting'],
      images: ['RC1', 'RC2', 'RC3'],
    },
  ];
  const img = (n) => `images/${n}.webp`;

  // cursor-follow preview
  const preview = $('#cursor-preview');
  const list = $('#work-list');
  if (preview && finePointer) {
    const inner = $('.cursor-preview__inner', preview);
    inner.innerHTML = projects.map((p) => p.images.length ? `<img src="${img(p.images[0])}" alt="">` : p.code).join('');
    const pos = { x: innerWidth / 2, y: innerHeight / 2 }, tgt = { ...pos };
    let on = false;
    list.addEventListener('pointermove', (e) => { tgt.x = e.clientX; tgt.y = e.clientY; });
    $$('.work-row', list).forEach((row, i) => {
      row.addEventListener('pointerenter', (e) => {
        if (!on) { pos.x = tgt.x = e.clientX; pos.y = tgt.y = e.clientY; }
        on = true; preview.classList.add('is-on');
        inner.style.transform = `translateY(${-i * 100}%)`;
      });
    });
    list.addEventListener('pointerleave', () => { on = false; preview.classList.remove('is-on'); });
    tickers.add(() => {
      if (!on && !preview.classList.contains('is-on')) return;
      const k = reduceMotion ? 1 : 0.16;
      const vx = tgt.x - pos.x;
      pos.x = lerp(pos.x, tgt.x, k); pos.y = lerp(pos.y, tgt.y, k);
      preview.style.transform = `translate3d(${pos.x - 170}px, ${pos.y - 106}px, 0) rotate(${clamp(vx * 0.05, -8, 8)}deg) scale(${on ? 1 : 0.6})`;
    });
  }

  /* ---------------- dialogs (drawer + lightbox) ---------------- */
  function trapFocus(container, e) {
    if (e.key !== 'Tab') return;
    const f = $$('button, a[href], [tabindex]:not([tabindex="-1"])', container).filter((el) => el.offsetParent !== null);
    if (!f.length) return;
    const first = f[0], lastEl = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); lastEl.focus(); }
    else if (!e.shiftKey && document.activeElement === lastEl) { e.preventDefault(); first.focus(); }
  }

  const drawer = $('#drawer');
  const panel = $('.drawer__panel', drawer);
  let current = 0, opener = null;

  function renderProject(i) {
    current = (i + projects.length) % projects.length;
    const p = projects[current];
    $('#drawer-num').textContent = `${String(current + 1).padStart(2, '0')} / ${String(projects.length).padStart(2, '0')}`;
    $('#drawer-title').textContent = p.title;
    $('#drawer-desc').textContent = p.desc;
    $('#drawer-tech').innerHTML = p.tech.map((t) => `<li>${t}</li>`).join('');
    $('#drawer-features').innerHTML = p.features.map((t) => `<li>${t}</li>`).join('');
    $('#drawer-stats').innerHTML = (p.stats || []).map(([v, l]) => `<div><dt>${v}</dt><dd>${l}</dd></div>`).join('');
    $('#drawer-links').innerHTML = (p.links || []).map(([l, u], k) => `<a class="btn ${k ? 'btn--ghost' : 'btn--accent'}" href="${u}" target="_blank" rel="noopener">${l} <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg></a>`).join('');
    $('#drawer-gallery').classList.toggle('gallery--contain', p.fit === 'contain');
    const slides = p.images.length
      ? p.images.map((n, k) => `<button type="button" data-lb="${k}" aria-label="View screenshot ${k + 1} full size"><img src="${img(n)}" alt="${p.title} screenshot ${k + 1}"></button>`).join('')
      : p.code;
    const many = p.images.length > 1;
    $('#drawer-gallery').innerHTML = `<div class="gallery__track">${slides}</div>` + (many ? `
      <div class="gallery__ctrl">
        <button class="icon-btn" type="button" data-g="-1" aria-label="Previous screenshot"><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg></button>
        <span class="gallery__count mono">1 / ${p.images.length}</span>
        <button class="icon-btn" type="button" data-g="1" aria-label="Next screenshot"><svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></button>
      </div>` : '');
    const trackEl = $('.gallery__track', drawer);
    const count = $('.gallery__count', drawer);
    if (count) trackEl.addEventListener('scroll', () => {
      count.textContent = `${Math.round(trackEl.scrollLeft / trackEl.clientWidth) + 1} / ${p.images.length}`;
    }, { passive: true });
    $('.drawer__scroll', drawer).scrollTop = 0;
  }

  function openDrawer(i, from) {
    opener = from || document.activeElement;
    renderProject(i);
    drawer.hidden = false;
    if (lenis) lenis.stop(); else document.body.style.overflow = 'hidden';
    requestAnimationFrame(() => requestAnimationFrame(() => { drawer.classList.add('is-open'); panel.focus(); }));
  }
  function closeDrawer() {
    drawer.classList.remove('is-open');
    setTimeout(() => { drawer.hidden = true; }, reduceMotion ? 0 : 600);
    if (lenis) lenis.start(); else document.body.style.overflow = '';
    if (opener) opener.focus({ preventScroll: true });
  }
  $$('.work-row').forEach((row) => {
    row.addEventListener('click', () => openDrawer(projects.findIndex((p) => p.id === row.dataset.project), row));
  });
  drawer.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) return closeDrawer();
    const g = e.target.closest('[data-g]');
    if (g) { const t = $('.gallery__track', drawer); t.scrollBy({ left: t.clientWidth * Number(g.dataset.g) }); return; }
    const lb = e.target.closest('[data-lb]');
    if (lb) openLightbox(projects[current].images.map(img), Number(lb.dataset.lb), lb);
  });
  $('#drawer-prev').addEventListener('click', () => renderProject(current - 1));
  $('#drawer-next').addEventListener('click', () => renderProject(current + 1));

  // lightbox
  const lightbox = $('#lightbox');
  const lbImg = $('img', lightbox);
  let lbList = [], lbIdx = 0, lbOpener = null;
  function showLb(i) {
    lbIdx = (i + lbList.length) % lbList.length;
    lbImg.src = lbList[lbIdx];
    $('.lightbox__count', lightbox).textContent = lbList.length > 1 ? `${lbIdx + 1} / ${lbList.length}` : '';
    const multi = lbList.length > 1;
    $('.lightbox__prev', lightbox).hidden = !multi; $('.lightbox__next', lightbox).hidden = !multi;
  }
  function openLightbox(list, i, from) {
    lbOpener = from; lbList = list; showLb(i);
    lightbox.hidden = false;
    if (lenis) lenis.stop();
    requestAnimationFrame(() => requestAnimationFrame(() => { lightbox.classList.add('is-open'); $('.lightbox__close', lightbox).focus(); }));
  }
  function closeLightbox() {
    lightbox.classList.remove('is-open');
    setTimeout(() => { lightbox.hidden = true; }, reduceMotion ? 0 : 400);
    if (lenis && drawer.hidden) lenis.start();
    if (lbOpener) lbOpener.focus({ preventScroll: true });
  }
  lightbox.addEventListener('click', (e) => {
    if (e.target.closest('.lightbox__prev')) return showLb(lbIdx - 1);
    if (e.target.closest('.lightbox__next')) return showLb(lbIdx + 1);
    if (e.target === lightbox || e.target.closest('.lightbox__close')) closeLightbox();
  });
  $$('[data-gallery]').forEach((g) => {
    const btns = $$('button', g);
    const srcs = btns.map((b) => b.dataset.src);
    btns.forEach((b, i) => b.addEventListener('click', () => openLightbox(srcs, i, b)));
  });

  document.addEventListener('keydown', (e) => {
    if (!lightbox.hidden) {
      if (e.key === 'Escape') closeLightbox();
      else if (e.key === 'ArrowLeft' && lbList.length > 1) showLb(lbIdx - 1);
      else if (e.key === 'ArrowRight' && lbList.length > 1) showLb(lbIdx + 1);
      else trapFocus(lightbox, e);
      return;
    }
    if (!drawer.hidden) {
      if (e.key === 'Escape') closeDrawer(); else trapFocus(panel, e);
      return;
    }
    if (e.key === 'Escape') closeMenu();
  });

  /* ---------------- copy email ---------------- */
  const copyBtn = $('#copy-email');
  const hint = $('#copy-hint');
  copyBtn.addEventListener('click', async () => {
    const email = copyBtn.dataset.email;
    try {
      await navigator.clipboard.writeText(email);
      hint.textContent = 'Copied to clipboard — talk soon!';
      $('[data-label]', copyBtn).textContent = 'Copied!';
      setTimeout(() => { $('[data-label]', copyBtn).textContent = email; hint.textContent = 'Click the email to copy it'; }, 2200);
    } catch (err) {
      location.href = `mailto:${email}`;
    }
  });

  /* ---------------- footer wordmark ---------------- */
  const wm = $('#wordmark');
  if (wm && finePointer && !reduceMotion) {
    const letters = $$('span', wm);
    const footer = $('.footer');
    footer.addEventListener('pointermove', (e) => {
      letters.forEach((l) => {
        const r = l.getBoundingClientRect();
        const d = Math.abs(e.clientX - (r.left + r.width / 2));
        const f = clamp(1 - d / (r.width * 1.6), 0, 1);
        l.style.setProperty('--lift', (f * f * 70).toFixed(1));
        l.classList.toggle('is-near', d < r.width * 0.55);
      });
    });
    footer.addEventListener('pointerleave', () => letters.forEach((l) => { l.style.setProperty('--lift', 0); l.classList.remove('is-near'); }));
  }

  /* ---------------- spotify (Lanyard API) ---------------- */
  const sp = $('#spotify');
  if (sp) {
    const DISCORD_ID = '847087005971644468';
    const set = (sel, v) => { $(sel).textContent = v; };
    async function poll() {
      if (document.hidden) return;
      try {
        const res = await fetch(`https://api.lanyard.rest/v1/users/${DISCORD_ID}`);
        const { data } = await res.json();
        if (data && data.spotify) {
          sp.classList.add('is-live');
          $('#spotify-art').src = data.spotify.album_art_url;
          set('#spotify-status', 'Listening now');
          set('#spotify-song', data.spotify.song);
          set('#spotify-artist', data.spotify.artist);
        } else {
          sp.classList.remove('is-live');
          set('#spotify-status', 'Spotify');
          set('#spotify-song', 'Not playing right now');
          set('#spotify-artist', 'Check back later');
        }
      } catch (err) { /* offline: keep last state */ }
    }
    poll(); setInterval(poll, 15000);
  }

  /* =========================================================
     Lanyard — verlet rope + two-point rigid card.
     Drag to swing, flick to throw, click / Enter to flip.
     ========================================================= */
  const host = $('#lanyard');
  const card = $('#id-card');
  if (host && card) {
    const inner = $('.id-card__inner', card);
    const strap = $('.lanyard__strap', host);
    const stitch = $('.lanyard__stitch', host);
    const SEG = 14;
    const G = 2400;          // gravity px/s^2
    const STEP = 1 / 120;
    let W = 0, H = 0, cw = 0, ch = 0, segLen = 0;
    let anchor = { x: 0, y: -10 };
    let pts = [];            // rope points; last one is the card clip
    let bottom = null;       // card bottom point
    let running = true, acc = 0;
    let drag = null;
    let flip = 0, flipV = 0, flipTarget = 0;
    let tiltY = 0, tiltX = 0;

    const P = (x, y, w = 1) => ({ x, y, px: x, py: y, w });

    function layout(reset) {
      const r = host.getBoundingClientRect();
      W = r.width; H = r.height;
      cw = card.offsetWidth; ch = card.offsetHeight;
      anchor = { x: W * (W < 520 ? 0.5 : 0.4), y: -10 };
      const ropeLen = clamp(H * 0.36, 150, 320);
      segLen = ropeLen / SEG;
      if (!reset && pts.length) return;
      pts = [];
      for (let i = 0; i <= SEG; i++) {
        // intro: rope starts flung up to the right, then drops into place
        const t = i / SEG;
        const x = reduceMotion ? anchor.x : anchor.x + t * ropeLen * 0.95;
        const y = reduceMotion ? anchor.y + t * ropeLen : anchor.y + t * ropeLen * 0.15;
        pts.push(P(x, y, i === 0 ? 0 : (i === SEG ? 0.5 : 1)));
      }
      const c = pts[SEG];
      bottom = reduceMotion ? P(c.x, c.y + ch, 0.35) : P(c.x + ch * 0.9, c.y + ch * 0.3, 0.35);
    }

    function satisfy(a, b, len, stiff = 1) {
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 0.0001;
      const wsum = a.w + b.w;
      if (!wsum) return;
      const diff = ((d - len) / d) * stiff;
      a.x += dx * diff * (a.w / wsum); a.y += dy * diff * (a.w / wsum);
      b.x -= dx * diff * (b.w / wsum); b.y -= dy * diff * (b.w / wsum);
    }
    function pin(p, tx, ty, len) {
      const dx = p.x - tx, dy = p.y - ty;
      const d = Math.hypot(dx, dy) || 0.0001;
      if (len === 0) { p.x = tx; p.y = ty; return; }
      const diff = (d - len) / d;
      p.x -= dx * diff; p.y -= dy * diff;
    }

    function step(dt) {
      const all = [...pts, bottom];
      for (const p of all) {
        if (!p.w) continue;
        const damp = p === bottom ? 0.989 : 0.984;
        let vx = (p.x - p.px) * damp, vy = (p.y - p.py) * damp;
        const vmax = 90; // px per step, keeps fast throws stable
        const v = Math.hypot(vx, vy); if (v > vmax) { vx *= vmax / v; vy *= vmax / v; }
        p.px = p.x; p.py = p.y;
        p.x += vx; p.y += vy + G * dt * dt;
      }
      const c = pts[SEG];
      for (let k = 0; k < 18; k++) {
        pts[0].x = anchor.x; pts[0].y = anchor.y;
        for (let i = 0; i < SEG; i++) satisfy(pts[i], pts[i + 1], segLen, 0.95);
        satisfy(c, bottom, ch, 1);
        if (drag) {
          pin(c, drag.gx, drag.gy, drag.t * ch);
          pin(bottom, drag.gx, drag.gy, (1 - drag.t) * ch);
        }
      }
      // gentle twist that keeps the card from spinning over its clip
      const ang = Math.atan2(bottom.x - c.x, bottom.y - c.y);
      if (Math.abs(ang) > 2.6 && !drag) { bottom.x -= Math.sin(ang) * 2; }
    }

    function render() {
      const c = pts[SEG];
      const ang = Math.atan2(bottom.x - c.x, bottom.y - c.y);
      const vx = (bottom.x - bottom.px) / STEP;
      const vy = (bottom.y - bottom.py) / STEP;
      tiltY = lerp(tiltY, clamp(vx * 0.018, -28, 28), 0.12);
      tiltX = lerp(tiltX, clamp(-vy * 0.01, -14, 14), 0.12);
      card.style.transform = `translate3d(${c.x - cw / 2}px, ${c.y}px, 0) rotate(${(-ang * 180) / Math.PI}deg)`;
      inner.style.transform = `rotateY(${flip + tiltY}deg) rotateX(${tiltX}deg)`;
      card.style.setProperty('--sheen', `${clamp(-60 + tiltY * 4 + ((flip % 360) / 180) * 30, -80, 80)}%`);

      // strap: smooth curve through rope points, ending just above the clip
      const pts2 = pts.map((p) => ({ x: p.x, y: p.y }));
      const endIn = Math.min(16, segLen);
      pts2[SEG] = { x: c.x - Math.sin(ang) * -2, y: c.y - endIn };
      let d = `M${pts2[0].x.toFixed(1)},${(pts2[0].y - 40).toFixed(1)} L${pts2[0].x.toFixed(1)},${pts2[0].y.toFixed(1)}`;
      for (let i = 0; i < pts2.length - 1; i++) {
        const p0 = pts2[i - 1] || pts2[i], p1 = pts2[i], p2 = pts2[i + 1], p3 = pts2[i + 2] || p2;
        const c1x = p1.x + (p2.x - p0.x) / 6, c1y = p1.y + (p2.y - p0.y) / 6;
        const c2x = p2.x - (p3.x - p1.x) / 6, c2y = p2.y - (p3.y - p1.y) / 6;
        d += ` C${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
      }
      strap.setAttribute('d', d);
      stitch.setAttribute('d', d);
    }

    function springFlip(dt) {
      const k = 160, damping = 16;
      flipV += ((flipTarget - flip) * k - flipV * damping) * dt;
      flip += flipV * dt;
    }

    tickers.add((dt) => {
      if (!running) return;
      acc += dt;
      let n = 0;
      while (acc >= STEP && n < 6) { step(STEP); acc -= STEP; n++; }
      if (reduceMotion) { flip = flipTarget; } else springFlip(dt);
      render();
    });

    // pointer interaction
    const local = (e) => { const r = host.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    card.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      const p = local(e);
      const c = pts[SEG];
      const ax = bottom.x - c.x, ay = bottom.y - c.y;
      const len = Math.hypot(ax, ay) || 1;
      const t = clamp(((p.x - c.x) * ax + (p.y - c.y) * ay) / (len * len), 0.04, 1);
      drag = { t, gx: p.x, gy: p.y, sx: e.clientX, sy: e.clientY, time: performance.now(), moved: false, ox: 0, oy: 0 };
      // keep the grab point under the finger, ignoring sideways offset
      drag.ox = p.x - (c.x + ax * t); drag.oy = p.y - (c.y + ay * t);
      drag.gx = p.x - drag.ox; drag.gy = p.y - drag.oy;
      card.setPointerCapture(e.pointerId);
      document.body.style.cursor = 'grabbing';
    });
    card.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const p = local(e);
      drag.gx = p.x - drag.ox; drag.gy = p.y - drag.oy;
      if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 6) drag.moved = true;
    });
    const release = (e) => {
      if (!drag) return;
      const wasClick = !drag.moved && performance.now() - drag.time < 350;
      drag = null;
      document.body.style.cursor = '';
      if (card.hasPointerCapture && e.pointerId !== undefined && card.hasPointerCapture(e.pointerId)) card.releasePointerCapture(e.pointerId);
      if (wasClick) doFlip();
    };
    card.addEventListener('pointerup', release);
    card.addEventListener('pointercancel', release);
    card.addEventListener('lostpointercapture', release);

    function doFlip() {
      flipTarget += 180;
      card.setAttribute('aria-pressed', String((flipTarget / 180) % 2 === 1));
      // a little hop so the flip feels physical
      bottom.py = bottom.y + 6; bottom.px = bottom.x + (Math.random() > 0.5 ? 8 : -8);
    }
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); doFlip(); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); bottom.px = bottom.x + 22; }
      if (e.key === 'ArrowRight') { e.preventDefault(); bottom.px = bottom.x - 22; }
    });

    layout(true);
    render();
    addEventListener('resize', () => {
      const prevW = W;
      layout(false);
      if (Math.abs(W - prevW) > 80) layout(true);
    });
    new IntersectionObserver(([en]) => { running = en.isIntersecting; acc = 0; }).observe(host);

    // pause rope until the intro text has started, so the drop is seen
    if (!reduceMotion) { running = false; setTimeout(() => { running = true; }, 350); }
  }
})();
