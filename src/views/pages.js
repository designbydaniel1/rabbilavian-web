// All 5 primary views (Shiurim, Series, Donate, Saved, More) + Inline Search View

import { IC, esc, fmtDate, fmtMins, fmtNum, isRtlText } from "../components/icons.js";
import { displayEpisodeTitle } from "../i18n/titleTranslator.js";
import { renderEpisodeRow, renderPlayRingButton, renderArtworkBox } from "../components/episodeRow.js";
import { library } from "../services/library.js";
import { player } from "../services/player.js";
import { LINKS, DEFAULT_AVATAR_URL } from "../config/links.js";

function thumbImg(src, lazy = false) {
  const url = src || DEFAULT_AVATAR_URL;
  return `<img src="${esc(url)}" onerror="this.onerror=null;this.src='./icons/avatar.jpg'" alt=""${lazy ? ` loading="lazy"` : ""} />`;
}

function seriesTitle(s, lang) {
  return lang === "fa" && s.titleFa ? s.titleFa : s.title;
}

function topicTitle(tp, lang) {
  return lang === "fa" && tp.nameFa ? tp.nameFa : tp.name;
}

function renderSponsorTile({ t, variant = "hero" }) {
  if (variant === "banner") {
    return `
      <div class="sponsor-banner" data-action="nav" data-tab="donate" role="link" tabindex="0">
        <div class="sponsor-banner-main">
          <div class="sponsor-icon-box" aria-hidden="true">${IC.heart(true)}</div>
          <div style="min-width:0; flex:1;">
            <div class="sponsor-banner-eyebrow">${esc(t("sponsorEyebrow"))}</div>
            <h2 class="sponsor-banner-title">${esc(t("sponsorCardTitle"))}</h2>
            <p class="sponsor-tile-desc">${esc(t("sponsorCardDesc"))}</p>
          </div>
        </div>
        <button type="button" class="pill-btn pill-btn-blue" data-action="nav" data-tab="donate">
          <span>${esc(t("sponsorCta"))}</span>
        </button>
      </div>
    `;
  }

  return `
    <div class="hero-featured" data-action="nav" data-tab="donate" role="link" tabindex="0">
      <div class="hero-eyebrow">
        <span class="hero-eyebrow-label">
          ${IC.heart(true)}
          ${esc(t("sponsorHeroEyebrow"))}
        </span>
      </div>
      <div class="hero-main">
        <div class="sponsor-icon-box" aria-hidden="true">${IC.heart(true)}</div>
        <div style="min-width:0; flex:1;">
          <h2 class="hero-title">${esc(t("sponsorHeroTitle"))}</h2>
          <p class="sponsor-tile-desc">${esc(t("sponsorHeroDesc"))}</p>
        </div>
      </div>
      <div class="hero-footer" style="justify-content:flex-end;">
        <button type="button" class="pill-btn pill-btn-blue" data-action="nav" data-tab="donate">
          <span>${esc(t("sponsorCta"))}</span>
        </button>
      </div>
    </div>
  `;
}

export function renderHomeView({ catalog, lang, t, homeLimit }) {
  const latest = catalog.episodes[0];
  const latestTitle = latest ? displayEpisodeTitle(latest, lang) : "";
  const latestPlaying = latest && player.current?.id === latest.id && player.isPlaying;

  // Dedicated Continue Listening row: ONLY shown when user has unfinished shiurim!
  const started = library.continueListening(catalog.byId, 6);

  const feedPool = catalog.episodes;
  const shownEpisodes = feedPool.slice(0, homeLimit);
  const hasMore = shownEpisodes.length < feedPool.length;

  return `
    <div class="content-wrap">
      <!-- 2-Tile Hero Row: Navy Blue LATEST SHIUR + SPONSOR OPPORTUNITIES -->
      <section class="hero-grid" aria-label="Featured">
        ${latest ? `
          <div class="hero-latest">
            <div class="hero-eyebrow">
              <span>${esc(t("latestBadge"))}</span>
              <span>${esc(fmtDate(latest.date || latest.uploaded, lang))} · ${esc(fmtMins(latest.duration, t("minUnit")))}</span>
            </div>
            <div class="hero-main">
              <div class="hero-cover" style="background:rgba(255,255,255,0.12);">
                ${thumbImg(latest.artwork)}
              </div>
              <h1 class="hero-title" dir="${lang === "fa" || isRtlText(latestTitle) ? "rtl" : "ltr"}">${esc(latestTitle)}</h1>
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

        ${renderSponsorTile({ t, variant: "hero" })}
      </section>

      <!-- Dedicated Continue Listening Row (above Series; horizontally scrollable on mobile; hidden when empty) -->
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
              const title = displayEpisodeTitle(ep, lang);
              const rtlTitle = lang === "fa" || isRtlText(title);
              const prog = player.current?.id === ep.id && (player.duration || ep.duration)
                ? player.currentTime / (player.duration || ep.duration)
                : (library.progress(ep) || 0);
              const total = (player.current?.id === ep.id && player.duration) ? player.duration : (ep.duration || 0);
              const remMin = total > 0 ? Math.max(1, Math.round((total * (1 - prog)) / 60)) : 1;
              return `
                <article class="continue-card" data-action="play" data-id="${esc(ep.id)}" data-source-type="feed">
                  ${renderArtworkBox(ep, "ep-art")}
                  <div class="ep-info">
                    <div class="ep-title" dir="${rtlTitle ? "rtl" : "ltr"}" style="text-align:${lang === "fa" ? "right" : (rtlTitle ? "right" : "left")};">${esc(title)}</div>
                    <div class="ep-meta">${esc(fmtDate(ep.date || ep.uploaded, lang))} · ${esc(fmtNum(remMin, lang))} ${esc(t("leftUnit"))}</div>
                  </div>
                  ${renderPlayRingButton(ep, { size: 42, strokeWidth: 3.5, sourceType: "feed", t, lang })}
                </article>
              `;
            }).join("")}
          </div>
        </section>
      ` : ""}

      <!-- Series Strip (horizontally scrollable on mobile) -->
      <section aria-label="${esc(t("seriesTitle"))}">
        <div class="section-head">
          <h2 class="section-title">${esc(t("seriesTitle"))}</h2>
          <button type="button" class="text-link-blue" data-action="nav" data-tab="series">${esc(t("seeAll"))} (${esc(fmtNum(catalog.playlists.length, lang))})</button>
        </div>
        <div class="series-strip series-strip-scroll">
          ${catalog.playlists.slice(0, 6).map((s) => `
            <button type="button" class="series-card" data-action="open-series" data-id="${esc(s.id)}">
              <div class="series-tile-icon" style="background:${esc(s.color)};">
                ${thumbImg(s.artwork, true)}
              </div>
              <div>
                <div class="series-card-title">${esc(seriesTitle(s, lang))}</div>
                <div class="series-card-sub">${esc(fmtNum(s.count, lang))} ${esc(t("shiurimUnit"))}</div>
              </div>
            </button>
          `).join("")}
        </div>
      </section>

      <!-- Latest Shiurim — Hashevaynu flat list view -->
      <section aria-label="${esc(t("latestShiurim"))}">
        <div class="section-head">
          <div class="section-title-group">
            <h2 class="section-title">${esc(t("latestShiurim"))}</h2>
          </div>
          <span class="section-note">${esc(t("last30"))}</span>
        </div>
        <div class="episode-list">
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

export function renderSeriesView({ catalog, lang, t, selectedSeriesId, selectedTopicId, seriesOldestFirst, detailLimit }) {
  if (selectedSeriesId) {
    const s = catalog.playlistById.get(selectedSeriesId);
    if (!s) return `<div class="content-wrap"><p>${esc(t("noResults"))}</p></div>`;
    const eps = seriesOldestFirst ? [...s.episodes].reverse() : s.episodes;
    const shown = eps.slice(0, detailLimit);
    const first = eps[0];
    return `
      <div class="content-wrap">
        <div>
          <button type="button" class="back-nav-btn" data-action="clear-subview">
            <span class="back-nav-arrow" aria-hidden="true">←</span>
            <span>${esc(t("seriesTitle"))}</span>
          </button>
        </div>
        <section class="surface-card series-detail-card">
          <div class="series-detail-top">
            <div class="hero-cover" style="width:76px; height:76px; background:${esc(s.color)};">
              ${thumbImg(s.artwork)}
            </div>
            <div style="min-width:0; flex:1;">
              <h1 style="margin:0; font-size:22px; font-weight:800; line-height:1.25;">${esc(seriesTitle(s, lang))}</h1>
              <p style="margin:4px 0 0; font-size:13px; color:var(--secondary);">${esc(fmtNum(s.count, lang))} ${esc(t("shiurimUnit"))}</p>
            </div>
          </div>
          <div class="series-detail-actions">
            ${first ? `
              <button type="button" class="pill-btn pill-btn-blue" data-action="play" data-id="${esc(first.id)}" data-source-type="series" data-source-id="${esc(s.id)}">
                ${IC.play(15)}
                <span>${esc(seriesOldestFirst ? t("playFromStart") : t("playLatest"))}</span>
              </button>
            ` : ""}
            <button type="button" class="queue-pill" data-action="toggle-series-order">
              ${IC.sort}
              <span>${esc(seriesOldestFirst ? t("oldestFirst") : t("newestFirst"))}</span>
            </button>
          </div>
        </section>
        <div class="episode-list">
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
    const eps = tp.episodes;
    const shown = eps.slice(0, detailLimit);
    return `
      <div class="content-wrap">
        <div>
          <button type="button" class="back-nav-btn" data-action="clear-subview">
            <span class="back-nav-arrow" aria-hidden="true">←</span>
            <span>${esc(t("seriesTitle"))}</span>
          </button>
        </div>
        <div class="section-head">
          <div>
            <h1 style="margin:0; font-size:24px; font-weight:800;">${esc(topicTitle(tp, lang))}</h1>
            <p style="margin:4px 0 0; font-size:13px; color:var(--secondary);">${esc(fmtNum(eps.length, lang))} ${esc(t("shiurimUnit"))}</p>
          </div>
        </div>
        <div class="episode-list">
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
      ${renderSponsorTile({ t, variant: "banner" })}
      <div class="series-strip">
        ${catalog.playlists.map((s) => `
          <button type="button" class="series-card" data-action="open-series" data-id="${esc(s.id)}">
            <div class="series-tile-icon" style="background:${esc(s.color)}; width:60px; height:60px; font-size:19px;">
              ${thumbImg(s.artwork, true)}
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
          <div class="surface-card" style="display:flex; flex-direction:column; gap:12px;">
            <div>
              <div style="font-size:16px; font-weight:700;">${esc(t("zelleTitle"))}</div>
              <div style="font-size:13px; font-weight:600; color:var(--blue); margin-top:2px;">${esc(t("zelleSub"))}</div>
            </div>
            <ol style="margin:0; padding-inline-start:20px; display:flex; flex-direction:column; gap:4px; font-size:14px; color:var(--secondary); line-height:1.5;">
              <li>${esc(t("zelleStep1"))}</li>
              <li>${esc(t("zelleStep2"))}</li>
              <li>${esc(t("zelleStep3"))}</li>
            </ol>
            <div dir="ltr" style="font-size:15px; font-weight:700; color:var(--text); background:var(--surface-alt); padding:10px 14px; border-radius:10px; align-self:flex-start; user-select:all; -webkit-user-select:all;">${esc(LINKS.zelleEmail)}</div>
            <button type="button" class="btn-primary-full btn-half" data-action="copy-zelle">${esc(t("copyZelle"))}</button>
          </div>
        ` : ""}

        ${LINKS.paypal ? `
          <div class="surface-card" style="display:flex; flex-direction:column; gap:10px;">
            <div style="font-size:16px; font-weight:700;">${esc(t("paypalTitle"))}</div>
            <div style="font-size:12px; color:var(--secondary);">${esc(t("paypalSub"))}</div>
            <p style="margin:0; font-size:13px; color:var(--secondary);">${esc(t("paypalNote"))}</p>
            <a href="${esc(LINKS.paypal)}" target="_blank" rel="noopener noreferrer" class="btn-primary-full btn-half">${esc(t("donatePaypal"))}</a>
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

export function renderSavedView({ catalog, lang, t }) {
  const savedEps = library.getSavedIds().map((id) => catalog.byId.get(id)).filter(Boolean);

  return `
    <div class="content-wrap">
      <div class="saved-stack">
        <div class="section-head" style="align-items:baseline;">
          <h1 style="margin:0; font-size:24px; font-weight:800;">${esc(t("nav.saved"))}</h1>
          ${savedEps.length > 0 ? `<span class="section-note">${esc(fmtNum(savedEps.length, lang))} ${esc(lang === "en" && savedEps.length === 1 ? "shiur" : t("shiurimUnit"))}</span>` : ""}
        </div>

        ${savedEps.length > 0
          ? `<div class="episode-list">${savedEps.map((ep) => renderEpisodeRow(ep, { lang, t, sourceType: "feed" })).join("")}</div>`
          : `
            <div class="surface-card" style="padding:44px 24px; text-align:center;">
              <div style="color:var(--secondary); margin-bottom:10px;">${IC.bookmark(false)}</div>
              <div style="font-size:16px; font-weight:700;">${esc(t("nothingSavedTitle"))}</div>
              <p style="margin:6px auto 0; max-width:380px; font-size:13px; color:var(--secondary); line-height:1.5;">${esc(t("nothingSavedDesc"))}</p>
            </div>
          `}
      </div>
    </div>
  `;
}

export function renderMoreView({ lang, t }) {
  const theme = library.theme;
  const themeHint = theme === "auto" ? t("appearanceAutoHint") : theme === "dark" ? t("appearanceDarkHint") : t("appearanceLightHint");

  return `
    <div class="content-wrap">
      <div class="card-stack card-stack-wide">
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

        <div class="more-groups-grid">
          <!-- Column 1: Listen & Follow -->
          <div class="more-col">
            <div class="more-group">
              <div class="more-group-label">${esc(t("followSection"))}</div>
              <div class="more-list">
                <a href="${esc(LINKS.applePodcasts)}" target="_blank" rel="noopener noreferrer" class="more-row">
                  <div>
                    <div style="font-size:14px; font-weight:600;">${esc(t("applePodcastsTitle"))}</div>
                    <div style="font-size:12px; color:var(--secondary);">${esc(t("applePodcastsSub"))}</div>
                  </div>
                  <span style="color:var(--secondary);">${IC.chevron}</span>
                </a>
                <a href="${esc(LINKS.spotify)}" target="_blank" rel="noopener noreferrer" class="more-row">
                  <div>
                    <div style="font-size:14px; font-weight:600;">${esc(t("spotifyTitle"))}</div>
                    <div style="font-size:12px; color:var(--secondary);">${esc(t("spotifySub"))}</div>
                  </div>
                  <span style="color:var(--secondary);">${IC.chevron}</span>
                </a>
                <a href="${esc(LINKS.youtube)}" target="_blank" rel="noopener noreferrer" class="more-row">
                  <div>
                    <div style="font-size:14px; font-weight:600;">${esc(t("youtubeTitle"))}</div>
                    <div style="font-size:12px; color:var(--secondary);">${esc(t("youtubeSub"))}</div>
                  </div>
                  <span style="color:var(--secondary);">${IC.chevron}</span>
                </a>
                <a href="${esc(LINKS.stitcher)}" target="_blank" rel="noopener noreferrer" class="more-row">
                  <div>
                    <div style="font-size:14px; font-weight:600;">${esc(t("stitcherTitle"))}</div>
                    <div style="font-size:12px; color:var(--secondary);">${esc(t("stitcherSub"))}</div>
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
                <a href="${esc(LINKS.torahAnytime)}" target="_blank" rel="noopener noreferrer" class="more-row">
                  <div>
                    <div style="font-size:14px; font-weight:600;">${esc(t("torahAnytimeTitle"))}</div>
                    <div style="font-size:12px; color:var(--secondary);">${esc(t("torahAnytimeSub"))}</div>
                  </div>
                  <span style="color:var(--secondary);">${IC.chevron}</span>
                </a>
              </div>
            </div>
          </div>

          <!-- Column 2: Support, Join, Contact & Website, App -->
          <div class="more-col">
            <div class="more-group">
              <div class="more-group-label">${esc(t("supportSection"))}</div>
              <div class="more-list">
                <button type="button" class="more-row" style="width:100%; text-align:start;" data-action="nav" data-tab="donate">
                  <div>
                    <div style="font-size:14px; font-weight:600;">${esc(t("sponsorCardTitle"))}</div>
                    <div style="font-size:12px; color:var(--secondary); line-height:1.45; margin-top:2px;">${esc(t("sponsorCardDesc"))}</div>
                  </div>
                  <span style="color:var(--blue); flex-shrink:0;">${IC.heart(true)}</span>
                </button>
              </div>
            </div>

            <div class="more-group">
              <div class="more-group-label">${esc(t("joinSection"))}</div>
              <div class="more-list">
                <a href="${esc(LINKS.telegram)}" target="_blank" rel="noopener noreferrer" class="more-row">
                  <div>
                    <div style="font-size:14px; font-weight:600;">${esc(t("telegramTitle"))}</div>
                    <div style="font-size:12px; color:var(--secondary);">${esc(t("telegramSub"))}</div>
                  </div>
                  <span style="color:var(--secondary);">${IC.chevron}</span>
                </a>
                <a href="${esc(LINKS.whatsapp)}" target="_blank" rel="noopener noreferrer" class="more-row">
                  <div>
                    <div style="font-size:14px; font-weight:600;">${esc(t("whatsappTitle"))}</div>
                    <div style="font-size:12px; color:var(--secondary);">${esc(t("whatsappSub"))}</div>
                  </div>
                  <span style="color:var(--secondary);">${IC.chevron}</span>
                </a>
              </div>
            </div>

            <div class="more-group">
              <div class="more-group-label">${esc(t("contactSection"))}</div>
              <div class="more-list">
                <a href="${esc(LINKS.website)}" target="_blank" rel="noopener noreferrer" class="more-row">
                  <div>
                    <div style="font-size:14px; font-weight:600;">${esc(t("websiteTitle"))}</div>
                    <div style="font-size:12px; color:var(--secondary);">${esc(t("websiteSub"))}</div>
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
              </div>
            </div>

            <div class="more-group">
              <div class="more-group-label">${esc(t("appSection"))}</div>
              <div class="more-list">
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
  const matchedEps = catalog.episodes.filter((ep) =>
    ep.title.toLowerCase().includes(q) || displayEpisodeTitle(ep, lang).toLowerCase().includes(q)
  );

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
              <div class="series-tile-icon" style="background:${esc(s.color)};">${thumbImg(s.artwork, true)}</div>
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
        <div class="episode-list">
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
