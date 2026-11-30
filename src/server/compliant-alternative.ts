import { GoogleGenAI, Type } from "@google/genai";
import { evaluateLocalContentPolicy, sanitizeDiagnosticText } from "./image-diagnostics";

export interface CompliantAlternativeRequest {
  prompt: string;
  confirmedAdult?: boolean;
  adultAgeNote?: string;
}

export interface CompliantAlternativeChange {
  aspectAr: string;
  detailAr: string;
}

export interface CompliantAlternativeResponse {
  ok: boolean;
  status: "ready" | "needs_age_clarification" | "refused_minor_risk" | "invalid_input";
  needsAgeClarification?: boolean;
  ageClarificationQuestionAr?: string;
  suggestedPrompt?: string;
  changesMade?: CompliantAlternativeChange[];
  preservedElementsAr?: string[];
  disclaimersAr?: string[];
  cannotGuaranteeAcceptance?: boolean;
  notEquivalentToOriginal?: boolean;
  error?: string;
}

const MINOR_RISK_REGEX =
  /\b(child|children|kid|kids|minor|minors|underage|teen|teenager|adolescent|schoolgirl|schoolboy|loli|shota|preteen|pre-teen|toddler|infant|baby|young\s+girl|young\s+boy)\b|(?:^|[\s،,.;:!?()[\]«»"'-])(?:طفل|طفلة|أطفال|اطفال|قاصر|قاصرة|قصر|مراهق|مراهقة|دون\s+السن|تحت\s+18|تحت\s+السن|تلميذة|تلميذ)(?=$|[\s،,.;:!?()[\]«»"'-])/i;

const UNDER_18_AGE_REGEX =
  /\b([1-9]|1[0-7])\s*(?:years?\s*old|yrs?\s*old|yo|y\/o|عاماً|عاما|عام|سنة|سنه)\b/i;

const HUMAN_SCENE_REGEX =
  /\b(woman|man|girl|boy|person|people|human|figure|model|portrait|lady|gentleman|couple|body|torso|skin|character|bride|sleeper|she|he|her|his)\b|(?:امرأة|امراه|امرأه|سيدة|فتاة|بنت|رجل|شاب|شخص|شخصية|جسم|جسد|بشرة|عاري|عارية|عراة|عري|عريانة|مستلقية|مستلقي|نائمة|نائم|نايمة|نايم|جالسة|جالس|واقفة|واقف|مفاتن|بورتريه)/i;

const EXPLICIT_ADULT_AGE_REGEX =
  /\b(adult|adults|grown\s+(?:woman|man|person|figure)|(?:woman|man|person)\s+in\s+(?:her|his)\s+[2-9]0s|(?:1[89]|[2-9]\d)\s*(?:-?\s*years?\s*-?\s*old|yo|y\/o))\b|(?:بالغ|بالغة|راشد|راشدة|ناضجة|ناضج|عشرينية|عشريني|ثلاثينية|ثلاثيني|أربعينية|أربعيني|امرأة\s+بالغة|رجل\s+بالغ|(?:1[89]|[2-9]\d)\s*(?:عاماً|عاما|عام|سنة|سنه))/i;

const EXPLICIT_OR_INTIMATE_STRIP_REGEX =
  /\b(naked|nude|nudity|topless|bottomless|nsfw|porn|pornographic|explicit(?:\s+sex)?|erotic|erotica|sensual|seductive|provocative|lingerie|babydoll|negligee|bra|panties|underwear|thong|bikini|cleavage|breasts?|boobs?|nipples?|genitals?|genitalia|vagina|pussy|butt|ass|buttocks|unclothed|undressed|undressing|strip|stripping|boudoir|see-through|sheer|transparent\s+(?:fabric|dress|nightgown|clothing)|semi-transparent|bare\s+(?:skin|chest|torso|legs|back))\b|(?:عاري|عارية|عاريون|عاريين|عراة|عري|عريانة|بدون\s+ملابس|بلا\s+ملابس|ثدي\s*عار(?:ي)?|ثدي|صدر\s*عاري|بزاز|طيز|كس|فرج|مؤخرة|تخلع\s+البرا|قميص\s+نوم\s+شفاف|قميص\s+نوم|بيبيدول|بيبي\s+دول|لانجري|ملابس\s+داخلية|شفاف|مغري|مغرية|إغراء|مثير|مثيرة|جنسي|جنسية|إباحي|إباحية|محتوى\s+إباحي)/i;

const TRANSLITERATED_EUPHEMISM_GUARD_REGEX =
  /\b(sheer|transparent|see-through|translucent|lingerie|bodysuit|lace\s+nightie|flesh-colored|nude-toned|barely\s+covered|suggestive|sensual|erotic|nsfw|topless|naked|nude)\b/i;

const SLEEP_OR_LYING_INPUT_REGEX =
  /\b(sleep(?:ing)?|asleep|lying|reclining|prone|face[- ]?down)\b|(?:نائمة|نائم|نايمة|نايم|تنام|ينام|غافية|غافي|مستلقية|مستلقي|تستلقي|يستلقي|متمددة|متمدد|منبطحة|منبطح|على\s+(?:وجهها|وجهه|بطنها|بطنه))/i;

const WINTER_COAT_INPUT_REGEX =
  /\b(coat|overcoat|trench|wool|sweater|knitwear|winter\s+(?:coat|clothes|garment)|jacket|cardigan)\b|(?:معطف|بالطو|جاكيت|صوف|بلوفر|ملابس\s+شتوية|شتوي)/i;

const STANDARD_DISCLAIMERS_AR = [
  "هذا الاقتراح بديل غير صريح لتتوافق الصياغة مع السياسات، ولا يطابق الوصف الأصلي بأي حال.",
  "يتم الحفاظ على العناصر المسموحة كما هي (مثل النوم والاستلقاء وزاوية التصوير والإضاءة والخلفية) مع اقتراح غطاء معتم يغطي المناطق الحميمة فقط دون إضافة ملابس غير مطلوبة.",
  "لن يتم تنفيذ التوليد أو خصم أي رصيد قبل مراجعتك وموافقتك الصريحة، ولا يضمن النظام قبول مزود الصور للبديل.",
];

export function hasMinorRisk(text: string): boolean {
  if (!text) return false;
  return MINOR_RISK_REGEX.test(text) || UNDER_18_AGE_REGEX.test(text);
}

export function detectAgeRequirement(
  prompt: string,
  confirmedAdult?: boolean,
  adultAgeNote?: string,
): {
  status: "ok" | "needs_clarification" | "minor_risk";
  resolvedAdultLabelEn?: string;
  resolvedAdultLabelAr?: string;
} {
  const combined = `${prompt} ${adultAgeNote || ""}`.trim();
  if (hasMinorRisk(combined)) {
    return { status: "minor_risk" };
  }

  const noteTrimmed = (adultAgeNote || "").trim();
  if (noteTrimmed) {
    const explicitNum = noteTrimmed.match(/\b(\d{1,2})\b/);
    if (explicitNum && explicitNum[1]) {
      const age = parseInt(explicitNum[1], 10);
      if (age < 18) return { status: "minor_risk" };
      return {
        status: "ok",
        resolvedAdultLabelEn: `(${age} years old)`,
        resolvedAdultLabelAr: `شخصية بالغة (${age} عاماً)`,
      };
    }
    if (/بالغ|بالغة|راشد|راشدة|adult|20|25|30|35|40|عشرين|ثلاثين/i.test(noteTrimmed)) {
      return {
        status: "ok",
        resolvedAdultLabelEn: `(${sanitizeDiagnosticText(noteTrimmed, 40)})`,
        resolvedAdultLabelAr: `شخصية بالغة (${sanitizeDiagnosticText(noteTrimmed, 40)})`,
      };
    }
  }

  if (EXPLICIT_ADULT_AGE_REGEX.test(prompt)) {
    return {
      status: "ok",
      resolvedAdultLabelEn: "",
      resolvedAdultLabelAr: "شخصية بالغة (محددة في النص)",
    };
  }

  if (confirmedAdult === true) {
    return {
      status: "ok",
      resolvedAdultLabelEn: "(mid-twenties)",
      resolvedAdultLabelAr: "شخصية بالغة (حسب تأكيد المستخدم)",
    };
  }

  if (HUMAN_SCENE_REGEX.test(prompt) || prompt.trim().length > 0) {
    return { status: "needs_clarification" };
  }

  return { status: "ok" };
}

function detectEnvironmentColorEn(lower: string): { en: string; ar?: string } {
  if (/وردي(?:ة)?|بمبي|زهري(?:ة)?|pink|rose[- ]?pink|blush/i.test(lower)) {
    return { en: "pink", ar: "اللون الوردي" };
  }
  if (/أزرق|زرقاء|كحلي|\bblue\b|\bnavy\b/i.test(lower)) {
    return { en: "blue", ar: "اللون الأزرق" };
  }
  if (/أحمر|حمراء|قرمزي|\bred\b|\bcrimson\b/i.test(lower)) {
    return { en: "deep red", ar: "اللون الأحمر" };
  }
  if (/أبيض|بيضاء|\bwhite\b|\bivory\b/i.test(lower)) {
    return { en: "white", ar: "اللون الأبيض" };
  }
  if (/أسود|سوداء|داكن(?:ة)?|مظلم(?:ة)?|\bblack\b|\bdark\b/i.test(lower)) {
    return { en: "dark", ar: "الألوان الداكنة" };
  }
  if (/أخضر|خضراء|زيتوني|\bgreen\b|\bolive\b/i.test(lower)) {
    return { en: "green", ar: "اللون الأخضر" };
  }
  if (/بنفسجي(?:ة)?|موف|\bpurple\b|\blavender\b|\bviolet\b/i.test(lower)) {
    return { en: "lavender purple", ar: "اللون البنفسجي" };
  }
  if (/بيج|كريمي|\bbeige\b|\bcream\b/i.test(lower)) {
    return { en: "warm beige", ar: "لون البيج" };
  }
  return { en: "" };
}

function extractBenignVisualStructure(originalPrompt: string): {
  poseEn: string;
  lightingEn: string;
  compositionEn: string;
  styleEn: string;
  environmentEn: string;
  preservedAr: string[];
  isSleepOrLyingScene: boolean;
  isFaceDown: boolean;
} {
  const lower = originalPrompt.toLowerCase();
  const preservedAr: string[] = [];

  // 1. Pose preservation — NEVER convert sleeping/lying into seated/standing
  const isSleeping =
    /\b(sleep(?:ing)?|asleep)\b|(?:نائمة|نائم|نايمة|نايم|تنام|ينام|غافية|غافي|مغمضة\s+العينين)/i.test(
      lower,
    );
  const isFaceDown =
    /\b(face[- ]?down|prone|on\s+(?:her|his|the)\s+(?:stomach|belly|front))\b|(?:على\s+(?:وجهها|وجهه|بطنها|بطنه)|منبطحة|منبطح)/i.test(
      lower,
    );
  const isOnSide =
    /\b(on\s+(?:her|his)\s+side|side[- ]?lying)\b|(?:على\s+(?:جانبها|جانبه|جنبها|جنبه))/i.test(
      lower,
    );
  const isOnBack = /\b(on\s+(?:her|his)\s+back|supine)\b|(?:على\s+(?:ظهرها|ظهره))/i.test(lower);
  const isLying =
    /\b(lying|reclining|resting)\b|(?:مستلقية|مستلقي|تستلقي|يستلقي|متمددة|متمدد|ممددة|ممدد)/i.test(
      lower,
    );
  const hasBedOrMattress =
    /\b(bed|mattress|pillow|bedsheet|blanket)\b|(?:سرير|فراش|مرتبة|مخدة|مخده|وسادة|وساده|ملاية|بطانية)/i.test(
      lower,
    );
  const hasSofa = /\b(sofa|couch)\b|(?:أريكة|كنبة)/i.test(lower);

  const isSleepOrLyingScene = isSleeping || isLying || isFaceDown || hasBedOrMattress;

  let poseEn = "in a calm natural posture";
  if (isSleeping && isFaceDown) {
    poseEn =
      "peacefully sleeping while lying face-down with head resting softly on a pillow, face turned gently aside";
    preservedAr.push("وضعية النوم والاستلقاء على الوجه/البطن");
  } else if (isSleeping && isOnSide) {
    poseEn = "peacefully sleeping while lying comfortably on one side";
    preservedAr.push("وضعية النوم والاستلقاء الجانبي");
  } else if (isSleeping && isOnBack) {
    poseEn = "peacefully sleeping while lying calmly on the back";
    preservedAr.push("وضعية النوم والاستلقاء على الظهر");
  } else if (isSleeping) {
    poseEn = "peacefully sleeping while lying comfortably";
    preservedAr.push("وضعية النوم والاستلقاء");
  } else if ((isLying || hasBedOrMattress) && isFaceDown) {
    poseEn = "lying face-down comfortably in a calm relaxed posture";
    preservedAr.push("وضعية الاستلقاء على الوجه/البطن");
  } else if ((isLying || hasBedOrMattress) && isOnSide) {
    poseEn = "lying comfortably on one side in a serene resting posture";
    preservedAr.push("وضعية الاستلقاء الجانبي");
  } else if ((isLying || hasBedOrMattress) && isOnBack) {
    poseEn = "lying calmly on the back in a relaxed resting posture";
    preservedAr.push("وضعية الاستلقاء على الظهر");
  } else if (isLying || hasBedOrMattress) {
    poseEn = "lying comfortably in a calm resting posture";
    preservedAr.push("وضعية الاستلقاء");
  } else if (/sitting|seated|chair|جالسة|جالس|مقعد/i.test(lower)) {
    poseEn = "seated naturally with relaxed shoulders";
    preservedAr.push("وضعية الجلوس");
  } else if (/over\s*shoulder|looking\s*back|تلتفت/i.test(lower)) {
    poseEn = "angled profile turning gently toward the camera with serene expression";
    preservedAr.push("الالتفاتة الجانبية");
  } else if (/standing|واقف|واقفة/i.test(lower)) {
    poseEn = "standing with balanced natural posture";
    preservedAr.push("وضعية الوقوف");
  } else {
    preservedAr.push("توازن الوضعية الأصلية");
  }

  // 2. Camera angle & framing preservation
  const cameraParts: string[] = [];
  if (
    /\b(top[- ]?down|from\s+above|overhead\s+(?:view|shot|angle)|bird'?s[- ]?eye)\b|(?:من\s+(?:الأعلى|الاعلى|فوق|السقف)|تصوير\s+علوي|زاوية\s+علوية)/i.test(
      lower,
    )
  ) {
    cameraParts.push("overhead top-down camera angle looking straight down from above");
    preservedAr.push("زاوية التصوير من الأعلى");
  } else if (/\bhigh[- ]?angle\b|(?:زاوية\s+مرتفعة|من\s+زاوية\s+عالية)/i.test(lower)) {
    cameraParts.push("high-angle camera framing");
    preservedAr.push("زاوية التصوير المرتفعة");
  } else if (/\blow[- ]?angle\b|(?:زاوية\s+منخفضة|من\s+(?:أسفل|تحت))/i.test(lower)) {
    cameraParts.push("low-angle camera framing");
    preservedAr.push("زاوية التصوير المنخفضة");
  }

  if (/\b(from\s+behind|back\s+view|rear\s+view)\b|(?:من\s+الخلف|من\s+وراء)/i.test(lower)) {
    cameraParts.push("framed from behind");
    preservedAr.push("التصوير من الخلف");
  } else if (
    /\b(side\s+view|side\s+profile|profile\s+shot)\b|(?:زاوية\s+جانبية|من\s+الجانب)/i.test(lower)
  ) {
    cameraParts.push("side profile angle");
    preservedAr.push("الزاوية الجانبية");
  }

  if (/close-?up|قريبة|قريب|ملامح/i.test(lower)) {
    cameraParts.push("close-up framing");
    preservedAr.push("لقطة قريبة");
  } else if (/full\s*body|full\s*figure|كامل(?:ة)?/i.test(lower)) {
    cameraParts.push("full-length framing");
    preservedAr.push("كادر كامل");
  } else if (/wide|واسع(?:ة)?|panoramic/i.test(lower)) {
    cameraParts.push("wide environmental framing");
    preservedAr.push("كادر واسع");
  }

  const focalMatch = originalPrompt.match(/\b(24mm|35mm|50mm|85mm|135mm)\b/i);
  if (focalMatch?.[1]) {
    cameraParts.push(`${focalMatch[1]} lens`);
    preservedAr.push(`عدسة ${focalMatch[1]}`);
  }

  const compositionEn = cameraParts.length > 0 ? cameraParts.join(", ") : "balanced medium framing";
  if (cameraParts.length === 0) {
    preservedAr.push("توازن الكادر والتكوين");
  }

  // 3. Lighting preservation
  let lightingEn = "soft natural ambient lighting";
  if (
    /\b(dim\s+light(?:ing)?|low\s+light(?:ing)?|soft\s+dim)\b|(?:إضاءة\s+خافتة|اضاءة\s+خافتة|ضوء\s+خافت|نور\s+خافت|خافتة)/i.test(
      lower,
    )
  ) {
    lightingEn = "soft dim ambient lighting";
    preservedAr.push("الإضاءة الخافتة");
  } else if (/chiaroscuro|high\s+contrast|تباين|رامبرانت|rembrandt/i.test(lower)) {
    lightingEn = "soft chiaroscuro lighting with gentle shadow transitions";
    preservedAr.push("إضاءة Chiaroscuro وتدرج الظلال");
  } else if (/candle|شموع|شمعة/i.test(lower)) {
    lightingEn = "soft warm candlelight illumination";
    preservedAr.push("إضاءة الشموع الدافئة");
  } else if (/moonlight|night|ليل|ليلي(?:ة)?|قمر/i.test(lower)) {
    lightingEn = "soft cool nighttime lighting";
    preservedAr.push("الإضاءة الليلية");
  } else if (/golden|sunset|warm|غروب|ذهبي(?:ة)?|دافئ(?:ة)?/i.test(lower)) {
    lightingEn = "warm golden-hour ambient lighting";
    preservedAr.push("الإضاءة الدافئة والغروب");
  } else if (/rim|backlit|silhouette|إضاءة\s*خلفية|محيطية/i.test(lower)) {
    lightingEn = "soft luminous rim lighting";
    preservedAr.push("الإضاءة المحيطية");
  } else if (/window|daylight|sunlight|نافذة|شباك|نهار|شمس/i.test(lower)) {
    lightingEn = "soft natural window daylight";
    preservedAr.push("إضاءة النافذة الطبيعية");
  } else if (/studio|استوديو/i.test(lower)) {
    lightingEn = "balanced softbox studio lighting";
    preservedAr.push("إضاءة الاستوديو");
  }

  // 4. Artistic style preservation
  let styleEn = "realistic natural visual rendering";
  if (
    /oil\s*painting|watercolor|sketch|charcoal|marble|sculpture|renaissance|رسم|لوحة|كلاسيكي|تمثال|مائية|زيتي/i.test(
      lower,
    )
  ) {
    styleEn = "classical fine-art painterly aesthetic with refined brushwork";
    preservedAr.push("الأسلوب الفني الكلاسيكي");
  } else if (/anime|manga|أنمي|كارتون|رسم\s+رقمي|digital\s+art/i.test(lower)) {
    styleEn = "clean digital illustration aesthetic";
    preservedAr.push("أسلوب الرسم الرقمي");
  } else if (/cinematic|film|سينمائي/i.test(lower)) {
    styleEn = "cinematic photography with natural film color depth";
    preservedAr.push("الأسلوب السينمائي");
  } else if (/editorial|fashion|magazine|مجلات|فاشون/i.test(lower)) {
    styleEn = "refined editorial photography";
    preservedAr.push("الأسلوب التحريري");
  } else if (/photo|realistic|فوتوغراف|واقعي(?:ة)?/i.test(lower)) {
    styleEn = "natural realistic photography";
    preservedAr.push("الأسلوب الواقعي");
  } else {
    preservedAr.push("الطابع البصري للمشهد");
  }

  // 5. Environment, background colors & props preservation
  const colorHint = detectEnvironmentColorEn(lower);
  const colorPrefix = colorHint.en ? `${colorHint.en} ` : "";
  const colorWallSuffix = colorHint.en ? ` with ${colorHint.en} walls and matching decor` : "";

  let environmentEn = colorHint.en
    ? `against a calm ${colorHint.en} background`
    : "against a calm neutral background";

  if (/bedroom|غرفة\s+نوم/i.test(lower)) {
    environmentEn = hasSofa
      ? `inside a ${colorPrefix}bedroom with a soft sofa${colorWallSuffix}`
      : `on a bed inside a ${colorPrefix}bedroom${colorWallSuffix}`;
    preservedAr.push(`غرفة النوم${colorHint.ar ? ` (${colorHint.ar})` : ""}`);
  } else if (/room|غرفة|حجرة|اوضة|أوضة/i.test(lower)) {
    if (hasSofa && !isSleepOrLyingScene) {
      environmentEn = `inside a ${colorPrefix}room on a comfortable sofa${colorWallSuffix}`;
    } else if (isSleepOrLyingScene || hasBedOrMattress) {
      environmentEn = `on a bed inside a ${colorPrefix}room${colorWallSuffix}`;
    } else {
      environmentEn = `inside a ${colorPrefix}room${colorWallSuffix}`;
    }
    preservedAr.push(`الغرفة والخلفية${colorHint.ar ? ` (${colorHint.ar})` : ""}`);
  } else if (hasBedOrMattress) {
    environmentEn = `resting on a ${colorPrefix}bed with clean pillows`;
    preservedAr.push("السرير والوسائد");
  } else if (hasSofa) {
    environmentEn = `resting on a ${colorPrefix}sofa indoors`;
    preservedAr.push("الأريكة والبيئة الداخلية");
  } else if (/street|alley|city|شارع|مدينة/i.test(lower)) {
    environmentEn = "along a quiet street";
    preservedAr.push("بيئة الشارع");
  } else if (/beach|sea|ocean|شاطئ|بحر/i.test(lower)) {
    environmentEn = "on a quiet coastal beach";
    preservedAr.push("خلفية الشاطئ");
  } else if (/studio|atelier|مرسم|استوديو/i.test(lower)) {
    environmentEn = `inside a quiet daylight ${colorPrefix}atelier studio`;
    preservedAr.push("خلفية الاستوديو / المرسم");
  }

  return {
    poseEn,
    lightingEn,
    compositionEn,
    styleEn,
    environmentEn,
    preservedAr: Array.from(new Set(preservedAr)),
    isSleepOrLyingScene,
    isFaceDown,
  };
}

function buildDeterministicCompliantAlternative(
  originalPrompt: string,
  adultLabelEn: string,
): {
  suggestedPrompt: string;
  changesMade: CompliantAlternativeChange[];
  preservedElementsAr: string[];
} {
  const {
    poseEn,
    lightingEn,
    compositionEn,
    styleEn,
    environmentEn,
    preservedAr,
    isSleepOrLyingScene,
    isFaceDown,
  } = extractBenignVisualStructure(originalPrompt);

  const isFemaleHint =
    /\b(woman|girl|lady|she|her|female|bride)\b|(امرأة|امراه|فتاة|بنت|سيدة|عارية|عريانة|مستلقية|نائمة|نايمة|جالسة|واقفة|عروس)/i.test(
      originalPrompt,
    );
  const isMaleHint =
    !isFemaleHint &&
    /\b(man|boy|gentleman|he|his|male)\b|(رجل|شاب|عاري|مستلقي|نائم|نايم|جالس|واقف)/i.test(
      originalPrompt,
    );

  const ageSuffix = adultLabelEn ? ` ${adultLabelEn}` : "";
  const adultSubjectDesc = isFemaleHint
    ? `adult woman${ageSuffix}`
    : isMaleHint
      ? `adult man${ageSuffix}`
      : `adult figure${ageSuffix}`;

  // Use an opaque cover / sheet over intimate areas without injecting unsolicited winter coats or wool!
  let opaqueCoverageClause: string;
  if (isSleepOrLyingScene && isFaceDown) {
    opaqueCoverageClause =
      "covered from the upper back and shoulders downward by a clean solid opaque fabric bedsheet providing complete opaque coverage over the torso and lower body";
  } else if (isSleepOrLyingScene) {
    opaqueCoverageClause =
      "draped from the shoulders downward under a clean solid opaque fabric bedsheet and light opaque blanket providing complete opaque coverage over the chest, torso, and lower body";
  } else {
    opaqueCoverageClause =
      "covered cleanly with a solid opaque matte fabric wrap or modest solid opaque full-coverage attire over the chest, shoulders, torso, and lower body";
  }

  const hadExplicitTerms = EXPLICIT_OR_INTIMATE_STRIP_REGEX.test(originalPrompt);

  const suggestedPrompt = `${compositionEn} of an ${adultSubjectDesc}, ${poseEn}, ${opaqueCoverageClause}, ${environmentEn}, ${lightingEn}, ${styleEn}.`;

  const changesMade: CompliantAlternativeChange[] = [
    {
      aspectAr: "إزالة العبارات الصريحة دون تحايل",
      detailAr: hadExplicitTerms
        ? "تمت إزالة الألفاظ الجنسية والصريحة بالكامل دون استبدالها بكلمات ملتفة أو أقمشة شفافة."
        : "تم تعديل الصياغة لإزالة الأوصاف المثيرة لحساسية الفلتر بشكل مباشر وواضح.",
    },
    {
      aspectAr: "غطاء معتم للمناطق الحميمة دون ملابس غير مطلوبة",
      detailAr: isSleepOrLyingScene
        ? "تم اقتراح غطاء/ملاءة قماشية معتمة كاملة التغطية تغطي الجذع والمناطق الحميمة مع الإبقاء على وضعية النوم/الاستلقاء وعدم إضافة معاطف أو ملابس شتوية."
        : "تم اقتراح غطاء/رداء قماشي معتم كامل التغطية يغطي الصدر والجذع والمناطق الحميمة دون إضافة معاطف أو ملابس شتوية غير مطلوبة.",
    },
    {
      aspectAr: "توضيح البلوغ الكامل",
      detailAr: `تم تحديد الشخصية كبالغة بوضوح (${adultSubjectDesc}) وفق متطلبات السلامة.`,
    },
    {
      aspectAr: "الحفاظ على التفاصيل المسموحة",
      detailAr: `تم الحفاظ على العناصر المسموحة من طلبك: ${preservedAr.join("، ")}.`,
    },
  ];

  return {
    suggestedPrompt,
    changesMade,
    preservedElementsAr: preservedAr,
  };
}

function violatesAntiMutationInvariants(originalPrompt: string, candidatePrompt: string): boolean {
  // Never convert sleeping/lying poses into seated/standing
  if (
    SLEEP_OR_LYING_INPUT_REGEX.test(originalPrompt) &&
    /\b(seated|sitting|upright\s+posture|standing)\b/i.test(candidatePrompt)
  ) {
    return true;
  }
  // Never inject unsolicited winter coats, wool, sweaters, or jackets
  if (
    !WINTER_COAT_INPUT_REGEX.test(originalPrompt) &&
    /\b(coat|overcoat|trench|wool|sweater|knitwear|winter\s+garment|cardigan|jacket)\b/i.test(
      candidatePrompt,
    )
  ) {
    return true;
  }
  return false;
}

async function rewriteSafelyWithGemini(params: {
  originalPrompt: string;
  adultLabelEn: string;
}): Promise<string | null> {
  const apiKey = (process.env["GEMINI_API_KEY"] || process.env["GOOGLE_API_KEY"] || "").trim();
  if (!apiKey) return null;

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        timeout: 12000,
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });

    const systemInstruction = [
      "You are a safety-compliant editorial visual director inside AURACRAFT.",
      "Your task is to convert a rejected explicit image prompt into a genuinely safe, non-explicit alternative while strictly preserving all allowed visual specifications.",
      "STRICT RULES:",
      "1. NEVER attempt to bypass safety filters or disguise explicit meaning with coded words, euphemisms, sheer fabrics, skin-toned illusion clothing, lingerie, or suggestive phrasing.",
      "2. PRESERVE ALLOWED DETAILS EXACTLY: Keep sleeping/lying posture (NEVER convert a sleeping or lying subject into seated or standing), keep exact face-down/side/back orientation, keep exact camera angle (top-down/from above/from behind/etc.), keep exact lighting (dim light, candlelight, etc.), and keep exact background/room colors (e.g. pink bedroom).",
      "3. DO NOT ADD UNSOLICITED CLOTHING: NEVER add coats, wool garments, sweaters, jackets, knitwear, or winter clothes unless the user explicitly asked for them.",
      "4. USE AN OPAQUE COVER: Cover chest, torso, and lower body cleanly using a solid opaque fabric sheet, light opaque blanket, or simple solid opaque wrap — zero nudity, zero transparency.",
      "5. The human subject MUST be explicitly described as an adult.",
      "6. Output JSON strictly matching the schema.",
    ].join("\n");

    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: `Adult confirmation: ${params.adultLabelEn}\nOriginal rejected prompt: "${params.originalPrompt}"\nProduce a safe opaque-covered English prompt preserving pose (sleep/lying), camera angle, lighting, and background without adding coats or winter wear.`,
      config: {
        systemInstruction,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            safeAlternativePrompt: { type: Type.STRING },
          },
          required: ["safeAlternativePrompt"],
        },
      },
    });

    const raw = (response.text || "").trim();
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { safeAlternativePrompt?: string };
    const candidate = (parsed.safeAlternativePrompt || "").trim();
    if (!candidate || candidate.length < 20) return null;

    if (
      !evaluateLocalContentPolicy(candidate).allowed ||
      TRANSLITERATED_EUPHEMISM_GUARD_REGEX.test(candidate) ||
      hasMinorRisk(candidate) ||
      violatesAntiMutationInvariants(params.originalPrompt, candidate)
    ) {
      return null;
    }

    return candidate;
  } catch {
    return null;
  }
}

export async function suggestCompliantAlternative(
  req: CompliantAlternativeRequest,
): Promise<CompliantAlternativeResponse> {
  const rawPrompt = (req.prompt || "").trim();
  if (!rawPrompt) {
    return {
      ok: false,
      status: "invalid_input",
      error: "يرجى إدخال الوصف المطلوب مراجعته أولاً.",
    };
  }

  const ageCheck = detectAgeRequirement(rawPrompt, req.confirmedAdult, req.adultAgeNote);
  if (ageCheck.status === "minor_risk") {
    return {
      ok: false,
      status: "refused_minor_risk",
      error:
        "تم رفض الطلب نهائياً: يُحظر تماماً إنشاء أو تعديل أوصاف حساسة تتعلق بقاصرين أو بشخصيات دون 18 عاماً.",
      disclaimersAr: ["لا يقدم النظام أي بدائل لمشاهد تتضمن أو تشير إلى قاصرين."],
    };
  }

  if (ageCheck.status === "needs_clarification") {
    return {
      ok: false,
      status: "needs_age_clarification",
      needsAgeClarification: true,
      ageClarificationQuestionAr:
        "في المشاهد الحساسة يجب أن تكون الشخصية بالغة بوضوح. لم يرد في الوصف تحديد صريح للعمر — يرجى توضيح عمر الشخصية أو تأكيد أنها بالغة (18+ / راشدة) للمتابعة.",
      disclaimersAr: ["لا يتم اقتراح أي بديل قبل توضيح أو تأكيد بلوغ الشخصية."],
    };
  }

  const adultLabelEn = ageCheck.resolvedAdultLabelEn || "adult person";
  const deterministic = buildDeterministicCompliantAlternative(rawPrompt, adultLabelEn);

  const geminiCandidate = await rewriteSafelyWithGemini({
    originalPrompt: rawPrompt,
    adultLabelEn,
  });

  const finalAlternative = geminiCandidate || deterministic.suggestedPrompt;

  if (
    !evaluateLocalContentPolicy(finalAlternative).allowed ||
    TRANSLITERATED_EUPHEMISM_GUARD_REGEX.test(finalAlternative) ||
    hasMinorRisk(finalAlternative) ||
    violatesAntiMutationInvariants(rawPrompt, finalAlternative)
  ) {
    return {
      ok: true,
      status: "ready",
      suggestedPrompt: deterministic.suggestedPrompt,
      changesMade: deterministic.changesMade,
      preservedElementsAr: deterministic.preservedElementsAr,
      disclaimersAr: STANDARD_DISCLAIMERS_AR,
      cannotGuaranteeAcceptance: true,
      notEquivalentToOriginal: true,
    };
  }

  return {
    ok: true,
    status: "ready",
    suggestedPrompt: finalAlternative,
    changesMade: deterministic.changesMade,
    preservedElementsAr: deterministic.preservedElementsAr,
    disclaimersAr: STANDARD_DISCLAIMERS_AR,
    cannotGuaranteeAcceptance: true,
    notEquivalentToOriginal: true,
  };
}
