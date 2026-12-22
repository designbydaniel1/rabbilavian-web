// HTML5 Audio Player with smart Hashevaynu Autoplay, Queue, Media Session API, and auto-resume.

import { library } from "./library.js";
import { downloads } from "./downloads.js";

export const PLAYBACK_RATES = [0.75, 1, 1.25, 1.5, 2];

class AudioPlayerService {
  constructor() {
    this.audio = new Audio();
    this.audio.preload = "metadata";
    this.current = null;
    this.isPlaying = false;
    this.isBuffering = false;
    this.currentTime = 0;
    this.duration = 0;
    this.rate = library.rate || 1;
    this.playSource = { type: "feed" }; // { type: "feed" } | { type: "series", id }
    this.queue = []; // Manual Up Next episode IDs
    this.catalog = null;
    this._objectUrl = null;
    this._lastPersist = 0;
    this.stateListeners = new Set();
    this.timeListeners = new Set();

    this._bindAudioEvents();
    this._bindMediaSession();
    window.addEventListener("pagehide", () => this._persistPosition(true));
  }

  setCatalog(catalog) {
    this.catalog = catalog;
    if (!this.current && library.lastEpisodeId && catalog.byId.has(library.lastEpisodeId)) {
      const ep = catalog.byId.get(library.lastEpisodeId);
      this.current = ep;
      this.duration = ep.duration || 0;
      this.currentTime = library.getPosition(ep.id);
      this._emitState();
    }
  }

  onState(fn) {
    this.stateListeners.add(fn);
    return () => this.stateListeners.delete(fn);
  }

  onTime(fn) {
    this.timeListeners.add(fn);
    return () => this.timeListeners.delete(fn);
  }

  _emitState() {
    this.stateListeners.forEach((fn) => fn());
  }

  _emitTime() {
    this.timeListeners.forEach((fn) => fn());
  }

  _bindAudioEvents() {
    const a = this.audio;
    a.addEventListener("playing", () => {
      this.isPlaying = true;
      this.isBuffering = false;
      this._updateMediaPlaybackState();
      this._emitState();
    });
    a.addEventListener("pause", () => {
      this.isPlaying = false;
      this.isBuffering = false;
      this._persistPosition(true);
      this._updateMediaPlaybackState();
      this._emitState();
    });
    a.addEventListener("waiting", () => {
      if (this.isPlaying) {
        this.isBuffering = true;
        this._emitState();
      }
    });
    a.addEventListener("loadedmetadata", () => {
      if (Number.isFinite(a.duration) && a.duration > 0) {
        this.duration = a.duration;
      }
      a.playbackRate = this.rate;
      this._updateMediaPosition();
      this._emitTime();
    });
    a.addEventListener("timeupdate", () => {
      this.currentTime = a.currentTime || 0;
      if (Number.isFinite(a.duration) && a.duration > 0) this.duration = a.duration;
      this._persistPosition(false);
      this._emitTime();
    });
    a.addEventListener("ended", () => {
      if (this.current) library.markFinished(this.current.id, true);
      this.isPlaying = false;
      this._playAutoNext();
    });
    a.addEventListener("error", () => {
      this.isPlaying = false;
      this.isBuffering = false;
      this._emitState();
    });
  }

  _persistPosition(force) {
    if (!this.current) return;
    const now = Date.now();
    if (!force && now - this._lastPersist < 4000) return;
    this._lastPersist = now;
    library.setPosition(this.current.id, this.currentTime, this.duration || this.current.duration);
  }

  async play(episode, source = { type: "feed" }, startAt = null) {
    if (!episode) return;
    if (this.current && this.current.id === episode.id && this.audio.src) {
      if (startAt !== null) this.seek(startAt);
      if (this.isPlaying) {
        this.pause();
      } else {
        this.isBuffering = true;
        this._emitState();
        this.audio.play().catch(() => {
          this.isBuffering = false;
          this._emitState();
        });
      }
      return;
    }

    // Persist previous episode before switching
    this._persistPosition(true);
    if (this._objectUrl) {
      URL.revokeObjectURL(this._objectUrl);
      this._objectUrl = null;
    }

    this.current = episode;
    this.playSource = source;
    this.duration = episode.duration || 0;
    const resumeTime = startAt !== null ? startAt : library.getPosition(episode.id);
    this.currentTime = resumeTime;
    this.isPlaying = true;
    this.isBuffering = true;
    library.setLastEpisodeId(episode.id);
    this._emitState();

    // Prefer offline cached audio blob if downloaded
    let srcUrl = episode.audio;
    const cached = await downloads.getCachedAudioUrl(episode.audio);
    if (cached) {
      this._objectUrl = cached;
      srcUrl = cached;
    }

    this.audio.src = srcUrl;
    this.audio.playbackRate = this.rate;
    const applyStart = () => {
      if (resumeTime > 2 && (!this.duration || resumeTime < this.duration - 10)) {
        try { this.audio.currentTime = resumeTime; } catch { /* ignore */ }
      }
      this.audio.removeEventListener("loadedmetadata", applyStart);
    };
    this.audio.addEventListener("loadedmetadata", applyStart);

    this._updateMediaMetadata(episode);
    try {
      await this.audio.play();
    } catch {
      this.isPlaying = false;
      this.isBuffering = false;
      this._emitState();
    }
  }

  pause() {
    this.audio.pause();
  }

  togglePlayPause() {
    if (!this.current) return;
    if (!this.audio.src) {
      this.play(this.current, this.playSource);
      return;
    }
    if (this.isPlaying) this.pause();
    else this.audio.play().catch(() => {});
  }

  skip(deltaSec) {
    if (!this.current) return;
    const maxDur = this.duration || this.current.duration || 0;
    const target = Math.max(0, Math.min(maxDur || Infinity, this.currentTime + deltaSec));
    this.seek(target);
  }

  seek(seconds) {
    if (!this.current) return;
    const maxDur = this.duration || this.current.duration || 0;
    const target = Math.max(0, Math.min(maxDur || seconds, seconds));
    this.currentTime = target;
    if (this.audio.src) {
      try { this.audio.currentTime = target; } catch { /* ignore */ }
    }
    this._persistPosition(true);
    this._updateMediaPosition();
    this._emitTime();
  }

  setRate(rate) {
    this.rate = rate;
    this.audio.playbackRate = rate;
    library.setRate(rate);
    this._updateMediaPosition();
    this._emitState();
  }

  cycleRate() {
    const idx = PLAYBACK_RATES.indexOf(this.rate);
    const next = PLAYBACK_RATES[(idx + 1) % PLAYBACK_RATES.length];
    this.setRate(next);
    return next;
  }

  // Queue management
  addToQueue(epId) {
    if (!epId || epId === this.current?.id) return;
    if (!this.queue.includes(epId)) {
      this.queue.push(epId);
      this._emitState();
    }
  }

  removeFromQueue(epId) {
    this.queue = this.queue.filter((id) => id !== epId);
    this._emitState();
  }

  getUpNextEpisodes(limit = 6) {
    if (!this.catalog) return [];
    const ids = [...this.queue];
    const seen = new Set(ids);
    if (this.current) seen.add(this.current.id);
    const autoList = this._computeAutoplaySequence(limit);
    for (const ep of autoList) {
      if (ids.length >= limit) break;
      if (!seen.has(ep.id)) {
        seen.add(ep.id);
        ids.push(ep.id);
      }
    }
    return ids.map((id) => this.catalog.byId.get(id)).filter(Boolean);
  }

  _computeAutoplaySequence(limit = 6) {
    if (!this.catalog || !this.current) return [];
    const results = [];
    if (this.playSource?.type === "series") {
      const pl = this.catalog.playlistById.get(this.playSource.id);
      if (pl) {
        // Chronological order (oldest -> newest) inside a series, matching Hashevaynu Autoplay.swift
        const ordered = [...pl.episodes].sort((a, b) => (a.uploaded || "").localeCompare(b.uploaded || ""));
        const idx = ordered.findIndex((e) => e.id === this.current.id);
        if (idx >= 0) {
          for (let i = idx + 1; i < ordered.length && results.length < limit; i++) {
            if (!library.isFinished(ordered[i].id)) results.push(ordered[i]);
          }
        }
      }
    } else {
      const all = this.catalog.episodes;
      const idx = all.findIndex((e) => e.id === this.current.id);
      if (idx >= 0) {
        for (let i = idx + 1; i < all.length && results.length < limit; i++) {
          if (!library.isFinished(all[i].id)) results.push(all[i]);
        }
      }
    }
    return results;
  }

  _playAutoNext() {
    if (!this.catalog) return;
    if (this.queue.length > 0) {
      const nextId = this.queue.shift();
      const nextEp = this.catalog.byId.get(nextId);
      if (nextEp) {
        this.play(nextEp, this.playSource, 0);
        return;
      }
    }
    const auto = this._computeAutoplaySequence(1);
    if (auto.length > 0) {
      this.play(auto[0], this.playSource, 0);
    } else {
      this._emitState();
    }
  }

  // Media Session API (lock-screen, AirPods, CarPlay, media keys)
  _bindMediaSession() {
    if (!("mediaSession" in navigator)) return;
    const ms = navigator.mediaSession;
    const safe = (action, handler) => {
      try { ms.setActionHandler(action, handler); } catch { /* unsupported action */ }
    };
    safe("play", () => this.togglePlayPause());
    safe("pause", () => this.pause());
    safe("seekbackward", () => this.skip(-15));
    safe("seekforward", () => this.skip(30));
    safe("seekto", (d) => { if (typeof d.seekTime === "number") this.seek(d.seekTime); });
    safe("nexttrack", () => this._playAutoNext());
  }

  _updateMediaMetadata(ep) {
    if (!("mediaSession" in navigator) || !window.MediaMetadata) return;
    const artSrc = ep.artwork || new URL("./icons/icon-192.png", window.location.href).href;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: ep.title,
      artist: "Rabbi Lavian",
      album: "Rabbi Lavian Shiurim",
      artwork: [
        { src: artSrc, sizes: "192x192", type: "image/png" },
      ],
    });
  }

  _updateMediaPlaybackState() {
    if (!("mediaSession" in navigator)) return;
    navigator.mediaSession.playbackState = this.isPlaying ? "playing" : "paused";
    this._updateMediaPosition();
  }

  _updateMediaPosition() {
    if (!("mediaSession" in navigator) || !navigator.mediaSession.setPositionState) return;
    if (!this.duration || !Number.isFinite(this.duration)) return;
    try {
      navigator.mediaSession.setPositionState({
        duration: this.duration,
        playbackRate: this.rate,
        position: Math.min(this.currentTime, this.duration),
      });
    } catch { /* ignore */ }
  }
}

export const player = new AudioPlayerService();
