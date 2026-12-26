/**
 * 社会学田野调研互动地图引擎
 * - 3D 折纸展开作为进入地图时的流畅开场动画（无冗余手动折纸控件）
 * - 自由平移/缩放/捏合 + 全校实景卫星切换
 * - 自由社会调研标注：一键开启落点、4 种社会学符号（●/◆/▲/★）、自定义标签与时段、编辑/删除与导出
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
    const nowHM = () => {
      const d = new Date();
      return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
    };

    const FM_LAYERS = window.FM_LAYERS || {};
    const FM_STORE = "digital_oasis_archive_fm_pins_v2";

    const fm = {
      layer: "grayzone",
      basemap: "paper",
      foldProgress: 1.0,
      motionPlaying: true,
      dropMode: false,
      activeSymbol: "●",
      editingPinId: null,
      activePinId: "gz-1",
      draftPoint: null,
      hasEnteredOnce: false,
      userPins: []
    };

    // Load saved field pins (migrate v1 if present)
    try {
      const raw = localStorage.getItem(FM_STORE) || localStorage.getItem("digital_oasis_archive_fm_pins_v1");
      if (raw) fm.userPins = JSON.parse(raw);
    } catch (e) { fm.userPins = []; }
    if (!Array.isArray(fm.userPins) || !fm.userPins.length) {
      fm.userPins = [{
        id: "u-seed-1",
        sym: "▲",
        cat: "骑手歇脚",
        x: 65.5,
        y: 56,
        note: "午高峰 12:10 左右，东侧树荫下经常有三四辆外卖车短停等单。",
        time: "12:10"
      }];
    }

    function savePins() {
      try { localStorage.setItem(FM_STORE, JSON.stringify(fm.userPins)); } catch (e) {}
    }

    const assembly = document.getElementById("fm-assembly");
    const overlay = document.getElementById("fm-overlay");
    const pinsLayer = document.getElementById("fm-pins-layer");
    const canvas = document.getElementById("fm-motion-canvas");
    const ctx = canvas.getContext("2d");
    const p1 = document.getElementById("fm-panel-1");
    const p2 = document.getElementById("fm-panel-2");
    const p3 = document.getElementById("fm-panel-3");
    const shades = [0, 1, 2, 3].map(i => document.getElementById("fm-shade-" + i));
    const dithers = [0, 1, 2, 3].map(i => document.getElementById("fm-dither-" + i));
    const motionBtn = document.getElementById("fmMotionToggleBtn");
    const coordEl = document.getElementById("fmCursorCoord");
    const modeDotEl = document.getElementById("fmModeDot");
    const stageWrap = document.getElementById("fm-stage-wrap");
    const leafletWrap = document.getElementById("fm-leaflet-wrap");
    const dropModeBtn = document.getElementById("fmDropModeBtn");
    const myPinsBadge = document.getElementById("fmMyPinsBadge");

    let lMap = null, lGroup = null, foldRaf = null, mTick = 0;

    document.querySelectorAll(".fm-bg-img").forEach(el => {
      el.style.backgroundImage = 'url("' + FM_IMG_SRC + '")';
    });

    // ==================== SILKY 3D ORIGAMI OPENING ANIMATION ====================
    function applyFold(u) {
      u = clamp01(u);
      fm.foldProgress = u;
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
      assembly.style.filter = lift > 0.01
        ? "drop-shadow(0 " + (8 + lift * 18).toFixed(1) + "px " + (14 + lift * 22).toFixed(1) + "px rgba(0,0,0," + (0.08 + lift * 0.16).toFixed(2) + "))"
        : "none";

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

      overlay.classList.toggle("hidden-folded", u < 0.96);
    }

    function animateFoldTo(target, dur) {
      if (foldRaf) cancelAnimationFrame(foldRaf);
      const start = fm.foldProgress, t0 = performance.now(), ms = dur || 860;
      function step(now) {
        const p = clamp01((now - t0) / ms);
        const eased = 1 - Math.pow(1 - p, 4);
        applyFold(start + (target - start) * eased);
        if (p < 1) foldRaf = requestAnimationFrame(step); else foldRaf = null;
      }
      foldRaf = requestAnimationFrame(step);
    }

    // ==================== PINS & FREE ANNOTATION ENGINE ====================
    function getPins() {
      if (fm.layer === "fieldpin" || fm.dropMode) {
        return fm.userPins.map((u, i) => ({
          id: u.id,
          num: u.sym || "●",
          title: u.cat || "现场观察",
          x: u.x,
          y: u.y,
          kind: "user",
          time: u.time || "",
          role: "调研标注",
          loc: fmtCoord.apply(null, pctToLatLng(u.x, u.y)),
          summary: u.note
        }));
      }
      const layerObj = FM_LAYERS[fm.layer] || FM_LAYERS.grayzone;
      return (layerObj && layerObj.pins ? layerObj.pins : []).map((p, i) => Object.assign({ num: String(i + 1) }, p));
    }

    function updateDropModeUI() {
      if (myPinsBadge) myPinsBadge.textContent = String(fm.userPins.length);
      canvasShell.classList.toggle("is-pinmode", fm.dropMode || fm.layer === "fieldpin");
      if (dropModeBtn) {
        dropModeBtn.className = "pressable px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer " +
          (fm.dropMode
            ? "bg-[#111111] text-white border border-[#111111] shadow-sm"
            : "border border-[#111111] text-[#111111] bg-white hover:bg-[#111111] hover:text-white");
        dropModeBtn.textContent = fm.dropMode ? "完成标注 ✓" : "+ 自由标注";
      }
      if (modeDotEl) {
        modeDotEl.className = "w-1.5 h-1.5 rounded-full shrink-0 " + (fm.dropMode ? "bg-[#111111] breathe-dot" : "bg-[#111111]");
      }
      if (coordEl && fm.dropMode && !fm.draftPoint) {
        coordEl.textContent = "点击地图任意位置落点";
      }
    }

    function setSymbolUI(sym) {
      fm.activeSymbol = sym || "●";
      document.querySelectorAll(".fm-sym-btn").forEach(b => {
        const act = b.dataset.sym === fm.activeSymbol;
        b.className = "fm-sym-btn py-1 rounded-lg text-[11px] font-medium cursor-pointer " +
          (act ? "bg-[#111111] text-white" : "bg-[#f2f2f5] text-[#424245] hover:bg-[#e5e5ea]");
      });
    }

    function startEditPin(u) {
      fm.editingPinId = u.id;
      fm.draftPoint = { x: u.x, y: u.y };
      setSymbolUI(u.sym || "●");
      document.getElementById("fmPinLabelInput").value = u.cat || "";
      document.getElementById("fmPinTimeInput").value = u.time || "";
      document.getElementById("fmPinNoteInput").value = u.note || "";
      document.getElementById("fmDraftCoord").textContent = fmtCoord.apply(null, pctToLatLng(u.x, u.y));
      document.getElementById("fmAnnotModeTitle").textContent = "编辑标注（点地图可微调位置）";
      document.getElementById("fmSavePinBtn").textContent = "更新标注";
      document.getElementById("fmCancelEditBtn").classList.remove("hidden");
      renderPins();
    }

    function resetComposer() {
      fm.editingPinId = null;
      fm.draftPoint = null;
      document.getElementById("fmPinLabelInput").value = "";
      document.getElementById("fmPinTimeInput").value = nowHM();
      document.getElementById("fmPinNoteInput").value = "";
      document.getElementById("fmDraftCoord").textContent = "请在地图上点选";
      document.getElementById("fmAnnotModeTitle").textContent = "点击地图任意处自由落点";
      document.getElementById("fmSavePinBtn").textContent = "保存标注";
      document.getElementById("fmCancelEditBtn").classList.add("hidden");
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
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          fm.activePinId = p.id;
          renderPins();
        });
        pinsLayer.appendChild(btn);
      });
      if ((fm.layer === "fieldpin" || fm.dropMode) && fm.draftPoint) {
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
      updateDropModeUI();
    }

    function renderInspector(pins) {
      const badge = document.getElementById("fmInspBadge");
      const coord = document.getElementById("fmInspCoord");
      const title = document.getElementById("fmInspTitle");
      const summary = document.getElementById("fmInspSummary");
      const meta = document.getElementById("fmInspMeta");
      const isAnnotMode = fm.layer === "fieldpin" || fm.dropMode;
      if (isAnnotMode) {
        badge.textContent = "自由标注 · " + fm.userPins.length;
        coord.textContent = fm.draftPoint ? fmtCoord.apply(null, pctToLatLng(fm.draftPoint.x, fm.draftPoint.y)) : "点击地图落点";
        return;
      }
      if (!pins.length) {
        badge.textContent = "调研底图";
        title.textContent = "暂无点位";
        summary.textContent = "";
        meta.innerHTML = "";
        return;
      }
      const pin = pins.find(x => x.id === fm.activePinId) || pins[0];
      fm.activePinId = pin.id;
      const [lat, lon] = pctToLatLng(pin.x, pin.y);
      const layerLabel = (FM_LAYERS[fm.layer] && FM_LAYERS[fm.layer].label) || "现状灰区";
      badge.textContent = layerLabel + " · 0" + pin.num;
      coord.textContent = fmtCoord(lat, lon);
      title.textContent = pin.title;
      summary.textContent = pin.summary;
      meta.innerHTML = '<div class="flex justify-between gap-2"><span>位置</span><span class="text-[#111111] font-medium text-right">' + pin.loc + '</span></div>';
    }

    function renderQuickList(pins) {
      const stdWrap = document.getElementById("fmStdListWrap");
      const fieldWrap = document.getElementById("fmFieldPinPanel");
      const ql = document.getElementById("fmPinQuickList");
      const isAnnotMode = fm.layer === "fieldpin" || fm.dropMode;

      if (isAnnotMode) {
        stdWrap.classList.add("hidden");
        fieldWrap.classList.remove("hidden");
        const uList = document.getElementById("fmUserPinList");
        document.getElementById("fmUserPinCount").textContent = fm.userPins.length + " 条";
        uList.innerHTML = "";
        fm.userPins.forEach(u => {
          const row = document.createElement("div");
          row.className = "p-2 rounded-xl bg-[#f5f5f7] border border-black/[0.06] text-xs flex items-start justify-between gap-2";
          row.innerHTML =
            '<div class="min-w-0 cursor-pointer flex-1">' +
              '<div class="font-semibold text-[#111111] flex items-center gap-1.5">' +
                '<span>' + (u.sym || "●") + '</span><span class="truncate">' + (u.cat || "现场观察") + '</span>' +
                (u.time ? '<span class="font-mono-num text-[10px] text-[#6e6e73] shrink-0">' + u.time + '</span>' : '') +
              '</div>' +
              '<div class="text-[11px] text-[#515154] truncate mt-0.5">' + u.note + '</div>' +
            '</div>' +
            '<div class="flex items-center gap-1.5 shrink-0 pt-0.5">' +
              '<button type="button" class="fm-edit text-[11px] text-[#515154] hover:text-[#111111] cursor-pointer">改</button>' +
              '<button type="button" class="fm-del text-[11px] text-[#86868b] hover:text-[#111111] cursor-pointer">删</button>' +
            '</div>';
          row.querySelector(".flex-1").addEventListener("click", () => {
            fm.activePinId = u.id;
            renderPins();
            if (typeof window.__fmFocusPin === "function") window.__fmFocusPin(u);
          });
          row.querySelector(".fm-edit").addEventListener("click", () => startEditPin(u));
          row.querySelector(".fm-del").addEventListener("click", () => {
            fm.userPins = fm.userPins.filter(x => x.id !== u.id);
            if (fm.editingPinId === u.id) resetComposer();
            savePins();
            renderPins();
            syncLeaflet();
          });
          uList.appendChild(row);
        });
        if (ql) {
          ql.innerHTML = fm.userPins.map(u => {
            const act = u.id === fm.activePinId;
            return '<button type="button" data-upin="' + u.id + '" class="shrink-0 px-3 py-1 rounded-full text-xs flex items-center gap-1.5 transition cursor-pointer ' +
              (act ? 'bg-[#111111] text-white font-medium' : 'bg-[#f2f2f5] text-[#424245] hover:bg-[#e5e5ea]') + '">' +
              '<span>' + (u.sym || "●") + '</span><span>' + (u.cat || "标注") + '</span></button>';
          }).join("");
          ql.querySelectorAll("[data-upin]").forEach(btn => {
            btn.addEventListener("click", () => {
              const found = fm.userPins.find(x => x.id === btn.dataset.upin);
              if (found) { fm.activePinId = found.id; renderPins(); window.__fmFocusPin(found); }
            });
          });
        }
        return;
      }

      stdWrap.classList.remove("hidden");
      fieldWrap.classList.add("hidden");
      const activeIdx = Math.max(0, pins.findIndex(x => x.id === fm.activePinId));
      const listCountEl = document.getElementById("fmListCount");
      if (listCountEl) listCountEl.textContent = (activeIdx + 1) + " / " + pins.length;
      if (!ql) return;
      ql.innerHTML = "";
      pins.forEach(p => {
        const act = p.id === fm.activePinId;
        const b = document.createElement("button");
        b.type = "button";
        b.className = "shrink-0 px-3 py-1 rounded-full text-xs flex items-center gap-1.5 transition cursor-pointer " +
          (act ? "bg-[#111111] text-white font-medium" : "bg-[#f2f2f5] text-[#424245] hover:bg-[#e5e5ea]");
        b.innerHTML = '<span class="font-mono-num opacity-70">0' + p.num + '</span><span>' + p.title + '</span>';
        b.addEventListener("click", () => {
          fm.activePinId = p.id;
          renderPins();
          if (typeof window.__fmFocusPin === "function") window.__fmFocusPin(p);
        });
        ql.appendChild(b);
      });
    }

    // ==================== TRAILS CANVAS ====================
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
      ctx.fillStyle = "rgba(17,17,17," + alpha.toFixed(2) + ")";
      ctx.beginPath(); ctx.ellipse(0, side * 3.2, 4, 1.9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    function drawTrails() {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const w = rect.width, h = rect.height;
      ctx.clearRect(0, 0, w, h);

      ctx.save();
      ctx.strokeStyle = "rgba(17,17,17,0.48)"; ctx.lineWidth = 1.3; ctx.setLineDash([5, 4]);
      ctx.strokeRect(w * 0.30, h * 0.42, w * 0.35, h * 0.24);
      ctx.strokeStyle = "rgba(17,17,17,0.78)"; ctx.lineWidth = 1.6; ctx.setLineDash([2, 3]);
      ctx.beginPath(); ctx.moveTo(w * 0.30, h * 0.408); ctx.lineTo(w * 0.66, h * 0.408); ctx.stroke();
      ctx.restore();

      const trails = (FM_LAYERS[fm.layer] && FM_LAYERS[fm.layer].trails) || [];
      trails.forEach((tr, ti) => {
        const pts = tr.points.map(([px, py]) => [w * px / 100, h * py / 100]);
        if (pts.length < 2) return;
        ctx.save(); ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
        if (tr.style === "dashed") {
          ctx.strokeStyle = "rgba(17,17,17,0.72)"; ctx.lineWidth = 1.9; ctx.setLineDash([7, 6]);
          ctx.lineDashOffset = -mTick * tr.speed * 1.4; ctx.stroke();
        } else if (tr.style === "double") {
          ctx.strokeStyle = "rgba(17,17,17,0.38)"; ctx.lineWidth = 4.2; ctx.stroke();
          ctx.strokeStyle = "rgba(255,255,255,0.9)"; ctx.lineWidth = 1.4; ctx.setLineDash([8, 6]);
          ctx.lineDashOffset = -mTick * tr.speed * 1.2; ctx.stroke();
        } else {
          ctx.strokeStyle = "rgba(17,17,17,0.34)"; ctx.lineWidth = 1.4; ctx.setLineDash([2, 5]); ctx.stroke();
        }
        ctx.restore();

        let segs = [], total = 0;
        for (let i = 0; i < pts.length - 1; i++) {
          const dx = pts[i + 1][0] - pts[i][0], dy = pts[i + 1][1] - pts[i][1], len = Math.hypot(dx, dy);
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
      if (fm.motionPlaying && fm.foldProgress > 0.9 && (window.__appState && window.__appState.activeTab) === "fieldlog") {
        mTick += 1;
        drawTrails();
      }
      requestAnimationFrame(loop);
    }

    // ==================== LEAFLET REAL SATELLITE ====================
    function ensureLeaflet() {
      if (lMap) { setTimeout(() => lMap.invalidateSize(), 60); syncLeaflet(); return; }
      if (typeof L === "undefined") return;
      lMap = L.map("fm-leaflet-map", { center: [24.37243, 118.043976], zoom: 17, minZoom: 14, maxZoom: 18 });
      L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {
        attribution: "Tiles &copy; Esri — 厦门大学漳州校区", maxZoom: 18
      }).addTo(lMap);
      L.rectangle([pctToLatLng(30, 66), pctToLatLng(65, 42)], {
        color: "#111111", weight: 2, dashArray: "6,4", fillColor: "#111111", fillOpacity: 0.08
      }).addTo(lMap);
      lGroup = L.layerGroup().addTo(lMap);
      syncLeaflet();
    }

    function syncLeaflet() {
      if (!lGroup) return;
      lGroup.clearLayers();
      getPins().forEach(p => {
        const [lat, lon] = pctToLatLng(p.x, p.y);
        const m = L.circleMarker([lat, lon], { radius: 6, color: "#fff", weight: 2, fillColor: "#111111", fillOpacity: 1 }).addTo(lGroup);
        m.bindPopup("<strong>" + p.num + " " + p.title + "</strong><br/><span style='font-size:12px'>" + p.summary + "</span>");
      });
    }

    // ==================== PAN, ZOOM, PINCH & SCALE BAR ====================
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
    const scaleLineEl = document.getElementById("fmScaleLine");
    const scaleLabelEl = document.getElementById("fmScaleLabel");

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
      scaleLineEl.style.width = Math.max(28, Math.min(92, Math.round(best / metersPerPx))) + "px";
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

    canvasShell.addEventListener("wheel", (e) => {
      if (e.target.closest(".fm-floating-card")) return;
      e.preventDefault();
      zoomBy(e.deltaY < 0 ? 1.14 : 1 / 1.14, e.clientX, e.clientY, false);
    }, { passive: false });

    canvasShell.addEventListener("dblclick", (e) => {
      if (e.target.closest(".fm-hud, .fm-floating-card, .fm-pin")) return;
      if (fm.dropMode || fm.layer === "fieldpin") return;
      if (cam.scale > 1.7) resetCamera(true);
      else zoomBy(1.65, e.clientX, e.clientY, true);
    });

    let lastPinDropTs = 0;
    function dropPinAtClientXY(clientX, clientY) {
      if (!(fm.layer === "fieldpin" || fm.dropMode) || fm.foldProgress < 0.96) return;
      const now = Date.now();
      if (now - lastPinDropTs < 120) return;
      const r = overlay.getBoundingClientRect();
      if (clientX < r.left || clientX > r.right || clientY < r.top || clientY > r.bottom) return;
      lastPinDropTs = now;
      const px = Number((clamp01((clientX - r.left) / r.width) * 100).toFixed(1));
      const py = Number((clamp01((clientY - r.top) / r.height) * 100).toFixed(1));
      fm.draftPoint = { x: px, y: py };
      document.getElementById("fmDraftCoord").textContent = fmtCoord.apply(null, pctToLatLng(px, py));
      const tInput = document.getElementById("fmPinTimeInput");
      if (tInput && !tInput.value) tInput.value = nowHM();
      if (floatingCard && floatingCard.classList.contains("collapsed")) {
        floatingCard.classList.remove("collapsed");
        cardBody.classList.remove("hidden");
        cardCollapseBtn.textContent = "−";
      }
      renderPins();
    }

    canvasShell.addEventListener("pointerdown", (e) => {
      if (e.target.closest(".fm-hud, .fm-floating-card, .fm-pin, button, input, select, textarea")) return;
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try { canvasShell.setPointerCapture(e.pointerId); } catch (err) {}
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
      const wasDraggingSingle = activePointers.size === 1 && cam.dragging;
      activePointers.delete(e.pointerId);
      if (activePointers.size === 0) {
        cam.dragging = false;
        canvasShell.classList.remove("is-dragging");
        if (wasDraggingSingle && !cam.moved) {
          dropPinAtClientXY(e.clientX, e.clientY);
        }
        cam.moved = false;
      }
    }
    canvasShell.addEventListener("pointerup", endPointer);
    canvasShell.addEventListener("pointercancel", endPointer);
    canvasShell.addEventListener("click", (e) => {
      if (e.target.closest(".fm-hud, .fm-floating-card, .fm-pin, button, input, select, textarea")) return;
      if (!cam.moved) dropPinAtClientXY(e.clientX, e.clientY);
    });

    if (zoomInBtn) zoomInBtn.addEventListener("click", () => zoomBy(1.28, null, null, true));
    if (zoomOutBtn) zoomOutBtn.addEventListener("click", () => zoomBy(1 / 1.28, null, null, true));
    if (zoomResetBtn) zoomResetBtn.addEventListener("click", () => resetCamera(true));

    if (cardCollapseBtn) {
      cardCollapseBtn.addEventListener("click", () => {
        const isCollapsed = floatingCard.classList.toggle("collapsed");
        cardBody.classList.toggle("hidden", isCollapsed);
        cardCollapseBtn.textContent = isCollapsed ? "+" : "−";
      });
    }

    if (fullscreenBtn) {
      fullscreenBtn.addEventListener("click", () => {
        const isFs = canvasShell.classList.toggle("fm-fullscreen");
        fullscreenBtn.textContent = isFs ? "退出全屏" : "全屏";
        setTimeout(() => { resizeCanvas(); drawTrails(); updateScaleBar(); }, 60);
      });
    }

    if (satColorBtn && leafletMapEl) {
      satColorBtn.addEventListener("click", () => {
        const isMono = leafletMapEl.classList.toggle("sat-mono");
        satColorBtn.textContent = isMono ? "彩色实景" : "黑白底图";
      });
    }

    function setBasemap(mode) {
      fm.basemap = mode === "leaflet" ? "leaflet" : "paper";
      document.querySelectorAll(".fm-basemap-btn").forEach(b => {
        const act = b.getAttribute("data-fmbasemap") === fm.basemap;
        b.className = "fm-basemap-btn px-3 py-1 rounded-full text-xs font-medium transition cursor-pointer " +
          (act ? "bg-[#111111] text-white" : "text-[#6e6e73] hover:text-[#111111]");
      });
      if (fm.basemap === "leaflet") {
        canvasShell.classList.remove("fm-fullscreen");
        if (fullscreenBtn) fullscreenBtn.textContent = "全屏";
        stageWrap.style.display = "none";
        leafletWrap.style.display = "block";
        ensureLeaflet();
      } else {
        leafletWrap.style.display = "none";
        stageWrap.style.display = "block";
        resizeCanvas(); drawTrails(); updateScaleBar();
      }
    }

    function setActiveLayer(layerKey) {
      fm.layer = layerKey;
      fm.dropMode = (layerKey === "fieldpin");
      document.querySelectorAll(".fm-layer-btn").forEach(b => {
        const act = b.getAttribute("data-fmlayer") === fm.layer;
        b.className = "fm-layer-btn pressable px-3.5 py-1.5 rounded-full text-xs font-medium transition cursor-pointer " +
          (act ? "bg-[#111111] text-white" : "bg-[#f2f2f5] text-[#424245] hover:bg-[#e8e8ed]");
      });
      if (floatingCard && floatingCard.classList.contains("collapsed")) {
        floatingCard.classList.remove("collapsed");
        cardBody.classList.remove("hidden");
        cardCollapseBtn.textContent = "−";
      }
      const pins = getPins();
      fm.activePinId = pins.length ? pins[0].id : null;
      if (fm.dropMode) {
        const tInput = document.getElementById("fmPinTimeInput");
        if (tInput && !tInput.value) tInput.value = nowHM();
      }
      renderPins(); drawTrails(); syncLeaflet();
    }

    document.querySelectorAll(".fm-layer-btn").forEach(btn => {
      btn.addEventListener("click", () => setActiveLayer(btn.getAttribute("data-fmlayer")));
    });

    if (dropModeBtn) {
      dropModeBtn.addEventListener("click", () => {
        if (fm.basemap === "leaflet") setBasemap("paper");
        if (fm.dropMode) {
          setActiveLayer("grayzone");
        } else {
          setActiveLayer("fieldpin");
          resetComposer();
          showToast("自由标注已开启：点击地图任意处落点");
        }
      });
    }

    document.querySelectorAll(".fm-basemap-btn").forEach(btn => {
      btn.addEventListener("click", () => setBasemap(btn.getAttribute("data-fmbasemap")));
    });
    const backBtn = document.getElementById("fmBackToFoldBtn");
    if (backBtn) backBtn.addEventListener("click", () => setBasemap("paper"));

    if (motionBtn) {
      motionBtn.addEventListener("click", () => {
        fm.motionPlaying = !fm.motionPlaying;
        motionBtn.textContent = fm.motionPlaying ? "动线" : "已停";
      });
    }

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

    // Symbol picker & quick tags
    document.getElementById("fmSymbolPicker").addEventListener("click", (e) => {
      const btn = e.target.closest(".fm-sym-btn");
      if (btn) setSymbolUI(btn.dataset.sym);
    });
    document.getElementById("fmQuickTags").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-qtag]");
      if (!btn) return;
      const input = document.getElementById("fmPinLabelInput");
      if (input) { input.value = btn.dataset.qtag; input.focus(); }
    });
    document.getElementById("fmCancelEditBtn").addEventListener("click", () => {
      resetComposer();
      renderPins();
    });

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
      const [lat, lon] = pctToLatLng(clamp01((e.clientX - r.left) / r.width) * 100, clamp01((e.clientY - r.top) / r.height) * 100);
      if (coordEl) coordEl.textContent = fmtCoord(lat, lon);
    });

    document.getElementById("fmSavePinBtn").addEventListener("click", () => {
      if (!fm.draftPoint) { showToast("请先在地图上点击选定位置"); return; }
      const label = (document.getElementById("fmPinLabelInput").value || "").trim() || "现场观察";
      const time = (document.getElementById("fmPinTimeInput").value || "").trim() || nowHM();
      const note = (document.getElementById("fmPinNoteInput").value || "").trim();
      if (!note) { showToast("请写一句现场观察记录"); return; }

      if (fm.editingPinId) {
        const idx = fm.userPins.findIndex(x => x.id === fm.editingPinId);
        if (idx >= 0) {
          fm.userPins[idx] = Object.assign({}, fm.userPins[idx], {
            sym: fm.activeSymbol, cat: label, time, note,
            x: fm.draftPoint.x, y: fm.draftPoint.y
          });
          fm.activePinId = fm.userPins[idx].id;
        }
        showToast("已更新调研标注");
      } else {
        const item = {
          id: "u-" + Date.now(),
          sym: fm.activeSymbol,
          cat: label,
          time,
          x: fm.draftPoint.x,
          y: fm.draftPoint.y,
          note
        };
        fm.userPins.unshift(item);
        fm.activePinId = item.id;
        showToast("已保存到我的调研标注");
      }
      savePins();
      resetComposer();
      renderPins();
      syncLeaflet();
    });

    document.getElementById("fmExportPinsBtn").addEventListener("click", () => {
      const md = "# 社会调研地图标注记录\n\n" + fm.userPins.map((u, i) => {
        const [lat, lon] = pctToLatLng(u.x, u.y);
        return `## ${i + 1}. ${u.sym || "●"} ${u.cat}（${u.time || "未注时段"}）\n- 坐标：${lat.toFixed(5)}°N, ${lon.toFixed(5)}°E\n- 观察：${u.note}\n`;
      }).join("\n");
      const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = "调研地图标注.md";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast("已导出调研标注 Markdown");
    });

    window.addEventListener("resize", () => { resizeCanvas(); drawTrails(); updateScaleBar(); });

    // Smooth 3D origami unfold plays automatically as the opening transition on entering the map
    window.__onEnterFieldlogMap = () => {
      setTimeout(() => {
        resizeCanvas();
        drawTrails();
        updateScaleBar();
        if (!fm.hasEnteredOnce && fm.basemap === "paper") {
          fm.hasEnteredOnce = true;
          applyFold(0.18);
          setTimeout(() => animateFoldTo(1.0, 880), 60);
        }
      }, 40);
    };

    setSymbolUI("●");
    renderPins();
    applyFold(1.0);
    applyCamera(false);
    loop();
  }

  window.initFoldableCampusMap = initFoldableCampusMap;
})();
