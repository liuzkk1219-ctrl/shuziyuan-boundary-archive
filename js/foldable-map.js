/**
 * 可复用组件：3D 折纸校园地图 + 自由缩放平移 + 现场标点 + Leaflet 实景卫星底图
 * 依赖：data/project.config.js 与 data/field.data.js（FM_LAYERS）
 */
(function () {
function initFoldableCampusMap() {
      const cfgMap = (window.PORTFOLIO_CONFIG && window.PORTFOLIO_CONFIG.map) || {};
      const FM_IMG_SRC = cfgMap.imageSrc || "./assets/campus-map.jpg";
      const GEO = cfgMap.geoBounds || { latN: 24.375245, latS: 24.369615, lonW: 118.040543, lonE: 118.047409 };
      const pctToLatLng = (px, py) => [
        GEO.latN - (py / 100) * (GEO.latN - GEO.latS),
        GEO.lonW + (px / 100) * (GEO.lonE - GEO.lonW)
      ];
      const fmtCoord = (lat, lon) => lat.toFixed(4) + "°N, " + lon.toFixed(4) + "°E";
      const clamp01 = v => Math.max(0, Math.min(1, v));

      const FM_LAYERS = window.FM_LAYERS;

      const FM_STORE = "digital_oasis_archive_fm_pins_v1";
      const fm = {
        layer: "grayzone",
        basemap: "paper",
        foldProgress: 1.0,
        isDeskTilt: false,
        cleanMap: false,
        motionPlaying: true,
        activePinId: "gz-1",
        draftPoint: null,
        hasEnteredOnce: false,
        userPins: []
      };
      try {
        const raw = localStorage.getItem(FM_STORE);
        if (raw) fm.userPins = JSON.parse(raw);
      } catch (e) { fm.userPins = []; }
      if (!fm.userPins.length) {
        fm.userPins = [{ id: "u-seed-1", cat: "骑手歇脚/转运", x: 65.5, y: 56, note: "午高峰 12:10 左右，东侧树荫下经常有三四辆外卖车短停等单。", time: "示例" }];
      }

      const assembly = document.getElementById("fm-assembly");
      const tiltWrap = document.getElementById("fm-tilt-wrapper");
      const overlay = document.getElementById("fm-overlay");
      const pocketTrig = document.getElementById("fm-pocket-trigger");
      const pinsLayer = document.getElementById("fm-pins-layer");
      const canvas = document.getElementById("fm-motion-canvas");
      const ctx = canvas.getContext("2d");
      const p1 = document.getElementById("fm-panel-1");
      const p2 = document.getElementById("fm-panel-2");
      const p3 = document.getElementById("fm-panel-3");
      const shades = [0,1,2,3].map(i => document.getElementById("fm-shade-" + i));
      const dithers = [0,1,2,3].map(i => document.getElementById("fm-dither-" + i));
      const foldRange = document.getElementById("fmFoldRange");
      const foldPct = document.getElementById("fmFoldPct");
      const foldBtn = document.getElementById("fmFoldToggleBtn");
      const cleanBtn = document.getElementById("fmCleanViewBtn");
      const tiltBtn = document.getElementById("fmTiltToggleBtn");
      const motionBtn = document.getElementById("fmMotionToggleBtn");
      const statusEl = document.getElementById("fmStageStatus");
      const coordEl = document.getElementById("fmCursorCoord");
      const stageWrap = document.getElementById("fm-stage-wrap");
      const leafletWrap = document.getElementById("fm-leaflet-wrap");

      let lMap = null, lGroup = null, foldRaf = null, mRaf = null, mTick = 0;

      document.querySelectorAll(".fm-bg-img").forEach(el => {
        el.style.backgroundImage = 'url("' + FM_IMG_SRC + '")';
      });

      function applyFold(u) {
        u = clamp01(u);
        fm.foldProgress = u;
        foldRange.value = Math.round(u * 100);
        foldPct.textContent = Math.round(u * 100) + "%";
        const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        const a1 = -176 * (1 - ease(clamp01((u - 0.36) / 0.64)));
        const a2 =  176 * (1 - ease(clamp01((u - 0.18) / 0.54)));
        const a3 = -176 * (1 - ease(clamp01(u / 0.50)));
        p1.style.transform = "rotateY(" + a1.toFixed(2) + "deg)";
        p2.style.transform = "rotateY(" + a2.toFixed(2) + "deg)";
        p3.style.transform = "rotateY(" + a3.toFixed(2) + "deg)";

        const lift = Math.sin(u * Math.PI);
        const shiftX = (1 - ease(u)) * 37.5;
        const sc = 0.87 + 0.13 * ease(u);
        const pitch = lift * 7.5;
        assembly.style.transform = "translateX(" + shiftX.toFixed(2) + "%) scale(" + sc.toFixed(3) + ") rotateX(" + pitch.toFixed(2) + "deg)";
        assembly.style.filter = "drop-shadow(0 " + (8 + lift * 18).toFixed(1) + "px " + (14 + lift * 22).toFixed(1) + "px rgba(0,0,0," + (0.08 + lift * 0.16).toFixed(2) + "))";

        const s1 = Math.sin(Math.abs(a1) * Math.PI / 180);
        const s2 = Math.sin(Math.abs(a2) * Math.PI / 180);
        const s3 = Math.sin(Math.abs(a3) * Math.PI / 180);
        shades[0].style.background = "linear-gradient(90deg, rgba(255,255,255," + (s1 * 0.08).toFixed(3) + ") 0%, transparent 42%, rgba(0,0,0," + (s1 * 0.34).toFixed(3) + ") 100%)";
        shades[0].style.opacity = s1 > 0.01 ? 1 : 0; dithers[0].style.opacity = (s1 * 0.24).toFixed(3);
        shades[1].style.background = "linear-gradient(90deg, rgba(0,0,0," + (s1 * 0.42).toFixed(3) + ") 0%, rgba(255,255,255," + (s2 * 0.18).toFixed(3) + ") 100%)";
        shades[1].style.opacity = (s1 + s2) > 0.01 ? 1 : 0; dithers[1].style.opacity = (Math.max(s1, s2) * 0.36).toFixed(3);
        shades[2].style.background = "linear-gradient(90deg, rgba(0,0,0," + (s2 * 0.38).toFixed(3) + ") 0%, rgba(255,255,255," + (s2 * 0.08).toFixed(3) + ") 50%, rgba(0,0,0," + (s3 * 0.28).toFixed(3) + ") 100%)";
        shades[2].style.opacity = (s2 + s3) > 0.01 ? 1 : 0; dithers[2].style.opacity = (Math.max(s2, s3) * 0.34).toFixed(3);
        shades[3].style.background = "linear-gradient(90deg, rgba(0,0,0," + (s3 * 0.42).toFixed(3) + ") 0%, rgba(255,255,255," + (s3 * 0.10).toFixed(3) + ") 85%)";
        shades[3].style.opacity = s3 > 0.01 ? 1 : 0; dithers[3].style.opacity = (s3 * 0.32).toFixed(3);

        if (u >= 0.96) {
          overlay.classList.remove("hidden-folded");
          pocketTrig.classList.remove("visible");
          foldBtn.textContent = "折纸";
          statusEl.textContent = fm.cleanMap
            ? "纯净底图"
            : (fm.layer === "fieldpin" ? "点击地图标点" : "拖拽平移 · 滚轮缩放");
        } else {
          overlay.classList.add("hidden-folded");
          pocketTrig.classList.toggle("visible", u <= 0.18);
          foldBtn.textContent = u < 0.5 ? "展开" : "折纸";
          statusEl.textContent = u <= 0.18 ? "点击卡片展开" : "折纸 " + Math.round(u * 100) + "%";
        }
      }

      function animateFoldTo(target, dur) {
        if (foldRaf) cancelAnimationFrame(foldRaf);
        const start = fm.foldProgress, t0 = performance.now(), ms = dur || 820;
        function step(now) {
          const p = clamp01((now - t0) / ms);
          const eased = 1 - Math.pow(1 - p, 4);
          applyFold(start + (target - start) * eased);
          if (p < 1) foldRaf = requestAnimationFrame(step); else foldRaf = null;
        }
        foldRaf = requestAnimationFrame(step);
      }

      function getPins() {
        if (fm.layer === "fieldpin") {
          return fm.userPins.map((u, i) => ({
            id: u.id, num: String(i + 1), title: u.cat, x: u.x, y: u.y, kind: "user",
            role: "调研补充现场点", loc: fmtCoord.apply(null, pctToLatLng(u.x, u.y)), summary: u.note
          }));
        }
        return FM_LAYERS[fm.layer].pins.map((p, i) => Object.assign({ num: String(i + 1) }, p));
      }

      function renderPins() {
        const pins = getPins();
        pinsLayer.innerHTML = "";
        pins.forEach(p => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "fm-pin" + (p.id === fm.activePinId ? " active" : "");
          btn.style.left = p.x + "%";
          btn.style.top = p.y + "%";
          btn.setAttribute("aria-label", p.title);
          const badgeCls = p.kind === "user" ? "fm-pin-badge user" : (p.kind === "ref" ? "fm-pin-badge ref" : "fm-pin-badge");
          btn.innerHTML = '<span class="' + badgeCls + '">' + p.num + '</span><span class="fm-pin-tip">' + p.title + '</span>';
          btn.addEventListener("click", (e) => { e.stopPropagation(); fm.activePinId = p.id; renderPins(); });
          pinsLayer.appendChild(btn);
        });
        if (fm.layer === "fieldpin" && fm.draftPoint) {
          const d = document.createElement("div");
          d.className = "fm-pin active";
          d.style.left = fm.draftPoint.x + "%";
          d.style.top = fm.draftPoint.y + "%";
          d.style.pointerEvents = "none";
          d.innerHTML = '<span class="fm-pin-badge user">+</span>';
          pinsLayer.appendChild(d);
        }
        renderInspector(pins);
        renderQuickList(pins);
      }

      function renderInspector(pins) {
        const badge = document.getElementById("fmInspBadge");
        const coord = document.getElementById("fmInspCoord");
        const title = document.getElementById("fmInspTitle");
        const summary = document.getElementById("fmInspSummary");
        const meta = document.getElementById("fmInspMeta");
        if (!pins.length) {
          badge.textContent = "现场标点"; coord.textContent = "24.3724°N, 118.0440°E";
          title.textContent = "暂无现场标点"; summary.textContent = "点击左侧卫星地图任意位置添加第一条现场记录。"; meta.innerHTML = "";
          return;
        }
        const pin = pins.find(x => x.id === fm.activePinId) || pins[0];
        fm.activePinId = pin.id;
        const [lat, lon] = pctToLatLng(pin.x, pin.y);
        badge.textContent = FM_LAYERS[fm.layer].label + " · 0" + pin.num;
        coord.textContent = fmtCoord(lat, lon);
        title.textContent = pin.title;
        summary.textContent = pin.summary;
        meta.innerHTML =
          '<div class="flex justify-between gap-2"><span>位置</span><span class="text-[#0f0f0f] font-medium text-right">' + pin.loc + '</span></div>' +
          '<div class="flex justify-between gap-2"><span>性质</span><span class="text-[#0f0f0f] font-medium text-right">' + pin.role + '</span></div>';
      }

      function renderQuickList(pins) {
        const stdWrap = document.getElementById("fmStdListWrap");
        const fieldWrap = document.getElementById("fmFieldPinPanel");
        const ql = document.getElementById("fmPinQuickList");
        if (fm.layer === "fieldpin") {
          stdWrap.classList.add("hidden"); fieldWrap.classList.remove("hidden");
          const uList = document.getElementById("fmUserPinList");
          document.getElementById("fmUserPinCount").textContent = fm.userPins.length + " 条";
          uList.innerHTML = "";
          fm.userPins.forEach((u, i) => {
            const row = document.createElement("div");
            row.className = "p-2 rounded-lg bg-[#f6f5f1] border border-black/10 text-xs flex justify-between gap-2";
            row.innerHTML = '<div class="min-w-0 cursor-pointer flex-1"><div class="font-semibold text-[#0f0f0f]">#' + (i+1) + ' ' + u.cat + '</div><div class="text-[11px] text-[#525252] truncate">' + u.note + '</div></div><button type="button" class="fm-del text-[11px] text-[#71717a] hover:text-black cursor-pointer">删</button>';
            row.querySelector(".flex-1").addEventListener("click", () => { fm.activePinId = u.id; renderPins(); });
            row.querySelector(".fm-del").addEventListener("click", () => {
              fm.userPins = fm.userPins.filter(x => x.id !== u.id);
              try { localStorage.setItem(FM_STORE, JSON.stringify(fm.userPins)); } catch (e) {}
              renderPins();
            });
            uList.appendChild(row);
          });
          if (ql) {
            ql.innerHTML = '<span class="text-[11px] text-[#71717a] py-1">标点模式：直接点击上方地图任意位置即可落点（支持缩放后精准标点）</span>';
          }
          return;
        }
        stdWrap.classList.remove("hidden"); fieldWrap.classList.add("hidden");
        const activeIdx = Math.max(0, pins.findIndex(x => x.id === fm.activePinId));
        const listCountEl = document.getElementById("fmListCount");
        if (listCountEl) listCountEl.textContent = (activeIdx + 1) + " / " + pins.length;
        if (!ql) return;
        ql.innerHTML = "";
        pins.forEach(p => {
          const act = p.id === fm.activePinId;
          const b = document.createElement("button");
          b.type = "button";
          b.className = "shrink-0 px-2.5 py-1 rounded-full border text-[11px] flex items-center gap-1.5 transition cursor-pointer " +
            (act ? "bg-[#0f0f0f] text-white border-[#0f0f0f] font-medium" : "bg-white/80 text-[#3f3f46] border-black/10 hover:border-black/30 hover:text-[#0f0f0f]");
          b.innerHTML = '<span class="font-mono-num opacity-70">0' + p.num + '</span><span>' + p.title + '</span>';
          b.addEventListener("click", () => {
            fm.activePinId = p.id;
            renderPins();
            if (typeof window.__fmFocusPin === "function") window.__fmFocusPin(p);
          });
          ql.appendChild(b);
        });
      }

      function resizeCanvas() {
        const rect = canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.round(rect.width * dpr);
        canvas.height = Math.round(rect.height * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }

      function drawFootprint(x, y, ang, side, alpha) {
        ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
        ctx.fillStyle = "rgba(15,15,15," + alpha.toFixed(2) + ")";
        ctx.beginPath(); ctx.ellipse(0, side * 3.2, 4, 1.9, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      function drawTrails() {
        const rect = canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const w = rect.width, h = rect.height;
        ctx.clearRect(0, 0, w, h);

        // Site boundary + 2m north canal hairline
        ctx.save();
        ctx.strokeStyle = "rgba(15,15,15,0.52)"; ctx.lineWidth = 1.3; ctx.setLineDash([5,4]);
        ctx.strokeRect(w * 0.30, h * 0.42, w * 0.35, h * 0.24);
        ctx.strokeStyle = "rgba(15,15,15,0.82)"; ctx.lineWidth = 1.8; ctx.setLineDash([2,3]);
        ctx.beginPath(); ctx.moveTo(w * 0.30, h * 0.408); ctx.lineTo(w * 0.66, h * 0.408); ctx.stroke();
        ctx.restore();

        const trails = (FM_LAYERS[fm.layer] && FM_LAYERS[fm.layer].trails) || [];
        trails.forEach((tr, ti) => {
          const pts = tr.points.map(([px, py]) => [w*px/100, h*py/100]);
          if (pts.length < 2) return;
          ctx.save(); ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
          for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
          if (tr.style === "dashed") {
            ctx.strokeStyle = "rgba(15,15,15,0.72)"; ctx.lineWidth = 1.9; ctx.setLineDash([7,6]);
            ctx.lineDashOffset = -mTick * tr.speed * 1.4; ctx.stroke();
          } else if (tr.style === "double") {
            ctx.strokeStyle = "rgba(15,15,15,0.4)"; ctx.lineWidth = 4.2; ctx.stroke();
            ctx.strokeStyle = "rgba(255,255,255,0.9)"; ctx.lineWidth = 1.4; ctx.setLineDash([8,6]);
            ctx.lineDashOffset = -mTick * tr.speed * 1.2; ctx.stroke();
          } else {
            ctx.strokeStyle = "rgba(15,15,15,0.34)"; ctx.lineWidth = 1.4; ctx.setLineDash([2,5]); ctx.stroke();
          }
          ctx.restore();

          let segs = [], total = 0;
          for (let i = 0; i < pts.length - 1; i++) {
            const dx = pts[i+1][0] - pts[i][0], dy = pts[i+1][1] - pts[i][1], len = Math.hypot(dx, dy);
            segs.push({ x1: pts[i][0], y1: pts[i][1], dx, dy, len, ang: Math.atan2(dy, dx), start: total });
            total += len;
          }
          if (total < 1) return;
          const head = ((mTick * tr.speed * 1.35) + ti * 60) % total;
          for (let k = 0; k < 6; k++) {
            const d = (head - k * 14 + total) % total;
            const sg = segs.find(s => d >= s.start && d <= s.start + s.len) || segs[0];
            const f = (d - sg.start) / (sg.len || 1);
            drawFootprint(sg.x1 + sg.dx * f, sg.y1 + sg.dy * f, sg.ang, k % 2 === 0 ? 1 : -1, Math.max(0.12, 0.85 - k * 0.13));
          }
        });
      }

      function loop() {
        if (fm.motionPlaying && fm.foldProgress > 0.9 && !fm.cleanMap && (window.__appState && window.__appState.activeTab) === "fieldlog") {
          mTick += 1;
          drawTrails();
        }
        mRaf = requestAnimationFrame(loop);
      }

      function ensureLeaflet() {
        if (lMap) { setTimeout(() => lMap.invalidateSize(), 60); syncLeaflet(); return; }
        if (typeof L === "undefined") return;
        lMap = L.map("fm-leaflet-map", { center: [24.37243, 118.043976], zoom: 17, minZoom: 14, maxZoom: 18 });
        L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {
          attribution: "Tiles &copy; Esri — 厦门大学漳州校区", maxZoom: 18
        }).addTo(lMap);
        L.rectangle([pctToLatLng(30, 66), pctToLatLng(65, 42)], {
          color: "#0f0f0f", weight: 2, dashArray: "6,4", fillColor: "#0f0f0f", fillOpacity: 0.08
        }).addTo(lMap);
        lGroup = L.layerGroup().addTo(lMap);
        syncLeaflet();
      }

      function syncLeaflet() {
        if (!lGroup) return;
        lGroup.clearLayers();
        getPins().forEach(p => {
          const [lat, lon] = pctToLatLng(p.x, p.y);
          const m = L.circleMarker([lat, lon], { radius: 6, color: "#fff", weight: 2, fillColor: "#0f0f0f", fillOpacity: 1 }).addTo(lGroup);
          m.bindPopup("<strong>0" + p.num + " " + p.title + "</strong><br/><span style='font-size:12px'>" + p.summary + "</span>");
          m.on("click", () => { fm.activePinId = p.id; renderPins(); });
        });
      }

      // ==================== FREE PAN, ZOOM, PINCH, FULLSCREEN & FLOATING CARD ENGINE ====================
      const canvasShell = document.getElementById("fm-canvas-shell");
      const panZoomInner = document.getElementById("fm-panzoom-inner");
      const zoomResetBtn = document.getElementById("fmZoomResetBtn");
      const zoomInBtn = document.getElementById("fmZoomInBtn");
      const zoomOutBtn = document.getElementById("fmZoomOutBtn");
      const fullscreenBtn = document.getElementById("fmFullscreenBtn");
      const floatingCard = document.getElementById("fmFloatingCard");
      const cardBody = document.getElementById("fmCardBody");
      const cardCollapseBtn = document.getElementById("fmCardCollapseBtn");
      const satColorBtn = document.getElementById("fmSatColorToggleBtn");
      const leafletMapEl = document.getElementById("fm-leaflet-map");

      const cam = { scale: 1, tx: 0, ty: 0, dragging: false, moved: false, startX: 0, startY: 0, startTx: 0, startTy: 0 };
      const activePointers = new Map();
      let pinchStartDist = 0, pinchStartScale = 1;

      function clampCam() {
        const maxPanX = Math.max(80, (canvasShell.clientWidth * 0.55) * (cam.scale - 0.65));
        const maxPanY = Math.max(80, (canvasShell.clientHeight * 0.55) * (cam.scale - 0.65));
        cam.scale = Math.max(0.85, Math.min(3.2, cam.scale));
        cam.tx = Math.max(-maxPanX, Math.min(maxPanX, cam.tx));
        cam.ty = Math.max(-maxPanY, Math.min(maxPanY, cam.ty));
      }

      const scaleLineEl = document.getElementById("fmScaleLine");
      const scaleLabelEl = document.getElementById("fmScaleLabel");
      const legendPillEl = document.getElementById("fmLegendPill");

      const LAYER_LEGENDS = {
        grayzone: [
          { sym: '<span class="inline-block w-2 h-2 rounded-full bg-[#111111]"></span>', text: "灰区实测点" },
          { sym: '<span class="inline-block w-4 border-t-[1.5px] border-dashed border-[#111111]"></span>', text: "2m 北渠红线" }
        ],
        flows: [
          { sym: '<span class="inline-block w-4 border-t-[2px] border-dashed border-[#111111]"></span>', text: "骑手脉冲线" },
          { sym: '<span class="inline-block w-4 h-[3px] border-y border-[#111111]"></span>', text: "安保巡查线" },
          { sym: '<span class="inline-block w-2 h-2 rounded-full bg-[#111111]/60"></span>', text: "步行脚印" }
        ],
        softborder: [
          { sym: '<span class="inline-block w-2 h-2 rounded-full bg-[#111111]"></span>', text: "三级驿站节点" },
          { sym: '<span class="inline-block w-4 border-t-[1.5px] border-dotted border-[#111111]"></span>', text: "接驳慢行环" }
        ],
        fieldpin: [
          { sym: '<span class="inline-block w-2.5 h-2.5 rounded-[3px] bg-[#111111]"></span>', text: "点击地图任意处落点" }
        ]
      };

      function renderLayerLegend() {
        if (!legendPillEl) return;
        const items = LAYER_LEGENDS[fm.layer] || LAYER_LEGENDS.grayzone;
        legendPillEl.innerHTML = items.map(it =>
          '<span class="inline-flex items-center gap-1.5">' + it.sym + '<span>' + it.text + '</span></span>'
        ).join('<span class="text-black/15">·</span>');
      }

      function updateScaleBar() {
        if (!scaleLineEl || !scaleLabelEl) return;
        const basePx = assembly.offsetWidth || 680;
        const metersPerPx = 764 / Math.max(100, basePx * cam.scale);
        const steps = [25, 50, 100, 150, 200, 300];
        let best = 100;
        for (let i = 0; i < steps.length; i++) {
          const px = steps[i] / metersPerPx;
          if (px >= 34 && px <= 88) { best = steps[i]; break; }
          if (px < 34) best = steps[Math.min(i + 1, steps.length - 1)];
        }
        const widthPx = Math.max(28, Math.min(92, Math.round(best / metersPerPx)));
        scaleLineEl.style.width = widthPx + "px";
        scaleLabelEl.textContent = best + "m";
      }

      function applyCamera(smooth) {
        clampCam();
        panZoomInner.classList.toggle("smooth-cam", !!smooth);
        panZoomInner.style.transform = `translate3d(${cam.tx.toFixed(1)}px, ${cam.ty.toFixed(1)}px, 0) scale(${cam.scale.toFixed(3)})`;
        if (zoomResetBtn) zoomResetBtn.textContent = Math.round(cam.scale * 100) + "%";
        updateScaleBar();
      }

      function resetCamera(smooth) {
        cam.scale = 1; cam.tx = 0; cam.ty = 0;
        applyCamera(smooth);
      }

      function zoomBy(factor, clientX, clientY, smooth) {
        const oldScale = cam.scale;
        const nextScale = Math.max(0.85, Math.min(3.2, oldScale * factor));
        if (clientX != null && clientY != null && canvasShell) {
          const rect = canvasShell.getBoundingClientRect();
          const cx = clientX - (rect.left + rect.width / 2);
          const cy = clientY - (rect.top + rect.height / 2);
          const ratio = nextScale / oldScale;
          cam.tx = cx - (cx - cam.tx) * ratio;
          cam.ty = cy - (cy - cam.ty) * ratio;
        }
        cam.scale = nextScale;
        applyCamera(smooth);
      }

      window.__fmFocusPin = (pin) => {
        if (!pin || fm.basemap === "leaflet" || fm.foldProgress < 0.96) return;
        if (floatingCard && floatingCard.classList.contains("collapsed")) {
          floatingCard.classList.remove("collapsed");
          cardBody.classList.remove("hidden");
          cardCollapseBtn.textContent = "−";
        }
        if (cam.scale > 1.05) {
          const r = assembly.getBoundingClientRect();
          const baseW = r.width / cam.scale;
          const baseH = r.height / cam.scale;
          cam.tx = -((pin.x - 50) / 100) * baseW * cam.scale * 0.85;
          cam.ty = -((pin.y - 50) / 100) * baseH * cam.scale * 0.85;
          applyCamera(true);
        }
      };

      // Mouse wheel zoom
      canvasShell.addEventListener("wheel", (e) => {
        if (e.target.closest(".fm-floating-card")) return;
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.14 : 1 / 1.14;
        zoomBy(factor, e.clientX, e.clientY, false);
      }, { passive: false });

      // Double-click to zoom in or reset
      canvasShell.addEventListener("dblclick", (e) => {
        if (e.target.closest(".fm-hud, .fm-floating-card, .fm-pin, #fm-pocket-trigger")) return;
        if (cam.scale > 1.7) resetCamera(true);
        else zoomBy(1.65, e.clientX, e.clientY, true);
      });

      // Pointer drag-to-pan + 2-finger pinch-to-zoom
      canvasShell.addEventListener("pointerdown", (e) => {
        if (e.target.closest(".fm-hud, .fm-floating-card, .fm-pin, #fm-pocket-trigger, button, input, select, textarea")) return;
        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        canvasShell.setPointerCapture(e.pointerId);
        if (activePointers.size === 1) {
          cam.dragging = true;
          cam.moved = false;
          cam.startX = e.clientX; cam.startY = e.clientY;
          cam.startTx = cam.tx; cam.startTy = cam.ty;
          canvasShell.classList.add("is-dragging");
        } else if (activePointers.size === 2) {
          cam.dragging = false;
          const pts = Array.from(activePointers.values());
          pinchStartDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
          pinchStartScale = cam.scale;
        }
      });

      canvasShell.addEventListener("pointermove", (e) => {
        if (!activePointers.has(e.pointerId)) return;
        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (activePointers.size === 2 && pinchStartDist > 10) {
          const pts = Array.from(activePointers.values());
          const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
          cam.scale = Math.max(0.85, Math.min(3.2, pinchStartScale * (dist / pinchStartDist)));
          applyCamera(false);
          cam.moved = true;
          return;
        }
        if (!cam.dragging) return;
        const dx = e.clientX - cam.startX;
        const dy = e.clientY - cam.startY;
        if (Math.hypot(dx, dy) > 4) cam.moved = true;
        cam.tx = cam.startTx + dx;
        cam.ty = cam.startTy + dy;
        applyCamera(false);
      });

      function endPointer(e) {
        activePointers.delete(e.pointerId);
        if (activePointers.size === 0) {
          cam.dragging = false;
          canvasShell.classList.remove("is-dragging");
        }
      }
      canvasShell.addEventListener("pointerup", endPointer);
      canvasShell.addEventListener("pointercancel", endPointer);

      if (zoomInBtn) zoomInBtn.addEventListener("click", () => zoomBy(1.28, null, null, true));
      if (zoomOutBtn) zoomOutBtn.addEventListener("click", () => zoomBy(1 / 1.28, null, null, true));
      if (zoomResetBtn) zoomResetBtn.addEventListener("click", () => resetCamera(true));

      // Collapsible Floating Card
      if (cardCollapseBtn) {
        cardCollapseBtn.addEventListener("click", () => {
          const isCollapsed = floatingCard.classList.toggle("collapsed");
          cardBody.classList.toggle("hidden", isCollapsed);
          cardCollapseBtn.textContent = isCollapsed ? "+" : "−";
        });
      }

      // Fullscreen toggle
      if (fullscreenBtn) {
        fullscreenBtn.addEventListener("click", () => {
          const isFs = canvasShell.classList.toggle("fm-fullscreen");
          fullscreenBtn.textContent = isFs ? "退出全屏" : "全屏";
          setTimeout(() => { resizeCanvas(); drawTrails(); }, 60);
        });
      }

      // Leaflet monochrome / full-color satellite toggle
      if (satColorBtn && leafletMapEl) {
        satColorBtn.addEventListener("click", () => {
          const isMono = leafletMapEl.classList.toggle("sat-mono");
          satColorBtn.textContent = isMono ? "切换彩色实景" : "切换黑白底图";
        });
      }

      function setBasemap(mode) {
        fm.basemap = mode;
        document.querySelectorAll(".fm-basemap-btn").forEach(b => {
          const act = b.getAttribute("data-fmbasemap") === mode;
          b.className = "fm-basemap-btn px-2.5 py-1 rounded-md text-xs font-medium transition cursor-pointer " +
            (act ? "bg-[#0f0f0f] text-white" : "text-[#525252] hover:text-[#0f0f0f]");
        });
        if (mode === "leaflet") {
          canvasShell.classList.remove("fm-fullscreen");
          if (fullscreenBtn) fullscreenBtn.textContent = "全屏";
          stageWrap.style.display = "none"; leafletWrap.style.display = "block"; ensureLeaflet();
        } else {
          leafletWrap.style.display = "none"; stageWrap.style.display = "block";
          assembly.classList.toggle("mode-sat", mode === "sat");
          resizeCanvas(); drawTrails();
        }
      }

      document.querySelectorAll(".fm-layer-btn").forEach(btn => {
        btn.addEventListener("click", () => {
          fm.layer = btn.getAttribute("data-fmlayer");
          canvasShell.classList.toggle("is-pinmode", fm.layer === "fieldpin");
          document.querySelectorAll(".fm-layer-btn").forEach(b => {
            const act = b.getAttribute("data-fmlayer") === fm.layer;
            b.className = "fm-layer-btn px-3 py-1.5 rounded-full text-xs font-medium transition cursor-pointer " +
              (act ? "bg-[#0f0f0f] text-white" : "bg-white/80 border border-black/15 text-[#0f0f0f] hover:bg-white");
          });
          const pins = getPins();
          fm.activePinId = pins.length ? pins[0].id : null;
          if (fm.cleanMap) { fm.cleanMap = false; overlay.classList.remove("clean-map"); cleanBtn.textContent = "纯净"; }
          if (fm.foldProgress < 0.96 && fm.basemap !== "leaflet") animateFoldTo(1.0, 620);
          if (floatingCard && floatingCard.classList.contains("collapsed")) {
            floatingCard.classList.remove("collapsed"); cardBody.classList.remove("hidden"); cardCollapseBtn.textContent = "−";
          }
          renderPins(); renderLayerLegend(); drawTrails(); syncLeaflet();
        });
      });

      document.querySelectorAll(".fm-basemap-btn").forEach(btn => {
        btn.addEventListener("click", () => setBasemap(btn.getAttribute("data-fmbasemap")));
      });
      document.getElementById("fmBackToFoldBtn").addEventListener("click", () => setBasemap("paper"));

      foldBtn.addEventListener("click", () => {
        if (fm.basemap === "leaflet") setBasemap("paper");
        if (cam.scale > 1.05) resetCamera(true);
        animateFoldTo(fm.foldProgress > 0.5 ? 0.0 : 1.0, 820);
      });
      pocketTrig.addEventListener("click", () => animateFoldTo(1.0, 820));
      foldRange.addEventListener("input", (e) => { if (foldRaf) cancelAnimationFrame(foldRaf); applyFold(Number(e.target.value) / 100); });

      cleanBtn.addEventListener("click", () => {
        fm.cleanMap = !fm.cleanMap;
        overlay.classList.toggle("clean-map", fm.cleanMap);
        cleanBtn.textContent = fm.cleanMap ? "显点" : "纯净";
        applyFold(fm.foldProgress);
      });

      tiltBtn.addEventListener("click", () => {
        fm.isDeskTilt = !fm.isDeskTilt;
        tiltWrap.classList.toggle("desk-tilt", fm.isDeskTilt);
        tiltBtn.textContent = fm.isDeskTilt ? "俯视" : "3D斜视";
      });

      motionBtn.addEventListener("click", () => {
        fm.motionPlaying = !fm.motionPlaying;
        motionBtn.textContent = fm.motionPlaying ? "动线" : "已停";
      });

      function stepPin(dir) {
        const pins = getPins(); if (!pins.length) return;
        const i = pins.findIndex(x => x.id === fm.activePinId);
        const nextPin = pins[(i + dir + pins.length) % pins.length];
        fm.activePinId = nextPin.id;
        renderPins();
        window.__fmFocusPin(nextPin);
      }
      document.getElementById("fmPrevPinBtn").addEventListener("click", () => stepPin(-1));
      document.getElementById("fmNextPinBtn").addEventListener("click", () => stepPin(1));

      // Keyboard shortcuts for effortless desktop exploration
      document.addEventListener("keydown", (e) => {
        if ((window.__appState && window.__appState.activeTab) !== "fieldlog") return;
        if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
        if (e.key === "ArrowRight") { e.preventDefault(); stepPin(1); }
        else if (e.key === "ArrowLeft") { e.preventDefault(); stepPin(-1); }
        else if (e.key === "+" || e.key === "=") { e.preventDefault(); zoomBy(1.25, null, null, true); }
        else if (e.key === "-") { e.preventDefault(); zoomBy(1 / 1.25, null, null, true); }
        else if (e.key === "0") { e.preventDefault(); resetCamera(true); }
        else if (e.key === "Escape" && canvasShell.classList.contains("fm-fullscreen")) {
          canvasShell.classList.remove("fm-fullscreen");
          if (fullscreenBtn) fullscreenBtn.textContent = "全屏";
          setTimeout(() => { resizeCanvas(); drawTrails(); updateScaleBar(); }, 60);
        }
      });

      overlay.addEventListener("mousemove", (e) => {
        const r = overlay.getBoundingClientRect();
        const [lat, lon] = pctToLatLng(clamp01((e.clientX - r.left)/r.width)*100, clamp01((e.clientY - r.top)/r.height)*100);
        coordEl.textContent = fmtCoord(lat, lon);
      });

      overlay.addEventListener("click", (e) => {
        if (cam.moved) { cam.moved = false; return; }
        if (fm.layer !== "fieldpin" || fm.foldProgress < 0.96 || fm.cleanMap) return;
        if (e.target.closest(".fm-pin")) return;
        const r = overlay.getBoundingClientRect();
        const px = Number((clamp01((e.clientX - r.left)/r.width)*100).toFixed(1));
        const py = Number((clamp01((e.clientY - r.top)/r.height)*100).toFixed(1));
        fm.draftPoint = { x: px, y: py };
        document.getElementById("fmDraftCoord").textContent = fmtCoord.apply(null, pctToLatLng(px, py));
        renderPins();
      });

      document.getElementById("fmSavePinBtn").addEventListener("click", () => {
        if (!fm.draftPoint) { showToast("请先点击地图选定位置"); return; }
        const note = document.getElementById("fmPinNoteInput").value.trim();
        if (!note) { showToast("请写一句现场观察"); return; }
        const item = { id: "u-" + Date.now(), cat: document.getElementById("fmPinCatInput").value, x: fm.draftPoint.x, y: fm.draftPoint.y, note, time: "刚刚" };
        fm.userPins.unshift(item);
        fm.activePinId = item.id;
        fm.draftPoint = null;
        document.getElementById("fmPinNoteInput").value = "";
        document.getElementById("fmDraftCoord").textContent = "已保存 · 可继续点选";
        try { localStorage.setItem(FM_STORE, JSON.stringify(fm.userPins)); } catch (e) {}
        renderPins(); syncLeaflet(); showToast("现场标点已保存到调研地图");
      });

      document.getElementById("fmExportPinsBtn").addEventListener("click", () => {
        const payload = JSON.stringify(fm.userPins.map(u => {
          const [lat, lon] = pctToLatLng(u.x, u.y);
          return { category: u.cat, note: u.note, lat: Number(lat.toFixed(6)), lon: Number(lon.toFixed(6)) };
        }), null, 2);
        try { navigator.clipboard.writeText(payload); } catch (e) {
          const ta = document.createElement("textarea"); ta.value = payload; document.body.appendChild(ta); ta.select(); document.execCommand("copy"); document.body.removeChild(ta);
        }
        showToast("已复制现场标点 JSON");
      });

      window.addEventListener("resize", () => { resizeCanvas(); drawTrails(); updateScaleBar(); });

      window.__onEnterFieldlogMap = () => {
        setTimeout(() => {
          resizeCanvas();
          drawTrails();
          updateScaleBar();
          if (!fm.hasEnteredOnce) {
            fm.hasEnteredOnce = true;
            applyFold(0.22);
            setTimeout(() => animateFoldTo(1.0, 900), 80);
          }
        }, 40);
      };

      renderPins();
      renderLayerLegend();
      applyFold(1.0);
      applyCamera(false);
      loop();
    }

  window.initFoldableCampusMap = initFoldableCampusMap;
})();
