(() => {
  "use strict";

  if (document.getElementById("starfield-bg")) return;

  const canvas = document.createElement("canvas");
  canvas.id = "starfield-bg";
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText =
    "position:fixed;inset:0;width:100vw;height:100vh;z-index:0;pointer-events:none;display:block;";
  document.body.prepend(canvas);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const SPEED = 3;
  const TINTS = ["#ffffff", "#daefff", "#c8e8ff", "#72b4f5", "#ffe9c4"];
  const DPR = Math.min(window.devicePixelRatio || 1, 2);

  let W = 0;
  let H = 0;
  let stars = [];
  let shots = [];

  function seed() {
    const count = Math.min(400, Math.max(140, Math.round((W * H) / 4000)));
    stars = [];
    for (let i = 0; i < count; i++) {
      stars.push({
        x: Math.random() * W,
        y: Math.random() * H,
        z: Math.random(),
        c: TINTS[Math.random() < 0.75 ? 0 : Math.floor(Math.random() * TINTS.length)],
        p: Math.random() * 6.28,
        ps: 0.5 + Math.random() * 2,
      });
    }
  }

  function resize() {
    W = Math.max(1, window.innerWidth);
    H = Math.max(1, window.innerHeight);
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    seed();
  }

  resize();
  window.addEventListener("resize", resize);

  let last = 0;
  let t = 0;
  function frame(ts) {
    requestAnimationFrame(frame);
    const dt = last ? Math.min((ts - last) / 1000, 0.1) : 1 / 60;
    last = ts;
    t += dt;
    const k = dt * 60;

    ctx.globalAlpha = 1;
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, W, H);

    for (const s of stars) {
      const a = 0.55 + 0.45 * Math.sin(t * s.ps + s.p);
      s.x -= (0.04 + s.z * 0.25) * SPEED * 0.25 * k;
      if (s.x < 0) {
        s.x = W;
        s.y = Math.random() * H;
      }
      ctx.globalAlpha = a * (0.35 + s.z * 0.65);
      ctx.fillStyle = s.c;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 0.3 + s.z * 1.3, 0, 6.28);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    if (Math.random() < 0.004 * k) {
      shots.push({
        x: Math.random() * W * 0.8 + W * 0.2,
        y: Math.random() * H * 0.4,
        vx: -(6 + Math.random() * 4),
        vy: 2 + Math.random() * 2,
        l: 1,
      });
    }
    for (const s of shots) {
      const g = ctx.createLinearGradient(s.x, s.y, s.x - s.vx * 10, s.y - s.vy * 10);
      g.addColorStop(0, `rgba(255,255,255,${s.l})`);
      g.addColorStop(1, "rgba(114,180,245,0)");
      ctx.strokeStyle = g;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x - s.vx * 10, s.y - s.vy * 10);
      ctx.stroke();
      s.x += s.vx * k;
      s.y += s.vy * k;
      s.l -= 0.015 * k;
    }
    shots = shots.filter((s) => s.l > 0);
  }

  requestAnimationFrame(frame);

  const SHELL_ROUTES = new Set([
    "/",
    "/index.html",
    "/projects",
    "/projects/",
    "/projects/index.html",
    "/about",
    "/about/",
    "/about/index.html",
    "/homelab",
    "/homelab/",
    "/homelab/index.html",
  ]);

  function isShellRoute(pathname) {
    return SHELL_ROUTES.has(pathname);
  }

  function extractPage(doc, finalURL) {
    const bodyClone = doc.body.cloneNode(true);
    bodyClone.querySelectorAll("script, #starfield-bg").forEach((el) => el.remove());

    const stylesheets = Array.from(doc.querySelectorAll('link[rel="stylesheet"][href]')).map(
      (el) => {
        const resolved = new URL(el.getAttribute("href"), finalURL);
        return {
          href: resolved.href,
          sameOrigin: resolved.origin === window.location.origin,
        };
      }
    );

    const scripts = Array.from(doc.querySelectorAll("script[src]"))
      .map((el) => new URL(el.getAttribute("src"), finalURL))
      .filter((u) => !u.pathname.endsWith("/starfield.js"))
      .map((u) => u.href);

    return {
      url: finalURL,
      title: doc.title,
      htmlClass: doc.documentElement.className || "",
      description: doc.querySelector('meta[name="description"]')?.getAttribute("content") ?? null,
      canonical: doc.querySelector('link[rel="canonical"]')?.getAttribute("href") ?? null,
      stylesheets,
      scripts,
      bodyHTML: bodyClone.innerHTML,
    };
  }

  const cache = new Map();
  let navId = 0;

  if (document.body) {
    cache.set(window.location.pathname, extractPage(document, window.location.href));
  }

  async function loadPage(url) {
    const target = new URL(url, window.location.href);
    const cached = cache.get(target.pathname);
    if (cached) return cached;

    const res = await fetch(target.href, { credentials: "same-origin" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const doc = new DOMParser().parseFromString(await res.text(), "text/html");
    if (!doc.body) throw new Error("Missing <body>");

    const finalURL = res.url || target.href;
    const entry = extractPage(doc, finalURL);
    cache.set(target.pathname, entry);
    cache.set(new URL(finalURL).pathname, entry);
    return entry;
  }

  function preloadStylesheets(stylesheets) {
    const existing = new Set(
      Array.from(document.head.querySelectorAll('link[rel="stylesheet"][href]')).map(
        (el) => new URL(el.href, window.location.href).href
      )
    );

    const addedLinks = [];
    const waits = [];

    for (const sheet of stylesheets) {
      if (existing.has(sheet.href)) continue;
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = sheet.href;
      if (sheet.sameOrigin) {
        link.media = "print";
      }
      addedLinks.push(link);
      waits.push(
        new Promise((resolve) => {
          let done = false;
          const finish = () => {
            if (done) return;
            done = true;
            resolve();
          };
          link.addEventListener("load", finish, { once: true });
          link.addEventListener("error", finish, { once: true });
          setTimeout(finish, 2000);
        })
      );
      document.head.appendChild(link);
    }

    return Promise.all(waits).then(() => addedLinks);
  }

  async function applyPage(entry, push, id) {
    const addedLinks = await preloadStylesheets(entry.stylesheets);
    if (id !== navId) {
      addedLinks.forEach((l) => {
        if (l.media === "print") l.remove();
      });
      return;
    }

    for (const l of addedLinks) {
      if (l.media === "print") l.media = "all";
    }

    const keepHrefs = new Set(entry.stylesheets.map((s) => s.href));
    for (const el of Array.from(document.head.querySelectorAll('link[rel="stylesheet"][href]'))) {
      const resolved = new URL(el.href, window.location.href);
      if (resolved.origin === window.location.origin && !keepHrefs.has(resolved.href)) {
        el.remove();
      }
    }

    document.documentElement.className = entry.htmlClass;

    if (push) {
      history.pushState(null, "", entry.url);
    }

    for (const node of Array.from(document.body.childNodes)) {
      if (node !== canvas) node.remove();
    }

    const tpl = document.createElement("template");
    tpl.innerHTML = entry.bodyHTML;
    document.body.appendChild(tpl.content);

    document.title = entry.title;

    if (entry.description !== null) {
      const metaDesc = document.querySelector('meta[name="description"]');
      if (metaDesc) metaDesc.setAttribute("content", entry.description);
    }
    if (entry.canonical !== null) {
      const linkCanonical = document.querySelector('link[rel="canonical"]');
      if (linkCanonical) linkCanonical.setAttribute("href", entry.canonical);
    }

    window.scrollTo(0, 0);

    for (const src of entry.scripts) {
      const s = document.createElement("script");
      s.src = src;
      document.body.appendChild(s);
    }
  }

  document.addEventListener("click", (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
      return;
    }
    const link = e.target.closest("a[href]");
    if (!link || (link.target && link.target !== "_self") || link.hasAttribute("download")) {
      return;
    }

    const url = new URL(link.href, window.location.href);
    if (url.origin !== window.location.origin || !isShellRoute(url.pathname)) {
      return;
    }
    if (url.hash && url.pathname === window.location.pathname) {
      return;
    }
    if (url.pathname === window.location.pathname && url.search === window.location.search) {
      e.preventDefault();
      return;
    }

    e.preventDefault();
    const id = ++navId;
    loadPage(url.href)
      .then((entry) => {
        if (id === navId) return applyPage(entry, true, id);
      })
      .catch(() => {
        window.location.href = url.href;
      });
  });

  window.addEventListener("popstate", () => {
    if (!isShellRoute(window.location.pathname)) {
      window.location.reload();
      return;
    }
    const id = ++navId;
    loadPage(window.location.href)
      .then((entry) => {
        if (id === navId) return applyPage(entry, false, id);
      })
      .catch(() => {
        window.location.reload();
      });
  });
})();
