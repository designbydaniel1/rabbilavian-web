// Trilingual Topics Engine ported directly from rabbilavian-ios/FeedPlayer/Services/Topics.swift

const PARSHIYOS =
  "bereishis|noach|lech lecha|vayera|chayei|toldos|vayeitzei|vayishlach|vayeishev|mikeitz|vayigash|vayechi|shemos|vaera|beshalach|yisro|mishpatim|terumah|tetzaveh|sisa|vayakhel|pekudei|vayikra|tzav|shemini|tazria|metzora|acharei|kedoshim|emor|behar|bechukosai|bamidbar|naso|behaloscha|bahaloscha|shelach|korach|chukas|balak|pinchas|matos|masei|devarim|vaeschanan|eikev|re'eh|shoftim|seitzei|savo|nitzavim|vayelech|haazinu";

export const TOPICS = [
  { id: "parsha", name: "Parasha", nameFa: "پاراشا", color: "#0062E4", re: new RegExp(`parsha|parash|פרשת|פרשה|پاراشا|پاراشای|\\b(${PARSHIYOS})\\b`, "i") },
  { id: "chanukah", name: "Chanukah", nameFa: "خنوکا", color: "#8A4B12", re: /chanuk|hanuk|חנוכה|خنوکا|حنوکا/i },
  { id: "purim", name: "Purim", nameFa: "پوریم", color: "#9A3412", re: /purim|פורים|پوریم|megillah/i },
  { id: "pesach", name: "Pesach", nameFa: "پسح", color: "#8A4B12", re: /pesach|פסח|پسح|پساخ|haggad|seder/i },
  { id: "emunah", name: "Emunah & Bitachon", nameFa: "ایمان و بیتاخون", color: "#4C3A8C", re: /emuna|bitachon|אמונה|בטחון|ایمان|بیتاخون|بیطاخون/i },
  { id: "gematria", name: "Gematria & Remazim", nameFa: "گمتری و رموز", color: "#1F5F8B", re: /gematri|remez|remaz|גמטרי|רמז|گمتری|گماتری|رموز|رمز/i },
  { id: "qa", name: "Questions & Answers", nameFa: "سوال و پاسخ", color: "#4C3A8C", re: /question|سوال|پاسخ|שאלה/i },
  { id: "tzaddikim", name: "Lives of the Tzaddikim", nameFa: "زندگی‌نامه صدیقیم", color: "#0F6B54", re: /biograph|زندگی نامه|زندگینامه|תולדות חייו|זיע"א|سالگرد/i },
  { id: "shabbos", name: "Shabbos", nameFa: "شبات", color: "#334155", re: /shabbos|shabbat|שבת|شبات|شابات/i },
  { id: "teshuvah", name: "Teshuvah & Yamim Noraim", nameFa: "تشووا و ایام نورائیم", color: "#7C3E18", re: /teshuv|rosh hashan|kippur|yom hadin|elul|תשובה|ראש השנה|כפרות|کیپور|روش هشانا|تشوا|تشووا|کپاروت/i },
  { id: "sukkos", name: "Sukkos & Simchas Torah", nameFa: "سوکوت و سیمخا توراه", color: "#0F6B54", re: /sukk|sukut|succ|minim|סוכות|שמחת תורה|שמיני עצרת|سوکوت|سوکا|شمینی عصرت|سیمخا توراه/i },
  { id: "tefillah", name: "Tefillah", nameFa: "تفیلا", color: "#0062E4", re: /tefil|tehil|תפילה|תהלים|تفیلا|تهیلیم/i },
  { id: "avos", name: "The Avos", nameFa: "آووت", color: "#1F5F8B", re: /avraham|abraham|yitzchak|akedat|אברהם|יצחק|اوراهام|ایسخاک|ایسخاق/i },
];

export function buildTopicIndex(episodes, playlists) {
  const plNameById = new Map(playlists.map((p) => [p.id, p.title]));
  const map = new Map(TOPICS.map((tp) => [tp.id, []]));
  for (const ep of episodes) {
    const text = `${ep.title} || ${plNameById.get(ep.seriesId) || ""}`;
    for (const tp of TOPICS) {
      if (tp.re.test(text)) {
        map.get(tp.id).push(ep);
      }
    }
  }
  const ranked = TOPICS
    .map((tp) => ({ ...tp, episodes: map.get(tp.id) || [], count: (map.get(tp.id) || []).length }))
    .filter((tp) => tp.count > 0)
    .sort((a, b) => b.count - a.count);
  return { ranked, byId: new Map(ranked.map((tp) => [tp.id, tp])) };
}
