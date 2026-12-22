#!/usr/bin/env python3
"""Sync Rabbi Lavian's full SoundCloud archive (RSS + optional Playlists API) into public/data/catalog.json.

Uses only the Python standard library.
- Always paginates all SoundCloud RSS pages (currently 2,188+ shiurim with direct MP3 enclosures).
- When SOUNDCLOUD_CLIENT_ID and SOUNDCLOUD_CLIENT_SECRET are present in the environment, also fetches
  Rabbi Lavian's official SoundCloud playlists (and respects any playlist tagged 'pinned').
- Otherwise falls back to smart trilingual Series grouping (Farsi / Hebrew / English).
"""
import base64
import email.utils
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path

USER_ID = "855152236"
RSS_URL = f"https://feeds.soundcloud.com/users/soundcloud:users:{USER_ID}/sounds.rss"
API = "https://api.soundcloud.com"
TOKEN_URL = "https://secure.soundcloud.com/oauth/token"
OUT = Path(__file__).resolve().parent.parent / "public" / "data" / "catalog.json"

NS = {
    "itunes": "http://www.itunes.com/dtds/podcast-1.0.dtd",
    "atom": "http://www.w3.org/2005/Atom",
}

CATEGORIES = [
    ("parasha", "Parashat Hashavua", "پاراشای هفته", "#0062E4"),
    ("yomtov", "Yomim Tovim", "اعیاد و مناسبت‌ها", "#8A4B12"),
    ("machshava", "Emunah & Machshava", "ایمان و معارف", "#4C3A8C"),
    ("english", "English", "انگلیسی", "#1F5F8B"),
    ("more", "More", "بیشتر", "#0F6B54"),
]

CATEGORY_WORDS = [
    ("yomtov", r"pesach|purim|chanuk|hanuk|succos|sukkos|shavuos|rosh hashana|yom kippur|elul|חנוכה|פורים|פסח|خنوکا|پوریم|پسح"),
    ("parasha", r"parash|parsha|פרשת|פרשה|پاراشا"),
    ("machshava", r"emuna|bitachon|gematri|tzadik|אמונה|בטחון|גמטרי|ایمان|بیتاخون|گمتری|زندگی نامه"),
]

FALLBACK_SERIES_RULES = [
    ("parasha", "Parashat Hashavua", "پاراشای هفته", "פר", "#0062E4", "parasha",
     r"parash|parsha|פרשת|פרשה|پاراشا|bereishis|noach|lech lecha|vayera|chayei|toldos|vayeitzei|vayishlach|vayeishev|mikeitz|vayigash|vayechi|shemos|vaera|beshalach|yisro|mishpatim|terumah|tetzaveh|ki tisa|vayakhel|pekudei|vayikra|tzav|shemini|tazria|metzora|acharei|kedoshim|emor|behar|bechukosai|bamidbar|naso|behaloscha|shelach|korach|chukas|balak|pinchas|matos|masei|devarim|vaeschanan|eikev|re'eh|shoftim|ki teitzei|ki tavo|nitzavim|vayelech|haazinu"),
    ("chanukah", "Chanukah", "خنوکا", "חנ", "#8A4B12", "yomtov", r"chanuk|hanuk|חנוכה|خنوکا|حنوکا|maccab|חשמונ"),
    ("pesach", "Pesach", "پسح", "פס", "#9A4A12", "yomtov", r"pesach|פסח|پسح|پساخ|haggad|seder"),
    ("purim", "Purim", "پوریم", "פו", "#A14B1A", "yomtov", r"purim|פורים|پوریم|megill|esther|מגיל"),
    ("yamim-noraim", "Yamim Noraim & Teshuvah", "ایام نورائیم و تشووا", "תש", "#7C3E18", "yomtov", r"rosh hashan|kippur|elul|teshuv|ראש השנה|כיפור|תשובה|کیپور|روش هشانا|تشوا"),
    ("emunah", "Emunah & Bitachon", "ایمان و بیتاخون", "אמ", "#4C3A8C", "machshava", r"emuna|bitachon|אמונה|בטחון|ایمان|بیتاخون|ביطاخون|gematri|גמטרי|گمتری"),
    ("tzaddikim", "Lives of the Tzaddikim", "زندگی‌نامه صدیقیم", "צד", "#0F6B54", "more", r"زندگی نامه|زندگینامه|biograph|תולדות חייו|זיע\"א|سالگرد|hilula|הילול"),
    ("english", "English Shiurim", "شیعوریم انگلیسی", "EN", "#1F5F8B", "english", None),
]


def detect_lang(title: str) -> str:
    if re.search(r"[\u0600-\u06FF]", title):
        return "fa"
    if re.search(r"[\u0590-\u05FF]", title) and not re.search(r"[A-Za-z]{4,}", title):
        return "he"
    return "en"


def parse_duration(raw: str) -> int:
    if not raw:
        return 0
    raw = raw.strip()
    if raw.isdigit():
        return int(raw)
    parts = [int(p) for p in raw.split(":") if p.isdigit()]
    if len(parts) == 3:
        return parts[0] * 3600 + parts[1] * 60 + parts[2]
    if len(parts) == 2:
        return parts[0] * 60 + parts[1]
    return parts[0] if parts else 0


def parse_rss_date(raw: str):
    if not raw:
        return None, None
    try:
        dt = email.utils.parsedate_to_datetime(raw)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        dt = dt.astimezone(timezone.utc)
        return dt.strftime("%Y-%m-%d"), dt.strftime("%Y-%m-%dT%H:%M:%SZ")
    except Exception:
        return None, None


def big_artwork(url: str | None) -> str | None:
    if not url:
        return None
    return url.replace("-large.", "-t500x500.")


def clean_link(url: str | None) -> str | None:
    if not url:
        return None
    return urllib.parse.urlsplit(url)._replace(query="", fragment="").geturl()


def fetch_bytes(url: str, headers=None, data=None, retries=3) -> bytes:
    for attempt in range(retries):
        req = urllib.request.Request(url, data=data, headers={"User-Agent": "RabbiLavianWebSync/1.0", **(headers or {})})
        try:
            with urllib.request.urlopen(req, timeout=30) as resp:
                return resp.read()
        except urllib.error.HTTPError as e:
            if e.code in (429, 500, 502, 503, 504) and attempt < retries - 1:
                time.sleep(3 * (attempt + 1))
                continue
            raise
        except urllib.error.URLError:
            if attempt < retries - 1:
                time.sleep(3)
                continue
            raise
    return b""


def fetch_rss_all():
    episodes = {}
    channel_meta = {}
    url = RSS_URL
    page = 0
    while url and page < 20:
        page += 1
        raw = fetch_bytes(url)
        root = ET.fromstring(raw)
        ch = root.find("channel")
        if page == 1 and ch is not None:
            img = ch.find("itunes:image", NS)
            channel_meta = {
                "title": (ch.findtext("title") or "Rabbi Lavian").strip(),
                "description": (ch.findtext("description") or "").strip(),
                "avatar": img.attrib.get("href") if img is not None else None,
            }
        items = root.findall(".//item")
        for it in items:
            guid = (it.findtext("guid") or "").strip()
            tid = guid.split("/")[-1] if "/" in guid else guid
            enc = it.find("enclosure")
            audio = enc.attrib.get("url") if enc is not None else None
            if not tid or not audio:
                continue
            title = (it.findtext("title") or "").strip()
            date_str, uploaded_str = parse_rss_date(it.findtext("pubDate") or "")
            dur = parse_duration(it.findtext("itunes:duration", "", NS))
            art_el = it.find("itunes:image", NS)
            art_url = big_artwork(art_el.attrib.get("href")) if art_el is not None else None
            # Avoid duplicating the default user avatar on every single track in JSON
            if art_url and art_url == channel_meta.get("avatar"):
                art_url = None
            episodes[tid] = {
                "id": tid,
                "title": title,
                "date": date_str,
                "uploaded": uploaded_str,
                "duration": dur,
                "audio": audio,
                "link": clean_link(it.findtext("link")),
                "lang": detect_lang(title),
                **({"artwork": art_url} if art_url else {}),
            }
        nxt = [l.attrib.get("href") for l in root.findall(".//atom:link", NS) if l.attrib.get("rel") == "next"]
        print(f"  RSS page {page}: {len(items)} items (unique total {len(episodes)})")
        url = nxt[0] if nxt and items else None
    ordered = sorted(episodes.values(), key=lambda e: e.get("uploaded") or "", reverse=True)
    return channel_meta, ordered


def fetch_api_playlists(episodes_by_id):
    cid = os.environ.get("SOUNDCLOUD_CLIENT_ID", "").strip()
    secret = os.environ.get("SOUNDCLOUD_CLIENT_SECRET", "").strip()
    if not cid or not secret:
        return None
    basic = base64.b64encode(f"{cid}:{secret}".encode()).decode()
    tok_raw = fetch_bytes(
        TOKEN_URL,
        {"Authorization": f"Basic {basic}", "Content-Type": "application/x-www-form-urlencoded", "Accept": "application/json"},
        urllib.parse.urlencode({"grant_type": "client_credentials"}).encode(),
    )
    token = json.loads(tok_raw)["access_token"]
    auth = {"Authorization": f"OAuth {token}", "Accept": "application/json"}

    def paged(url):
        while url:
            page = json.loads(fetch_bytes(url, auth))
            if isinstance(page, list):
                yield from page
                return
            yield from page.get("collection", [])
            url = page.get("next_href")

    user = json.loads(fetch_bytes(f"{API}/users/{USER_ID}", auth))
    user_permalink = user.get("permalink") or "rabbilavian"
    playlists = []
    for p in paged(f"{API}/users/{USER_ID}/playlists?linked_partitioning=true&limit=50&show_tracks=false"):
        pid = str(p["id"])
        try:
            tracks = list(paged(f"{API}/playlists/{pid}/tracks?linked_partitioning=true&limit=200"))
        except Exception:
            tracks = json.loads(fetch_bytes(f"{API}/playlists/{pid}?show_tracks=true", auth)).get("tracks", [])
        title = (p.get("title") or "").strip()
        low = title.lower()
        tags = (p.get("tag_list") or "").lower()
        desc = (p.get("description") or "").lower()
        pinned = "pinned" in tags or "#pinned" in low or "#pinned" in desc
        cat = next((c for c, words in CATEGORY_WORDS if re.search(words, low)), None)
        if cat is None:
            cat = "more" if re.search(r"[\u0590-\u06FF]", title) else "english"
        color = next(col for k, _, _, col in CATEGORIES if k == cat)
        words = [w for w in re.split(r"[^A-Za-z']+", title) if w and w.lower() not in {"of", "the", "with", "and", "r", "r'", "rabbi", "lavian"} and not w.isdigit()]
        badge = (words[0][0] + (words[1][0] if len(words) > 1 else words[0][1:2])).upper() if words else "RL"

        track_ids = []
        for t in tracks:
            tid = str(t.get("id") or "")
            if not tid:
                continue
            track_ids.append(tid)
            if tid not in episodes_by_id:
                link = clean_link(t.get("permalink_url"))
                permalink = t.get("permalink") or (urllib.parse.urlsplit(link).path.rstrip("/").split("/")[-1] if link else "")
                audio = f"https://feeds.soundcloud.com/stream/{tid}-{user_permalink}-{permalink}.mp3" if permalink else None
                if audio:
                    t_title = (t.get("title") or "").strip()
                    episodes_by_id[tid] = {
                        "id": tid,
                        "title": t_title,
                        "date": (t.get("created_at") or "")[:10].replace("/", "-"),
                        "uploaded": (t.get("created_at") or ""),
                        "duration": round((t.get("duration") or 0) / 1000),
                        "audio": audio,
                        "link": link,
                        "lang": detect_lang(t_title),
                    }
        if not track_ids:
            continue
        created_str = (p.get("created_at") or "")[:10].replace("/", "-")
        updated_str = (p.get("last_modified") or p.get("created_at") or "")[:10].replace("/", "-")
        playlists.append({
            "id": pid,
            "title": title,
            "titleFa": title,
            "category": cat,
            "badge": badge,
            "color": color,
            "pinned": pinned,
            "artwork": big_artwork(p.get("artwork_url")),
            "link": clean_link(p.get("permalink_url")),
            "created": created_str,
            "updated": updated_str,
            "trackIds": track_ids,
        })
    playlists.sort(key=lambda x: (not x["pinned"], "" if not (x.get("created") or x.get("updated")) else "~" + "".join(chr(255 - ord(c)) for c in (x.get("created") or x.get("updated")))))
    return playlists


def build_fallback_playlists(episodes):
    groups = {r[0]: [] for r in FALLBACK_SERIES_RULES}
    groups["more"] = []
    for ep in episodes:
        t = ep["title"]
        matched = False
        for sid, _title, _fa, _badge, _color, _cat, pat in FALLBACK_SERIES_RULES:
            if pat is None:
                if not re.search(r"[\u0590-\u06FF]", t):
                    groups[sid].append(ep["id"])
                    matched = True
                    break
            elif re.search(pat, t, re.I):
                groups[sid].append(ep["id"])
                matched = True
                break
        if not matched:
            groups["more"].append(ep["id"])

    ep_map = {e["id"]: e for e in episodes}
    playlists = []
    for sid, title, title_fa, badge, color, cat, _pat in FALLBACK_SERIES_RULES:
        tids = groups[sid]
        if not tids:
            continue
        latest_date = ep_map[tids[0]].get("date") or ""
        playlists.append({
            "id": sid,
            "title": title,
            "titleFa": title_fa,
            "category": cat,
            "badge": badge,
            "color": color,
            "pinned": sid == "parasha",
            "updated": latest_date,
            "trackIds": tids,
        })
    if groups["more"]:
        tids = groups["more"]
        playlists.append({
            "id": "more",
            "title": "More Shiurim",
            "titleFa": "سایر شیعوریم",
            "category": "more",
            "badge": "RL",
            "color": "#475569",
            "pinned": False,
            "updated": ep_map[tids[0]].get("date") or "",
            "trackIds": tids,
        })
    return playlists


def main():
    print("Fetching Rabbi Lavian SoundCloud RSS feed...")
    meta, episodes = fetch_rss_all()
    ep_by_id = {e["id"]: e for e in episodes}

    api_playlists = fetch_api_playlists(ep_by_id)
    if api_playlists:
        playlists = api_playlists
        source_mode = "playlists_api"
        episodes = sorted(ep_by_id.values(), key=lambda e: e.get("uploaded") or "", reverse=True)
        print(f"Loaded {len(playlists)} official SoundCloud playlists.")
    else:
        playlists = build_fallback_playlists(episodes)
        source_mode = "rss_curated"
        print(f"Built {len(playlists)} curated series from RSS (no SoundCloud API secrets set).")

    # Tag each episode with its primary playlist badge/color for clean fallback tiles
    ep_badge = {}
    for pl in playlists:
        for tid in pl["trackIds"]:
            if tid not in ep_badge:
                ep_badge[tid] = (pl["badge"], pl["color"], pl["id"])
    for ep in episodes:
        b, c, pid = ep_badge.get(ep["id"], ("RL", "#0062E4", "more"))
        ep["badge"] = b
        ep["color"] = c
        ep["seriesId"] = pid

    payload = {
        "updated": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "mode": source_mode,
        "speaker": "Rabbi Lavian",
        "avatar": meta.get("avatar"),
        "categories": [{"id": k, "title": t, "titleFa": tfa, "color": c} for k, t, tfa, c in CATEGORIES],
        "playlists": playlists,
        "episodes": episodes,
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")))
    size_kb = OUT.stat().st_size / 1024
    print(f"Wrote {len(episodes)} shiurim and {len(playlists)} series to {OUT} ({size_kb:.1f} KB).")


if __name__ == "__main__":
    sys.exit(main())
