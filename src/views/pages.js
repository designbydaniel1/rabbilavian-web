// All 5 primary views (Shiurim, Series, Donate, Saved, More) + Global Search Overlay

import { IC, esc, fmtDate, fmtMins, fmtNum, isRtlText } from "../components/icons.js";
import { renderEpisodeRow, renderPlayRingButton, renderArtworkBox } from "../components/episodeRow.js";
import { library } from "../services/library.js";
import { player } from "../services/player.js";
import { LINKS } from "../config/links.js";

function seriesTitle(s, lang) {
  return lang === "fa" && s.titleFa ? s.titleFa : s.title;
}

function topicTitle(tp, lang) {
  return lang === "fa" && tp.nameFa ? tp.nameFa : tp.name;
}

function renderLangFilters(activeFilter, t) {
  const opts = [
    ["all", t("langAll")],
    ["fa", t("langFa")],
    ["en", t("langEn")],
    ["he", t("langHe")],
  ];
  return `
    <div class="filter-pills" role="group" aria-label="Language filter">
      ${opts.map(([code, label]) => `
        <button type="button" class="filter-pill ${activeFilter === code ? "active" : ""}" data-action="lang-filter" data-value="${code}">${esc(label)}</button>
      `).join("")}
    </div>
  `;
}

export function renderHomeView({ catalog, lang, t, langFilter, homeLimit }) {
  const latest = catalog.episodes[0];
  const latestPlaying = latest && player.current?.id === latest.id && player.isPlaying;

  const featured = catalog.featuredPlaylist;
  const featuredFirst = featured?.episodes[0] || latest;
  const featuredPlaying = featuredFirst && player.current?.id === featuredFirst.id && player.isPlaying;

  // Dedicated Continue Listening row: ONLY shown when user has unfinished shiurim!
  const started = library.continueListening(catalog.byId, 3);

  const feedPool = langFilter === "all"
    ? catalog.episodes
    : catalog.episodes.filter((e) => e.lang === langFilter);
  const shownEpisodes = feedPool.slice(0, homeLimit);
  const hasMore = shownEpisodes.length < feedPool.length;

  return `
    <div class="content-wrap">
      <!-- 2-Tile Hero Row: Navy Blue LATEST SHIUR + FEATURED PLAYLIST -->
      <section class="hero-grid" aria-label="Featured">
        ${latest ? `
          <div class="hero-latest">
            <div class="hero-eyebrow">
              <span>${esc(t("latestBadge"))}</span>
              <span>${esc(fmtDate(latest.date || latest.uploaded, lang))} · ${esc(fmtMins(latest.duration, t("minUnit")))}</span>
            </div>
            <div class="hero-main">
              <div class="hero-cover" style="background:rgba(255,255,255,0.12);">
                <img src="${esc(latest.artwork || "./icons/avatar.jpg")}" alt="Rabbi Lavian" />
              </div>
              <h1 class="hero-title" dir="${isRtlText(latest.title) ? "rtl" : "ltr"}">${esc(latest.title)}</h1>
            </div>
            <div class="hero-footer">
              <span class="hero-speaker">${esc(t("brand"))}</span>
              <button type="button" class="pill-btn pill-btn-white" data-action="play" data-id="${esc(latest.id)}" data-source-type="feed">
                ${latestPlaying ? IC.pause(15) : IC.play(15)}
                <span>${esc(latestPlaying ? t("pause") : t("play"))}</span>
              </button>
            </div>
          </div>
        ` : ""}

        ${featured ? `
          <div class="hero-featured" data-action="open-series" data-id="${esc(featured.id)}">
            <div class="hero-eyebrow">
              <span class="hero-eyebrow-label">
                <span class="library-dot" style="background:var(--blue); width:7px; height:7px;"></span>
                ${esc(t("featuredPlaylist"))}
              </span>
              <span class="hero-eyebrow-meta">${esc(fmtDate(featured.updated, lang))} · ${esc(fmtNum(featured.count, lang))} ${esc(t("shiurimUnit"))}</span>
            </div>
            <div class="hero-main">
              <div class="hero-cover" style="background:${esc(featured.color)};">
                ${featured.artwork ? `<img src="${esc(featured.artwork)}" alt="" />` : esc(featured.badge || "RL")}
              </div>
              <div style="min-width:0; flex:1;">
                <h2 class="hero-title">${esc(seriesTitle(featured, lang))}</h2>
                ${featuredFirst ? `<div class="hero-subtitle" dir="${isRtlText(featuredFirst.title) ? "rtl" : "ltr"}">${esc(featuredFirst.title)}</div>` : ""}
              </div>
            </div>
            <div class="hero-footer">
              <span class="text-link-blue">${esc(t("openSeries"))} →</span>
              ${featuredFirst ? `
                <button type="button" class="pill-btn pill-btn-blue" data-action="play" data-id="${esc(featuredFirst.id)}" data-source-type="series" data-source-id="${esc(featured.id)}">
                  ${featuredPlaying ? IC.pause(15) : IC.play(15)}
                  <span>${esc(featuredPlaying ? t("pause") : t("playLatest"))}</span>
                </button>
              ` : ""}
            </div>
          </div>
        ` : ""}
      </section>

      <!-- Dedicated Continue Listening Row (above Series; completely hidden when empty) -->
      ${started.length > 0 ? `
        <section aria-label="${esc(t("continueListening"))}">
          <div class="section-head">
            <div class="section-title-group">
              <h2 class="section-title">${esc(t("continueListening"))}</h2>
              <span class="section-note">${esc(fmtNum(started.length, lang))} ${esc(lang === "en" && started.length === 1 ? "shiur" : t("shiurimUnit"))}</span>
            </div>
          </div>
          <div class="continue-grid">
            ${started.map((ep) => {
              const prog = player.current?.id === ep.id && (player.duration || ep.duration)
                ? player.currentTime / (player.duration || ep.duration)
                : (library.progress(ep) || 0);
              const total = (player.current?.id === ep.id && player.duration) ? player.duration : (ep.duration || 0);
              const remMin = total > 0 ? Math.max(1, Math.round((total * (1 - prog)) / 60)) : 1;
              return `
                <article class="continue-card" data-action="play" data-id="${esc(ep.id)}" data-source-type="feed">
                  ${renderArtworkBox(ep, "ep-art")}
                  <div class="ep-info">
                    <div class="ep-title" dir="${isRtlText(ep.title) ? "rtl" : "ltr"}" style="text-align:${lang === "fa" ? "right" : (isRtlText(ep.title) ? "right" : "left")};">${esc(ep.title)}</div>
                    <div class="ep-meta">${esc(fmtDate(ep.date || ep.uploaded, lang))} · ${esc(fmtNum(remMin, lang))} ${esc(t("leftUnit"))}</div>
                  </div>
                  ${renderPlayRingButton(ep, { size: 42, strokeWidth: 3.5, sourceType: "feed", t })}
                </article>
              `;
            }).join("")}
          </div>
        </section>
      ` : ""}

      <!-- Series Strip -->
      <section aria-label="${esc(t("seriesTitle"))}">
        <div class="section-head">
          <h2 class="section-title">${esc(t("seriesTitle"))}</h2>
          <button type="button" class="text-link-blue" data-action="nav" data-tab="series">${esc(t("seeAll"))} (${esc(fmtNum(catalog.playlists.length, lang))})</button>
        </div>
        <div class="series-strip">
          ${catalog.playlists.slice(0, 5).map((s) => `
            <button type="button" class="series-card" data-action="open-series" data-id="${esc(s.id)}">
              <div class="series-tile-icon" style="background:${esc(s.color)};">
                ${s.artwork ? `<img src="${esc(s.artwork)}" alt="" loading="lazy" />` : esc(s.badge || "RL")}
              </div>
              <div>
                <div class="series-card-title">${esc(seriesTitle(s, lang))}</div>
                <div class="series-card-sub">${esc(fmtNum(s.count, lang))} ${esc(t("shiurimUnit"))}</div>
              </div>
            </button>
          `).join("")}
        </div>
      </section>

      <!-- Latest Shiurim + Language Filter Pills -->
      <section aria-label="${esc(t("latestShiurim"))}">
        <div class="section-head">
          <div class="section-title-group">
            <h2 class="section-title">${esc(t("latestShiurim"))}</h2>
            <span class="section-note">${esc(fmtNum(feedPool.length, lang))} ${esc(t("shiurimUnit"))}</span>
          </div>
          ${renderLangFilters(langFilter, t)}
        </div>
        <div class="episode-grid">
          ${shownEpisodes.map((ep) => renderEpisodeRow(ep, { lang, t, sourceType: "feed" })).join("")}
        </div>
        ${hasMore ? `
          <div class="load-more-wrap">
            <button type="button" class="load-more-btn" data-action="load-more-home">${esc(t("showMore"))}</button>
          </div>
        ` : ""}
      </section>
    </div>
  `;
}

export function renderSeriesView({ catalog, lang, t, selectedSeriesId, selectedTopicId, seriesOldestFirst, langFilter, detailLimit }) {
  if (selectedSeriesId) {
    const s = catalog.playlistById.get(selectedSeriesId);
    if (!s) return `<div class="content-wrap"><p>${esc(t("noResults"))}</p></div>`;
    let eps = seriesOldestFirst ? [...s.episodes].reverse() : s.episodes;
    if (langFilter !== "all") eps = eps.filter((e) => e.lang === langFilter);
    const shown = eps.slice(0, detailLimit);
    const first = eps[0];
    return `
      <div class="content-wrap">
        <div>
          <button type="button" class="text-link-blue" data-action="clear-subview">← ${esc(t("seriesTitle"))}</button>
        </div>
        <section class="surface-card" style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:16px;">
          <div style="display:flex; align-items:center; gap:16px; min-width:0; flex:1;">
            <div class="hero-cover" style="width:76px; height:76px; background:${esc(s.color)};">
              ${s.artwork ? `<img src="${esc(s.artwork)}" alt="" />` : esc(s.badge || "RL")}
            </div>
            <div style="min-width:0;">
              <h1 style="margin:0; font-size:22px; font-weight:800;">${esc(seriesTitle(s, lang))}</h1>
              <p style="margin:4px 0 0; font-size:13px; color:var(--secondary);">${esc(fmtNum(s.count, lang))} ${esc(t("shiurimUnit"))}</p>
              ${first ? `
                <button type="button" class="pill-btn pill-btn-blue" style="margin-top:10px;" data-action="play" data-id="${esc(first.id)}" data-source-type="series" data-source-id="${esc(s.id)}">
                  ${IC.play(15)}
                  <span>${esc(seriesOldestFirst ? t("playFromStart") : t("playLatest"))}</span>
                </button>
              ` : ""}
            </div>
          </div>
          <div style="display:flex; flex-wrap:wrap; align-items:center; gap:10px;">
            ${renderLangFilters(langFilter, t)}
            <button type="button" class="queue-pill" data-action="toggle-series-order">
              ${IC.sort}
              <span>${esc(seriesOldestFirst ? t("oldestFirst") : t("newestFirst"))}</span>
            </button>
          </div>
        </section>
        <div class="episode-grid">
          ${shown.map((ep) => renderEpisodeRow(ep, { lang, t, sourceType: "series", sourceId: s.id })).join("")}
        </div>
        ${shown.length < eps.length ? `
          <div class="load-more-wrap">
            <button type="button" class="load-more-btn" data-action="load-more-detail">${esc(t("showMore"))}</button>
          </div>
        ` : ""}
      </div>
    `;
  }

  if (selectedTopicId) {
    const tp = catalog.topics.byId.get(selectedTopicId);
    if (!tp) return `<div class="content-wrap"><p>${esc(t("noResults"))}</p></div>`;
    let eps = tp.episodes;
    if (langFilter !== "all") eps = eps.filter((e) => e.lang === langFilter);
    const shown = eps.slice(0, detailLimit);
    return `
      <div class="content-wrap">
        <div>
          <button type="button" class="text-link-blue" data-action="clear-subview">← ${esc(t("seriesTitle"))}</button>
        </div>
        <div class="section-head">
          <div>
            <h1 style="margin:0; font-size:24px; font-weight:800;">${esc(topicTitle(tp, lang))}</h1>
            <p style="margin:4px 0 0; font-size:13px; color:var(--secondary);">${esc(fmtNum(eps.length, lang))} ${esc(t("shiurimUnit"))}</p>
          </div>
          ${renderLangFilters(langFilter, t)}
        </div>
        <div class="episode-grid">
          ${shown.map((ep) => renderEpisodeRow(ep, { lang, t, sourceType: "feed" })).join("")}
        </div>
        ${shown.length < eps.length ? `
          <div class="load-more-wrap">
            <button type="button" class="load-more-btn" data-action="load-more-detail">${esc(t("showMore"))}</button>
          </div>
        ` : ""}
      </div>
    `;
  }

  return `
    <div class="content-wrap">
      <div>
        <h1 style="margin:0; font-size:24px; font-weight:800;">${esc(t("seriesTitle"))}</h1>
        <p style="margin:4px 0 0; font-size:13px; color:var(--secondary);">${esc(fmtNum(catalog.playlists.length, lang))} ${esc(t("seriesUnit"))} · ${esc(fmtNum(catalog.episodes.length, lang))} ${esc(t("shiurimUnit"))}</p>
      </div>
      <div class="series-strip">
        ${catalog.playlists.map((s) => `
          <button type="button" class="series-card" data-action="open-series" data-id="${esc(s.id)}">
            <div class="series-tile-icon" style="background:${esc(s.color)}; width:60px; height:60px; font-size:19px;">
              ${s.artwork ? `<img src="${esc(s.artwork)}" alt="" loading="lazy" />` : esc(s.badge || "RL")}
            </div>
            <div>
              <div class="series-card-title">${esc(seriesTitle(s, lang))}</div>
              <div class="series-card-sub">${esc(fmtNum(s.count, lang))} ${esc(t("shiurimUnit"))}</div>
            </div>
          </button>
        `).join("")}
      </div>

      <section>
        <div class="section-head">
          <div>
            <h2 class="section-title">${esc(t("topicsTitle"))}</h2>
            <p style="margin:4px 0 0; font-size:13px; color:var(--secondary);">${esc(t("topicsSub"))}</p>
          </div>
        </div>
        <div class="topics-grid">
          ${catalog.topics.ranked.map((tp) => `
            <button type="button" class="topic-tile" data-action="open-topic" data-id="${esc(tp.id)}">
              <div class="topic-name">${esc(topicTitle(tp, lang))}</div>
              <div class="topic-count">${esc(fmtNum(tp.count, lang))} ${esc(t("shiurimUnit"))}</div>
            </button>
          `).join("")}
        </div>
      </section>
    </div>
  `;
}

export function renderDonateView({ t }) {
  return `
    <div class="content-wrap">
      <div class="card-stack">
        <div>
          <h1 style="margin:0; font-size:24px; font-weight:800;">${esc(t("donateTitle"))}</h1>
          <p style="margin:6px 0 0; font-size:14px; color:var(--secondary); line-height:1.55;">${esc(t("donateIntro"))}</p>
        </div>

        ${LINKS.zelleEmail ? `
          <div class="surface-card" style="display:flex; flex-direction:column; gap:10px;">
            <div style="font-size:16px; font-weight:700;">${esc(t("zelleTitle"))}</div>
            <div style="font-size:12px; color:var(--secondary);">${esc(t("zelleSub"))}</div>
            <p style="margin:0; font-size:13px; color:var(--secondary);">${esc(t("zelleInstruction"))} <strong style="color:var(--text);">${esc(LINKS.zelleEmail)}</strong></p>
            <button type="button" class="btn-primary-full" data-action="copy-zelle">${esc(t("copyZelle"))}</button>
          </div>
        ` : ""}

        ${LINKS.paypal ? `
          <div class="surface-card" style="display:flex; flex-direction:column; gap:10px;">
            <div style="font-size:16px; font-weight:700;">${esc(t("paypalTitle"))}</div>
            <div style="font-size:12px; color:var(--secondary);">${esc(t("paypalSub"))}</div>
            <p style="margin:0; font-size:13px; color:var(--secondary);">${esc(t("paypalNote"))}</p>
            <a href="${esc(LINKS.paypal)}" target="_blank" rel="noopener noreferrer" class="btn-secondary-full">${esc(t("donatePaypal"))}</a>
          </div>
        ` : ""}

        <div class="surface-card" style="display:flex; flex-direction:column; gap:12px;">
          <div style="font-size:16px; font-weight:700;">${esc(t("sponsorTitle"))}</div>
          <p style="margin:0; font-size:14px; color:var(--secondary); line-height:1.6;">${esc(t("sponsorDesc"))}</p>
          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(180px, 1fr)); gap:10px; margin-top:4px;">
            <a href="${esc(LINKS.phone)}" class="btn-primary-full">${esc(t("callUs"))} · ${esc(LINKS.phoneDisplay)}</a>
            <a href="${esc(LINKS.email)}" class="btn-secondary-full">${esc(t("emailUs"))}</a>
          </div>
        </div>

        ${LINKS.taxNote ? `<p style="font-size:12px; color:var(--secondary); text-align:center; margin:4px 0 0;">${esc(LINKS.taxNote)}</p>` : ""}
      </div>
    </div>
  `;
}

export function renderSavedView({ catalog, lang, t, savedMode }) {
  const savedEps = library.getSavedIds().map((id) => catalog.byId.get(id)).filter(Boolean);
  const downloadedEps = library.getDownloadedIds().map((id) => catalog.byId.get(id)).filter(Boolean);
  const list = savedMode === "downloaded" ? downloadedEps : savedEps;

  return `
    <div class="content-wrap">
      <div class="section-head" style="align-items:center;">
        <h1 style="margin:0; font-size:24px; font-weight:800;">${esc(t("nav.saved"))}</h1>
        <div class="segmented" role="tablist">
          <button type="button" role="tab" aria-selected="${savedMode === "saved"}" class="${savedMode === "saved" ? "active" : ""}" data-action="saved-mode" data-value="saved">${esc(t("saved"))} (${esc(fmtNum(savedEps.length, lang))})</button>
          <button type="button" role="tab" aria-selected="${savedMode === "downloaded"}" class="${savedMode === "downloaded" ? "active" : ""}" data-action="saved-mode" data-value="downloaded">${esc(t("downloaded"))} (${esc(fmtNum(downloadedEps.length, lang))})</button>
        </div>
      </div>

      ${list.length > 0
        ? `<div class="episode-grid">${list.map((ep) => renderEpisodeRow(ep, { lang, t, sourceType: "feed" })).join("")}</div>`
        : `
          <div class="surface-card" style="padding:44px 24px; text-align:center;">
            <div style="color:var(--secondary); margin-bottom:10px;">${savedMode === "saved" ? IC.bookmark(false) : IC.download(false)}</div>
            <div style="font-size:16px; font-weight:700;">${esc(savedMode === "saved" ? t("nothingSavedTitle") : t("noDownloadsTitle"))}</div>
            <p style="margin:6px auto 0; max-width:380px; font-size:13px; color:var(--secondary); line-height:1.5;">${esc(savedMode === "saved" ? t("nothingSavedDesc") : t("noDownloadsDesc"))}</p>
          </div>
        `}
    </div>
  `;
}

export function renderMoreView({ lang, t }) {
  const theme = library.theme;
  const themeHint = theme === "auto" ? t("appearanceAutoHint") : theme === "dark" ? t("appearanceDarkHint") : t("appearanceLightHint");

  return `
    <div class="content-wrap">
      <div class="card-stack">
        <h1 style="margin:0; font-size:24px; font-weight:800;">${esc(t("moreTitle"))}</h1>

        <!-- Bio Card -->
        <div class="surface-card" style="display:flex; align-items:flex-start; gap:16px;">
          <img src="./icons/avatar.jpg" alt="Rabbi Benjamin Lavian" style="width:64px; height:64px; border-radius:16px; object-fit:cover; flex-shrink:0;" />
          <div>
            <h2 style="margin:0; font-size:16px; font-weight:700;">${esc(t("aboutTitle"))}</h2>
            <p style="margin:6px 0 0; font-size:13px; color:var(--secondary); line-height:1.6;">${esc(t("aboutBio"))}</p>
          </div>
        </div>

        <!-- Language & Appearance -->
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(240px, 1fr)); gap:12px;">
          <div class="surface-card" style="display:flex; flex-direction:column; gap:10px;">
            <div style="font-size:12px; font-weight:700; text-transform:uppercase; letter-spacing:0.06em; color:var(--secondary);">${esc(t("appLanguage"))}</div>
            <div class="segmented" style="display:grid; grid-template-columns:1fr 1fr;">
              <button type="button" class="${lang === "en" ? "active" : ""}" data-action="set-lang" data-value="en">English</button>
              <button type="button" class="${lang === "fa" ? "active" : ""}" data-action="set-lang" data-value="fa">فارسی</button>
            </div>
          </div>

          <div class="surface-card" style="display:flex; flex-direction:column; gap:8px;">
            <div style="font-size:12px; font-weight:700; text-transform:uppercase; letter-spacing:0.06em; color:var(--secondary);">${esc(t("appearance"))}</div>
            <div class="segmented" style="display:grid; grid-template-columns:1fr 1fr 1fr;">
              <button type="button" class="${theme === "auto" ? "active" : ""}" data-action="set-theme" data-value="auto">${esc(t("appearanceAuto"))}</button>
              <button type="button" class="${theme === "light" ? "active" : ""}" data-action="set-theme" data-value="light">${esc(t("appearanceLight"))}</button>
              <button type="button" class="${theme === "dark" ? "active" : ""}" data-action="set-theme" data-value="dark">${esc(t("appearanceDark"))}</button>
            </div>
            <div style="font-size:12px; color:var(--secondary);">${esc(themeHint)}</div>
          </div>
        </div>

        <!-- Links List -->
        <div class="more-list">
          <a href="${esc(LINKS.telegram)}" target="_blank" rel="noopener noreferrer" class="more-row">
            <div>
              <div style="font-size:14px; font-weight:600;">${esc(t("telegramTitle"))}</div>
              <div style="font-size:12px; color:var(--secondary);">${esc(t("telegramSub"))}</div>
            </div>
            <span style="color:var(--secondary);">${IC.chevron}</span>
          </a>
          <a href="${esc(LINKS.email)}" class="more-row">
            <div>
              <div style="font-size:14px; font-weight:600;">${esc(t("askRabbi"))}</div>
              <div style="font-size:12px; color:var(--secondary);">${esc(LINKS.emailDisplay)} · ${esc(LINKS.phoneDisplay)}</div>
            </div>
            <span style="color:var(--secondary);">${IC.chevron}</span>
          </a>
          <a href="${esc(LINKS.soundcloud)}" target="_blank" rel="noopener noreferrer" class="more-row">
            <div>
              <div style="font-size:14px; font-weight:600;">SoundCloud</div>
              <div style="font-size:12px; color:var(--secondary);">${esc(t("soundcloudSub"))}</div>
            </div>
            <span style="color:var(--secondary);">${IC.chevron}</span>
          </a>
          ${LINKS.youtube ? `
            <a href="${esc(LINKS.youtube)}" target="_blank" rel="noopener noreferrer" class="more-row">
              <div style="font-size:14px; font-weight:600;">${esc(t("youtubeTitle"))}</div>
              <span style="color:var(--secondary);">${IC.chevron}</span>
            </a>
          ` : ""}
          <button type="button" class="more-row" style="width:100%; text-align:start;" data-action="share-app">
            <div>
              <div style="font-size:14px; font-weight:600;">${esc(t("shareAppTitle"))}</div>
              <div style="font-size:12px; color:var(--secondary);">${esc(t("shareAppSub"))}</div>
            </div>
            <span style="color:var(--blue);">${IC.share}</span>
          </button>
          <a href="${esc(LINKS.feedback)}" class="more-row">
            <div>
              <div style="font-size:14px; font-weight:600;">${esc(t("feedbackTitle"))}</div>
              <div style="font-size:12px; color:var(--secondary);">${esc(t("feedbackSub"))}</div>
            </div>
            <span style="color:var(--secondary);">${IC.chevron}</span>
          </a>
          <div class="more-row" style="cursor:default;">
            <div>
              <div style="font-size:14px; font-weight:600;">${esc(t("shortcutsTitle"))}</div>
              <div style="font-size:12px; color:var(--secondary); font-family:ui-monospace, monospace; margin-top:2px;">${esc(t("shortcutsSub"))}</div>
            </div>
          </div>
        </div>

        <div style="text-align:center; padding-top:8px; font-size:12px; color:var(--secondary);">
          <a href="${esc(LINKS.creditUrl)}" target="_blank" rel="noopener noreferrer" style="color:var(--blue); font-weight:600;">${esc(t("credit"))}</a>
        </div>
      </div>
    </div>
  `;
}

export function renderSearchResultsHTML({ catalog, lang, t, query, scope }) {
  const q = (query || "").trim().toLowerCase();
  if (!q) {
    return `
      <div>
        <h2 class="section-title" style="margin-bottom:12px;">${esc(t("topicsTitle"))}</h2>
        <div class="topics-grid">
          ${catalog.topics.ranked.map((tp) => `
            <button type="button" class="topic-tile" data-action="open-topic" data-id="${esc(tp.id)}">
              <div class="topic-name">${esc(topicTitle(tp, lang))}</div>
              <div class="topic-count">${esc(fmtNum(tp.count, lang))} ${esc(t("shiurimUnit"))}</div>
            </button>
          `).join("")}
        </div>
      </div>
    `;
  }

  const matchedTopics = catalog.topics.ranked.filter((tp) =>
    tp.name.toLowerCase().includes(q) || (tp.nameFa || "").includes(q)
  );
  const matchedSeries = catalog.playlists.filter((s) =>
    s.title.toLowerCase().includes(q) || (s.titleFa || "").includes(q)
  );
  const matchedEps = catalog.episodes.filter((ep) => ep.title.toLowerCase().includes(q));

  let html = "";
  if (scope !== "shiurim" && matchedTopics.length) {
    html += `
      <section>
        <div class="sidebar-label" style="padding-inline:0;">${esc(t("topicsTitle"))}</div>
        <div class="topics-grid">
          ${matchedTopics.map((tp) => `
            <button type="button" class="topic-tile" data-action="open-topic" data-id="${esc(tp.id)}">
              <div class="topic-name">${esc(topicTitle(tp, lang))}</div>
              <div class="topic-count">${esc(fmtNum(tp.count, lang))} ${esc(t("shiurimUnit"))}</div>
            </button>
          `).join("")}
        </div>
      </section>
    `;
  }
  if (scope !== "shiurim" && matchedSeries.length) {
    html += `
      <section>
        <div class="sidebar-label" style="padding-inline:0;">${esc(t("seriesTitle"))}</div>
        <div class="series-strip">
          ${matchedSeries.map((s) => `
            <button type="button" class="series-card" data-action="open-series" data-id="${esc(s.id)}">
              <div class="series-tile-icon" style="background:${esc(s.color)};">${esc(s.badge || "RL")}</div>
              <div>
                <div class="series-card-title">${esc(seriesTitle(s, lang))}</div>
                <div class="series-card-sub">${esc(fmtNum(s.count, lang))} ${esc(t("shiurimUnit"))}</div>
              </div>
            </button>
          `).join("")}
        </div>
      </section>
    `;
  }
  if (scope !== "series" && matchedEps.length) {
    html += `
      <section>
        <div class="sidebar-label" style="padding-inline:0;">${esc(t("nav.home"))} (${esc(fmtNum(matchedEps.length, lang))})</div>
        <div class="episode-grid">
          ${matchedEps.slice(0, 60).map((ep) => renderEpisodeRow(ep, { lang, t, sourceType: "feed" })).join("")}
        </div>
      </section>
    `;
  }
  if (!html) {
    html = `<div class="surface-card" style="padding:40px; text-align:center; color:var(--secondary);">${esc(t("noResults"))}</div>`;
  }
  return html;
}

export function renderInlineSearchView({ catalog, lang, t, searchQuery, searchScope }) {
  return `
    <div class="content-wrap" id="search-results-container">
      <div class="section-head" style="align-items:center;">
        <div>
          <h1 style="margin:0; font-size:24px; font-weight:800;">${esc(t("searchLabel"))}</h1>
        </div>
        <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
          <div class="segmented" role="tablist">
            <button type="button" class="${searchScope === "all" ? "active" : ""}" data-action="search-scope" data-value="all">${esc(t("searchScopeAll"))}</button>
            <button type="button" class="${searchScope === "shiurim" ? "active" : ""}" data-action="search-scope" data-value="shiurim">${esc(t("searchScopeShiurim"))}</button>
            <button type="button" class="${searchScope === "series" ? "active" : ""}" data-action="search-scope" data-value="series">${esc(t("searchScopeSeries"))}</button>
          </div>
          <button type="button" class="icon-btn-subtle" style="background:var(--surface-alt);" data-action="close-search" aria-label="Close search" title="Close">${IC.close}</button>
        </div>
      </div>

      <!-- Mobile inline search box (visible when header input is collapsed on <=820px) -->
      <div class="mobile-inline-search">
        <div class="search-input-wrap">
          <span style="color:var(--blue); display:flex;">${IC.search}</span>
          <input id="mobile-search-input" type="search" value="${esc(searchQuery)}" placeholder="${esc(t("searchPlaceholder"))}" autocomplete="off" />
        </div>
      </div>

      <div id="search-results-body" style="display:flex; flex-direction:column; gap:20px;">
        ${renderSearchResultsHTML({ catalog, lang, t, query: searchQuery, scope: searchScope })}
      </div>
    </div>
  `;
}
