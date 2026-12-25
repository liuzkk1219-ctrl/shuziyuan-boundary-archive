/**
 * 可复用组件：软边界水墨粒子物理画布（BoundaryCanvas）
 * 任何新作品页只需放置 <div id="heroStage"><canvas id="boundaryCanvas"></canvas></div> 并调用 initBoundaryCanvas() 即可复用。
 */
(function () {
  let canvasRaf = null;

function initBoundaryCanvas() {
      const canvas = document.getElementById("boundaryCanvas");
      const host = document.getElementById("heroStage");
      if (!canvas || !host) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      let w = 0, h = 0, frame = 0;
      let softMode = true;
      const pointer = { x: -999, y: -999, active: false };
      const dots = [];
      const ripples = [];

      const hardBtn = document.getElementById("heroWallHardBtn");
      const softBtn = document.getElementById("heroWallSoftBtn");
      const statusEl = document.getElementById("heroBoundaryStatus");

      function updateWallModeUI() {
        if (hardBtn && softBtn) {
          hardBtn.className = "px-2.5 py-0.5 rounded-full font-medium transition cursor-pointer " + (!softMode ? "bg-[#0f0f0f] text-white" : "text-[#71717a] hover:text-[#0f0f0f]");
          softBtn.className = "px-2.5 py-0.5 rounded-full font-medium transition cursor-pointer " + (softMode ? "bg-[#0f0f0f] text-white" : "text-[#71717a] hover:text-[#0f0f0f]");
        }
        if (statusEl) {
          statusEl.textContent = softMode
            ? "软边界：东侧弹性交接开启"
            : "硬围墙：全线阻断，墙外反复折返";
        }
      }
      if (hardBtn) hardBtn.addEventListener("click", () => { softMode = false; updateWallModeUI(); });
      if (softBtn) softBtn.addEventListener("click", () => { softMode = true; updateWallModeUI(); });
      updateWallModeUI();

      function resize() {
        const rect = host.getBoundingClientRect();
        w = Math.max(300, rect.width);
        h = Math.max(240, rect.height);
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = w * dpr;
        canvas.height = h * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }

      for (let i = 0; i < 42; i++) {
        dots.push({
          x: Math.random() * 800,
          y: Math.random() * 400,
          vx: 0.42 + Math.random() * 0.55,
          vy: (Math.random() - 0.5) * 0.3,
          r: 1.5 + Math.random() * 1.5,
          crossed: false
        });
      }

      host.addEventListener("pointermove", (e) => {
        const rect = host.getBoundingClientRect();
        pointer.x = e.clientX - rect.left;
        pointer.y = e.clientY - rect.top;
        pointer.active = true;
      });
      host.addEventListener("pointerleave", () => { pointer.active = false; });

      window.addEventListener("resize", resize);
      resize();

      function tick() {
        if (document.hidden || (window.__appState && window.__appState.activeTab !== "overview")) {
          canvasRaf = requestAnimationFrame(tick);
          return;
        }
        frame += 1;
        ctx.clearRect(0, 0, w, h);
        const wallX = w * 0.72;
        const portalY = (pointer.active && Math.abs(pointer.x - wallX) < 170)
          ? pointer.y
          : h * 0.5 + Math.sin(frame * 0.018) * (h * 0.16);
        const hasPortal = softMode || (pointer.active && Math.abs(pointer.x - wallX) < 120);
        const portalRadius = softMode ? 54 + Math.sin(frame * 0.04) * 6 : 44;

        // Architectural vertical boundary line
        ctx.strokeStyle = softMode ? "rgba(15, 15, 15, 0.24)" : "rgba(15, 15, 15, 0.42)";
        ctx.lineWidth = softMode ? 1.2 : 2.0;
        ctx.setLineDash(softMode ? [4, 6] : []);
        ctx.beginPath();
        if (hasPortal) {
          const gapTop = Math.max(0, portalY - portalRadius);
          const gapBot = Math.min(h, portalY + portalRadius);
          ctx.moveTo(wallX, 0); ctx.lineTo(wallX, gapTop);
          ctx.moveTo(wallX, gapBot); ctx.lineTo(wallX, h);
          ctx.stroke();
          ctx.setLineDash([]);
          // Soft elastic portal arcs
          ctx.strokeStyle = "rgba(15, 15, 15, 0.18)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(wallX, portalY, portalRadius * 0.65, -Math.PI * 0.42, Math.PI * 0.42);
          ctx.stroke();
        } else {
          ctx.moveTo(wallX, 0); ctx.lineTo(wallX, h);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Expanding ink ripples when particles cross or bounce
        for (let i = ripples.length - 1; i >= 0; i--) {
          const rp = ripples[i];
          rp.r += 0.9;
          rp.a *= 0.93;
          if (rp.a < 0.02) { ripples.splice(i, 1); continue; }
          ctx.strokeStyle = `rgba(15, 15, 15, ${rp.a.toFixed(3)})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Flow particles interacting with Hard Wall vs Soft Boundary
        for (let i = 0; i < dots.length; i++) {
          const d = dots[i];
          if (hasPortal && d.x < wallX && d.x > wallX - 160 && d.vx > 0) {
            d.vy += (portalY - d.y) * 0.0014;
            d.vy *= 0.96;
          }
          d.x += d.vx;
          d.y += d.vy;

          const nearGap = hasPortal && Math.abs(d.y - portalY) < portalRadius;
          if (!nearGap && d.x > wallX - 8 && d.x < wallX + 6 && d.vx > 0) {
            d.vx *= -0.88;
            d.x = wallX - 8;
            if (ripples.length < 18 && Math.random() < 0.25) {
              ripples.push({ x: wallX - 4, y: d.y, r: 2, a: 0.28 });
            }
          } else if (nearGap && !d.crossed && d.x >= wallX) {
            d.crossed = true;
            if (ripples.length < 18 && Math.random() < 0.45) {
              ripples.push({ x: wallX, y: d.y, r: 3, a: 0.32 });
            }
          }

          if (d.x < 0) { d.x = 0; d.vx = Math.abs(d.vx) + 0.18; d.crossed = false; }
          if (d.x > w) { d.x = 0; d.y = Math.random() * h; d.vx = 0.42 + Math.random() * 0.52; d.vy = (Math.random() - 0.5) * 0.3; d.crossed = false; }
          if (d.y < 10 || d.y > h - 10) d.vy *= -1;
          if (Math.abs(d.vx) < 0.28) d.vx = d.vx >= 0 ? 0.4 : -0.4;

          // Subtle motion tail
          ctx.strokeStyle = d.x > wallX ? "rgba(15, 15, 15, 0.24)" : "rgba(15, 15, 15, 0.14)";
          ctx.lineWidth = d.r * 0.7;
          ctx.beginPath();
          ctx.moveTo(d.x, d.y);
          ctx.lineTo(d.x - d.vx * 7, d.y - d.vy * 7);
          ctx.stroke();

          ctx.fillStyle = d.x > wallX ? "rgba(15, 15, 15, 0.55)" : "rgba(15, 15, 15, 0.30)";
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
          ctx.fill();
        }
        canvasRaf = requestAnimationFrame(tick);
      }
      if (canvasRaf) cancelAnimationFrame(canvasRaf);
      canvasRaf = requestAnimationFrame(tick);
    }

  window.initBoundaryCanvas = initBoundaryCanvas;
})();
