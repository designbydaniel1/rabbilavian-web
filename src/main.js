import "./styles/main.css";
import { loadCatalog } from "./services/catalog.js";
import { library } from "./services/library.js";
import { downloads } from "./services/downloads.js";
import { player } from "./services/player.js";
import { createTranslator } from "./i18n/translations.js";
import { IC, esc, fmtClock, fmtNum } from "./components/icons.js";
import {
  renderDesktopPlayerBar,
  renderMobileMiniPlayer,
  renderQueueDrawer,
  renderFullPlayerModal,
} from "./components/playerUI.js";
import {
  renderHomeView,
  renderSeriesView,
  renderDonateView,
  renderSavedView,
  renderMoreView,
  renderInlineSearchView,
  renderSearchResultsHTML,
} from "./views/pages.js";
import { LINKS } from "./config/links.js";

const ui = {
  catalog: null,
  error: null,
  tab: "home", // home | series | donate | saved | more
  selectedSeriesId: null,
  selectedTopicId: null,
  seriesOldestFirst: false,
  langFilter: "all",
  savedMode: "saved",
  homeLimit: 24,
  detailLimit: 30,
  showSearch: false,
  searchQuery: "",
  searchScope: "all",
  showQueue: false,
  showFullPlayer: false,
};

const VALID_TABS = new Set(["home", "series", "donate", "saved", "more"]);

function seriesSlug(s) {
  if (!s) return "";
  const latin = (s.title || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return latin ? `${latin}-${s.id}` : String(s.id);
}

function resolveSeriesParam(param, catalog) {
  if (!param || !catalog) return null;
  const decoded = decodeURIComponent(param);
  if (catalog.playlistById.has(decoded)) return decoded;
  const tail = decoded.split("-").pop();
  if (tail && catalog.playlistById.has(tail)) return tail;
  const needle = decoded.toLowerCase();
  const match = catalog.playlists.find((s) => seriesSlug(s).startsWith(needle));
  return match ? match.id : null;
}

function currentRouteHash() {
  if (ui.showSearch) {
    const q = (ui.searchQuery || "").trim();
    return q ? `#/search?q=${encodeURIComponent(q)}` : "#/search";
  }
  if (ui.tab === "series" && ui.selectedSeriesId && ui.catalog) {
    const s = ui.catalog.playlistById.get(ui.selectedSeriesId);
    if (s) return `#/series/${seriesSlug(s)}`;
  }
  if (ui.tab === "series" && ui.selectedTopicId) {
    return `#/topic/${encodeURIComponent(ui.selectedTopicId)}`;
  }
  if (ui.tab === "home") return "#/";
  return `#/${ui.tab}`;
}

function syncRouteHash({ replace = false } = {}) {
  const next = currentRouteHash();
  if (window.location.hash === next) return;
  if (replace) {
    history.replaceState(null, "", next);
  } else {
    history.pushState(null, "", next);
  }
}

function applyHashRoute(hashStr = window.location.hash) {
  const raw = (hashStr || "").replace(/^#\/?/, "");
  const [pathPart, queryPart] = raw.split("?");
  const parts = (pathPart || "").split("/").filter(Boolean);
  const first = (parts[0] || "").toLowerCase();
  const second = parts.slice(1).join("/");

  ui.showQueue = false;
  ui.detailLimit = 30;

  if (first === "search") {
    const params = new URLSearchParams(queryPart || "");
    ui.showSearch = true;
    ui.searchQuery = params.get("q") || "";
    ui.selectedSeriesId = null;
    ui.selectedTopicId = null;
    return true;
  }

  ui.showSearch = false;
  if (first === "series") {
    ui.tab = "series";
    ui.selectedTopicId = null;
    ui.selectedSeriesId = second ? resolveSeriesParam(second, ui.catalog) : null;
    return true;
  }
  if (first === "topic" && second) {
    ui.tab = "series";
    ui.selectedSeriesId = null;
    const tpId = decodeURIComponent(second);
    ui.selectedTopicId = ui.catalog?.topics?.byId?.has(tpId) ? tpId : null;
    return true;
  }
  if (VALID_TABS.has(first)) {
    ui.tab = first;
    ui.selectedSeriesId = null;
    ui.selectedTopicId = null;
    return true;
  }

  ui.tab = "home";
  ui.selectedSeriesId = null;
  ui.selectedTopicId = null;
  return true;
}

function updateDocumentTitle(lang, t) {
  const brand = t("brand");
  if (ui.showSearch) {
    document.title = `${t("searchLabel")} — ${brand}`;
  } else if (ui.tab === "series" && ui.selectedSeriesId && ui.catalog) {
    const s = ui.catalog.playlistById.get(ui.selectedSeriesId);
    const name = s ? (lang === "fa" && s.titleFa ? s.titleFa : s.title) : t("seriesTitle");
    document.title = `${name} — ${brand}`;
  } else if (ui.tab === "series" && ui.selectedTopicId && ui.catalog) {
    const tp = ui.catalog.topics.byId.get(ui.selectedTopicId);
    const name = tp ? (lang === "fa" && tp.nameFa ? tp.nameFa : tp.name) : t("topicsTitle");
    document.title = `${name} — ${brand}`;
  } else if (ui.tab !== "home") {
    document.title = `${t(`nav.${ui.tab}`)} — ${brand}`;
  } else {
    document.title = `${brand} — ${t("brandSub")}`;
  }
}

let toastTimer = null;
function showToast(message) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
}

function applyThemeAndDirection() {
  const root = document.documentElement;
  const theme = library.theme;
  if (theme === "light" || theme === "dark") {
    root.setAttribute("data-theme", theme);
  } else {
    root.removeAttribute("data-theme"); // Auto (prefers-color-scheme)
  }
  const lang = library.lang;
  root.lang = lang;
  root.dir = lang === "fa" ? "rtl" : "ltr";
}

function fallbackCopy(text) {
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.top = "-9999px";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

function copyText(text, onDone) {
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).then(onDone, () => {
      fallbackCopy(text);
      onDone();
    });
    return;
  }
  fallbackCopy(text);
  onDone();
}

function shareEpisode(ep, t) {
  const url = new URL(window.location.href);
  url.searchParams.set("shiur", ep.id);
  if (player.current?.id === ep.id && player.currentTime > 5) {
    url.searchParams.set("t", String(Math.floor(player.currentTime)));
  } else {
    url.searchParams.delete("t");
  }
  const shareUrl = url.toString();
  if (navigator.share) {
    navigator.share({ title: ep.title, text: `${ep.title} — Rabbi Lavian`, url: shareUrl }).catch(() => {});
    return;
  }
  copyText(shareUrl, () => showToast(t("toastLinkCopied")));
}

function shareApp(t) {
  const shareUrl = window.location.origin + window.location.pathname;
  if (navigator.share) {
    navigator.share({ title: "Rabbi Lavian", text: "Listen to Rabbi Lavian's shiurim", url: shareUrl }).catch(() => {});
    return;
  }
  copyText(shareUrl, () => showToast(t("toastLinkCopied")));
}

/** Lightweight live DOM tick so audio time updates never disturb focus or scroll */
function syncTimeUI() {
  const ep = player.current;
  if (!ep) return;
  const dur = player.duration || ep.duration || 1;
  const cur = Math.min(player.currentTime, dur);
  const rem = Math.max(0, dur - cur);
  const pct = Math.min(1, Math.max(0, cur / dur));

  const setText = (sel, txt) => {
    const el = document.querySelector(`[data-el="${sel}"]`);
    if (el) el.textContent = txt;
  };
  const setVal = (sel, val, max) => {
    const el = document.querySelector(`[data-el="${sel}"]`);
    if (el && document.activeElement !== el) {
      el.max = String(Math.max(1, Math.floor(max)));
      el.value = String(Math.floor(val));
    }
  };

  setText("player-cur", fmtClock(cur));
  setText("player-rem", `−${fmtClock(rem)}`);
  setVal("player-range", cur, dur);
  setText("full-cur", fmtClock(cur));
  setText("full-rem", `−${fmtClock(rem)}`);
  setVal("full-range", cur, dur);

  const mini = document.querySelector('[data-el="mini-progress"]');
  if (mini) mini.style.width = `${(pct * 100).toFixed(1)}%`;

  document.querySelectorAll(`[data-ring-ep="${CSS.escape(ep.id)}"]`).forEach((circle) => {
    const circ = parseFloat(circle.getAttribute("data-circ") || "0");
    if (circ > 0) {
      circle.style.opacity = pct > 0 ? "1" : "0";
      circle.style.strokeDashoffset = String(circ * (1 - Math.max(0.02, pct)));
    }
  });
}

function render() {
  applyThemeAndDirection();
  const lang = library.lang;
  const t = createTranslator(lang);
  const root = document.getElementById("app");
  if (!root) return;

  if (!ui.catalog) {
    root.innerHTML = `
      <div class="app-shell" style="align-items:center; justify-content:center; padding:24px; text-align:center;">
        <img src="./icons/avatar.jpg" alt="Rabbi Lavian" style="width:72px; height:72px; border-radius:999px; object-fit:cover; margin-bottom:14px;" />
        <div style="font-size:16px; font-weight:700;">${esc(ui.error ? t("loadError") : t("loading"))}</div>
      </div>
    `;
    return;
  }

  const catalog = ui.catalog;
  updateDocumentTitle(lang, t);
  const statsLabel = `${fmtNum(catalog.playlists.length, lang)} ${t("seriesUnit")} · ${fmtNum(catalog.episodes.length, lang)} ${t("shiurimUnit")}`;

  // 5-item primary navigation with Donate right in the middle (#3 of 5)
  const navItems = [
    { id: "home", label: t("nav.home"), icon: IC.wave },
    { id: "series", label: t("nav.series"), icon: IC.stack },
    { id: "donate", label: t("nav.donate"), icon: IC.heart(ui.tab === "donate") },
    { id: "saved", label: t("nav.saved"), icon: IC.bookmark(ui.tab === "saved") },
    { id: "more", label: t("nav.more"), icon: IC.more },
  ];

  let pageHtml = "";
  if (ui.showSearch) {
    pageHtml = renderInlineSearchView({
      catalog,
      lang,
      t,
      searchQuery: ui.searchQuery,
      searchScope: ui.searchScope,
    });
  } else if (ui.tab === "home") {
    pageHtml = renderHomeView({ catalog, lang, t, langFilter: ui.langFilter, homeLimit: ui.homeLimit });
  } else if (ui.tab === "series") {
    pageHtml = renderSeriesView({
      catalog,
      lang,
      t,
      selectedSeriesId: ui.selectedSeriesId,
      selectedTopicId: ui.selectedTopicId,
      seriesOldestFirst: ui.seriesOldestFirst,
      langFilter: ui.langFilter,
      detailLimit: ui.detailLimit,
    });
  } else if (ui.tab === "donate") {
    pageHtml = renderDonateView({ t });
  } else if (ui.tab === "saved") {
    pageHtml = renderSavedView({ catalog, lang, t, savedMode: ui.savedMode });
  } else {
    pageHtml = renderMoreView({ lang, t });
  }

  const scrollEl = document.querySelector(".main-canvas");
  const prevScroll = scrollEl ? scrollEl.scrollTop : 0;

  root.innerHTML = `
    <div class="app-shell">
      <a href="#main-content" class="skip-link">${esc(lang === "fa" ? "رفتن به محتوای اصلی" : "Skip to main content")}</a>
      <div class="app-body">
        <!-- Desktop Sidebar (64px flush brand header matching top-header; clean 5-item nav only) -->
        <aside class="sidebar" aria-label="Sidebar navigation">
          <button type="button" class="sidebar-brand" data-action="nav" data-tab="home" aria-label="${esc(t("brand"))}">
            <img src="./icons/avatar.jpg" alt="" class="brand-avatar" />
            <div class="brand-text">
              <div class="brand-title">${esc(t("brand"))}</div>
              <div class="brand-sub">${esc(t("brandSub"))}</div>
            </div>
          </button>

          <div class="sidebar-scroll">
            <nav class="nav-list" aria-label="Main navigation">
              ${navItems.map((n) => {
                const active = !ui.showSearch && ui.tab === n.id && !ui.selectedSeriesId && !ui.selectedTopicId;
                return `
                  <button type="button" class="nav-btn ${active ? "active" : ""}" data-action="nav" data-tab="${n.id}" ${active ? 'aria-current="page"' : ""}>
                    ${n.icon}
                    <span>${esc(n.label)}</span>
                  </button>
                `;
              }).join("")}
            </nav>

            <div class="sidebar-footer">${esc(statsLabel)}</div>
          </div>
        </aside>

        <!-- Main Column -->
        <div class="main-col">
          <!-- Flush 64px Top Header: Real inline Search input, no dark mode icon -->
          <header class="top-header">
            <button type="button" class="mobile-brand" data-action="nav" data-tab="home" aria-label="${esc(t("brand"))}">
              <img src="./icons/avatar.jpg" alt="" class="brand-avatar" style="width:34px; height:34px;" />
              <div class="brand-text">
                <div class="brand-title">${esc(t("brand"))}</div>
                <div class="brand-sub" style="font-size:11px;">${esc(statsLabel)}</div>
              </div>
            </button>

            <div class="search-trigger-bar">
              <span class="search-icon" aria-hidden="true">${IC.search}</span>
              <input
                id="global-search-input"
                type="search"
                value="${esc(ui.searchQuery)}"
                placeholder="${esc(t("searchPlaceholder"))}"
                autocomplete="off"
                aria-label="${esc(t("searchLabel"))}"
              />
              ${ui.showSearch || ui.searchQuery
                ? `<button type="button" class="icon-btn-subtle" style="width:26px; height:26px;" data-action="close-search" aria-label="Clear search">${IC.close}</button>`
                : `<kbd class="kbd-hint" aria-hidden="true">/</kbd>`}
            </div>

            <div class="header-actions">
              <div class="lang-switch" role="group" aria-label="Language">
                <button type="button" class="${lang === "en" ? "active" : ""}" data-action="set-lang" data-value="en" aria-pressed="${lang === "en"}">EN</button>
                <button type="button" class="${lang === "fa" ? "active" : ""}" data-action="set-lang" data-value="fa" aria-pressed="${lang === "fa"}">فارسی</button>
              </div>
              <button type="button" class="mobile-search-btn" data-action="open-search" aria-label="${esc(t("searchLabel"))}">${IC.search}</button>
            </div>
          </header>

          <main id="main-content" class="main-canvas" tabindex="-1">${pageHtml}</main>
        </div>
      </div>

      ${renderDesktopPlayerBar({ lang, t, showQueue: ui.showQueue })}
      ${renderMobileMiniPlayer({ lang, t })}

      <!-- Mobile 5-Tab Bottom Bar (Donate right in the middle) -->
      <nav class="mobile-tab-bar" aria-label="Bottom navigation">
        ${navItems.map((n) => {
          const active = !ui.showSearch && ui.tab === n.id;
          return `
            <button type="button" class="mobile-tab-btn ${active ? "active" : ""}" data-action="nav" data-tab="${n.id}" ${active ? 'aria-current="page"' : ""}>
              ${n.icon}
              <span>${esc(n.label)}</span>
            </button>
          `;
        }).join("")}
      </nav>

      ${renderQueueDrawer({ lang, t, showQueue: ui.showQueue })}
      ${renderFullPlayerModal({ lang, t, showFullPlayer: ui.showFullPlayer })}
    </div>
  `;

  const newScroll = document.querySelector(".main-canvas");
  if (newScroll && prevScroll > 0) newScroll.scrollTop = prevScroll;
}

// Event Delegation
document.addEventListener("click", async (e) => {
  const target = e.target.closest("[data-action]");
  if (!target || !ui.catalog) return;

  const action = target.getAttribute("data-action");
  const lang = library.lang;
  const t = createTranslator(lang);

  if (action === "play") {
    e.stopPropagation();
    const id = target.getAttribute("data-id");
    const ep = ui.catalog.byId.get(id);
    const sourceType = target.getAttribute("data-source-type") || "feed";
    const sourceId = target.getAttribute("data-source-id") || "";
    const source = sourceType === "series" && sourceId ? { type: "series", id: sourceId } : { type: "feed" };
    player.play(ep, source);
    return;
  }

  if (action === "toggle-play") {
    e.stopPropagation();
    player.togglePlayPause();
    return;
  }

  if (action === "skip") {
    e.stopPropagation();
    player.skip(Number(target.getAttribute("data-delta") || 0));
    return;
  }

  if (action === "cycle-rate") {
    e.stopPropagation();
    player.cycleRate();
    return;
  }

  if (action === "toggle-save") {
    e.stopPropagation();
    const id = target.getAttribute("data-id");
    const isNowSaved = library.toggleSaved(id);
    showToast(isNowSaved ? t("toastSaved") : t("toastUnsaved"));
    return;
  }

  if (action === "download") {
    e.stopPropagation();
    const id = target.getAttribute("data-id");
    const ep = ui.catalog.byId.get(id);
    const res = await downloads.download(ep);
    if (res.removed) showToast(t("toastDownloadRemoved"));
    else if (res.cached) showToast(t("toastDownloaded"));
    else if (res.fallback) showToast(t("toastDownloadFailed"));
    return;
  }

  if (action === "share") {
    e.stopPropagation();
    const ep = ui.catalog.byId.get(target.getAttribute("data-id"));
    if (ep) shareEpisode(ep, t);
    return;
  }

  if (action === "share-app") {
    shareApp(t);
    return;
  }

  if (action === "queue-add") {
    e.stopPropagation();
    player.addToQueue(target.getAttribute("data-id"));
    showToast(t("toastQueued"));
    return;
  }

  if (action === "queue-remove") {
    e.stopPropagation();
    player.removeFromQueue(target.getAttribute("data-id"));
    return;
  }

  if (action === "toggle-queue") {
    e.stopPropagation();
    ui.showQueue = !ui.showQueue;
    render();
    return;
  }

  if (action === "open-full-player") {
    ui.showFullPlayer = true;
    ui.showQueue = false;
    render();
    return;
  }

  if (action === "close-full-player") {
    ui.showFullPlayer = false;
    render();
    return;
  }

  if (action === "nav") {
    ui.tab = target.getAttribute("data-tab");
    ui.selectedSeriesId = null;
    ui.selectedTopicId = null;
    ui.showSearch = false;
    ui.showQueue = false;
    syncRouteHash();
    render();
    const mc = document.querySelector(".main-canvas");
    if (mc) mc.scrollTop = 0;
    return;
  }

  if (action === "open-series") {
    ui.tab = "series";
    ui.selectedSeriesId = target.getAttribute("data-id");
    ui.selectedTopicId = null;
    ui.detailLimit = 30;
    ui.showSearch = false;
    syncRouteHash();
    render();
    const mc = document.querySelector(".main-canvas");
    if (mc) mc.scrollTop = 0;
    return;
  }

  if (action === "open-topic") {
    ui.tab = "series";
    ui.selectedTopicId = target.getAttribute("data-id");
    ui.selectedSeriesId = null;
    ui.detailLimit = 30;
    ui.showSearch = false;
    syncRouteHash();
    render();
    const mc = document.querySelector(".main-canvas");
    if (mc) mc.scrollTop = 0;
    return;
  }

  if (action === "clear-subview") {
    ui.selectedSeriesId = null;
    ui.selectedTopicId = null;
    syncRouteHash();
    render();
    return;
  }

  if (action === "toggle-series-order") {
    ui.seriesOldestFirst = !ui.seriesOldestFirst;
    render();
    return;
  }

  if (action === "lang-filter") {
    ui.langFilter = target.getAttribute("data-value");
    ui.homeLimit = 24;
    render();
    return;
  }

  if (action === "saved-mode") {
    ui.savedMode = target.getAttribute("data-value");
    render();
    return;
  }

  if (action === "load-more-home") {
    ui.homeLimit += 36;
    render();
    return;
  }

  if (action === "load-more-detail") {
    ui.detailLimit += 40;
    render();
    return;
  }

  if (action === "set-lang") {
    library.setLang(target.getAttribute("data-value"));
    return;
  }

  if (action === "set-theme") {
    library.setTheme(target.getAttribute("data-value"));
    return;
  }

  if (action === "open-search") {
    ui.showSearch = true;
    ui.showQueue = false;
    syncRouteHash();
    render();
    setTimeout(() => {
      const mobileInput = document.getElementById("mobile-search-input");
      const desktopInput = document.getElementById("global-search-input");
      const el = window.innerWidth <= 820 ? (mobileInput || desktopInput) : (desktopInput || mobileInput);
      el?.focus();
    }, 20);
    return;
  }

  if (action === "close-search") {
    ui.showSearch = false;
    ui.searchQuery = "";
    syncRouteHash();
    render();
    return;
  }

  if (action === "search-scope") {
    ui.searchScope = target.getAttribute("data-value");
    render();
    setTimeout(() => {
      const el = window.innerWidth <= 820
        ? document.getElementById("mobile-search-input")
        : document.getElementById("global-search-input");
      el?.focus();
    }, 10);
    return;
  }

  if (action === "copy-zelle" && LINKS.zelleEmail) {
    copyText(LINKS.zelleEmail, () => showToast(t("toastZelleCopied")));
  }
});

// Scrubber & Live Inline Search Input handling
document.addEventListener("input", (e) => {
  const target = e.target;
  if (target.matches('[data-el="player-range"], [data-el="full-range"]')) {
    player.seek(Number(target.value));
    return;
  }
  if ((target.id === "global-search-input" || target.id === "mobile-search-input") && ui.catalog) {
    ui.searchQuery = target.value;
    const caret = target.selectionStart;
    if (!ui.showSearch) {
      ui.showSearch = true;
      ui.showQueue = false;
      syncRouteHash();
      render();
      const refocused = document.getElementById(target.id);
      if (refocused) {
        refocused.focus();
        try { refocused.setSelectionRange(caret, caret); } catch { /* ignore */ }
      }
      return;
    }
    syncRouteHash({ replace: true });
    const body = document.getElementById("search-results-body");
    if (body) {
      const lang = library.lang;
      body.innerHTML = renderSearchResultsHTML({
        catalog: ui.catalog,
        lang,
        t: createTranslator(lang),
        query: ui.searchQuery,
        scope: ui.searchScope,
      });
    }
  }
});

// Keyboard Shortcuts (Space, Left/Right, /, Cmd+K, Q, Escape)
document.addEventListener("keydown", (e) => {
  const tag = (e.target?.tagName || "").toLowerCase();
  const typing = tag === "input" || tag === "textarea";

  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    ui.showSearch = true;
    syncRouteHash();
    render();
    setTimeout(() => document.getElementById("global-search-input")?.focus(), 20);
    return;
  }

  if (e.key === "Escape") {
    if (ui.showSearch) { ui.showSearch = false; ui.searchQuery = ""; syncRouteHash(); render(); }
    else if (ui.showFullPlayer) { ui.showFullPlayer = false; render(); }
    else if (ui.showQueue) { ui.showQueue = false; render(); }
    return;
  }

  if (typing) return;

  if ((e.key === "Enter" || e.key === " ") && e.target?.matches?.('[role="link"][data-action]')) {
    e.preventDefault();
    e.target.click();
    return;
  }

  if (e.key === "/") {
    e.preventDefault();
    ui.showSearch = true;
    syncRouteHash();
    render();
    setTimeout(() => document.getElementById("global-search-input")?.focus(), 20);
  } else if (e.code === "Space" && player.current) {
    e.preventDefault();
    player.togglePlayPause();
  } else if (e.key === "ArrowLeft" && player.current) {
    e.preventDefault();
    player.skip(-15);
  } else if (e.key === "ArrowRight" && player.current) {
    e.preventDefault();
    player.skip(30);
  } else if (e.key.toLowerCase() === "q" && player.current) {
    ui.showQueue = !ui.showQueue;
    render();
  }
});

// Subscriptions
library.subscribe(() => render());
downloads.subscribe(() => render());
player.onState(() => render());
player.onTime(() => syncTimeUI());

// Browser Back/Forward & manual hash edits
function onRouteChange() {
  if (!ui.catalog) return;
  applyHashRoute();
  render();
  const mc = document.querySelector(".main-canvas");
  if (mc) mc.scrollTop = 0;
}
window.addEventListener("hashchange", onRouteChange);
window.addEventListener("popstate", onRouteChange);

// Bootstrap
async function init() {
  applyThemeAndDirection();
  render();
  try {
    const catalog = await loadCatalog();
    ui.catalog = catalog;
    player.setCatalog(catalog);

    // Apply URL hash route (#/donate, #/series/<slug>, #/topic/<id>, etc.)
    if (window.location.hash) {
      applyHashRoute();
    } else {
      syncRouteHash({ replace: true });
    }

    // Handle deep link (?shiur=<id>&t=<seconds>)
    const params = new URLSearchParams(window.location.search);
    const deepId = params.get("shiur");
    const deepTime = Number(params.get("t") || 0);
    if (deepId && catalog.byId.has(deepId)) {
      const ep = catalog.byId.get(deepId);
      player.current = ep;
      player.duration = ep.duration || 0;
      player.currentTime = Number.isFinite(deepTime) && deepTime > 0 ? deepTime : library.getPosition(ep.id);
      ui.showFullPlayer = true;
    }
    render();
  } catch (err) {
    ui.error = err;
    render();
  }

  // Register PWA Service Worker in production builds only
  if (import.meta.env.PROD && "serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
}

init();
