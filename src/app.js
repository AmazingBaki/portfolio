import { PROFILE, UI, CASES, CRAFT_ITEMS, CERTIFICATES, BRIEF_MODULES } from "./data.js";
import { sound } from "./audio.js";

const state = {
  lang: "ru",
  deckIdx: 0,
  apiPing: 32,
  mobKgs: false,
  tokRadius: 12,
  caseIdx: 0,
  caseStep: 0,
  caseFilter: "all",
  craftOpenIdx: 0,
  factIdx: 0,
  procIdx: 0,
  certFilter: "all",
  modalType: "craft", // "craft" | "case"
  modalIdx: 0,
  selectedBrief: new Set(["web", "mobile", "design"]),
};

const $ = (s) => document.querySelector(s);
const $$ = (s) => Array.from(document.querySelectorAll(s));
const pad2 = (n) => String(n).padStart(2, "0");
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function replayAnim(el) {
  if (!el || reducedMotion()) return;
  el.classList.remove("swap-in");
  void el.offsetWidth;
  el.classList.add("swap-in");
}

function initMagneticButtons() {
  if (reducedMotion()) return;
  $$(".btn-light").forEach((btn) => {
    btn.addEventListener("pointermove", (e) => {
      const r = btn.getBoundingClientRect();
      const dx = ((e.clientX - r.left) / r.width - 0.5) * 8;
      const dy = ((e.clientY - r.top) / r.height - 0.5) * 6;
      btn.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
    });
    btn.addEventListener("pointerleave", () => {
      btn.style.transform = "";
    });
  });
}
function withViewTransition(fn, x = window.innerWidth / 2, y = window.innerHeight / 2) {
  if (!document.startViewTransition || reducedMotion()) {
    fn();
    return;
  }
  document.documentElement.style.setProperty("--vt-x", `${x}px`);
  document.documentElement.style.setProperty("--vt-y", `${y}px`);
  document.documentElement.classList.add("vt-open");
  const vt = document.startViewTransition(() => fn());
  vt.finished.finally(() => document.documentElement.classList.remove("vt-open"));
}

// ============================================================================
// ACT 01 — MAGNETIC DOT FIELD CANVAS (60FPS)
// ============================================================================
function initHeroCanvas() {
  const canvas = $("#heroCanvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  let w = 0;
  let h = 0;
  const pointer = { x: -999, y: -999, active: false };

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  window.addEventListener("resize", resize);
  const heroEl = $("#top");
  heroEl.addEventListener("pointermove", (e) => {
    const rect = canvas.getBoundingClientRect();
    pointer.x = e.clientX - rect.left;
    pointer.y = e.clientY - rect.top;
    pointer.active = true;
  });
  heroEl.addEventListener("pointerleave", () => {
    pointer.active = false;
  });

  resize();

  function draw() {
    ctx.clearRect(0, 0, w, h);
    const gap = 46;
    const cols = Math.ceil(w / gap);
    const rows = Math.ceil(h / gap);

    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c <= cols; c++) {
        const bx = c * gap;
        const by = r * gap;
        let dx = 0;
        let dy = 0;
        let alpha = 0.12;
        let radius = 1.15;

        if (pointer.active) {
          const distX = pointer.x - bx;
          const distY = pointer.y - by;
          const dist = Math.hypot(distX, distY);
          const influence = 190;
          if (dist < influence && dist > 0.1) {
            const force = (1 - dist / influence) ** 2;
            dx = (distX / dist) * force * 16;
            dy = (distY / dist) * force * 16;
            alpha = 0.14 + force * 0.72;
            radius = 1.15 + force * 1.9;
          }
        }

        ctx.beginPath();
        ctx.arc(bx + dx, by + dy, radius, 0, Math.PI * 2);
        ctx.fillStyle = alpha > 0.35 ? `rgba(91, 140, 255, ${alpha})` : `rgba(242, 241, 236, ${alpha})`;
        ctx.fill();
      }
    }

    if (!reducedMotion()) requestAnimationFrame(draw);
  }

  draw();
}

// ============================================================================
// ACT 01 — 3D STACKED TRANSLUCENT DECK
// ============================================================================
function renderHeroDeck() {
  const layers = UI[state.lang].hero.layers;
  const tabsEl = $("#deckTabs");
  const stageEl = $("#deckStage");
  tabsEl.innerHTML = "";
  stageEl.innerHTML = "";

  layers.forEach((layer, i) => {
    const tab = document.createElement("button");
    tab.type = "button";
    tab.role = "tab";
    tab.setAttribute("aria-selected", String(i === state.deckIdx));
    tab.className = `deck-tab${i === state.deckIdx ? " active" : ""}`;
    tab.textContent = layer.title;
    tab.addEventListener("click", () => {
      state.deckIdx = i;
      sound.play("tick");
      renderHeroDeck();
    });
    tabsEl.appendChild(tab);

    const pos = (i - state.deckIdx + layers.length) % layers.length;
    const plane = document.createElement("div");
    plane.className = "deck-plane";
    plane.dataset.pos = String(pos);

    let liveHtml = "";
    if (layer.key === "web") {
      liveHtml = `
        <div class="plane-live">
          <div class="plane-live-row">
            <span>GET /api/v1/health</span>
            <button type="button" class="plane-action-btn" data-deck-act="ping">Ping</button>
          </div>
          <div class="plane-live-row">
            <span style="color:var(--ok)">200 OK · ${state.apiPing} ms</span>
            <span>Type-safe JSON</span>
          </div>
        </div>
      `;
    } else if (layer.key === "mobile") {
      liveHtml = `
        <div class="plane-live">
          <div class="plane-live-row">
            <span>${state.mobKgs ? "1 248 000 KGS" : "$14,280.00 USD"}</span>
            <button type="button" class="plane-action-btn" data-deck-act="curr">${state.mobKgs ? "→ USD" : "→ KGS"}</button>
          </div>
          <div class="plane-live-row">
            <span style="color:var(--ok)">● Biometrics Ready</span>
            <span>60 fps</span>
          </div>
        </div>
      `;
    } else {
      liveHtml = `
        <div class="plane-live" style="border-radius:${state.tokRadius}px;">
          <div class="plane-live-row">
            <span>--radius: ${state.tokRadius}px</span>
            <button type="button" class="plane-action-btn" data-deck-act="rad">Morph</button>
          </div>
          <div class="plane-live-row">
            <span style="color:var(--ok)">WCAG AA+ 11.4:1</span>
            <span>Figma Sync</span>
          </div>
        </div>
      `;
    }

    plane.innerHTML = `
      <div>
        <span class="plane-tag">${layer.tag}</span>
        <h3 class="plane-title">${layer.title}</h3>
      </div>
      ${liveHtml}
      <div class="plane-foot">
        <span>${layer.code}</span>
        <span>${layer.metric}</span>
      </div>
    `;

    plane.addEventListener("click", (e) => {
      const actBtn = e.target.closest("[data-deck-act]");
      if (actBtn) {
        e.stopPropagation();
        const act = actBtn.dataset.deckAct;
        if (act === "ping") state.apiPing = 22 + Math.floor(Math.random() * 24);
        if (act === "curr") state.mobKgs = !state.mobKgs;
        if (act === "rad") state.tokRadius = state.tokRadius === 6 ? 14 : state.tokRadius === 14 ? 22 : 6;
        sound.play("tick");
        renderHeroDeck();
        return;
      }
      if (pos !== 0) {
        state.deckIdx = i;
        sound.play("dial");
        renderHeroDeck();
      }
    });

    stageEl.appendChild(plane);
  });
}

// ============================================================================
// ACT 02 — ADAPTIVE CASE STAGE + 3D CURSOR TILT
// ============================================================================
function buildCasePreviewHTML(c, stepIdx) {
  if (c.mockup === "dispatch") {
    const routes = [
      ["#KRG-4082 · Бишкек → Алматы", "В пути · 238 км", "+18.4%"],
      ["#KRG-4085 · Ош → Бишкек", "Доставлен · 612 км", "+22.1%"],
      ["#KRG-4091 · Бишкек → Ташкент", "Погрузка · 594 км", "+19.6%"],
    ];
    return `
      <div class="mock-top">
        <span>${c.name} · ${c.year}</span>
        <span>412 машин · 42 ms</span>
      </div>
      <div class="mock-list">
        ${routes
          .map(
            ([r, st, m], i) => `
          <div class="mock-row" style="${i === stepIdx % 3 ? "border-color:var(--acc)" : ""}">
            <span>${r}</span>
            <span class="mono" style="color:var(--ink-3);font-size:12px;">${st}</span>
            <span class="mono" style="color:var(--acc);font-size:12px;">${m}</span>
          </div>`
          )
          .join("")}
      </div>
      <div class="mock-kpis">
        <div class="mock-kpi"><small>Рейсов сегодня</small><strong>128</strong></div>
        <div class="mock-kpi"><small>В срок (SLA)</small><strong>98.4%</strong></div>
        <div class="mock-kpi"><small>Стек</small><strong>Next + PG</strong></div>
      </div>
    `;
  }

  if (c.mockup === "wallet") {
    const txs = [
      ["QR-перевод · Кафе Sierra", "Сегодня, 12:14", "− 840 с"],
      ["Пополнение карты · USD", "Вчера, 19:40", "+ $1,200"],
      ["Оплата связи · О!", "Вчера, 09:05", "− 590 с"],
    ];
    return `
      <div class="mock-top">
        <span>${c.name} · iOS & Android</span>
        <span>Офлайн-кэш: SQLite</span>
      </div>
      <div class="mock-kpis">
        <div class="mock-kpi"><small>Баланс</small><strong>$14,280</strong></div>
        <div class="mock-kpi"><small>Старт</small><strong>1.4 c</strong></div>
        <div class="mock-kpi"><small>Рейтинг</small><strong>4.9★</strong></div>
      </div>
      <div class="mock-list">
        ${txs
          .map(
            ([title, time, amt], i) => `
          <div class="mock-row" style="${i === stepIdx % 3 ? "border-color:var(--acc)" : ""}">
            <span>${title}</span>
            <span class="mono" style="color:var(--ink-3);font-size:11.5px;">${time}</span>
            <span class="mono" style="color:${amt.startsWith("+") ? "var(--acc)" : "var(--ink)"};font-size:12px;">${amt}</span>
          </div>`
          )
          .join("")}
      </div>
    `;
  }

  if (c.mockup === "tokens") {
    return `
      <div class="mock-top">
        <span>${c.name} · Figma → CSS</span>
        <span>114 компонентов · WCAG AA</span>
      </div>
      <div class="art-states">
        <div class="art-state-box">Default<br><span class="mono" style="font-size:11px;color:var(--ink-3)">#171923</span></div>
        <div class="art-state-box focused">Focus-visible<br><span class="mono" style="font-size:11px;color:var(--acc)">2px ring</span></div>
        <div class="art-state-box disabled">Disabled<br><span class="mono" style="font-size:11px;color:var(--ink-3)">opacity .42</span></div>
      </div>
      <div class="mock-list">
        <div class="mock-row"><span class="mono">--ink-primary / --bg</span><span class="mono" style="color:var(--acc)">14.2 : 1 (AAA)</span></div>
        <div class="mock-row"><span class="mono">--accent / --bg</span><span class="mono">6.8 : 1 (AA+)</span></div>
        <div class="mock-row"><span class="mono">Figma Variables PR</span><span class="mono" style="color:var(--ink-2)">Synced · 0 diffs</span></div>
      </div>
    `;
  }

  return `
    <div class="mock-top">
      <span>${c.name} · pgvector + SSE</span>
      <span>TTFT 310 ms</span>
    </div>
    <div class="mock-row">
      <span>Запрос: «Штрафы за задержку поставки по договору»</span>
      <span class="mono" style="color:var(--acc);font-size:11.5px;">p. 14 · §4.2</span>
    </div>
    <div class="art-excerpt">
      «При нарушении срока поставки более чем на <mark>3 рабочих дня</mark> поставщик выплачивает неустойку в размере <mark>0.1% за каждый день</mark> просрочки, но не более 10% от суммы партии.»
    </div>
    <div class="mock-kpis">
      <div class="mock-kpi"><small>Проиндексировано</small><strong>18 400 стр.</strong></div>
      <div class="mock-kpi"><small>С цитатой</small><strong>95%</strong></div>
      <div class="mock-kpi"><small>Хранение</small><strong>On-prem</strong></div>
    </div>
  `;
}

function getFilteredCases() {
  if (state.caseFilter === "all") return CASES;
  return CASES.filter((c) => c.briefKey === state.caseFilter || (state.caseFilter === "web" && c.briefKey === "ai"));
}

function renderWork() {
  const list = getFilteredCases();
  if (state.caseIdx >= list.length) state.caseIdx = 0;
  const c = list[state.caseIdx];
  const lang = state.lang;
  const sec = $("#work");

  sec.style.setProperty("--acc", c.acc);
  sec.style.setProperty("--bg0", c.bg0);
  sec.style.setProperty("--bg1", c.bg1);

  // Role filter pills & superscript count
  $("#workSup").textContent = String(list.length);
  const filtersEl = $("#workFilters");
  filtersEl.innerHTML = "";
  UI[lang].work.filters.forEach((f) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.role = "tab";
    btn.setAttribute("aria-selected", String(f.key === state.caseFilter));
    btn.className = `wf-btn${f.key === state.caseFilter ? " active" : ""}`;
    btn.textContent = f.label;
    btn.addEventListener("click", () => {
      state.caseFilter = f.key;
      state.caseIdx = 0;
      state.caseStep = 0;
      sound.play("tick");
      renderWork();
    });
    filtersEl.appendChild(btn);
  });

  $("#workCount").textContent = `${pad2(state.caseIdx + 1)} / ${pad2(list.length)}`;
  $("#workCat").textContent = `${c.cat[lang]} · ${c.year}`;
  $("#workTitle").textContent = c.name;
  $("#workDesc").textContent = c.desc[lang];
  $("#workHeroStat").innerHTML = `<strong>${c.impact[0].val}</strong><span>${c.impact[0].label[lang]}</span>`;
  $("#workTags").innerHTML = c.tags.map((t) => `<span class="w-tag">${t}</span>`).join("");

  // 4-step walkthrough
  const steps = c.steps[lang];
  const bars = $("#tourBars");
  bars.innerHTML = "";
  steps.forEach((_, idx) => {
    const b = document.createElement("button");
    b.type = "button";
    b.role = "tab";
    b.setAttribute("aria-selected", String(idx === state.caseStep));
    b.className = `tour-btn${idx === state.caseStep ? " active" : ""}`;
    b.innerHTML = `<span class="tour-num">${pad2(idx + 1)}</span><span class="tour-line"></span>`;
    b.addEventListener("click", () => {
      state.caseStep = idx;
      sound.play("tick");
      renderWork();
    });
    bars.appendChild(b);
  });
  $("#tourText").textContent = steps[state.caseStep];
  replayAnim($("#tourText"));

  $("#workPreview").innerHTML = buildCasePreviewHTML(c, state.caseStep);
  replayAnim($("#workPreview"));

  // Bottom kinetic rail
  const pins = $("#railPins");
  pins.innerHTML = "";
  list.forEach((item, idx) => {
    const p = document.createElement("button");
    p.type = "button";
    p.role = "tab";
    p.setAttribute("aria-selected", String(idx === state.caseIdx));
    p.className = `rail-pin${idx === state.caseIdx ? " active" : ""}`;
    p.style.setProperty("--pin-c", item.acc);
    p.innerHTML = `<span class="dot"></span><span>/${item.pin}</span>`;
    p.addEventListener("click", () => {
      state.caseIdx = idx;
      state.caseStep = 0;
      sound.play("dial");
      renderWork();
    });
    pins.appendChild(p);
  });
}

function initTiltCard() {
  const card = $("#tiltCard");
  card.addEventListener("pointermove", (e) => {
    if (reducedMotion()) return;
    const r = card.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    const rx = (0.5 - y) * 10;
    const ry = (x - 0.5) * 12;
    card.style.setProperty("--rx", `${rx.toFixed(2)}deg`);
    card.style.setProperty("--ry", `${ry.toFixed(2)}deg`);
    card.style.setProperty("--sx", `${(x * 100).toFixed(1)}%`);
    card.style.setProperty("--sy", `${(y * 100).toFixed(1)}%`);
  });
  card.addEventListener("pointerleave", () => {
    card.style.setProperty("--rx", "0deg");
    card.style.setProperty("--ry", "-4deg");
  });
}

// ============================================================================
// ACT 03 — STICKY SPLIT EDITORIAL ACCORDION ROWS + FACT COUNTER
// ============================================================================
function renderFacts(animate = false) {
  const facts = UI[state.lang].craft.facts;
  const f = facts[state.factIdx % facts.length];
  $("#factNum").textContent = f.val;
  $("#factLabel").textContent = f.label;
  $("#factIdx").textContent = `${pad2(state.factIdx + 1)} / ${pad2(facts.length)}`;
  if (animate) {
    replayAnim($("#factNum"));
    replayAnim($("#factLabel"));
  }
}

function renderCraftRows() {
  const rowsEl = $("#craftRows");
  const lang = state.lang;
  const t = UI[lang].craft;
  rowsEl.innerHTML = "";

  CRAFT_ITEMS.forEach((item, idx) => {
    const isOpen = idx === state.craftOpenIdx;
    const row = document.createElement("div");
    row.className = `craft-row${isOpen ? " open" : ""}`;

    row.innerHTML = `
      <button type="button" class="craft-row-btn" aria-expanded="${isOpen}">
        <span class="craft-row-title">${item.title[lang]}</span>
        <span class="craft-row-meta">
          <span class="stat-txt">${item.stat}</span>
          <span class="craft-row-plus" aria-hidden="true">+</span>
        </span>
      </button>
      <div class="craft-row-body">
        <div class="craft-row-inner">
          <p class="craft-row-desc">${item.desc[lang]}</p>
          <ul class="craft-row-list">
            ${item.deliverables[lang].map((d) => `<li>${d}</li>`).join("")}
          </ul>
          <div class="craft-row-actions">
            <button type="button" class="craft-link" data-open-modal="${idx}">${t.openFull}</button>
            <button type="button" class="craft-link" data-add-scope="${item.id}">${t.modalCta}</button>
          </div>
        </div>
      </div>
    `;

    row.querySelector(".craft-row-btn").addEventListener("click", () => {
      const opening = state.craftOpenIdx !== idx;
      state.craftOpenIdx = opening ? idx : -1;
      sound.play("tick");
      // Toggle classes in-place so CSS grid-template-rows animates smoothly
      $$("#craftRows .craft-row").forEach((el, i) => {
        const active = i === state.craftOpenIdx;
        el.classList.toggle("open", active);
        el.querySelector(".craft-row-btn").setAttribute("aria-expanded", String(active));
      });
    });

    row.querySelector(`[data-open-modal="${idx}"]`).addEventListener("click", (e) => {
      openStudioModal("craft", idx, e.clientX, e.clientY);
    });

    row.querySelector(`[data-add-scope="${item.id}"]`).addEventListener("click", () => {
      state.selectedBrief.add(item.id);
      sound.play("confirm");
      renderBrief();
      $("#contact").scrollIntoView({ behavior: "smooth" });
    });

    rowsEl.appendChild(row);
  });

  renderFacts(false);
}

// ============================================================================
// FULL-SCREEN VIEW TRANSITION MODAL (CASE STUDY & CRAFT)
// ============================================================================
function renderModalContent() {
  const lang = state.lang;
  const dlg = $("#studioModal");
  const isCase = state.modalType === "case";

  if (isCase) {
    const c = CASES[state.modalIdx];
    const t = UI[lang].work;
    dlg.style.setProperty("--dlg-acc", c.acc);
    $("#dlgKicker").textContent = `${pad2(state.modalIdx + 1)} · ${c.cat[lang]}`;
    $("#dlgCount").textContent = `${pad2(state.modalIdx + 1)} / ${pad2(CASES.length)}`;
    $("#dlgTitle").textContent = c.name;
    $("#dlgDesc").textContent = c.desc[lang];
    $("#dlgLabel1").textContent = t.modalArch;
    $("#dlgList").innerHTML = c.arch.map((a) => `<li><strong>${a.layer}:</strong>&nbsp;${a.val}</li>`).join("");
    $("#dlgCallout").textContent = c.steps[lang].join(" ");
    $("#dlgActionBtn").textContent = t.modalCta;
    $("#dlgRight").innerHTML = c.impact
      .map((m) => `<div class="dlg-spec-card"><span>${m.label[lang]}</span><strong>${m.val}</strong></div>`)
      .join("");
  } else {
    const item = CRAFT_ITEMS[state.modalIdx];
    const t = UI[lang].craft;
    dlg.style.setProperty("--dlg-acc", item.accent);
    $("#dlgKicker").textContent = item.kicker[lang];
    $("#dlgCount").textContent = `${pad2(state.modalIdx + 1)} / ${pad2(CRAFT_ITEMS.length)}`;
    $("#dlgTitle").textContent = item.title[lang];
    $("#dlgDesc").textContent = item.desc[lang];
    $("#dlgLabel1").textContent = t.modalDeliver;
    $("#dlgList").innerHTML = item.deliverables[lang].map((d) => `<li>${d}</li>`).join("");
    $("#dlgCallout").textContent = `${t.modalOutcome}: ${item.outcome[lang]}`;
    $("#dlgActionBtn").textContent = t.modalCta;
    $("#dlgRight").innerHTML = `
      <div class="dlg-spec-card"><span>STACK</span><span class="mono" style="color:${item.accent}">${item.stat}</span></div>
      <div class="dlg-spec-card"><span>DELIVERY</span><span class="mono">Production Ready</span></div>
      <div class="dlg-spec-card"><span>QUALITY</span><span class="mono" style="color:var(--ok)">98+ Lighthouse · 60fps</span></div>
    `;
  }
}

function openStudioModal(type, idx, x, y) {
  state.modalType = type;
  state.modalIdx = idx;
  sound.play("open");
  const dlg = $("#studioModal");
  withViewTransition(() => {
    renderModalContent();
    if (!dlg.open) dlg.showModal();
  }, x, y);
}

function closeStudioModal() {
  const dlg = $("#studioModal");
  if (!dlg.open) return;
  sound.play("tick");
  withViewTransition(() => dlg.close());
}

// ============================================================================
// ACT 04 — INTERACTIVE PROCESS RIBBON + LIVE STACK SYNC
// ============================================================================
function renderProcess() {
  const steps = UI[state.lang].process.steps;
  const ribbon = $("#procRibbon");
  ribbon.innerHTML = "";

  steps.forEach((s, idx) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `proc-step${idx === state.procIdx ? " active" : ""}`;
    btn.innerHTML = `
      <span class="proc-num">${s.num}</span>
      <h3>${s.title}</h3>
      <p>${s.desc}</p>
    `;
    btn.addEventListener("click", () => {
      state.procIdx = idx;
      sound.play("tick");
      renderProcess();
    });
    ribbon.appendChild(btn);
  });

  const active = steps[state.procIdx];
  $("#procStackLabel").textContent = `${active.num} · ${active.title}`;
  $("#procStackPills").innerHTML = active.stack.map((st) => `<span class="stack-pill">${st}</span>`).join("");
}

// ============================================================================
// ACT 05 — CERTIFICATES & CREDENTIALS
// ============================================================================
function renderCerts() {
  const lang = state.lang;
  const t = UI[lang].certs;
  const list =
    state.certFilter === "all"
      ? CERTIFICATES
      : CERTIFICATES.filter((c) => c.category === state.certFilter);

  $("#certsKicker").textContent = t.kicker;
  $("#certsSup").textContent = String(list.length);
  $("#certsTitle").textContent = t.title;
  $("#certsSub").textContent = t.sub;

  const filtersEl = $("#certsFilters");
  filtersEl.innerHTML = "";
  t.filters.forEach((f) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.role = "tab";
    btn.setAttribute("aria-selected", String(f.key === state.certFilter));
    btn.className = `wf-btn${f.key === state.certFilter ? " active" : ""}`;
    btn.textContent = f.label;
    btn.addEventListener("click", () => {
      state.certFilter = f.key;
      sound.play("tick");
      renderCerts();
    });
    filtersEl.appendChild(btn);
  });

  const listEl = $("#certsList");
  listEl.innerHTML = list
    .map((item) => {
      const right = item.url
        ? `<a href="${item.url}" target="_blank" rel="noopener noreferrer" class="cert-action">${t.verify} ↗</a>`
        : `<span class="cert-badge">${item.category.toUpperCase()}</span>`;
      return `
        <div class="cert-row">
          <span class="cert-year">${item.year}</span>
          <div class="cert-main">
            <span class="cert-issuer">${item.issuer}</span>
            <h3 class="cert-title">${item.title[lang]}</h3>
            <span class="cert-meta">${item.meta}</span>
          </div>
          <div>${right}</div>
        </div>
      `;
    })
    .join("");
}

// ============================================================================
// ACT 06 — ORBITAL SVG PROJECT CONFIGURATOR
// ============================================================================
function renderBriefVisual() {
  const edgesEl = $("#briefSvgEdges");
  const nodesEl = $("#briefSvgNodes");
  if (!edgesEl || !nodesEl) return;
  edgesEl.innerHTML = "";
  nodesEl.innerHTML = "";

  const cx = 230;
  const cy = 230;
  const radius = 152;
  const ns = "http://www.w3.org/2000/svg";

  const pts = BRIEF_MODULES.map((m, i) => {
    const a = (i * Math.PI * 2) / BRIEF_MODULES.length - Math.PI / 2;
    return {
      x: cx + Math.cos(a) * radius,
      y: cy + Math.sin(a) * radius,
      lx: cx + Math.cos(a) * (radius + 26),
      ly: cy + Math.sin(a) * (radius + 26),
      active: state.selectedBrief.has(m.key),
      color: m.color,
      code: pad2(i + 1),
    };
  });

  const activePts = pts.filter((p) => p.active);

  // Connect active nodes to center and sequentially to each other
  activePts.forEach((p, idx) => {
    const ray = document.createElementNS(ns, "line");
    ray.setAttribute("x1", cx);
    ray.setAttribute("y1", cy);
    ray.setAttribute("x2", p.x);
    ray.setAttribute("y2", p.y);
    ray.setAttribute("stroke", p.color);
    ray.setAttribute("stroke-width", "2");
    ray.setAttribute("stroke-opacity", "0.8");
    edgesEl.appendChild(ray);

    if (activePts.length > 1) {
      const next = activePts[(idx + 1) % activePts.length];
      const chord = document.createElementNS(ns, "line");
      chord.setAttribute("x1", p.x);
      chord.setAttribute("y1", p.y);
      chord.setAttribute("x2", next.x);
      chord.setAttribute("y2", next.y);
      chord.setAttribute("stroke", "rgba(255,255,255,0.28)");
      chord.setAttribute("stroke-width", "1.1");
      edgesEl.appendChild(chord);
    }
  });

  pts.forEach((p) => {
    if (p.active) {
      const halo = document.createElementNS(ns, "circle");
      halo.setAttribute("cx", p.x);
      halo.setAttribute("cy", p.y);
      halo.setAttribute("r", "16");
      halo.setAttribute("fill", p.color);
      halo.setAttribute("fill-opacity", "0.22");
      nodesEl.appendChild(halo);
    }

    const dot = document.createElementNS(ns, "circle");
    dot.setAttribute("cx", p.x);
    dot.setAttribute("cy", p.y);
    dot.setAttribute("r", p.active ? "7" : "4.5");
    dot.setAttribute("fill", p.active ? p.color : "#141622");
    dot.setAttribute("stroke", p.active ? "#ffffff" : "rgba(255,255,255,0.34)");
    dot.setAttribute("stroke-width", "1.6");
    nodesEl.appendChild(dot);

    const lbl = document.createElementNS(ns, "text");
    lbl.setAttribute("x", p.lx);
    lbl.setAttribute("y", p.ly + 4);
    lbl.setAttribute("text-anchor", "middle");
    lbl.setAttribute("font-family", "JetBrains Mono, monospace");
    lbl.setAttribute("font-size", "10.5");
    lbl.setAttribute("fill", p.active ? p.color : "rgba(255,255,255,0.32)");
    lbl.textContent = p.code;
    nodesEl.appendChild(lbl);
  });

  $("#briefSvgCount").textContent = `${pad2(activePts.length)}/08`;
  $("#briefSvgHub").setAttribute("stroke", activePts.length ? "#34D399" : "rgba(255,255,255,0.28)");
}

function renderBrief() {
  const lang = state.lang;
  const t = UI[lang].contact;
  const chipsEl = $("#briefChips");
  chipsEl.innerHTML = "";

  BRIEF_MODULES.forEach((m) => {
    const active = state.selectedBrief.has(m.key);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "b-chip";
    btn.setAttribute("aria-pressed", String(active));
    btn.style.setProperty("--chip-c", m.color);
    btn.innerHTML = `<span class="dot"></span><span>${m.label[lang]}</span>`;
    btn.addEventListener("click", () => {
      if (state.selectedBrief.has(m.key)) state.selectedBrief.delete(m.key);
      else state.selectedBrief.add(m.key);
      sound.play("tick");
      renderBrief();
    });
    chipsEl.appendChild(btn);
  });

  const count = state.selectedBrief.size;
  $("#briefNum").textContent = pad2(count);
  $("#briefSuffix").textContent = t.counterSuffix;

  const chosen = BRIEF_MODULES.filter((m) => state.selectedBrief.has(m.key)).map((m) => m.label[lang]);
  const msg = count === 0 ? t.empty : `${t.prefix}${chosen.join(", ")}.`;
  $("#briefText").textContent = msg;
  $("#copyBtn").textContent = t.copy;
  $("#allBtn").textContent = count === BRIEF_MODULES.length ? t.clear : t.all;

  $("#tgBtn").href =
    count === 0
      ? `https://t.me/${PROFILE.telegramUser}`
      : `https://t.me/${PROFILE.telegramUser}?text=${encodeURIComponent(msg)}`;

  renderBriefVisual();
}

// ============================================================================
// SCROLL RING & ACTIVE ACT OBSERVER
// ============================================================================
let currentAct = 0;
const RING_C = 2 * Math.PI * 12;

function updateScroll() {
  const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  const p = Math.min(1, Math.max(0, window.scrollY / max));
  $("#scrollRing").style.strokeDashoffset = String(RING_C * (1 - p));
  const act = UI[state.lang].acts[currentAct] || UI[state.lang].acts[0];
  $("#actLabel").textContent = `${act.num} · ${act.label}`;
}

function initScroll() {
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          currentAct = Number(e.target.dataset.act);
          updateScroll();
        }
      });
    },
    { threshold: 0.35 }
  );
  $$("section[data-act]").forEach((s) => io.observe(s));
  window.addEventListener("scroll", updateScroll, { passive: true });
}

// ============================================================================
// LANGUAGE APPLY & EVENTS
// ============================================================================
function applyLang(lang) {
  state.lang = lang;
  document.documentElement.lang = lang === "kg" ? "ky" : lang;
  const t = UI[lang];

  $$(".lang-btn").forEach((b) => b.classList.toggle("active", b.dataset.lang === lang));

  $("#brandName").textContent = PROFILE.brand;
  $("#navCta").textContent = t.navCta;
  $("#soundLabel").textContent = sound.enabled ? t.soundOn : t.soundOff;

  $("#heroTitle").textContent = t.hero.title;
  $("#heroSub").textContent = t.hero.sub;
  $("#heroCtaPrimary").textContent = t.hero.ctaPrimary;
  $("#heroCtaSecondary").textContent = t.hero.ctaSecondary;
  $("#heroScrollText").textContent = t.hero.scroll;

  $("#workKicker").textContent = t.work.kicker;
  $("#openCaseBtn").textContent = t.work.openCase;
  $("#discussCaseBtn").textContent = t.work.discuss;

  $("#craftKicker").textContent = t.craft.kicker;
  $("#craftTitle").textContent = t.craft.title;
  $("#craftSub").textContent = t.craft.sub;
  $("#craftCtaBtn").textContent = t.craft.cta;

  $("#procKicker").textContent = t.process.kicker;
  $("#procTitle").textContent = t.process.title;
  $("#procSub").textContent = t.process.sub;

  $("#contactKicker").textContent = t.contact.kicker;
  $("#contactTitle").textContent = t.contact.title;
  $("#contactSub").textContent = t.contact.sub;
  $("#tgBtn").textContent = t.contact.tg;

  $("#footCopy").textContent = `© ${PROFILE.year} ${PROFILE.brand}`;
  $("#footNote").textContent = t.footer.note;
  $("#footTop").textContent = t.footer.top;

  renderHeroDeck();
  renderWork();
  renderCraftRows();
  renderProcess();
  renderCerts();
  renderBrief();
  if ($("#studioModal").open) renderModalContent();
  updateScroll();
}

function initEvents() {
  $$(".lang-btn").forEach((b) =>
    b.addEventListener("click", () => {
      sound.play("tick");
      applyLang(b.dataset.lang);
    })
  );

  $("#soundToggle").addEventListener("click", () => {
    const on = sound.toggle();
    $("#soundToggle").setAttribute("aria-pressed", String(on));
    $("#soundLabel").textContent = on ? UI[state.lang].soundOn : UI[state.lang].soundOff;
  });

  $("#casePrev").addEventListener("click", () => {
    const len = getFilteredCases().length;
    state.caseIdx = (state.caseIdx - 1 + len) % len;
    state.caseStep = 0;
    sound.play("dial");
    renderWork();
  });
  $("#caseNext").addEventListener("click", () => {
    const len = getFilteredCases().length;
    state.caseIdx = (state.caseIdx + 1) % len;
    state.caseStep = 0;
    sound.play("dial");
    renderWork();
  });
  $("#factPrev").addEventListener("click", () => {
    const len = UI[state.lang].craft.facts.length;
    state.factIdx = (state.factIdx - 1 + len) % len;
    sound.play("tick");
    renderFacts(true);
  });
  $("#factNext").addEventListener("click", () => {
    const len = UI[state.lang].craft.facts.length;
    state.factIdx = (state.factIdx + 1) % len;
    sound.play("tick");
    renderFacts(true);
  });
  $("#stepPrev").addEventListener("click", () => {
    state.caseStep = (state.caseStep + 3) % 4;
    sound.play("tick");
    renderWork();
  });
  $("#stepNext").addEventListener("click", () => {
    state.caseStep = (state.caseStep + 1) % 4;
    sound.play("tick");
    renderWork();
  });

  $("#openCaseBtn").addEventListener("click", (e) => {
    const activeCase = getFilteredCases()[state.caseIdx];
    const realIdx = CASES.findIndex((c) => c.id === activeCase.id);
    openStudioModal("case", realIdx >= 0 ? realIdx : 0, e.clientX, e.clientY);
  });
  $("#discussCaseBtn").addEventListener("click", () => {
    const activeCase = getFilteredCases()[state.caseIdx];
    state.selectedBrief.add(activeCase.briefKey);
    sound.play("confirm");
    renderBrief();
    $("#contact").scrollIntoView({ behavior: "smooth" });
  });

  // Modal controls
  $("#dlgClose").addEventListener("click", closeStudioModal);
  $("#dlgPrev").addEventListener("click", () => {
    const len = state.modalType === "case" ? CASES.length : CRAFT_ITEMS.length;
    state.modalIdx = (state.modalIdx - 1 + len) % len;
    sound.play("tick");
    renderModalContent();
  });
  $("#dlgNext").addEventListener("click", () => {
    const len = state.modalType === "case" ? CASES.length : CRAFT_ITEMS.length;
    state.modalIdx = (state.modalIdx + 1) % len;
    sound.play("tick");
    renderModalContent();
  });
  $("#dlgActionBtn").addEventListener("click", () => {
    const key = state.modalType === "case" ? CASES[state.modalIdx].briefKey : CRAFT_ITEMS[state.modalIdx].id;
    state.selectedBrief.add(key);
    sound.play("confirm");
    closeStudioModal();
    renderBrief();
    setTimeout(() => $("#contact").scrollIntoView({ behavior: "smooth" }), 120);
  });

  // Brief controls
  $("#allBtn").addEventListener("click", () => {
    if (state.selectedBrief.size === BRIEF_MODULES.length) state.selectedBrief.clear();
    else BRIEF_MODULES.forEach((m) => state.selectedBrief.add(m.key));
    sound.play("tick");
    renderBrief();
  });
  $("#copyBtn").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText($("#briefText").textContent);
    } catch {
      // Ignore if clipboard API blocked
    }
    sound.play("confirm");
    $("#copyBtn").textContent = UI[state.lang].contact.copied;
    setTimeout(() => {
      $("#copyBtn").textContent = UI[state.lang].contact.copy;
    }, 1800);
  });
}

// ============================================================================
// TOAST, COMMAND PALETTE (Ctrl+K), SWIPES & SCROLL REVEAL
// ============================================================================
let toastTimer = null;
function showToast(msg) {
  const el = $("#toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
}

let cmdActiveIdx = 0;
let cmdFiltered = [];

function getCommandItems() {
  const lang = state.lang;
  const t = UI[lang];
  const items = [
    ...t.acts.map((a) => ({
      label: `${a.num} · ${a.label}`,
      tag: "SECTION",
      run: () => $(`#${a.id}`).scrollIntoView({ behavior: "smooth" }),
    })),
    ...CASES.map((c, idx) => ({
      label: `${c.name} — ${c.cat[lang]}`,
      tag: "CASE",
      run: () => {
        state.caseIdx = idx;
        state.caseStep = 0;
        renderWork();
        $("#work").scrollIntoView({ behavior: "smooth" });
      },
    })),
    {
      label: lang === "en" ? `Copy email (${PROFILE.email})` : `Скопировать email (${PROFILE.email})`,
      tag: "ACTION",
      run: async () => {
        try { await navigator.clipboard.writeText(PROFILE.email); } catch {}
        sound.play("confirm");
        showToast(`${PROFILE.email} ✓`);
      },
    },
    {
      label: `Telegram (${PROFILE.telegramHandle})`,
      tag: "LINK",
      run: () => window.open(`https://t.me/${PROFILE.telegramUser}`, "_blank", "noopener"),
    },
    {
      label: `Instagram (${PROFILE.instagramHandle})`,
      tag: "LINK",
      run: () => window.open(PROFILE.instagramUrl, "_blank", "noopener"),
    },
    {
      label: `GitHub (${PROFILE.githubHandle})`,
      tag: "LINK",
      run: () => window.open(PROFILE.githubUrl, "_blank", "noopener"),
    },
    {
      label: lang === "en" ? "Toggle sound" : "Переключить звук",
      tag: "AUDIO",
      run: () => $("#soundToggle").click(),
    },
    { label: "Language: RU", tag: "LANG", run: () => applyLang("ru") },
    { label: "Language: KG", tag: "LANG", run: () => applyLang("kg") },
    { label: "Language: EN", tag: "LANG", run: () => applyLang("en") },
  ];
  return items;
}

function renderCmdList() {
  const q = ($("#cmdInput").value || "").trim().toLowerCase();
  const all = getCommandItems();
  cmdFiltered = q ? all.filter((i) => i.label.toLowerCase().includes(q) || i.tag.toLowerCase().includes(q)) : all;
  if (cmdActiveIdx >= cmdFiltered.length) cmdActiveIdx = 0;

  const listEl = $("#cmdList");
  listEl.innerHTML = "";
  cmdFiltered.forEach((item, idx) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.role = "option";
    btn.className = `cmd-item${idx === cmdActiveIdx ? " active" : ""}`;
    btn.innerHTML = `<span>${item.label}</span><span class="cmd-item-tag">${item.tag}</span>`;
    btn.addEventListener("mouseenter", () => {
      cmdActiveIdx = idx;
      $$("#cmdList .cmd-item").forEach((el, i) => el.classList.toggle("active", i === idx));
    });
    btn.addEventListener("click", () => {
      closeCmdPalette();
      sound.play("tick");
      item.run();
    });
    listEl.appendChild(btn);
  });
}

function openCmdPalette() {
  const dlg = $("#cmdModal");
  if (dlg.open) return;
  $("#cmdOpenBtn").blur();
  sound.play("open");
  $("#cmdInput").value = "";
  cmdActiveIdx = 0;
  renderCmdList();
  dlg.showModal();
  $("#cmdInput").focus();
}

function closeCmdPalette() {
  const dlg = $("#cmdModal");
  if (dlg.open) dlg.close();
}

function initPowerControls() {
  // Command Palette button & Ctrl+K / Cmd+K
  $("#cmdOpenBtn").addEventListener("click", openCmdPalette);
  $("#cmdInput").addEventListener("input", () => {
    cmdActiveIdx = 0;
    renderCmdList();
  });
  $("#cmdModal").addEventListener("click", (e) => {
    if (e.target === $("#cmdModal")) closeCmdPalette();
  });

  window.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      if ($("#cmdModal").open) closeCmdPalette();
      else openCmdPalette();
      return;
    }

    if ($("#cmdModal").open) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        cmdActiveIdx = (cmdActiveIdx + 1) % Math.max(1, cmdFiltered.length);
        renderCmdList();
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        cmdActiveIdx = (cmdActiveIdx - 1 + Math.max(1, cmdFiltered.length)) % Math.max(1, cmdFiltered.length);
        renderCmdList();
      } else if (e.key === "Enter" && cmdFiltered[cmdActiveIdx]) {
        e.preventDefault();
        e.stopPropagation();
        const chosen = cmdFiltered[cmdActiveIdx];
        closeCmdPalette();
        sound.play("tick");
        setTimeout(() => chosen.run(), 0);
      }
      return;
    }

    if ($("#studioModal").open) {
      if (e.key === "ArrowRight") $("#dlgNext").click();
      if (e.key === "ArrowLeft") $("#dlgPrev").click();
      return;
    }

    // Left / Right arrows switch cases when Act 02 is active
    if (currentAct === 1 && !e.target.matches("input, textarea")) {
      if (e.key === "ArrowRight") $("#caseNext").click();
      if (e.key === "ArrowLeft") $("#casePrev").click();
    }
  });

  // Touch swipe on Act 02 Case Stage
  let touchStartX = 0;
  const workSec = $("#work");
  workSec.addEventListener("touchstart", (e) => {
    touchStartX = e.changedTouches[0].clientX;
  }, { passive: true });
  workSec.addEventListener("touchend", (e) => {
    const dx = e.changedTouches[0].clientX - touchStartX;
    if (Math.abs(dx) > 54) {
      if (dx < 0) $("#caseNext").click();
      else $("#casePrev").click();
    }
  }, { passive: true });

  // Gentle scroll-reveal choreography
  if (!reducedMotion()) {
    const targets = $$(".sec-head, .craft-rows, .proc-ribbon, .proc-stack-bar, .certs-list, .brief-wrap");
    targets.forEach((el) => el.classList.add("reveal"));
    const revIo = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("in");
            revIo.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );
    targets.forEach((el) => revIo.observe(el));
  }
}

// Boot
initHeroCanvas();
initTiltCard();
initMagneticButtons();
initEvents();
initPowerControls();
applyLang("ru");
initScroll();
