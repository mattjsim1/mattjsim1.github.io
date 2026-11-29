(() => {
  "use strict";

  if (document.getElementById("starfield-bg")) return;

  const canvas = document.createElement("canvas");
  canvas.id = "starfield-bg";
  canvas.setAttribute("aria-hidden", "true");
  document.body.prepend(canvas);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const SPEED = 3;
  const TINTS = ["#ffffff", "#daefff", "#c8e8ff", "#72b4f5", "#ffe9c4"];
  const DPR = Math.min(window.devicePixelRatio || 1, 2);
  const reducedMotion =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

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

  function drawStatic() {
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, W, H);
    for (const s of stars) {
      ctx.globalAlpha = 0.35 + s.z * 0.65;
      ctx.fillStyle = s.c;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 0.3 + s.z * 1.3, 0, 6.28);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function resize() {
    W = Math.max(1, window.innerWidth);
    H = Math.max(1, window.innerHeight);
    canvas.width = W * DPR;
    canvas.height = H * DPR;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    seed();
    if (reducedMotion) drawStatic();
  }

  resize();
  window.addEventListener("resize", resize);

  if (reducedMotion) return;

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
})();
