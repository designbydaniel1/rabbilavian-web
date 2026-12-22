// Loads Rabbi Lavian's synced SoundCloud catalog (public/data/catalog.json)
// and computes Featured Playlist (pinned playlist first, otherwise newest playlist),
// recent shiurim (last 30 days), and the 13 trilingual Topics index.

import { buildTopicIndex } from "./topics.js";

export async function loadCatalog() {
  const resp = await fetch("./data/catalog.json");
  if (!resp.ok) throw new Error(`Catalog HTTP ${resp.status}`);
  const raw = await resp.json();

  const episodes = raw.episodes || [];
  const byId = new Map(episodes.map((ep) => [ep.id, ep]));

  const playlists = (raw.playlists || [])
    .map((pl) => {
      const eps = (pl.trackIds || []).map((id) => byId.get(id)).filter(Boolean);
      return {
        ...pl,
        episodes: eps,
        count: eps.length,
      };
    })
    .filter((pl) => pl.count > 0);

  const playlistById = new Map(playlists.map((p) => [p.id, p]));

  // Featured Playlist: prefers any playlist with `pinned: true`, else most newly created playlist
  const featuredPlaylist =
    playlists.find((p) => p.pinned) ||
    [...playlists].sort((a, b) => (b.created || b.updated || "").localeCompare(a.created || a.updated || ""))[0] ||
    null;

  // Last 30 days (with graceful fallback to latest 30 shiurim if fewer than 12 in last 30d)
  const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
  let recent = episodes.filter((ep) => {
    const ts = Date.parse(ep.uploaded || ep.date || "");
    return Number.isFinite(ts) && ts >= cutoff;
  });
  if (recent.length < 12) recent = episodes.slice(0, 30);

  const topics = buildTopicIndex(episodes, playlists);

  return {
    updated: raw.updated,
    mode: raw.mode,
    avatar: raw.avatar,
    categories: raw.categories || [],
    episodes,
    byId,
    playlists,
    playlistById,
    featuredPlaylist,
    recent,
    topics,
  };
}
