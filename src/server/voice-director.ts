import { GoogleGenAI } from "@google/genai";

export type GeminiVoiceName = "Kore" | "Zephyr" | "Charon" | "Puck" | "Fenrir";

export type CharacterArchetype =
  | "warrior_man"
  | "warrior_woman"
  | "mature_man"
  | "young_man"
  | "mature_woman"
  | "young_girl"
  | "child"
  | "epic_narrator";

export type VoicePreference = "auto" | CharacterArchetype | GeminiVoiceName | "female" | "male";

export type DialectMode = "auto" | "fusha" | "egyptian" | "gulf" | "levantine" | "original";

export type ResolvedDialect = "fusha" | "egyptian" | "gulf" | "levantine" | "english";

export interface VoiceDirectionResult {
  archetype: CharacterArchetype;
  characterLabelAr: string;
  recommendedVoice: GeminiVoiceName;
  resolvedVoice: GeminiVoiceName;
  recommendedDialect: ResolvedDialect;
  resolvedDialect: ResolvedDialect;
  dialectLabelAr: string;
  reasonAr: string;
  voiceStylePrompt: string;
  finalSpeechText: string;
  wasTextAdapted: boolean;
  suggestedSpeechText: string;
  analysisSource: "gemini-vision" | "heuristic-fallback";
}

export interface AnalyzeVoiceContextInput {
  imageBase64?: string | undefined;
  imageUrl?: string | undefined;
  mimeType?: string | undefined;
  userPrompt?: string | undefined;
  speechText?: string | undefined;
  voicePreference?: string | undefined;
  dialectMode?: string | undefined;
}

const ARCHETYPE_PROFILES: Record<
  CharacterArchetype,
  {
    labelAr: string;
    defaultVoice: GeminiVoiceName;
    defaultDialect: ResolvedDialect;
    baseStyle: string;
    sampleFusha: string;
    sampleEgyptian: string;
    sampleGulf: string;
    sampleLevantine: string;
  }
> = {
  warrior_man: {
    labelAr: "رجل حرب / محارب",
    defaultVoice: "Fenrir",
    defaultDialect: "fusha",
    baseStyle:
      "Deep, powerful, battle-hardened male warrior voice with commanding heroic gravitas, intense chest resonance, and dramatic battlefield authority",
    sampleFusha: "تقدّموا أيها الأبطال، فاليوم يومُ العزِّ والنصر!",
    sampleEgyptian: "اثبتوا مكانكم يا رجالة، النصر بتاعنا النهاردة!",
    sampleGulf: "اثبتوا يا أبطال، اليوم يومكم والنصر حليفنا بإذن الله!",
    sampleLevantine: "شدّوا الهمّة يا شباب، اليوم النصر إلنا!",
  },
  warrior_woman: {
    labelAr: "امرأة محاربة",
    defaultVoice: "Kore",
    defaultDialect: "fusha",
    baseStyle:
      "Fierce, commanding, heroic adult female warrior voice, bold and resolute with dramatic cinematic strength",
    sampleFusha: "لن نتراجع خطوةً واحدة، استعدوا للمعركة!",
    sampleEgyptian: "مش هنرجع خطوة لورا، خليكوا جاهزين!",
    sampleGulf: "ما راح نتراجع خطوة وحدة، استعدوا!",
    sampleLevantine: "ما رح نتراجع ولا خطوة، جهّزوا حالكم!",
  },
  mature_man: {
    labelAr: "رجل ناضج / حكيم",
    defaultVoice: "Charon",
    defaultDialect: "fusha",
    baseStyle:
      "Deep, calm, wise and authoritative mature male voice with rich timbre and steady dignified pacing",
    sampleFusha: "الحكمةُ في الصبر، ولكلِّ خطوةٍ زمانُها المعلوم.",
    sampleEgyptian: "اسمع مني يا ابني، الصبر دايماً مفتاح الفرج.",
    sampleGulf: "اسمع كلامي زين، الصبر والحكمة دايم يغلبون العجلة.",
    sampleLevantine: "اسمع منّي، الصبر والهدوء دايماً بيفتحوا كل الأبواب.",
  },
  young_man: {
    labelAr: "شاب",
    defaultVoice: "Puck",
    defaultDialect: "egyptian",
    baseStyle:
      "Natural, energetic, charismatic young adult male voice with clear articulation and lively expressive tone",
    sampleFusha: "أهلاً بكم جميعاً، يسعدني أن أشارككم هذه اللحظة الرائعة.",
    sampleEgyptian: "أهلاً بيكم يا جماعة، مبسوط جداً إني معاكم النهاردة!",
    sampleGulf: "يا هلا والله فيكم، حياكم الله ومبسوط بشوفتكم اليوم!",
    sampleLevantine: "أهلاً وسهلاً فيكم، كتير مبسوط إني معكم اليوم!",
  },
  mature_woman: {
    labelAr: "امرأة",
    defaultVoice: "Kore",
    defaultDialect: "egyptian",
    baseStyle:
      "Warm, poised, articulate adult woman voice with natural emotional depth, grace, and confident presence",
    sampleFusha: "مرحباً بكم، تشرّفتُ بلقائكم في هذا اليوم الجميل.",
    sampleEgyptian: "أهلاً بيكم، منورين الدنيا ومبسوطة أوي بوجودكم النهاردة.",
    sampleGulf: "يا هلا فيكم، نورتونا والله وسعيدة جداً بلقائكم اليوم.",
    sampleLevantine: "أهلاً فيكم، نورتوا الدنيا وكتير فرحانة بلقائكم اليوم.",
  },
  young_girl: {
    labelAr: "فتاة شابة",
    defaultVoice: "Zephyr",
    defaultDialect: "egyptian",
    baseStyle:
      "Bright, sweet, youthful female voice in her late teens or early twenties, expressive, soft, and naturally lively",
    sampleFusha: "مرحباً يا أصدقاء! أتمنى لكم يوماً مليئاً بالسعادة والأمل.",
    sampleEgyptian: "أهلاً بيكم يا أصحابي! مبسوطة أوي إني بتكلم معاكم دلوقتي.",
    sampleGulf: "هلا والله بصديقاتي! مره مبسوطة إني أسولف معاكم الحين.",
    sampleLevantine: "مرحبا يا حلوين! كتير فرحانة إني عم بحكي معكم هلق.",
  },
  child: {
    labelAr: "طفل / طفلة",
    defaultVoice: "Zephyr",
    defaultDialect: "egyptian",
    baseStyle:
      "Light, innocent, playful and bright child voice with cheerful energy and crisp gentle articulation",
    sampleFusha: "انظروا! هذا اليوم جميلٌ جداً ومليءٌ بالمفاجآت!",
    sampleEgyptian: "بصّوا! النهاردة يوم حلو أوي وأنا فرحان جداً!",
    sampleGulf: "شوفوا! اليوم مره حلو وأنا مره فرحان!",
    sampleLevantine: "شوفوا! اليوم كتير حلو وأنا كتير مبسوط!",
  },
  epic_narrator: {
    labelAr: "راوي سينمائي",
    defaultVoice: "Charon",
    defaultDialect: "fusha",
    baseStyle:
      "Resonant cinematic narrator voice, dramatic documentary gravitas, slow deliberate pacing and commanding clarity",
    sampleFusha: "في زمنٍ تشتدُّ فيه العواصف، يولدُ الأمل من قلب التحدي.",
    sampleEgyptian: "في لحظات بتغيّر التاريخ، وكل حكاية بتبدأ بخطوة.",
    sampleGulf: "في لحظات تغيّر مجرى الزمن، وتبقى القصة شاهدة للأبد.",
    sampleLevantine: "في لحظات بتغيّر كل شي، وكل حكاية إلها بداية.",
  },
};

const DIALECT_LABELS_AR: Record<ResolvedDialect, string> = {
  fusha: "عربية فصحى",
  egyptian: "عامية مصرية",
  gulf: "عامية خليجية",
  levantine: "عامية شامية",
  english: "الإنجليزية",
};

const DIALECT_STYLE_DIRECTIVES: Record<ResolvedDialect, string> = {
  fusha:
    "Speak in eloquent, crisp Modern Standard / Classical Arabic (Al-Fusha) with accurate grammatical endings, rich theatrical clarity, and zero regional slang.",
  egyptian:
    "Speak in authentic, natural Egyptian Colloquial Arabic (Al-Ammiya Al-Masriya) with realistic Cairo pronunciation, warm conversational rhythm, and natural phrasing.",
  gulf: "Speak in authentic Gulf Arabic (Khaleeji dialect) with natural regional cadence, warmth, and clear local pronunciation.",
  levantine:
    "Speak in natural Levantine Arabic (Shami dialect) with smooth melodic intonation and authentic everyday pronunciation.",
  english:
    "Speak in clear, expressive, natural English matching the character emotion and scene intensity.",
};

const VALID_ARCHETYPES = new Set<CharacterArchetype>([
  "warrior_man",
  "warrior_woman",
  "mature_man",
  "young_man",
  "mature_woman",
  "young_girl",
  "child",
  "epic_narrator",
]);

const VALID_GEMINI_VOICES = new Set<GeminiVoiceName>([
  "Kore",
  "Zephyr",
  "Charon",
  "Puck",
  "Fenrir",
]);

function normalizeDialectMode(mode?: string): DialectMode {
  const m = (mode || "auto").trim().toLowerCase();
  if (m === "fusha" || m === "msa" || m === "standard") return "fusha";
  if (m === "egyptian" || m === "eg" || m === "ammiya") return "egyptian";
  if (m === "gulf" || m === "khaleeji") return "gulf";
  if (m === "levantine" || m === "shami") return "levantine";
  if (m === "original" || m === "exact") return "original";
  return "auto";
}

function resolveOverrideVoice(pref?: string): {
  archetypeOverride?: CharacterArchetype;
  voiceOverride?: GeminiVoiceName;
} {
  const clean = (pref || "auto").trim();
  if (!clean || clean.toLowerCase() === "auto") return {};

  if (VALID_ARCHETYPES.has(clean as CharacterArchetype)) {
    const arch = clean as CharacterArchetype;
    return {
      archetypeOverride: arch,
      voiceOverride: ARCHETYPE_PROFILES[arch].defaultVoice,
    };
  }

  for (const v of VALID_GEMINI_VOICES) {
    if (v.toLowerCase() === clean.toLowerCase()) {
      return { voiceOverride: v };
    }
  }

  if (clean.toLowerCase() === "female")
    return { archetypeOverride: "mature_woman", voiceOverride: "Kore" };
  if (clean.toLowerCase() === "male")
    return { archetypeOverride: "mature_man", voiceOverride: "Charon" };
  return {};
}

function detectTextLanguageAndDialectHint(text: string): {
  isArabic: boolean;
  isEnglish: boolean;
  hintedDialect: ResolvedDialect;
} {
  const hasArabic = /[\u0600-\u06FF]/.test(text);
  const hasLatin = /[A-Za-z]/.test(text);
  if (!hasArabic && hasLatin) {
    return { isArabic: false, isEnglish: true, hintedDialect: "english" };
  }
  if (!hasArabic) {
    return { isArabic: false, isEnglish: false, hintedDialect: "fusha" };
  }

  const normalized = text.replace(/[\u064B-\u065F\u0670]/g, "");
  if (
    /\b(ازيك|إزيك|عامل ايه|عاملين ايه|عشان|علشان|دلوقتي|كده|أوي|اوي|بتاع|النهاردة|النهارده|عاوز|عايز|مش|هحارب|هنرجع|بينا|يا عم|يلا)\b/.test(
      normalized,
    )
  ) {
    return { isArabic: true, isEnglish: false, hintedDialect: "egyptian" };
  }
  if (/\b(شلونك|شخبارك|وش|الحين|مره|واجد|زين|ودي|تبي|ابغى|ابي|كذا|هلا والله)\b/.test(normalized)) {
    return { isArabic: true, isEnglish: false, hintedDialect: "gulf" };
  }
  if (/\b(كيفك|شو|هلق|كتير|منيح|بدي|عم|إلنا|معكم|حالي|هيك)\b/.test(normalized)) {
    return { isArabic: true, isEnglish: false, hintedDialect: "levantine" };
  }
  return { isArabic: true, isEnglish: false, hintedDialect: "fusha" };
}

function inferArchetypeFromText(combinedText: string): CharacterArchetype {
  const t = combinedText.toLowerCase();
  const isFemale =
    /(فتاة|فتاه|بنت|صبية|صبيه|امرأة|امراة|سيدة|سيده|ملكة|ملكه|أميرة|اميره|محاربة|محاربه|\bwoman\b|\bgirl\b|\blady\b|\bfemale\b|\bqueen\b|\bprincess\b|\bmaiden\b)/.test(
      t,
    );
  const isWar =
    /(حرب|معركة|معركه|محارب|محاربة|فارس|جندي|قتال|سيف|درع|خوذة|قائد|جيش|بطل|ملحمة|ملحمه|\bwarrior\b|\bwar\b|\bbattle\b|\bsoldier\b|\bknight\b|\barmor\b|\bsword\b|\bgladiator\b|\bspartan\b|\bepic\b|\bhero\b)/.test(
      t,
    );
  const isGirl =
    /(فتاة|فتاه|بنت|صبية|صبيه|شابة|شابه|\bgirl\b|\bteen\b|\bmaiden\b|\byoung woman\b)/.test(t);
  const isChild = /(طفل|طفلة|طفله|ولد صغير|بنت صغيرة|\bchild\b|\bkid\b|\bboy\b)/.test(t);
  const isMatureMan =
    /(شيخ|حكيم|ملك|عجوز|أب|رجل كبير|\belder\b|\bwise\b|\bking\b|\bsage\b|\bold man\b)/.test(t);
  const isYoungMan = /(شاب|فتى|\byoung man\b|\bguy\b)/.test(t);

  if (isChild) return "child";
  if (isWar && isFemale) return "warrior_woman";
  if (isWar) return "warrior_man";
  if (isGirl) return "young_girl";
  if (isFemale) return "mature_woman";
  if (isMatureMan) return "mature_man";
  if (isYoungMan) return "young_man";
  if (/(رجل|\bman\b|\bmale\b)/.test(t)) return "mature_man";
  return "mature_woman";
}

function adaptArabicTextLocally(
  text: string,
  target: ResolvedDialect,
): { text: string; adapted: boolean } {
  const clean = text.trim();
  if (!clean) return { text: clean, adapted: false };

  const hint = detectTextLanguageAndDialectHint(clean);
  if (!hint.isArabic || target === "english") {
    return { text: clean, adapted: false };
  }

  let out = clean;
  if (target === "fusha") {
    const replacements: Array<[RegExp, string]> = [
      [/أهلاً بيكم|أهلًا بيكم|اهلا بيكم/g, "أهلاً بكم"],
      [/أهلاً بيك|اهلا بيك/g, "أهلاً بك"],
      [/عاملين إيه|عاملين ايه/g, "كيف حالكم"],
      [/عامل إيه|عامل ايه/g, "كيف حالك"],
      [/إزيكم|ازيكم|شلونكم|كيفكم/g, "كيف حالكم"],
      [/إزيك|ازيك|شلونك|كيفك/g, "كيف حالك"],
      [/مبسوطة أوي|مبسوطة اوي|مبسوطة جداً|مبسوطة جدا/g, "سعيدةٌ جداً"],
      [/مبسوط أوي|مبسوط اوي|مبسوط جداً|مبسوط جدا/g, "سعيدٌ جداً"],
      [/فرحانة أوي|فرحانة اوي/g, "مسرورةٌ للغاية"],
      [/دلوقتي|هلق|الحين/g, "الآن"],
      [/النهاردة|النهارده/g, "اليوم"],
      [/بكرة|بكره/g, "غداً"],
      [/عشان|علشان/g, "لكي"],
      [/أوي|اوي|كتير|مرة|مره|واجد/g, "جداً"],
      [/كده|كذا|هيك/g, "هكذا"],
      [/إيه|ايه|شو|وش/g, "ماذا"],
      [/عاوزين|عايزين/g, "نريد"],
      [/عاوز|عايز|بدي|ابي|أبي|ابغى/g, "أريد"],
      [/مش /g, "لا "],
      [/يلا بينا|يلا/g, "هيا بنا"],
      [/معاكم/g, "معكم"],
      [/بيكم/g, "بكم"],
      [/يا جماعة/g, "يا رفاق"],
      [/يا رجالة/g, "أيها الأبطال"],
    ];
    for (const [rx, rep] of replacements) {
      out = out.replace(rx, rep);
    }
  } else if (target === "egyptian") {
    out = out.replace(/[\u064B-\u065F\u0670]/g, "");
    const replacements: Array<[RegExp, string]> = [
      [/أهلا بكم|اهلا بكم|مرحبا بكم/g, "أهلاً بيكم"],
      [/كيف حالكم/g, "إزيكم عاملين إيه"],
      [/كيف حالك/g, "إزيك عامل إيه"],
      [/سعيدة جدا/g, "مبسوطة أوي"],
      [/سعيد جدا/g, "مبسوط أوي"],
      [/الآن/g, "دلوقتي"],
      [/اليوم/g, "النهاردة"],
      [/غدا/g, "بكرة"],
      [/جدا|للغاية/g, "أوي"],
      [/هيا بنا/g, "يلا بينا"],
      [/نحن/g, "إحنا"],
      [/أريد/g, "عاوز"],
      [/سأقاتل/g, "هحارب"],
      [/لن نتراجع/g, "مش هنرجع"],
      [/بلقائكم/g, "إني شوفتكم"],
      [/أيها الأبطال/g, "يا أبطال"],
    ];
    for (const [rx, rep] of replacements) {
      out = out.replace(rx, rep);
    }
  } else if (target === "gulf") {
    out = out.replace(/[\u064B-\u065F\u0670]/g, "");
    const replacements: Array<[RegExp, string]> = [
      [/أهلا بكم|اهلا بكم|مرحبا بكم/g, "يا هلا والله فيكم"],
      [/كيف حالكم/g, "شلونكم عساكم بخير"],
      [/كيف حالك/g, "شلونك شخبارك"],
      [/سعيدة جدا/g, "مره مبسوطة"],
      [/سعيد جدا/g, "مره مبسوط"],
      [/الآن/g, "الحين"],
      [/جدا|للغاية/g, "مره"],
      [/أريد/g, "أبي"],
      [/بلقائكم/g, "بشوفتكم"],
    ];
    for (const [rx, rep] of replacements) {
      out = out.replace(rx, rep);
    }
  } else if (target === "levantine") {
    out = out.replace(/[\u064B-\u065F\u0670]/g, "");
    const replacements: Array<[RegExp, string]> = [
      [/أهلا بكم|اهلا بكم|مرحبا بكم/g, "أهلاً وسهلاً فيكم"],
      [/كيف حالكم/g, "كيفكم شو أخباركم"],
      [/كيف حالك/g, "كيفك شو أخبارك"],
      [/سعيدة جدا/g, "كتير فرحانة"],
      [/سعيد جدا/g, "كتير مبسوط"],
      [/الآن/g, "هلق"],
      [/جدا|للغاية/g, "كتير"],
      [/أريد/g, "بدي"],
      [/بلقائكم/g, "إني معكم"],
    ];
    for (const [rx, rep] of replacements) {
      out = out.replace(rx, rep);
    }
  }

  return { text: out, adapted: out !== clean };
}

function getSampleForDialect(archetype: CharacterArchetype, dialect: ResolvedDialect): string {
  const p = ARCHETYPE_PROFILES[archetype];
  if (dialect === "egyptian") return p.sampleEgyptian;
  if (dialect === "gulf") return p.sampleGulf;
  if (dialect === "levantine") return p.sampleLevantine;
  return p.sampleFusha;
}

function buildVoiceStylePrompt(params: {
  archetype: CharacterArchetype;
  dialect: ResolvedDialect;
  customDirection?: string;
}): string {
  const profile = ARCHETYPE_PROFILES[params.archetype];
  const dialectRule = DIALECT_STYLE_DIRECTIVES[params.dialect];
  const extra = params.customDirection ? ` ${params.customDirection.trim()}` : "";
  return `${profile.baseStyle}.${extra} ${dialectRule}`.trim();
}

function extractInlineImageData(
  raw?: string,
  fallbackMime = "image/jpeg",
): {
  mimeType: string;
  data: string;
} | null {
  const val = (raw || "").trim();
  if (!val || val.startsWith("blob:") || val.startsWith("http://") || val.startsWith("https://")) {
    return null;
  }
  if (val.startsWith("data:")) {
    const match = val.match(/^data:([^;]+);base64,(.+)$/s);
    if (match?.[1] && match?.[2]) {
      return { mimeType: match[1], data: match[2].replace(/\s+/g, "") };
    }
    return null;
  }
  if (val.startsWith("/") && !val.startsWith("/9j/")) {
    return null;
  }
  if (val.length < 64) return null;
  return { mimeType: fallbackMime, data: val.replace(/\s+/g, "") };
}

export async function analyzeCharacterVoiceAndDialect(
  input: AnalyzeVoiceContextInput,
): Promise<VoiceDirectionResult> {
  const voicePref = (input.voicePreference || "auto").trim();
  const dialectMode = normalizeDialectMode(input.dialectMode);
  const rawSpeech = (input.speechText || "").trim();
  const userPrompt = (input.userPrompt || "").trim();

  const { archetypeOverride, voiceOverride } = resolveOverrideVoice(voicePref);
  const inlineImage = extractInlineImageData(input.imageBase64, input.mimeType || "image/jpeg");
  const textHint = detectTextLanguageAndDialectHint(rawSpeech);

  const apiKey = (process.env["GEMINI_API_KEY"] || process.env["GOOGLE_API_KEY"] || "").trim();

  if (apiKey && (inlineImage || rawSpeech || userPrompt)) {
    try {
      const ai = new GoogleGenAI({
        apiKey,
        apiVersion: "v1beta",
        httpOptions: {
          apiVersion: "v1beta",
          timeout: 15000,
          headers: { "User-Agent": "aistudio-build" },
        },
      });

      const promptText = `You are an expert Arabic & English Casting Voice Director for AI Talking Portraits.
Analyze the visual image (if attached), the scene/motion prompt, and the user's speech text to choose the EXACT matching voice persona AND Arabic register (Fusha vs Colloquial dialect) or English.

INPUT CONTEXT:
- User motion/scene prompt: "${userPrompt || "(none)"}"
- User speech text: "${rawSpeech || "(none)"}"
- User voice preference: "${voicePref}" ("auto" means detect purely from image + scene)
- User dialect mode: "${dialectMode}" ("auto" means choose Fusha vs Colloquial based on image character, language, and situation; "original" means keep speech text exact)

ARCHETYPE & VOICE MAPPING:
1. "warrior_man" -> voice "Fenrir": male warrior, soldier, knight, gladiator, battle-hardened fighter, armor/sword, heroic/war scene.
2. "warrior_woman" -> voice "Kore": fierce female warrior, shieldmaiden, battle-ready heroine.
3. "mature_man" -> voice "Charon": older/middle-aged man, king, wise elder, bearded gentleman, calm authoritative leader.
4. "young_man" -> voice "Puck": young man, modern guy, energetic male youth.
5. "mature_woman" -> voice "Kore": adult woman, queen, elegant lady, mother, confident woman.
6. "young_girl" -> voice "Zephyr": young girl, teenage girl / early-20s maiden, soft youthful female portrait.
7. "child" -> voice "Zephyr": young boy or girl child.
8. "epic_narrator" -> voice "Charon": landscape/object/abstract with no single clear face.

DIALECT & SITUATION RULES:
- If the user speech text is strictly English and dialectMode is "auto" or "original": recommendedDialect = "english".
- If image/scene is war, battle, historical, ancient, royal, fantasy, news, poetry, or formal gravity -> recommendedDialect = "fusha" (عربية فصحى جزلة تناسب الموقف).
- If image/scene is a modern casual portrait, street, cafe, selfie, cheerful everyday conversation -> recommendedDialect = "egyptian" (عامية مصرية طبيعية دافئة), unless user text clearly uses Gulf ("gulf") or Levantine ("levantine") vocabulary.
- Target dialect to apply = ${
        dialectMode === "auto"
          ? "the recommendedDialect you determined above"
          : dialectMode === "original"
            ? "keep the user's exact text dialect"
            : `"${dialectMode}"`
      }.
- If user speech text is non-empty AND dialectMode is NOT "original":
  - Rewrite/adapt user speech text ONLY IF needed so it matches the target dialect cleanly while keeping 100% of the user's meaning (e.g. convert colloquial into eloquent Fusha for a war/epic scene, or convert stiff Fusha into warm natural Egyptian/Gulf/Levantine colloquial for a casual scene; keep it unchanged if it already fits). If target is "fusha", add helpful light Arabic diacritics on key words for crisp TTS pronunciation.
- Also provide "suggestedSpeechText": a short natural 6-12 word dialogue line in the target dialect that fits the character in the image & scene.
- Also provide "voiceStylePrompt": a rich English acting direction for Gemini TTS specifying gender, age, character persona (e.g. battle-hardened warrior vs soft young girl), emotion, pacing, and exact Arabic Fusha vs Colloquial dialect pronunciation.

Return STRICTLY valid JSON with keys:
{
  "archetype": "warrior_man" | "warrior_woman" | "mature_man" | "young_man" | "mature_woman" | "young_girl" | "child" | "epic_narrator",
  "characterLabelAr": "short Arabic label e.g. رجل حرب / محارب",
  "recommendedVoice": "Fenrir" | "Charon" | "Puck" | "Kore" | "Zephyr",
  "recommendedDialect": "fusha" | "egyptian" | "gulf" | "levantine" | "english",
  "reasonAr": "concise 1-sentence Arabic explanation connecting image/situation to voice & Fusha/Colloquial choice",
  "voiceStylePrompt": "detailed English speechMetadata style direction",
  "adaptedSpeechText": "adapted speech text if user speechText was provided, or empty string",
  "wasTextAdapted": boolean,
  "suggestedSpeechText": "fitting 6-12 word sample line in the target dialect"
}`;

      const parts: Array<{ inlineData: { mimeType: string; data: string } } | { text: string }> =
        [];
      if (inlineImage) {
        parts.push({ inlineData: inlineImage });
      }
      parts.push({ text: promptText });

      const models = ["gemini-3.1-flash-lite", "gemini-4-hydrogen"] as const;
      let responseText = "";

      for (const model of models) {
        for (let attempt = 0; attempt < 2; attempt++) {
          try {
            const res = await ai.models.generateContent({
              model,
              contents: { parts },
              config: {
                responseMimeType: "application/json",
              },
            });
            if (res.text?.trim()) {
              responseText = res.text.trim();
              break;
            }
          } catch (err) {
            const msg = (err as Error)?.message || String(err);
            const isTransient =
              msg.includes("503") || msg.includes("UNAVAILABLE") || msg.includes("high demand");
            if (isTransient && attempt === 0) {
              await new Promise((r) => setTimeout(r, 300));
              continue;
            }
            break;
          }
        }
        if (responseText) break;
      }

      if (responseText) {
        const parsed = JSON.parse(responseText) as {
          archetype?: string;
          characterLabelAr?: string;
          recommendedVoice?: string;
          recommendedDialect?: string;
          reasonAr?: string;
          voiceStylePrompt?: string;
          adaptedSpeechText?: string;
          wasTextAdapted?: boolean;
          suggestedSpeechText?: string;
        };

        const detectedArchetype: CharacterArchetype = VALID_ARCHETYPES.has(
          parsed.archetype as CharacterArchetype,
        )
          ? (parsed.archetype as CharacterArchetype)
          : archetypeOverride || inferArchetypeFromText(`${userPrompt} ${rawSpeech}`);

        const finalArchetype = archetypeOverride || detectedArchetype;
        const profile = ARCHETYPE_PROFILES[finalArchetype];

        const detectedVoice: GeminiVoiceName = VALID_GEMINI_VOICES.has(
          parsed.recommendedVoice as GeminiVoiceName,
        )
          ? (parsed.recommendedVoice as GeminiVoiceName)
          : profile.defaultVoice;

        const resolvedVoice =
          voiceOverride || (archetypeOverride ? profile.defaultVoice : detectedVoice);

        const rawRecDialect = (parsed.recommendedDialect || "").toLowerCase();
        const recommendedDialect: ResolvedDialect = (
          ["fusha", "egyptian", "gulf", "levantine", "english"].includes(rawRecDialect)
            ? rawRecDialect
            : textHint.isEnglish
              ? "english"
              : profile.defaultDialect
        ) as ResolvedDialect;

        const resolvedDialect: ResolvedDialect =
          dialectMode === "auto"
            ? recommendedDialect
            : dialectMode === "original"
              ? textHint.hintedDialect
              : (dialectMode as ResolvedDialect);

        const adaptedFromModel = (parsed.adaptedSpeechText || "").trim();
        const finalSpeechText =
          !rawSpeech || dialectMode === "original" ? rawSpeech : adaptedFromModel || rawSpeech;

        const wasTextAdapted =
          Boolean(rawSpeech) &&
          dialectMode !== "original" &&
          finalSpeechText !== rawSpeech &&
          Boolean(parsed.wasTextAdapted ?? finalSpeechText !== rawSpeech);

        const customStyle =
          parsed.voiceStylePrompt && !archetypeOverride && dialectMode === "auto"
            ? parsed.voiceStylePrompt
            : buildVoiceStylePrompt({
                archetype: finalArchetype,
                dialect: resolvedDialect,
                ...(parsed.voiceStylePrompt ? { customDirection: parsed.voiceStylePrompt } : {}),
              });

        const suggestedSpeechText =
          (parsed.suggestedSpeechText || "").trim() ||
          getSampleForDialect(finalArchetype, resolvedDialect);

        return {
          archetype: finalArchetype,
          characterLabelAr: archetypeOverride
            ? profile.labelAr
            : parsed.characterLabelAr || profile.labelAr,
          recommendedVoice: detectedVoice,
          resolvedVoice,
          recommendedDialect,
          resolvedDialect,
          dialectLabelAr: DIALECT_LABELS_AR[resolvedDialect],
          reasonAr:
            parsed.reasonAr ||
            `تم اختيار نبرة ${profile.labelAr} مع ${DIALECT_LABELS_AR[resolvedDialect]} لتناسب الشخصية والموقف.`,
          voiceStylePrompt: customStyle,
          finalSpeechText,
          wasTextAdapted,
          suggestedSpeechText,
          analysisSource: "gemini-vision",
        };
      }
    } catch (err) {
      console.warn(
        "[VoiceDirector] Gemini Vision analysis unavailable, using heuristic fallback:",
        (err as Error)?.message || err,
      );
    }
  }

  // Heuristic Fallback when Gemini Vision is unavailable
  const combined = `${userPrompt} ${rawSpeech}`;
  const archetype = archetypeOverride || inferArchetypeFromText(combined);
  const profile = ARCHETYPE_PROFILES[archetype];
  const resolvedVoice = voiceOverride || profile.defaultVoice;

  let recommendedDialect: ResolvedDialect = profile.defaultDialect;
  if (textHint.isEnglish) {
    recommendedDialect = "english";
  } else if (
    textHint.isArabic &&
    textHint.hintedDialect !== "fusha" &&
    archetype !== "warrior_man" &&
    archetype !== "warrior_woman"
  ) {
    recommendedDialect = textHint.hintedDialect;
  }

  const resolvedDialect: ResolvedDialect =
    dialectMode === "auto"
      ? recommendedDialect
      : dialectMode === "original"
        ? textHint.hintedDialect
        : (dialectMode as ResolvedDialect);

  let finalSpeechText = rawSpeech;
  let wasTextAdapted = false;
  if (rawSpeech && dialectMode !== "original") {
    const adapted = adaptArabicTextLocally(rawSpeech, resolvedDialect);
    finalSpeechText = adapted.text;
    wasTextAdapted = adapted.adapted;
  }

  return {
    archetype,
    characterLabelAr: profile.labelAr,
    recommendedVoice: profile.defaultVoice,
    resolvedVoice,
    recommendedDialect,
    resolvedDialect,
    dialectLabelAr: DIALECT_LABELS_AR[resolvedDialect],
    reasonAr: `تم تحديد نبرة ${profile.labelAr} مع ${DIALECT_LABELS_AR[resolvedDialect]} وفقاً للسياق والموقف.`,
    voiceStylePrompt: buildVoiceStylePrompt({ archetype, dialect: resolvedDialect }),
    finalSpeechText,
    wasTextAdapted,
    suggestedSpeechText: getSampleForDialect(archetype, resolvedDialect),
    analysisSource: "heuristic-fallback",
  };
}
