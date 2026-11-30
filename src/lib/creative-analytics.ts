import type { SavedImage, SavedVideo } from "@/lib/gallery-store";
import type { CharacterPreset } from "@/lib/character-bible";

export interface SessionCreationSnapshot {
  id: number | string;
  url: string;
  prompt: string;
  ratio: string;
  country?: string;
}

export interface AnalyticsBucket {
  key: string;
  labelAr: string;
  count: number;
  percentage: number;
}

export interface MotifStat {
  id: string;
  labelAr: string;
  labelEn: string;
  count: number;
  percentage: number;
}

export interface DailyActivityPoint {
  date: string;
  images: number;
  videos: number;
  total: number;
}

export interface CreativeAnalyticsSummary {
  totalImages: number;
  totalVideos: number;
  totalCharacters: number;
  totalOutputs: number;
  averagePromptWords: number;
  uniqueCountriesCount: number;
  ratioDistribution: AnalyticsBucket[];
  engineDistribution: AnalyticsBucket[];
  topMotifs: MotifStat[];
  countryBreakdown: AnalyticsBucket[];
  characterStyleBreakdown: AnalyticsBucket[];
  recentActivityDays: DailyActivityPoint[];
}

interface MotifRule {
  id: string;
  labelAr: string;
  labelEn: string;
  patterns: RegExp[];
}

const MOTIF_RULES: MotifRule[] = [
  {
    id: "portrait",
    labelAr: "بورتريه وشخصيات",
    labelEn: "Portrait & Character",
    patterns: [/\bportrait\b/i, /\bperson\b/i, /\bface\b/i, /بورتريه/, /شخصية/, /ملامح/],
  },
  {
    id: "cinematic",
    labelAr: "أسلوب سينمائي",
    labelEn: "Cinematic Look",
    patterns: [/\bcinematic\b/i, /\banamorphic\b/i, /\bfilm\b/i, /سينمائ/],
  },
  {
    id: "lighting",
    labelAr: "تركيز على الإضاءة والظلال",
    labelEn: "Chiaroscuro & Lighting",
    patterns: [
      /\blighting\b/i,
      /\bchiaroscuro\b/i,
      /\brembrandt\b/i,
      /\bgolden hour\b/i,
      /\bsoftbox\b/i,
      /\bvolumetric\b/i,
      /إضاءة/,
      /اضاءة/,
      /ظلال/,
    ],
  },
  {
    id: "realism-35mm",
    labelAr: "واقعية فوتوغرافية وعدسات",
    labelEn: "35mm / Optical Realism",
    patterns: [
      /\b35mm\b/i,
      /\b85mm\b/i,
      /\b50mm\b/i,
      /\bphotoreal/i,
      /\bbokeh\b/i,
      /واقعي/,
      /عدسة/,
    ],
  },
  {
    id: "classical",
    labelAr: "كلاسيكي وفن تشكيلي",
    labelEn: "Classical & Fine Art",
    patterns: [/\bclassical\b/i, /\brenaissance\b/i, /\batelier\b/i, /\boil\b/i, /كلاسيك/, /فني/],
  },
  {
    id: "dual-interaction",
    labelAr: "مشاهد ثنائية وتفاعل",
    labelEn: "Dual Character Interaction",
    patterns: [/\bduo\b/i, /مشهد مدمج/, /شخصين/, /الطرفين/, /مصافحة/, /حوار/],
  },
  {
    id: "architecture",
    labelAr: "عمارة ومشاهد مكانية",
    labelEn: "Architecture & Environments",
    patterns: [
      /\barchitecture/i,
      /\broom\b/i,
      /\bcafe\b/i,
      /\bcity\b/i,
      /\btemple\b/i,
      /مقهى/,
      /غرفة/,
      /مدينة/,
      /معمار/,
    ],
  },
  {
    id: "nature",
    labelAr: "طبيعة وإضاءة خارجية",
    labelEn: "Nature & Landscapes",
    patterns: [/\bnature\b/i, /\bsunset\b/i, /\bbeach\b/i, /\bforest\b/i, /طبيعة/, /غروب/, /شاطئ/],
  },
];

const SOURCE_LABELS_AR: Record<string, string> = {
  "auracraft-studio": "الاستوديو الرئيسي",
  "dual-scene-composer": "دمج صورتين بمشهد واحد",
  "storyboard-director": "مخرج القصص (Storyboard)",
  "enhance-4k": "معمل الترقية 4K",
  "prompt-architect": "مهندس البرومبت",
  "image-to-video": "تحريك الفيديو (Wan 2.2)",
  generator: "مولد الصور",
  database: "السحابة",
};

function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

function toRatioKey(raw?: string): string {
  if (!raw) return "1:1";
  const normalized = raw.trim();
  if (normalized === "1:1" || normalized === "16:9" || normalized === "9:16") {
    return normalized;
  }
  return "أخرى";
}

function toDayKey(iso?: string): string | null {
  if (!iso) return null;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().slice(0, 10);
}

/**
 * Computes strictly real, non-fabricated creative analytics from user's saved gallery,
 * videos, characters, and active session creations.
 */
export function computeCreativeAnalytics(input: {
  images: SavedImage[];
  videos: SavedVideo[];
  characters: CharacterPreset[];
  sessionCreations?: SessionCreationSnapshot[];
}): CreativeAnalyticsSummary {
  const images = input.images || [];
  const videos = input.videos || [];
  const characters = input.characters || [];
  const sessionCreations = input.sessionCreations || [];

  // Deduplicate session items that aren't already in IndexedDB gallery images by matching prompt+url or id
  const knownIds = new Set(images.map((i) => i.id));
  const extraSessionImages: SavedImage[] = [];
  for (const s of sessionCreations) {
    const sid = `img_${String(s.id)}`;
    if (!knownIds.has(sid) && !knownIds.has(String(s.id))) {
      const tsNum = Number(s.id);
      const createdAtIso =
        Number.isFinite(tsNum) && tsNum > 1_000_000_000_000
          ? new Date(tsNum).toISOString()
          : new Date().toISOString();
      extraSessionImages.push({
        id: sid,
        image_url: s.url,
        prompt: s.prompt,
        created_at: createdAtIso,
        source: "auracraft-studio",
        ratio: s.ratio,
        country: s.country,
      });
    }
  }

  const allImages = [...images, ...extraSessionImages];
  const totalImages = allImages.length;
  const totalVideos = videos.length;
  const totalCharacters = characters.length;
  const totalOutputs = totalImages + totalVideos;

  // Aspect ratios across all visual assets
  const ratioCounts = new Map<string, number>();
  for (const img of allImages) {
    const key = toRatioKey(img.ratio);
    ratioCounts.set(key, (ratioCounts.get(key) || 0) + 1);
  }
  for (const vid of videos) {
    const key = toRatioKey(vid.aspect_ratio);
    ratioCounts.set(key, (ratioCounts.get(key) || 0) + 1);
  }

  const ratioLabels: Record<string, string> = {
    "1:1": "مربع 1:1",
    "16:9": "عريض سينمائي 16:9",
    "9:16": "عمودي 9:16",
    أخرى: "مقاسات مخصصة",
  };

  const ratioDistribution: AnalyticsBucket[] = Array.from(ratioCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([key, count]) => ({
      key,
      labelAr: ratioLabels[key] || key,
      count,
      percentage: totalOutputs > 0 ? Math.round((count / totalOutputs) * 100) : 0,
    }));

  // Engine / Source breakdown
  const engineCounts = new Map<string, number>();
  for (const img of allImages) {
    const src = img.source || "auracraft-studio";
    engineCounts.set(src, (engineCounts.get(src) || 0) + 1);
  }
  for (const vid of videos) {
    const src = vid.source || "image-to-video";
    engineCounts.set(src, (engineCounts.get(src) || 0) + 1);
  }

  const engineDistribution: AnalyticsBucket[] = Array.from(engineCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([key, count]) => ({
      key,
      labelAr: SOURCE_LABELS_AR[key] || key,
      count,
      percentage: totalOutputs > 0 ? Math.round((count / totalOutputs) * 100) : 0,
    }));

  // Real prompt text analysis
  const allPrompts = [
    ...allImages.map((i) => i.prompt || ""),
    ...videos.map((v) => v.prompt || ""),
  ].filter((p) => p.trim().length > 0);

  const totalWords = allPrompts.reduce((sum, p) => sum + countWords(p), 0);
  const averagePromptWords = allPrompts.length > 0 ? Math.round(totalWords / allPrompts.length) : 0;

  const topMotifs: MotifStat[] = MOTIF_RULES.map((rule) => {
    const count = allPrompts.reduce((acc, text) => {
      return rule.patterns.some((re) => re.test(text)) ? acc + 1 : acc;
    }, 0);
    return {
      id: rule.id,
      labelAr: rule.labelAr,
      labelEn: rule.labelEn,
      count,
      percentage: allPrompts.length > 0 ? Math.round((count / allPrompts.length) * 100) : 0,
    };
  })
    .filter((m) => m.count > 0)
    .sort((a, b) => b.count - a.count);

  // Country / cultural styling breakdown
  const countryCounts = new Map<string, number>();
  for (const img of allImages) {
    if (img.country && img.country.trim()) {
      const c = img.country.trim();
      countryCounts.set(c, (countryCounts.get(c) || 0) + 1);
    }
  }
  const countryBreakdown: AnalyticsBucket[] = Array.from(countryCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([key, count]) => ({
      key,
      labelAr: key,
      count,
      percentage: totalImages > 0 ? Math.round((count / totalImages) * 100) : 0,
    }));

  // Character styles breakdown
  const charStyleCounts = new Map<string, number>();
  for (const char of characters) {
    const st = char.style || "cinematic";
    charStyleCounts.set(st, (charStyleCounts.get(st) || 0) + 1);
  }
  const characterStyleBreakdown: AnalyticsBucket[] = Array.from(charStyleCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([key, count]) => ({
      key,
      labelAr: key,
      count,
      percentage: totalCharacters > 0 ? Math.round((count / totalCharacters) * 100) : 0,
    }));

  // Daily activity log (strictly real dates from created_at)
  const dayMap = new Map<string, { images: number; videos: number }>();
  for (const img of allImages) {
    const day = toDayKey(img.created_at);
    if (!day) continue;
    const entry = dayMap.get(day) || { images: 0, videos: 0 };
    entry.images += 1;
    dayMap.set(day, entry);
  }
  for (const vid of videos) {
    const day = toDayKey(vid.created_at);
    if (!day) continue;
    const entry = dayMap.get(day) || { images: 0, videos: 0 };
    entry.videos += 1;
    dayMap.set(day, entry);
  }

  const recentActivityDays: DailyActivityPoint[] = Array.from(dayMap.entries())
    .sort((a, b) => b[0].localeCompare(a[0]))
    .slice(0, 7)
    .map(([date, counts]) => ({
      date,
      images: counts.images,
      videos: counts.videos,
      total: counts.images + counts.videos,
    }));

  return {
    totalImages,
    totalVideos,
    totalCharacters,
    totalOutputs,
    averagePromptWords,
    uniqueCountriesCount: countryCounts.size,
    ratioDistribution,
    engineDistribution,
    topMotifs,
    countryBreakdown,
    characterStyleBreakdown,
    recentActivityDays,
  };
}
