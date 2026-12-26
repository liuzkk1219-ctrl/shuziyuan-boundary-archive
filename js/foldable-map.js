/**
 * 社会学田野调研互动地图引擎
 * - 3D 折纸展开作为进入地图时的流畅开场动画
 * - 现状灰区 ↔ 软边界方案 双层建筑图解卷帘对比（左右拖动拉杆实时显影改造线框）
 * - 自由平移/缩放/捏合 + 全校实景卫星切换
 * - 自由标点（●/◆/▲/★）+ 1:1 像素精准折线画轨迹（实线/虚线/点线、撤销折点、保存与统一 Markdown 导出）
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
    const STYLE_LABELS = { solid: "实线", dashed: "虚线", dotted: "点线" };

    const FM_LAYERS = window.FM_LAYERS || {};
    const FM_STORE_PINS = "digital_oasis_archive_fm_pins_v2";
    const FM_STORE_PATHS = "digital_oasis_archive_fm_paths_v1";

    const fm = {
      layer: "grayzone",     // "grayzone" (现状↔软边界卷帘对比) | "fieldpin" (我的调研)
      tool: "view",          // "view" | "pin" | "path"
      basemap: "paper",      // "paper" | "leaflet"
      foldProgress: 1.0,
      compareSplit: 0.52,    // 0.06 .. 0.94
      activeSymbol: "●",
      editingPinId: null,
      activePinId: "gz-1",
      draftPoint: null,
      pathStyle: "solid",
      draftPath: [],
      activePathId: null,
      hasEnteredOnce: false,
      userPins: [],
      userPaths: []
    };

    try {
      const raw = localStorage.getItem(FM_STORE_PINS) || localStorage.getItem("digital_oasis_archive_fm_pins_v1");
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

    try {
      const rawP = localStorage.getItem(FM_STORE_PATHS);
      if (rawP) fm.userPaths = JSON.parse(rawP);
    } catch (e) { fm.userPaths = []; }
    if (!Array.isArray(fm.userPaths)) fm.userPaths = [];

    function savePins() {
      try { localStorage.setItem(FM_STORE_PINS, JSON.stringify(fm.userPins)); } catch (e) {}
    }
    function savePaths() {
      try { localStorage.setItem(FM_STORE_PATHS, JSON.stringify(fm.userPaths)); } catch (e) {}
    }

    const assembly = document.getElementById("fm-assembly");
    const overlay = document.getElementById("fm-overlay");
    const pinsLayer = document.getElementById("fm-pins-layer");
    const canvas = document.getElementById("fm-motion-canvas");
    const ctx = canvas.getContext("2d");
    const compareDivider = document.getElementById("fm-compare-divider");
    const compareSideHint = document.getElementById("fmCompareSideHint");
    const p1 = document.getElementById("fm-panel-1");
    const p2 = document.getElementById("fm-panel-2");
    const p3 = document.getElementById("fm-panel-3");
    const shades = [0, 1, 2, 3].map(i => document.getElementById("fm-shade-" + i));
    const dithers = [0, 1, 2, 3].map(i => document.getElementById("fm-dither-" + i));
    const coordEl = document.getElementById("fmCursorCoord");
    const modeDotEl = document.getElementById("fmModeDot");
    const stageWrap = document.getElementById("fm-stage-wrap");
    const leafletWrap = document.getElementById("fm-leaflet-wrap");
    const dropModeBtn = document.getElementById("fmDropModeBtn");
    const drawPathBtn = document.getElementById("fmDrawPathBtn");
    const myPinsBadge = document.getElementById("fmMyPinsBadge");

    let lMap = null, lGroup = null, foldRaf = null;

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
        if (p < 1) foldRaf = requestAnimationFrame(step); else { foldRaf = null; resizeCanvas(); drawMapOverlay(); }
      }
      foldRaf = requestAnimationFrame(step);
    }

    // ==================== PINS & POLYLINE TRAJECTORY ENGINE ====================
    function isCompareActive() {
      return fm.layer === "grayzone" && fm.tool === "view";
    }

    function getPins() {
      if (fm.layer === "fieldpin" || fm.tool === "pin" || fm.tool === "path") {
        return fm.userPins.map(u => ({
          id: u.id,
          num: u.sym || "●",
          title: u.cat || "现场观察",
          x: u.x,
          y: u.y,
          kind: "user",
          time: u.time || "",
          role: "调研标点",
          loc: fmtCoord.apply(null, pctToLatLng(u.x, u.y)),
          summary: u.note
        }));
      }
      const layerObj = FM_LAYERS[fm.layer] || FM_LAYERS.grayzone;
      return (layerObj && layerObj.pins ? layerObj.pins : []).map((p, i) => Object.assign({ num: String(i + 1) }, p));
    }

    function updateCompareUI() {
      const show = isCompareActive();
      if (compareDivider) {
        compareDivider.classList.toggle("is-hidden", !show);
        compareDivider.style.left = (fm.compareSplit * 100).toFixed(2) + "%";
      }
      if (compareSideHint) {
        compareSideHint.classList.toggle("hidden", !show);
      }
    }

    function updateToolButtonsUI() {
      const totalCustom = fm.userPins.length + fm.userPaths.length;
      if (myPinsBadge) myPinsBadge.textContent = String(totalCustom);
      const isEditing = fm.tool === "pin" || fm.tool === "path";
      canvasShell.classList.toggle("is-pinmode", isEditing);

      if (dropModeBtn) {
        const act = fm.tool === "pin";
        dropModeBtn.className = "pressable px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer " +
          (act
            ? "bg-[#111111] text-white border border-[#111111] shadow-sm"
            : "border border-[#111111] text-[#111111] bg-white hover:bg-[#111111] hover:text-white");
        dropModeBtn.textContent = act ? "完成标点 ✓" : "+ 自由标点";
      }

      if (drawPathBtn) {
        const act = fm.tool === "path";
        drawPathBtn.className = "pressable px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer " +
          (act
            ? "bg-[#111111] text-white border border-[#111111] shadow-sm"
            : "border border-[#111111] text-[#111111] bg-white hover:bg-[#111111] hover:text-white");
        drawPathBtn.textContent = act ? "完成画线 ✓" : "✎ 画轨迹";
      }

      if (modeDotEl) {
        modeDotEl.className = "w-1.5 h-1.5 rounded-full shrink-0 " + (isEditing ? "bg-[#111111] breathe-dot" : "bg-[#111111]");
      }
      if (coordEl) {
        if (fm.tool === "pin" && !fm.draftPoint) coordEl.textContent = "点击地图任意位置落点";
        else if (fm.tool === "path") coordEl.textContent = fm.draftPath.length ? ("已添 " + fm.draftPath.length + " 个折点 · 继续点击绘制") : "依次点击地图添轨迹折点";
      }
      updateCompareUI();
    }

    function setSymbolUI(sym) {
      fm.activeSymbol = sym || "●";
      document.querySelectorAll(".fm-sym-btn").forEach(b => {
        const act = b.dataset.sym === fm.activeSymbol;
        b.className = "fm-sym-btn py-1 rounded-lg text-[11px] font-medium cursor-pointer " +
          (act ? "bg-[#111111] text-white" : "bg-[#f2f2f5] text-[#424245] hover:bg-[#e5e5ea]");
      });
    }

    function setPathStyleUI(st) {
      fm.pathStyle = st || "solid";
      document.querySelectorAll(".fm-pstyle-btn").forEach(b => {
        const act = b.dataset.pstyle === fm.pathStyle;
        b.className = "fm-pstyle-btn py-1 rounded-lg text-[11px] font-medium cursor-pointer " +
          (act ? "bg-[#111111] text-white" : "bg-[#f2f2f5] text-[#424245] hover:bg-[#e5e5ea]");
      });
      drawMapOverlay();
    }

    function startEditPin(u) {
      fm.tool = "pin";
      fm.layer = "fieldpin";
      fm.editingPinId = u.id;
      fm.draftPoint = { x: u.x, y: u.y };
      setSymbolUI(u.sym || "●");
      document.getElementById("fmPinLabelInput").value = u.cat || "";
      document.getElementById("fmPinTimeInput").value = u.time || "";
      document.getElementById("fmPinNoteInput").value = u.note || "";
      document.getElementById("fmDraftCoord").textContent = fmtCoord.apply(null, pctToLatLng(u.x, u.y));
      document.getElementById("fmAnnotModeTitle").textContent = "编辑标点（点地图可微调位置）";
      document.getElementById("fmSavePinBtn").textContent = "更新标点";
      document.getElementById("fmCancelEditBtn").classList.remove("hidden");
      syncLayerPills();
      renderAll();
    }

    function resetPinComposer() {
      fm.editingPinId = null;
      fm.draftPoint = null;
      const lbl = document.getElementById("fmPinLabelInput");
      const tm = document.getElementById("fmPinTimeInput");
      const nt = document.getElementById("fmPinNoteInput");
      if (lbl) lbl.value = "";
      if (tm) tm.value = nowHM();
      if (nt) nt.value = "";
      const dc = document.getElementById("fmDraftCoord");
      if (dc) dc.textContent = "请在地图上点选";
      const mt = document.getElementById("fmAnnotModeTitle");
      if (mt) mt.textContent = "点击地图任意处自由落点";
      const sb = document.getElementById("fmSavePinBtn");
      if (sb) sb.textContent = "保存标点";
      const cb = document.getElementById("fmCancelEditBtn");
      if (cb) cb.classList.add("hidden");
    }

    function resetPathComposer() {
      fm.draftPath = [];
      const nm = document.getElementById("fmPathNameInput");
      const tm = document.getElementById("fmPathTimeInput");
      if (nm) nm.value = "";
      if (tm) tm.value = nowHM();
      updateDraftPathUI();
    }

    function updateDraftPathUI() {
      const el = document.getElementById("fmDraftPathCount");
      if (el) el.textContent = "已添 " + fm.draftPath.length + " 个折点";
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
          if (fm.tool === "path") {
            fm.draftPath.push([p.x, p.y]);
            updateDraftPathUI();
            drawMapOverlay();
            updateToolButtonsUI();
            return;
          }
          fm.activePinId = p.id;
          renderAll();
        });
        pinsLayer.appendChild(btn);
      });

      if (fm.tool === "pin" && fm.draftPoint) {
        const d = document.createElement("div");
        d.className = "fm-pin active";
        d.style.left = fm.draftPoint.x + "%";
        d.style.top = fm.draftPoint.y + "%";
        d.style.pointerEvents = "none";
        d.innerHTML = '<span class="fm-pin-badge user">+</span>';
        pinsLayer.appendChild(d);
      }
      renderInspector(pins);
      renderPanelAndQuickList(pins);
      updateToolButtonsUI();
    }

    function renderInspector(pins) {
      const badge = document.getElementById("fmInspBadge");
      const coord = document.getElementById("fmInspCoord");
      const title = document.getElementById("fmInspTitle");
      const summary = document.getElementById("fmInspSummary");
      const meta = document.getElementById("fmInspMeta");

      if (fm.tool === "path") {
        badge.textContent = "自由画轨迹 · " + fm.userPaths.length;
        coord.textContent = fm.draftPath.length ? (fm.draftPath.length + " 折点") : "点击地图添折点";
        return;
      }
      if (fm.tool === "pin" || fm.layer === "fieldpin") {
        badge.textContent = "自由标点 · " + fm.userPins.length;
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
      badge.textContent = "现状 ↔ 软边界 · 0" + pin.num;
      coord.textContent = fmtCoord(lat, lon);
      title.textContent = pin.title;
      summary.textContent = pin.summary;
      meta.innerHTML = '<div class="flex justify-between gap-2"><span>位置</span><span class="text-[#111111] font-medium text-right">' + pin.loc + '</span></div>';
    }

    function renderPanelAndQuickList(pins) {
      const stdWrap = document.getElementById("fmStdListWrap");
      const pinPanel = document.getElementById("fmFieldPinPanel");
      const pathPanel = document.getElementById("fmPathDrawPanel");
      const ql = document.getElementById("fmPinQuickList");

      if (fm.tool === "path") {
        stdWrap.classList.add("hidden");
        pinPanel.classList.add("hidden");
        pathPanel.classList.remove("hidden");
        updateDraftPathUI();

        const pList = document.getElementById("fmUserPathList");
        const pCount = document.getElementById("fmUserPathCount");
        if (pCount) pCount.textContent = fm.userPaths.length + " 条";
        if (pList) {
          pList.innerHTML = "";
          if (!fm.userPaths.length) {
            pList.innerHTML = '<div class="text-[11px] text-[#86868b] py-1">暂无轨迹，点击地图即可开始绘制</div>';
          }
          fm.userPaths.forEach(tr => {
            const act = tr.id === fm.activePathId;
            const row = document.createElement("div");
            row.className = "p-2 rounded-xl text-xs flex items-center justify-between gap-2 border transition " +
              (act ? "bg-[#111111] text-white border-[#111111]" : "bg-[#f5f5f7] text-[#111111] border-black/[0.06]");
            row.innerHTML =
              '<div class="min-w-0 cursor-pointer flex-1">' +
                '<div class="font-semibold flex items-center gap-1.5">' +
                  '<span class="font-mono-num text-[10px] opacity-75">[' + (STYLE_LABELS[tr.style] || "实线") + ']</span>' +
                  '<span class="truncate">' + tr.name + '</span>' +
                '</div>' +
                '<div class="text-[10px] font-mono-num opacity-65 mt-0.5">' + (tr.time || "") + ' · ' + tr.points.length + ' 折点</div>' +
              '</div>' +
              '<button type="button" class="fm-path-del text-[11px] opacity-75 hover:opacity-100 cursor-pointer shrink-0">删</button>';
            row.querySelector(".flex-1").addEventListener("click", () => {
              fm.activePathId = fm.activePathId === tr.id ? null : tr.id;
              renderAll();
            });
            row.querySelector(".fm-path-del").addEventListener("click", () => {
              fm.userPaths = fm.userPaths.filter(x => x.id !== tr.id);
              if (fm.activePathId === tr.id) fm.activePathId = null;
              savePaths();
              renderAll();
              syncLeaflet();
            });
            pList.appendChild(row);
          });
        }
        if (ql) {
          ql.innerHTML = fm.userPaths.map(tr => {
            const act = tr.id === fm.activePathId;
            return '<button type="button" data-upath="' + tr.id + '" class="shrink-0 px-3 py-1 rounded-full text-xs flex items-center gap-1.5 transition cursor-pointer ' +
              (act ? 'bg-[#111111] text-white font-medium' : 'bg-[#f2f2f5] text-[#424245] hover:bg-[#e5e5ea]') + '">' +
              '<span>✎</span><span>' + tr.name + '</span></button>';
          }).join("");
          ql.querySelectorAll("[data-upath]").forEach(btn => {
            btn.addEventListener("click", () => {
              fm.activePathId = btn.dataset.upath;
              renderAll();
            });
          });
        }
        return;
      }

      if (fm.tool === "pin" || fm.layer === "fieldpin") {
        stdWrap.classList.add("hidden");
        pathPanel.classList.add("hidden");
        pinPanel.classList.remove("hidden");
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
            renderAll();
            if (typeof window.__fmFocusPin === "function") window.__fmFocusPin(u);
          });
          row.querySelector(".fm-edit").addEventListener("click", () => startEditPin(u));
          row.querySelector(".fm-del").addEventListener("click", () => {
            fm.userPins = fm.userPins.filter(x => x.id !== u.id);
            if (fm.editingPinId === u.id) resetPinComposer();
            savePins();
            renderAll();
            syncLeaflet();
          });
          uList.appendChild(row);
        });
        if (ql) {
          ql.innerHTML = fm.userPins.map(u => {
            const act = u.id === fm.activePinId;
            return '<button type="button" data-upin="' + u.id + '" class="shrink-0 px-3 py-1 rounded-full text-xs flex items-center gap-1.5 transition cursor-pointer ' +
              (act ? 'bg-[#111111] text-white font-medium' : 'bg-[#f2f2f5] text-[#424245] hover:bg-[#e5e5ea]') + '">' +
              '<span>' + (u.sym || "●") + '</span><span>' + (u.cat || "标点") + '</span></button>';
          }).join("");
          ql.querySelectorAll("[data-upin]").forEach(btn => {
            btn.addEventListener("click", () => {
              const found = fm.userPins.find(x => x.id === btn.dataset.upin);
              if (found) { fm.activePinId = found.id; renderAll(); window.__fmFocusPin(found); }
            });
          });
        }
        return;
      }

      stdWrap.classList.remove("hidden");
      pinPanel.classList.add("hidden");
      pathPanel.classList.add("hidden");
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
          renderAll();
          if (typeof window.__fmFocusPin === "function") window.__fmFocusPin(p);
        });
        ql.appendChild(b);
      });
    }

    function renderAll() {
      renderPins();
      drawMapOverlay();
    }

    // ==================== 1:1 PIXEL-EXACT CANVAS & BEFORE/AFTER ARCHITECTURAL CURTAIN ====================
    function resizeCanvas() {
      // CRITICAL: Use unscaled layout dimensions (offsetWidth/offsetHeight), NOT getBoundingClientRect()
      // so canvas coordinates stay 1:1 aligned with clicked percentages at ANY zoom scale!
      const w = overlay.offsetWidth;
      const h = overlay.offsetHeight;
      if (!w || !h) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function drawTagPill(x, y, text, dark) {
      ctx.save();
      ctx.font = "600 10.5px -apple-system, BlinkMacSystemFont, sans-serif";
      const tw = ctx.measureText(text).width;
      const padX = 7, boxH = 19, rx = x - (tw / 2 + padX), ry = y - boxH / 2;
      ctx.fillStyle = dark ? "rgba(17,17,17,0.92)" : "rgba(255,255,255,0.92)";
      ctx.strokeStyle = dark ? "rgba(255,255,255,0.2)" : "rgba(17,17,17,0.22)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(rx, ry, tw + padX * 2, boxH, 9.5);
      else ctx.rect(rx, ry, tw + padX * 2, boxH);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = dark ? "#ffffff" : "#111111";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, x, y + 0.5);
      ctx.restore();
    }

    function drawBeforeGrayzoneLayer(w, h) {
      ctx.save();
      // Dashed 2-hectare site boundary
      ctx.strokeStyle = "rgba(17,17,17,0.45)";
      ctx.lineWidth = 1.2;
      ctx.setLineDash([5, 4]);
      ctx.strokeRect(w * 0.30, h * 0.42, w * 0.35, h * 0.24);

      // Informal grayzone conflict hatching along east edge & south hideout
      ctx.setLineDash([]);
      ctx.fillStyle = "rgba(17,17,17,0.12)";
      ctx.fillRect(w * 0.62, h * 0.46, w * 0.065, h * 0.19);
      ctx.fillRect(w * 0.46, h * 0.59, w * 0.12, h * 0.075);

      ctx.strokeStyle = "rgba(17,17,17,0.42)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let t = -0.1; t < 0.25; t += 0.016) {
        ctx.moveTo(w * 0.62, h * (0.46 + t));
        ctx.lineTo(w * 0.685, h * (0.46 + t - 0.04));
      }
      ctx.stroke();

      drawTagPill(w * 0.52, h * 0.635, "现状：骑手躲保安歇脚灰区", false);
      ctx.restore();
    }

    function drawAfterSoftBorderLayer(w, h) {
      ctx.save();
      // Subtle crisp architectural wash on the right side of the swipe curtain
      ctx.fillStyle = "rgba(255,255,255,0.28)";
      ctx.fillRect(0, 0, w, h);

      // Site frame
      ctx.strokeStyle = "#111111";
      ctx.lineWidth = 1.4;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(w * 0.30, h * 0.42, w * 0.35, h * 0.24);
      ctx.setLineDash([]);

      // 1. North 2.00m Canal Inspection Buffer Strip
      ctx.fillStyle = "rgba(17,17,17,0.12)";
      ctx.fillRect(w * 0.30, h * 0.398, w * 0.36, h * 0.022);
      ctx.strokeStyle = "#111111";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(w * 0.30, h * 0.408);
      ctx.lineTo(w * 0.66, h * 0.408);
      ctx.stroke();
      drawTagPill(w * 0.48, h * 0.378, "北渠 2m 无设施保护带", true);

      // 2. XT-02 East 28m Double-Sided Canopy Strip
      ctx.fillStyle = "#111111";
      ctx.fillRect(w * 0.63, h * 0.485, w * 0.028, h * 0.135);
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.2;
      ctx.strokeRect(w * 0.63, h * 0.485, w * 0.028, h * 0.135);
      drawTagPill(w * 0.645, h * 0.455, "XT-02 28m 双面雨棚", true);

      // 3. P04 Relay Trial Loop (southeast)
      ctx.strokeStyle = "#111111";
      ctx.lineWidth = 2.2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(w * 0.525, h * 0.565, w * 0.092, h * 0.075, 14);
      else ctx.rect(w * 0.525, h * 0.565, w * 0.092, h * 0.075);
      ctx.stroke();
      ctx.setLineDash([]);
      drawTagPill(w * 0.57, h * 0.662, "P04 勤工/无人车试行环", true);

      // 4. V03 Central Rain Garden (concentric contours)
      ctx.strokeStyle = "rgba(17,17,17,0.85)";
      ctx.lineWidth = 1.3;
      [22, 14, 7].forEach((r, idx) => {
        ctx.beginPath();
        ctx.ellipse(w * 0.46, h * 0.535, r * 1.25, r * 0.85, -0.15, 0, Math.PI * 2);
        if (idx === 0) { ctx.fillStyle = "rgba(17,17,17,0.08)"; ctx.fill(); }
        ctx.stroke();
      });
      drawTagPill(w * 0.46, h * 0.535, "V03 中央雨水花园", false);

      // 5. S05 Northwest Birdwatching Screen
      ctx.fillStyle = "#111111";
      ctx.fillRect(w * 0.365, h * 0.462, w * 0.032, h * 0.012);
      drawTagPill(w * 0.38, h * 0.492, "S05 观鸟屏", false);

      ctx.restore();
    }

    function strokePolyline(pts, style, isActive, isDraft, labelText) {
      if (!pts.length) return;
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      if (pts.length >= 2) {
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
        ctx.strokeStyle = "rgba(255,255,255,0.9)";
        ctx.lineWidth = isActive ? 6.2 : 5;
        ctx.setLineDash([]);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
        ctx.strokeStyle = isDraft ? "#111111" : (isActive ? "#000000" : "rgba(17,17,17,0.85)");
        ctx.lineWidth = isActive ? 3.0 : 2.2;
        if (style === "dashed") ctx.setLineDash([8, 6]);
        else if (style === "dotted") ctx.setLineDash([2.2, 5.5]);
        else ctx.setLineDash([]);
        ctx.stroke();

        const pPrev = pts[pts.length - 2];
        const pEnd = pts[pts.length - 1];
        const ang = Math.atan2(pEnd[1] - pPrev[1], pEnd[0] - pPrev[0]);
        const headLen = isActive ? 9 : 7.5;
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.moveTo(pEnd[0], pEnd[1]);
        ctx.lineTo(pEnd[0] - headLen * Math.cos(ang - 0.45), pEnd[1] - headLen * Math.sin(ang - 0.45));
        ctx.moveTo(pEnd[0], pEnd[1]);
        ctx.lineTo(pEnd[0] - headLen * Math.cos(ang + 0.45), pEnd[1] - headLen * Math.sin(ang + 0.45));
        ctx.stroke();
      }

      ctx.setLineDash([]);
      pts.forEach((pt, idx) => {
        const isTerminal = idx === 0 || idx === pts.length - 1;
        ctx.beginPath();
        ctx.arc(pt[0], pt[1], isDraft ? 4.4 : (isTerminal ? 3.8 : 2.8), 0, Math.PI * 2);
        ctx.fillStyle = isDraft || isTerminal ? "#111111" : "#ffffff";
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = isDraft || isTerminal ? "#ffffff" : "#111111";
        ctx.stroke();
      });

      if (labelText && pts.length >= 2) {
        const mid = pts[Math.floor(pts.length / 2)];
        drawTagPill(mid[0], mid[1] - 16, labelText, isActive);
      }
      ctx.restore();
    }

    function drawMapOverlay() {
      const w = overlay.offsetWidth;
      const h = overlay.offsetHeight;
      if (!w || !h) return;
      resizeCanvas();
      ctx.clearRect(0, 0, w, h);

      if (isCompareActive()) {
        const splitX = w * fm.compareSplit;
        // Left clipped half: Before (现状灰区)
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, splitX, h);
        ctx.clip();
        drawBeforeGrayzoneLayer(w, h);
        ctx.restore();

        // Right clipped half: After (软边界方案)
        ctx.save();
        ctx.beginPath();
        ctx.rect(splitX, 0, w - splitX, h);
        ctx.clip();
        drawAfterSoftBorderLayer(w, h);
        ctx.restore();
      } else {
        // Minimal site boundary reference in free pin/polyline mode
        ctx.save();
        ctx.strokeStyle = "rgba(17,17,17,0.35)";
        ctx.lineWidth = 1.2;
        ctx.setLineDash([5, 4]);
        ctx.strokeRect(w * 0.30, h * 0.42, w * 0.35, h * 0.24);
        ctx.strokeStyle = "rgba(17,17,17,0.65)";
        ctx.lineWidth = 1.4;
        ctx.setLineDash([2, 3]);
        ctx.beginPath();
        ctx.moveTo(w * 0.30, h * 0.408);
        ctx.lineTo(w * 0.66, h * 0.408);
        ctx.stroke();
        ctx.restore();
      }

      // Render saved user-drawn trajectories on top
      fm.userPaths.forEach(tr => {
        const pts = (tr.points || []).map(([px, py]) => [w * px / 100, h * py / 100]);
        strokePolyline(pts, tr.style || "solid", tr.id === fm.activePathId, false, tr.name);
      });

      // Render in-progress draft trajectory when drawing
      if (fm.tool === "path" && fm.draftPath.length) {
        const dPts = fm.draftPath.map(([px, py]) => [w * px / 100, h * py / 100]);
        strokePolyline(dPts, fm.pathStyle, true, true, "");
      }
    }

    // ==================== DRAGGABLE SWIPE CURTAIN HANDLE ====================
    if (compareDivider) {
      let draggingDivider = false;
      function updateSplitFromClientX(clientX) {
        const r = overlay.getBoundingClientRect();
        if (!r.width) return;
        fm.compareSplit = Math.max(0.06, Math.min(0.94, (clientX - r.left) / r.width));
        compareDivider.style.left = (fm.compareSplit * 100).toFixed(2) + "%";
        drawMapOverlay();
      }
      compareDivider.addEventListener("pointerdown", (e) => {
        e.stopPropagation();
        e.preventDefault();
        draggingDivider = true;
        compareDivider.classList.add("is-grabbed");
        try { compareDivider.setPointerCapture(e.pointerId); } catch (err) {}
      });
      compareDivider.addEventListener("pointermove", (e) => {
        if (!draggingDivider) return;
        e.stopPropagation();
        updateSplitFromClientX(e.clientX);
      });
      const stopDivider = (e) => {
        if (!draggingDivider) return;
        e.stopPropagation();
        draggingDivider = false;
        compareDivider.classList.remove("is-grabbed");
      };
      compareDivider.addEventListener("pointerup", stopDivider);
      compareDivider.addEventListener("pointercancel", stopDivider);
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
      fm.userPaths.forEach(tr => {
        const latlngs = (tr.points || []).map(([px, py]) => pctToLatLng(px, py));
        if (latlngs.length < 2) return;
        const dash = tr.style === "dashed" ? "8,6" : (tr.style === "dotted" ? "2,6" : null);
        L.polyline(latlngs, { color: "#111111", weight: 3, dashArray: dash }).addTo(lGroup)
          .bindPopup("<strong>" + tr.name + "</strong><br/><span style='font-size:11px'>" + (tr.time || "") + " · " + (STYLE_LABELS[tr.style] || "实线") + "</span>");
      });
    }

    // ==================== PAN, ZOOM, PINCH & SCALE BAR ====================
    const canvasShell = document.getElementById("fm-canvas-shell");
    const panZoomInner = document.getElementById("fm-panzoom-inner");
    const zoomResetBtn = document.getElementById("fmZoomResetBtn");
    const zoomInBtn = document.getElementById("fmZoomInBtn");
    const zoomOutBtn = document.getElementById("fmZoomOutBtn");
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
        const baseW = overlay.offsetWidth || 680;
        const baseH = overlay.offsetHeight || 612;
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
      if (e.target.closest(".fm-hud, .fm-floating-card, .fm-pin, #fm-compare-divider")) return;
      if (fm.tool === "pin" || fm.tool === "path" || fm.layer === "fieldpin") return;
      if (cam.scale > 1.7) resetCamera(true);
      else zoomBy(1.65, e.clientX, e.clientY, true);
    });

    // Unified 1:1 exact map tap handler (works across any zoom level & mobile touch)
    let lastMapTapTs = 0;
    function handleMapTapAtClientXY(clientX, clientY) {
      if (fm.foldProgress < 0.96) return;
      if (fm.tool !== "pin" && fm.tool !== "path" && fm.layer !== "fieldpin") return;
      const now = Date.now();
      if (now - lastMapTapTs < 120) return;
      const r = overlay.getBoundingClientRect();
      if (!r.width || !r.height) return;
      if (clientX < r.left || clientX > r.right || clientY < r.top || clientY > r.bottom) return;
      lastMapTapTs = now;
      const px = Number((clamp01((clientX - r.left) / r.width) * 100).toFixed(2));
      const py = Number((clamp01((clientY - r.top) / r.height) * 100).toFixed(2));

      if (floatingCard && floatingCard.classList.contains("collapsed")) {
        floatingCard.classList.remove("collapsed");
        cardBody.classList.remove("hidden");
        cardCollapseBtn.textContent = "−";
      }

      if (fm.tool === "path") {
        fm.draftPath.push([px, py]);
        const tInput = document.getElementById("fmPathTimeInput");
        if (tInput && !tInput.value) tInput.value = nowHM();
        updateDraftPathUI();
        drawMapOverlay();
        updateToolButtonsUI();
        return;
      }

      fm.tool = "pin";
      fm.draftPoint = { x: px, y: py };
      document.getElementById("fmDraftCoord").textContent = fmtCoord.apply(null, pctToLatLng(px, py));
      const tInput = document.getElementById("fmPinTimeInput");
      if (tInput && !tInput.value) tInput.value = nowHM();
      renderAll();
    }

    canvasShell.addEventListener("pointerdown", (e) => {
      if (e.target.closest(".fm-hud, .fm-floating-card, .fm-pin, #fm-compare-divider, button, input, select, textarea")) return;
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
          handleMapTapAtClientXY(e.clientX, e.clientY);
        }
        cam.moved = false;
      }
    }
    canvasShell.addEventListener("pointerup", endPointer);
    canvasShell.addEventListener("pointercancel", endPointer);
    canvasShell.addEventListener("click", (e) => {
      if (e.target.closest(".fm-hud, .fm-floating-card, .fm-pin, #fm-compare-divider, button, input, select, textarea")) return;
      if (!cam.moved) handleMapTapAtClientXY(e.clientX, e.clientY);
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
        stageWrap.style.display = "none";
        leafletWrap.style.display = "block";
        ensureLeaflet();
      } else {
        leafletWrap.style.display = "none";
        stageWrap.style.display = "block";
        resizeCanvas(); drawMapOverlay(); updateScaleBar();
      }
    }

    function syncLayerPills() {
      document.querySelectorAll(".fm-layer-btn").forEach(b => {
        const act = b.getAttribute("data-fmlayer") === fm.layer;
        b.className = "fm-layer-btn pressable px-3.5 py-1.5 rounded-full text-xs font-medium transition cursor-pointer " +
          (act ? "bg-[#111111] text-white" : "bg-[#f2f2f5] text-[#424245] hover:bg-[#e8e8ed]");
      });
    }

    function setActiveLayer(layerKey, toolOverride) {
      fm.layer = layerKey === "fieldpin" ? "fieldpin" : "grayzone";
      fm.tool = toolOverride || (fm.layer === "fieldpin" ? "pin" : "view");
      syncLayerPills();
      if (floatingCard && floatingCard.classList.contains("collapsed")) {
        floatingCard.classList.remove("collapsed");
        cardBody.classList.remove("hidden");
        cardCollapseBtn.textContent = "−";
      }
      const pins = getPins();
      fm.activePinId = pins.length ? pins[0].id : null;
      if (fm.tool === "pin") {
        const tInput = document.getElementById("fmPinTimeInput");
        if (tInput && !tInput.value) tInput.value = nowHM();
      } else if (fm.tool === "path") {
        const tInput = document.getElementById("fmPathTimeInput");
        if (tInput && !tInput.value) tInput.value = nowHM();
      }
      renderAll();
      syncLeaflet();
    }

    document.querySelectorAll(".fm-layer-btn").forEach(btn => {
      btn.addEventListener("click", () => setActiveLayer(btn.getAttribute("data-fmlayer")));
    });

    if (dropModeBtn) {
      dropModeBtn.addEventListener("click", () => {
        if (fm.basemap === "leaflet") setBasemap("paper");
        if (fm.tool === "pin") {
          setActiveLayer("grayzone", "view");
        } else {
          setActiveLayer("fieldpin", "pin");
          resetPinComposer();
          renderAll();
          showToast("自由标点已开启：点击地图任意处落点");
        }
      });
    }

    if (drawPathBtn) {
      drawPathBtn.addEventListener("click", () => {
        if (fm.basemap === "leaflet") setBasemap("paper");
        if (fm.tool === "path") {
          setActiveLayer("grayzone", "view");
        } else {
          setActiveLayer("fieldpin", "path");
          const tInput = document.getElementById("fmPathTimeInput");
          if (tInput && !tInput.value) tInput.value = nowHM();
          renderAll();
          showToast("画轨迹已开启：依次点击地图精准添折点");
        }
      });
    }

    document.querySelectorAll(".fm-basemap-btn").forEach(btn => {
      btn.addEventListener("click", () => setBasemap(btn.getAttribute("data-fmbasemap")));
    });
    const backBtn = document.getElementById("fmBackToFoldBtn");
    if (backBtn) backBtn.addEventListener("click", () => setBasemap("paper"));

    function stepPin(dir) {
      const pins = getPins(); if (!pins.length) return;
      const i = pins.findIndex(x => x.id === fm.activePinId);
      const nextPin = pins[(i + dir + pins.length) % pins.length];
      fm.activePinId = nextPin.id;
      renderAll();
      window.__fmFocusPin(nextPin);
    }
    document.getElementById("fmPrevPinBtn").addEventListener("click", () => stepPin(-1));
    document.getElementById("fmNextPinBtn").addEventListener("click", () => stepPin(1));

    // Pin composer controls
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
      resetPinComposer();
      renderAll();
    });

    // Polyline trajectory composer controls
    document.getElementById("fmPathStylePicker").addEventListener("click", (e) => {
      const btn = e.target.closest(".fm-pstyle-btn");
      if (btn) setPathStyleUI(btn.dataset.pstyle);
    });
    document.getElementById("fmPathQuickTags").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-ptag]");
      if (!btn) return;
      const input = document.getElementById("fmPathNameInput");
      if (input) { input.value = btn.dataset.ptag; input.focus(); }
    });
    document.getElementById("fmUndoVertexBtn").addEventListener("click", () => {
      if (!fm.draftPath.length) return;
      fm.draftPath.pop();
      updateDraftPathUI();
      drawMapOverlay();
      updateToolButtonsUI();
    });
    document.getElementById("fmClearDraftPathBtn").addEventListener("click", () => {
      resetPathComposer();
      drawMapOverlay();
      updateToolButtonsUI();
    });
    document.getElementById("fmSavePathBtn").addEventListener("click", () => {
      if (fm.draftPath.length < 2) { showToast("请至少在地图上点击 2 个折点"); return; }
      const name = (document.getElementById("fmPathNameInput").value || "").trim() || ("调研轨迹 " + (fm.userPaths.length + 1));
      const time = (document.getElementById("fmPathTimeInput").value || "").trim() || nowHM();
      const tr = {
        id: "tr-" + Date.now(),
        name,
        time,
        style: fm.pathStyle,
        points: fm.draftPath.slice()
      };
      fm.userPaths.unshift(tr);
      fm.activePathId = tr.id;
      savePaths();
      resetPathComposer();
      renderAll();
      syncLeaflet();
      showToast("已保存调研轨迹：" + name);
    });

    document.addEventListener("keydown", (e) => {
      if ((window.__appState && window.__appState.activeTab) !== "fieldlog") return;
      if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      if (e.key === "ArrowRight") { e.preventDefault(); stepPin(1); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); stepPin(-1); }
      else if (e.key === "+" || e.key === "=") { e.preventDefault(); zoomBy(1.25, null, null, true); }
      else if (e.key === "-") { e.preventDefault(); zoomBy(1 / 1.25, null, null, true); }
      else if (e.key === "0") { e.preventDefault(); resetCamera(true); }
    });

    overlay.addEventListener("mousemove", (e) => {
      const r = overlay.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const [lat, lon] = pctToLatLng(clamp01((e.clientX - r.left) / r.width) * 100, clamp01((e.clientY - r.top) / r.height) * 100);
      if (coordEl && fm.tool === "view") coordEl.textContent = fmtCoord(lat, lon);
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
        showToast("已更新调研标点");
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
        showToast("已保存到我的调研标点");
      }
      savePins();
      resetPinComposer();
      renderAll();
      syncLeaflet();
    });

    function exportAllAnnotations() {
      const pinMd = fm.userPins.map((u, i) => {
        const [lat, lon] = pctToLatLng(u.x, u.y);
        return `### ${i + 1}. ${u.sym || "●"} ${u.cat}（${u.time || "未注时段"}）\n- 坐标：${lat.toFixed(5)}°N, ${lon.toFixed(5)}°E\n- 观察：${u.note}\n`;
      }).join("\n");

      const pathMd = fm.userPaths.map((tr, i) => {
        const coords = (tr.points || []).map(([px, py]) => {
          const [lat, lon] = pctToLatLng(px, py);
          return `(${lat.toFixed(5)}°N, ${lon.toFixed(5)}°E)`;
        }).join(" → ");
        return `### ${i + 1}. ✎ ${tr.name}（${tr.time || "未注时段"} · ${STYLE_LABELS[tr.style] || "实线"}）\n- 折点数：${(tr.points || []).length}\n- 轨迹坐标：${coords}\n`;
      }).join("\n");

      const md = `# 社会调研地图点线标注记录\n\n## 一、调研标点（${fm.userPins.length} 条）\n\n${pinMd || "_暂无标点_"}\n\n## 二、调研轨迹（${fm.userPaths.length} 条）\n\n${pathMd || "_暂无轨迹_"}\n`;
      const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = "调研地图点线标注.md";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast("已导出点线标注 Markdown");
    }

    document.getElementById("fmExportPinsBtn").addEventListener("click", exportAllAnnotations);
    const expPathBtn = document.getElementById("fmExportAllFromPathBtn");
    if (expPathBtn) expPathBtn.addEventListener("click", exportAllAnnotations);

    window.addEventListener("resize", () => { resizeCanvas(); drawMapOverlay(); updateScaleBar(); });

    window.__onEnterFieldlogMap = () => {
      setTimeout(() => {
        resizeCanvas();
        drawMapOverlay();
        updateScaleBar();
        if (!fm.hasEnteredOnce && fm.basemap === "paper") {
          fm.hasEnteredOnce = true;
          applyFold(0.18);
          setTimeout(() => animateFoldTo(1.0, 880), 60);
        }
      }, 40);
    };

    setSymbolUI("●");
    setPathStyleUI("solid");
    renderAll();
    applyFold(1.0);
    applyCamera(false);
  }

  window.initFoldableCampusMap = initFoldableCampusMap;
})();
