// Persistent Desktop Bottom Player Bar, Mobile Floating Mini-Player,
// Expandable Full-Screen Now Playing Sheet (4-tile Hashevaynu action bar, no Sleep),
// and Up Next Queue Drawer.

import { IC, esc, fmtClock, fmtDate, fmtMins, fmtNum, langLabel, isRtlText } from "./icons.js";
import { displayEpisodeTitle } from "../i18n/titleTranslator.js";
import { renderArtworkBox } from "./episodeRow.js";
import { player } from "../services/player.js";
import { library } from "../services/library.js";
import { downloads } from "../services/downloads.js";

const UP_NEXT_LIMIT = 8;

function rateText(r) {
  return Number.isInteger(r) ? `${r}×` : `${r}×`;
}

export function renderDesktopPlayerBar({ lang, t, showQueue }) {
  const ep = player.current;
  if (!ep) return "";
  const dur = player.duration || ep.duration || 1;
  const cur = Math.min(player.currentTime, dur);
  const saved = library.isSaved(ep.id);
  const dlStatus = downloads.status(ep.id);
  const upNextCount = player.getUpNextEpisodes(UP_NEXT_LIMIT).length;
  const title = displayEpisodeTitle(ep, lang);

  return `
    <footer class="player-bar" aria-label="${esc(t("nowPlaying"))}">
      <div class="player-track-col">
        <button type="button" class="player-track-trigger" data-action="open-full-player">
          ${renderArtworkBox(ep, "ep-art ep-art-sm")}
          <div style="min-width:0; flex:1;">
            <div class="player-track-title" dir="${lang === "fa" || isRtlText(title) ? "rtl" : "ltr"}">${esc(title)}</div>
            <div class="player-track-sub">${esc(t("brand"))} · ${esc(fmtDate(ep.date || ep.uploaded, lang))}</div>
          </div>
        </button>
        <button type="button" class="icon-btn-subtle ${saved ? "saved" : ""}" data-action="toggle-save" data-id="${esc(ep.id)}" aria-pressed="${saved}" title="${esc(saved ? t("removeSaved") : t("saveAction"))}" aria-label="${esc(saved ? t("removeSaved") : t("saveAction"))}">
          ${IC.bookmark(saved)}
        </button>
      </div>

      <div class="player-center-col">
        <div class="player-transport">
          <button type="button" class="skip-btn" data-action="skip" data-delta="-15" aria-label="−15s">↺ 15s</button>
          <button type="button" class="play-main-btn" data-action="toggle-play" aria-label="${esc(player.isPlaying ? t("pause") : t("play"))}">
            ${player.isPlaying && player.isBuffering ? `<span class="spinner"></span>` : (player.isPlaying ? IC.pause(18) : IC.play(18))}
          </button>
          <button type="button" class="skip-btn" data-action="skip" data-delta="30" aria-label="+30s">30s ↻</button>
        </div>
        <div class="scrubber-row" dir="ltr">
          <span data-el="player-cur">${fmtClock(cur)}</span>
          <input
            type="range"
            class="scrubber"
            data-el="player-range"
            min="0"
            max="${Math.max(1, Math.floor(dur))}"
            value="${Math.floor(cur)}"
            aria-label="Playback position"
          />
          <span data-el="player-rem">−${fmtClock(Math.max(0, dur - cur))}</span>
        </div>
      </div>

      <div class="player-utils-col">
        <button type="button" class="speed-pill" data-action="cycle-rate" title="${esc(t("speed"))}">${rateText(player.rate)}</button>
        <button type="button" class="icon-btn-subtle ${dlStatus === "downloaded" ? "active-blue" : ""}" data-action="download" data-id="${esc(ep.id)}" title="${esc(dlStatus === "downloaded" ? t("downloaded") : t("download"))}" aria-label="${esc(t("download"))}">
          ${dlStatus === "downloading" ? `<span class="spinner" style="border-color:var(--ring-track); border-top-color:var(--blue); width:16px; height:16px;"></span>` : IC.download(dlStatus === "downloaded")}
        </button>
        <button type="button" class="icon-btn-subtle" data-action="share" data-id="${esc(ep.id)}" title="${esc(t("share"))}" aria-label="${esc(t("share"))}">
          ${IC.share}
        </button>
        <button type="button" class="queue-pill ${showQueue ? "active" : ""}" data-action="toggle-queue" aria-expanded="${showQueue}">
          ${IC.queue}
          <span>${esc(t("queue"))} (${esc(fmtNum(upNextCount, lang))})</span>
        </button>
        <button type="button" class="icon-btn-subtle" data-action="open-full-player" title="${esc(t("nowPlaying"))}" aria-label="${esc(t("nowPlaying"))}">
          ${IC.expand}
        </button>
      </div>
    </footer>
  `;
}

export function renderMobileMiniPlayer({ lang = "en", t }) {
  const ep = player.current;
  if (!ep) return "";
  const dur = player.duration || ep.duration || 1;
  const pct = Math.min(100, Math.max(0, (player.currentTime / dur) * 100));
  const title = displayEpisodeTitle(ep, lang);

  return `
    <div class="mobile-mini-player" data-action="open-full-player">
      ${renderArtworkBox(ep, "ep-art ep-art-sm")}
      <div style="flex:1; min-width:0;">
        <div class="player-track-title" dir="${lang === "fa" || isRtlText(title) ? "rtl" : "ltr"}">${esc(title)}</div>
        <div class="player-track-sub">${esc(t("brand"))} · ${rateText(player.rate)}</div>
      </div>
      <button type="button" class="play-main-btn" style="width:36px; height:36px;" data-action="toggle-play" aria-label="${esc(player.isPlaying ? t("pause") : t("play"))}">
        ${player.isPlaying && player.isBuffering ? `<span class="spinner"></span>` : (player.isPlaying ? IC.pause(15) : IC.play(15))}
      </button>
      <button type="button" class="skip-btn" data-action="skip" data-delta="30" aria-label="+30s">+30</button>
      <div class="mobile-mini-progress" data-el="mini-progress" style="width:${pct.toFixed(1)}%;"></div>
    </div>
  `;
}

export function renderQueueDrawer({ lang, t, showQueue }) {
  if (!showQueue || !player.current) return "";
  const cur = player.current;
  const curTitle = displayEpisodeTitle(cur, lang);
  const dur = player.duration || cur.duration || 0;
  const rem = Math.max(0, dur - player.currentTime);
  const upcoming = player.getUpNextEpisodes(UP_NEXT_LIMIT);

  return `
    <aside class="queue-drawer" aria-label="${esc(t("upNext"))}">
      <div class="queue-head">
        <span style="font-size:12px; font-weight:700; letter-spacing:0.06em; text-transform:uppercase;">${esc(t("upNext"))} (${esc(fmtNum(upcoming.length, lang))})</span>
        <button type="button" class="icon-btn-subtle" data-action="toggle-queue" aria-label="Close">${IC.close}</button>
      </div>
      <div class="queue-body">
        <div style="font-size:11px; font-weight:700; color:var(--blue); text-transform:uppercase;">${esc(t("nowPlaying"))}</div>
        <div class="queue-item now">
          ${renderArtworkBox(cur, "ep-art ep-art-sm")}
          <div style="flex:1; min-width:0;">
            <div class="player-track-title" dir="${lang === "fa" || isRtlText(curTitle) ? "rtl" : "ltr"}">${esc(curTitle)}</div>
            <div class="player-track-sub"><span dir="ltr">${fmtClock(rem)}</span> ${esc(t("leftUnit"))}</div>
          </div>
        </div>
        ${upcoming.length
          ? upcoming.map((ep) => {
            const tStr = displayEpisodeTitle(ep, lang);
            return `
              <div class="queue-item" data-action="play" data-id="${esc(ep.id)}" data-source-type="feed">
                ${renderArtworkBox(ep, "ep-art ep-art-sm")}
                <div style="flex:1; min-width:0;">
                  <div class="player-track-title" dir="${lang === "fa" || isRtlText(tStr) ? "rtl" : "ltr"}">${esc(tStr)}</div>
                  <div class="player-track-sub">${esc(fmtDate(ep.date || ep.uploaded, lang))} · ${esc(fmtMins(ep.duration, t("minUnit")))}</div>
                </div>
                ${player.queue.includes(ep.id) ? `<button type="button" class="icon-btn-subtle" data-action="queue-remove" data-id="${esc(ep.id)}" aria-label="Remove">${IC.close}</button>` : ""}
              </div>
            `;
          }).join("")
          : `<div style="padding:14px; text-align:center; font-size:12px; color:var(--secondary);">${esc(t("emptyQueue"))}</div>`}
      </div>
    </aside>
  `;
}

export function renderFullPlayerModal({ lang, t, showFullPlayer }) {
  if (!showFullPlayer || !player.current) return "";
  const ep = player.current;
  const title = displayEpisodeTitle(ep, lang);
  const dur = player.duration || ep.duration || 1;
  const cur = Math.min(player.currentTime, dur);
  const saved = library.isSaved(ep.id);
  const dlStatus = downloads.status(ep.id);

  return `
    <div class="overlay-screen" role="dialog" aria-modal="true" aria-label="${esc(t("nowPlaying"))}">
      <div class="search-overlay-head" style="justify-content:space-between;">
        <span style="font-size:12px; font-weight:700; letter-spacing:0.08em; text-transform:uppercase; color:var(--secondary);">${esc(t("nowPlaying"))}</span>
        <button type="button" class="icon-btn-subtle" style="background:var(--surface-alt);" data-action="close-full-player" aria-label="Close">${IC.close}</button>
      </div>
      <div class="full-player-body">
        <div class="full-player-layout">
          <div class="full-player-art" style="background:${esc(ep.color || "#12264A")};">
            ${ep.artwork
              ? `<img src="${esc(ep.artwork)}" alt="" style="width:100%; height:100%; object-fit:cover;" />`
              : `
                <img src="./icons/avatar.jpg" alt="Rabbi Lavian" style="width:96px; height:96px; border-radius:999px; object-fit:cover; border:3px solid rgba(255,255,255,0.35); margin-bottom:14px;" />
                <div style="font-size:20px; font-weight:800;">${esc(t("brand"))}</div>
                <div style="font-size:12px; opacity:0.86; margin-top:4px;">${esc(fmtDate(ep.date || ep.uploaded, lang))} · ${esc(langLabel(ep.lang))}</div>
              `}
          </div>

          <div class="full-player-controls">
            <div class="full-player-meta-block">
              <h2 style="margin:0; font-size:20px; font-weight:700; line-height:1.35;" dir="${lang === "fa" || isRtlText(title) ? "rtl" : "ltr"}">${esc(title)}</h2>
              <p style="margin:6px 0 0; font-size:13px; color:var(--secondary);">${esc(t("brand"))} · ${esc(fmtDate(ep.date || ep.uploaded, lang))} · ${esc(fmtMins(ep.duration, t("minUnit")))}</p>
            </div>

            <div dir="ltr">
              <input
                type="range"
                class="scrubber"
                style="width:100%;"
                data-el="full-range"
                min="0"
                max="${Math.max(1, Math.floor(dur))}"
                value="${Math.floor(cur)}"
                aria-label="Playback position"
              />
              <div style="display:flex; justify-content:space-between; font-size:12px; font-variant-numeric:tabular-nums; color:var(--secondary); margin-top:4px;">
                <span data-el="full-cur">${fmtClock(cur)}</span>
                <span data-el="full-rem">−${fmtClock(Math.max(0, dur - cur))}</span>
              </div>
            </div>

            <div style="display:flex; align-items:center; justify-content:center; gap:28px;" dir="ltr">
              <button type="button" class="skip-btn" style="background:var(--surface-alt); padding:10px 14px; font-size:14px;" data-action="skip" data-delta="-15">↺ 15s</button>
              <button type="button" class="play-main-btn" style="width:68px; height:68px;" data-action="toggle-play" aria-label="${esc(player.isPlaying ? t("pause") : t("play"))}">
                ${player.isPlaying && player.isBuffering ? `<span class="spinner" style="width:24px; height:24px;"></span>` : (player.isPlaying ? IC.pause(26) : IC.play(26))}
              </button>
              <button type="button" class="skip-btn" style="background:var(--surface-alt); padding:10px 14px; font-size:14px;" data-action="skip" data-delta="30">30s ↻</button>
            </div>

            <!-- 4-tile Hashevaynu action bar (Share · Download · Save · Speed, no Sleep) -->
            <div class="full-player-actions">
              <button type="button" class="action-tile" data-action="share" data-id="${esc(ep.id)}">
                ${IC.share}
                <span>${esc(t("share"))}</span>
              </button>
              <button type="button" class="action-tile" style="color:${dlStatus === "downloaded" ? "var(--blue)" : "inherit"};" data-action="download" data-id="${esc(ep.id)}">
                ${dlStatus === "downloading" ? `<span class="spinner" style="border-color:var(--ring-track); border-top-color:var(--blue); width:16px; height:16px;"></span>` : IC.download(dlStatus === "downloaded")}
                <span>${esc(dlStatus === "downloading" ? t("downloading") : dlStatus === "downloaded" ? t("downloaded") : t("download"))}</span>
              </button>
              <button type="button" class="action-tile" style="color:${saved ? "var(--warning)" : "inherit"};" data-action="toggle-save" data-id="${esc(ep.id)}" aria-pressed="${saved}">
                ${IC.bookmark(saved)}
                <span>${esc(t("saved"))}</span>
              </button>
              <button type="button" class="action-tile" data-action="cycle-rate">
                <span style="font-size:15px; font-weight:800;">${rateText(player.rate)}</span>
                <span>${esc(t("speed"))}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}
