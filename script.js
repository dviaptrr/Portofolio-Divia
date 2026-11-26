(() => {
  "use strict";

  const qs = (sel, root = document) => root.querySelector(sel);
  const qsa = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const EMAIL_ADDRESS = "divia.simanjuntak@email.com";
  const SECTION_IDS = ["home", "about", "skills", "projects", "contact"];

  const createNotice = () => {
    const el = document.createElement("div");
    el.className = "notice";
    el.setAttribute("role", "status");
    el.setAttribute("aria-live", "polite");
    document.body.appendChild(el);

    let timer = null;
    return (msg) => {
      window.clearTimeout(timer);
      el.textContent = msg;
      el.classList.add("is-shown");
      timer = window.setTimeout(() => el.classList.remove("is-shown"), 3600);
    };
  };

  const notify = createNotice();

  const setupNavigation = () => {
    const topbar = qs("#topbar");
    const navWrap = qs("#main-nav");
    const navLinks = qsa(".nav-item");
    const pill = qs(".nav-pill");
    const sections = SECTION_IDS.map((id) => document.getElementById(id)).filter(Boolean);

    let currentId = "home";
    let ticking = false;
    let locked = false;
    let unlockTimer = null;

    const releaseLock = () => {
      if (unlockTimer) {
        window.clearTimeout(unlockTimer);
        unlockTimer = null;
      }
      locked = false;
    };

    window.addEventListener("wheel", releaseLock, { passive: true });
    window.addEventListener("touchstart", releaseLock, { passive: true });

    const syncTopbar = () => {
      if (topbar) topbar.classList.toggle("is-scrolled", window.scrollY > 12);
    };

    const movePill = (link) => {
      if (!link || !pill || !navWrap) return;
      const navRect = navWrap.getBoundingClientRect();
      const linkRect = link.getBoundingClientRect();
      const left = linkRect.left - navRect.left;

      pill.style.transform = `translate3d(${left.toFixed(1)}px, 0, 0)`;
      pill.style.width = `${linkRect.width.toFixed(1)}px`;
      pill.style.opacity = "1";
    };

    const setActive = (id) => {
      if (currentId === id && pill && pill.style.opacity === "1") return;
      currentId = id;

      let activeLink = null;
      navLinks.forEach((link) => {
        const isMatch = link.dataset.section === id || link.getAttribute("href") === `#${id}`;
        link.classList.toggle("is-active", isMatch);
        if (isMatch) {
          link.setAttribute("aria-current", "location");
          activeLink = link;
        } else {
          link.removeAttribute("aria-current");
        }
      });

      if (activeLink) movePill(activeLink);
    };

    const getScrollTargetY = (section) => {
      if (section.id === "home") return 0;

      const docMax = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      const rectTop = section.getBoundingClientRect().top + window.scrollY;

      if (section.id === "contact") {
        return Math.min(docMax, Math.max(0, Math.round(rectTop)));
      }

      const barHeight = topbar ? topbar.getBoundingClientRect().height : 68;
      const padTop = parseFloat(window.getComputedStyle(section).paddingTop) || 0;
      const breathing = window.innerWidth < 680 ? 18 : 28;
      const offset = Math.max(0, barHeight + breathing - padTop);

      return Math.min(docMax, Math.max(0, Math.round(rectTop - offset)));
    };

    const detectSection = () => {
      const y = window.scrollY;
      const vh = window.innerHeight;
      const docHeight = document.documentElement.scrollHeight;

      if (y < 60) return "home";
      if (y + vh >= docHeight - 60) return "contact";

      const barHeight = topbar ? topbar.getBoundingClientRect().height : 68;
      const probe = y + barHeight + Math.min(180, vh * 0.25);

      let matched = "home";
      for (let i = 0; i < sections.length; i += 1) {
        const top = sections[i].getBoundingClientRect().top + y;
        if (probe >= top) matched = sections[i].id;
      }
      return matched;
    };

    const onScroll = () => {
      syncTopbar();
      if (locked || ticking) return;

      ticking = true;
      window.requestAnimationFrame(() => {
        if (!locked) setActive(detectSection());
        ticking = false;
      });
    };

    window.addEventListener("scroll", onScroll, { passive: true });

    const refreshPill = () => {
      const active = qs(".nav-item.is-active") || navLinks[0];
      if (active) movePill(active);
    };

    window.addEventListener("resize", refreshPill, { passive: true });
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(refreshPill);
    }

    syncTopbar();
    window.requestAnimationFrame(refreshPill);

    qsa('a[href^="#"]').forEach((anchor) => {
      const href = anchor.getAttribute("href");
      if (!href || href === "#") return;

      const targetId = href.slice(1);
      const target = document.getElementById(targetId);
      if (!target) return;

      anchor.addEventListener("click", (ev) => {
        ev.preventDefault();

        const destY = getScrollTargetY(target);
        const alreadyThere = Math.abs(window.scrollY - destY) < 4;

        locked = true;
        setActive(targetId);

        if (alreadyThere || reducedMotion) {
          window.scrollTo(0, destY);
          releaseLock();
          return;
        }

        window.scrollTo({ top: destY, behavior: "smooth" });

        if ("onscrollend" in window) {
          window.addEventListener("scrollend", releaseLock, { once: true });
        }

        if (unlockTimer) window.clearTimeout(unlockTimer);
        const distance = Math.abs(window.scrollY - destY);
        const waitMs = Math.min(950, Math.max(400, Math.round(distance * 0.45) + 200));
        unlockTimer = window.setTimeout(releaseLock, waitMs);
      });
    });
  };

  const setupReveal = () => {
    const items = qsa("[data-reveal]");
    if (!items.length) return;

    items.forEach((el) => {
      const delay = Number(el.dataset.delay || 0);
      if (delay > 0) el.style.setProperty("--reveal-delay", `${delay}ms`);
    });

    if (!("IntersectionObserver" in window) || reducedMotion) {
      items.forEach((el) => el.classList.add("is-shown"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-shown");
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.1, rootMargin: "0px 0px -5% 0px" }
    );

    items.forEach((el) => observer.observe(el));
  };

  const setupComingSoonLinks = () => {
    document.addEventListener("click", (ev) => {
      const link = ev.target.closest("[data-coming-soon]");
      if (!link) return;
      ev.preventDefault();
      const channel = link.dataset.channel;
      notify(
        channel
          ? `Tautan ${channel} belum ditambahkan. Perbarui URL-nya di file HTML.`
          : "Tautan ini belum ditambahkan. Perbarui URL-nya di file HTML."
      );
    });
  };

  const mountSkillWheel = (stageId, items, animName) => {
    const stage = document.getElementById(stageId);
    if (!stage) return;

    const buildCardUri = (item) => {
      const id = `${animName}_${item.name.replace(/[^a-zA-Z0-9]/g, "")}`;
      const markup = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 380 214" width="380" height="214">
        <defs>
          <linearGradient id="card_${id}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#FFFFFF"/>
            <stop offset="65%" stop-color="#FCF7F9"/>
            <stop offset="100%" stop-color="#FFF0F5"/>
          </linearGradient>
        </defs>
        <rect x="3" y="3" width="374" height="208" rx="20" fill="url(#card_${id})" stroke="rgba(217, 140, 163, 0.38)" stroke-width="1.6"/>
        <circle cx="340" cy="38" r="70" fill="${item.color}" fill-opacity="0.06"/>
        <rect x="28" y="28" width="56" height="56" rx="16" fill="${item.color}" fill-opacity="0.1" stroke="${item.color}" stroke-opacity="0.25" stroke-width="1.5"/>
        <g transform="translate(56, 56)">${item.icon}</g>
        <text x="28" y="132" fill="#2E2226" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif" font-size="22" font-weight="700" letter-spacing="-0.3">${item.name}</text>
        <text x="28" y="162" fill="#7D6B71" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif" font-size="13" font-weight="500">${item.note}</text>
      </svg>`;
      return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
    };

    const cardUris = items.map(buildCardUri);
    cardUris.forEach((src) => {
      const preload = new Image();
      preload.src = src;
    });

    const SLICES = 16;
    const CAMERA = 1.6;
    const RATIO = 16 / 9;
    const GAP_PCT = 8;
    const AXIS = 50;
    const CURVE_DEG = 72;
    const FADE_PCT = 12;
    const SPEED_SEC = 4;
    const bendRad = (CURVE_DEG * Math.PI) / 180;
    const arcFactor = (CAMERA - 1 + Math.cos(bendRad)) / (2 * CAMERA * Math.sin(bendRad));

    let lastLayout = null;
    const slotMap = {};

    const calcLayout = (w, h) => {
      const compact = w < 640;
      const maxWidthPct = compact ? 76 : 55;
      const tileHeightPct = compact ? 62 : 50;
      const tileH = Math.min((tileHeightPct / 100) * h, ((maxWidthPct / 100) * w) / RATIO);
      const radius = w * arcFactor;
      if (!(tileH > 0) || !(radius > 0)) return { cols: 4, sweep: 0, unit: 0, limit: 0, tileH: 0 };

      const toDeg = (rad) => (rad * 180) / Math.PI;
      const unit = toDeg(tileH / radius);
      const pitch = (RATIO + GAP_PCT / 100) * unit;
      const limit = toDeg(bendRad) + (RATIO * unit) / 2;
      const cols = Math.min(40, Math.max(4, Math.ceil((2 * limit) / pitch)));
      const round = (n) => Number(n.toFixed(4));
      const sweep = round((cols * pitch) / 2);

      return {
        cols,
        sweep,
        unit: round(unit),
        limit: round(Math.min(sweep, limit)),
        tileH
      };
    };

    const renderWheel = () => {
      const rect = stage.getBoundingClientRect();
      const width = rect.width || stage.clientWidth || 1000;
      const height = rect.height || stage.clientHeight || 380;
      const next = calcLayout(width, height);

      if (
        lastLayout &&
        lastLayout.cols === next.cols &&
        lastLayout.sweep === next.sweep &&
        lastLayout.unit === next.unit &&
        Math.abs(lastLayout.tileH - next.tileH) < 1
      ) {
        return;
      }
      lastLayout = next;

      const { cols, sweep, unit, limit, tileH } = next;
      const radiusPx = width * arcFactor;
      const rotateOnArc = (deg) =>
        `translateZ(${radiusPx.toFixed(2)}px) rotateY(${deg.toFixed(4)}deg) translateZ(-${radiusPx.toFixed(2)}px)`;
      const hidePct = Number((((sweep - limit) / (2 * sweep || 1)) * 100).toFixed(4));
      const duration = cols * SPEED_SEC;
      const mask = `linear-gradient(90deg, transparent, #000 ${FADE_PCT}%, #000 ${100 - FADE_PCT}%, transparent)`;

      let styleTag = stage.querySelector("style");
      if (!styleTag) {
        styleTag = document.createElement("style");
        stage.prepend(styleTag);
      }
      styleTag.textContent = `
        @keyframes ${animName} {
          from { transform: ${rotateOnArc(-sweep)}; }
          to { transform: ${rotateOnArc(sweep)}; }
          0%, ${hidePct}%, ${100 - hidePct}%, 100% { visibility: hidden; }
          ${hidePct + 0.001}%, ${100 - hidePct - 0.001}% { visibility: visible; }
        }
        @media (prefers-reduced-motion: reduce) {
          #${stageId} .wheel-card { animation-play-state: paused !important; }
        }
      `;

      let view = stage.querySelector(".wheel-view");
      if (!view) {
        view = document.createElement("div");
        view.className = "wheel-view";
        stage.appendChild(view);
      }

      view.style.perspective = `${(radiusPx * CAMERA).toFixed(1)}px`;
      view.style.perspectiveOrigin = `50% ${AXIS}%`;
      view.style.maskImage = mask;
      view.style.webkitMaskImage = mask;
      view.style.opacity = "1";
      view.innerHTML = "";

      const share = RATIO / SLICES;
      const px = (n) => `${(n * tileH).toFixed(2)}px`;

      for (let t = 0; t < cols; t += 1) {
        const first = cols - 1 - t;
        const startIdx = (slotMap[t] !== undefined ? slotMap[t] : first) % cardUris.length;
        const src = cardUris[startIdx];

        const card = document.createElement("div");
        card.className = "wheel-card";
        card.style.left = `calc(50% - ${px(RATIO / 2)})`;
        card.style.top = `calc(${AXIS}% - ${px(0.5)})`;
        card.style.width = px(RATIO);
        card.style.height = px(1);
        card.style.transformStyle = "preserve-3d";
        card.style.animation = `${animName} ${duration}s linear ${-t * SPEED_SEC}s infinite`;

        card.addEventListener("animationiteration", (ev) => {
          const lap = Math.round(ev.elapsedTime / duration);
          const nextIdx = ((lap * cols + first) % cardUris.length + cardUris.length) % cardUris.length;
          slotMap[t] = nextIdx;
          const nextSrc = cardUris[nextIdx];
          card.querySelectorAll("img").forEach((img) => {
            img.src = nextSrc;
          });
        });

        for (let k = 0; k < SLICES; k += 1) {
          const slice = document.createElement("div");
          slice.className = "wheel-slice";
          slice.style.left = px((RATIO - share) / 2);
          slice.style.width = k === SLICES - 1 ? px(share) : `${(share * tileH + 1).toFixed(2)}px`;
          slice.style.height = px(1);
          slice.style.transform = rotateOnArc((RATIO / 2 - (k + 0.5) * share) * unit);

          const img = document.createElement("img");
          img.src = src;
          img.alt = "";
          img.draggable = false;
          img.style.left = px(-k * share);
          img.style.width = px(RATIO);
          img.style.height = px(1);

          slice.appendChild(img);
          card.appendChild(slice);
        }

        view.appendChild(card);
      }
    };

    if ("ResizeObserver" in window) {
      new ResizeObserver(renderWheel).observe(stage);
    } else {
      window.addEventListener("resize", renderWheel, { passive: true });
    }
    renderWheel();
  };

  const setupSkillWheels = () => {
    const tools = [
      {
        name: "Microsoft Word",
        note: "Dokumen, Laporan &amp; Administrasi",
        color: "#2B579A",
        icon: `<rect x="-12" y="-12" width="24" height="24" rx="4.5" fill="#2B579A"/><text x="0" y="6" font-size="14" font-weight="800" fill="#FFFFFF" font-family="system-ui,sans-serif" text-anchor="middle">W</text>`
      },
      {
        name: "Microsoft Excel",
        note: "Rekap Data, Rumus &amp; Spreadsheet",
        color: "#1D6F42",
        icon: `<rect x="-12" y="-12" width="24" height="24" rx="4.5" fill="#1D6F42"/><text x="0" y="6" font-size="14" font-weight="800" fill="#FFFFFF" font-family="system-ui,sans-serif" text-anchor="middle">X</text>`
      },
      {
        name: "Figma",
        note: "Desain Antarmuka &amp; Prototipe",
        color: "#A259FF",
        icon: `<g transform="scale(0.85)"><path d="M-5 -13 C-1.7 -13, 0 -10.3, 0 -7 C0 -3.7, -1.7 -1, -5 -1 C-8.3 -1, -10 -3.7, -10 -7 C-10 -10.3, -8.3 -13, -5 -13 Z" fill="#F24E1E"/><path d="M0 -7 C0 -10.3, 1.7 -13, 5 -13 C8.3 -13, 10 -10.3, 10 -7 C10 -3.7, 8.3 -1, 5 -1 C1.7 -1, 0 -3.7, 0 -7 Z" fill="#FF7262"/><path d="M-5 -1 C-1.7 -1, 0 1.7, 0 5 C0 8.3, -1.7 11, -5 11 C-8.3 11, -10 8.3, -10 5 C-10 1.7, -8.3 -1, -5 -1 Z" fill="#0ACF83"/><circle cx="5" cy="5" r="5" fill="#1ABCFE"/><path d="M-5 11 C-1.7 11, 0 13.7, 0 17 C0 20.3, -2.7 23, -6 23 C-9.3 23, -10 20.3, -10 17 C-10 13.7, -8.3 11, -5 11 Z" fill="#A259FF"/></g>`
      },
      {
        name: "Canva",
        note: "Desain Konten &amp; Materi Presentasi",
        color: "#00A5B5",
        icon: `<circle cx="0" cy="0" r="12.5" fill="#00C4CC"/><text x="0" y="5.5" font-size="14" font-weight="800" font-style="italic" fill="#FFFFFF" font-family="Georgia,serif" text-anchor="middle">C</text>`
      },
      {
        name: "VS Code",
        note: "Editor Kode &amp; Ruang Kerja Digital",
        color: "#007ACC",
        icon: `<path d="M-8 -6 L3 -12 L9 -8.5 L9 8.5 L3 12 L-8 6 Z" fill="none" stroke="#007ACC" stroke-width="2" stroke-linejoin="round"/><path d="M3 -6 L-4 0 L3 6" fill="none" stroke="#007ACC" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M-8 -6 L3 6 M-8 6 L3 -6" stroke="#007ACC" stroke-width="2" stroke-linecap="round"/>`
      },
      {
        name: "GitHub",
        note: "Penyimpanan Proyek &amp; Kolaborasi",
        color: "#24292E",
        icon: `<path fill="#24292E" d="M0 -12 C-6.6 -12 -12 -6.6 -12 0 C-12 5.3 -8.6 9.8 -3.8 11.4 C-3.2 11.5 -3 11.1 -3 10.8 L-3 8.7 C-6.3 9.4 -7 7.1 -7 7.1 C-7.5 5.8 -8.3 5.5 -8.3 5.5 C-9.4 4.7 -8.2 4.7 -8.2 4.7 C-7 4.8 -6.3 6 -6.3 6 C-5.2 7.8 -3.6 7.3 -3 7 C-2.9 6.2 -2.6 5.7 -2.2 5.3 C-4.8 5 -7.6 4 -7.6 -0.5 C-7.6 -1.8 -7.1 -2.8 -6.3 -3.6 C-6.4 -3.9 -6.8 -5.2 -6.2 -6.8 C-6.2 -6.8 -5.2 -7.1 -3 -5.6 C-2 -5.9 -1 -6 0 -6 C1 -6 2 -5.9 3 -5.6 C5.2 -7.1 6.2 -6.8 6.2 -6.8 C6.8 -5.2 6.4 -3.9 6.3 -3.6 C7.1 -2.8 7.6 -1.8 7.6 -0.5 C7.6 4 -4.8 5 -2.2 5.3 C-1.8 5.7 -1.5 6.4 -1.5 7.4 L-1.5 10.8 C-1.5 11.1 -1.3 11.5 -0.7 11.4 C4.1 9.8 7.5 5.3 7.5 0 C7.5 -6.6 2.1 -12 0 -12 Z"/>`
      },
      {
        name: "HTML",
        note: "Struktur Dasar Halaman Web",
        color: "#E44D26",
        icon: `<path d="M-10 -13 L10 -13 L8.2 9.5 L0 12 L-8.2 9.5 Z" fill="#E44D26"/><path d="M0 -10.5 L0 10 L6.5 7.8 L7.9 -10.5 Z" fill="#F16529"/><path d="M-6 -6 L6 -6 L5.6 -2 L-2 -2 L-1.8 1 L5.3 1 L4.8 6 L0 7.3 L-4.8 6 L-5 3 L-2.5 3 L-2.3 4.5 L0 5.1 L2.3 4.5 L2.5 2.5 L-6 2.5 Z" fill="#FFFFFF"/>`
      },
      {
        name: "CSS",
        note: "Tata Letak &amp; Tampilan Responsif",
        color: "#1572B6",
        icon: `<path d="M-10 -13 L10 -13 L8.2 9.5 L0 12 L-8.2 9.5 Z" fill="#1572B6"/><path d="M0 -10.5 L0 10 L6.5 7.8 L7.9 -10.5 Z" fill="#33A9DC"/><path d="M-6 -6 L6 -6 L4.8 6 L0 7.3 L-4.8 6 L-5 3 L-2.5 3 L-2.3 4.5 L0 5.1 L2.3 4.5 L2.6 1.5 L-5.8 1.5 L-5.6 -2 L5.8 -2 L6 -6 Z" fill="#FFFFFF"/>`
      },
      {
        name: "JavaScript",
        note: "Interaksi &amp; Fungsi Halaman Web",
        color: "#D99B00",
        icon: `<rect x="-12" y="-12" width="24" height="24" rx="4.5" fill="#F7DF1E"/><text x="0" y="6" font-size="13.5" font-weight="900" fill="#1A1A1A" font-family="system-ui,sans-serif" text-anchor="middle">JS</text>`
      },
      {
        name: "Dart",
        note: "Pengembangan Aplikasi Lintas Platform",
        color: "#0175C2",
        icon: `<path d="M-9 -4 L1 -11 L11 -1 L4 11 L-7 7 Z" fill="#0175C2"/><path d="M-9 -4 L1 -11 L4 4 L-7 7 Z" fill="#40C4FF"/><path d="M-5 5 L4 4 L4 11 Z" fill="#02569B"/>`
      },
      {
        name: "Java",
        note: "Pemrograman Berorientasi Objek",
        color: "#D05D28",
        icon: `<path d="M-8 4 C-8 10, 6 10, 6 4 L6 -2 L-8 -2 Z" fill="none" stroke="#D05D28" stroke-width="2.2" stroke-linecap="round"/><path d="M6 0 C10 0, 10 -4, 6 -4" fill="none" stroke="#D05D28" stroke-width="2" stroke-linecap="round"/><path d="M-8 12 L8 12" stroke="#D05D28" stroke-width="2" stroke-linecap="round"/><path d="M-4 -5 C-2 -7, -6 -9, -3 -12 M0 -4 C2 -7, -2 -9, 1 -12" fill="none" stroke="#D05D28" stroke-width="1.8" stroke-linecap="round"/>`
      },
      {
        name: "C++",
        note: "Dasar Logika &amp; Algoritma Program",
        color: "#00599C",
        icon: `<polygon points="0,-13 11.5,-6.5 11.5,6.5 0,13 -11.5,6.5 -11.5,-6.5" fill="#00599C"/><text x="0" y="4.5" font-size="10.5" font-weight="800" fill="#FFFFFF" font-family="system-ui,sans-serif" text-anchor="middle">C++</text>`
      }
    ];

    const softSkills = [
      {
        name: "Kerja Sama Tim",
        note: "Terbiasa koordinasi lintas divisi &amp; kelompok",
        color: "#C97D94",
        icon: `<circle cx="-5" cy="-4" r="3.5" fill="none" stroke="#C97D94" stroke-width="2"/><circle cx="5" cy="-4" r="3.5" fill="none" stroke="#C97D94" stroke-width="2"/><path d="M-11 9 C-11 4, -7 2, -5 2 C-3 2, 0 4, 0 9 M0 9 C0 4, 3 2, 5 2 C7 2, 11 4, 11 9" fill="none" stroke="#C97D94" stroke-width="2" stroke-linecap="round"/>`
      },
      {
        name: "Komunikasi Efektif",
        note: "Menyampaikan ide, laporan &amp; diskusi jelas",
        color: "#B56584",
        icon: `<path d="M-10 -8 H8 A3 3 0 0 1 11 -5 V3 A3 3 0 0 1 8 6 H-2 L-8 11 V6 H-10 A3 3 0 0 1 -13 3 V-5 A3 3 0 0 1 -10 -8 Z" fill="none" stroke="#B56584" stroke-width="2" stroke-linejoin="round"/><path d="M-7 -2 H5 M-7 2 H2" stroke="#B56584" stroke-width="2" stroke-linecap="round"/>`
      },
      {
        name: "Manajemen Waktu",
        note: "Mengatur prioritas agar target tepat waktu",
        color: "#D07C88",
        icon: `<circle cx="0" cy="0" r="10.5" fill="none" stroke="#D07C88" stroke-width="2"/><path d="M0 -6 V0 L4.5 3" fill="none" stroke="#D07C88" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`
      },
      {
        name: "Teliti &amp; Terorganisir",
        note: "Rapi dalam surat-menyurat &amp; dokumentasi",
        color: "#A46B8C",
        icon: `<rect x="-9" y="-11" width="18" height="22" rx="3" fill="none" stroke="#A46B8C" stroke-width="2"/><path d="M-5 -4 L-2 -1 L4 -7 M-5 4 H5 M-5 8 H2" fill="none" stroke="#A46B8C" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`
      },
      {
        name: "Cepat Beradaptasi",
        note: "Mudah menyesuaikan diri di lingkungan baru",
        color: "#C47A9B",
        icon: `<path d="M8 -4 A9 9 0 0 0 -8 -2 M-8 4 A9 9 0 0 0 8 2" fill="none" stroke="#C47A9B" stroke-width="2" stroke-linecap="round"/><path d="M5 -8 L9 -4 L4 -1 M-5 8 L-9 4 L-4 1" fill="none" stroke="#C47A9B" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`
      },
      {
        name: "Pemecahan Masalah",
        note: "Mencari solusi praktis saat ada kendala",
        color: "#B8738E",
        icon: `<path d="M0 -11 C-5.5 -11, -9 -7, -9 -2 C-9 1.5, -6.5 4, -5 6.5 V9 H5 V6.5 C6.5 4, 9 1.5, 9 -2 C9 -7, 5.5 -11, 0 -11 Z" fill="none" stroke="#B8738E" stroke-width="2" stroke-linejoin="round"/><path d="M-4 12 H4" stroke="#B8738E" stroke-width="2" stroke-linecap="round"/>`
      }
    ];

    mountSkillWheel("skills-stage", tools, "wheel-spin-tools");
    mountSkillWheel("soft-skills-stage", softSkills, "wheel-spin-soft");
  };

  const setupWorkSlider = () => {
    const track = document.getElementById("work-track");
    if (!track) return;

    const cards = qsa(".work-card", track);
    if (!cards.length) return;

    const prevBtn = document.getElementById("slider-prev");
    const nextBtn = document.getElementById("slider-next");
    const dotsWrap = document.getElementById("slider-dots");
    const count = cards.length;
    let active = 0;

    if (dotsWrap) {
      dotsWrap.innerHTML = "";
      cards.forEach((_, idx) => {
        const dot = document.createElement("button");
        dot.type = "button";
        dot.className = `slider-dot${idx === 0 ? " is-active" : ""}`;
        dot.setAttribute("role", "tab");
        dot.setAttribute("aria-selected", idx === 0 ? "true" : "false");
        dot.setAttribute("aria-label", `Pilih karya ${idx + 1}`);
        dot.addEventListener("click", () => goTo(idx));
        dotsWrap.appendChild(dot);
      });
    }

    const dots = dotsWrap ? Array.from(dotsWrap.children) : [];

    const layout = () => {
      const mobile = window.innerWidth < 680;
      const tablet = window.innerWidth < 960;
      const cardW = cards[0].offsetWidth || 230;
      const gap = mobile ? cardW * 0.54 : tablet ? cardW * 0.66 : cardW * 0.72;
      const angle = mobile ? 7.5 : 7.2;
      const dropY = mobile ? 9 : 13.5;

      cards.forEach((card, i) => {
        let offset = i - active;
        const half = Math.floor(count / 2);
        while (offset > half) offset -= count;
        while (offset < -half) offset += count;

        const dist = Math.abs(offset);
        const x = offset * gap;
        const y = dist * dist * dropY;
        const rot = offset * angle;
        const scale = Math.max(0.72, 1 - dist * 0.048);
        const limit = mobile ? 1.5 : 3.2;
        const alpha = dist > limit ? 0 : Math.max(0.35, 1 - dist * 0.18);

        card.style.transform = `translate3d(calc(-50% + ${x.toFixed(1)}px), ${y.toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
        card.style.zIndex = String(20 - dist);
        card.style.opacity = String(alpha);
        card.style.pointerEvents = dist > limit ? "none" : "auto";
        card.classList.toggle("is-active", offset === 0);
      });

      dots.forEach((dot, idx) => {
        const selected = idx === active;
        dot.classList.toggle("is-active", selected);
        dot.setAttribute("aria-selected", selected ? "true" : "false");
      });
    };

    const goTo = (index) => {
      active = ((index % count) + count) % count;
      layout();
    };

    if (nextBtn) nextBtn.addEventListener("click", () => goTo(active + 1));
    if (prevBtn) prevBtn.addEventListener("click", () => goTo(active - 1));

    cards.forEach((card, idx) => {
      card.addEventListener("click", (ev) => {
        if (ev.target.closest("a, button")) return;
        if (idx !== active) goTo(idx);
      });
    });

    let startX = 0;
    let dragging = false;

    track.addEventListener("touchstart", (ev) => {
      startX = ev.touches[0].clientX;
    }, { passive: true });

    track.addEventListener("touchend", (ev) => {
      const diff = ev.changedTouches[0].clientX - startX;
      if (Math.abs(diff) > 40) goTo(diff > 0 ? active - 1 : active + 1);
    });

    track.addEventListener("mousedown", (ev) => {
      if (ev.button !== 0) return;
      dragging = true;
      startX = ev.clientX;
    });

    window.addEventListener("mouseup", (ev) => {
      if (!dragging) return;
      dragging = false;
      const diff = ev.clientX - startX;
      if (Math.abs(diff) > 40) goTo(diff > 0 ? active - 1 : active + 1);
    });

    track.setAttribute("tabindex", "0");
    track.addEventListener("keydown", (ev) => {
      if (ev.key === "ArrowLeft") {
        ev.preventDefault();
        goTo(active - 1);
      } else if (ev.key === "ArrowRight") {
        ev.preventDefault();
        goTo(active + 1);
      }
    });

    window.addEventListener("resize", layout, { passive: true });
    layout();
  };

  const setupClosingSection = () => {
    const closing = document.getElementById("contact");
    if (!closing) return;

    const stage = document.getElementById("signoff-inner");
    const replayBtn = document.getElementById("replay-wordmark");
    const copyBtn = document.getElementById("copy-email-btn");
    const copyStatus = document.getElementById("copy-status");
    const stickers = qsa(".sticker", closing);

    const measureStrokes = () => {
      qsa("path[data-draw]", closing).forEach((path) => {
        try {
          const len = Math.ceil(path.getTotalLength()) + 1;
          path.style.setProperty("--stroke-len", `${len}px`);
        } catch (_) {
        }
      });
    };

    const resetStickers = () => {
      stickers.forEach((item) => {
        item.style.left = `${item.dataset.homeX}%`;
        item.style.top = `${item.dataset.homeY}%`;
        item.style.setProperty("--tilt", "0deg");
      });
    };

    measureStrokes();

    let visible = false;
    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting && !visible) {
              visible = true;
              resetStickers();
              closing.classList.remove("is-visible");
              void closing.offsetHeight;
              measureStrokes();
              closing.classList.add("is-visible");
            } else if (!entry.isIntersecting && visible) {
              visible = false;
              closing.classList.remove("is-visible");
              resetStickers();
            }
          });
        },
        { threshold: 0.1 }
      );
      observer.observe(closing);
    } else {
      closing.classList.add("is-visible");
    }

    let rafId = 0;
    const syncProgress = () => {
      rafId = 0;
      const rect = closing.getBoundingClientRect();
      const vh = document.documentElement.clientHeight || window.innerHeight || rect.height;
      const span = Math.min(rect.height, vh) || 1;
      const p = Math.max(0, Math.min(1, (vh - rect.top) / span));
      closing.style.setProperty("--scroll-p", (1 - Math.pow(1 - p, 2)).toFixed(4));
    };

    window.addEventListener("scroll", () => {
      if (!rafId) rafId = window.requestAnimationFrame(syncProgress);
    }, { passive: true });
    window.addEventListener("resize", syncProgress, { passive: true });
    syncProgress();

    closing.addEventListener("pointermove", (ev) => {
      if (ev.pointerType === "touch") return;
      const rect = closing.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      closing.style.setProperty("--ptr-x", (((ev.clientX - rect.left) / rect.width - 0.5) * 2).toFixed(3));
      closing.style.setProperty("--ptr-y", (((ev.clientY - rect.top) / rect.height - 0.5) * 2).toFixed(3));
    });

    closing.addEventListener("pointerleave", () => {
      closing.style.setProperty("--ptr-x", "0");
      closing.style.setProperty("--ptr-y", "0");
    });

    const bounceFrames = [
      { transform: "scale(1.14)" },
      { transform: "scale(0.93, 1.04)", offset: 0.4 },
      { transform: "scale(1.02, 0.98)", offset: 0.7 },
      { transform: "none" }
    ];

    const wiggleFrames = [
      { transform: "none" },
      { transform: "rotate(-14deg) scale(1.1)", offset: 0.3 },
      { transform: "rotate(9deg)", offset: 0.6 },
      { transform: "none" }
    ];

    const playMotion = (el, frames, duration) => {
      if (reducedMotion || !el || !el.animate) return;
      el.animate(frames, { duration, easing: "cubic-bezier(.3,1.4,.4,1)" });
    };

    let dragState = null;
    let topZ = 10;

    stickers.forEach((item) => {
      const btn = qs(".sticker-btn", item);
      if (!btn) return;

      const homeX = parseFloat(item.dataset.homeX) || 50;
      const homeY = parseFloat(item.dataset.homeY) || 50;

      const snapHome = () => {
        item.style.left = `${homeX}%`;
        item.style.top = `${homeY}%`;
        item.style.setProperty("--tilt", "0deg");
        playMotion(qs(".sticker-body", btn), bounceFrames, 420);
      };

      btn.addEventListener("pointerdown", (ev) => {
        if (ev.button !== 0 || !stage) return;
        const rect = stage.getBoundingClientRect();
        btn.setPointerCapture(ev.pointerId);
        topZ += 1;
        item.style.zIndex = String(topZ);

        dragState = {
          id: ev.pointerId,
          startX: parseFloat(item.style.left) || homeX,
          startY: parseFloat(item.style.top) || homeY,
          originX: ev.clientX,
          originY: ev.clientY,
          lastX: ev.clientX,
          time: performance.now(),
          tilt: 0,
          width: rect.width || stage.offsetWidth || 1,
          height: rect.height || stage.offsetHeight || 1,
          moved: false
        };
      });

      btn.addEventListener("pointermove", (ev) => {
        if (!dragState || dragState.id !== ev.pointerId) return;
        const dx = ev.clientX - dragState.originX;
        const dy = ev.clientY - dragState.originY;

        if (!dragState.moved && Math.hypot(dx, dy) < 4) return;
        if (!dragState.moved) {
          item.classList.add("is-dragging");
          dragState.moved = true;
        }

        const nextX = Math.max(4, Math.min(96, dragState.startX + (dx / dragState.width) * 100));
        const nextY = Math.max(-65, Math.min(94, dragState.startY + (dy / dragState.height) * 100));

        item.style.left = `${nextX.toFixed(2)}%`;
        item.style.top = `${nextY.toFixed(2)}%`;

        const now = performance.now();
        const velocity = (ev.clientX - dragState.lastX) / Math.max(1, now - dragState.time);
        dragState.tilt = dragState.tilt * 0.75 + Math.max(-24, Math.min(24, velocity * 22)) * 0.25;
        dragState.lastX = ev.clientX;
        dragState.time = now;

        item.style.setProperty("--tilt", `${dragState.tilt.toFixed(2)}deg`);
      });

      const finishDrag = (ev) => {
        if (!dragState || dragState.id !== ev.pointerId) return;
        const didMove = dragState.moved;
        dragState = null;

        item.classList.remove("is-dragging");
        item.style.setProperty("--tilt", "0deg");
        playMotion(qs(".sticker-body", btn), didMove ? bounceFrames : wiggleFrames, didMove ? 420 : 520);
      };

      btn.addEventListener("pointerup", finishDrag);
      btn.addEventListener("pointercancel", finishDrag);

      btn.addEventListener("dblclick", (ev) => {
        ev.preventDefault();
        snapHome();
      });

      btn.addEventListener("keydown", (ev) => {
        const step = ev.shiftKey ? 6 : 2;
        const x = parseFloat(item.style.left) || homeX;
        const y = parseFloat(item.style.top) || homeY;

        if (ev.key === "ArrowLeft") {
          ev.preventDefault();
          item.style.left = `${Math.max(4, x - step)}%`;
        } else if (ev.key === "ArrowRight") {
          ev.preventDefault();
          item.style.left = `${Math.min(96, x + step)}%`;
        } else if (ev.key === "ArrowUp") {
          ev.preventDefault();
          item.style.top = `${Math.max(-65, y - step)}%`;
        } else if (ev.key === "ArrowDown") {
          ev.preventDefault();
          item.style.top = `${Math.min(94, y + step)}%`;
        } else if (ev.key === "Home" || ev.key === "Escape") {
          ev.preventDefault();
          snapHome();
        }
      });
    });

    if (replayBtn) {
      replayBtn.addEventListener("click", () => {
        resetStickers();
        closing.classList.remove("is-visible");
        void closing.offsetHeight;
        closing.classList.add("is-visible");
        measureStrokes();
        stickers.forEach((item) => playMotion(qs(".sticker-body", item), bounceFrames, 420));
      });
    }

    if (copyBtn) {
      let resetTimer = null;
      copyBtn.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(EMAIL_ADDRESS);
          copyBtn.classList.add("is-copied");
          if (copyStatus) copyStatus.textContent = "Alamat email disalin ke clipboard";
          window.clearTimeout(resetTimer);
          resetTimer = window.setTimeout(() => {
            copyBtn.classList.remove("is-copied");
            if (copyStatus) copyStatus.textContent = "";
          }, 2200);
        } catch (_) {
          window.location.href = `mailto:${EMAIL_ADDRESS}`;
        }
      });
    }
  };

  setupNavigation();
  setupReveal();
  setupComingSoonLinks();
  setupSkillWheels();
  setupWorkSlider();
  setupClosingSection();
})();