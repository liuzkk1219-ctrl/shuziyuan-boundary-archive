/**
 * 主应用引擎：视图切换、文献检索、24小时边界节律、田野观察手记、互动推演与作品集目录抽屉
 * 依赖：data/project.config.js, data/archive.data.js, data/field.data.js
 */
(function () {
  const STAGE_DATA = window.STAGE_DATA || [];
  const ARCHIVE_DATA = window.ARCHIVE_DATA || [];
  const DEFAULT_LOGS = window.DEFAULT_LOGS || [];
  const DEFAULT_SUGGESTIONS = window.DEFAULT_SUGGESTIONS || [];
  const RP_SCENARIOS = window.RP_SCENARIOS || {};

const STORAGE_KEYS = { saved: "do_portal_saved_v1", logs: "do_portal_logs_v1", sugs: "do_portal_sugs_v1" };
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
      rp: { role: "rider", round: 0, scores: { safety: 50, rider: 45, student: 50, eco: 55 }, lastDelta: null },
      sb: { border: "gray", relay: "none", rest: "none", eco: "uncontrolled" }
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
        line.style.left = (activeBtn.offsetLeft + 10) + "px";
        line.style.width = Math.max(16, activeBtn.offsetWidth - 20) + "px";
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
      if (btnPaper) btnPaper.textContent = `权威论文 (${paperCount})`;
      if (btnMedia) btnMedia.textContent = `报道与讲座 (${mediaCount})`;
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
          btn.classList.toggle("text-[#111111]", act);
          btn.classList.toggle("font-semibold", act);
          btn.classList.toggle("text-[#86868b]", !act);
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
        requestAnimationFrame(updateNavGlide);
        if (tabName === "fieldlog" && typeof window.__onEnterFieldlogMap === "function") {
          window.__onEnterFieldlogMap();
        }
      };

      const prefersReduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (typeof document.startViewTransition === "function" && !prefersReduced && prevTab !== tabName && !(opts && opts.fromHash)) {
        try {
          document.startViewTransition(applyDomSwitch);
        } catch (e) {
          applyDomSwitch();
        }
      } else {
        applyDomSwitch();
      }

      if (!(opts && opts.fromHash)) {
        const nextHash = "#" + tabName;
        if (window.location.hash !== nextHash) {
          try { history.pushState(null, "", nextHash); } catch (e) { window.location.hash = nextHash; }
        }
      }
      if (!(opts && opts.noScroll)) {
        window.scrollTo({ top: 0, behavior: "smooth" });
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
            const roleBtn = document.querySelector(`.rp-role-btn[data-rprole="${targetRole}"]`);
            if (roleBtn) roleBtn.click();
          }, 80);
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
        const hasDistinctJournal = isPaper && item.cnkiUrl && item.url && item.url !== item.cnkiUrl;
        const primaryHref = isPaper && item.url ? item.url : item.url;
        const linkCluster = isPaper
          ? `<div class="flex items-center gap-3">
               ${hasDistinctJournal ? `<a href="${escapeHtml(item.cnkiUrl)}" target="_blank" rel="noopener noreferrer" class="text-[#515154] hover:text-[#111111] hover:underline underline-offset-4">知网直达 ↗</a>` : ""}
               <a href="${escapeHtml(primaryHref)}" target="_blank" rel="noopener noreferrer" class="font-semibold text-[#111111] hover:underline underline-offset-4">${hasDistinctJournal ? "期刊原文 ↗" : "知网查看 ↗"}</a>
             </div>`
          : `<a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer" class="font-semibold text-[#111111] hover:underline underline-offset-4">打开原文 ↗</a>`;

        return `
          <article class="glass-card glass-hover rounded-2xl p-5 flex flex-col justify-between gap-3.5 reveal" style="animation-delay:${Math.min(i * 0.025, 0.25)}s">
            <div>
              <div class="flex items-center justify-between gap-2 mb-2">
                <div class="flex items-center gap-1.5 flex-wrap text-[11px]">
                  <span class="px-2 py-0.5 rounded-full font-medium ${isPaper ? "bg-[#111111] text-white" : "bg-[#e8e8ed] text-[#111111]"}">${isPaper ? "权威论文" : "报道/讲座"}</span>
                  ${item.tier ? `<span class="px-2 py-0.5 rounded-full border border-black/20 text-[#111111] font-mono-num font-medium">${escapeHtml(item.tier)}</span>` : ""}
                  <span class="px-2 py-0.5 rounded-full bg-black/[0.04] text-[#515154]">${escapeHtml(item.stage)}</span>
                  <span class="font-mono-num text-[#6e6e73]">${escapeHtml(item.year)}</span>
                </div>
                <button type="button" data-save-id="${item.id}" class="save-archive-btn text-[11px] px-2.5 py-0.5 rounded-full border transition cursor-pointer ${isSaved ? "bg-[#111111] text-white border-[#111111]" : "border-black/15 text-[#6e6e73] hover:text-[#111111]"}">
                  ${isSaved ? "已藏" : "收藏"}
                </button>
              </div>
              <h3 class="font-editorial font-bold text-[15px] text-[#111111] leading-snug">
                <a href="${escapeHtml(primaryHref)}" target="_blank" rel="noopener noreferrer" class="hover:underline underline-offset-4">${escapeHtml(item.title)}</a>
              </h3>
              <div class="text-xs text-[#6e6e73] mt-1">${escapeHtml(item.source)}</div>
              <p class="mt-2 text-[13px] text-[#424245] leading-relaxed">${escapeHtml(item.summary)}</p>
            </div>
            <div class="pt-2.5 border-t border-black/[0.08] flex items-center justify-between gap-2 text-xs">
              <button type="button" data-cite-id="${item.id}" class="copy-cite-btn text-[#6e6e73] hover:text-[#111111] cursor-pointer">复制引文</button>
              ${linkCluster}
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

    function renderMetersHtml(scores, delta) {
      const items = [
        { key: "safety", label: "校园安全" },
        { key: "rider", label: "骑手体面" },
        { key: "student", label: "学生省心" },
        { key: "eco", label: "树林生态" }
      ];
      return items.map(it => {
        const val = clamp(scores[it.key]);
        const d = delta ? delta[it.key] : 0;
        const dText = d > 0 ? `<span class="delta-pop font-mono-num ml-1.5 text-[11px] text-[#0f0f0f] font-bold">+${d}</span>`
                    : d < 0 ? `<span class="delta-pop font-mono-num ml-1.5 text-[11px] text-[#71717a]">${d}</span>` : "";
        return `
          <div>
            <div class="flex justify-between items-center text-xs mb-1">
              <span class="font-medium text-[#0f0f0f]">${it.label}${dText}</span>
              <span class="font-mono-num text-[#3f3f46]">${val}</span>
            </div>
            <div class="h-1.5 rounded-full bg-black/10 overflow-hidden">
              <div class="meter-fill h-full bg-[#0f0f0f]" style="width:${val}%"></div>
            </div>
          </div>
        `;
      }).join("");
    }

    function renderRolePlay() {
      document.querySelectorAll(".rp-role-btn").forEach(btn => {
        const act = btn.dataset.rprole === state.rp.role;
        btn.className = "rp-role-btn pressable px-3.5 py-1.5 rounded-full text-xs transition cursor-pointer " + (act ? "font-semibold bg-[#111111] text-white shadow-sm" : "font-medium bg-[#f2f2f5] text-[#424245] hover:bg-[#e8e8ed]");
      });

      document.getElementById("rpMeters").innerHTML = renderMetersHtml(state.rp.scores, state.rp.lastDelta);
      const list = RP_SCENARIOS[state.rp.role];
      const stage = document.getElementById("rpStageContainer");
      const badge = document.getElementById("rpRoundBadge");

      const dots = list.map((_, i) => `<span class="h-1 flex-1 rounded-full transition-all duration-300 ${i <= state.rp.round ? "bg-[#111111]" : "bg-black/10"}"></span>`).join("");

      if (state.rp.round >= list.length) {
        badge.textContent = "完成";
        const avg = Math.round((state.rp.scores.safety + state.rp.scores.rider + state.rp.scores.student + state.rp.scores.eco) / 4);
        const circ = 213.6;
        const targetOffset = (circ * (1 - Math.max(0, Math.min(100, avg)) / 100)).toFixed(1);
        let persona = "软边界平衡派";
        let summary = "你在安全、骑手时间、学生方便和树林保护之间找到了平衡。";
        if (state.rp.scores.safety >= 72 && state.rp.scores.rider < 55) {
          persona = "安全优先派";
          summary = "守住了安全底线，但没给歇脚处，骑手还是会找别的围墙缝。";
        } else if (state.rp.scores.rider >= 72 && state.rp.scores.safety < 55) {
          persona = "效率共情派";
          summary = "体谅了骑手的抢单压力，但缺人车隔离，校方很难长期放行。";
        } else if (avg < 55) {
          persona = "现实僵局复现";
          summary = "正好演出了现在高校“堵不住、放不开”的卡壳状态。";
        }

        stage.innerHTML = `
          <div class="flex gap-2">${dots}</div>
          <div class="glass-dark rounded-3xl text-white p-6 sm:p-7 space-y-5 reveal">
            <div class="flex items-center gap-5">
              <div class="relative w-20 h-20 shrink-0">
                <svg viewBox="0 0 80 80" class="w-full h-full -rotate-90">
                  <circle cx="40" cy="40" r="34" fill="none" stroke="rgba(255,255,255,0.14)" stroke-width="5"/>
                  <circle id="rpScoreRing" cx="40" cy="40" r="34" fill="none" stroke="#ffffff" stroke-width="5" stroke-linecap="round" stroke-dasharray="${circ}" stroke-dashoffset="${circ}" class="rp-ring-progress"/>
                </svg>
                <div class="absolute inset-0 flex flex-col items-center justify-center">
                  <span class="font-mono-num text-xl font-bold leading-none">${avg}</span>
                  <span class="text-[9px] text-white/55 tracking-wider mt-0.5">平衡分</span>
                </div>
              </div>
              <div class="min-w-0">
                <div class="font-mono-num text-[10px] text-white/55 uppercase tracking-widest">VERDICT / 推演结论</div>
                <h3 class="font-editorial text-xl sm:text-2xl font-bold mt-1">${persona}</h3>
                <p class="text-xs sm:text-sm text-white/75 leading-relaxed mt-1.5">${summary}</p>
              </div>
            </div>
            <div class="pt-3 border-t border-white/10 flex flex-wrap gap-2.5">
              <button id="rpToSugBtn" type="button" class="pressable px-5 py-2.5 rounded-full bg-white text-[#111111] text-xs font-semibold hover:bg-neutral-200 transition cursor-pointer">发到「建言献策」→</button>
              <button id="rpSwitchSandboxBtn" type="button" class="pressable px-5 py-2.5 rounded-full border border-white/25 text-white text-xs hover:bg-white/10 transition cursor-pointer">试试「策略沙盘」</button>
            </div>
          </div>
        `;
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            const ring = document.getElementById("rpScoreRing");
            if (ring) ring.style.strokeDashoffset = targetOffset;
          });
        });
        return;
      }

      badge.textContent = `${state.rp.round + 1} / ${list.length}`;
      const cur = list[state.rp.round];
      stage.innerHTML = `
        <div class="flex gap-2">${dots}</div>
        <div class="py-1 reveal">
          <div class="font-mono-num text-[11px] text-[#86868b] tracking-wider mb-1">${escapeHtml(cur.tag)}</div>
          <h3 class="font-editorial text-lg sm:text-xl font-bold text-[#111111] leading-snug">${escapeHtml(cur.title)}</h3>
        </div>
        <div class="space-y-2.5">
          ${cur.options.map((opt, idx) => `
            <button type="button" data-rpopt="${idx}" class="rp-opt-btn pressable w-full text-left p-4 flex items-center gap-3.5 cursor-pointer reveal" style="animation-delay:${(idx * 0.055).toFixed(3)}s">
              <span class="rp-code font-mono-num flex items-center justify-center text-xs font-bold shrink-0">${opt.code}</span>
              <div class="min-w-0 flex-1">
                <div class="text-sm font-semibold leading-snug">${escapeHtml(opt.title)}</div>
                <div class="rp-sub text-xs text-[#86868b] mt-0.5 leading-relaxed">${escapeHtml(opt.sub)}</div>
              </div>
              <span class="text-xs opacity-55 shrink-0">→</span>
            </button>
          `).join("")}
        </div>
      `;
    }

    function renderSandbox() {
      document.querySelectorAll("[data-sbgroup]").forEach(grp => {
        const gKey = grp.dataset.sbgroup;
        grp.querySelectorAll(".sb-opt").forEach(btn => {
          const act = btn.dataset.sbval === state.sb[gKey];
          btn.className = "sb-opt pressable p-3.5 rounded-2xl border text-left text-xs transition-all duration-200 cursor-pointer " + (act ? "border-[#111111] bg-[#111111] text-white shadow-sm" : "border-transparent bg-[#f5f5f7] text-[#111111] hover:bg-[#ebebef]");
          const sub = btn.querySelector("span");
          if (sub) sub.className = act ? "opacity-75 text-[11px]" : "text-[#86868b] text-[11px]";
        });
      });

      let scores = { safety: 42, rider: 40, student: 45, eco: 45 };
      const chips = [];

      if (state.sb.border === "ban") { scores.safety += 16; scores.rider -= 18; scores.student -= 14; chips.push({ ok: false, text: "严禁易致围栏堆餐" }); }
      else if (state.sb.border === "gray") { scores.safety -= 8; scores.rider += 4; scores.student += 4; chips.push({ ok: false, text: "灰区摩擦继续" }); }
      else { scores.safety += 22; scores.rider += 16; scores.student += 12; chips.push({ ok: true, text: "分级驿站顺路" }); }

      if (state.sb.relay === "none") { scores.student -= 14; scores.rider -= 6; chips.push({ ok: false, text: "没接驳柜子易空" }); }
      else if (state.sb.relay === "monopoly") { scores.safety += 10; scores.student -= 18; scores.rider -= 10; chips.push({ ok: false, text: "专营加价易抵触" }); }
      else { scores.safety += 14; scores.student += 24; scores.rider += 14; chips.push({ ok: true, text: "勤工+无人车跑通" }); }

      if (state.sb.rest === "pact") { scores.safety += 12; scores.rider += 24; scores.eco += 10; chips.push({ ok: true, text: "歇脚换不入林" }); }
      else { scores.rider -= 10; scores.eco -= 8; chips.push({ ok: false, text: "平峰仍躲树林" }); }

      if (state.sb.eco === "zoned") { scores.eco += 32; scores.safety += 10; scores.student += 10; chips.push({ ok: true, text: "守住北渠2m带" }); }
      else { scores.eco -= 18; scores.safety -= 8; chips.push({ ok: false, text: "便道踩踏林地" }); }

      document.getElementById("sbMeters").innerHTML = renderMetersHtml(scores, null);
      const avg = Math.round((clamp(scores.safety) + clamp(scores.rider) + clamp(scores.student) + clamp(scores.eco)) / 4);
      const badge = document.getElementById("sbVerdictBadge");
      let headline = "这套组合还是会卡死在灰区里。";
      if (avg >= 78) {
        badge.textContent = "能跑通 · " + avg;
        headline = "空间和机制配得上，值得在学校试点。";
      } else if (avg >= 58) {
        badge.textContent = "有短板 · " + avg;
        headline = "好了一半，但没补上的短板容易让设施闲置。";
      } else {
        badge.textContent = "易卡壳 · " + avg;
      }

      document.getElementById("sbDiagnosisBox").innerHTML = `
        <div class="font-semibold text-[#111111]">${headline}</div>
        <div class="flex flex-wrap gap-1.5 pt-1">
          ${chips.map(c => `<span class="px-2.5 py-0.5 rounded-full text-[11px] border ${c.ok ? "bg-[#111111] text-white border-[#111111]" : "bg-[#f5f5f7] text-[#424245] border-black/8"}">${c.ok ? "✓ " : "— "}${c.text}</span>`).join("")}
        </div>
      `;
    }

    function renderSuggestions() {
      const filtered = state.suggestions.filter(s => state.sugRoleFilter === "all" || s.role === state.sugRoleFilter);
      const list = document.getElementById("suggestionList");
      if (filtered.length === 0) {
        list.innerHTML = `<div class="glass-card rounded-2xl p-8 text-center text-sm text-[#71717a]">这一类暂时没有留言。</div>`;
        return;
      }

      list.innerHTML = filtered.map((s, i) => {
        const isReplyOpen = state.openReplyId === s.id;
        return `
          <article class="glass-card glass-hover rounded-2xl p-5 reveal" style="animation-delay:${i * 0.03}s">
            <div class="flex flex-wrap items-center gap-2 mb-2 text-xs">
              <span class="px-2 py-0.5 rounded bg-[#0f0f0f] text-white font-medium">${escapeHtml(s.role)}</span>
              <span class="px-2 py-0.5 rounded bg-black/5 text-[#525252]">${escapeHtml(s.topic)}</span>
              <span class="text-[#71717a]">${escapeHtml(s.author)} · <span class="font-mono-num">${escapeHtml(s.date)}</span></span>
            </div>
            <p class="text-sm text-[#27272a] leading-relaxed">${escapeHtml(s.content)}</p>

            <div class="mt-3.5 pt-2.5 border-t border-black/10 flex items-center justify-between text-xs">
              <button type="button" data-vote-id="${s.id}" class="vote-sug-btn px-2.5 py-1 rounded-md border transition ${s.voted ? "bg-[#0f0f0f] text-white border-[#0f0f0f]" : "border-black/15 text-[#525252] hover:text-[#0f0f0f]"}">
                赞同 <span class="font-mono-num">${s.votes}</span>
              </button>
              <button type="button" data-reply-toggle="${s.id}" class="reply-toggle-btn text-[#525252] hover:text-[#0f0f0f]">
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
                <button type="submit" class="px-3.5 py-1.5 rounded-lg bg-[#0f0f0f] text-white text-xs">发送</button>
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
      document.getElementById("brandHomeBtn").addEventListener("click", () => switchTab("overview"));
      document.getElementById("mobileMenuBtn").addEventListener("click", () => document.getElementById("mobileNav").classList.toggle("hidden"));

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

      document.getElementById("labModeSwitch").addEventListener("click", (e) => {
        const btn = e.target.closest(".lab-mode-btn");
        if (!btn) return;
        const mode = btn.dataset.lab;
        const rpSec = document.getElementById("lab-roleplay");
        const sbSec = document.getElementById("lab-sandbox");
        rpSec.classList.toggle("hidden", mode !== "roleplay");
        sbSec.classList.toggle("hidden", mode !== "sandbox");
        const activePanel = mode === "roleplay" ? rpSec : sbSec;
        activePanel.classList.remove("view-enter");
        void activePanel.offsetWidth;
        activePanel.classList.add("view-enter");
        document.querySelectorAll(".lab-mode-btn").forEach(b => {
          const act = b.dataset.lab === mode;
          b.className = "lab-mode-btn px-4 py-1.5 rounded-full text-xs transition cursor-pointer " + (act ? "font-semibold bg-[#111111] text-white shadow-sm" : "font-medium text-[#86868b] hover:text-[#111111]");
        });
      });

      document.getElementById("rpRoleBar").addEventListener("click", (e) => {
        const btn = e.target.closest(".rp-role-btn");
        if (!btn) return;
        state.rp = { role: btn.dataset.rprole, round: 0, scores: { safety: 50, rider: 45, student: 50, eco: 55 }, lastDelta: null, transitioning: false };
        const fb = document.getElementById("rpFeedbackBox");
        fb.textContent = "已换身份，点一个选项开始。";
        fb.classList.remove("rp-feedback-pop"); void fb.offsetWidth; fb.classList.add("rp-feedback-pop");
        renderRolePlay();
      });

      document.getElementById("rpResetBtn").addEventListener("click", () => {
        state.rp.round = 0;
        state.rp.scores = { safety: 50, rider: 45, student: 50, eco: 55 };
        state.rp.lastDelta = null;
        state.rp.transitioning = false;
        const fb = document.getElementById("rpFeedbackBox");
        fb.textContent = "已重来，点一个选项开始。";
        fb.classList.remove("rp-feedback-pop"); void fb.offsetWidth; fb.classList.add("rp-feedback-pop");
        renderRolePlay();
      });

      document.getElementById("rpStageContainer").addEventListener("click", (e) => {
        const optBtn = e.target.closest(".rp-opt-btn");
        if (optBtn) {
          if (state.rp.transitioning) return;
          const cur = RP_SCENARIOS[state.rp.role][state.rp.round];
          if (!cur) return;
          const chosen = cur.options[Number(optBtn.dataset.rpopt)];
          if (!chosen) return;
          state.rp.transitioning = true;
          optBtn.classList.add("is-chosen");
          state.rp.lastDelta = chosen.delta;
          state.rp.scores.safety = clamp(state.rp.scores.safety + chosen.delta.safety);
          state.rp.scores.rider = clamp(state.rp.scores.rider + chosen.delta.rider);
          state.rp.scores.student = clamp(state.rp.scores.student + chosen.delta.student);
          state.rp.scores.eco = clamp(state.rp.scores.eco + chosen.delta.eco);
          document.getElementById("rpMeters").innerHTML = renderMetersHtml(state.rp.scores, state.rp.lastDelta);
          const fb = document.getElementById("rpFeedbackBox");
          fb.innerHTML = `<strong class="text-[#111111]">结果：</strong>${escapeHtml(chosen.note)}`;
          fb.classList.remove("rp-feedback-pop"); void fb.offsetWidth; fb.classList.add("rp-feedback-pop");
          setTimeout(() => {
            state.rp.round += 1;
            state.rp.transitioning = false;
            renderRolePlay();
          }, 210);
          return;
        }
        if (e.target.closest("#rpToSugBtn")) {
          const roleMap = { rider: "外卖骑手", security: "校园保安/物业", student: "在校学生" };
          document.getElementById("sugRole").value = roleMap[state.rp.role] || "其他访客";
          document.getElementById("sugContent").value = `【互动推演】用「${roleMap[state.rp.role]}」视角跑完（安全 ${state.rp.scores.safety} / 骑手 ${state.rp.scores.rider} / 学生 ${state.rp.scores.student} / 生态 ${state.rp.scores.eco}）。我的看法：`;
          switchTab("suggestions");
          document.getElementById("sugContent").focus();
          return;
        }
        if (e.target.closest("#rpSwitchSandboxBtn")) {
          document.querySelector('[data-lab="sandbox"]').click();
        }
      });

      document.getElementById("sbControls").addEventListener("click", (e) => {
        const btn = e.target.closest(".sb-opt");
        if (!btn) return;
        state.sb[btn.closest("[data-sbgroup]").dataset.sbgroup] = btn.dataset.sbval;
        renderSandbox();
      });

      document.getElementById("sbApplyRecommendedBtn").addEventListener("click", () => {
        state.sb = { border: "tiered", relay: "hybrid", rest: "pact", eco: "zoned" };
        renderSandbox();
        showToast("已切换为软边界组合");
      });

      document.getElementById("sbSendToSugBtn").addEventListener("click", () => {
        const mapB = { ban: "彻底封死", gray: "维持现状", tiered: "分级驿站" };
        const mapR = { none: "没人接驳", monopoly: "独家专营", hybrid: "勤工+无人车" };
        const mapP = { none: "不管不设", pact: "雨棚+歇脚+公约" };
        const mapE = { uncontrolled: "任由穿林", zoned: "收束东缘+北渠2m" };
        document.getElementById("sugContent").value = `【策略沙盘】我的搭配：${mapB[state.sb.border]} + ${mapR[state.sb.relay]} + ${mapP[state.sb.rest]} + ${mapE[state.sb.eco]}。建议：`;
        switchTab("suggestions");
        document.getElementById("sugContent").focus();
      });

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
      renderRolePlay();
      renderSandbox();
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

    let items = [], activeIdx = 0;

    function buildIndex(query) {
      const q = (query || "").trim().toLowerCase();
      const out = [];

      const navEntries = [
        { kind: "页面", title: "研究总览 · 核心问题与 24 小时围墙", sub: "首页", action: () => switchTab("overview") },
        { kind: "页面", title: "校园自由地图与田野观察手记", sub: "3D 折纸 · 卫星底图 · 田野档案", action: () => switchTab("fieldlog") },
        { kind: "页面", title: "论文与媒体资料库（28 篇原文）", sub: "实证资料检索与引文复制", action: () => switchTab("archive") },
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
      backdrop.classList.remove("is-closed");
      input.value = "";
      activeIdx = 0;
      items = buildIndex("");
      renderResults();
      setTimeout(() => input.focus(), 40);
    }

    function closeSearch() {
      backdrop.classList.add("is-closed");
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
      else if (e.key === "ArrowDown") { e.preventDefault(); activeIdx = (activeIdx + 1) % Math.max(1, items.length); renderResults(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); activeIdx = (activeIdx - 1 + Math.max(1, items.length)) % Math.max(1, items.length); renderResults(); }
      else if (e.key === "Enter") { e.preventDefault(); runItem(activeIdx); }
    });
  }

  function initShareAndArchiveReset() {
    const shareHandler = () => {
      const url = window.location.href;
      if (navigator.share) {
        navigator.share({ title: document.title, url }).catch(() => copyText(url, "已复制当前页面链接"));
      } else {
        copyText(url, "已复制当前页面链接");
      }
    };
    const shareBtn = document.getElementById("sharePageBtn");
    const mobileShareBtn = document.getElementById("mobileShareBtn");
    if (shareBtn) shareBtn.addEventListener("click", shareHandler);
    if (mobileShareBtn) mobileShareBtn.addEventListener("click", () => {
      const mobileNav = document.getElementById("mobileNav");
      if (mobileNav) mobileNav.classList.add("hidden");
      shareHandler();
    });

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

  window.__appState = state;
  window.showToast = showToast;

  function boot() {
    initApp();
    initPortfolioDrawer();
    initQuickSearch();
    initShareAndArchiveReset();
    if (typeof window.initFoldableCampusMap === "function") {
      window.initFoldableCampusMap();
    }
    const initHash = (window.location.hash || "").replace(/^#/, "");
    if (VALID_TABS.includes(initHash) && initHash !== "overview") {
      switchTab(initHash, { fromHash: true, noScroll: true });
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
