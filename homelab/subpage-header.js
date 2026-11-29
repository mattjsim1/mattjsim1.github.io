(() => {
  "use strict";

  const currentScript = document.currentScript;

  function resolveHomelabHref() {
    const m = window.location.pathname.match(/^(.*\/homelab\/)/);
    return m ? m[1] : "../";
  }

  function ensureHeader() {
    let header = document.getElementById("homelab-subpage-header");
    const titleText =
      (header && header.getAttribute("data-title")) ||
      (currentScript && currentScript.getAttribute("data-title")) ||
      "";

    if (!header) {
      header = document.createElement("header");
      header.id = "homelab-subpage-header";
      if (titleText) header.setAttribute("data-title", titleText);
      header.innerHTML =
        '<canvas class="hl-sub-stars" aria-hidden="true"></canvas>' +
        '<a class="hl-sub-back" href="' + resolveHomelabHref() + '">&lt;- back</a>' +
        '<div class="hl-sub-greeting">' +
        '<span class="hl-sub-prompt">matt@basement-server C:\\&gt;</span>' +
        '<span class="hl-sub-center">' +
        '<span class="hl-sub-title"></span>' +
        '<span class="hl-sub-cursor" aria-hidden="true"></span>' +
        "</span>" +
        "</div>";
      const titleEl = header.querySelector(".hl-sub-title");
      if (titleEl) titleEl.textContent = titleText;
      document.body.prepend(header);
    } else {
      const back = header.querySelector(".hl-sub-back");
      if (back) back.setAttribute("href", resolveHomelabHref());
      const titleEl = header.querySelector(".hl-sub-title");
      if (titleEl && !titleEl.textContent && titleText) {
        titleEl.textContent = titleText;
      }
    }

    return header;
  }

  function initStarfield(header) {
    const canvas = header.querySelector(".hl-sub-stars");
    if (!canvas || canvas.dataset.hlInit === "1") return;
    canvas.dataset.hlInit = "1";

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const tints = ["#ffffff", "#daefff", "#c8e8ff", "#72b4f5", "#ffe9c4"];
    let W = 0;
    let H = 0;
    let DPR = Math.min(window.devicePixelRatio || 1, 2);
    let stars = [];
    let shots = [];

    function seed() {
      stars = [];
      const count = Math.max(45, Math.round((W * H) / 1800));
      for (let i = 0; i < count; i++) {
        stars.push({
          x: Math.random() * W,
          y: Math.random() * H,
          z: Math.random(),
          c: tints[Math.random() < 0.75 ? 0 : Math.floor(Math.random() * tints.length)],
          p: Math.random() * 6.28,
          ps: 0.5 + Math.random() * 2,
        });
      }
    }

    function resize() {
      const rect = header.getBoundingClientRect();
      const nextW = Math.max(1, Math.round(rect.width));
      const nextH = Math.max(1, Math.round(rect.height));
      DPR = Math.min(window.devicePixelRatio || 1, 2);
      if (nextW === W && nextH === H) return;
      W = nextW;
      H = nextH;
      canvas.width = W * DPR;
      canvas.height = H * DPR;
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      seed();
    }

    resize();
    if (typeof ResizeObserver !== "undefined") {
      new ResizeObserver(resize).observe(header);
    }
    window.addEventListener("resize", resize);

    let last = performance.now();
    let rafId = 0;

    function frame(now) {
      if (document.hidden) {
        rafId = 0;
        return;
      }
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const k = dt * 60;
      const t = now / 1000;

      ctx.clearRect(0, 0, W, H);

      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        s.y -= (0.04 + s.z * 0.11) * k;
        if (s.y < -2) {
          s.y = H + 2;
          s.x = Math.random() * W;
        }
        const tw = 0.7 + 0.3 * Math.sin(t * s.ps + s.p);
        ctx.globalAlpha = (0.28 + s.z * 0.72) * tw;
        ctx.fillStyle = s.c;
        const r = 0.55 + s.z * 0.9;
        ctx.beginPath();
        ctx.arc(s.x, s.y, r, 0, 6.283);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      if (Math.random() < (0.003 * k)) {
        const ang = Math.PI * (0.12 + Math.random() * 0.14);
        const sp = 5 + Math.random() * 4;
        shots.push({
          x: W * (0.2 + Math.random() * 0.7),
          y: H * Math.random() * 0.4,
          vx: Math.cos(ang) * sp,
          vy: Math.sin(ang) * sp,
          life: 1,
        });
      }

      for (let i = shots.length - 1; i >= 0; i--) {
        const s = shots[i];
        s.x += s.vx * k;
        s.y += s.vy * k;
        s.life -= 0.03 * k;
        if (s.life <= 0) {
          shots.splice(i, 1);
          continue;
        }
        const g = ctx.createLinearGradient(s.x, s.y, s.x - s.vx * 8, s.y - s.vy * 8);
        g.addColorStop(0, "rgba(255,255,255," + s.life + ")");
        g.addColorStop(1, "rgba(255,255,255,0)");
        ctx.strokeStyle = g;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(s.x - s.vx * 8, s.y - s.vy * 8);
        ctx.stroke();
      }

      rafId = requestAnimationFrame(frame);
    }

    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && !rafId) {
        last = performance.now();
        rafId = requestAnimationFrame(frame);
      }
    });

    rafId = requestAnimationFrame(frame);
  }

  function lockDocumentTitle(titleText) {
    if (!titleText) return;
    if (document.title !== titleText) {
      document.title = titleText;
    }
    if (typeof MutationObserver !== "undefined" && document.head) {
      new MutationObserver(() => {
        if (document.title !== titleText) {
          document.title = titleText;
        }
      }).observe(document.head, {
        childList: true,
        subtree: true,
        characterData: true,
      });
    }
  }

  function boot() {
    const header = ensureHeader();
    initStarfield(header);
    const titleText =
      (header && header.getAttribute("data-title")) ||
      (currentScript && currentScript.getAttribute("data-title")) ||
      "";
    lockDocumentTitle(titleText);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();
