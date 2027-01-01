/**
 * 主应用引擎：视图切换、文献检索、24小时边界节律、田野观察手记、互动推演与作品集目录抽屉
 * 依赖：data/project.config.js, data/archive.data.js, data/field.data.js
 */
(function () {
  const STAGE_DATA = window.STAGE_DATA || [];
  const ARCHIVE_DATA = window.ARCHIVE_DATA || [];
  const DEFAULT_LOGS = window.DEFAULT_LOGS || [];
  const DEFAULT_SUGGESTIONS = window.DEFAULT_SUGGESTIONS || [];
  const SURVEY_DATA = window.SURVEY_DATA || { identities: [], questions: [], designVotes: [] };

const STORAGE_KEYS = { saved: "do_portal_saved_v1", logs: "do_portal_logs_v1", sugs: "do_portal_sugs_v1", surveyVotes: "do_portal_survey_votes_v1" };
    function safeLoad(key, fallback) { try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; } catch (e) { return fallback; } }
    function safeSave(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {} }
    function clamp(v) { return Math.max(10, Math.min(100, v)); }
    function escapeHtml(str) { return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;"); }

    const state = {
      activeTab: "overview",
      activeStage: 0,
      archiveQuery: "",
      archiveType: "all",
      archiveStage: "all",
      savedIds: safeLoad(STORAGE_KEYS.saved, ["p1", "m4", "m8"]),
      fieldLogs: safeLoad(STORAGE_KEYS.logs, DEFAULT_LOGS),
      logFilter: "all",
      logQuery: "",
      suggestions: safeLoad(STORAGE_KEYS.sugs, DEFAULT_SUGGESTIONS),
      sugRoleFilter: "all",
      openReplyId: null,
      editingSugId: null,
      survey: {
        step: 0, // 0=identity, 1..3=questions, 4=designVotes, 5=receipt
        identity: null,
        answers: {},
        designPicks: ["canopy", "relay"],
        submittedCount: 0,
        localVotes: safeLoad(STORAGE_KEYS.surveyVotes, {}),
        transitioning: false
      }
    };

    

    function showToast(msg) {
      const container = document.getElementById("toastContainer");
      const el = document.createElement("div");
      el.className = "toast-enter pointer-events-auto bg-[#0f0f0f] text-white text-xs px-4 py-2.5 rounded-lg shadow-lg";
      el.textContent = msg;
      container.appendChild(el);
      setTimeout(() => { el.style.opacity = "0"; el.style.transition = "opacity 0.2s"; setTimeout(() => el.remove(), 220); }, 2100);
    }

    function copyText(text, successMsg) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => showToast(successMsg)).catch(() => fallbackCopy(text, successMsg));
      } else { fallbackCopy(text, successMsg); }
    }

    function fallbackCopy(text, successMsg) {
      const ta = document.createElement("textarea");
      ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); showToast(successMsg); } catch (e) { showToast("请手动复制"); }
      ta.remove();
    }

    function downloadMarkdown(filename, content) {
      const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = filename;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast("已导出 " + filename);
    }

    function updateNavGlide() {
      const activeBtn = document.querySelector("#desktopNav .tab-btn.active");
      const line = document.getElementById("navGlideLine");
      if (activeBtn && line) {
        line.style.left = activeBtn.offsetLeft + "px";
        line.style.width = activeBtn.offsetWidth + "px";
      }
    }

    function updateCounts() {
      const total = ARCHIVE_DATA.length;
      const paperCount = ARCHIVE_DATA.filter(x => x.type === "paper").length;
      const mediaCount = ARCHIVE_DATA.filter(x => x.type === "media").length;
      document.getElementById("navArchiveCount").textContent = total;
      document.getElementById("navLogCount").textContent = state.fieldLogs.length;
      document.getElementById("navSugCount").textContent = state.suggestions.length;
      const statArch = document.getElementById("statArchive");
      if (statArch) { statArch.textContent = total; statArch.dataset.countup = String(total); }
      document.getElementById("statLogs").textContent = state.fieldLogs.length;
      document.getElementById("statSugs").textContent = state.suggestions.length;
      document.getElementById("savedCountBadge").textContent = state.savedIds.length;
      const btnAll = document.querySelector('.atype-btn[data-type="all"]');
      const btnPaper = document.querySelector('.atype-btn[data-type="paper"]');
      const btnMedia = document.querySelector('.atype-btn[data-type="media"]');
      if (btnAll) btnAll.textContent = `全部 (${total})`;
      if (btnPaper) btnPaper.textContent = `论文 (${paperCount})`;
      if (btnMedia) btnMedia.textContent = `新闻 (${mediaCount})`;
      const mobileArch = document.querySelector('.mobile-tab-btn[data-tab="archive"]');
      if (mobileArch) mobileArch.textContent = `文献与媒体 (${total})`;
    }

    const VALID_TABS = ["overview", "fieldlog", "archive", "interactive", "suggestions"];

    function switchTab(tabName, opts) {
      if (!VALID_TABS.includes(tabName)) tabName = "overview";
      const prevTab = state.activeTab;
      const prevIdx = VALID_TABS.indexOf(prevTab);
      const nextIdx = VALID_TABS.indexOf(tabName);
      const dirClass = prevTab === tabName
        ? "view-enter"
        : (nextIdx > prevIdx ? "view-slide-right" : "view-slide-left");

      state.activeTab = tabName;

      const applyDomSwitch = () => {
        VALID_TABS.forEach(t => {
          const sec = document.getElementById("view-" + t);
          if (!sec) return;
          const isTarget = t === tabName;
          sec.classList.toggle("hidden", !isTarget);
          sec.classList.remove("view-enter", "view-slide-right", "view-slide-left");
          if (isTarget) {
            void sec.offsetWidth;
            sec.classList.add(dirClass);
          }
        });
        document.querySelectorAll("#desktopNav .tab-btn").forEach(btn => {
          const act = btn.dataset.tab === tabName;
          btn.classList.toggle("active", act);
          btn.classList.toggle("font-semibold", act);
          if (act) btn.setAttribute("aria-current", "page"); else btn.removeAttribute("aria-current");
        });
        document.querySelectorAll(".mobile-tab-btn").forEach(btn => {
          const act = btn.dataset.tab === tabName;
          btn.classList.toggle("bg-[#f5f5f7]", act);
          btn.classList.toggle("font-semibold", act);
          btn.classList.toggle("text-[#111111]", act);
          btn.classList.toggle("text-[#424245]", !act);
        });
        document.querySelectorAll("#mobileBottomNav .mb-tab-btn").forEach(btn => {
          const act = btn.dataset.tab === tabName;
          btn.classList.toggle("active", act);
          if (act) btn.setAttribute("aria-current", "page"); else btn.removeAttribute("aria-current");
        });
        const mobileNav = document.getElementById("mobileNav");
        if (mobileNav) mobileNav.classList.add("hidden");
        document.getElementById("mobileMenuBtn")?.setAttribute("aria-expanded","false");
        requestAnimationFrame(() => {
          updateNavGlide();
        });
        if (tabName === "fieldlog" && typeof window.__onEnterFieldlogMap === "function") {
          window.__onEnterFieldlogMap();
        }
      };

      // The panel owns its short entry animation; do not layer a captured
      // whole-page ViewTransition over the sticky navigation and live controls.
      applyDomSwitch();

      if (!(opts && opts.fromHash)) {
        const nextHash = "#" + tabName;
        if (window.location.hash !== nextHash) {
          try { history.pushState(null, "", nextHash); } catch (e) { window.location.hash = nextHash; }
        }
      }
      if (!(opts && opts.noScroll)) {
        window.scrollTo({ top: 0, behavior: "auto" });
      }
    }

// ==================== CURSOR SPOTLIGHT, MAGNETIC BUTTONS, RIPPLES, 3D TILT & SCROLL UX ====================
    function initMicroInteractions() {
      // Spotlight on frosted cards
      document.addEventListener("pointermove", (e) => {
        const card = e.target.closest(".glass-card");
        if (card) {
          const r = card.getBoundingClientRect();
          card.style.setProperty("--mx", (e.clientX - r.left) + "px");
          card.style.setProperty("--my", (e.clientY - r.top) + "px");
        }
      });

      // Magnetic buttons + click ink ripple
      document.querySelectorAll(".mag-btn").forEach(btn => {
        btn.addEventListener("pointermove", (e) => {
          if (e.pointerType !== "mouse") return;
          const r = btn.getBoundingClientRect();
          const dx = (e.clientX - (r.left + r.width / 2)) * 0.12;
          const dy = (e.clientY - (r.top + r.height / 2)) * 0.16;
          btn.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
        });
        btn.addEventListener("pointerleave", () => {
          btn.style.transform = "translate(0px, 0px)";
        });
        btn.addEventListener("click", (e) => {
          const r = btn.getBoundingClientRect();
          const wave = document.createElement("span");
          const size = Math.max(r.width, r.height) * 0.6;
          const isLight = btn.classList.contains("bg-white/88") || btn.classList.contains("bg-white/85") || btn.classList.contains("bg-white");
          wave.className = "btn-ripple-wave" + (isLight ? " dark" : "");
          wave.style.width = wave.style.height = size + "px";
          wave.style.left = (e.clientX - r.left - size / 2) + "px";
          wave.style.top = (e.clientY - r.top - size / 2) + "px";
          btn.appendChild(wave);
          setTimeout(() => wave.remove(), 580);
        });
      });

      // Subtle 3D tilt on key research cards (desktop mouse only)
      document.querySelectorAll(".tilt-card").forEach(card => {
        card.addEventListener("pointermove", (e) => {
          if (e.pointerType !== "mouse") return;
          const r = card.getBoundingClientRect();
          const px = (e.clientX - r.left) / r.width - 0.5;
          const py = (e.clientY - r.top) / r.height - 0.5;
          card.style.transform = `perspective(900px) rotateX(${(-py * 5).toFixed(2)}deg) rotateY(${(px * 6).toFixed(2)}deg) translateY(-2px)`;
        });
        card.addEventListener("pointerleave", () => {
          card.style.transform = "";
        });
      });

      // Reading scroll progress bar + back-to-top button
      const progressBar = document.getElementById("scrollProgressBar");
      const backTopBtn = document.getElementById("backToTopBtn");
      function updateScrollUI() {
        const scrollTop = window.scrollY || document.documentElement.scrollTop;
        const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        if (progressBar) progressBar.style.width = Math.min(100, (scrollTop / maxScroll) * 100).toFixed(1) + "%";
        if (backTopBtn) backTopBtn.classList.toggle("hidden-btn", scrollTop < 260);
      }
      window.addEventListener("scroll", updateScrollUI, { passive: true });
      if (backTopBtn) backTopBtn.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
      updateScrollUI();

      // Count-up animation for Hero metrics
      document.querySelectorAll("[data-countup]").forEach(el => {
        const target = Number(el.dataset.countup) || 0;
        if (!target) return;
        const t0 = performance.now(), dur = 700;
        function tickCount(now) {
          const p = Math.min(1, (now - t0) / dur);
          const eased = 1 - Math.pow(1 - p, 3);
          el.textContent = Math.max(1, Math.round(target * eased));
          if (p < 1) requestAnimationFrame(tickCount);
        }
        requestAnimationFrame(tickCount);
      });

      // Global Apple Spring Touch-Press Feedback (Touch & Mouse)
      document.addEventListener("pointerdown", (e) => {
        const el = e.target.closest(".entry-tile, .pressable, .mag-btn, .stage-btn, .rhythm-pill, .mb-tab-btn");
        if (!el) return;
        el.classList.add("is-pressed");
        const clear = () => el.classList.remove("is-pressed");
        window.addEventListener("pointerup", clear, { once: true });
        window.addEventListener("pointercancel", clear, { once: true });
      }, { passive: true });

      // Dynamic Research Entry Tiles: Click/tap switches the obsidian black active card; click ↗ (or re-tap active) navigates
      const entryGrid = document.getElementById("entryTileGrid");
      function navigateFromEntryTile(tile) {
        if (!tile) return;
        const targetLayer = tile.dataset.quickMap;
        const targetRole = tile.dataset.quickRole;
        if (targetLayer) {
          switchTab("fieldlog");
          setTimeout(() => {
            const layerBtn = document.querySelector(`.fm-layer-btn[data-fmlayer="${targetLayer}"]`);
            if (layerBtn) layerBtn.click();
          }, 80);
        } else if (targetRole) {
          switchTab("interactive");
          setTimeout(() => {
            const idBtn = document.querySelector(`[data-survey-id="${targetRole}"]`);
            if (idBtn) idBtn.click();
          }, 120);
        }
      }

      if (entryGrid) {
        const tiles = Array.from(entryGrid.querySelectorAll(".entry-tile"));
        const savedIdx = sessionStorage.getItem("do_active_entry_idx");
        if (savedIdx !== null && tiles[Number(savedIdx)]) {
          tiles.forEach((t, i) => t.classList.toggle("is-active", i === Number(savedIdx)));
        }

        function spawnTileRipple(tile, e) {
          const r = tile.getBoundingClientRect();
          const wave = document.createElement("span");
          const size = Math.max(r.width, r.height) * 0.55;
          const cx = (e && e.clientX) ? (e.clientX - r.left) : r.width / 2;
          const cy = (e && e.clientY) ? (e.clientY - r.top) : r.height / 2;
          wave.className = "btn-ripple-wave" + (tile.classList.contains("is-active") ? "" : " dark");
          wave.style.width = wave.style.height = size + "px";
          wave.style.left = (cx - size / 2) + "px";
          wave.style.top = (cy - size / 2) + "px";
          tile.appendChild(wave);
          setTimeout(() => wave.remove(), 560);
        }

        entryGrid.addEventListener("click", (e) => {
          const tile = e.target.closest(".entry-tile");
          if (!tile) return;
          const isGoBtn = Boolean(e.target.closest("[data-entry-go]"));
          const wasActive = tile.classList.contains("is-active");
          tiles.forEach(t => t.classList.toggle("is-active", t === tile));
          try { sessionStorage.setItem("do_active_entry_idx", tile.dataset.entryIdx || "0"); } catch (err) {}
          spawnTileRipple(tile, e);
          if (isGoBtn || wasActive) {
            setTimeout(() => navigateFromEntryTile(tile), 120);
          }
        });

        entryGrid.addEventListener("keydown", (e) => {
          if (e.key !== "Enter" && e.key !== " ") return;
          const tile = e.target.closest(".entry-tile");
          if (!tile) return;
          e.preventDefault();
          const wasActive = tile.classList.contains("is-active");
          tiles.forEach(t => t.classList.toggle("is-active", t === tile));
          if (wasActive) navigateFromEntryTile(tile);
        });
      }
    }

    function renderStageDetail() {
      const item = STAGE_DATA[state.activeStage];
      const bar = document.getElementById("stageHighlightBar");
      if (bar) bar.style.left = (state.activeStage * 25) + "%";

      document.querySelectorAll(".stage-btn").forEach(btn => {
        const act = Number(btn.dataset.stage) === state.activeStage;
        btn.className = "stage-btn text-left p-3.5 rounded-xl border transition " + (act ? "bg-[#0f0f0f] text-white border-[#0f0f0f]" : "bg-white/60 text-[#0f0f0f] border-black/10 hover:border-black/30");
      });

      const count = ARCHIVE_DATA.filter(x => x.stage === item.stageKey).length;
      const panel = document.getElementById("stageDetailPanel");
      panel.innerHTML = `
        <div class="reveal">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
            <div class="font-mono-num text-[11px] text-[#71717a] tracking-widest">${escapeHtml(item.code)}</div>
            <button type="button" data-jump-stage="${escapeHtml(item.stageKey)}" class="jump-stage-btn text-xs font-medium text-[#0f0f0f] underline underline-offset-4 self-start sm:self-auto">
              看这一步的资料 (${count} 篇) →
            </button>
          </div>
          <h3 class="font-editorial text-lg font-bold text-[#0f0f0f]">${escapeHtml(item.title)}</h3>
          <p class="mt-2 text-sm text-[#3f3f46] leading-relaxed">${escapeHtml(item.body)}</p>
          <ul class="mt-3.5 space-y-1.5 border-t border-black/10 pt-3">
            ${item.points.map(pt => `<li class="text-xs sm:text-[13px] text-[#525252] flex items-start gap-2"><span class="mt-1.5 w-1 h-1 rounded-full bg-[#0f0f0f] shrink-0"></span><span>${escapeHtml(pt)}</span></li>`).join("")}
          </ul>
        </div>
      `;
    }

    function renderArchive() {
      const q = state.archiveQuery.trim().toLowerCase();
      const filtered = ARCHIVE_DATA.filter(item => {
        if (state.archiveType === "paper" && item.type !== "paper") return false;
        if (state.archiveType === "media" && item.type !== "media") return false;
        if (state.archiveType === "saved" && !state.savedIds.includes(item.id)) return false;
        if (state.archiveStage !== "all" && item.stage !== state.archiveStage) return false;
        if (q && !(item.title + " " + item.source + " " + item.summary + " " + item.stage).toLowerCase().includes(q)) return false;
        return true;
      });

      const countEl = document.getElementById("archiveResultCount");
      if (countEl) countEl.textContent = `${filtered.length} / ${ARCHIVE_DATA.length} 篇`;
      const resetBtn = document.getElementById("archiveResetBtn");
      const hasFilter = Boolean(q || state.archiveType !== "all" || state.archiveStage !== "all");
      if (resetBtn) resetBtn.classList.toggle("hidden", !hasFilter);

      const container = document.getElementById("archiveList");
      if (filtered.length === 0) {
        container.innerHTML = `<div class="md:col-span-2 glass-card rounded-2xl p-10 text-center text-sm text-[#71717a]">没有匹配的资料，换个关键词试试。</div>`;
        return;
      }

      container.innerHTML = filtered.map((item, i) => {
        const isSaved = state.savedIds.includes(item.id);
        const isPaper = item.type === "paper";
        return `
          <article class="glass-card glass-hover rounded-2xl p-5 flex flex-col justify-between gap-3.5 reveal" style="animation-delay:${Math.min(i * 0.025, 0.25)}s">
            <div>
              <div class="flex items-center justify-between gap-2 mb-2">
                <div class="flex items-center gap-1.5 flex-wrap text-[11px]">
                  <span class="px-2.5 py-0.5 rounded-full font-medium ${isPaper ? "bg-[#111111] text-white" : "bg-[#e8e8ed] text-[#111111]"}">${isPaper ? "论文" : "新闻"}</span>
                  <span class="px-2 py-0.5 rounded-full bg-black/[0.04] text-[#515154]">${escapeHtml(item.stage)}</span>
                  <span class="font-mono-num text-[#6e6e73]">${escapeHtml(item.year)}</span>
                </div>
                <button type="button" data-save-id="${item.id}" class="save-archive-btn text-[11px] px-2.5 py-0.5 rounded-full border transition cursor-pointer ${isSaved ? "bg-[#111111] text-white border-[#111111]" : "border-black/15 text-[#6e6e73] hover:text-[#111111]"}">
                  ${isSaved ? "已藏" : "收藏"}
                </button>
              </div>
              <h3 class="font-editorial font-bold text-[15px] text-[#111111] leading-snug">
                <a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer" class="hover:underline underline-offset-4">${escapeHtml(item.title)}</a>
              </h3>
              <div class="text-xs text-[#6e6e73] mt-1">${escapeHtml(item.source)}</div>
              <p class="mt-2 text-[13px] text-[#424245] leading-relaxed">${escapeHtml(item.summary)}</p>
            </div>
            <div class="pt-2.5 border-t border-black/[0.08] flex items-center justify-between gap-2 text-xs">
              <button type="button" data-cite-id="${item.id}" class="copy-cite-btn text-[#6e6e73] hover:text-[#111111] cursor-pointer">复制引文</button>
              <a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer" class="font-semibold text-[#111111] hover:underline underline-offset-4">打开原文 ↗</a>
            </div>
          </article>
        `;
      }).join("");
      updateCounts();
    }

    function renderFieldLogs() {
      const q = (state.logQuery || "").trim().toLowerCase();
      const filtered = state.fieldLogs.filter(l => {
        if (state.logFilter !== "all" && l.category !== state.logFilter) return false;
        if (q) {
          const hay = [l.title, l.content, l.location, l.weather || "", l.quote || "", l.reflection || "", (l.tags || []).join(" ")].join(" ").toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
      const list = document.getElementById("fieldLogList");
      if (filtered.length === 0) {
        list.innerHTML = `<div class="glass-card rounded-2xl p-8 text-center text-sm text-[#71717a]">没有匹配的田野手记，换个筛选或关键词试试。</div>`;
        return;
      }

      list.innerHTML = filtered.map((log, i) => `
        <article class="relative glass-card glass-hover rounded-2xl p-5 reveal" style="animation-delay:${i * 0.04}s">
          <span class="absolute -left-[18px] sm:-left-[22px] top-6 w-2.5 h-2.5 rounded-full bg-[#0f0f0f] ring-4 ring-[#f4f4f2]"></span>
          <div class="flex flex-wrap items-center justify-between gap-2 mb-1.5 text-xs">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="px-2 py-0.5 rounded bg-[#0f0f0f] text-white font-medium">${escapeHtml(log.category)}</span>
              <span class="font-mono-num text-[#0f0f0f]">${escapeHtml(log.date)}</span>
              ${log.weather ? `<span class="font-mono-num text-[11px] text-[#71717a]">· ${escapeHtml(log.weather)}</span>` : ""}
              <span class="text-[#71717a]">· ${escapeHtml(log.location)}</span>
            </div>
            ${log.isBaseline ? `<span class="text-[11px] font-mono-num text-[#71717a]">BASELINE</span>` : `<button type="button" data-del-log="${log.id}" class="del-log-btn text-[11px] text-[#71717a] hover:text-[#0f0f0f] cursor-pointer">删除</button>`}
          </div>
          <h3 class="font-editorial font-bold text-base text-[#0f0f0f]">${escapeHtml(log.title)}</h3>
          ${log.quote ? `<blockquote class="mt-2.5 px-3.5 py-2.5 rounded-lg bg-black/[0.035] border-l-2 border-[#0f0f0f] font-editorial italic text-[13px] text-[#18181b] leading-relaxed">${escapeHtml(log.quote)}</blockquote>` : ""}
          <p class="mt-2 text-sm text-[#3f3f46] leading-relaxed">${escapeHtml(log.content)}</p>
          ${log.reflection ? `<div class="mt-3 pl-3 border-l-2 border-black/30 text-xs text-[#525252] leading-relaxed"><strong class="text-[#0f0f0f]">社会学反思 / 启发：</strong>${escapeHtml(log.reflection)}</div>` : ""}
          ${(log.tags && log.tags.length) ? `<div class="mt-3 pt-2.5 border-t border-black/10 flex flex-wrap gap-1.5">${log.tags.map(t => `<button type="button" data-log-tag="${escapeHtml(t)}" class="log-tag-chip px-2 py-0.5 rounded-full bg-black/5 hover:bg-[#0f0f0f] hover:text-white text-[11px] font-mono-num text-[#525252] transition cursor-pointer">#${escapeHtml(t.replace(/^#/, ""))}</button>`).join("")}</div>` : ""}
        </article>
      `).join("");
      updateCounts();
    }

    // ==================== ARCHITECTURAL BOUNDARY DIAGRAM CANVAS (GALLERY-GRADE MONOCHROME) ====================
    const diagramState = {
      targetWall: 0,     // 0 = hard wall, 0.5 = grayzone cracks, 1 = soft canopy louvers
      curWall: 0,
      targetRelay: 0,
      curRelay: 0,
      targetEco: 0.15,
      curEco: 0.15,
      alert: 0,
      t: 0,
      particles: Array.from({ length: 24 }, (_, i) => ({
        x: Math.random() * 0.42,
        y: 0.22 + (i / 24) * 0.58 + (Math.random() - 0.5) * 0.04,
        vx: 0.0022 + Math.random() * 0.0024,
        r: 1.5 + Math.random() * 1.4,
        phase: Math.random() * Math.PI * 2,
        recoil: 0
      }))
    };

    function updateSurveyScene(sceneCfg, captionText) {
      const cfg = sceneCfg || {};
      const isSoft = cfg.wall === "soft" || !!cfg.canopy;
      const isGray = cfg.wall === "gray";
      diagramState.targetWall = isSoft ? 1 : (isGray ? 0.48 : 0);
      diagramState.targetRelay = cfg.relay ? 1 : 0;
      diagramState.targetEco = cfg.eco ? 1 : 0.18;
      diagramState.alert = cfg.alert ? 1 : 0;

      const modeTag = document.getElementById("surveyDiagramModeTag");
      if (modeTag) {
        modeTag.textContent = isSoft ? "SOFT BORDER · 软边界" : (isGray ? "GRAY ZONE · 灰区博弈" : "HARD WALL · 硬围墙");
      }
      const captionEl = document.getElementById("surveySceneCaption");
      if (captionEl && captionText) captionEl.textContent = captionText;
    }

    function initSurveyDiagramCanvas() {
      const cv = document.getElementById("surveyDiagramCanvas");
      if (!cv) return;
      const ctx = cv.getContext("2d");

      function drawFrame() {
        requestAnimationFrame(drawFrame);
        if (state.activeTab !== "interactive") return;
        const w = cv.offsetWidth;
        const h = cv.offsetHeight;
        if (!w || !h) return;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
          cv.width = Math.round(w * dpr);
          cv.height = Math.round(h * dpr);
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        // Smooth spring interpolation
        diagramState.curWall += (diagramState.targetWall - diagramState.curWall) * 0.08;
        diagramState.curRelay += (diagramState.targetRelay - diagramState.curRelay) * 0.08;
        diagramState.curEco += (diagramState.targetEco - diagramState.curEco) * 0.07;
        diagramState.t += 0.022;

        const wv = diagramState.curWall;   // 0=hard, 0.48=gray, 1=soft
        const rv = diagramState.curRelay;
        const ev = diagramState.curEco;
        const t = diagramState.t;
        const seamX = w * 0.45;

        // Crisp dark architectural canvas + subtle Swiss grid hairlines
        ctx.fillStyle = "#111111";
        ctx.fillRect(0, 0, w, h);

        ctx.strokeStyle = "rgba(255,255,255,0.05)";
        ctx.lineWidth = 1;
        for (let gx = 40; gx < w; gx += 44) {
          ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, h); ctx.stroke();
        }
        ctx.beginPath(); ctx.moveTo(20, h * 0.82); ctx.lineTo(w - 20, h * 0.82); ctx.stroke();

        // Right zone: Concentric Rain Garden Topographic Ripples (illuminates with ev)
        const ecoCx = w * 0.78, ecoCy = h * 0.54;
        ctx.save();
        for (let k = 0; k < 4; k++) {
          const rad = 14 + k * 14 + Math.sin(t * 0.9 - k * 0.7) * 2.2 * ev;
          ctx.beginPath();
          ctx.ellipse(ecoCx, ecoCy, rad * 1.45, rad * 0.75, -0.08, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(255,255,255,${(0.06 + ev * (0.28 - k * 0.05)).toFixed(3)})`;
          ctx.lineWidth = k === 0 ? 1.4 : 1;
          ctx.stroke();
        }
        ctx.restore();

        // Right zone: P04 Relay Orbital Path (illuminates when rv > 0.05)
        if (rv > 0.03) {
          ctx.save();
          const rx = w * 0.585, ry = h * 0.54;
          ctx.beginPath();
          ctx.ellipse(rx, ry, w * 0.085, h * 0.21, 0, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(255,255,255,${(rv * 0.36).toFixed(3)})`;
          ctx.setLineDash([4, 5]);
          ctx.lineWidth = 1.2;
          ctx.stroke();
          ctx.setLineDash([]);
          // 2 gliding orbital relay nodes
          for (let n = 0; n < 2; n++) {
            const ang = t * 1.15 + n * Math.PI;
            const nx = rx + Math.cos(ang) * w * 0.085;
            const ny = ry + Math.sin(ang) * h * 0.21;
            ctx.beginPath();
            ctx.arc(nx, ny, 3.2, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(255,255,255,${(rv * 0.95).toFixed(3)})`;
            ctx.fill();
          }
          ctx.restore();
        }

        // Center Architectural Boundary Membrane (morphs from Hard Wall -> Gray Cracks -> Soft Canopy Louvers)
        ctx.save();
        const topY = h * 0.22, botY = h * 0.82;
        if (wv < 0.72) {
          // Solid wall morphing into fragmented dashed cracks
          const gapRatio = Math.min(1, wv / 0.55);
          ctx.strokeStyle = `rgba(255,255,255,${(0.92 - wv * 0.35).toFixed(3)})`;
          ctx.lineWidth = 3.2 - wv * 1.4;
          if (gapRatio > 0.15) ctx.setLineDash([12 - gapRatio * 4, gapRatio * 10]);
          ctx.beginPath();
          ctx.moveTo(seamX, topY);
          ctx.lineTo(seamX, botY);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        if (wv > 0.35) {
          // Soft-border architectural cantilever canopy & permeable louver pocket
          const alpha = Math.min(1, (wv - 0.35) / 0.65);
          const pocketW = 34 * alpha;
          ctx.fillStyle = `rgba(255,255,255,${(alpha * 0.09).toFixed(3)})`;
          ctx.fillRect(seamX - pocketW, topY + 6, pocketW * 2, botY - topY - 12);

          // Cantilever roof bar
          ctx.fillStyle = `rgba(255,255,255,${(alpha * 0.92).toFixed(3)})`;
          ctx.fillRect(seamX - pocketW - 4, topY + 2, (pocketW + 4) * 2, 3.2);

          // Rhythmic permeable architectural louvers
          ctx.strokeStyle = `rgba(255,255,255,${(alpha * 0.45).toFixed(3)})`;
          ctx.lineWidth = 1.2;
          for (let ly = topY + 14; ly < botY - 8; ly += 11) {
            ctx.beginPath();
            ctx.moveTo(seamX - 6, ly);
            ctx.lineTo(seamX + 6, ly);
            ctx.stroke();
          }
        }
        ctx.restore();

        // Flowing Algorithmic Stream Particles (Left -> Boundary)
        ctx.save();
        diagramState.particles.forEach((p) => {
          const speedMult = 1 - wv * 0.35;
          p.x += p.vx * speedMult;

          if (wv < 0.25) {
            // Hard wall: collide & recoil with pulse ring
            if (p.x >= 0.435) {
              p.x = 0.04 + Math.random() * 0.06;
              p.recoil = 1;
            }
          } else if (wv < 0.72) {
            // Gray zone: some leak irregularly into the forest
            if (p.x >= 0.44 && p.x <= 0.46 && Math.sin(p.phase * 5) > 0.15) {
              p.x = 0.47;
            }
            if (p.x > 0.66) p.x = 0.04;
          } else {
            // Soft border: decelerate calmly inside the canopy pocket, never intrude forest
            if (p.x > 0.36 && p.x < 0.44) {
              p.x -= p.vx * 0.42;
            }
            if (p.x >= 0.44) {
              p.x = 0.04 + Math.random() * 0.05;
            }
          }

          if (p.recoil > 0.02) {
            p.recoil *= 0.9;
            ctx.beginPath();
            ctx.arc(seamX - 4, p.y * h, (1 - p.recoil) * 16 + 3, 0, Math.PI * 2);
            ctx.strokeStyle = `rgba(255,255,255,${(p.recoil * 0.55).toFixed(3)})`;
            ctx.lineWidth = 1;
            ctx.stroke();
          }

          const px = p.x * w;
          const py = p.y * h + Math.sin(t + p.phase) * 2.4;
          // Crisp comet tail
          ctx.beginPath();
          ctx.moveTo(px - 12 * speedMult, py);
          ctx.lineTo(px, py);
          ctx.strokeStyle = "rgba(255,255,255,0.28)";
          ctx.lineWidth = p.r * 0.85;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(px, py, p.r, 0, Math.PI * 2);
          ctx.fillStyle = p.x > 0.45 ? "rgba(255,255,255,0.55)" : "rgba(255,255,255,0.9)";
          ctx.fill();
        });
        ctx.restore();
      }
      requestAnimationFrame(drawFrame);
    }

    function syncSceneFromDesignPicks() {
      const picks = state.survey.designPicks || [];
      const hasCanopy = picks.includes("canopy");
      const hasRelay = picks.includes("relay");
      const hasEco = picks.includes("raingarden") || picks.includes("canal");
      const parts = [];
      if (hasCanopy) parts.push("28m 东侧雨棚");
      if (hasRelay) parts.push("校内平价接驳");
      if (hasEco) parts.push("雨园与生态带");
      updateSurveyScene(
        { wall: hasCanopy ? "soft" : "hard", canopy: hasCanopy, relay: hasRelay, eco: hasEco, rider: hasCanopy ? "rest" : "stop", alert: !hasCanopy },
        parts.length ? ("已点亮：" + parts.join(" + ")) : "勾选你支持的设计回应，上方剖面会实时变化。"
      );
    }

    function renderSurvey() {
      const card = document.getElementById("surveyStageCard");
      const badge = document.getElementById("surveyStepBadge");
      if (!card) return;

      const step = state.survey.step;
      const totalSteps = 5;
      const progressDots = Array.from({ length: totalSteps }, (_, i) =>
        `<span class="h-1 flex-1 rounded-full transition-all duration-300 ${i <= Math.min(step, totalSteps - 1) ? "bg-[#111111]" : "bg-black/10"}"></span>`
      ).join("");

      // Step 0: Pick Identity
      if (step === 0) {
        if (badge) badge.textContent = "1 / 5";
        updateSurveyScene({ wall: "hard", rider: "stop", alert: false }, "选择你的身份，看看围墙如何随你的选择发生变化。");
        card.innerHTML = `
          <div class="flex gap-1.5">${progressDots}</div>
          <div class="survey-card-in space-y-4">
            <h3 class="font-editorial text-xl sm:text-2xl font-bold text-[#111111]">01 · 你通常以什么身份遇到这道围墙？</h3>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              ${SURVEY_DATA.identities.map(idObj => `
                <button type="button" data-survey-id="${escapeHtml(idObj.id)}" class="survey-opt pressable p-4 sm:p-5 text-left flex items-center justify-between gap-3 cursor-pointer ${state.survey.identity === idObj.id ? "is-selected" : ""}">
                  <div>
                    <div class="text-sm sm:text-base font-bold">${escapeHtml(idObj.label)}</div>
                    <div class="survey-opt-sub text-xs text-[#6e6e73] mt-1">${escapeHtml(idObj.sub)}</div>
                  </div>
                  <span class="survey-opt-badge w-7 h-7 rounded-full bg-[#f2f2f5] text-[#111111] text-xs font-bold flex items-center justify-center shrink-0">→</span>
                </button>
              `).join("")}
            </div>
          </div>
        `;
        return;
      }

      // Steps 1..3: Single-choice pain point & boundary questions
      if (step >= 1 && step <= SURVEY_DATA.questions.length) {
        const qIdx = step - 1;
        const q = SURVEY_DATA.questions[qIdx];
        if (badge) badge.textContent = `${step + 1} / 5`;
        card.innerHTML = `
          <div class="flex gap-1.5">${progressDots}</div>
          <div class="survey-card-in space-y-4">
            <div class="flex items-center justify-between gap-2">
              <h3 class="font-editorial text-lg sm:text-xl font-bold text-[#111111] leading-snug">0${step + 1} · ${escapeHtml(q.stepTitle)}</h3>
            </div>
            <div class="space-y-2.5">
              ${q.options.map((opt, idx) => `
                <button type="button" data-survey-q="${escapeHtml(q.id)}" data-survey-opt="${escapeHtml(opt.id)}" class="survey-opt pressable w-full p-4 text-left flex items-center justify-between gap-3 cursor-pointer ${state.survey.answers[q.id] === opt.id ? "is-selected" : ""}">
                  <div class="flex items-center gap-3.5 min-w-0">
                    <span class="survey-opt-badge font-mono-num w-7 h-7 rounded-full bg-[#f2f2f5] text-[#111111] text-xs font-bold flex items-center justify-center shrink-0">${String.fromCharCode(65 + idx)}</span>
                    <div class="min-w-0">
                      <div class="text-sm sm:text-[15px] font-semibold leading-snug">${escapeHtml(opt.label)}</div>
                      <div class="survey-opt-sub text-xs text-[#6e6e73] mt-0.5">${escapeHtml(opt.sub)}</div>
                    </div>
                  </div>
                  <span class="text-xs opacity-50 shrink-0">→</span>
                </button>
              `).join("")}
            </div>
            <div class="pt-1 flex items-center justify-between">
              <button id="surveyBackBtn" type="button" class="text-xs text-[#6e6e73] hover:text-[#111111] cursor-pointer">← 上一题</button>
            </div>
          </div>
        `;
        return;
      }

      // Step 4: Multi-select Design Response Voting (Replaces separate Sandbox tab)
      if (step === 4) {
        if (badge) badge.textContent = "5 / 5";
        syncSceneFromDesignPicks();
        card.innerHTML = `
          <div class="flex gap-1.5">${progressDots}</div>
          <div class="survey-card-in space-y-4">
            <div>
              <h3 class="font-editorial text-lg sm:text-xl font-bold text-[#111111]">05 · 哪些「软边界」设计回应最值得先试出来？（可多选）</h3>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              ${SURVEY_DATA.designVotes.map(dv => {
                const on = state.survey.designPicks.includes(dv.id);
                return `
                  <button type="button" data-survey-vote="${escapeHtml(dv.id)}" class="survey-opt pressable p-4 text-left flex items-start justify-between gap-3 cursor-pointer ${on ? "is-selected" : ""}">
                    <div>
                      <div class="text-sm font-bold leading-snug">${escapeHtml(dv.label)}</div>
                      <div class="survey-opt-sub text-xs text-[#6e6e73] mt-1">${escapeHtml(dv.sub)}</div>
                    </div>
                    <span class="survey-opt-badge w-6 h-6 rounded-full bg-[#f2f2f5] text-[#111111] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">${on ? "✓" : "+"}</span>
                  </button>
                `;
              }).join("")}
            </div>
            <div class="pt-2 flex items-center justify-between gap-3">
              <button id="surveyBackBtn" type="button" class="text-xs text-[#6e6e73] hover:text-[#111111] cursor-pointer">← 上一题</button>
              <button id="surveyFinishBtn" type="button" class="mag-btn px-6 py-2.5 rounded-full bg-[#111111] text-white text-xs sm:text-sm font-semibold hover:bg-neutral-800 cursor-pointer">生成我的立场小票 →</button>
            </div>
          </div>
        `;
        return;
      }

      // Step 5: Final Monochrome Receipt Card + Local Poll Bars + Sync to Suggestions
      if (badge) badge.textContent = "完成";
      syncSceneFromDesignPicks();
      const idObj = SURVEY_DATA.identities.find(x => x.id === state.survey.identity) || SURVEY_DATA.identities[0];
      const picks = state.survey.designPicks || [];
      let stanceTitle = "软边界共建派";
      let stanceNote = "你既看重校内安全，也愿意用合规雨棚和平价接驳把灰色地带理顺。";
      if (state.survey.answers.q_forest === "strict") {
        stanceTitle = "安全秩序优先派";
        stanceNote = "你更看重校园静谧与安全底线，认为管理规矩必须先立清楚。";
      } else if (picks.includes("raingarden") && picks.includes("canal") && !picks.includes("relay")) {
        stanceTitle = "林地生态守护派";
        stanceNote = "你希望把车流挡在东侧外缘，把 2 公顷林地和北渠完整还给自然。";
      } else if (picks.includes("canopy") && picks.includes("relay")) {
        stanceTitle = "务实软边界派";
        stanceNote = "「东侧歇脚雨棚 + 平价双段接驳」正是本案回应三方痛点的核心组合。";
      }

      const voteTotals = SURVEY_DATA.designVotes.map(dv => ({
        id: dv.id,
        label: dv.label,
        count: dv.baseVotes + (Number(state.survey.localVotes[dv.id]) || 0),
        picked: picks.includes(dv.id)
      }));
      const maxVotes = Math.max(1, ...voteTotals.map(v => v.count));
      const serialNo = String(42 + Object.values(state.survey.localVotes).reduce((a, b) => a + (Number(b) || 0), 0)).padStart(3, "0");

      card.innerHTML = `
        <div class="receipt-card p-6 sm:p-7 space-y-5 survey-card-in">
          <div class="flex items-center justify-between gap-2 text-[11px] font-mono-num text-white/55">
            <span>DIGITAL OASIS · NO.${serialNo}</span>
            <span>${escapeHtml(idObj ? idObj.label : "校园访客")}</span>
          </div>

          <div>
            <h3 class="font-editorial text-2xl sm:text-3xl font-bold tracking-tight">${stanceTitle}</h3>
            <p class="mt-2 text-xs sm:text-sm text-white/75 leading-relaxed">${stanceNote}</p>
          </div>

          <div class="receipt-divider pt-4 space-y-3">
            <div class="flex items-center justify-between text-[11px] font-mono-num text-white/60">
              <span>当前方案支持度（含你的投票）</span>
              <span>已选 ${picks.length} 项</span>
            </div>
            <div class="space-y-2.5">
              ${voteTotals.map(v => {
                const pct = Math.round((v.count / maxVotes) * 100);
                return `
                  <div>
                    <div class="flex justify-between items-center text-xs mb-1">
                      <span class="${v.picked ? "text-white font-semibold" : "text-white/70"}">${v.picked ? "✓ " : ""}${escapeHtml(v.label)}</span>
                      <span class="font-mono-num text-white/70">${v.count} 票</span>
                    </div>
                    <div class="h-1.5 rounded-full bg-white/15 overflow-hidden">
                      <div class="meter-fill h-full rounded-full ${v.picked ? "bg-white" : "bg-white/45"}" style="width:${pct}%"></div>
                    </div>
                  </div>
                `;
              }).join("")}
            </div>
          </div>

          <div class="receipt-divider pt-4 flex flex-wrap items-center gap-2.5">
            <button id="surveySyncSugBtn" type="button" class="pressable px-5 py-2.5 rounded-full bg-white text-[#111111] text-xs font-semibold hover:bg-neutral-200 transition cursor-pointer">一键同步到建言献策 →</button>
            <button id="surveyAgainBtn" type="button" class="pressable px-5 py-2.5 rounded-full border border-white/25 text-white text-xs hover:bg-white/10 transition cursor-pointer">再测一次 ↺</button>
          </div>
        </div>
      `;
    }

    const SEED_SUG_IDS = new Set(["sug-1", "sug-2", "sug-3", "sug-4"]);

    function renderSuggestions() {
      const filtered = state.suggestions.filter(s => state.sugRoleFilter === "all" || s.role === state.sugRoleFilter);
      const list = document.getElementById("suggestionList");
      if (filtered.length === 0) {
        list.innerHTML = `<div class="glass-card rounded-2xl p-8 text-center text-sm text-[#71717a]">这一类暂时没有留言。</div>`;
        return;
      }

      list.innerHTML = filtered.map((s, i) => {
        const isReplyOpen = state.openReplyId === s.id;
        const isEditing = state.editingSugId === s.id;
        const canManage = s.isMine || !SEED_SUG_IDS.has(s.id);
        return `
          <article class="glass-card glass-hover rounded-2xl p-5 reveal" style="animation-delay:${i * 0.03}s">
            <div class="flex flex-wrap items-center justify-between gap-2 mb-2 text-xs">
              <div class="flex flex-wrap items-center gap-2">
                <span class="px-2 py-0.5 rounded bg-[#0f0f0f] text-white font-medium">${escapeHtml(s.role)}</span>
                <span class="px-2 py-0.5 rounded bg-black/5 text-[#525252]">${escapeHtml(s.topic)}</span>
                <span class="text-[#71717a]">${escapeHtml(s.author)} · <span class="font-mono-num">${escapeHtml(s.date)}</span></span>
              </div>
              ${canManage ? `
                <div class="flex items-center gap-2">
                  <button type="button" data-edit-sug="${s.id}" class="edit-sug-btn text-[11px] text-[#515154] hover:text-[#111111] cursor-pointer">${isEditing ? "取消编辑" : "编辑"}</button>
                  <button type="button" data-del-sug="${s.id}" class="del-sug-btn text-[11px] text-[#86868b] hover:text-[#111111] cursor-pointer">删除</button>
                </div>
              ` : ""}
            </div>

            ${isEditing ? `
              <form data-edit-sug-form="${s.id}" class="edit-sug-form space-y-2.5 mt-2">
                <div class="grid grid-cols-2 gap-2">
                  <select class="edit-sug-role px-2.5 py-1.5 rounded-lg bg-white border border-black/15 text-xs focus:outline-none focus:border-[#111111]">
                    ${["在校学生", "外卖骑手", "校园保安/物业", "教师/研究者", "其他访客"].map(r => `<option value="${r}" ${s.role === r ? "selected" : ""}>${r}</option>`).join("")}
                  </select>
                  <select class="edit-sug-topic px-2.5 py-1.5 rounded-lg bg-white border border-black/15 text-xs focus:outline-none focus:border-[#111111]">
                    ${["分级边界驿站", "校内双段接驳", "骑手歇脚设施", "安保与边界公约", "可行性质疑"].map(t => `<option value="${t}" ${s.topic === t ? "selected" : ""}>${t}</option>`).join("")}
                  </select>
                </div>
                <textarea rows="3" required class="edit-sug-content w-full px-3 py-2 rounded-lg bg-white border border-black/15 text-sm focus:outline-none focus:border-[#111111]">${escapeHtml(s.content)}</textarea>
                <div class="flex items-center gap-2">
                  <button type="submit" class="pressable px-4 py-1.5 rounded-full bg-[#111111] text-white text-xs font-medium hover:bg-neutral-800 cursor-pointer">保存修改</button>
                  <button type="button" data-cancel-edit-sug="${s.id}" class="cancel-edit-sug-btn pressable px-3.5 py-1.5 rounded-full bg-[#f2f2f5] text-[#424245] text-xs cursor-pointer">取消</button>
                </div>
              </form>
            ` : `
              <p class="text-sm text-[#27272a] leading-relaxed">${escapeHtml(s.content)}</p>
            `}

            <div class="mt-3.5 pt-2.5 border-t border-black/10 flex items-center justify-between text-xs">
              <button type="button" data-vote-id="${s.id}" class="vote-sug-btn px-2.5 py-1 rounded-md border transition cursor-pointer ${s.voted ? "bg-[#0f0f0f] text-white border-[#0f0f0f]" : "border-black/15 text-[#525252] hover:text-[#0f0f0f]"}">
                赞同 <span class="font-mono-num">${s.votes}</span>
              </button>
              <button type="button" data-reply-toggle="${s.id}" class="reply-toggle-btn text-[#525252] hover:text-[#0f0f0f] cursor-pointer">
                回复 (<span class="font-mono-num">${s.replies.length}</span>)
              </button>
            </div>

            ${s.replies.length > 0 ? `
              <div class="mt-3 space-y-2 pl-3 border-l border-black/15">
                ${s.replies.map(r => `
                  <div class="text-xs leading-relaxed">
                    <span class="font-semibold text-[#0f0f0f]">${escapeHtml(r.author)}</span>
                    <span class="text-[#71717a] ml-1">${escapeHtml(r.role)} · ${escapeHtml(r.date)}</span>
                    <p class="mt-0.5 text-[#3f3f46]">${escapeHtml(r.text)}</p>
                  </div>
                `).join("")}
              </div>
            ` : ""}

            ${isReplyOpen ? `
              <form data-reply-form="${s.id}" class="reply-form mt-3 flex gap-2">
                <input type="text" required placeholder="写一句回复..." class="reply-input flex-1 px-3 py-1.5 rounded-lg bg-white border border-black/15 text-xs focus:outline-none focus:border-[#0f0f0f]">
                <button type="submit" class="px-3.5 py-1.5 rounded-lg bg-[#0f0f0f] text-white text-xs cursor-pointer">发送</button>
              </form>
            ` : ""}
          </article>
        `;
      }).join("");
      updateCounts();
    }

    function initApp() {
      const today = new Date().toISOString().slice(0, 10);
      const logDateInput = document.getElementById("logDate");
      if (logDateInput) logDateInput.value = today;

      document.querySelectorAll("[data-tab]").forEach(btn => btn.addEventListener("click", () => switchTab(btn.dataset.tab)));
      document.querySelectorAll("[data-jump]").forEach(btn => btn.addEventListener("click", () => switchTab(btn.dataset.jump)));
      const brandHomeBtn = document.getElementById("brandHomeBtn");
      if (brandHomeBtn && brandHomeBtn.tagName !== "A") {
        brandHomeBtn.addEventListener("click", () => switchTab("overview"));
      }
      const menuBtn = document.getElementById("mobileMenuBtn");
      const mobileMenu = document.getElementById("mobileNav");
      if (menuBtn && mobileMenu) {
        menuBtn.addEventListener("click", () => {
          const isHidden = mobileMenu.classList.toggle("hidden");
          menuBtn.setAttribute("aria-expanded", String(!isHidden));
        });
      }

      document.getElementById("stageTabs").addEventListener("click", (e) => {
        const btn = e.target.closest(".stage-btn");
        if (!btn) return;
        state.activeStage = Number(btn.dataset.stage);
        renderStageDetail();
      });

      document.getElementById("stageDetailPanel").addEventListener("click", (e) => {
        const btn = e.target.closest(".jump-stage-btn");
        if (!btn) return;
        state.archiveStage = btn.dataset.jumpStage;
        document.querySelectorAll(".astage-btn").forEach(b => {
          const act = b.dataset.astage === state.archiveStage;
          b.className = "astage-btn px-2.5 py-1 rounded-md text-xs " + (act ? "font-semibold bg-[#0f0f0f] text-white" : "text-[#525252] bg-white/70 border border-black/10");
        });
        renderArchive();
        switchTab("archive");
      });

      document.getElementById("archiveSearchInput").addEventListener("input", (e) => { state.archiveQuery = e.target.value; renderArchive(); });
      document.getElementById("archiveTypeFilters").addEventListener("click", (e) => {
        const btn = e.target.closest(".atype-btn");
        if (!btn) return;
        state.archiveType = btn.dataset.type;
        document.querySelectorAll(".atype-btn").forEach(b => {
          const act = b.dataset.type === state.archiveType;
          b.className = "atype-btn px-3.5 py-2 rounded-full text-xs transition cursor-pointer " + (act ? "font-semibold bg-[#111111] text-white" : "font-medium bg-[#f2f2f5] text-[#424245] hover:bg-[#e8e8ed]");
        });
        renderArchive();
      });
      document.getElementById("archiveStageFilters").addEventListener("click", (e) => {
        const btn = e.target.closest(".astage-btn");
        if (!btn) return;
        state.archiveStage = btn.dataset.astage;
        document.querySelectorAll(".astage-btn").forEach(b => {
          const act = b.dataset.astage === state.archiveStage;
          b.className = "astage-btn px-3 py-1 rounded-full text-xs transition cursor-pointer " + (act ? "font-semibold bg-[#111111] text-white" : "text-[#424245] bg-[#f2f2f5] hover:bg-[#e8e8ed]");
        });
        renderArchive();
      });

      document.getElementById("archiveList").addEventListener("click", (e) => {
        const saveBtn = e.target.closest(".save-archive-btn");
        if (saveBtn) {
          const id = saveBtn.dataset.saveId;
          state.savedIds = state.savedIds.includes(id) ? state.savedIds.filter(x => x !== id) : [...state.savedIds, id];
          safeSave(STORAGE_KEYS.saved, state.savedIds);
          renderArchive();
          showToast(state.savedIds.includes(id) ? "已收藏" : "已取消");
          return;
        }
        const citeBtn = e.target.closest(".copy-cite-btn");
        if (citeBtn) {
          const item = ARCHIVE_DATA.find(x => x.id === citeBtn.dataset.citeId);
          if (item) copyText(`${item.citation} ${item.url}`, "已复制引文");
        }
      });

      document.getElementById("copySavedCitationsBtn").addEventListener("click", () => {
        const saved = ARCHIVE_DATA.filter(x => state.savedIds.includes(x.id));
        if (saved.length === 0) { showToast("请先收藏资料"); return; }
        copyText(saved.map((x, i) => `[${i + 1}] ${x.citation} ${x.url}`).join("\n"), `已复制 ${saved.length} 条引文`);
      });

      const logForm = document.getElementById("newLogForm");
      document.getElementById("toggleLogFormBtn").addEventListener("click", () => {
        logForm.classList.toggle("hidden");
        if (!logForm.classList.contains("hidden")) logForm.scrollIntoView({ behavior: "smooth", block: "nearest" });
      });
      document.getElementById("closeLogFormBtn").addEventListener("click", () => logForm.classList.add("hidden"));
      logForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const rawTags = (document.getElementById("logTags").value || "").split(/[,，、\s]+/).map(s => s.replace(/^#/, "").trim()).filter(Boolean);
        state.fieldLogs.unshift({
          id: "log-" + Date.now(),
          date: document.getElementById("logDate").value || today,
          weather: (document.getElementById("logWeather").value || "").trim(),
          category: document.getElementById("logCategory").value,
          location: document.getElementById("logLocation").value.trim(),
          title: document.getElementById("logTitle").value.trim(),
          quote: (document.getElementById("logQuote").value || "").trim(),
          tags: rawTags,
          content: document.getElementById("logContent").value.trim(),
          reflection: document.getElementById("logReflection").value.trim(),
          isBaseline: false
        });
        safeSave(STORAGE_KEYS.logs, state.fieldLogs);
        logForm.reset();
        document.getElementById("logDate").value = today;
        logForm.classList.add("hidden");
        renderFieldLogs();
        showToast("已保存到社会学田野档案");
      });

      document.getElementById("logFilterBar").addEventListener("click", (e) => {
        const btn = e.target.closest(".lcat-btn");
        if (!btn) return;
        state.logFilter = btn.dataset.lcat;
        document.querySelectorAll(".lcat-btn").forEach(b => {
          const act = b.dataset.lcat === state.logFilter;
          b.className = "lcat-btn px-3 py-1.5 rounded-lg text-xs cursor-pointer " + (act ? "font-semibold bg-[#0f0f0f] text-white" : "bg-white/70 border border-black/10 text-[#525252]");
        });
        renderFieldLogs();
      });

      const logSearchInput = document.getElementById("logSearchInput");
      if (logSearchInput) {
        logSearchInput.addEventListener("input", (e) => {
          state.logQuery = e.target.value;
          renderFieldLogs();
        });
      }

      document.getElementById("fieldLogList").addEventListener("click", (e) => {
        const tagBtn = e.target.closest(".log-tag-chip");
        if (tagBtn && logSearchInput) {
          const t = tagBtn.dataset.logTag || "";
          state.logQuery = state.logQuery === t ? "" : t;
          logSearchInput.value = state.logQuery;
          renderFieldLogs();
          return;
        }
        const delBtn = e.target.closest(".del-log-btn");
        if (!delBtn) return;
        state.fieldLogs = state.fieldLogs.filter(x => x.id !== delBtn.dataset.delLog);
        safeSave(STORAGE_KEYS.logs, state.fieldLogs);
        renderFieldLogs();
        showToast("已删除手记");
      });

      document.getElementById("exportLogsMdBtn").addEventListener("click", () => {
        const md = "# 《数字园》社会学田野观察手记\n\n" + state.fieldLogs.map(l =>
          `## ${l.date}${l.weather ? `（${l.weather}）` : ""}｜[${l.category}] ${l.title}\n- 地点：${l.location}\n${l.quote ? `> ${l.quote}\n` : ""}- 观察：${l.content}\n${l.reflection ? `- 社会学反思 / 启发：${l.reflection}\n` : ""}${(l.tags && l.tags.length) ? `- 概念标签：${l.tags.map(t => "#" + t).join(" ")}\n` : ""}`
        ).join("\n");
        downloadMarkdown("数字园_社会学田野手记.md", md);
      });

      const exportJsonBtn = document.getElementById("exportLogsJsonBtn");
      const importJsonBtn = document.getElementById("importLogsJsonBtn");
      const importJsonInput = document.getElementById("importLogsJsonInput");
      if (exportJsonBtn) {
        exportJsonBtn.addEventListener("click", () => {
          const blob = new Blob([JSON.stringify(state.fieldLogs, null, 2)], { type: "application/json;charset=utf-8" });
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url; a.download = "数字园_田野手记备份_" + today + ".json";
          document.body.appendChild(a); a.click(); a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
          showToast("已导出 JSON 备份文件");
        });
      }
      if (importJsonBtn && importJsonInput) {
        importJsonBtn.addEventListener("click", () => importJsonInput.click());
        importJsonInput.addEventListener("change", (e) => {
          const file = e.target.files && e.target.files[0];
          if (!file) return;
          const reader = new FileReader();
          reader.onload = () => {
            try {
              const parsed = JSON.parse(String(reader.result || "[]"));
              if (!Array.isArray(parsed)) throw new Error("invalid");
              const existingIds = new Set(state.fieldLogs.map(x => x.id));
              const merged = [...parsed.filter(x => x && x.title && !existingIds.has(x.id)), ...state.fieldLogs];
              state.fieldLogs = merged;
              safeSave(STORAGE_KEYS.logs, state.fieldLogs);
              renderFieldLogs();
              showToast(`已导入备份，当前共 ${merged.length} 条手记`);
            } catch (err) {
              showToast("备份文件格式无效，请选择导出的 JSON 文件");
            }
            importJsonInput.value = "";
          };
          reader.readAsText(file, "utf-8");
        });
      }

      // ==================== 24-HOUR BOUNDARY RHYTHM SCRUBBER ====================
      const RHYTHM_DATA = window.RHYTHM_DATA || [];

      let rhythmIdx = 1, rhythmTimer = null;
      const rSlider = document.getElementById("rhythmSlider");
      const rPlayBtn = document.getElementById("rhythmPlayBtn");

      function renderRhythm(idx) {
        rhythmIdx = idx;
        const d = RHYTHM_DATA[idx];
        if (!d) return;
        if (rSlider) rSlider.value = String(idx);
        document.querySelectorAll(".rhythm-pill").forEach(p => {
          const act = Number(p.dataset.ridx) === idx;
          p.className = "rhythm-pill px-2 py-1.5 rounded-full text-[11px] font-mono-num transition cursor-pointer " +
            (act ? "bg-[#111111] text-white font-semibold shadow-sm" : "bg-[#f2f2f5] text-[#424245] hover:bg-[#e8e8ed]");
        });
        const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
        const setW = (id, v) => { const el = document.getElementById(id); if (el) el.style.width = v + "%"; };
        setTxt("rhythmTimeTag", d.time);
        setTxt("rhythmRoleTag", d.role);
        setTxt("rhythmTitle", d.title);
        setTxt("rhythmDesc", d.desc);
        setTxt("rhythmQuote", d.quote);
        setTxt("rhythmValAlgo", d.algo + "%"); setW("rhythmBarAlgo", d.algo);
        setTxt("rhythmValFriction", d.friction + "%"); setW("rhythmBarFriction", d.friction);
        setTxt("rhythmValShelter", d.shelter + "%"); setW("rhythmBarShelter", d.shelter);
        setTxt("rhythmConcept", d.concept);
      }

      if (rSlider) {
        rSlider.addEventListener("input", (e) => {
          if (rhythmTimer) { clearInterval(rhythmTimer); rhythmTimer = null; if (rPlayBtn) rPlayBtn.textContent = "▶ 播放一天"; }
          renderRhythm(Number(e.target.value));
        });
      }
      document.querySelectorAll(".rhythm-pill").forEach(btn => {
        btn.addEventListener("click", () => {
          if (rhythmTimer) { clearInterval(rhythmTimer); rhythmTimer = null; if (rPlayBtn) rPlayBtn.textContent = "▶ 播放一天"; }
          renderRhythm(Number(btn.dataset.ridx));
        });
      });
      if (rPlayBtn) {
        rPlayBtn.addEventListener("click", () => {
          if (rhythmTimer) {
            clearInterval(rhythmTimer); rhythmTimer = null;
            rPlayBtn.textContent = "▶ 播放一天";
          } else {
            rPlayBtn.textContent = "⏸ 暂停";
            rhythmTimer = setInterval(() => {
              renderRhythm((rhythmIdx + 1) % RHYTHM_DATA.length);
            }, 2600);
          }
        });
      }
      renderRhythm(1);

      // ==================== ONE-QUESTION SURVEY EVENTS ====================
      function resetSurvey() {
        state.survey.step = 0;
        state.survey.identity = null;
        state.survey.answers = {};
        state.survey.designPicks = ["canopy", "relay"];
        state.survey.transitioning = false;
        renderSurvey();
      }

      const surveyResetBtn = document.getElementById("surveyResetBtn");
      if (surveyResetBtn) surveyResetBtn.addEventListener("click", resetSurvey);

      const surveyCard = document.getElementById("surveyStageCard");
      if (surveyCard) {
        surveyCard.addEventListener("click", (e) => {
          const idBtn = e.target.closest("[data-survey-id]");
          if (idBtn && !state.survey.transitioning) {
            state.survey.identity = idBtn.dataset.surveyId;
            idBtn.classList.add("is-selected");
            const idObj = SURVEY_DATA.identities.find(x => x.id === state.survey.identity);
            updateSurveyScene({ wall: "gray", rider: "rush", alert: true }, `已切换为「${idObj ? idObj.label : "访客"}」视角，开始第 1 题…`);
            state.survey.transitioning = true;
            setTimeout(() => {
              state.survey.step = 1;
              state.survey.transitioning = false;
              renderSurvey();
            }, 240);
            return;
          }

          const optBtn = e.target.closest("[data-survey-opt]");
          if (optBtn && !state.survey.transitioning) {
            const qId = optBtn.dataset.surveyQ;
            const optId = optBtn.dataset.surveyOpt;
            state.survey.answers[qId] = optId;
            optBtn.classList.add("is-selected");
            const qObj = SURVEY_DATA.questions.find(x => x.id === qId);
            const chosen = qObj && qObj.options.find(x => x.id === optId);
            if (chosen && chosen.scene) updateSurveyScene(chosen.scene, chosen.caption);
            state.survey.transitioning = true;
            setTimeout(() => {
              state.survey.step += 1;
              state.survey.transitioning = false;
              renderSurvey();
            }, 280);
            return;
          }

          const voteBtn = e.target.closest("[data-survey-vote]");
          if (voteBtn) {
            const vId = voteBtn.dataset.surveyVote;
            const has = state.survey.designPicks.includes(vId);
            state.survey.designPicks = has
              ? state.survey.designPicks.filter(x => x !== vId)
              : [...state.survey.designPicks, vId];
            renderSurvey();
            return;
          }

          if (e.target.closest("#surveyBackBtn")) {
            state.survey.step = Math.max(0, state.survey.step - 1);
            renderSurvey();
            return;
          }

          if (e.target.closest("#surveyFinishBtn")) {
            state.survey.designPicks.forEach(id => {
              state.survey.localVotes[id] = (Number(state.survey.localVotes[id]) || 0) + 1;
            });
            safeSave(STORAGE_KEYS.surveyVotes, state.survey.localVotes);
            state.survey.step = 5;
            renderSurvey();
            showToast("已生成你的边界立场小票");
            return;
          }

          if (e.target.closest("#surveyAgainBtn")) {
            resetSurvey();
            return;
          }

          if (e.target.closest("#surveySyncSugBtn")) {
            const roleMap = { student: "在校学生", rider: "外卖骑手", security: "校园保安/物业", visitor: "其他访客" };
            const pickedLabels = SURVEY_DATA.designVotes
              .filter(dv => state.survey.designPicks.includes(dv.id))
              .map(dv => dv.label);
            const text = `【互动问卷同步】我最支持优先落地：${pickedLabels.length ? pickedLabels.join(" + ") : "先试点观察"}。`;
            state.suggestions.unshift({
              id: "sug-" + Date.now(),
              role: roleMap[state.survey.identity] || "其他访客",
              topic: "分级边界驿站",
              author: "问卷参与者",
              date: today,
              content: text,
              votes: 1,
              voted: true,
              isMine: true,
              replies: []
            });
            safeSave(STORAGE_KEYS.sugs, state.suggestions);
            renderSuggestions();
            switchTab("suggestions");
            showToast("已一键同步到建言献策");
          }
        });
      }

      document.getElementById("suggestionForm").addEventListener("submit", (e) => {
        e.preventDefault();
        const content = document.getElementById("sugContent").value.trim();
        if (!content) return;
        state.suggestions.unshift({
          id: "sug-" + Date.now(),
          role: document.getElementById("sugRole").value,
          topic: document.getElementById("sugTopic").value,
          author: document.getElementById("sugAuthor").value.trim() || "匿名",
          date: today,
          content,
          votes: 1,
          voted: true,
          isMine: true,
          replies: []
        });
        safeSave(STORAGE_KEYS.sugs, state.suggestions);
        e.target.reset();
        renderSuggestions();
        showToast("已发布");
      });

      document.getElementById("sugFilterBar").addEventListener("click", (e) => {
        const btn = e.target.closest(".srole-btn");
        if (!btn) return;
        state.sugRoleFilter = btn.dataset.srole;
        document.querySelectorAll(".srole-btn").forEach(b => {
          const act = b.dataset.srole === state.sugRoleFilter;
          b.className = "srole-btn px-3 py-1.5 rounded-lg text-xs " + (act ? "font-semibold bg-[#0f0f0f] text-white" : "bg-white/70 border border-black/10 text-[#525252]");
        });
        renderSuggestions();
      });

      document.getElementById("suggestionList").addEventListener("click", (e) => {
        const editBtn = e.target.closest(".edit-sug-btn");
        if (editBtn) {
          const id = editBtn.dataset.editSug;
          state.editingSugId = state.editingSugId === id ? null : id;
          renderSuggestions();
          return;
        }
        const cancelEditBtn = e.target.closest(".cancel-edit-sug-btn");
        if (cancelEditBtn) {
          state.editingSugId = null;
          renderSuggestions();
          return;
        }
        const delBtn = e.target.closest(".del-sug-btn");
        if (delBtn) {
          const id = delBtn.dataset.delSug;
          state.suggestions = state.suggestions.filter(x => x.id !== id);
          if (state.editingSugId === id) state.editingSugId = null;
          safeSave(STORAGE_KEYS.sugs, state.suggestions);
          renderSuggestions();
          showToast("已删除建言");
          return;
        }
        const voteBtn = e.target.closest(".vote-sug-btn");
        if (voteBtn) {
          const item = state.suggestions.find(x => x.id === voteBtn.dataset.voteId);
          if (item) { item.voted = !item.voted; item.votes += item.voted ? 1 : -1; safeSave(STORAGE_KEYS.sugs, state.suggestions); renderSuggestions(); }
          return;
        }
        const replyBtn = e.target.closest(".reply-toggle-btn");
        if (replyBtn) {
          state.openReplyId = state.openReplyId === replyBtn.dataset.replyToggle ? null : replyBtn.dataset.replyToggle;
          renderSuggestions();
        }
      });

      document.getElementById("suggestionList").addEventListener("submit", (e) => {
        const editForm = e.target.closest(".edit-sug-form");
        if (editForm) {
          e.preventDefault();
          const id = editForm.dataset.editSugForm;
          const item = state.suggestions.find(x => x.id === id);
          const nextContent = editForm.querySelector(".edit-sug-content").value.trim();
          if (item && nextContent) {
            item.role = editForm.querySelector(".edit-sug-role").value;
            item.topic = editForm.querySelector(".edit-sug-topic").value;
            item.content = nextContent;
            state.editingSugId = null;
            safeSave(STORAGE_KEYS.sugs, state.suggestions);
            renderSuggestions();
            showToast("已更新建言");
          }
          return;
        }
        const form = e.target.closest(".reply-form");
        if (!form) return;
        e.preventDefault();
        const text = form.querySelector(".reply-input").value.trim();
        if (!text) return;
        const item = state.suggestions.find(x => x.id === form.dataset.replyForm);
        if (item) {
          item.replies.push({ author: "访客", role: "回复", text, date: today });
          safeSave(STORAGE_KEYS.sugs, state.suggestions);
          state.openReplyId = null;
          renderSuggestions();
          showToast("已回复");
        }
      });

      document.getElementById("exportSugsMdBtn").addEventListener("click", () => {
        const md = "# 《数字园》公众建言\n\n" + state.suggestions.map(s =>
          `## [${s.role}] ${s.topic}（赞同 ${s.votes}）\n- ${s.author} · ${s.date}\n- ${s.content}\n`
        ).join("\n");
        downloadMarkdown("数字园_公众建言.md", md);
      });

      renderStageDetail();
      renderArchive();
      renderFieldLogs();
      renderSurvey();
      initSurveyDiagramCanvas();
      renderSuggestions();
      initBoundaryCanvas();
      initMicroInteractions();
      requestAnimationFrame(updateNavGlide);
      window.addEventListener("resize", updateNavGlide);
    }


  function initPortfolioDrawer() {
    const cfg = window.PORTFOLIO_CONFIG;
    const openBtn = document.getElementById("openPortfolioBtn");
    const closeBtn = document.getElementById("closePortfolioBtn");
    const backdrop = document.getElementById("portfolioDrawerBackdrop");
    const listEl = document.getElementById("portfolioProjectList");
    const statementEl = document.getElementById("portfolioAuthorStatement");
    if (!cfg || !backdrop || !listEl) return;

    if (statementEl && cfg.author) {
      statementEl.textContent = cfg.author.statement;
    }

    listEl.innerHTML = (cfg.projects || []).map(p => {
      const isCurrent = p.id === cfg.currentProjectId;
      const isReady = Boolean(p.url);
      const tagHtml = (p.tags || []).map(t => `<span class="px-2 py-0.5 rounded-full bg-black/5 text-[10px] font-mono-num text-[#525252]">${escapeHtml(t)}</span>`).join("");
      const inner = `
        <div class="flex items-center justify-between text-[11px] font-mono-num text-[#71717a]">
          <span>FOLIO ${escapeHtml(p.folio)} · ${escapeHtml(p.year)}</span>
          <span class="${isCurrent ? "px-2 py-0.5 rounded-full bg-[#0f0f0f] text-white text-[10px]" : "text-[#71717a]"}">${escapeHtml(p.status)}</span>
        </div>
        <div class="mt-2 font-editorial text-base font-bold text-[#0f0f0f]">${escapeHtml(p.title)}</div>
        <p class="mt-1 text-xs text-[#525252] leading-relaxed">${escapeHtml(p.subtitle)}</p>
        <div class="mt-2.5 flex flex-wrap gap-1.5">${tagHtml}</div>
      `;
      if (isCurrent) {
        return `<div class="rounded-xl border border-[#0f0f0f] bg-white p-4 shadow-sm">${inner}</div>`;
      }
      if (isReady) {
        return `<a href="${escapeHtml(p.url)}" class="block rounded-xl border border-black/10 bg-white/75 hover:bg-white hover:border-black/35 p-4 transition">${inner}</a>`;
      }
      return `<div class="rounded-xl border border-dashed border-black/15 bg-white/45 p-4 opacity-80">${inner}</div>`;
    }).join("");

    const open = () => {
      const mobileNav = document.getElementById("mobileNav");
      if (mobileNav) mobileNav.classList.add("hidden");
      backdrop.classList.remove("is-closed");
    };
    const close = () => backdrop.classList.add("is-closed");
    if (openBtn) openBtn.addEventListener("click", open);
    const mobilePortfolioBtn = document.getElementById("mobilePortfolioBtn");
    if (mobilePortfolioBtn) mobilePortfolioBtn.addEventListener("click", open);
    if (closeBtn) closeBtn.addEventListener("click", close);
    backdrop.addEventListener("click", (e) => { if (e.target === backdrop) close(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !backdrop.classList.contains("is-closed")) close(); });
  }

  // ==================== APPLE SPOTLIGHT GLOBAL QUICK SEARCH (Cmd+K) ====================
  function initQuickSearch() {
    const backdrop = document.getElementById("quickSearchBackdrop");
    const input = document.getElementById("quickSearchInput");
    const resultsEl = document.getElementById("quickSearchResults");
    const openBtn = document.getElementById("openSearchBtn");
    const mobileOpenBtn = document.getElementById("mobileSearchBtn");
    const closeBtn = document.getElementById("closeSearchBtn");
    if (!backdrop || !input || !resultsEl) return;

    let items = [], activeIdx = 0, returnFocus = null;
    const background = Array.from(document.querySelectorAll("body > header, body > main, body > footer, #mobileBottomNav, #backToTopBtn"));
    let priorBackground = [];

    function buildIndex(query) {
      const q = (query || "").trim().toLowerCase();
      const out = [];

      const navEntries = [
        { kind: "页面", title: "研究总览 · 核心问题与 24 小时围墙", sub: "首页", action: () => switchTab("overview") },
        { kind: "页面", title: "校园自由地图与田野观察手记", sub: "3D 折纸 · 卫星底图 · 田野档案", action: () => switchTab("fieldlog") },
        { kind: "页面", title: `论文与媒体资料库（${ARCHIVE_DATA.length} 篇原文）`, sub: "实证资料检索与引文复制", action: () => switchTab("archive") },
        { kind: "页面", title: "1 分钟三方博弈推演与策略沙盘", sub: "骑手 · 保安 · 学生视角", action: () => switchTab("interactive") },
        { kind: "页面", title: "公众建言与议题讨论", sub: "留下你的观点", action: () => switchTab("suggestions") }
      ];
      navEntries.forEach(e => {
        if (!q || (e.title + " " + e.sub).toLowerCase().includes(q)) out.push(e);
      });

      const layers = window.FM_LAYERS || {};
      Object.keys(layers).forEach(lk => {
        const layer = layers[lk];
        if (!layer || !Array.isArray(layer.pins)) return;
        layer.pins.forEach(pin => {
          const hay = (pin.title + " " + pin.loc + " " + pin.summary + " " + layer.label).toLowerCase();
          if (q && hay.includes(q)) {
            out.push({
              kind: "地图点位",
              title: pin.title,
              sub: `${layer.label} · ${pin.loc}`,
              action: () => {
                switchTab("fieldlog");
                setTimeout(() => {
                  const lb = document.querySelector(`.fm-layer-btn[data-fmlayer="${lk}"]`);
                  if (lb) lb.click();
                  setTimeout(() => {
                    const pinBtn = document.querySelector(`#fm-pins-layer .fm-pin[aria-label="${pin.title}"]`);
                    if (pinBtn) pinBtn.click();
                  }, 60);
                }, 60);
              }
            });
          }
        });
      });

      ARCHIVE_DATA.forEach(a => {
        const hay = (a.title + " " + a.source + " " + a.summary + " " + a.stage).toLowerCase();
        if (q && hay.includes(q)) {
          out.push({
            kind: a.type === "paper" ? "论文" : "报道",
            title: a.title,
            sub: `${a.source} · ${a.year}`,
            action: () => {
              state.archiveQuery = a.title.slice(0, 8);
              const si = document.getElementById("archiveSearchInput");
              if (si) si.value = state.archiveQuery;
              renderArchive();
              switchTab("archive");
            }
          });
        }
      });

      state.fieldLogs.forEach(l => {
        const hay = (l.title + " " + l.content + " " + (l.quote || "") + " " + (l.tags || []).join(" ")).toLowerCase();
        if (q && hay.includes(q)) {
          out.push({
            kind: "田野手记",
            title: l.title,
            sub: `${l.date} · ${l.location}`,
            action: () => {
              state.logQuery = l.title.slice(0, 6);
              const lsi = document.getElementById("logSearchInput");
              if (lsi) lsi.value = state.logQuery;
              renderFieldLogs();
              switchTab("fieldlog");
            }
          });
        }
      });

      return out.slice(0, 10);
    }

    function renderResults() {
      if (!items.length) {
        resultsEl.innerHTML = `<div class="py-8 text-center text-xs text-[#86868b]">没有找到匹配内容，试试“孙萍”、“雨水花园”或“双面柜”</div>`;
        return;
      }
      resultsEl.innerHTML = items.map((it, i) => `
        <button type="button" data-qs-idx="${i}" class="w-full text-left px-3.5 py-2.5 rounded-xl flex items-center justify-between gap-3 transition cursor-pointer ${i === activeIdx ? "bg-[#111111] text-white" : "hover:bg-[#f5f5f7] text-[#111111]"}">
          <div class="min-w-0">
            <div class="text-xs sm:text-[13px] font-medium truncate">${escapeHtml(it.title)}</div>
            <div class="text-[11px] truncate ${i === activeIdx ? "text-white/65" : "text-[#86868b]"}">${escapeHtml(it.sub)}</div>
          </div>
          <span class="shrink-0 text-[10px] font-mono-num px-2 py-0.5 rounded-full ${i === activeIdx ? "bg-white/15 text-white" : "bg-[#f2f2f5] text-[#424245]"}">${escapeHtml(it.kind)}</span>
        </button>
      `).join("");
    }

    function openSearch() {
      if (!backdrop.classList.contains("is-closed")) return;
      returnFocus = document.activeElement;
      priorBackground = background.map(el => el.inert);
      background.forEach(el => { el.inert = true; });
      backdrop.inert = false;
      backdrop.removeAttribute("aria-hidden");
      backdrop.classList.remove("is-closed");
      input.value = "";
      activeIdx = 0;
      items = buildIndex("");
      renderResults();
      input.focus({ preventScroll: true });
    }

    function closeSearch() {
      if (backdrop.classList.contains("is-closed")) return;
      background.forEach((el, i) => { el.inert = Boolean(priorBackground[i]); });
      if (returnFocus && returnFocus.isConnected && typeof returnFocus.focus === "function") returnFocus.focus({ preventScroll: true });
      backdrop.classList.add("is-closed");
      backdrop.inert = true;
      backdrop.setAttribute("aria-hidden","true");
      returnFocus = null;
    }

    function runItem(idx) {
      const target = items[idx];
      if (!target) return;
      closeSearch();
      target.action();
    }

    if (openBtn) openBtn.addEventListener("click", openSearch);
    if (mobileOpenBtn) mobileOpenBtn.addEventListener("click", openSearch);
    if (closeBtn) closeBtn.addEventListener("click", closeSearch);
    backdrop.addEventListener("click", (e) => { if (e.target === backdrop) closeSearch(); });

    input.addEventListener("input", () => {
      activeIdx = 0;
      items = buildIndex(input.value);
      renderResults();
    });

    resultsEl.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-qs-idx]");
      if (btn) runItem(Number(btn.dataset.qsIdx));
    });

    document.addEventListener("keydown", (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (backdrop.classList.contains("is-closed")) openSearch(); else closeSearch();
        return;
      }
      if (backdrop.classList.contains("is-closed")) return;
      if (e.key === "Escape") { e.preventDefault(); closeSearch(); }
      else if (e.key === "Tab") {
        const controls = [input, closeBtn, ...resultsEl.querySelectorAll("button")].filter(Boolean);
        const chosen = controls.indexOf(document.activeElement);
        const next = e.shiftKey ? (chosen <= 0 ? controls.length - 1 : chosen - 1) : (chosen + 1) % controls.length;
        e.preventDefault(); controls[next]?.focus();
      }
      else if (e.key === "ArrowDown") { e.preventDefault(); activeIdx = (activeIdx + 1) % Math.max(1, items.length); renderResults(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); activeIdx = (activeIdx - 1 + Math.max(1, items.length)) % Math.max(1, items.length); renderResults(); }
      else if (e.key === "Enter" && document.activeElement === input) { e.preventDefault(); runItem(activeIdx); }
    });
  }

  function initShareAndArchiveReset() {
    const shareModal = document.getElementById("shareModal");
    const shareFolio = document.getElementById("shareFolio");
    const shareQrBox = document.getElementById("shareQrBox");
    const shareUrlText = document.getElementById("shareUrlText");
    const closeShareBtn = document.getElementById("closeShareBtn");
    const copyUrlBtn = document.getElementById("copyUrlBtn");
    const downloadQrBtn = document.getElementById("downloadQrBtn");
    const shareBtn = document.getElementById("sharePageBtn");
    const mobileShareBtn = document.getElementById("mobileShareBtn");
    const shareUrl = "https://liuzkk1219-ctrl.github.io/shuziyuan-boundary-archive/";
    let shareReturnFocus = null;

    function syncShareStockUI(stock) {
      const isDark = stock === "dark";
      if (shareFolio) {
        shareFolio.classList.toggle("stock-dark", isDark);
        shareFolio.classList.toggle("stock-light", !isDark);
      }
      document.querySelectorAll("#shareModal .share-theme-btn[data-card-theme]").forEach(btn => {
        const act = btn.dataset.cardTheme === (isDark ? "dark" : "light");
        btn.classList.toggle("active", act);
        btn.setAttribute("aria-selected", String(act));
      });
    }

    window.__syncArchiveShareStock = syncShareStockUI;

    if (shareUrlText) shareUrlText.textContent = shareUrl;
    if (shareQrBox && window.QRMini) {
      shareQrBox.innerHTML = window.QRMini.toSvg(shareUrl, {
        size: 164,
        margin: 3,
        fg: "#1d1d1f",
        bg: "#ffffff"
      });
    }

    syncShareStockUI(document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light");

    document.querySelectorAll("#shareModal .share-theme-btn[data-card-theme]").forEach(btn => {
      btn.addEventListener("click", () => syncShareStockUI(btn.dataset.cardTheme));
    });

    if (shareFolio) {
      const toggleFold = () => shareFolio.classList.toggle("is-open");
      shareFolio.addEventListener("click", toggleFold);
      shareFolio.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          toggleFold();
        }
      });
    }

    function openShareModal() {
      if (!shareModal) {
        copyText(shareUrl, "已复制当前页面链接");
        return;
      }
      shareReturnFocus = document.activeElement;
      if (shareFolio) shareFolio.classList.add("is-open");
      syncShareStockUI(document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light");
      shareModal.inert = false;
      shareModal.setAttribute("aria-hidden", "false");
      shareModal.classList.remove("is-closed");
      document.body.classList.add("is-modal-open");
    }

    function closeShareModal() {
      if (!shareModal || shareModal.classList.contains("is-closed")) return;
      shareModal.classList.add("is-closed");
      shareModal.inert = true;
      shareModal.setAttribute("aria-hidden", "true");
      document.body.classList.remove("is-modal-open");
      if (shareReturnFocus && shareReturnFocus.isConnected && typeof shareReturnFocus.focus === "function") {
        try { shareReturnFocus.focus({ preventScroll: true }); } catch (_) {}
      }
      shareReturnFocus = null;
    }

    window.__openArchiveShareModal = openShareModal;
    window.__closeArchiveShareModal = closeShareModal;

    if (shareBtn) shareBtn.addEventListener("click", openShareModal);
    if (mobileShareBtn) mobileShareBtn.addEventListener("click", () => {
      const mobileNav = document.getElementById("mobileNav");
      if (mobileNav) mobileNav.classList.add("hidden");
      document.getElementById("mobileMenuBtn")?.setAttribute("aria-expanded", "false");
      openShareModal();
    });
    if (closeShareBtn) closeShareBtn.addEventListener("click", closeShareModal);
    if (shareModal) {
      shareModal.addEventListener("click", (e) => {
        if (e.target === shareModal) closeShareModal();
      });
    }
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && shareModal && !shareModal.classList.contains("is-closed")) {
        e.preventDefault();
        closeShareModal();
      }
    });

    if (copyUrlBtn) {
      copyUrlBtn.addEventListener("click", () => copyText(shareUrl, "展厅链接已复制"));
    }

    if (downloadQrBtn && window.QRMini) {
      downloadQrBtn.addEventListener("click", () => {
        const triggerDl = (href, filename) => {
          const a = document.createElement("a");
          a.href = href;
          a.download = filename;
          document.body.appendChild(a);
          a.click();
          a.remove();
        };
        const svgStr = window.QRMini.toSvg(shareUrl, {
          size: 720,
          margin: 4,
          fg: "#1d1d1f",
          bg: "#ffffff"
        });
        const img = new Image();
        img.onload = () => {
          try {
            const canvas = document.createElement("canvas");
            canvas.width = 720;
            canvas.height = 720;
            const ctx = canvas.getContext("2d");
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, 720, 720);
            ctx.drawImage(img, 0, 0, 720, 720);
            triggerDl(canvas.toDataURL("image/png"), "shuziyuan-boundary-archive-qr.png");
            showToast("高清二维码 PNG 已保存");
          } catch (_) {
            triggerDl(window.QRMini.toDataUrl(shareUrl, { size: 720, margin: 4 }), "shuziyuan-boundary-archive-qr.svg");
            showToast("矢量二维码 SVG 已保存");
          }
        };
        img.onerror = () => {
          triggerDl(window.QRMini.toDataUrl(shareUrl, { size: 720, margin: 4 }), "shuziyuan-boundary-archive-qr.svg");
          showToast("矢量二维码 SVG 已保存");
        };
        img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svgStr);
      });
    }

    const resetBtn = document.getElementById("archiveResetBtn");
    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        state.archiveQuery = "";
        state.archiveType = "all";
        state.archiveStage = "all";
        const si = document.getElementById("archiveSearchInput");
        if (si) si.value = "";
        document.querySelectorAll(".atype-btn").forEach(b => {
          const act = b.dataset.type === "all";
          b.className = "atype-btn px-3.5 py-2 rounded-full text-xs cursor-pointer " + (act ? "font-semibold bg-[#111111] text-white" : "font-medium bg-[#f2f2f5] text-[#424245] hover:bg-[#e8e8ed]");
        });
        document.querySelectorAll(".astage-btn").forEach(b => {
          const act = b.dataset.astage === "all";
          b.className = "astage-btn px-3 py-1 rounded-full text-xs cursor-pointer " + (act ? "font-semibold bg-[#111111] text-white" : "text-[#424245] bg-[#f2f2f5] hover:bg-[#e8e8ed]");
        });
        renderArchive();
        showToast("已清除所有筛选");
      });
    }
  }

  function initArchiveThemeAndShell() {
    const toggle = () => {
      if (window.KShell) window.KShell.toggleTheme();
      else {
        const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
        if (next === "dark") document.documentElement.setAttribute("data-theme", "dark");
        else document.documentElement.removeAttribute("data-theme");
        try { localStorage.setItem("k_gallery_theme", next); } catch (_) {}
      }
      if (typeof window.__syncArchiveShareStock === "function") {
        window.__syncArchiveShareStock(document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light");
      }
    };
    document.getElementById("themeToggleBtn")?.addEventListener("click", toggle);
    document.getElementById("mobileThemeBtn")?.addEventListener("click", toggle);

    if (window.KShell) {
      window.KShell.init({
        siteId: "shuziyuan",
        logoSrc: "./assets/logo-k.svg",
        searchPlaceholder: "搜索资料、点位或田野手记…",
        sectionGroupTitle: "数字园 · 边界档案",
        getSections: () => [
          { id: "overview", label: "研究总览", meta: "01" },
          { id: "fieldlog", label: "地图与调研", meta: String(document.getElementById("navLogCount")?.textContent || "") },
          { id: "archive", label: "文献与媒体", meta: String(document.getElementById("navArchiveCount")?.textContent || "26") },
          { id: "interactive", label: "互动问卷", meta: "04" },
          { id: "suggestions", label: "建言献策", meta: String(document.getElementById("navSugCount")?.textContent || "") }
        ],
        getActiveSection: () => state.activeTab,
        onSelectSection: (id) => switchTab(id),
        onSearch: () => document.getElementById("openSearchBtn")?.click(),
        onShare: () => {
          if (typeof window.__openArchiveShareModal === "function") window.__openArchiveShareModal();
          else document.getElementById("sharePageBtn")?.click();
        },
        onToggleTheme: toggle,
        sheets: [
          { backdrop: "#quickSearchBackdrop", box: "#quickSearchBox", onClose: () => document.getElementById("closeSearchBtn")?.click() },
          { backdrop: "#shareModal", box: "#shareModalBox", onClose: () => { if (typeof window.__closeArchiveShareModal === "function") window.__closeArchiveShareModal(); } }
        ]
      });
    }
    window.addEventListener("pageshow", () => {
      document.body.classList.remove("is-leaving");
      requestAnimationFrame(updateNavGlide);
    });
  }

  window.__appState = state;
  window.showToast = showToast;

  function boot() {
    initApp();
    initPortfolioDrawer();
    initQuickSearch();
    initShareAndArchiveReset();
    initArchiveThemeAndShell();
    if (typeof window.initFoldableCampusMap === "function") {
      window.initFoldableCampusMap();
    }
    const initHash = (window.location.hash || "").replace(/^#/, "");
    if (VALID_TABS.includes(initHash) && initHash !== "overview") {
      switchTab(initHash, { fromHash: true, noScroll: true });
    }
    requestAnimationFrame(updateNavGlide);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => requestAnimationFrame(updateNavGlide));
    }
    window.addEventListener("hashchange", () => {
      const h = (window.location.hash || "").replace(/^#/, "") || "overview";
      if (VALID_TABS.includes(h) && h !== state.activeTab) {
        switchTab(h, { fromHash: true });
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
