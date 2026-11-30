/* ══════════════════════════════════════════════════════════════════════════
   AHNAF ABRAR MUSNAD — app.js
   Vanilla ES2020. No dependencies. No build step.

   Architecture
   ─────────────────────────────────────────────────────────────────────────
   00 utils      tiny helpers, feature flags
   01 loop       ONE requestAnimationFrame loop; every animation subscribes
   02 data       all copy/content lives here, rendering is generic
   03 loader     type-in, progress, curtain lift → hands off to Reveal
   04 backdrop   aurora canvas + particle field (theme-aware, DPR-capped)
   05 cursor     lerped ring/dot with contextual labels
   06 text       split-into-lines/words/chars + one IntersectionObserver
   07 pointer    magnetic buttons, 3D tilt, spotlight cards
   08 chrome     nav, mobile menu, theme, section rail, scroll progress
   09 scroll     journey scroll-jack, sticky case stack, timelines, ticker
   10 sections   skills radar, work + modal, toolkit, bento, contact
   11 delight    keyboard shortcuts, konami, console note

   Performance contract
   ─────────────────────────────────────────────────────────────────────────
   · exactly one rAF loop, paused on `visibilitychange`
   · all scroll maths derive from cached offsets — no per-frame layout reads
   · canvases are DPR-capped and gated by IntersectionObserver
   · only compositor properties (transform/opacity/filter) are animated
   · `prefers-reduced-motion` short-circuits every non-essential system
   ══════════════════════════════════════════════════════════════════════════ */

(() => {
  'use strict';

  /* ════════════════════════════════════════════════════════════════════════
     00 · UTILITIES
     ══════════════════════════════════════════════════════════════════════ */

  const doc  = document;
  const html = doc.documentElement;
  const body = doc.body;

  html.classList.add('js');

  const $  = (sel, ctx = doc) => ctx.querySelector(sel);
  const $$ = (sel, ctx = doc) => Array.prototype.slice.call(ctx.querySelectorAll(sel));

  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  const lerp  = (a, b, t) => a + (b - a) * t;
  const rand  = (a, b) => a + Math.random() * (b - a);
  const round = (v, p = 3) => Math.round(v * 10 ** p) / 10 ** p;
  const easeOutCubic = t => 1 - Math.pow(1 - t, 3);

  const el = (tag, cls, htmlStr) => {
    const n = doc.createElement(tag);
    if (cls) n.className = cls;
    if (htmlStr != null) n.innerHTML = htmlStr;
    return n;
  };

  const svgEl = (tag, attrs = {}) => {
    const n = doc.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    return n;
  };

  const debounce = (fn, ms = 160) => {
    let t;
    return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
  };

  /* absolute document offset without triggering extra layout later */
  const absTop = node => node.getBoundingClientRect().top + window.scrollY;

  /* '#7C5CFF' → 'rgba(124,92,255,a)' */
  const hexToRgba = (hex, a = 1) => {
    let h = String(hex).trim().replace('#', '');
    if (h.length === 3) h = h.split('').map(c => c + c).join('');
    const n = parseInt(h, 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  };

  const cssVar = name =>
    getComputedStyle(html).getPropertyValue(name).trim() || '#7C5CFF';

  /* ── feature flags ─────────────────────────────────────────────────── */
  const mqReduce = matchMedia('(prefers-reduced-motion: reduce)');
  const mqCoarse = matchMedia('(hover: none), (pointer: coarse)');
  const mqLap    = matchMedia('(max-width: 900px)');
  const mqCases  = matchMedia('(max-width: 1080px)'); /* keeps the case-stack depth effect in sync with the .case single-column breakpoint in style.css */

  let REDUCE = mqReduce.matches;
  let COARSE = mqCoarse.matches;
  let SMALL  = mqLap.matches;

  /* device tier — a cheap heuristic that decides particle budgets */
  const TIER = (() => {
    const cores = navigator.hardwareConcurrency || 4;
    const mem   = navigator.deviceMemory || 4;
    if (COARSE || cores <= 4 || mem <= 4) return 'low';
    if (cores >= 8 && mem >= 8) return 'high';
    return 'mid';
  })();

  const DPR = Math.min(window.devicePixelRatio || 1, TIER === 'low' ? 1.25 : 1.75);

  /* ════════════════════════════════════════════════════════════════════════
     01 · THE LOOP
     A single rAF driving every frame-based system. Subscribers get
     (dt, now). Auto-pauses when the tab is hidden so laptops stay cool.
     ══════════════════════════════════════════════════════════════════════ */

  const Loop = (() => {
    const subs = new Set();
    /* FIX: errors used to be swallowed silently, which hid two real bugs
       for months. Stay resilient, but surface each fault once. */
    const logged = new WeakSet();
    let running = false;
    let last = 0;

    const frame = now => {
      if (!running) return;
      const dt = Math.min(50, now - last) || 16.7;
      last = now;
      subs.forEach(fn => {
        try {
          fn(dt, now);
        } catch (e) {
          if (!logged.has(fn)) { logged.add(fn); console.warn('Loop subscriber error:', e); }
        }
      });
      requestAnimationFrame(frame);
    };

    return {
      add(fn) { subs.add(fn); return () => subs.delete(fn); },
      start() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); } },
      stop()  { running = false; }
    };
  })();

  doc.addEventListener('visibilitychange', () => {
    doc.hidden ? Loop.stop() : Loop.start();
  });

  /* ── shared scroll state (written once per frame, read by everyone) ─── */
  const Scroll = { y: 0, prev: 0, vel: 0, dir: 1, prog: 0, max: 1 };

  Loop.add(() => {
    Scroll.prev = Scroll.y;
    Scroll.y = window.scrollY || window.pageYOffset || 0;
    const raw = Scroll.y - Scroll.prev;
    Scroll.vel = lerp(Scroll.vel, raw, 0.22);
    if (Math.abs(raw) > 0.4) Scroll.dir = raw > 0 ? 1 : -1;
    Scroll.prog = clamp(Scroll.y / Scroll.max);
  });

  /* ── viewport + measurement cache ──────────────────────────────────── */
  const View = { w: innerWidth, h: innerHeight };
  const measurers = new Set();
  const onMeasure = fn => { measurers.add(fn); return fn; };

  function measureAll() {
    View.w = innerWidth;
    View.h = innerHeight;
    SMALL  = mqLap.matches;
    Scroll.max = Math.max(1, doc.documentElement.scrollHeight - View.h);
    measurers.forEach(fn => { try { fn(); } catch (e) {} });
  }

  /* ════════════════════════════════════════════════════════════════════════
     02 · CONTENT
     Everything the page says lives here so markup stays generic and a
     single edit updates the site. Swap these arrays, keep the machinery.
     ══════════════════════════════════════════════════════════════════════ */

  const DATA = {

    ticker: [
      'Student, Developer & Linux Enthusiast', 'I use Arch, btw', '25+ distros hopped',
      'Python', 'JavaScript', 'Web Development', 'Linux', 'Command Line',
      'Git', 'Building for fun', 'Not currently looking for work', 'Chattogram, Bangladesh'
    ],

    journey: [
      {
        yr: '2013 — 2014', datetime: '2013/2014', badge: '◇',
        t: 'Chittagong Ideal School',
        s: 'Primary Education',
        d: 'This is where my journey began as a student, but my family had to relocate for work, so I couldn\'t continue there.',
        tags: ['Beginnings'],
        img: 'images/school-chittagong-ideal-school.webp',
        imgW: 900, imgH: 650,
        imgAlt: 'Chittagong Ideal High School campus building in Chattogram, Bangladesh'
      },
      {
        yr: '2015 — 2016', datetime: '2015/2016', badge: '◈',
        t: 'Cox\'s Bazar Collegiate and KG School',
        s: 'Primary Education',
        d: 'A school in my native village where I made a lot of memories.',
        tags: ['Village school'],
        img: 'images/school-coxs-bazar-collegiate-kg.webp',
        imgW: 900, imgH: 675,
        imgAlt: 'Ahnaf Abrar Musnad receiving an award at Cox’s Bazar Collegiate and KG School'
      },
      {
        yr: '2017 — 2019', datetime: '2017/2019', badge: '✦',
        t: 'West Nasirabad City Corporation Kindergarten School',
        s: 'Primary Education',
        d: 'A phase of dealing with continuous school changes — some friends from here are still with me today.',
        tags: ['Adaptability'],
        img: 'images/school-west-nasirabad-kindergarten.webp',
        imgW: 900, imgH: 884,
        imgAlt: 'Emblem of West Nasirabad Abdul Hakim City Corporation Kindergarten School in Chattogram'
      },
      {
        yr: '2020 — 2026', datetime: '2020/2026', badge: '◉',
        t: 'Government Muslim High School',
        s: 'Middle School / SSC',
        d: 'Took the admission tests, got in, and sat my SSC examination here.',
        tags: ['SSC'],
        img: 'images/school-government-muslim-high.webp',
        imgW: 548, imgH: 438,
        imgAlt: 'Ahnaf Abrar Musnad with classmates at Government Muslim High School in Chattogram'
      }
    ],

    skills: [
      {
        id: 'webdev', icon: '✧', name: 'Web Development', sub: 'Building for the web',
        pct: 85, accent: 'var(--v)',
        axes: [
          ['HTML/CSS', 85], ['JavaScript', 60], ['React', 65],
          ['Vue', 55], ['Tailwind CSS', 75], ['Responsive design', 80]
        ],
        chips: ['React', 'Vue', 'Tailwind CSS', 'JavaScript', 'HTML', 'CSS']
      },
      {
        id: 'python', icon: '⌘', name: 'Python', sub: 'Scripting & automation',
        pct: 80, accent: 'var(--c)',
        axes: [
          ['Core Python', 85], ['Django', 70], ['NumPy', 75],
          ['Pandas', 70], ['Matplotlib', 65], ['Scripting', 85]
        ],
        chips: ['Python', 'Django', 'NumPy', 'Pandas', 'Matplotlib']
      },
      {
        id: 'linux', icon: '◐', name: 'Linux / Systems', sub: 'The terminal is home',
        pct: 88, accent: 'var(--p)',
        axes: [
          ['Arch Linux', 90], ['Command Line', 85], ['System administration', 80],
          ['Package management', 85], ['Shell scripting', 75], ['Troubleshooting', 90]
        ],
        chips: ['Arch Linux', 'Bash', 'Systemd', 'Package management', 'Shell scripting']
      },
      {
        id: 'cli', icon: '▤', name: 'Command Line', sub: 'Faster than GUI',
        pct: 85, accent: 'var(--a)',
        axes: [
          ['Bash', 85], ['Git CLI', 80], ['Text editors (vim/nano)', 75],
          ['Piping & redirection', 85], ['Process management', 80], ['Automation', 75]
        ],
        chips: ['Bash', 'Git', 'Vim', 'Nano', 'Tmux', 'SSH']
      },
      {
        id: 'git', icon: '⚡', name: 'Git', sub: 'Version control',
        pct: 70, accent: 'var(--ok)',
        axes: [
          ['Basic operations', 85], ['Branching', 75], ['Merging', 70],
          ['Rebasing', 60], ['GitHub', 80], ['Collaboration', 65]
        ],
        chips: ['Git', 'GitHub', 'GitLab', 'Version control', 'Branching']
      },
      {
        id: 'javascript', icon: '✦', name: 'JavaScript', sub: 'Web interactivity',
        pct: 60, accent: 'var(--c)',
        axes: [
          ['ES6+', 65], ['DOM manipulation', 70], ['Async/await', 60],
          ['Fetch API', 65], ['Vanilla JS', 70], ['Frameworks', 50]
        ],
        chips: ['JavaScript', 'ES6', 'DOM', 'Fetch API', 'Async/await']
      }
    ],

    cases: [
      {
        year: '2026', client: 'Personal project', kind: 'Portfolio',
        title: 'A portfolio built from scratch, no framework needed',
        desc: 'This is a portfolio built with raw, vanilla web technologies — zero frameworks, zero build step. But I don\'t like Vanilla OS!!',
        kpis: [['0', 'Dependencies'], ['100%', 'Mine'], ['Fast', 'Performance']],
        stack: ['HTML', 'CSS', 'Vanilla JS'],
        img: 'images/project-portfolio-vanilla-web.webp',
        imgW: 960, imgH: 576,
        imgAlt: 'Screenshot of Ahnaf Abrar Musnad’s hand-built vanilla HTML, CSS, and JavaScript portfolio website',
        role: 'Solo build, for fun',
        repo: 'https://github.com/ahnafmusnad/Portfolio',
        repoLabel: 'GitHub',
        problem: 'I wanted a portfolio that was truly mine — every line of code written by me, no frameworks hiding the details, no build step obscuring what\'s actually happening.',
        approach: [
          'Built entirely with vanilla web technologies — animated canvas backdrop, custom smooth-scroll reveal system, an interactive skills radar chart, and a dark/light theme toggle.',
          'All without any frontend framework, just to prove it could be done and to actually understand what libraries like GSAP abstract away.',
          'The radar chart is custom SVG, the backdrop is raw Canvas API, the scroll system is IntersectionObserver — I understand every line because I wrote every line.'
        ],
        outcome: [
          'A site that\'s fast, dependency-free, and fully mine.',
          'I understand every line of it because I wrote every line of it.'
        ]
      },
      {
        year: '2026', client: 'Personal project', kind: 'Full-stack website',
        title: 'The Museum of Almost — a digital museum of near-misses',
        desc: 'A five-wing virtual museum of documented historical near-misses, with a Django backend behind a mood-first, hand-built frontend.',
        kpis: [['Full-stack', 'Django'], ['Editorial', 'Design'], ['Interactive', 'Frontend']],
        stack: ['Python', 'Django', 'HTML', 'CSS', 'Vanilla JS'],
        img: 'images/project-museum-of-almost.webp',
        imgW: 1263, imgH: 656,
        imgAlt: 'The Museum of Almost full-stack Django virtual museum website landing page by Ahnaf Abrar Musnad',
        role: 'Concept, design direction, frontend & backend build',
        repo: 'https://museumofalmost.onrender.com/',
        repoLabel: 'Live site',
        problem: 'In today\'s world, uniqueness is a commodity. I wanted to build a museum that celebrated the almosts — the near-misses, the "what ifs", the historical events that could have gone differently.',
        approach: [
          'Built the frontend from raw HTML/CSS/JS, with a focus on minimalism and uniqueness.',
          'Used Django to handle exhibit storage, the "Submit an Almost" loan-card form, and newsletter signups, replacing the placeholder client-side form handlers with real models and views.',
          'Kept the frontend\'s atmosphere intact, a cursor-following flashlight, day/night toggle, and an ambient Web Audio room tone — while moving content and form handling server-side.'
        ],
        outcome: [
          'A working full-stack site: real submissions land in the database, the newsletter form actually stores addresses, and exhibits can be managed through Django admin rather than hardcoded in JS.',
          'Learned a lot about Django\'s ORM, views, and forms, and how to integrate a backend with a custom frontend without losing the original design intent.'
        ]
      },
      {
        year: '2026', client: 'Personal project', kind: 'Terminal music player',
        title: 'Kobramusic - a terminal based music player that respects your RAM',
        desc: 'A terminal-based music player built on Textual. Plays local files and YouTube in the same queue via libmpv and yt-dlp, with synced lyrics, album artwork and a real audio visualiser — all inside your terminal, at a fraction of the RAM a browser tab running Spotify uses.',
        kpis: [['Light', 'RAM usage'], ['Terminal', 'Native'], ['Python', 'Powered']],
        stack: ['Python', 'Textual', 'libmpv', 'yt-dlp'],
        img: 'images/project-kobramusic-terminal-player.webp',
        imgW: 1280, imgH: 768,
        imgAlt: 'Kobramusic Python Textual terminal music player running on Arch Linux with queue, lyrics, and audio visualiser',
        role: 'Solo build',
        repo: 'https://github.com/ahnafmusnad/kobramusic',
        repoLabel: 'GitHub',
        problem: 'Browser-based music players are resource hogs. I wanted something that lived in the terminal, where I spend most of my time anyway, and didn\'t eat half my RAM just to play audio.',
        approach: [
          'Built around a typed async event bus: the playback engine, library and downloads never touch UI code, which is what makes `--headless` and full headless testing possible.',
          'Playback goes through libmpv with a pluggable backend (a silent `NullBackend` runs the whole app in CI), and remote tracks resolve a fresh signed stream URL right before loading so queued YouTube tracks never expire.',
          'Local files and YouTube live in the same queue, with FTS5 search over 100k+ tracks, smart playlists, lyrics with LRCLIB fallback, and a real-time visualiser.'
        ],
        outcome: [
          'Genuinely my daily driver for music now.',
          'Lighter on system resources than Spotify by a wide margin.'
        ]
      }
    ],

    stackA: [
      ['◆', 'Python'], ['⬡', 'JavaScript'], ['▲', 'React'], ['◈', 'Vue'],
      ['⚡', 'Django'], ['✧', 'Tailwind CSS'], ['◐', 'NumPy'], ['⌁', 'Pandas'],
      ['✳', 'Matplotlib'], ['◇', 'Git'], ['⬢', 'GitHub'], ['◉', 'Bash']
    ],
    stackB: [
      ['✎', 'VS Code'], ['◍', 'Arch Linux'], ['⟡', 'Claude Code'], ['▤', 'Claude Opus'],
      ['⌘', 'Terminal'], ['⬣', 'yt-dlp'], ['⚙', 'Systemd'], ['◎', 'Package managers'],
      ['☁', 'AUR'], ['▶', 'NixOS'], ['⎔', 'Shell scripting'], ['✦', 'SSH']
    ],


    rail: [
      ['hero', 'Intro'], ['about', 'About'], ['principles', 'Principles'],
      ['journey', 'Journey'], ['skills', 'Skills'], ['work', 'Work'],
      ['stack', 'Toolkit'], ['process', 'Process'], ['interests', 'Interests'],
      ['community', 'Community'], ['milestones', 'Milestones'],
      ['contact', 'Contact']
    ]
  };

  /* ════════════════════════════════════════════════════════════════════════
     03 · LOADER
     Name types in, a fake-but-honest progress bar fills, six curtains lift.
     Resolves as soon as `window.load` fires or after a hard 2.6s ceiling —
     a loader that outstays its welcome is just a slow site with a costume.
     ══════════════════════════════════════════════════════════════════════ */

  const Loader = (() => {
    const root  = $('#loader');
    const word  = $('#ldrWord');
    const bar   = $('#ldrBar');
    const pct   = $('#ldrPct');
    const curt  = $('#curtains');
    let done = false;
    const callbacks = [];

    function build() {
      if (!word) return;
      word.innerHTML = '';
      const text = 'AHNAF ABRAR MUSNAD';
      let globalIndex = 0;
      text.split(' ').forEach((w) => {
        const wSpan = el('span', 'loader__word-wrap');
        Array.from(w).forEach((ch) => {
          const s = el('span', 'ch', ch);
          s.style.setProperty('--i', globalIndex++);
          wSpan.appendChild(s);
        });
        word.appendChild(wSpan);
      });
      if (curt) {
        curt.innerHTML = '';
        for (let i = 0; i < 6; i++) {
          const c = el('i');
          c.style.setProperty('--i', i);
          curt.appendChild(c);
        }
      }
    }

    function finish(immediate) {
      if (done) return;
      done = true;
      try { sessionStorage.setItem('naad-seen', '1'); } catch (e) {}
      if (pct) pct.textContent = '100%';
      if (bar) bar.style.transform = 'scaleX(1)';
      const reveal = () => {
        body.classList.add('loaded');
        html.setAttribute('data-ready', '');
        if (root) root.setAttribute('aria-hidden', 'true');
        callbacks.forEach(fn => fn());
      };
      if (immediate) reveal();
      else setTimeout(reveal, REDUCE ? 40 : 180);
    }

    function run() {
      let seen = false;
      try { seen = sessionStorage.getItem('naad-seen') === '1'; } catch (e) {}
      if (REDUCE || seen) {
        finish(true);
        return;
      }

      build();

      let p = 0;
      let pageLoaded = doc.readyState === 'complete';
      if (!pageLoaded) {
        addEventListener('load', () => { pageLoaded = true; }, { once: true });
        setTimeout(() => { pageLoaded = true; }, 1400);
      }

      const minDuration = 500;
      const startTime = performance.now();

      /* an rAF-throttled tab (background, some Android power-savers) can
         starve the loop — the loader would sit at 90% forever and its
         fullscreen div would eat every tap. Fail open instead:        */
      const failsafe = setTimeout(() => { stop(); finish(false); }, 2200);

      const stop = Loop.add((dt, now) => {
        const elapsed = now - startTime;
        const timeProgress = Math.min(1, elapsed / minDuration);

        let targetProgress = timeProgress * 100;
        if (!pageLoaded && targetProgress > 90) {
          targetProgress = 90;
        } else if (pageLoaded && timeProgress >= 1) {
          targetProgress = 100;
        }

        p += (targetProgress - p) * Math.min(1, (dt / 16.7) * 0.22);

        if (bar) bar.style.transform = `scaleX(${round(clamp(p / 100), 4)})`;
        if (pct) pct.textContent = `${Math.min(100, Math.floor(p))}%`;

        if (p >= 99 && elapsed >= minDuration && pageLoaded) {
          clearTimeout(failsafe);
          stop();
          finish(false);
        }
      });
    }

    return { run, onDone(fn) { done ? fn() : callbacks.push(fn); } };
  })();

  /* ════════════════════════════════════════════════════════════════════════
     04 · BACKDROP
     Two canvases with very different jobs:
       #aurora — six drifting colour blobs rendered at 22% resolution.
                 CSS blurs it 72px, so extra pixels would be pure waste.
       #field  — a pointer-reactive particle constellation at capped DPR.
     ══════════════════════════════════════════════════════════════════════ */

  const Backdrop = (() => {
    const aCv = $('#aurora');
    const fCv = $('#field');
    if (!aCv || !fCv) return { init() {}, retheme() {} };

    const actx = aCv.getContext('2d', { alpha: true });
    const fctx = fCv.getContext('2d', { alpha: true });

    let palette = [];
    let blobs = [];
    let parts = [];
    let pointer = { x: -9999, y: -9999, active: false };
    /* painting is pointless while the user is at the bottom of the page */
    let fieldVisible = true;

    function readPalette() {
      /* the first aurora blob follows the user's accent; --accent-canvas is
         resolved by the [data-accent] rule, so this is just a var read */
      const acc = cssVar('--accent-canvas');
      palette = [acc, cssVar('--c'), cssVar('--p'), cssVar('--a')];
    }

    /* ── aurora ─────────────────────────────────────────────────────── */
    /* 0.22 of viewport res + CSS scale(1.6) ⇒ visually identical to the
       old 72px-blur version, but the canvas spends ~1% of the paint time */
    const AURORA_SCALE = 0.22;

    function sizeAurora() {
      aCv.width  = Math.max(2, Math.round(View.w * AURORA_SCALE));
      aCv.height = Math.max(2, Math.round(View.h * AURORA_SCALE));
    }

    function seedBlobs() {
      const n = TIER === 'low' ? 4 : 6;
      blobs = Array.from({ length: n }, (_, i) => ({
        x: Math.random(), y: Math.random(),
        vx: rand(-0.00006, 0.00006), vy: rand(-0.00005, 0.00005),
        r: rand(0.30, 0.62),
        ph: rand(0, Math.PI * 2),
        sp: rand(0.00012, 0.00034),
        col: palette[i % palette.length]
      }));
    }

    function drawAurora(now) {
      const w = aCv.width, h = aCv.height;
      const solar = html.getAttribute('data-theme') === 'solar';
      actx.clearRect(0, 0, w, h);
      actx.globalCompositeOperation = solar ? 'source-over' : 'lighter';

      for (const b of blobs) {
        b.x += b.vx * 16; b.y += b.vy * 16;
        if (b.x < -0.3) b.x = 1.3; if (b.x > 1.3) b.x = -0.3;
        if (b.y < -0.3) b.y = 1.3; if (b.y > 1.3) b.y = -0.3;

        const breathe = 1 + Math.sin(now * b.sp + b.ph) * 0.22;
        const cx = b.x * w, cy = b.y * h, r = b.r * Math.max(w, h) * breathe;
        const g = actx.createRadialGradient(cx, cy, 0, cx, cy, r);
        g.addColorStop(0, hexToRgba(b.col, solar ? 0.34 : 0.5));
        g.addColorStop(0.55, hexToRgba(b.col, solar ? 0.12 : 0.16));
        g.addColorStop(1, hexToRgba(b.col, 0));
        actx.fillStyle = g;
        actx.beginPath();
        actx.arc(cx, cy, r, 0, Math.PI * 2);
        actx.fill();
      }
      actx.globalCompositeOperation = 'source-over';
    }

    /* ── particle field ─────────────────────────────────────────────── */
    function sizeField() {
      fCv.width  = Math.round(View.w * DPR);
      fCv.height = Math.round(View.h * DPR);
      fctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    }

    function seedParts() {
      const budget = TIER === 'low' ? 26 : TIER === 'mid' ? 52 : 84;
      const n = Math.min(budget, Math.round((View.w * View.h) / 20000));
      parts = Array.from({ length: n }, () => ({
        x: Math.random() * View.w,
        y: Math.random() * View.h,
        vx: rand(-0.13, 0.13),
        vy: rand(-0.13, 0.13),
        r: rand(0.7, 1.9),
        a: rand(0.22, 0.7)
      }));
    }

    function drawField() {
      const solar = html.getAttribute('data-theme') === 'solar';
      const ink = solar ? '10,11,16' : '238,240,248';
      const link = TIER === 'low' ? 0 : 118;
      fctx.clearRect(0, 0, View.w, View.h);

      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        p.x += p.vx; p.y += p.vy;

        /* gentle pointer repulsion — presence, not a physics demo */
        if (pointer.active) {
          const dx = p.x - pointer.x, dy = p.y - pointer.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < 24000 && d2 > 1) {
            const f = (1 - d2 / 24000) * 0.6;
            const d = Math.sqrt(d2);
            p.x += (dx / d) * f; p.y += (dy / d) * f;
          }
        }
        if (p.x < -20) p.x = View.w + 20; if (p.x > View.w + 20) p.x = -20;
        if (p.y < -20) p.y = View.h + 20; if (p.y > View.h + 20) p.y = -20;

        fctx.beginPath();
        fctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        fctx.fillStyle = `rgba(${ink},${p.a * (solar ? 0.5 : 0.8)})`;
        fctx.fill();

        if (!link) continue;
        for (let j = i + 1; j < parts.length; j++) {
          const q = parts[j];
          const dx = p.x - q.x, dy = p.y - q.y;
          const d2 = dx * dx + dy * dy;
          if (d2 > link * link) continue;
          const a = (1 - Math.sqrt(d2) / link) * (solar ? 0.10 : 0.16);
          fctx.beginPath();
          fctx.moveTo(p.x, p.y);
          fctx.lineTo(q.x, q.y);
          fctx.strokeStyle = `rgba(${ink},${a})`;
          fctx.lineWidth = 1;
          fctx.stroke();
        }
      }
    }

    function init() {
      readPalette();
      sizeAurora(); sizeField();
      seedBlobs(); seedParts();

      onMeasure(() => { sizeAurora(); sizeField(); seedParts(); });

      /* kill particle animation once the field has scrolled away —
         we can't see the top of the page when we're at the bottom */
      new IntersectionObserver(es => { fieldVisible = es[0].isIntersecting; },
        { rootMargin: '80px' }).observe(fCv);

      if (!COARSE) {
        addEventListener('pointermove', e => {
          pointer.x = e.clientX; pointer.y = e.clientY; pointer.active = true;
        }, { passive: true });
        addEventListener('pointerleave', () => { pointer.active = false; }, { passive: true });
      }

      if (REDUCE) { drawAurora(0); drawField(); return; }

      let acc = 0;
      Loop.add((dt, now) => {
        if (fieldVisible) drawField();
        /* the aurora is blurred to oblivion — 30fps is plenty and ~free */
        acc += dt;
        if (acc > 33) { acc = 0; drawAurora(now); }
      });
    }

    function retheme() {
      readPalette();
      blobs.forEach((b, i) => { b.col = palette[i % palette.length]; });
      if (REDUCE) { drawAurora(0); drawField(); }
    }

    return { init, retheme };
  })();

  /* ════════════════════════════════════════════════════════════════════════
     05 · CURSOR
     A lerped ring + a near-instant dot. The ring grows and swallows a
     contextual label pulled from [data-cursor]. Pointer devices only.
     ══════════════════════════════════════════════════════════════════════ */

  const Cursor = (() => {
    function init() {
      if (COARSE || REDUCE) return;

      const ring = $('#curRing'), dot = $('#curDot'), lbl = $('#curLbl');
      if (!ring || !dot) return;

      /* hide the native cursor */
      const s = el('style');
      s.textContent = 'html.cursorless, html.cursorless *{cursor:none!important}';
      doc.head.appendChild(s);
      html.classList.add('cursorless');

      let mx = View.w / 2, my = View.h / 2;
      let rx = mx, ry = my, dx = mx, dy = my;

      addEventListener('pointermove', e => { mx = e.clientX; my = e.clientY; }, { passive: true });
      doc.addEventListener('pointerdown', () => body.classList.add('cur-down'));
      doc.addEventListener('pointerup',   () => body.classList.remove('cur-down'));
      doc.addEventListener('pointerleave', () => { ring.style.opacity = dot.style.opacity = '0'; });
      doc.addEventListener('pointerenter', () => { ring.style.opacity = dot.style.opacity = '1'; });

      /* one delegated listener instead of hundreds of per-node handlers */
      const HOVER = 'a,button,[data-cursor],[data-magnet],.chip,.tag,.stab,.case,.jcard,input,textarea,summary';
      doc.addEventListener('pointerover', e => {
        /* Android fires mouse-compat pointerover on tap; moving the ring
           under the finger makes the tap land on the ring instead of the
           link, which looks like "buttons don't work on Android".    */
        if (e.pointerType !== 'mouse') return;
        const t = e.target.closest(HOVER);
        if (!t) return;
        const label = t.dataset.cursor || (t.classList.contains('case') ? 'Projects' : '');
        body.classList.add('cur-hover');
        body.classList.toggle('cur-view', t.classList.contains('case'));
        if (lbl) lbl.textContent = label;
      });
      doc.addEventListener('pointerout', e => {
        if (e.pointerType !== 'mouse') return;
        if (e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest(HOVER)) return;
        body.classList.remove('cur-hover', 'cur-view');
        if (lbl) lbl.textContent = '';
      });

      Loop.add(() => {
        rx = lerp(rx, mx, 0.7); ry = lerp(ry, my, 0.7);
        dx = mx; dy = my;
        ring.style.transform = `translate(-50%,-50%) translate3d(${round(rx, 1)}px,${round(ry, 1)}px,0)`;
        dot.style.transform  = `translate(-50%,-50%) translate3d(${round(dx, 1)}px,${round(dy, 1)}px,0)`;
      });
    }
    return { init };
  })();

  /* ════════════════════════════════════════════════════════════════════════
     06 · TEXT SPLITTING + REVEAL
     Words/characters are wrapped, measured, then regrouped into real .ln
     line boxes so `overflow:hidden` masks each line independently. One
     IntersectionObserver drives every entrance on the page.
     ══════════════════════════════════════════════════════════════════════ */

  const Reveal = (() => {
    const map = new WeakMap();
    let obs = null;

    function observer() {
      if (obs) return obs;
      obs = new IntersectionObserver((entries, o) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const fns = map.get(e.target);
          o.unobserve(e.target);
          map.delete(e.target);
          if (fns) fns.forEach(fn => fn(e.target));
        }
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
      return obs;
    }

    /* register any element with a one-shot enter callback.
       a node can have more than one callback registered (e.g. a .learn
       card gets both the generic [data-reveal] "add .in" callback and
       its own bar-fill callback) — keep a list per node instead of
       overwriting it. */
    function onEnter(node, fn) {
      if (!node) return;
      const existing = map.get(node);
      if (existing) { existing.push(fn); return; }
      map.set(node, [fn]);
      observer().observe(node);
    }

    /* ── splitting ────────────────────────────────────────────────────── */
    function split(node) {
      const mode = node.dataset.split || 'chars';
      const source = node.dataset.text != null
        ? node.dataset.text
        : (node.dataset.text = node.textContent.replace(/\s+/g, ' ').trim());

      /* gradient-clipped text must stay a single box or background-clip
         breaks across transformed children — animate it as one unit. */
      const unit = node.classList.contains('grad-text');

      node.textContent = '';
      const units = [];
      const frag = doc.createDocumentFragment();

      if (unit) {
        const s = el('span', 'ch', source);
        frag.appendChild(s); units.push(s);
      } else if (mode === 'words') {
        source.split(' ').forEach(w => {
          const s = el('span', 'w');
          s.textContent = w + ' ';
          frag.appendChild(s); units.push(s);
        });
      } else {
        Array.from(source).forEach(ch => {
          const s = el('span', 'ch');
          s.textContent = ch === ' ' ? '\u00A0' : ch;
          frag.appendChild(s); units.push(s);
        });
      }
      node.appendChild(frag);

      /* group by measured top so each visual line gets its own mask.
         Read all offsets first, then mutate — interleaving reads+writes
         forces a full style/layout recalc on every character (~30×/el). */
      const offs = units.map(u => u.offsetTop);
      const lines = [];
      let top = null, cur = null;
      units.forEach((u, i) => {
        const t = Math.round(offs[i]);
        if (t !== top) { top = t; cur = []; lines.push(cur); }
        cur.push(u);
      });

      const out = doc.createDocumentFragment();
      let i = 0;
      for (const line of lines) {
        const ln = el('span', 'ln');
        ln.setAttribute('aria-hidden', 'true');
        for (const u of line) { u.style.setProperty('--i', i++); ln.appendChild(u); }
        out.appendChild(ln);
      }
      node.textContent = '';
      node.setAttribute('aria-label', source);
      node.appendChild(out);
    }

    function splitAll() {


      $$('.split[data-split]').forEach(split);
    }

    /* re-measure line breaks when the viewport changes width */
    const resplit = debounce(() => {


      $$('.split[data-split]').forEach(node => {
        const wasIn = node.classList.contains('in');
        split(node);
        if (wasIn) node.classList.add('in');
      });
    }, 220);

    /* ── boot ─────────────────────────────────────────────────────────── */
    function init() {
      splitAll();

      /* fonts change metrics — re-split once they land */
      if (doc.fonts && doc.fonts.ready) {
        doc.fonts.ready.then(() => { resplit(); measureAll(); });
      }

      if (REDUCE) {


        $$('[data-reveal], .split[data-anim], .tile').forEach(n => n.classList.add('in'));


        $$('[data-count]').forEach(n => {
          const v = +n.dataset.count;
          n.textContent = format(v, n.dataset.format) + (n.dataset.suffix || '');
        });


        $$('.learn__bar i[data-fill]').forEach(n => { n.style.width = n.dataset.fill + '%'; });
        return;
      }



      $$('[data-reveal]').forEach(n => onEnter(n, x => x.classList.add('in')));


      $$('.split[data-anim]').forEach(n => onEnter(n, x => x.classList.add('in')));


      $$('[data-count]').forEach(n => {
        // For elements inside data-reveal containers, observe the parent instead
        onEnter(n, countUp);
      });


      $$('.learn__bar i[data-fill]').forEach(n =>
        onEnter(n.closest('.learn') || n, () => { n.style.width = n.dataset.fill + '%'; })
      );
    }

    /* ── counters ─────────────────────────────────────────────────────── */
    function format(v, fmt) {
      if (fmt === 'k') {
        const k = v / 1000;
        return (k >= 10 ? Math.round(k) : k.toFixed(1).replace(/\.0$/, '')) + 'k';
      }
      return Math.round(v).toLocaleString('en-US');
    }

    function countUp(node) {
      const target = +node.dataset.count || 0;
      const suffix = node.dataset.suffix || '';
      const fmt = node.dataset.format;
      const dur = 1700;
      const t0 = performance.now();
      /* FIX: this callback used to be `now => …`, but Loop calls
         fn(dt, now) — so `now` received dt (~16.7ms) and t clamped to 0
         forever, painting "0" every frame and never unsubscribing.
         Reading the clock inside the body is immune to argument order. */
      const stop = Loop.add(() => {
        const t = clamp((performance.now() - t0) / dur);
        node.textContent = format(target * easeOutCubic(t), fmt) + suffix;
        if (t >= 1) { node.textContent = format(target, fmt) + suffix; stop(); }
      });
    }

    return { init, onEnter, splitAll, resplit };
  })();

  /* ════════════════════════════════════════════════════════════════════════
     07 · POINTER AFFORDANCES
     Magnetic buttons, 3D card tilt, spotlight tracking. All three are
     delegated and disabled outright on coarse pointers / reduced motion.
     ══════════════════════════════════════════════════════════════════════ */

  const Pointer = (() => {
    function magnets() {
      const nodes = $$('[data-magnet]').map(n => ({
        n, r: null, x: 0, y: 0, tx: 0, ty: 0
      }));
      if (!nodes.length) return;

      /* rects change only on resize — cache document-absolute positions.
         The per-frame loop below derives viewport coords from Scroll.y,
         so no getBoundingClientRect() storms mid-scroll. */
      const absMeasure = onMeasure(() =>
        nodes.forEach(o => {
          const r = o.n.getBoundingClientRect();
          o.docX = r.left + window.scrollX;
          o.docY = r.top  + window.scrollY;
          o.r = { width: r.width, height: r.height };
        })
      );
      setTimeout(absMeasure, 1200); /* after loader/reveals settle */

      let mx = -9999, my = -9999;
      addEventListener('pointermove', e => { mx = e.clientX; my = e.clientY; }, { passive: true });

      Loop.add(() => {
        for (const o of nodes) {
          if (!o.r) continue;
          /* viewport coords = cached document coords minus scroll */
          const cy = o.docY + o.r.height / 2 - Scroll.y;
          const cx = o.docX + o.r.width  / 2 - (window.scrollX || 0);
          const radius = Math.max(o.r.width, o.r.height) * 0.85 + 34;
          const dx = mx - cx, dy = my - cy;
          const d = Math.hypot(dx, dy);
          if (d < radius) {
            const f = (1 - d / radius) * 0.38;
            o.tx = dx * f; o.ty = dy * f;
          } else { o.tx = 0; o.ty = 0; }
          o.x = lerp(o.x, o.tx, 0.16);
          o.y = lerp(o.y, o.ty, 0.16);
          if (Math.abs(o.x) < 0.01 && Math.abs(o.y) < 0.01) {
            o.n.style.transform = '';
          } else {
            o.n.style.transform = `translate3d(${round(o.x, 2)}px,${round(o.y, 2)}px,0)`;
          }
        }
      });
    }

    function tilt() {
      doc.addEventListener('pointermove', e => {
        const card = e.target.closest('[data-tilt]');
        if (!card) return;
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        const max = 7;
        card.style.transform =
          `perspective(900px) rotateX(${round(-py * max, 2)}deg) rotateY(${round(px * max, 2)}deg) translate3d(0,-4px,0)`;
      }, { passive: true });

      doc.addEventListener('pointerout', e => {
        const card = e.target.closest('[data-tilt]');
        if (!card) return;
        if (e.relatedTarget && card.contains(e.relatedTarget)) return;
        card.style.transform = '';
      });
    }

    function spotlight() {
      doc.addEventListener('pointermove', e => {
        const node = e.target.closest('[data-spot]');
        if (!node) return;
        const r = node.getBoundingClientRect();
        node.style.setProperty('--mx', `${round(e.clientX - r.left, 1)}px`);
        node.style.setProperty('--my', `${round(e.clientY - r.top, 1)}px`);
      }, { passive: true });
    }

    function floaters() {
      const flos = $$('.flo');
      if (!flos.length) return;
      let mx = 0, my = 0, cx = 0, cy = 0;
      addEventListener('pointermove', e => {
        mx = (e.clientX / View.w - 0.5) * 2;
        my = (e.clientY / View.h - 0.5) * 2;
      }, { passive: true });

      Loop.add(() => {
        cx = lerp(cx, mx, 0.06);
        cy = lerp(cy, my, 0.06);
        const s = Math.min(Scroll.y, View.h * 1.4);
        for (const f of flos) {
          const d = parseFloat(f.dataset.depth) || 0.1;
          /* `translate`, not `transform` — .flo--ring/.flo--orb own
             transform via their spin/bob keyframes. */
          f.style.translate =
            `${round(cx * d * 90, 2)}px ${round(cy * d * 90 + s * d * 0.55, 2)}px`;
        }
      });
    }

    function init() {
      if (COARSE || REDUCE) return;
      magnets(); tilt(); spotlight(); floaters();
    }
    return { init };
  })();

  /* ════════════════════════════════════════════════════════════════════════
     08 · CHROME — nav, menu, theme, rail, progress, clocks, ticker
     ══════════════════════════════════════════════════════════════════════ */

  const Chrome = (() => {

    /* ── header ──────────────────────────────────────────────────────── */
    function nav() {
      const bar = $('#nav');
      if (!bar) return;
      Loop.add(() => {
        bar.classList.toggle('stuck', Scroll.y > 12);
        const hide = Scroll.y > 420 && Scroll.dir > 0 && !body.classList.contains('menu-open');
        bar.classList.toggle('hide', hide);
      });
    }

    /* ── mobile menu ─────────────────────────────────────────────────── */
    function menu() {
      const burger = $('#burger'), panel = $('#menu');
      if (!burger || !panel) return;

      const setOpen = open => {
        body.classList.toggle('menu-open', open);
        lockScroll(open);
        burger.setAttribute('aria-expanded', String(open));
        burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
        panel.setAttribute('aria-hidden', String(!open));
      };

      burger.addEventListener('click', () => setOpen(!body.classList.contains('menu-open')));
      panel.addEventListener('click', e => { if (e.target.closest('a')) setOpen(false); });
      addEventListener('keydown', e => {
        if (e.key === 'Escape' && body.classList.contains('menu-open')) setOpen(false);
      });
      panel.setAttribute('aria-hidden', 'true');
    }

    /* ── theme ───────────────────────────────────────────────────────── */
    function theme() {
      const btn = $('#themeBtn'), ico = $('#themeIco'), meta = $('meta[name="theme-color"]');
      const KEY = 'av-theme';

      const apply = (name, announce) => {
        html.setAttribute('data-theme', name);
        if (ico) ico.textContent = name === 'solar' ? '☀' : '☾';
        if (meta) meta.setAttribute('content', name === 'solar' ? '#F2EFE8' : '#05060B');
        try { localStorage.setItem(KEY, name); } catch (e) {}

        // Switch about photo based on theme
        const aboutPhoto = $('.about__photo img');
        if (aboutPhoto) {
          aboutPhoto.src = name === 'solar'
            ? 'images/ahnaf-abrar-musnad-light.webp'
            : 'images/ahnaf-abrar-musnad-dark.webp';
        }

        Backdrop.retheme();
        if (announce) toast(name === 'solar' ? 'Solar — light theme' : 'Midnight — dark theme');
      };

      let saved = null;
      try { saved = localStorage.getItem(KEY); } catch (e) {}
      apply(saved || (matchMedia('(prefers-color-scheme: light)').matches ? 'solar' : 'midnight'), false);

      const toggle = () =>
        apply(html.getAttribute('data-theme') === 'solar' ? 'midnight' : 'solar', true);

      if (btn) btn.addEventListener('click', toggle);
      return toggle;
    }

    /* ── accent colour picker ────────────────────────────────────────── */
    function accent() {
      const KEY = 'av-accent';
      const DEF = 'violet';
      const ROWS = $$('.swatches');
      if (!ROWS.length) return;

      const apply = (name, announce) => {
        html.setAttribute('data-accent', name);
        try { localStorage.setItem(KEY, name); } catch (e) {}
        ROWS.forEach(row => $$('.swatch', row).forEach(s =>
          s.classList.toggle('on', s.dataset.accent === name)));
        /* meta theme-color stays bg-toned — the address bar shouldn't
           flash violet/cyan on every swatch hover */
        Backdrop.retheme();
        /* keep radio semantics truthful */
        ROWS.forEach(row => $$('.swatch', row).forEach(s =>
          s.setAttribute('aria-checked', String(s.dataset.accent === name))));
        if (announce) toast(`Accent — ${name}`);
      };

      ROWS.forEach(row => row.addEventListener('click', e => {
        const s = e.target.closest('.swatch');
        if (s) apply(s.dataset.accent || DEF, true);
      }));

      let saved = null;
      try { saved = localStorage.getItem(KEY); } catch (e) {}
      apply(saved || DEF, false);
    }

    /* ── section rail + scroll progress ──────────────────────────────── */
    function rail() {
      const wrap = $('#rail'), prog = $('#prog');
      if (!wrap) return;

      const items = DATA.rail
        .map(([id, label]) => ({ id, label, node: doc.getElementById(id) }))
        .filter(i => i.node);

      items.forEach(item => {
        const b = el('button');
        b.type = 'button';
        b.dataset.label = item.label;
        b.setAttribute('aria-label', `Go to ${item.label}`);
        b.addEventListener('click', () => {
          item.node.scrollIntoView({ behavior: REDUCE ? 'auto' : 'smooth', block: 'start' });
        });
        wrap.appendChild(b);
        item.btn = b;
      });

      const remeasure = onMeasure(() => items.forEach(i => { i.top = absTop(i.node); }));
      remeasure();

      let active = -1;
      Loop.add(() => {
        if (prog) prog.style.transform = `scaleX(${round(Scroll.prog, 4)})`;
        const line = Scroll.y + View.h * 0.36;
        let idx = 0;
        for (let i = 0; i < items.length; i++) if (items[i].top <= line) idx = i;
        if (idx !== active) {
          if (items[active]) items[active].btn.classList.remove('on');
          items[idx].btn.classList.add('on');
          active = idx;
        }
      });
    }

    /* ── clocks ──────────────────────────────────────────────────────── */
    function clocks() {
      const a = $('#clock'), b = $('#clock2');
      if (!a && !b) return;
      /* FIX: was Europe/Lisbon (template leftover). Chattogram is GMT+6. */
      const long = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Dhaka', hour: '2-digit', minute: '2-digit',
        second: '2-digit', hour12: false
      });
      const short = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Dhaka', hour: '2-digit', minute: '2-digit', hour12: false
      });
      const tick = () => {
        const now = new Date();
        if (a) a.textContent = long.format(now);
        if (b) b.textContent = short.format(now);
      };
      tick();
      setInterval(tick, 1000);
    }

    /* ── ticker (skews with scroll velocity) ─────────────────────────── */
    function ticker() {
      const root = $('#ticker');
      if (!root) return;
      const rows = $$('.ticker__row', root);
      const markup = DATA.ticker.map(t => `<span>${t}</span>`).join('');
      rows.forEach(r => { r.innerHTML = markup; });

      if (REDUCE) return;
      Loop.add(() => {
        const sk = clamp(Scroll.vel * 0.035, -1.8, 1.8);
        root.style.transform = `skewY(${round(sk, 3)}deg)`;
      });
    }

    /* ── footer year ─────────────────────────────────────────────────── */
    function year() {
      const y = $('#yr');
      if (y) y.textContent = String(new Date().getFullYear());
    }

    function init() {
      nav(); menu(); rail(); clocks(); ticker(); year();
      accent();
      return theme();
    }
    return { init };
  })();

  /* ── global scroll-lock: position:fixed actually works on iOS/Android,
     overflow:hidden alone doesn't. Kept global so Menu and Modal share it. */
  function lockScroll(on) {
    if (on) {
      body.style.top = `-${window.scrollY}px`;
      body.classList.add('is-locked');
    } else {
      const y = -parseInt(body.style.top || '0', 10);
      body.classList.remove('is-locked');
      body.style.top = '';
      window.scrollTo(0, y);
    }
  }

  /* ── toast ─────────────────────────────────────────────────────────── */
  let toastTimer;
  function toast(msg) {
    const t = $('#toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('on'), 2600);
  }

  /* ════════════════════════════════════════════════════════════════════════
     09 · SCROLL-DRIVEN SECTIONS
     ══════════════════════════════════════════════════════════════════════ */

  /* ── About: words illuminate as the paragraph passes the reading line ── */
  function aboutWordfade() {
    const node = $('#aboutText');
    if (!node) return;

    /* split text nodes only, so the <em> stays intact */
    const walker = doc.createTreeWalker(node, NodeFilter.SHOW_TEXT, null);
    const texts = [];
    while (walker.nextNode()) texts.push(walker.currentNode);

    texts.forEach(n => {
      if (!n.nodeValue.trim()) return;
      const frag = doc.createDocumentFragment();
      n.nodeValue.split(/(\s+)/).forEach(part => {
        if (!part) return;
        if (/^\s+$/.test(part)) frag.appendChild(doc.createTextNode(part));
        else { const s = el('span', 'w'); s.textContent = part; frag.appendChild(s); }
      });
      n.parentNode.replaceChild(frag, n);
    });

    const words = $$('.w', node);
    if (REDUCE) { words.forEach(w => w.classList.add('lit')); return; }

    let top = 0, h = 0;
    onMeasure(() => { top = absTop(node); h = node.offsetHeight; })();

    let litCount = -1;
    Loop.add(() => {
      const start = top - View.h * 0.78;
      const end = top + h - View.h * 0.34;
      const p = clamp((Scroll.y - start) / Math.max(1, end - start));
      const n = Math.round(p * words.length);
      if (n === litCount) return;
      /* only touch the words that actually changed state */
      if (n > litCount) for (let i = Math.max(0, litCount); i < n; i++) words[i]?.classList.add('lit');
      else for (let i = litCount - 1; i >= n; i--) words[i]?.classList.remove('lit');
      litCount = n;
    });
  }

  /* ── Journey: vertical scroll drives horizontal travel ──────────────── */
  function journey() {
    const sect  = $('#journey');
    const track = $('#jTrack');
    const bar   = $('#jBar');
    const viewport = $('.journey__viewport');
    if (!sect || !track) return;

    track.innerHTML = '';
    DATA.journey.forEach((item) => {
      const card = el('article', 'jcard glass');
      card.setAttribute('data-tilt', '');
      const photoHtml = item.img
        ? `<img src="${item.img}" alt="${item.imgAlt || item.t}" width="${item.imgW || 900}" height="${item.imgH || 675}" loading="lazy" decoding="async" style="width:100%;height:100%;object-fit:cover;">`
        : `<div class="jcard__photo-placeholder"><span class="jcard__photo-text">No photo</span></div>`;
      card.innerHTML = `
        <div class="jcard__header">
          <span class="jcard__badge" aria-hidden="true">${item.badge}</span>
          <time class="jcard__yr" datetime="${item.datetime || ''}">${item.yr}</time>
          <h3 class="jcard__t">${item.t}</h3>
          <p class="jcard__s">${item.s}</p>
        </div>
        <div class="jcard__photo">
          ${photoHtml}
        </div>
        <div class="jcard__body">
          <p class="jcard__d">${item.d}</p>
          <div class="jcard__tags">${item.tags.map(t => `<span class="tag">${t}</span>`).join('')}</div>
        </div>`;
      track.appendChild(card);
    });

    /* reduced motion: become an honest horizontal scroller */
    if (REDUCE) {
      if (viewport) { viewport.style.overflowX = 'auto'; viewport.style.scrollSnapType = 'x proximity'; }
      sect.style.height = '';
      return;
    }

    let dist = 0, top = 0, span = 1;

    const layout = onMeasure(() => {
      if (SMALL) {
        sect.style.height = '';
        track.style.transform = '';
        dist = 0;
        return;
      }
      dist = Math.max(0, track.scrollWidth - View.w);
      sect.style.height = `${View.h + dist}px`;
      top = absTop(sect);
      span = Math.max(1, sect.offsetHeight - View.h);
    });
    layout();

    Loop.add(() => {
      if (SMALL || !dist) return;
      const p = clamp((Scroll.y - top) / span);
      track.style.transform = `translate3d(${round(-p * dist, 2)}px,0,0)`;
      if (bar) bar.style.transform = `scaleX(${round(p, 4)})`;
    });
  }

  /* ── Community: the timeline spine fills as you read it ─────────────── */
  function communityLine() {
    const wrap = $('#comm'), fill = $('#commFill');
    if (!wrap || !fill) return;
    if (REDUCE) { fill.style.transform = 'scaleY(1)'; return; }

    let top = 0, h = 0;
    onMeasure(() => { top = absTop(wrap); h = wrap.offsetHeight; })();

    Loop.add(() => {
      const start = top - View.h * 0.72;
      const end = top + h - View.h * 0.42;
      const p = clamp((Scroll.y - start) / Math.max(1, end - start));
      fill.style.transform = `scaleY(${round(p, 4)})`;
    });
  }

  /* ════════════════════════════════════════════════════════════════════════
     10 · SECTION MODULES
     ══════════════════════════════════════════════════════════════════════ */

  /* ── Skills radar ────────────────────────────────────────────────────
     The polygon tweens between disciplines and re-points --accent, which
     every glow, underline and focus ring downstream inherits.            */
  const Skills = (() => {
    const CX = 230, CY = 200, R = 142;

    function init() {
      const tabsWrap = $('#skillTabs');
      const web = $('#radarWeb');
      const area = $('#radarArea');
      const ptsG = $('#radarPts');
      const lblG = $('#radarLbls');
      const chipsWrap = $('#skillChips');
      if (!tabsWrap || !area) return;

      const sets = DATA.skills;
      let active = 0;
      let current = sets[0].axes.map(() => 0);
      let target = sets[0].axes.map(a => a[1]);
      let tweening = null;

      /* tabs — clear pre-rendered SEO markup before attaching interactive controls */
      tabsWrap.innerHTML = '';
      sets.forEach((s, i) => {
        const b = el('button', 'stab');
        b.type = 'button';
        b.setAttribute('role', 'tab');
        b.setAttribute('aria-selected', String(i === 0));
        b.setAttribute('aria-controls', 'radarSvg');
        b.id = `stab-${s.id}`;
        b.innerHTML = `
          <span class="stab__i" aria-hidden="true">${s.icon}</span>
          <span>
            <span class="stab__t">${s.name}</span><br>
            <span class="stab__s">${s.sub}</span>
          </span>
          <span class="stab__pct">${s.pct}%</span>`;
        b.addEventListener('click', () => select(i));
        b.addEventListener('pointerenter', () => { if (!COARSE) preview(i); });
        tabsWrap.appendChild(b);
      });

      /* web: concentric rings + axis spokes, rebuilt per axis count */
      function drawWeb(n) {
        web.innerHTML = '';
        for (let k = 4; k >= 1; k--) {
          const r = (R * k) / 4;
          const pts = [];
          for (let i = 0; i < n; i++) {
            const a = (-90 + (360 / n) * i) * Math.PI / 180;
            pts.push(`${round(CX + Math.cos(a) * r, 2)},${round(CY + Math.sin(a) * r, 2)}`);
          }
          web.appendChild(svgEl('polygon', { points: pts.join(' ') }));
        }
        for (let i = 0; i < n; i++) {
          const a = (-90 + (360 / n) * i) * Math.PI / 180;
          web.appendChild(svgEl('line', {
            x1: CX, y1: CY,
            x2: round(CX + Math.cos(a) * R, 2),
            y2: round(CY + Math.sin(a) * R, 2)
          }));
        }
      }

      function pointFor(i, n, v) {
        const a = (-90 + (360 / n) * i) * Math.PI / 180;
        const r = (R * v) / 100;
        return [CX + Math.cos(a) * r, CY + Math.sin(a) * r];
      }

      function paint() {
        const n = current.length;
        area.setAttribute('points', current.map((v, i) => {
          const [x, y] = pointFor(i, n, v);
          return `${round(x, 2)},${round(y, 2)}`;
        }).join(' '));

        const circles = ptsG.children;
        for (let i = 0; i < n; i++) {
          const [x, y] = pointFor(i, n, current[i]);
          circles[i].setAttribute('cx', round(x, 2));
          circles[i].setAttribute('cy', round(y, 2));
        }
      }

      function buildNodes(set) {
        const n = set.axes.length;
        drawWeb(n);
        ptsG.innerHTML = '';
        lblG.innerHTML = '';

        set.axes.forEach((axis, i) => {
          const c = svgEl('circle', { class: 'radar__pt', r: 3.6, cx: CX, cy: CY });
          ptsG.appendChild(c);

          const a = (-90 + (360 / n) * i) * Math.PI / 180;
          const lx = CX + Math.cos(a) * (R + 30);
          const ly = CY + Math.sin(a) * (R + 30);
          const anchor = Math.abs(Math.cos(a)) < 0.25 ? 'middle' : (Math.cos(a) > 0 ? 'start' : 'end');

          const label = svgEl('text', {
            class: 'radar__lbl', x: round(lx, 1), y: round(ly, 1),
            'text-anchor': anchor, 'dominant-baseline': 'middle'
          });
          label.textContent = axis[0];

          const val = svgEl('text', {
            class: 'radar__val', x: round(lx, 1), y: round(ly + 13, 1),
            'text-anchor': anchor, 'dominant-baseline': 'middle'
          });
          val.textContent = axis[1] + '%';

          /* hover an axis to isolate it */
          const hot = on => {
            label.classList.toggle('hot', on);
            val.classList.toggle('hot', on);
            c.setAttribute('r', on ? 6 : 3.6);
          };
          [label, c].forEach(node => {
            node.style.cursor = 'pointer';
            node.addEventListener('pointerenter', () => hot(true));
            node.addEventListener('pointerleave', () => hot(false));
          });

          lblG.appendChild(label);
          lblG.appendChild(val);
        });
      }

      function tweenTo(values) {
        target = values.slice();
        if (REDUCE) { current = target.slice(); paint(); return; }
        if (tweening) tweening();
        const from = current.slice();
        const t0 = performance.now();
        const dur = 620;
        /* FIX: same argument-order bug as countUp — the callback's `now`
           was receiving dt, so t was always 0 and the polygon stayed
           collapsed at the centre. Read the clock inside instead. */
        tweening = Loop.add(() => {
          const t = easeOutCubic(clamp((performance.now() - t0) / dur));
          for (let i = 0; i < target.length; i++) current[i] = lerp(from[i] ?? 0, target[i], t);
          paint();
          if (t >= 1) { tweening(); tweening = null; }
        });
      }

      function renderChips(set) {
        if (!chipsWrap) return;
        chipsWrap.innerHTML = '';
        set.chips.forEach((c, i) => {
          const chip = el('span', 'chip', c);
          chip.style.transitionDelay = `${i * 18}ms`;
          chipsWrap.appendChild(chip);
        });
      }

      let previewTimer;
      function preview(i) {
        clearTimeout(previewTimer);
        previewTimer = setTimeout(() => { if (i !== active) tweenTo(sets[i].axes.map(a => a[1])); }, 90);
      }

      function select(i) {
        clearTimeout(previewTimer);
        active = i;
        const set = sets[i];


        $$('.stab', tabsWrap).forEach((b, k) => b.setAttribute('aria-selected', String(k === i)));
        /* inline --accent overrides the picker's [data-accent] rule while a
           tab is hovered/selected — restoring '' hands control back to it */
        html.style.setProperty('--accent', set.accent);
        buildNodes(set);
        current = set.axes.map(() => 0);
        paint();
        tweenTo(set.axes.map(a => a[1]));
        renderChips(set);
      }

      /* keyboard: tablist arrow navigation */
      tabsWrap.addEventListener('keydown', e => {
        const keys = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };
        if (!(e.key in keys)) return;
        e.preventDefault();
        const next = (active + keys[e.key] + sets.length) % sets.length;
        select(next);


        $$('.stab', tabsWrap)[next].focus();
      });

      /* restore the tab's accent when the pointer leaves the list,
         then hand --accent back to the user's chosen colour       */
      tabsWrap.addEventListener('pointerleave', () => {
        if (!COARSE) tweenTo(sets[active].axes.map(a => a[1]));
        html.style.removeProperty('--accent');
      });

      buildNodes(sets[0]);
      paint();
      renderChips(sets[0]);
      /* no inline --accent at boot — leave it to [data-accent]. The radar
         still highlights the hovered tab via select(); the picker owns it
         before and after. */

      /* animate in when the section arrives */
      Reveal.onEnter($('#skills'), () => tweenTo(sets[active].axes.map(a => a[1])));
    }

    return { init };
  })();

  /* ── Generative canvas art (case studies + the bento plot tile) ────── */
  const Art = (() => {
    const scenes = [];

    function make(canvas, kind) {
      const ctx = canvas.getContext('2d', { alpha: true });
      const scene = { canvas, ctx, kind, visible: false, w: 0, h: 0, t: rand(0, 1000), trail: [] };

      scene.size = () => {
        const r = canvas.getBoundingClientRect();
        if (!r.width || !r.height) return;
        const d = Math.min(DPR, 1.5);
        scene.w = r.width; scene.h = r.height;
        canvas.width = Math.round(r.width * d);
        canvas.height = Math.round(r.height * d);
        ctx.setTransform(d, 0, 0, d, 0, 0);
        if (kind === 'plot') ctx.clearRect(0, 0, scene.w, scene.h);
      };

      scene.size();
      scenes.push(scene);

      new IntersectionObserver(es => {
        scene.visible = es[0].isIntersecting;
      }, { rootMargin: '120px' }).observe(canvas);

      return scene;
    }

    /* ── renderers ───────────────────────────────────────────────────── */
    const draw = {
      /* concentric orbits — commerce / flow */
      orbit(s, t) {
        const { ctx, w, h } = s;
        ctx.clearRect(0, 0, w, h);
        const cx = w * 0.5, cy = h * 0.5;
        const cols = [cssVar('--v'), cssVar('--c'), cssVar('--p')];
        for (let ring = 0; ring < 4; ring++) {
          const r = (Math.min(w, h) * 0.14) * (ring + 1);
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.strokeStyle = hexToRgba(cols[ring % 3], 0.13);
          ctx.lineWidth = 1;
          ctx.stroke();

          const count = 5 + ring * 3;
          for (let i = 0; i < count; i++) {
            const a = t * 0.00016 * (ring % 2 ? -1 : 1) * (1 + ring * 0.35) + (Math.PI * 2 * i) / count;
            const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
            const g = ctx.createRadialGradient(x, y, 0, x, y, 9);
            g.addColorStop(0, hexToRgba(cols[(ring + i) % 3], 0.95));
            g.addColorStop(1, hexToRgba(cols[(ring + i) % 3], 0));
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.fill();
          }
        }
      },

      /* stacked sine ribbons — data narrative */
      wave(s, t) {
        const { ctx, w, h } = s;
        ctx.clearRect(0, 0, w, h);
        const lines = 26;
        for (let i = 0; i < lines; i++) {
          const p = i / (lines - 1);
          const y0 = h * 0.16 + p * h * 0.68;
          ctx.beginPath();
          for (let x = 0; x <= w; x += 8) {
            const k = x / w;
            const y = y0
              + Math.sin(k * 5.5 + t * 0.0008 + i * 0.28) * (16 + i * 0.7)
              + Math.sin(k * 13 - t * 0.0004) * 5;
            x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
          }
          const c = i % 3 === 0 ? cssVar('--c') : i % 3 === 1 ? cssVar('--v') : cssVar('--p');
          ctx.strokeStyle = hexToRgba(c, 0.10 + Math.abs(Math.sin(i * 0.4 + t * 0.0006)) * 0.30);
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
      },

      /* displaced dot grid — design system */
      grid(s, t) {
        const { ctx, w, h } = s;
        ctx.clearRect(0, 0, w, h);
        const step = 22;
        const cols = [cssVar('--a'), cssVar('--c'), cssVar('--v')];
        for (let y = step; y < h; y += step) {
          for (let x = step; x < w; x += step) {
            const d = Math.hypot(x - w * 0.5, y - h * 0.55);
            const wave = Math.sin(d * 0.035 - t * 0.0016);
            const r = 1 + Math.max(0, wave) * 2.4;
            ctx.beginPath();
            ctx.arc(x + wave * 3, y + wave * 3, r, 0, Math.PI * 2);
            ctx.fillStyle = hexToRgba(cols[(x + y) % 3 | 0], 0.18 + Math.max(0, wave) * 0.55);
            ctx.fill();
          }
        }
      },

      /* audit bars — rescue project */
      bars(s, t) {
        const { ctx, w, h } = s;
        ctx.clearRect(0, 0, w, h);
        const n = 30, gap = 4;
        const bw = (w - gap * (n + 1)) / n;
        for (let i = 0; i < n; i++) {
          const p = i / n;
          const amp = (Math.sin(p * 7 + t * 0.0011) * 0.5 + 0.5) * (0.25 + p * 0.55);
          const bh = h * (0.12 + amp * 0.7);
          const x = gap + i * (bw + gap);
          const g = ctx.createLinearGradient(0, h - bh, 0, h);
          g.addColorStop(0, hexToRgba(cssVar('--ok'), 0.85));
          g.addColorStop(1, hexToRgba(cssVar('--c'), 0.06));
          ctx.fillStyle = g;
          ctx.beginPath();
          if (ctx.roundRect) ctx.roundRect(x, h - bh, bw, bh, 3);
          else ctx.rect(x, h - bh, bw, bh);
          ctx.fill();
        }
      },

      /* flow-field plotter — the bento generative tile */
      plot(s, t) {
        const { ctx, w, h } = s;
        if (!s.agents) {
          s.agents = Array.from({ length: TIER === 'low' ? 18 : 40 }, () => ({
            x: Math.random() * w, y: Math.random() * h, life: rand(0, 260)
          }));
        }
        /* fade instead of clear → pen-plotter trails */
        ctx.globalCompositeOperation = 'destination-out';
        ctx.fillStyle = 'rgba(0,0,0,0.012)';
        ctx.fillRect(0, 0, w, h);
        ctx.globalCompositeOperation = 'source-over';

        const cols = [cssVar('--v'), cssVar('--c'), cssVar('--p'), cssVar('--a')];
        s.agents.forEach((a, i) => {
          const angle =
            Math.sin(a.x * 0.008 + t * 0.0003) * 2 +
            Math.cos(a.y * 0.009 - t * 0.00022) * 2;
          const nx = a.x + Math.cos(angle) * 1.25;
          const ny = a.y + Math.sin(angle) * 1.25;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(nx, ny);
          ctx.strokeStyle = hexToRgba(cols[i % 4], 0.22);
          ctx.lineWidth = 0.9;
          ctx.stroke();
          a.x = nx; a.y = ny; a.life--;
          if (a.life < 0 || a.x < 0 || a.x > w || a.y < 0 || a.y > h) {
            a.x = Math.random() * w; a.y = Math.random() * h; a.life = rand(120, 320);
          }
        });
      }
    };

    function init() {
      onMeasure(() => scenes.forEach(s => s.size()));

      if (REDUCE) {
        scenes.forEach(s => { s.size(); draw[s.kind] && draw[s.kind](s, 1200); });
        return;
      }
      Loop.add((dt, now) => {
        for (const s of scenes) {
          if (!s.visible || !s.w) continue;
          draw[s.kind] && draw[s.kind](s, now);
        }
      });
    }

    return { make, init };
  })();

  /* ── Work: sticky case stack + modal ────────────────────────────────── */
  const Work = (() => {
    let items = [];

    function build() {
      const wrap = $('#cases');
      if (!wrap) return;
      wrap.innerHTML = '';
      items = [];

      DATA.cases.forEach((c, i) => {
        const node = el('article', 'case');
        node.style.setProperty('--i', i);
        node.setAttribute('data-cursor', 'Projects');
        node.setAttribute('role', 'button');
        node.setAttribute('tabindex', '0');
        node.setAttribute('aria-label', `${c.title} — open project breakdown`);
        node.innerHTML = `
          <div class="case__body">
            <p class="case__meta">
              <span class="idx">${String(i + 1).padStart(2, '0')}</span>
              <time datetime="${c.year}">${c.year}</time><span>·</span><span>${c.client}</span><span>·</span><span>${c.kind}</span>
            </p>
            <h3 class="case__t">${c.title}</h3>
            <p class="case__d">${c.desc}</p>
            <div class="case__kpis">
              ${c.kpis.map(k => `<div><b>${k[0]}</b><span>${k[1]}</span></div>`).join('')}
            </div>
            <div class="case__stack">${c.stack.map(s => `<span class="tag">${s}</span>`).join('')}</div>
            <div class="case__actions">
              <span class="btn" aria-hidden="true">Read the projects <span class="ar">↗</span></span>
              ${c.repo ? `<a class="tag" href="${c.repo}" target="_blank" rel="noopener noreferrer" data-ext aria-label="Open ${c.title} (${c.repoLabel || 'Project'})">${c.repoLabel || 'View'} ↗</a>` : ''}
            </div>
          </div>
          <div class="case__art">
            <img src="${c.img}" alt="${c.imgAlt || c.title}" width="${c.imgW || 1200}" height="${c.imgH || 675}" loading="lazy" decoding="async">
            <span class="case__shine" aria-hidden="true"></span>
            <span class="case__num" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span>
          </div>`;

        node.addEventListener('click', e => {
          if (e.target.closest('a[data-ext]')) return;
          Modal.open(i);
        });
        node.addEventListener('keydown', e => {
          if (e.target.closest('a[data-ext]')) return;
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); Modal.open(i); }
        });

        wrap.appendChild(node);
        items.push(node);
      });
    }

    /* depth cue: cards recede slightly as the next one climbs over them */
    function stack() {
      if (REDUCE) return;
      const tops = [];
      onMeasure(() => {
        tops.length = 0;
        items.forEach(n => tops.push(absTop(n)));
      })();

      Loop.add(() => {
        if (mqCases.matches) return;
        for (let i = 0; i < items.length - 1; i++) {
          const nextTop = tops[i + 1] - Scroll.y;
          const stickTop = View.h * 0.09 + i * 16;
          const p = clamp(1 - (nextTop - stickTop) / (View.h * 0.9));
          items[i].style.transform = `scale(${round(1 - p * 0.055, 4)}) translate3d(0,${round(-p * 12, 2)}px,0)`;
          items[i].style.filter = p > 0.02 ? `brightness(${round(1 - p * 0.22, 3)})` : '';
        }
      });
    }

    function init() { build(); stack(); }
    return { init };
  })();

  /* ── Case-study modal ───────────────────────────────────────────────── */
  const Modal = (() => {
    const root = $('#modal');
    const panel = $('#mPanel');
    const bodyEl = $('#mBody');
    let lastFocus = null;

    function render(c) {
      bodyEl.innerHTML = `
        <p class="case__meta" style="margin-bottom:.9rem">
          <span class="idx">${c.year}</span><span>·</span><span>${c.client}</span><span>·</span><span>${c.kind}</span>
        </p>
        <h3 id="mTitle">${c.title}</h3>
        <p class="dim">${c.desc}</p>

        <div class="case__kpis" style="margin-top:1.6rem">
          ${c.kpis.map(k => `<div><b>${k[0]}</b><span>${k[1]}</span></div>`).join('')}
        </div>

        <div class="modal__sec"><h4>Role</h4><p>${c.role}</p></div>
        <div class="modal__sec"><h4>The problem</h4><p>${c.problem}</p></div>
        <div class="modal__sec"><h4>Approach</h4>
          <ul class="modal__list">${c.approach.map(a => `<li>${a}</li>`).join('')}</ul>
        </div>
        <div class="modal__sec"><h4>Outcome</h4>
          <ul class="modal__list">${c.outcome.map(o => `<li>${o}</li>`).join('')}</ul>
        </div>
        <div class="modal__sec"><h4>Stack</h4>
          <div class="case__stack">${c.stack.map(s => `<span class="tag">${s}</span>`).join('')}</div>
        </div>
        ${c.repo ? `<div class="modal__sec"><a class="btn" href="${c.repo}" target="_blank" rel="noopener noreferrer">View Project <span class="ar">↗</span></a></div>` : ''}`;
    }

    function open(i) {
      const c = DATA.cases[i];
      if (!c || !root) return;
      lastFocus = doc.activeElement;
      render(c);
      root.classList.add('on');
      root.setAttribute('aria-hidden', 'false');
      lockScroll(true);
      panel.scrollTop = 0;
      /* Android: the panel paints but doesn't hit-test until its GPU
         layer is flushed. The class change above plus one compulsory
         reflow is enough; adding translateZ(0) makes doubly sure. */
      panel.getBoundingClientRect();
      panel.style.transform = 'translateZ(0)';
      requestAnimationFrame(() => {
        panel.style.transform = '';
        panel.focus({ preventScroll: true });
      });
    }

    function close() {
      if (!root || !root.classList.contains('on')) return;
      root.classList.remove('on');
      root.setAttribute('aria-hidden', 'true');
      lockScroll(false);
      if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
    }

    function init() {
      if (!root) return;
      root.addEventListener('click', e => { if (e.target.closest('[data-close]')) close(); });
      addEventListener('keydown', e => {
        if (!root.classList.contains('on')) return;
        if (e.key === 'Escape') { close(); return; }
        if (e.key !== 'Tab') return;
        /* focus trap */
        const f = $$('a[href],button,textarea,input,select,[tabindex]:not([tabindex="-1"])', panel)
          .filter(n => n.offsetParent !== null);
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && doc.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && doc.activeElement === last) { e.preventDefault(); first.focus(); }
      });
    }

    return { init, open, close };
  })();

  /* ── Toolkit marquees ───────────────────────────────────────────────── */
  function toolkit() {
    const a = $('#stackA'), b = $('#stackB');
    const fill = (node, list) => {
      if (!node) return;
      const markup = list
        .map(([i, name]) => `<span class="pill"><i aria-hidden="true">${i}</i>${name}</span>`)
        .join('');
      /* duplicated once so the -100% keyframe loops seamlessly */
      node.innerHTML = markup + markup;
    };
    fill(a, DATA.stackA);
    fill(b, DATA.stackB);
  }

  /* ── Bento extras: chessboard + plotter canvas ──────────────────────────
     NOTE: neither #board nor .tile--a .genart currently exists in the HTML
     (the interests tiles use <img> instead). Both branches no-op safely —
     add the markup hooks if you ever want these back.                     */
  function bento() {
    const board = $('#board');
    if (board) {
      const frag = doc.createDocumentFragment();
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const cell = el('i');
          if ((r + c) % 2 === 1) cell.className = 'b';
          if (r === 5 && c === 3) cell.className = 'k'; /* the knight */
          frag.appendChild(cell);
        }
      }
      board.appendChild(frag);
    }

    const plot = $('.tile--a .genart');
    if (plot) Art.make(plot, 'plot');
  }


  /* ── Contact: copy-to-clipboard + validated form ────────────────────── */
  function contact() {
    const mail = $('#mailLink');
    if (mail) {
      mail.addEventListener('click', async e => {
        /* let modified clicks and touch users fall through to mailto: */
        if (e.metaKey || e.ctrlKey || COARSE) return;
        e.preventDefault();
        const address = mail.textContent.trim();
        try {
          await navigator.clipboard.writeText(address);
          toast('Email copied — talk soon');
        } catch (err) {
          window.location.href = `mailto:${address}`;
        }
      });
    }

    const form = $('#form');
    if (!form) return;
    const msg = $('#formMsg');
    const fields = {
      fn: { node: $('#fn'), test: v => v.trim().length >= 2, err: 'A name, even a short one.' },
      fe: { node: $('#fe'), test: v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()), err: 'That email looks incomplete.' },
      fm: { node: $('#fm'), test: v => v.trim().length >= 12, err: 'A sentence or two about the project.' }
    };

    Object.values(fields).forEach(f => {
      if (!f.node) return;
      f.node.addEventListener('input', () => {
        f.node.closest('.field')?.classList.remove('invalid');
        if (msg) msg.textContent = '';
      });
    });

    form.addEventListener('submit', async e => {
      e.preventDefault();
      let firstBad = null;
      for (const key in fields) {
        const f = fields[key];
        if (!f.node) continue;
        const ok = f.test(f.node.value);
        f.node.closest('.field')?.classList.toggle('invalid', !ok);
        if (!ok && !firstBad) firstBad = f;
      }
      if (firstBad) {
        if (msg) msg.textContent = firstBad.err;
        firstBad.node.focus();
        return;
      }

      const btn = $('button[type="submit"]', form);
      if (btn) { btn.disabled = true; btn.style.opacity = '.6'; }
      if (msg) msg.textContent = 'Sending…';

      try {
        const response = await fetch('https://api.web3forms.com/submit', {
          method: 'POST',
          headers: { 'Accept': 'application/json' },
          body: new FormData(form)
        });
        const result = await response.json();
        if (result.success) {
          form.reset();
          if (msg) msg.textContent = "Message sent — thanks! I'll get back to you soon.";
          toast('Thanks — message sent');
        } else {
          if (msg) msg.textContent = 'Something went wrong. Please try again.';
        }
      } catch (err) {
        if (msg) msg.textContent = 'Network error — please try again.';
      } finally {
        if (btn) { btn.disabled = false; btn.style.opacity = ''; }
      }
    });
  }

  /* ════════════════════════════════════════════════════════════════════════
     11 · DELIGHT — shortcuts, konami, console
     ══════════════════════════════════════════════════════════════════════ */

  function delight(toggleTheme) {
    const typing = () => {
      const t = doc.activeElement;
      return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
    };

    addEventListener('keydown', e => {
      if (typing() || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 't' || e.key === 'T') toggleTheme();
      if (e.key === 'g' || e.key === 'G') {
        $('#work')?.scrollIntoView({ behavior: REDUCE ? 'auto' : 'smooth' });
      }
    });

    /* ── konami: hue drift across the whole token palette ─────────────── */
    const SEQ = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown',
                 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
    let idx = 0, party = null;

    addEventListener('keydown', e => {
      if (typing()) return;
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      idx = (k === SEQ[idx]) ? idx + 1 : (k === SEQ[0] ? 1 : 0);
      if (idx !== SEQ.length) return;
      idx = 0;

      if (party) {
        party();
        party = null;
        ['--v', '--c', '--p', '--a'].forEach(v => html.style.removeProperty(v));
        Backdrop.retheme();
        toast('Back to normal');
        return;
      }
      toast('◈ Chromatic mode — press the code again to stop');
      let hue = 0;
      party = Loop.add(dt => {
        hue = (hue + dt * 0.035) % 360;
        html.style.setProperty('--v', `hsl(${hue} 88% 66%)`);
        html.style.setProperty('--c', `hsl(${(hue + 90) % 360} 85% 60%)`);
        html.style.setProperty('--p', `hsl(${(hue + 190) % 360} 88% 66%)`);
        html.style.setProperty('--a', `hsl(${(hue + 280) % 360} 90% 64%)`);
      });
    });

    if (!COARSE) {
      const s = 'color:#7C5CFF;font:600 13px ui-monospace,monospace';
      console.log('%c◈ AHNAF ABRAR MUSNAD — hand-built, no frameworks.', s);
      console.log('%cShortcuts: T theme · G work · ↑↑↓↓←→←→BA ¯\\_(ツ)_/¯', 'color:#878DA8;font:12px ui-monospace,monospace');
    }
  }

  /* ════════════════════════════════════════════════════════════════════════
     12 · BOOT
     ══════════════════════════════════════════════════════════════════════ */

  function boot() {
    Loop.start();
    Loader.run();

    const toggleTheme = Chrome.init();
    Backdrop.init();
    Cursor.init();

    /* content generation before first measure so offsets are correct */
    journey();
    Skills.init();
    Work.init();
    Modal.init();
    toolkit();
    bento();
    contact();
    aboutWordfade();
    communityLine();
    Art.init();

    measureAll();

    /* reveals only start once the curtains are up */
    Loader.onDone(() => {
      Reveal.init();
      Pointer.init();
      measureAll();
      /* the hero is above the fold — nudge it in immediately */
      requestAnimationFrame(() => {


        $$('#hero [data-reveal], #hero .split[data-anim]').forEach(n => n.classList.add('in'));
      });
    });

    delight(toggleTheme);

    /* ── responsive plumbing ───────────────────────────────────────────── */
    addEventListener('resize', debounce(() => { measureAll(); Reveal.resplit(); }, 180), { passive: true });
    addEventListener('orientationchange', debounce(measureAll, 260));

    /* page height changes as images/fonts settle */
    if ('ResizeObserver' in window) {
      new ResizeObserver(debounce(measureAll, 200)).observe(doc.body);
    }
    addEventListener('load', () => setTimeout(measureAll, 120));

    mqReduce.addEventListener?.('change', e => {
      REDUCE = e.matches;
      location.reload(); /* the honest way to swap two very different modes */
    });

    /* anchor links: respect reduced motion and close the menu */
    doc.addEventListener('click', e => {
      const a = e.target.closest('a[href^="#"]');
      if (!a) return;
      const id = a.getAttribute('href').slice(1);
      if (!id) return;
      const target = doc.getElementById(id);
      if (!target) return;
      e.preventDefault();
      const wasMenuOpen = body.classList.contains('menu-open');
      body.classList.remove('menu-open');
      $('#burger')?.setAttribute('aria-expanded', 'false');
      /* releasing the body lock restores scrollY to where the menu was
         opened — let the restore happen, then scroll to the target    */
      lockScroll(false);
      if (wasMenuOpen) {
        setTimeout(() => target.scrollIntoView({ behavior: 'auto', block: 'start' }), 0);
        history.replaceState(null, '', `#${id}`);
        return;
      }
      target.scrollIntoView({ behavior: REDUCE ? 'auto' : 'smooth', block: 'start' });
      history.replaceState(null, '', `#${id}`);
    });
  }

  doc.readyState === 'loading'
    ? doc.addEventListener('DOMContentLoaded', boot, { once: true })
    : boot();

})();