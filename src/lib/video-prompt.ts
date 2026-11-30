/**
 * Video Prompt Generator & Settings Builder
 * Strictly prioritizes character motion, facial micro-expressions, anatomical preservation,
 * pose-specific kinematics, and secondary camera dynamics.
 */

export type CameraMotion =
  | "static"
  | "none"
  | "zoom_in"
  | "zoom_out"
  | "pan_left"
  | "pan_right"
  | "tilt_up"
  | "tilt_down"
  | "orbit"
  | "orbit_rtl"
  | "orbit_ltr"
  | "turn_back"
  | "turn_face"
  | "dolly_in"
  | "dolly_out"
  | "handheld";

export type MotionLevel = "low" | "medium" | "high";

export type VideoStyle = "cinematic" | "realistic" | "anime" | "3d" | "vibrant" | "none";

export type CinematicStyle =
  | "cinematic_realistic"
  | "dramatic"
  | "action"
  | "romantic"
  | "epic"
  | "documentary"
  | "scifi"
  | "horror"
  | "none";

export type AspectRatio = "16:9" | "9:16" | "1:1";

export type SubjectPose =
  | "standing"
  | "sitting"
  | "walking"
  | "looking_at_camera"
  | "close_up_portrait"
  | "full_body"
  | "multiple_people"
  | "general_subject";

export interface ImageAnalysisData {
  hasPerson?: boolean;
  hasMultiplePeople?: boolean;
  pose?: SubjectPose;
  isLookingAtCamera?: boolean;
  hasClearFace?: boolean;
  isFullBody?: boolean;
  mainSubjectDescription?: string;
  environmentDescription?: string;
  hairClothingDescription?: string;
  suggestedMotion?: string;
}

export interface VideoSettings {
  duration: "5" | "8"; // in seconds (Veo models accept 4-8 seconds)
  cameraMotion: CameraMotion;
  motionLevel: MotionLevel;
  style: CinematicStyle;
  aspectRatio: AspectRatio;
  isAuto: boolean;
  userPrompt?: string;
}

export type VideoPromptOptions = VideoSettings;

export const CAMERA_MOTION_LABELS: Record<CameraMotion, { ar: string; en: string; desc: string }> =
  {
    static: {
      ar: "كاميرا ثابتة",
      en: "Static Camera",
      desc: "كاميرا ثابتة تماماً مع الحفاظ على المشهد وحركة العناصر والشخصيات الطبيعية",
    },
    none: {
      ar: "بدون حركة",
      en: "Static Camera",
      desc: "كاميرا ثابتة تماماً مع الحفاظ على المشهد وحركة العناصر والشخصيات الطبيعية",
    },
    zoom_in: {
      ar: "Zoom In",
      en: "Slow Zoom In",
      desc: "تقريب سينمائي بطيء وهادئ نحو العنصر الرئيسي المتحرك",
    },
    zoom_out: {
      ar: "Zoom Out",
      en: "Gradual Zoom Out",
      desc: "ابتعاد تدريجي للكاميرا لإظهار مساحة أكبر من المشهد والبيئة المحيطة",
    },
    pan_left: {
      ar: "Pan Left",
      en: "Smooth Pan Left",
      desc: "حركة كاميرا أفقية هادئة وسلسة نحو اليسار مع تتبع العنصر",
    },
    pan_right: {
      ar: "Pan Right",
      en: "Smooth Pan Right",
      desc: "حركة كاميرا أفقية هادئة وسلسة نحو اليمين مع تتبع العنصر",
    },
    tilt_up: {
      ar: "Tilt Up",
      en: "Slow Tilt Up",
      desc: "حركة رأسية بطيئة للكاميرا من الأسفل للأعلى",
    },
    tilt_down: {
      ar: "Tilt Down",
      en: "Slow Tilt Down",
      desc: "حركة رأسية هادئة للكاميرا من الأعلى للأسفل",
    },
    orbit: {
      ar: "Orbit",
      en: "Orbital Arc",
      desc: "حركة دائرية خفيفة بزاوية قوسية حول العنصر الرئيسي المتحرك",
    },
    orbit_rtl: {
      ar: "التفاف يمين ← يسار",
      en: "Orbit Right to Left",
      desc: "دوران سلس حول الشخصية من اليمين إلى اليسار لإظهار الجانب والخلف والوجه",
    },
    orbit_ltr: {
      ar: "التفاف يسار ← يمين",
      en: "Orbit Left to Right",
      desc: "دوران سلس حول الشخصية من اليسار إلى اليمين لإظهار الجانب والخلف والوجه",
    },
    turn_back: {
      ar: "إظهار الخلفية / الظهر (180°)",
      en: "Reveal Back View (180°)",
      desc: "الالتفاف حول الشخصية لإظهار الظهر والخلفية بوضوح تام",
    },
    turn_face: {
      ar: "إظهار الوجه للأمام (0°)",
      en: "Reveal Front Face (0°)",
      desc: "الالتفاف نحو الأمام لإظهار الوجه والملامح مواجهة للكاميرا",
    },
    dolly_in: {
      ar: "Dolly In",
      en: "Cinematic Dolly In",
      desc: "تحرك الكاميرا للأمام بشكل سينمائي احترافي مع عمق مجال متدرج وتفاعل الشخصية",
    },
    dolly_out: {
      ar: "Dolly Out",
      en: "Cinematic Dolly Out",
      desc: "تحرك الكاميرا للخلف بانسيابية لكشف تفاصيل المشهد والشخصية الحية",
    },
    handheld: {
      ar: "Handheld",
      en: "Natural Handheld",
      desc: "حركة كاميرا يدوية خفيفة وطبيعية تحاكي تصوير السينما الواقعية",
    },
  };

export const MOTION_LEVEL_LABELS: Record<MotionLevel, { ar: string; en: string; desc: string }> = {
  low: {
    ar: "منخفض",
    en: "Subtle Motion",
    desc: "حركة هادئة جداً، تنفس طبيعي، رمشات ناعمة وحركات دقيقة للشخصية",
  },
  medium: {
    ar: "متوسط",
    en: "Balanced Motion",
    desc: "حركة شخصية واضحة ومتزنة مع تفاعل طبيعي للملابس والشعر والبيئة",
  },
  high: {
    ar: "مرتفع",
    en: "Dynamic Motion",
    desc: "حركة سينمائية حيوية للشخصية وتفاعلية نشطة مع الحفاظ التام على الملامح",
  },
};

export const CINEMATIC_STYLE_LABELS: Record<
  CinematicStyle,
  { ar: string; en: string; desc: string }
> = {
  cinematic_realistic: {
    ar: "سينمائي واقعي",
    en: "Cinematic Realistic",
    desc: "مظهر واقعي للغاية، إضاءة طبيعية دافئة، وعمق مجال بصري فائق",
  },
  dramatic: {
    ar: "فيلم درامي",
    en: "Dramatic Film",
    desc: "إضاءة درامية بتباين غني، ظلال ناعمة، وحركة هادئة معبرة",
  },
  action: {
    ar: "فيلم أكشن",
    en: "Action Movie",
    desc: "حركة ديناميكية بطاقة مشحونة مع الحفاظ الكامل على واقعية المشهد",
  },
  romantic: {
    ar: "رومانسي",
    en: "Romantic Mood",
    desc: "حركة ناعمة، توهج ذهبي دافئ، ولمسة سينمائية شاعرية هادئة",
  },
  epic: {
    ar: "ملحمي",
    en: "Epic Blockbuster",
    desc: "إحساس واسع ومهيب، تدرجات لونية ضخمة، وحركة كاميرا مهيبة",
  },
  documentary: {
    ar: "وثائقي",
    en: "Documentary Style",
    desc: "حركة طبيعية وموثقة وكأن المشهد التُقط بعدسة كاميرا حقيقية نقية",
  },
  scifi: {
    ar: "خيال علمي",
    en: "Sci-Fi Atmosphere",
    desc: "إضاءة متباينة ولمسات مستقبلية تناسب العالم الخيالي",
  },
  horror: {
    ar: "رعب / غموض",
    en: "Suspense & Mystery",
    desc: "إضاءة منخفضة متباينة، حركة كاميرا بطيئة تثير الترقب والغموض",
  },
  none: {
    ar: "بدون أسلوب",
    en: "Natural Original",
    desc: "الحفاظ الصارم على ألوان وتكوين وإضاءة الصورة الأصلية",
  },
};

/**
 * Intelligent context heuristic fallback when deep analysis is pending
 */
export function inferAnalysisFromContext(userPrompt?: string): ImageAnalysisData {
  const p = (userPrompt || "").toLowerCase();
  const isBeach =
    p.includes("beach") ||
    p.includes("شاطئ") ||
    p.includes("sea") ||
    p.includes("بحر") ||
    p.includes("ocean") ||
    p.includes("أمواج");
  const isWalking =
    p.includes("walk") ||
    p.includes("walking") ||
    p.includes("يمشي") ||
    p.includes("تمشي") ||
    p.includes("سير") ||
    p.includes("خطوات");
  const isSitting =
    p.includes("sit") ||
    p.includes("sitting") ||
    p.includes("يجلس") ||
    p.includes("تجلس") ||
    p.includes("جالس") ||
    p.includes("كرسي") ||
    p.includes("chair");
  const isLooking =
    p.includes("look") ||
    p.includes("looking") ||
    p.includes("camera") ||
    p.includes("ينظر") ||
    p.includes("تنظر") ||
    p.includes("كاميرا") ||
    p.includes("عين") ||
    p.includes("وجه") ||
    p.includes("portrait") ||
    p.includes("بورتريه");
  const isMulti =
    p.includes("people") ||
    p.includes("group") ||
    p.includes("أشخاص") ||
    p.includes("مجموعة") ||
    p.includes("شخصين") ||
    p.includes("crowd");
  const isFull =
    p.includes("full") ||
    p.includes("standing") ||
    p.includes("واقف") ||
    p.includes("واقفة") ||
    p.includes("كامل") ||
    p.includes("body");

  let pose: SubjectPose = "standing";
  if (isWalking) pose = "walking";
  else if (isSitting) pose = "sitting";
  else if (isLooking && !isFull) pose = "looking_at_camera";
  else if (isMulti) pose = "multiple_people";

  return {
    hasPerson: true,
    pose,
    isLookingAtCamera: isLooking || pose === "looking_at_camera",
    hasClearFace: true,
    isFullBody: isFull || pose === "walking" || pose === "standing",
    hasMultiplePeople: isMulti,
    environmentDescription: isBeach
      ? "beach shore with realistic ocean waves rolling, sea spray, dynamic water reflections, and gentle coastal breeze"
      : "ambient environment with natural atmospheric air currents, subtle light shifts, and organic depth",
    hairClothingDescription:
      "natural breeze moving through strands of hair and realistic cloth fold shifting with body motion",
    suggestedMotion:
      "Natural breathing rhythm, gentle body weight shift, subtle eye blinks, and small expressive head movements.",
  };
}

/**
 * Detects if the user prompt explicitly requested a specific camera motion or static camera.
 * Priority rule: USER PROMPT > CAMERA UI DEFAULT.
 */
export function detectCameraMotionFromPrompt(userPrompt: string): CameraMotion | null {
  if (!userPrompt || !userPrompt.trim()) return null;
  const p = userPrompt.toLowerCase();

  // 1. Explicit static camera requests (highest priority over any UI default)
  const isStatic =
    p.includes("static camera") ||
    p.includes("camera static") ||
    p.includes("camera remains static") ||
    p.includes("camera stays static") ||
    p.includes("camera remains completely static") ||
    p.includes("camera completely static") ||
    p.includes("camera is static") ||
    p.includes("fixed camera") ||
    p.includes("camera fixed") ||
    p.includes("camera remains fixed") ||
    p.includes("still camera") ||
    p.includes("camera still") ||
    p.includes("no camera motion") ||
    p.includes("no camera movement") ||
    p.includes("camera does not move") ||
    p.includes("camera doesn't move") ||
    p.includes("locked camera") ||
    p.includes("locked off") ||
    p.includes("tripod") ||
    p.includes("كاميرا ثابتة") ||
    p.includes("كاميرا ثابته") ||
    p.includes("الكاميرا ثابتة") ||
    p.includes("الكاميرا ثابته") ||
    p.includes("بدون حركة كاميرا") ||
    p.includes("تثبيت الكاميرا") ||
    p.includes("لا تتحرك الكاميرا") ||
    p.includes("كاميرا لا تتحرك");

  if (isStatic) return "none";

  // 2. Specific camera movements mentioned by the user in prompt
  if (
    p.includes("dolly in") ||
    p.includes("dolly-in") ||
    p.includes("دولي إن") ||
    p.includes("اقتراب الكاميرا")
  ) {
    return "dolly_in";
  }
  if (
    p.includes("dolly out") ||
    p.includes("dolly-out") ||
    p.includes("دولي آوت") ||
    p.includes("ابتعاد الكاميرا")
  ) {
    return "dolly_out";
  }
  if (
    p.includes("zoom in") ||
    p.includes("zoom-in") ||
    p.includes("zooming in") ||
    p.includes("تكبير الكاميرا") ||
    p.includes("زووم إن")
  ) {
    return "zoom_in";
  }
  if (
    p.includes("zoom out") ||
    p.includes("zoom-out") ||
    p.includes("zooming out") ||
    p.includes("تصغير الكاميرا") ||
    p.includes("زووم آوت")
  ) {
    return "zoom_out";
  }
  if (
    p.includes("pan left") ||
    p.includes("panning left") ||
    p.includes("بان يسار") ||
    p.includes("تحريك لليسار")
  ) {
    return "pan_left";
  }
  if (
    p.includes("pan right") ||
    p.includes("panning right") ||
    p.includes("بان يمين") ||
    p.includes("تحريك لليمين")
  ) {
    return "pan_right";
  }
  if (
    p.includes("tilt up") ||
    p.includes("tilting up") ||
    p.includes("إمالة لأعلى") ||
    p.includes("تيلت أعلى")
  ) {
    return "tilt_up";
  }
  if (
    p.includes("tilt down") ||
    p.includes("tilting down") ||
    p.includes("إمالة لأسفل") ||
    p.includes("تيلت أسفل")
  ) {
    return "tilt_down";
  }
  if (
    p.includes("من اليمين الى اليسار") ||
    p.includes("من اليمين إلى اليسار") ||
    p.includes("right to left")
  ) {
    return "orbit_rtl";
  }
  if (
    p.includes("من اليسار الى اليمين") ||
    p.includes("من اليسار إلى اليمين") ||
    p.includes("left to right")
  ) {
    return "orbit_ltr";
  }
  if (
    p.includes("خلفية الشخصية") ||
    p.includes("ظهر الشخصية") ||
    p.includes("من الخلف") ||
    p.includes("back view") ||
    p.includes("reveal back")
  ) {
    return "turn_back";
  }
  if (
    p.includes("إظهار الوجه") ||
    p.includes("اظهار الوجه") ||
    p.includes("front view") ||
    p.includes("reveal face")
  ) {
    return "turn_face";
  }
  if (
    p.includes("orbit") ||
    p.includes("orbiting") ||
    p.includes("rotate around") ||
    p.includes("دوران الكاميرا") ||
    p.includes("تلتف")
  ) {
    return "orbit";
  }

  return null;
}

/**
 * Strips camera-specific clauses and leading sequence markers from action step text.
 */
function cleanStepClause(text: string): string {
  let cleaned = text
    .replace(/(?:while\s+)?(?:the\s+)?camera\s+remains\s+(?:completely\s+)?static\.?/gi, "")
    .replace(/(?:while\s+)?(?:the\s+)?camera\s+(?:is\s+)?static\.?/gi, "")
    .replace(/(?:while\s+)?(?:the\s+)?camera\s+does\s+not\s+move\.?/gi, "")
    .replace(/مع\s+(?:بقاء\s+)?(?:الكاميرا\s+)?ثابتة\.?/gi, "")
    .replace(/والكاميرا\s+ثابتة\.?/gi, "")
    .replace(/الكاميرا\s+ثابتة\.?/gi, "")
    .trim();

  // Strip leading connectors
  cleaned = cleaned
    .replace(/^(?:and\s+then|after\s+that|followed\s+by|then|next|subsequently)\s+/i, "")
    .replace(/^(?:ثم|وبعد ذلك|بعد ذلك|ومن ثم)\s+/i, "")
    .replace(/^\d+[.\-)]\s*/, "")
    .trim();

  return cleaned;
}

/**
 * Splits userPrompt into ordered sequential action phrases based on Arabic and English
 * sequence connectors ("ثم", "بعد ذلك", "ومن ثم", "then", "after that", "next", "and then",
 * commas, numbered lists, etc.), preserving the exact chronological order intended by the user.
 */
export function extractSequentialSteps(userPrompt: string): string[] {
  if (!userPrompt || !userPrompt.trim()) return [];

  const raw = userPrompt.trim();

  // Normalize delimiters to a unique marker while maintaining chronological sequence:
  let normalized = raw
    .replace(/(?:^|\s)(?:ثم|ومن ثم|وبعد ذلك|بعد ذلك)(?:\s|$)/gi, " __STEP__ ")
    .replace(
      /(?:^|\s)(?:and\s+then|after\s+that|followed\s+by|then|next|subsequently)(?:\s|$)/gi,
      " __STEP__ ",
    )
    .replace(/(?:^|\s)\d+[.\-)]\s*/g, " __STEP__ ");

  // Also split by Arabic / English comma when followed by common action verbs
  normalized = normalized.replace(
    /\s*([،,])\s*(?=(?:يقف|تقف|ينظر|تنظر|يبتسم|تبتسم|يلوح|تلوح|يرفع|ترفع|ينزل|تنزل|يمشي|تمشي|يجلس|تجلس|يتوقف|تتوقف|يضحك|تضحك|يركض|تركض|يلتفت|تلتفت|يدير|تدير|يومئ|تومئ|stand|look|smile|wave|raise|lower|walk|sit|stop|laugh|run|turn|nod))/gi,
    " __STEP__ ",
  );

  // Split by Arabic "و" when followed immediately by action verbs
  normalized = normalized.replace(
    /(?:^|\s)(?:و\s*|و)(?=(?:يقف|تقف|ينظر|تنظر|يبتسم|تبتسم|يلوح|تلوح|يرفع|ترفع|ينزل|تنزل|يمشي|تمشي|يجلس|تجلس|يتوقف|تتوقف|يضحك|تضحك|يركض|تركض|يلتفت|تلتفت|يدير|تدير|يومئ|تومئ))/gi,
    " __STEP__ ",
  );

  const rawSteps = normalized
    .split("__STEP__")
    .map((s) => cleanStepClause(s))
    .filter((s) => s.length > 0);

  if (rawSteps.length === 0) {
    const fallback = cleanStepClause(raw);
    return fallback.length > 0 ? [fallback] : [raw];
  }
  return rawSteps;
}

/**
 * Translates an individual action step into precise, direct kinematic instruction for Wan 2.2.
 * Strictly adheres to user prompt without adding unrequested adjectives ("friendly", "warm", "authentic", "gentle").
 */
export function describeKinematicStep(stepText: string): string {
  const cleaned = cleanStepClause(stepText);
  if (!cleaned) return "";

  // If already in English, preserve user words verbatim (strip redundant leading subject if present)
  if (/[a-zA-Z]/.test(cleaned)) {
    const action = cleaned
      .replace(/^(?:the\s+(?:woman|man|person|girl|boy|character|subject)\s+)/i, "")
      .replace(/^(?:she|he)\s+/i, "")
      .trim();

    return action;
  }

  // If in Arabic, map faithfully without inventing unrequested adjectives
  const s = cleaned;

  if (
    s.includes("يقف") ||
    s.includes("تقف") ||
    s.includes("وقوف") ||
    s.includes("تقوم") ||
    s.includes("يقوم") ||
    s.includes("تنهض") ||
    s.includes("ينهض")
  ) {
    return "pushes up and stands up upright";
  }
  if (
    s.includes("تبدل") ||
    s.includes("يبدل") ||
    s.includes("تغير") ||
    s.includes("يغير") ||
    s.includes("ترتدي") ||
    s.includes("يرتدي") ||
    s.includes("تلبس") ||
    s.includes("يلبس")
  ) {
    return "smoothly puts on and changes into a stylish new outfit cleanly";
  }
  if (s.includes("امام الكاميرا") || s.includes("أمام الكاميرا")) {
    return "facing directly in front of the camera";
  }
  if (s.includes("يجلس") || s.includes("تجلس") || s.includes("جلوس")) {
    return "sits down";
  }
  if (s.includes("يمشي") || s.includes("تمشي") || s.includes("مشي")) {
    return "walks forward";
  }
  if (s.includes("يتوقف") || s.includes("تتوقف") || s.includes("توقف")) {
    return "stops";
  }
  if (
    (s.includes("ينظر") || s.includes("تنظر") || s.includes("نظر")) &&
    (s.includes("كاميرا") || s.includes("عدسة"))
  ) {
    return "looks directly at the camera";
  }
  if (
    s.includes("يلتفت") ||
    s.includes("تلتفت") ||
    s.includes("يدير رأس") ||
    s.includes("تدير رأس")
  ) {
    if (s.includes("يمين")) return "turns head to the right";
    if (s.includes("يسار")) return "turns head to the left";
    return "turns head";
  }
  if (s.includes("يبتسم") || s.includes("تبتسم") || s.includes("ابتسام")) {
    return "smiles";
  }
  if (s.includes("يضحك") || s.includes("تضحك") || s.includes("ضحك")) {
    return "laughs";
  }
  if (s.includes("يلوح") || s.includes("تلوح") || s.includes("تلويح")) {
    return "waves at the camera";
  }
  if (s.includes("يرفع يد") || s.includes("ترفع يد") || s.includes("رفع اليد")) {
    return "raises hand";
  }
  if (
    s.includes("ينزل يد") ||
    s.includes("تنزل يد") ||
    s.includes("إنزال اليد") ||
    s.includes("خفض اليد")
  ) {
    return "lowers hand";
  }
  if (s.includes("يجري") || s.includes("تجري") || s.includes("يركض") || s.includes("ركض")) {
    return "runs forward";
  }
  if (s.includes("يومئ") || s.includes("تومئ") || s.includes("إيماء")) {
    return "nods head";
  }
  if (s.includes("يصفق") || s.includes("تصفق") || s.includes("تصفيق")) {
    return "claps hands";
  }

  return cleaned;
}

/**
 * Builds a structured, prioritized video prompt strictly ordered as:
 * 1. [PRIMARY USER ACTION - TOP PRIORITY] - Verbatim user instruction, primary driver of scene events.
 * 2. [ACTION SEQUENCE & DIRECTIVES] - Ordered chronological steps and strict kinetic rules.
 * 3. [CAMERA] - Secondary framing, strictly subordinate to subject action (static if not requested).
 * 4. [STYLE] - Chosen visual grading and cinematic look.
 * 5. [CONTINUITY] - Strict identity, anatomy, and consistency preservation.
 */
export function buildVideoPrompt(
  settings: VideoSettings,
  analysisData?: ImageAnalysisData,
): string {
  const analysis = analysisData || inferAnalysisFromContext(settings.userPrompt);
  const userPromptText = (settings.userPrompt || "").trim();
  const hasUserAction = userPromptText.length > 0;

  const sections: string[] = [];

  if (hasUserAction) {
    // 1. [PRIMARY USER ACTION - TOP PRIORITY]
    sections.push(
      `[PRIMARY USER ACTION - TOP PRIORITY]\n` +
        `User Explicit Direction: "${userPromptText}"\n` +
        `This user prompt is the primary instruction governing the video. The subject MUST actively, visibly perform these exact actions from start to finish.`,
    );

    // 2. [ACTION SEQUENCE & KINEMATICS]
    const steps = extractSequentialSteps(userPromptText);
    const stepLines: string[] = [];

    if (steps.length > 1) {
      stepLines.push(
        `Chronological Action Sequence (MUST execute in exact order without alteration or skipping):`,
      );
      steps.forEach((step, idx) => {
        const kinematicDesc = describeKinematicStep(step);
        stepLines.push(`  Step ${idx + 1}: ${kinematicDesc}`);
      });
    } else {
      const kinematicDesc = describeKinematicStep(steps[0] || userPromptText);
      stepLines.push(`Action Kinematics: ${kinematicDesc}`);
    }

    // Explicit Action Directives as mandated by user:
    // - Character motion is priority
    // - Must physically execute requested action
    // - No background/hair/lighting-only substitution
    // - No action substitution
    // - No unrequested conflicting actions
    stepLines.push(
      `- Priority Rule: Character/subject physical movement is the absolute highest priority. The requested actions must be clearly and visibly enacted.`,
      `- Physical Execution: The subject's body, hands, head, and facial expressions must physically articulate the requested action. Do NOT substitute the action with passive posing or a different movement.`,
      `- No Background-Only Substitution: Do NOT merely animate background, lighting, hair, or ambient breathing instead of performing the required subject actions.`,
      `- No Conflicting Actions: Do NOT add unrequested actions that distract from or contradict the user's instruction.`,
      `- Strict Fidelity: Adhere strictly to the user's requested actions without adding unprompted actions or embellishments.`,
    );

    // Motion level modifier
    switch (settings.motionLevel) {
      case "low":
        stepLines.push(
          `- Motion Amplitude: Subtle and measured pacing with gentle, deliberate action amplitude.`,
        );
        break;
      case "medium":
        stepLines.push(
          `- Motion Amplitude: Balanced, natural human tempo with clear, visible action amplitude.`,
        );
        break;
      case "high":
        stepLines.push(
          `- Motion Amplitude: Energetic, pronounced dynamic motion with full, expressive physical range.`,
        );
        break;
    }

    sections.push(`[ACTION EXECUTION DIRECTIVES]\n${stepLines.join("\n")}`);
  } else {
    // No user action provided: natural character vitality
    sections.push(
      `[PRIMARY SUBJECT MOTION]\n` +
        `The subject comes to life with lifelike human presence, natural eye focus, and authentic posture articulation: ${
          analysis.suggestedMotion ||
          "expressive character gestures, posture articulation, and living eye presence"
        }.`,
    );
  }

  // 3. [CAMERA DIRECTIVES]
  // Priority rule: USER PROMPT > CAMERA UI DEFAULT
  const promptCameraOverride = detectCameraMotionFromPrompt(userPromptText);
  const effectiveCameraMotion =
    promptCameraOverride !== null ? promptCameraOverride : settings.cameraMotion || "none";

  const cameraParts: string[] = [];
  if (effectiveCameraMotion === "none") {
    cameraParts.push(
      "Camera Constraint: Static camera, fixed tripod framing. The camera remains completely static and does not move (no panning, no zooming, no dollying, no tilting). All kinetic motion originates strictly from the subject.",
    );
  } else {
    cameraParts.push(
      "Camera Motion is strictly secondary framing. It must NEVER replace, override, or freeze the subject's actions.",
    );
    switch (effectiveCameraMotion) {
      case "dolly_in":
        cameraParts.push(
          "Camera Motion: Slow, smooth cinematic dolly in pushing forward to emphasize the performing subject while keeping their action fully in frame.",
        );
        break;
      case "dolly_out":
        cameraParts.push(
          "Camera Motion: Slow, smooth cinematic dolly out pulling back to reveal context while the subject continues performing their action.",
        );
        break;
      case "zoom_in":
        cameraParts.push(
          "Camera Motion: Slow optical zoom in gliding closer to the performing subject without perspective distortion.",
        );
        break;
      case "zoom_out":
        cameraParts.push(
          "Camera Motion: Gradual optical zoom out broadening the field of view around the performing subject.",
        );
        break;
      case "pan_left":
        cameraParts.push(
          "Camera Motion: Smooth horizontal camera pan gliding steadily toward the left while tracking the active subject.",
        );
        break;
      case "pan_right":
        cameraParts.push(
          "Camera Motion: Smooth horizontal camera pan gliding steadily toward the right while tracking the active subject.",
        );
        break;
      case "tilt_up":
        cameraParts.push(
          "Camera Motion: Gentle vertical tilt moving upward while maintaining focus on the performing subject.",
        );
        break;
      case "tilt_down":
        cameraParts.push(
          "Camera Motion: Gentle vertical tilt moving downward while maintaining focus on the performing subject.",
        );
        break;
      case "orbit":
        cameraParts.push(
          "Camera Motion: Subtle 3D orbital curve around the subject as they execute their actions.",
        );
        break;
      case "orbit_rtl":
        cameraParts.push(
          "Camera Motion: Smooth 360-degree continuous orbital rotation sweeping from right to left around the character, revealing profile views, back view, and front face smoothly with unbroken anatomical and outfit continuity.",
        );
        break;
      case "orbit_ltr":
        cameraParts.push(
          "Camera Motion: Smooth 360-degree continuous orbital rotation sweeping from left to right around the character, revealing profile views, back view, and front face smoothly with unbroken anatomical and outfit continuity.",
        );
        break;
      case "turn_back":
        cameraParts.push(
          "Camera Motion: Smooth 180-degree orbital turnaround moving behind the character to clearly reveal the back of the head, hair, shoulders, and rear outfit details while preserving lighting and environment.",
        );
        break;
      case "turn_face":
        cameraParts.push(
          "Camera Motion: Smooth orbital turnaround bringing the camera directly in front of the character (or the character turning smoothly toward the camera) to clearly reveal the full front face and expression.",
        );
        break;
      case "handheld":
        cameraParts.push(
          "Camera Motion: Subtle, organic handheld film operator camera drift following the subject naturally.",
        );
        break;
    }
  }
  sections.push(`[CAMERA]\n${cameraParts.join(" ")}`);

  // 4. [ENVIRONMENT - SECONDARY]
  if (!hasUserAction && (analysis.hairClothingDescription || analysis.environmentDescription)) {
    const envParts: string[] = [];
    if (analysis.hairClothingDescription) {
      envParts.push(analysis.hairClothingDescription + ".");
    }
    if (analysis.environmentDescription) {
      envParts.push(`Atmospheric environment: ${analysis.environmentDescription}.`);
    }
    sections.push(`[ENVIRONMENT]\n${envParts.join(" ")}`);
  }

  // 5. [STYLE]
  const styleParts: string[] = [];
  switch (settings.style) {
    case "cinematic_realistic":
      styleParts.push(
        "Visual Style: High-end 35mm film aesthetic, shallow depth of field, anamorphic lens optics, and natural lighting.",
      );
      break;
    case "dramatic":
      styleParts.push(
        "Visual Style: Chiaroscuro lighting, deep shadow contrast, and emotional cinematic gravity.",
      );
      break;
    case "action":
      styleParts.push(
        "Visual Style: Kinetic cinematic pacing, crisp shutter clarity, and vivid realistic motion.",
      );
      break;
    case "romantic":
      styleParts.push(
        "Visual Style: Golden hour warmth, soft diffusion glow, and gentle romantic atmosphere.",
      );
      break;
    case "epic":
      styleParts.push(
        "Visual Style: Grand scale composition, expansive cinematic depth, and majestic presence.",
      );
      break;
    case "documentary":
      styleParts.push(
        "Visual Style: Authentic documentary realism, unvarnished natural lighting, and high optical fidelity.",
      );
      break;
    case "scifi":
      styleParts.push(
        "Visual Style: Volumetric atmospheric illumination, subtle cool contrast, and sleek futuristic tones.",
      );
      break;
    case "horror":
      styleParts.push(
        "Visual Style: Moody low-key lighting, creeping suspense, and intense atmospheric shadow depth.",
      );
      break;
    case "none":
    default:
      styleParts.push(
        "Visual Style: Preserve exact color balance, native lighting, and authentic look of the source image.",
      );
      break;
  }
  sections.push(`[STYLE]\n${styleParts.join(" ")}`);

  // 6. [CONTINUITY]
  const wantsClothingChange =
    /(?:تبدل|يبدل|تغير|يغير|ترتدي|يرتدي|تلبس|يلبس|change\s+(?:clothes|outfit|attire|dress)|swap\s+outfit|put\s+on)/i.test(
      userPromptText,
    );
  sections.push(
    `[CONTINUITY]\n` +
      `Preserve the exact identity, facial structure, hairstyle,${wantsClothingChange ? "" : " clothing,"} body proportions, skin tone, and overall appearance of the character from the source image. No morphing artifacts, no facial distortion, no unnatural joints, and no unwanted changes in identity. Duration: ${settings.duration}s. Aspect Ratio: ${settings.aspectRatio}.`,
  );

  return sections.join("\n\n");
}
