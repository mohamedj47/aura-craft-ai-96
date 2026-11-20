import { GoogleGenAI } from "@google/genai";

export interface WanPromptTranslationInput {
  imageBuffer?: Buffer;
  mimeType?: string;
  userPrompt?: string;
  prompt?: string;
  speechText?: string;
  cameraMotion?: string;
  motionLevel?: string;
  style?: string;
  durationSeconds?: number;
}

const ARABIC_CHAR_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;
const CLOTHING_CHANGE_RE =
  /(?:تبدل|يبدل|تبديل|تغير|يغير|تغيير|تستبدل|يستبدل|ترتدي|يرتدي|تلبس|يلبس|change\s+(?:clothes|outfit|attire|dress)|swap\s+outfit|put\s+on|wear\s+a)/i;

let cachedAi: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI | null {
  const apiKey = (process.env["GEMINI_API_KEY"] || process.env["GOOGLE_API_KEY"] || "").trim();
  if (!apiKey) return null;
  if (!cachedAi) {
    cachedAi = new GoogleGenAI({
      apiKey,
      httpOptions: {
        timeout: 15000,
        headers: { "User-Agent": "aistudio-build" },
      },
    });
  }
  return cachedAi;
}

function describeCameraMotionEn(cameraMotion?: string): string {
  switch ((cameraMotion || "").toLowerCase()) {
    case "zoom_in":
      return "Smooth slow optical zoom in toward the subject.";
    case "zoom_out":
      return "Gradual optical zoom out revealing the surrounding scene.";
    case "pan_left":
      return "Smooth horizontal camera pan to the left tracking the subject.";
    case "pan_right":
      return "Smooth horizontal camera pan to the right tracking the subject.";
    case "tilt_up":
      return "Smooth vertical camera tilt upward following the subject.";
    case "tilt_down":
      return "Smooth vertical camera tilt downward following the subject.";
    case "orbit":
      return "Smooth orbital arc camera movement around the performing subject.";
    case "dolly_in":
      return "Smooth cinematic dolly in moving forward toward the subject.";
    case "dolly_out":
      return "Smooth cinematic dolly out pulling back from the subject.";
    case "handheld":
      return "Subtle natural handheld camera drift following the subject.";
    case "none":
    case "static":
    default:
      return "Static locked-off tripod camera keeping the full movement framed steadily.";
  }
}

function describeMotionLevelEn(motionLevel?: string): string {
  switch ((motionLevel || "").toLowerCase()) {
    case "low":
      return "Deliberate, measured motion pacing.";
    case "high":
      return "Energetic, expressive, full-range dynamic physical movement.";
    case "medium":
    default:
      return "Clear, natural, fluid human movement with realistic momentum.";
  }
}

function describeStyleEn(style?: string): string {
  switch ((style || "").toLowerCase()) {
    case "cinematic":
    case "cinematic_realistic":
      return "35mm film aesthetic, natural cinematic lighting, smooth coherent frames.";
    case "realistic":
    case "documentary":
      return "Authentic photographic realism, crisp natural lighting, lifelike motion.";
    case "dramatic":
      return "Dramatic chiaroscuro lighting with rich contrast.";
    case "vibrant":
      return "Vivid rich colors and sharp dynamic clarity.";
    case "anime":
      return "Expressive anime cinematic animation.";
    case "3d":
      return "High-fidelity 3D CGI animation.";
    case "none":
    default:
      return "Preserve the original scene lighting and visual atmosphere.";
  }
}

/**
 * Deterministic Arabic-to-English kinematic translator so raw Arabic text
 * is NEVER sent directly to Wan 2.2 even if Gemini API is unavailable.
 */
export function buildDeterministicWanEnglishPrompt(input: WanPromptTranslationInput): string {
  const rawUser = (input.userPrompt || "").trim();
  const rawFallback = (input.prompt || "").trim();
  const sourceText = rawUser || rawFallback;
  const hasSpeech = Boolean(input.speechText?.trim());
  const actions: string[] = [];

  if (sourceText) {
    // Strip verbose bracketed metadata headers if caller sent a structured prompt
    const compact = sourceText
      .replace(/\[PRIMARY USER ACTION[^\]]*\]/gi, "")
      .replace(/\[ACTION EXECUTION DIRECTIVES\][\s\S]*/gi, "")
      .replace(/User Explicit Direction:\s*"([^"]+)"/i, "$1")
      .trim();

    if (!ARABIC_CHAR_RE.test(compact) && compact.length > 0 && compact.length < 400) {
      actions.push(compact);
    } else {
      const s = sourceText;
      if (/(?:تقف|يقف|وقوف|تقوم|يقوم|تنهض|ينهض)/.test(s)) {
        actions.push(
          "The subject pushes up smoothly from their resting pose, steps onto their feet, and rises completely to an upright standing posture",
        );
      } else if (/(?:تجلس|يجلس|جلوس|تقعد|يقعد)/.test(s)) {
        actions.push("The subject shifts body weight and sits up comfortably");
      } else if (/(?:يمشي|تمشي|مشي|تسير|يسير)/.test(s)) {
        actions.push("The subject walks smoothly forward with natural full-body stride");
      } else if (/(?:يركض|تركض|تجري|يجري|ركض|جري)/.test(s)) {
        actions.push("The subject runs dynamically forward with energetic momentum");
      }

      if (/(?:تبدل|يبدل|تبديل|تغير|يغير|تغيير|ترتدي|يرتدي|تلبس|يلبس)/.test(s)) {
        let colorEn = "stylish dark";
        if (/أحمر|حمراء/.test(s)) colorEn = "stylish crimson red";
        else if (/أبيض|بيضاء/.test(s)) colorEn = "crisp white";
        else if (/أزرق|زرقاء/.test(s)) colorEn = "deep navy blue";
        else if (/أخضر|خضراء/.test(s)) colorEn = "emerald green";
        else if (/أسود|سوداء/.test(s)) colorEn = "tailored black";

        actions.push(
          `wears and smoothly transitions their outfit into a ${colorEn} tailored jacket and chic everyday attire cleanly with realistic fabric motion`,
        );
      }

      if (/(?:امام الكاميرا|أمام الكاميرا|للكاميرا|نحو الكاميرا|العدسة)/.test(s)) {
        actions.push("facing directly toward the camera in clear view");
      }
      if (/(?:يلتفت|تلتفت|يدير|تدير|يستدير|تستدير)/.test(s)) {
        actions.push("turns smoothly while keeping clear facial presence");
      }
      if (/(?:يبتسم|تبتسم|ابتسام)/.test(s)) {
        actions.push("smiles warmly with expressive eyes");
      }
      if (/(?:يضحك|تضحك|ضحك)/.test(s)) {
        actions.push("laughs naturally with joyful facial expression");
      }
      if (/(?:يلوح|تلوح|يرفع يد|ترفع يد)/.test(s)) {
        actions.push("raises hand and gestures warmly toward the camera");
      }
      if (/(?:يرقص|ترقص|رقص)/.test(s)) {
        actions.push("dances rhythmically with smooth body movement");
      }
    }
  }

  if (actions.length === 0) {
    // Keep only non-Arabic English words if any exist
    const englishOnly = sourceText
      .replace(/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (englishOnly.length > 6) {
      actions.push(englishOnly);
    } else {
      actions.push(
        "The subject performs lifelike physical movement and expressive posture changes",
      );
    }
  }

  if (hasSpeech) {
    actions.push(
      "while actively speaking toward the camera with natural mouth and lip movement, clear jaw articulation, expressive eyes, and conversational head gestures",
    );
  }

  const parts = [
    actions.join(", ") + ".",
    describeMotionLevelEn(input.motionLevel),
    describeCameraMotionEn(input.cameraMotion),
    describeStyleEn(input.style),
    "Maintain consistent facial identity and smooth realistic physics throughout.",
  ];

  return parts.join(" ").replace(/\s+/g, " ").trim();
}

function isUsefulEnglishPrompt(text: string): boolean {
  const clean = text.trim();
  if (!clean || clean.length < 20) return false;
  if (ARABIC_CHAR_RE.test(clean)) return false;
  if (/sorry|cannot|unable to|as an ai|prohibited|violates/i.test(clean)) return false;
  return true;
}

/**
 * Translates Arabic/English user motion + dialogue directions into an authentic,
 * Wan 2.2-optimized English cinematic motion description grounded in the source image.
 */
export async function translateAndEnrichWanMotionPrompt(
  input: WanPromptTranslationInput,
): Promise<string> {
  const userPromptRaw = (input.userPrompt || "").trim();
  const basePromptRaw = (input.prompt || "").trim();
  const combinedSource = userPromptRaw || basePromptRaw;
  const speechText = (input.speechText || "").trim();
  const isClothingChange = CLOTHING_CHANGE_RE.test(combinedSource);

  const deterministicFallback = buildDeterministicWanEnglishPrompt(input);

  // If the caller already gave a clean concise English prompt (no Arabic, no speech, no bracket bloat), enrich lightly
  const hasArabic = ARABIC_CHAR_RE.test(combinedSource) || ARABIC_CHAR_RE.test(speechText);
  const hasBracketTemplate =
    /\[(?:PRIMARY USER ACTION|ACTION EXECUTION|CAMERA|STYLE|CONTINUITY)\]/i.test(basePromptRaw);

  const ai = getAiClient();
  if (!ai || (!hasArabic && !hasBracketTemplate && !speechText && combinedSource.length > 25)) {
    return deterministicFallback;
  }

  const instruction = `You are a Video Motion Prompt Director for Wan 2.2 14B Image-to-Video (I2V).
Look at the attached starting image carefully and convert the user's Arabic/English instructions into ONE concise, vivid, chronologically ordered English video motion prompt (65-115 words) that Wan 2.2 can physically execute from Frame 1 to the final frame.

USER REQUEST:
- Action Instruction: "${userPromptRaw || combinedSource || "Natural lifelike character motion"}"
- Spoken Dialogue (if any): "${speechText || "(none)"}"
- Duration: ${Math.min(5, Math.max(1, input.durationSeconds || 5))} seconds
- Camera Setting: "${input.cameraMotion || "none"}" (${describeCameraMotionEn(input.cameraMotion)})
- Motion Intensity: "${input.motionLevel || "medium"}"
- Visual Style: "${input.style || "cinematic"}"

CRITICAL RULES FOR WAN 2.2:
1. Start from the subject's EXACT visible pose in the image and describe the physical transition step-by-step (e.g., if currently reclining/lying or sitting and user says stand up / تقف, describe pushing up with arms, swinging legs down, and rising cleanly onto feet facing the camera).
2. Translate EVERY requested action accurately into positive, direct English verbs and body choreography. Zero Arabic characters! Zero markdown! Zero headings or brackets! Zero negative phrasing like "Do NOT...".
3. If the user asks to change/swap clothes (e.g. تبدل ثيابها / تغير ملابسها), describe putting on / layering / stylishly transforming into fresh tailored attire cleanly and tastefully (e.g. "puts on a tailored coat/chic outfit cleanly") — do NOT instruct to freeze/preserve old clothing and NEVER include explicit or NSFW wording.
4. ${
    speechText
      ? "The subject IS SPEAKING! Explicitly describe the subject speaking energetically facing the camera with clear natural mouth/lip movement, jaw articulation, expressive eyes, and natural gestures matching the conversational mood."
      : "Focus cleanly on visible physical action and natural facial expression."
  }
5. Respect Camera Setting strictly ("${input.cameraMotion === "none" || input.cameraMotion === "static" || !input.cameraMotion ? "Static locked-off tripod camera" : describeCameraMotionEn(input.cameraMotion)}").
6. End with brief identity consistency ("preserving consistent facial identity and smooth realistic physics${isClothingChange ? "" : ""}").

Return ONLY the final single-paragraph English Wan 2.2 motion prompt.`;

  const parts: Array<{ inlineData: { mimeType: string; data: string } } | { text: string }> = [];
  if (
    input.imageBuffer &&
    input.imageBuffer.length > 100 &&
    input.imageBuffer.length < 7 * 1024 * 1024
  ) {
    parts.push({
      inlineData: {
        mimeType: input.mimeType || "image/png",
        data: input.imageBuffer.toString("base64"),
      },
    });
  }
  parts.push({ text: instruction });

  const candidateModels = ["gemini-4-hydrogen", "gemini-3.1-flash-lite"] as const;
  for (const model of candidateModels) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: { parts },
        });
        const candidate = (response.text || "").trim().replace(/^["'`]+|["'`]+$/g, "");
        if (isUsefulEnglishPrompt(candidate)) {
          console.log(`[WanPromptTranslator] Translated prompt via ${model}: ${candidate}`);
          return candidate;
        }
        break;
      } catch (err) {
        const msg = (err as Error)?.message || "";
        const isTransient =
          msg.includes("503") ||
          msg.includes("429") ||
          msg.includes("UNAVAILABLE") ||
          msg.includes("high demand");
        if (isTransient && attempt === 0) {
          await new Promise((r) => setTimeout(r, 250));
          continue;
        }
        console.info(
          `[WanPromptTranslator] Skipping ${model}; advancing to next translation path.`,
        );
        break;
      }
    }
  }

  console.log(
    `[WanPromptTranslator] Using deterministic English fallback: ${deterministicFallback}`,
  );
  return deterministicFallback;
}
