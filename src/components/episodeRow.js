// Hashevaynu-style Play button with circular ProgressRing and flat EpisodeRow list component

import { IC, esc, fmtDate, fmtMins, isRtlText } from "./icons.js";
import { displayEpisodeTitle } from "../i18n/titleTranslator.js";
import { library } from "../services/library.js";
import { downloads } from "../services/downloads.js";
import { player } from "../services/player.js";

/**
 * Circular Play/Pause button with a clockwise brand-blue progress arc around it
 * (matching Hashevaynu EpisodeRow.swift & ContinueCard).
 */
export function renderPlayRingButton(ep, { size = 42, strokeWidth = 3, sourceType = "feed", sourceId = "", t, lang = "en" }) {
  const isCurrent = player.current?.id === ep.id;
  const isPlaying = isCurrent && player.isPlaying;
  const isBuffering = isCurrent && player.isPlaying && player.isBuffering;

  let progressVal = 0;
  if (isCurrent && (player.duration || ep.duration) > 0) {
    progressVal = Math.min(1, Math.max(0, player.currentTime / (player.duration || ep.duration)));
  } else {
    const p = library.progress(ep);
    progressVal = p && p < 1 ? p : 0;
  }

  const r = (size - strokeWidth) / 2;
  const circ = 2 * Math.PI * r;
  const dashOffset = progressVal > 0 ? circ * (1 - Math.max(0.02, progressVal)) : circ;
  const iconHtml = isBuffering
    ? `<span class="spinner" style="border-color: var(--ring-track); border-top-color: var(--blue); width:16px; height:16px;"></span>`
    : isPlaying ? IC.pause(15) : IC.play(15);
  const title = displayEpisodeTitle(ep, lang);

  return `
    <button
      type="button"
      class="play-ring-btn"
      style="width:${size}px; height:${size}px;"
      data-action="play"
      data-id="${esc(ep.id)}"
      data-source-type="${esc(sourceType)}"
      data-source-id="${esc(sourceId)}"
      aria-label="${esc(isPlaying ? t("pause") : t("play"))} ${esc(title)}"
    >
      <svg width="${size}" height="${size}" class="play-ring-svg" aria-hidden="true">
        <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="var(--ring-bg)" stroke="var(--ring-track)" stroke-width="${strokeWidth}"></circle>
        <circle
          data-ring-ep="${esc(ep.id)}"
          data-circ="${circ.toFixed(2)}"
          cx="${size / 2}"
          cy="${size / 2}"
          r="${r}"
          fill="none"
          stroke="var(--blue)"
          stroke-width="${strokeWidth}"
          stroke-linecap="round"
          stroke-dasharray="${circ.toFixed(2)}"
          stroke-dashoffset="${dashOffset.toFixed(2)}"
          style="opacity:${progressVal > 0 ? 1 : 0}; transition: stroke-dashoffset 0.25s ease;"
        ></circle>
      </svg>
      <span class="play-ring-icon">${iconHtml}</span>
    </button>
  `;
}

export function renderArtworkBox(ep, cls = "ep-art") {
  if (ep.artwork) {
    return `<div class="${cls}" style="background:${esc(ep.color || "#0062E4")};"><img src="${esc(ep.artwork)}" alt="" loading="lazy" /></div>`;
  }
  return `<div class="${cls}" style="background:${esc(ep.color || "#0062E4")};">${esc(ep.badge || "RL")}</div>`;
}

/**
 * Clean flat list row modeled after Hashevaynu iOS:
 * 56px artwork · bold 2-line title · compact date/duration (+ tiny blue status icons) · PlayRing only.
 * Save and Queue actions live inside the player rather than cluttering rows.
 */
export function renderEpisodeRow(ep, { lang, t, sourceType = "feed", sourceId = "" }) {
  const isCurrent = player.current?.id === ep.id;
  const saved = library.isSaved(ep.id);
  const downloaded = downloads.status(ep.id) === "downloaded";
  const finished = library.isFinished(ep.id);
  const title = displayEpisodeTitle(ep, lang);
  const rtlTitle = lang === "fa" || isRtlText(title);
  const dateLabel = fmtDate(ep.date || ep.uploaded, lang);
  const durLabel = fmtMins(ep.duration, t("minUnit"));
  const metaParts = [dateLabel, durLabel].filter(Boolean).join(" · ");

  return `
    <article
      class="episode-row ${isCurrent ? "active" : ""}"
      data-action="play"
      data-id="${esc(ep.id)}"
      data-source-type="${esc(sourceType)}"
      data-source-id="${esc(sourceId)}"
    >
      ${renderArtworkBox(ep, "ep-art")}
      <div class="ep-info">
        <div class="ep-title" dir="${rtlTitle ? "rtl" : "ltr"}" style="text-align:${lang === "fa" ? "right" : (rtlTitle ? "right" : "left")};">
          ${esc(title)}
        </div>
        <div class="ep-meta">
          <span>${esc(metaParts)}</span>
          ${downloaded ? `<span class="ep-status-icon" title="${esc(t("downloaded"))}">${IC.download(true)}</span>` : ""}
          ${saved ? `<span class="ep-status-icon" title="${esc(t("saved"))}">${IC.bookmarkMini}</span>` : ""}
          ${finished ? `<span class="ep-status-icon" title="${esc(t("played"))}">${IC.check}</span>` : ""}
        </div>
      </div>
      <div class="ep-actions">
        ${renderPlayRingButton(ep, { size: 42, strokeWidth: 3, sourceType, sourceId, t, lang })}
      </div>
    </article>
  `;
}
