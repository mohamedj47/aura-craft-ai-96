/**
 * Video Prompt Generator & Settings Builder
 * Strictly prioritizes character motion, facial micro-expressions, anatomical preservation,
 * pose-specific kinematics, and secondary camera dynamics.
 */

export type CameraMotion =
  | "none"
  | "zoom_in"
  | "zoom_out"
  | "pan_left"
  | "pan_right"
  | "tilt_up"
  | "tilt_down"
  | "orbit"
  | "dolly_in"
  | "dolly_out"
  | "handheld";

export type MotionLevel = "low" | "medium" | "high";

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

export const CAMERA_MOTION_LABELS: Record<CameraMotion, { ar: string; en: string; desc: string }> =
  {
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
 * Analyzes the user's explicit instructions and generates matching kinematic guidance
 * for the subject motion block without restricting or overriding the requested action.
 */
function deriveSubjectActionKinematics(userPrompt: string): string[] {
  const p = userPrompt.toLowerCase();
  const notes: string[] = [];

  // Smile / laughter / facial emotion
  if (
    p.includes("تبتسم") ||
    p.includes("ابتسام") ||
    p.includes("ضحك") ||
    p.includes("smile") ||
    p.includes("smiling") ||
    p.includes("laugh")
  ) {
    notes.push(
      "The character animates a clear, distinct, and natural smile with authentic facial expression, eye crinkle, and lifelike warmth.",
    );
  }

  // Head turn / rotation
  if (
    p.includes("رأس") ||
    p.includes("يمين") ||
    p.includes("يسار") ||
    p.includes("head") ||
    p.includes("turn")
  ) {
    if (p.includes("يمين") && p.includes("يسار")) {
      notes.push(
        "The character smoothly turns their head from right to left in a controlled, fluid, and natural motion.",
      );
    } else {
      notes.push(
        "The character moves and turns their head with natural cervical articulation in the requested direction.",
      );
    }
  }

  // Raising hand / waving / arm gesture
  if (
    p.includes("ترفع يد") ||
    p.includes("يرفع يد") ||
    p.includes("تلوح") ||
    p.includes("يلوح") ||
    p.includes("wave") ||
    p.includes("hand")
  ) {
    notes.push(
      "The character visibly raises their hand and arm, performing a natural, friendly waving gesture directed toward the camera.",
    );
  }

  // Walking / steps / stopping in sequence
  if (
    p.includes("تمشي") ||
    p.includes("يمشي") ||
    p.includes("مشي") ||
    p.includes("walk") ||
    p.includes("step")
  ) {
    if (p.includes("تتوقف") || p.includes("يتوقف") || p.includes("stop")) {
      notes.push(
        "Preserve exact sequence: (1) The character takes deliberate forward steps, (2) halts to a natural stop, and (3) looks directly into the camera lens with clear eye contact.",
      );
    } else {
      notes.push(
        "The character walks forward with natural stepping kinematics, realistic foot placement, and balanced arm swing.",
      );
    }
  }

  // Looking at camera / direct gaze
  if (
    p.includes("تنظر") ||
    p.includes("ينظر") ||
    p.includes("كاميرا") ||
    p.includes("look") ||
    p.includes("gaze")
  ) {
    notes.push(
      "The character aligns their gaze directly into the camera lens, holding purposeful and expressive eye contact.",
    );
  }

  // Subtle breathing / blinking micro-movement
  if (
    p.includes("ترمش") ||
    p.includes("يرمش") ||
    p.includes("تتنفس") ||
    p.includes("يتنفس") ||
    p.includes("ثابت") ||
    p.includes("blink") ||
    p.includes("breathe")
  ) {
    notes.push(
      "Subtle lifelike micro-motion: soft organic blinks, rhythmic breathing expansion in chest and shoulders, and natural eye saccades.",
    );
  }

  // Hair moving in wind
  if (
    p.includes("شعر") ||
    p.includes("هواء") ||
    p.includes("ريح") ||
    p.includes("hair") ||
    p.includes("wind")
  ) {
    notes.push(
      "Hair strands react dynamically to airflow and head movement, billowing and drifting realistically in the air.",
    );
  }

  return notes;
}

/**
 * Builds a structured, prioritized video prompt strictly ordered as:
 * 1. [PRIMARY USER ACTION] - Verbatim user instruction, primary driver of scene events.
 * 2. [SUBJECT MOTION] - Tailored kinematics enacting user instruction.
 * 3. [ENVIRONMENT] - Secondary atmospheric airflow, hair/cloth dynamics.
 * 4. [CAMERA] - Secondary framing, strictly subordinate to subject action.
 * 5. [STYLE] - Chosen visual grading and cinematic look.
 * 6. [CONTINUITY] - Strict identity, anatomy, and consistency preservation.
 */
export function buildVideoPrompt(
  settings: VideoSettings,
  analysisData?: ImageAnalysisData,
): string {
  const analysis = analysisData || inferAnalysisFromContext(settings.userPrompt);
  const userPromptText = (settings.userPrompt || "").trim();
  const hasUserAction = userPromptText.length > 0;

  const sections: string[] = [];

  // 1. [PRIMARY USER ACTION]
  if (hasUserAction) {
    sections.push(
      `[PRIMARY USER ACTION]\n` +
        `User Explicit Direction: "${userPromptText}"\n` +
        `This instruction is the primary source of action in the scene. The subject MUST actively, visibly perform these exact actions from start to finish. Do NOT substitute camera movement for this action.`,
    );
  } else {
    sections.push(
      `[PRIMARY USER ACTION]\n` +
        `The subject actively comes to life with natural, lifelike movements: ${analysis.suggestedMotion || "expressive character gestures, posture articulation, and living eye presence"}.`,
    );
  }

  // 2. [SUBJECT MOTION]
  const subjectMotionParts: string[] = [];
  if (hasUserAction) {
    subjectMotionParts.push(`Animate the main subject to faithfully execute: "${userPromptText}".`);

    const derivedKinematics = deriveSubjectActionKinematics(userPromptText);
    if (derivedKinematics.length > 0) {
      subjectMotionParts.push(...derivedKinematics);
    } else {
      subjectMotionParts.push(
        "Coordinate facial expressions, head movement, eye gaze, and body gestures to bring this specific action to life with authentic human physics.",
      );
    }
  } else {
    subjectMotionParts.push(
      "Animate the main subject with natural human presence, lifelike expressions, and coordinated bodily gestures.",
    );
  }

  // Supplemental anatomy context (never restricting dynamic action)
  if (analysis.hasPerson !== false) {
    if (analysis.hasClearFace || analysis.isLookingAtCamera) {
      subjectMotionParts.push(
        "Preserve exact facial structure while animating realistic blinking, subtle emotive gaze shifts, and natural mouth/jaw movements aligned with the action.",
      );
    }
    if (analysis.isFullBody || analysis.pose === "walking") {
      subjectMotionParts.push(
        "Maintain grounded full-body anatomy, natural weight distribution, and realistic limb coordination throughout movement.",
      );
    }
  }

  // Motion level modifier
  switch (settings.motionLevel) {
    case "low":
      subjectMotionParts.push(
        "Motion Level: Subtle and measured pacing with gentle, deliberate action amplitude.",
      );
      break;
    case "medium":
      subjectMotionParts.push(
        "Motion Level: Balanced, natural human tempo with clear, visible action amplitude.",
      );
      break;
    case "high":
      subjectMotionParts.push(
        "Motion Level: Energetic, pronounced dynamic motion with full, expressive physical range.",
      );
      break;
  }

  sections.push(`[SUBJECT MOTION]\n${subjectMotionParts.join(" ")}`);

  // 3. [ENVIRONMENT]
  const envParts: string[] = [];
  envParts.push(
    "Organic hair and clothing interaction: fabrics shift naturally with subject motion and ambient airflow.",
  );
  if (analysis.hairClothingDescription) {
    envParts.push(analysis.hairClothingDescription + ".");
  }
  if (analysis.environmentDescription) {
    envParts.push(`Atmospheric environment: ${analysis.environmentDescription}.`);
  } else {
    envParts.push(
      "The background environment maintains stable lighting, atmospheric depth, and gentle ambient life without distracting from the main subject.",
    );
  }
  sections.push(`[ENVIRONMENT]\n${envParts.join(" ")}`);

  // 4. [CAMERA]
  const cameraParts: string[] = [];
  cameraParts.push(
    "Camera motion is strictly secondary and framing-only. It must NEVER replace, override, or freeze the subject's actions.",
  );

  switch (settings.cameraMotion) {
    case "none":
      cameraParts.push(
        "Camera Motion: Static tripod framing with stable camera position; all kinetic energy originates from the performing subject.",
      );
      break;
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
    case "handheld":
      cameraParts.push(
        "Camera Motion: Subtle, organic handheld film operator camera drift following the subject naturally.",
      );
      break;
  }
  sections.push(`[CAMERA]\n${cameraParts.join(" ")}`);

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
  sections.push(
    `[CONTINUITY]\n` +
      `Preserve the exact identity, facial structure, hairstyle, clothing, body proportions, skin tone, and overall appearance of the character from the source image. No morphing artifacts, no facial distortion, no unnatural joints, and no unwanted changes in identity. Duration: ${settings.duration}s. Aspect Ratio: ${settings.aspectRatio}.`,
  );

  return sections.join("\n\n");
}
