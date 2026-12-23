// Local persistence for Saved shiurim, playback positions, finished status, downloads, and preferences.
// Mirrors Hashevaynu iOS Library.swift using browser localStorage with zero login friction.

const STORAGE_KEY = "rabbilavian_library_v1";

function defaultData() {
  const sysLang = (navigator.language || "en").toLowerCase().startsWith("fa") ? "fa" : "en";
  return {
    saved: [],
    downloaded: [],
    positions: {}, // { [id]: { time: number, duration: number, updated: number } }
    finished: [],
    prefs: {
      theme: "auto", // auto | light | dark
      lang: sysLang,
      rate: 1,
      lastEpisodeId: null,
    },
  };
}

class LibraryStore {
  constructor() {
    this.data = this._load();
    this.listeners = new Set();
  }

  _load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultData();
      const parsed = JSON.parse(raw);
      const base = defaultData();
      return {
        ...base,
        ...parsed,
        prefs: { ...base.prefs, ...(parsed.prefs || {}) },
      };
    } catch {
      return defaultData();
    }
  }

  _save(silent = false) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // Ignore quota errors in private browsing
    }
    if (!silent) {
      this.listeners.forEach((fn) => fn());
    }
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  // Preferences
  get theme() { return this.data.prefs.theme || "auto"; }
  setTheme(theme) {
    this.data.prefs.theme = theme;
    this._save();
  }

  get lang() { return this.data.prefs.lang || "en"; }
  setLang(lang) {
    this.data.prefs.lang = lang;
    this._save();
  }

  get rate() { return this.data.prefs.rate || 1; }
  setRate(rate) {
    this.data.prefs.rate = rate;
    this._save();
  }

  get lastEpisodeId() { return this.data.prefs.lastEpisodeId; }
  setLastEpisodeId(id) {
    this.data.prefs.lastEpisodeId = id;
    this._save();
  }

  // Saved
  isSaved(id) { return this.data.saved.includes(id); }
  toggleSaved(id) {
    if (this.isSaved(id)) {
      this.data.saved = this.data.saved.filter((x) => x !== id);
    } else {
      this.data.saved = [id, ...this.data.saved];
    }
    this._save();
    return this.isSaved(id);
  }
  getSavedIds() { return this.data.saved; }

  // Downloads metadata
  isDownloaded(id) { return this.data.downloaded.includes(id); }
  markDownloaded(id, flag) {
    if (flag) {
      if (!this.isDownloaded(id)) this.data.downloaded = [id, ...this.data.downloaded];
    } else {
      this.data.downloaded = this.data.downloaded.filter((x) => x !== id);
    }
    this._save();
  }
  getDownloadedIds() { return this.data.downloaded; }

  // Positions & Finished
  isFinished(id) { return this.data.finished.includes(id); }

  markFinished(id, done = true) {
    if (done) {
      if (!this.isFinished(id)) this.data.finished.push(id);
      delete this.data.positions[id];
    } else {
      this.data.finished = this.data.finished.filter((x) => x !== id);
      delete this.data.positions[id];
    }
    this._save();
  }

  getPosition(id) {
    return this.data.positions[id]?.time || 0;
  }

  setPosition(id, time, duration) {
    if (!id || !Number.isFinite(time) || time < 2) return;
    if (duration && (time / duration >= 0.96 || duration - time <= 15)) {
      this.markFinished(id, true);
      return;
    }
    const wasFinished = this.isFinished(id);
    this.data.finished = this.data.finished.filter((x) => x !== id);
    this.data.positions[id] = {
      time: Math.floor(time),
      duration: Math.floor(duration || 0),
      updated: Date.now(),
    };
    this._save(!wasFinished);
  }

  /** Returns null if untouched, 1 if finished, or 0..1 fraction if started */
  progress(ep) {
    if (!ep) return null;
    if (this.isFinished(ep.id)) return 1;
    const pos = this.data.positions[ep.id];
    if (!pos || pos.time <= 0) return null;
    const dur = pos.duration || ep.duration || 0;
    if (dur <= 0) return null;
    return Math.min(0.99, Math.max(0.01, pos.time / dur));
  }

  /** Unfinished episodes sorted by most recently played */
  continueListening(episodesById, limit = 6) {
    return Object.entries(this.data.positions)
      .filter(([id, rec]) => rec.time > 2 && !this.isFinished(id) && episodesById.has(id))
      .sort((a, b) => (b[1].updated || 0) - (a[1].updated || 0))
      .slice(0, limit)
      .map(([id]) => episodesById.get(id));
  }
}

export const library = new LibraryStore();
