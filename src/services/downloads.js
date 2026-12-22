// Browser Download service using Cache API for offline playback with graceful MP3 download fallback.

import { library } from "./library.js";

const AUDIO_CACHE = "rabbilavian-audio-v1";

class DownloadService {
  constructor() {
    this.inFlight = new Set();
    this.listeners = new Set();
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  _emit() {
    this.listeners.forEach((fn) => fn());
  }

  status(id) {
    if (this.inFlight.has(id)) return "downloading";
    if (library.isDownloaded(id)) return "downloaded";
    return "none";
  }

  async getCachedAudioUrl(audioUrl) {
    if (!("caches" in window) || !audioUrl) return null;
    try {
      const cache = await caches.open(AUDIO_CACHE);
      const match = await cache.match(audioUrl);
      if (!match) return null;
      const blob = await match.blob();
      return URL.createObjectURL(blob);
    } catch {
      return null;
    }
  }

  async download(ep) {
    if (!ep?.audio) return { ok: false, fallback: false };
    if (library.isDownloaded(ep.id)) {
      await this.remove(ep);
      return { ok: true, removed: true };
    }
    this.inFlight.add(ep.id);
    this._emit();
    try {
      if ("caches" in window) {
        const resp = await fetch(ep.audio, { mode: "cors" });
        if (resp.ok) {
          const cache = await caches.open(AUDIO_CACHE);
          await cache.put(ep.audio, resp.clone());
          library.markDownloaded(ep.id, true);
          this.inFlight.delete(ep.id);
          this._emit();
          return { ok: true, cached: true };
        }
      }
      throw new Error("CORS or Cache API unavailable");
    } catch {
      // Graceful fallback: trigger direct browser file download of the MP3
      this.inFlight.delete(ep.id);
      this._emit();
      const a = document.createElement("a");
      a.href = ep.audio;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.download = `${ep.id}.mp3`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      return { ok: false, fallback: true };
    }
  }

  async remove(ep) {
    if ("caches" in window && ep?.audio) {
      try {
        const cache = await caches.open(AUDIO_CACHE);
        await cache.delete(ep.audio);
      } catch {
        // Ignore
      }
    }
    library.markDownloaded(ep.id, false);
    this._emit();
  }
}

export const downloads = new DownloadService();
