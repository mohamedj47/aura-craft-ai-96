import { GoogleGenAI, Type } from "@google/genai";
import sharp from "sharp";
import {
  filterAvailableGeminiModels,
  formatGeminiCompactNote,
  isGeminiModelCoolingDown,
  isGeminiTimeoutOrTransientError,
  markGeminiModelFailure,
} from "./gemini-client";

export type DualBgMode = "custom" | "from_image1" | "from_image2";

export type CharacterArchetypeAr = "رجل" | "امرأة" | "فتاة" | "شاب" | "طفل" | "طفلة";

export interface CharacterPromptProfile {
  archetypeAr: CharacterArchetypeAr;
  archetypeEn: string;
  identitySummaryEn: string;
  identitySummaryAr: string;
  bodyAndOutfitEn: string;
  backgroundEn: string;
  suggestedPoseAr: string;
  autoPromptEn: string;
  detectedBy: string;
}

export interface DualCompositionPlan {
  flipPerson1: boolean;
  flipPerson2: boolean;
  person1ScaleAdjust: number;
  person2ScaleAdjust: number;
  person1XRatio: number;
  person2XRatio: number;
  brightnessAdjust: number;
  saturationAdjust: number;
  warmthTint: "warm" | "cool" | "neutral";
  person1ArchetypeAr: CharacterArchetypeAr;
  person2ArchetypeAr: CharacterArchetypeAr;
  person1Identity: string;
  person2Identity: string;
  person1BodyAndOutfit: string;
  person2BodyAndOutfit: string;
  background1Exact: string;
  background2Exact: string;
  backgroundPrompt: string;
  multiImageDiffusionPrompt: string;
  kontextDualPrompt: string;
  dreamoPrompt: string;
  suggestedVideoPrompt: string;
  engineNotes: string;
}

export interface NormalizedFaceBox {
  xmin: number;
  ymin: number;
  xmax: number;
  ymax: number;
}

export interface DualFaceRegions {
  person1Box: NormalizedFaceBox;
  person2Box: NormalizedFaceBox;
  source: "gemini-vision" | "spatial-fallback";
}

async function shrinkDataUrlForVision(
  dataUrl: string,
  maxDim = 512,
): Promise<{ inlineData: { mimeType: string; data: string } } | null> {
  const commaIdx = dataUrl.indexOf(",");
  if (commaIdx === -1) return null;
  const rawMime = dataUrl.substring(5, dataUrl.indexOf(";")) || "image/png";
  const rawBase64 = dataUrl.substring(commaIdx + 1);
  if (!rawBase64) return null;

  try {
    const rawBuf = Buffer.from(rawBase64, "base64");
    const smallBuf = await sharp(rawBuf)
      .rotate()
      .flatten({ background: "#111827" })
      .resize(maxDim, maxDim, { fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 82 })
      .toBuffer();
    if (smallBuf.length > 200) {
      return {
        inlineData: {
          mimeType: "image/jpeg",
          data: smallBuf.toString("base64"),
        },
      };
    }
  } catch {
    // Fall back to original payload if sharp fails
  }

  return { inlineData: { mimeType: rawMime, data: rawBase64 } };
}

const PRESET_TO_LAYOUT: Record<
  string,
  { p1X: number; p2X: number; engAction: string; defaultScene: string; videoHint: string }
> = {
  standing_together: {
    p1X: 0.34,
    p2X: 0.66,
    engAction: "standing side by side in a relaxed confident posture facing the camera",
    defaultScene:
      "modern minimalist sunlit architectural promenade, soft depth of field bokeh, natural golden daylight, empty background, no other people",
    videoHint: "يقف الشخصان معاً بابتسامة هادئة وحركة تنفس ونظرات طبيعية متناغمة",
  },
  handshake: {
    p1X: 0.36,
    p2X: 0.64,
    engAction: "turning slightly toward each other and exchanging a warm natural handshake",
    defaultScene:
      "upscale sunlit modern lobby lounge with warm ambient architecture, shallow depth of field, empty background, no other people",
    videoHint: "يتفاعل الشخصان بمصافحة وترحيب دافئ مع إيماءة رأس وابتسامة طبيعية",
  },
  talking: {
    p1X: 0.35,
    p2X: 0.65,
    engAction: "facing slightly toward each other engaged in natural lively conversation",
    defaultScene:
      "warm cozy outdoor European terrace during soft late afternoon light, blurred greenery bokeh, empty background, no other people",
    videoHint: "يتحاور الشخصان معاً بحيوية وتعبيرات وجه وإيماءات يد طبيعية متبادلة",
  },
  walking_together: {
    p1X: 0.35,
    p2X: 0.65,
    engAction: "walking smoothly side by side with coordinated natural stride",
    defaultScene:
      "scenic tree-lined city boulevard at golden hour with gentle lens bokeh, empty street background, no other people",
    videoHint: "يمشي الشخصان جنباً إلى جنب للأمام بخطوات طبيعية متناسقة مع إضاءة دافئة",
  },
  sitting_cafe: {
    p1X: 0.34,
    p2X: 0.66,
    engAction: "seated together comfortably at a cozy table conversing warmly",
    defaultScene:
      "intimate artisan coffee shop interior with warm amber tungsten lights and blurred wooden decor, empty cafe background, no other people",
    videoHint: "يجلس الشخصان في المقهى ويتبادلان الحديث والابتسامات بحركة هادئة طبيعية",
  },
  dramatic_duo: {
    p1X: 0.36,
    p2X: 0.64,
    engAction: "in dramatic cinematic hero dual-portrait framing with sculpted key and rim light",
    defaultScene:
      "moody cinematic studio backdrop with dramatic volumetric teal and amber rim light, shallow depth of field, empty space, no people",
    videoHint: "لقطة سينمائية مشتركة مع التفاتة واثقة وحركة إضاءة درامية ناعمة على الشخصين",
  },
};

const ARABIC_SCENE_KEYWORDS: Array<[RegExp, string]> = [
  [/مقهى|كافيه|قهوة/i, "cozy warm artisan cafe interior with ambient amber lighting and bokeh"],
  [/غروب|شمس/i, "scenic outdoor terrace at golden sunset with warm atmospheric rim glow"],
  [/بحر|شاطئ|ساحل/i, "scenic sandy coastal beach overlooking calm blue sea water at sunset"],
  [/نيل|نهر/i, "scenic riverside balcony overlooking calm shimmering water at twilight"],
  [/شارع|مدينة|كورنيش/i, "wide sunlit urban promenade boulevard with soft background bokeh"],
  [/حديقة|طبيعة|شجر/i, "lush tranquil botanical garden pathway with dappled sunlight bokeh"],
  [/ليل|ليلي|سهرة/i, "cinematic evening city lights with warm bokeh and moody atmosphere"],
  [/مكتب|اجتماع|شركة/i, "sleek contemporary executive office interior with soft daylight windows"],
  [/استوديو|ستوديو/i, "professional photography studio backdrop with soft sculpted key lighting"],
];

const ARABIC_POSE_PHRASES: Array<[RegExp, string]> = [
  [/يصافح|تصافح|مصافحة|يسلم على/i, "reaching out for a warm natural handshake greeting"],
  [/يبتسم|تبتسم|ابتسامة/i, "with a warm genuine natural smile"],
  [/ينظر للكاميرا|تنظر للكاميرا|ينظران للكاميرا/i, "looking directly toward the camera"],
  [/يتحدث|تتحدث|يتكلم|تتكلم|يحكي|تحكي|حوار/i, "speaking naturally with expressive gestures"],
  [/ينظر إلى|تنظر إلى|ينظران لبعضهما/i, "looking attentively toward each other"],
  [/يمشي|تمشي|يسير|تسير|يمشيان/i, "walking smoothly side by side"],
  [/يجلس|تجلس|جالس|جالسة|يجلسان/i, "seated comfortably with natural posture"],
  [/جانبية|جانبي/i, "in a sharp dramatic side-profile pose with confident gaze"],
  [/درامية|سينمائية/i, "with dramatic editorial lighting and confident heroic poise"],
  [/مكملة/i, "in a complementary poised stance with balanced dramatic lighting"],
  [/يقف|تقف|واقف|واقفة|يقفان|وقفة/i, "standing confidently in natural balanced posture"],
];

function translateArabicPhrase(text?: string, fallback?: string): string {
  const clean = (text || "").trim();
  if (!clean) return fallback || "";
  if (!/[\u0600-\u06FF]/.test(clean)) return clean;

  const matched: string[] = [];
  for (const [rx, eng] of ARABIC_POSE_PHRASES) {
    if (rx.test(clean) && !matched.includes(eng)) {
      matched.push(eng);
    }
  }
  return matched.length > 0 ? matched.join(", ") : fallback || clean;
}

function inferEnglishBackgroundPrompt(scenePrompt?: string, interactionPreset?: string): string {
  const raw = (scenePrompt || "").trim();
  const preset = PRESET_TO_LAYOUT[interactionPreset || ""] || PRESET_TO_LAYOUT.standing_together!;

  if (!raw) {
    return preset.defaultScene;
  }

  if (!/[\u0600-\u06FF]/.test(raw)) {
    return `${raw}, empty photographic scene without extra people, natural 35mm depth of field bokeh, balanced cinematic lighting`;
  }

  const matched: string[] = [];
  for (const [rx, desc] of ARABIC_SCENE_KEYWORDS) {
    if (rx.test(raw) && !matched.includes(desc)) {
      matched.push(desc);
    }
  }

  if (matched.length > 0) {
    return `${matched.join(", ")}, empty background without extra people, 35mm photorealistic depth of field`;
  }

  return `${preset.defaultScene}, ${raw}`;
}

export function requestsCustomOutfitChange(...texts: Array<string | undefined>): boolean {
  const combined = texts.filter(Boolean).join(" ").toLowerCase();
  if (!combined.trim()) return false;
  return /\b(wear(?:ing)?\s+(?:a\s+)?(?:suit|tuxedo|dress|jacket|coat|uniform|gown|hoodie)|change\s+(?:clothes|outfit|wardrobe|attire))\b|(?:تغيير|غي[ّي]?ر|بد[ّي]?ل|ارتد[يا]|يلبس|تلبس|لابس|لابسة)\s+(?:ال)?(?:ملابس|لبس|بدلة|فستان|جاكيت|معطف|قميص|طقم)/i.test(
    combined,
  );
}

export function buildFallbackCompositionPlan(params: {
  person1Pose?: string;
  person2Pose?: string;
  interactionPreset?: string;
  backgroundMode?: DualBgMode;
  scenePrompt?: string;
  strictIdentityLock?: boolean;
}): DualCompositionPlan {
  const preset =
    PRESET_TO_LAYOUT[params.interactionPreset || ""] || PRESET_TO_LAYOUT.standing_together!;
  const p1Raw = (params.person1Pose || "").trim();
  const p2Raw = (params.person2Pose || "").trim();
  const sceneRaw = (params.scenePrompt || "").trim();
  const bgMode: DualBgMode = params.backgroundMode || "custom";
  const strictLock = params.strictIdentityLock !== false;
  const allowOutfitChange = requestsCustomOutfitChange(p1Raw, p2Raw, sceneRaw);

  const p1Eng = translateArabicPhrase(p1Raw, "standing on the left looking naturally forward");
  const p2Eng = translateArabicPhrase(
    p2Raw,
    "standing on the right in a complementary natural pose",
  );
  const bgEng = inferEnglishBackgroundPrompt(sceneRaw, params.interactionPreset);
  const isWarm = /غروب|داف|مقه|شمس|نار|ذهبي|sunset|warm|golden|cafe/i.test(sceneRaw);
  const isCool = /ليل|بارد|زرق|بحر|مطر|نيون|night|cool|blue|beach|neon/i.test(sceneRaw);

  const videoParts = [
    p1Raw ? `الشخص الأول: ${p1Raw}` : "",
    p2Raw ? `الشخص الثاني: ${p2Raw}` : "",
    !p1Raw && !p2Raw ? preset.videoHint : "",
    sceneRaw ? `المكان: ${sceneRaw}` : "",
  ].filter(Boolean);

  const antiBeautifyLock =
    "CRITICAL ANTI-BEAUTIFICATION FACE LOCK: Preserve 100% identical facial features, eye shape and spacing, eyebrows, nose bridge and nostrils, lip shape, cheeks, chin, jawline, ears, hairline, and facial hair from Image 1 and Image 2 with zero beautification or facial alteration.";

  const assembleDualPrompts = (args: {
    p1Identity: string;
    p2Identity: string;
    p1Body: string;
    p2Body: string;
    bg1Exact: string;
    bg2Exact: string;
    p1PoseEng: string;
    p2PoseEng: string;
    customSceneEng: string;
  }) => {
    let resolvedBgDirective = `inside a cohesive realistic setting: ${args.customSceneEng || preset.defaultScene}`;
    if (bgMode === "from_image1") {
      resolvedBgDirective = sceneRaw
        ? `inside the EXACT original background of Image 1 (${args.bg1Exact}, with ${args.customSceneEng || sceneRaw}), keeping Image 1 backdrop colors, textures, and lighting unchanged`
        : `inside the EXACT original background of Image 1 (${args.bg1Exact}), extending Image 1 backdrop cleanly behind both subjects without inventing rooms, furniture, or new walls`;
    } else if (bgMode === "from_image2") {
      resolvedBgDirective = sceneRaw
        ? `inside the EXACT original background of Image 2 (${args.bg2Exact}, with ${args.customSceneEng || sceneRaw}), keeping Image 2 backdrop colors, textures, and lighting unchanged`
        : `inside the EXACT original background of Image 2 (${args.bg2Exact}), extending Image 2 backdrop cleanly behind both subjects without inventing rooms, furniture, or new walls`;
    }

    const outfitLock =
      strictLock && !allowOutfitChange
        ? `STRICT BODY & OUTFIT LOCK: Person 1 (from Image 1, left) MUST keep their exact body build and MUST wear their exact clothing from Image 1 (${args.p1Body}). Person 2 (from Image 2, right) MUST keep their exact body build and MUST wear their exact clothing from Image 2 (${args.p2Body}). FORBIDDEN: do NOT dress either person in suits, blazers, coats, or new clothes; do NOT slim, age-shift, or reshape their bodies.`
        : "";

    const multiPrompt = [
      `Combine BOTH exact subjects into ONE single unretouched realistic photograph together:`,
      `Person 1 (from Image 1, left): ${args.p1Identity}, ${args.p1Body}, ${args.p1PoseEng}.`,
      `Person 2 (from Image 2, right): ${args.p2Identity}, ${args.p2Body}, ${args.p2PoseEng}.`,
      `Interaction: ${preset.engAction}.`,
      `Background: ${resolvedBgDirective}.`,
      antiBeautifyLock,
      outfitLock,
      "True-to-life 35mm photography, natural ambient lighting and color match, realistic contact shadows, zero split-screen, zero collage borders.",
    ]
      .filter(Boolean)
      .join(" ");

    const kPrompt = [
      "Merge the person on the left half (from Image 1) and the person on the right half (from Image 2) into ONE single seamless unified photograph, removing any center seam completely.",
      `Left subject: ${args.p1Identity}, wearing ${args.p1Body}, ${args.p1PoseEng}.`,
      `Right subject: ${args.p2Identity}, wearing ${args.p2Body}, ${args.p2PoseEng}.`,
      `Both ${preset.engAction} together ${resolvedBgDirective}.`,
      antiBeautifyLock,
      outfitLock,
      "Natural camera exposure matching, no split screen.",
    ]
      .filter(Boolean)
      .join(" ");

    const dPrompt = [
      "Unretouched realistic dual photograph capturing both exact subjects together in one unified frame.",
      `Left: ${args.p1Identity}, wearing ${args.p1Body}, ${args.p1PoseEng}.`,
      `Right: ${args.p2Identity}, wearing ${args.p2Body}, ${args.p2PoseEng}.`,
      `Setting: ${resolvedBgDirective}.`,
      antiBeautifyLock,
      outfitLock,
      "Sharp focus on both faces, seamless realistic photography.",
    ]
      .filter(Boolean)
      .join(" ");

    return {
      multiImageDiffusionPrompt: multiPrompt,
      kontextDualPrompt: kPrompt,
      dreamoPrompt: dPrompt,
    };
  };

  const fallbackPrompts = assembleDualPrompts({
    p1Identity:
      "the exact person from Image 1 preserving original gender, hair, and facial geometry",
    p2Identity:
      "the exact person from Image 2 preserving original gender, hair, and facial geometry",
    p1Body: "exact original body build, skin tone, and clothing from Image 1",
    p2Body: "exact original body build, skin tone, and clothing from Image 2",
    bg1Exact: "exact original background environment and color palette of Image 1",
    bg2Exact: "exact original background environment and color palette of Image 2",
    p1PoseEng: p1Eng,
    p2PoseEng: p2Eng,
    customSceneEng: bgEng,
  });

  return {
    flipPerson1: false,
    flipPerson2: false,
    person1ScaleAdjust: 1.0,
    person2ScaleAdjust: 1.0,
    person1XRatio: preset.p1X,
    person2XRatio: preset.p2X,
    brightnessAdjust: 1.0,
    saturationAdjust: 1.02,
    warmthTint: isWarm ? "warm" : isCool ? "cool" : "neutral",
    person1ArchetypeAr: "رجل",
    person2ArchetypeAr: "امرأة",
    person1Identity:
      "first subject preserving exact gender, hairline, and original facial geometry",
    person2Identity:
      "second subject preserving exact gender, hairline, and original facial geometry",
    person1BodyAndOutfit: "exact original body build, skin tone, and clothing from Image 1",
    person2BodyAndOutfit: "exact original body build, skin tone, and clothing from Image 2",
    background1Exact: "exact original background environment and color palette of Image 1",
    background2Exact: "exact original background environment and color palette of Image 2",
    backgroundPrompt: bgEng,
    multiImageDiffusionPrompt: fallbackPrompts.multiImageDiffusionPrompt,
    kontextDualPrompt: fallbackPrompts.kontextDualPrompt,
    dreamoPrompt: fallbackPrompts.dreamoPrompt,
    suggestedVideoPrompt: videoParts.join(" — "),
    engineNotes: "Deterministic Gemini-compatible spatial plan",
  };
}

function normalizeArchetypeAr(raw: unknown): CharacterArchetypeAr {
  const s = String(raw || "").trim();
  if (s.includes("طفلة")) return "طفلة";
  if (s.includes("طفل")) return "طفل";
  if (s.includes("فتاة") || s.includes("بنت")) return "فتاة";
  if (s.includes("امرأة") || s.includes("سيدة") || s.includes("امراه")) return "امرأة";
  if (s.includes("شاب")) return "شاب";
  return "رجل";
}

export async function analyzeDualSceneWithGemini(params: {
  image1DataUrl: string;
  image2DataUrl: string;
  person1Pose?: string;
  person2Pose?: string;
  interactionPreset?: string;
  backgroundMode?: DualBgMode;
  scenePrompt?: string;
  strictIdentityLock?: boolean;
}): Promise<DualCompositionPlan> {
  const fallback = buildFallbackCompositionPlan(params);
  const apiKey = process.env["GEMINI_API_KEY"] || process.env["GOOGLE_API_KEY"];
  if (!apiKey) return fallback;

  const [part1, part2] = await Promise.all([
    shrinkDataUrlForVision(params.image1DataUrl, 512),
    shrinkDataUrlForVision(params.image2DataUrl, 512),
  ]);
  if (!part1 || !part2) return fallback;

  const bgMode: DualBgMode = params.backgroundMode || "custom";
  const strictLock = params.strictIdentityLock !== false;
  const allowOutfitChange = requestsCustomOutfitChange(
    params.person1Pose,
    params.person2Pose,
    params.scenePrompt,
  );
  const preset =
    PRESET_TO_LAYOUT[params.interactionPreset || ""] || PRESET_TO_LAYOUT.standing_together!;

  const prompt = `Inspect Image 1 (Person 1) and Image 2 (Person 2) visually.
Identify each character accurately (adult man vs adult woman vs young woman vs young man vs child) and extract concise factual attributes for precision photo composition.

User inputs:
- Person 1 pose hint: "${params.person1Pose || "natural standing posture"}"
- Person 2 pose hint: "${params.person2Pose || "natural standing posture"}"
- Custom scene hint: "${params.scenePrompt || ""}"

Return compact JSON with:
1. person1ArchetypeAr: Choose exact Arabic label for Image 1: one of "رجل", "امرأة", "فتاة", "شاب", "طفل", "طفلة".
2. person2ArchetypeAr: Choose exact Arabic label for Image 2: one of "رجل", "امرأة", "فتاة", "شاب", "طفل", "طفلة".
3. person1Identity: Concise English identity with EXACT gender/age bracket (e.g., "adult Middle Eastern man in his late 30s"), face shape (round/oval/square/full cheeks), eye/eyebrow shape, nose width, lip shape, hair color/style & hairline, facial hair (clean-shaven vs stubble vs beard), and skin tone.
4. person2Identity: Same detailed English identity for Image 2.
5. person1BodyAndOutfit: Exact body build (e.g., "medium-stocky build", "slim build") + exact visible clothing & colors/patterns (e.g., "pale grey-blue subtle plaid collared button-up shirt open at collar") in Image 1.
6. person2BodyAndOutfit: Exact body build + exact visible clothing, hats, earrings, colors/patterns in Image 2.
7. background1Exact: Brief English description of ONLY Image 1's background (no person).
8. background2Exact: Brief English description of ONLY Image 2's background (no person).
9. person1PoseEng: Clean natural English pose phrase matching Person 1 hint.
10. person2PoseEng: Clean natural English pose phrase matching Person 2 hint.
11. sceneEng: Brief empty background English description matching Custom scene hint (or best neutral backdrop).
12. flipPerson1, flipPerson2, person1ScaleAdjust (0.88..1.12), person2ScaleAdjust (0.88..1.12), warmthTint ("warm"|"cool"|"neutral"), suggestedVideoPrompt (Arabic motion prompt <= 140 chars).`;

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      timeout: 26000,
      headers: { "User-Agent": "aistudio-build" },
    },
  });

  const candidateModels = filterAvailableGeminiModels([
    "gemini-3.1-flash-lite",
    "gemini-4-hydrogen",
  ] as const);
  for (const model of candidateModels) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await ai.models.generateContent({
          model,
          contents: {
            parts: [part1, part2, { text: prompt }],
          },
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                person1ArchetypeAr: { type: Type.STRING },
                person2ArchetypeAr: { type: Type.STRING },
                person1Identity: { type: Type.STRING },
                person2Identity: { type: Type.STRING },
                person1BodyAndOutfit: { type: Type.STRING },
                person2BodyAndOutfit: { type: Type.STRING },
                background1Exact: { type: Type.STRING },
                background2Exact: { type: Type.STRING },
                person1PoseEng: { type: Type.STRING },
                person2PoseEng: { type: Type.STRING },
                sceneEng: { type: Type.STRING },
                flipPerson1: { type: Type.BOOLEAN },
                flipPerson2: { type: Type.BOOLEAN },
                person1ScaleAdjust: { type: Type.NUMBER },
                person2ScaleAdjust: { type: Type.NUMBER },
                warmthTint: { type: Type.STRING },
                suggestedVideoPrompt: { type: Type.STRING },
              },
              required: [
                "person1ArchetypeAr",
                "person2ArchetypeAr",
                "person1Identity",
                "person2Identity",
                "person1BodyAndOutfit",
                "person2BodyAndOutfit",
                "background1Exact",
                "background2Exact",
                "person1PoseEng",
                "person2PoseEng",
                "sceneEng",
                "suggestedVideoPrompt",
              ],
            },
          },
        });

        const raw = (res.text || "").trim();
        if (!raw) continue;
        const parsed = JSON.parse(raw) as {
          person1ArchetypeAr?: string;
          person2ArchetypeAr?: string;
          person1Identity?: string;
          person2Identity?: string;
          person1BodyAndOutfit?: string;
          person2BodyAndOutfit?: string;
          background1Exact?: string;
          background2Exact?: string;
          person1PoseEng?: string;
          person2PoseEng?: string;
          sceneEng?: string;
          flipPerson1?: boolean;
          flipPerson2?: boolean;
          person1ScaleAdjust?: number;
          person2ScaleAdjust?: number;
          warmthTint?: string;
          suggestedVideoPrompt?: string;
        };

        const clamp = (n: unknown, min: number, max: number, def: number) =>
          typeof n === "number" && Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def;

        const p1Arch = normalizeArchetypeAr(parsed.person1ArchetypeAr);
        const p2Arch = normalizeArchetypeAr(parsed.person2ArchetypeAr);
        const p1Id = parsed.person1Identity?.trim() || fallback.person1Identity;
        const p2Id = parsed.person2Identity?.trim() || fallback.person2Identity;
        const p1Body = parsed.person1BodyAndOutfit?.trim() || fallback.person1BodyAndOutfit;
        const p2Body = parsed.person2BodyAndOutfit?.trim() || fallback.person2BodyAndOutfit;
        const bg1Exact = parsed.background1Exact?.trim() || fallback.background1Exact;
        const bg2Exact = parsed.background2Exact?.trim() || fallback.background2Exact;
        const p1PoseEng = parsed.person1PoseEng?.trim() || "standing naturally facing camera";
        const p2PoseEng = parsed.person2PoseEng?.trim() || "standing naturally beside companion";
        const sceneEng = parsed.sceneEng?.trim() || fallback.backgroundPrompt;

        let resolvedBgDirective = `inside ${sceneEng}`;
        if (bgMode === "from_image1") {
          resolvedBgDirective = `inside the EXACT original background of Image 1 (${bg1Exact}), seamlessly extending the exact backdrop color, lighting, and textures without inventing new rooms or walls`;
        } else if (bgMode === "from_image2") {
          resolvedBgDirective = `inside the EXACT original background of Image 2 (${bg2Exact}), seamlessly extending the exact backdrop color, lighting, and textures without inventing new rooms or walls`;
        }

        const outfitLock =
          strictLock && !allowOutfitChange
            ? `STRICT BODY & OUTFIT LOCK: Person 1 (from Image 1, left) MUST keep their exact body weight/build and MUST wear ONLY ${p1Body}. Person 2 (from Image 2, right) MUST keep their exact body weight/build and MUST wear ONLY ${p2Body}. FORBIDDEN: do NOT dress either person in suits, blazers, jackets, or different clothes; do NOT slim or alter body proportions.`
            : "";

        const faceLockClause =
          "CRITICAL 1:1 FACE LOCK: Preserve 100% identical eye shape and spacing, eyebrows, nose bridge/width, lip contour, cheeks, chin, jawline, hairline, facial hair (no invented beard), and natural skin tone from Image 1 and Image 2 with ZERO beautification.";

        const multiImageDiffusionPrompt = [
          "Combine BOTH exact real people from Image 1 (left) and Image 2 (right) into ONE single unretouched real-life photograph together.",
          `Subject 1 (from Image 1, left): ${p1Id}, ${p1Body}, ${p1PoseEng}.`,
          `Subject 2 (from Image 2, right): ${p2Id}, ${p2Body}, ${p2PoseEng}.`,
          `Interaction: ${preset.engAction}.`,
          `Background: ${resolvedBgDirective}.`,
          faceLockClause,
          outfitLock,
          "Natural 35mm candid camera realism, matched ambient exposure, realistic contact shadows, zero split-screen collage borders.",
        ]
          .filter(Boolean)
          .join(" ");

        const kontextDualPrompt = [
          "Merge the person on the left half (from Image 1) and the person on the right half (from Image 2) into ONE single seamless unified photograph, removing the center seam completely.",
          `Left subject: ${p1Id}, wearing ${p1Body}, ${p1PoseEng}.`,
          `Right subject: ${p2Id}, wearing ${p2Body}, ${p2PoseEng}.`,
          `Both ${preset.engAction} ${resolvedBgDirective}.`,
          faceLockClause,
          outfitLock,
          "Natural camera exposure matching, zero split screen.",
        ]
          .filter(Boolean)
          .join(" ");

        const dreamoPrompt = [
          "Unretouched realistic dual photograph capturing both exact subjects together in one unified frame.",
          `Left: ${p1Id}, wearing ${p1Body}, ${p1PoseEng}.`,
          `Right: ${p2Id}, wearing ${p2Body}, ${p2PoseEng}.`,
          `Background: ${resolvedBgDirective}.`,
          faceLockClause,
          outfitLock,
          "Sharp focus on both faces, seamless photography.",
        ]
          .filter(Boolean)
          .join(" ");

        return {
          flipPerson1: Boolean(parsed.flipPerson1),
          flipPerson2: Boolean(parsed.flipPerson2),
          person1ScaleAdjust: clamp(parsed.person1ScaleAdjust, 0.85, 1.15, 1.0),
          person2ScaleAdjust: clamp(parsed.person2ScaleAdjust, 0.85, 1.15, 1.0),
          person1XRatio: fallback.person1XRatio,
          person2XRatio: fallback.person2XRatio,
          brightnessAdjust: 1.0,
          saturationAdjust: 1.02,
          warmthTint:
            parsed.warmthTint === "warm" || parsed.warmthTint === "cool"
              ? parsed.warmthTint
              : "neutral",
          person1ArchetypeAr: p1Arch,
          person2ArchetypeAr: p2Arch,
          person1Identity: p1Id,
          person2Identity: p2Id,
          person1BodyAndOutfit: p1Body,
          person2BodyAndOutfit: p2Body,
          background1Exact: bg1Exact,
          background2Exact: bg2Exact,
          backgroundPrompt: sceneEng,
          multiImageDiffusionPrompt,
          kontextDualPrompt,
          dreamoPrompt,
          suggestedVideoPrompt:
            parsed.suggestedVideoPrompt?.trim() || fallback.suggestedVideoPrompt,
          engineNotes: `Gemini Vision (${model})`,
        };
      } catch (err: unknown) {
        markGeminiModelFailure(model, err);
        console.info(
          `[DualVision] ${model} attempt ${attempt + 1} skipped (${formatGeminiCompactNote(err)}).`,
        );
        if (
          isGeminiTimeoutOrTransientError(err) &&
          attempt === 0 &&
          !isGeminiModelCoolingDown(model)
        ) {
          await new Promise((r) => setTimeout(r, 300));
          continue;
        }
        break;
      }
    }
  }

  return fallback;
}

/**
 * Single-Image Character & Prompt Recognizer:
 * Detects whether the uploaded photo shows a man / woman / girl / young man / child,
 * extracts visual identity & outfit & background facts, and builds exact prompt specifications automatically.
 */
export async function analyzeSingleCharacterFromImage(
  imageDataUrl: string,
): Promise<CharacterPromptProfile> {
  const defaultProfile: CharacterPromptProfile = {
    archetypeAr: "رجل",
    archetypeEn: "adult person",
    identitySummaryEn: "preserving exact natural facial features, eyes, nose, lips, and hairline",
    identitySummaryAr: "شخص بملامحه الطبيعية الأصلية",
    bodyAndOutfitEn: "original attire and natural body build from source photo",
    backgroundEn: "original photo backdrop",
    suggestedPoseAr: "وقفة ثقة طبيعية مع نظرة واضحة نحو الكاميرا",
    autoPromptEn:
      "Unretouched realistic photograph preserving the exact person, identical face, natural outfit, and authentic lighting",
    detectedBy: "Fallback",
  };

  const apiKey = process.env["GEMINI_API_KEY"] || process.env["GOOGLE_API_KEY"];
  if (!apiKey) return defaultProfile;

  const imgPart = await shrinkDataUrlForVision(imageDataUrl, 512);
  if (!imgPart) return defaultProfile;

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { timeout: 18000, headers: { "User-Agent": "aistudio-build" } },
  });

  const prompt = `Inspect the person in this photo carefully.
Determine exact character category and build exact prompt specifications:
- archetypeAr: Pick exact Arabic label from ONLY: "رجل", "امرأة", "فتاة", "شاب", "طفل", "طفلة".
  (Use "رجل" for adult man 28+, "شاب" for young man ~15-27, "امرأة" for adult woman 28+, "فتاة" for young woman/teen girl ~13-27, "طفل"/"طفلة" for child).
- archetypeEn: Concise English category + approximate age (e.g., "adult Middle Eastern man in his late 30s", "young woman in her 20s").
- identitySummaryAr: Crisp 1-line Arabic summary of character + outfit/style (max 70 chars, e.g. "رجل في الثلاثينات · قميص كاروهات فاتح حليق الذقن").
- identitySummaryEn: Exact English facial traits (face shape, eyes, eyebrows, nose, lips, hairline, facial hair, skin tone).
- bodyAndOutfitEn: Exact body build + exact visible garments, hat, jewelry, colors & patterns.
- backgroundEn: Brief English description of the background only.
- suggestedPoseAr: Natural Arabic pose suggestion fitting this character's expression & posture (under 80 chars).
- autoPromptEn: Ready-to-use English prompt preserving 100% of this person's identity, outfit, and expression.`;

  for (const model of filterAvailableGeminiModels([
    "gemini-3.1-flash-lite",
    "gemini-4-hydrogen",
  ] as const)) {
    try {
      const res = await ai.models.generateContent({
        model,
        contents: { parts: [imgPart, { text: prompt }] },
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              archetypeAr: { type: Type.STRING },
              archetypeEn: { type: Type.STRING },
              identitySummaryAr: { type: Type.STRING },
              identitySummaryEn: { type: Type.STRING },
              bodyAndOutfitEn: { type: Type.STRING },
              backgroundEn: { type: Type.STRING },
              suggestedPoseAr: { type: Type.STRING },
              autoPromptEn: { type: Type.STRING },
            },
            required: [
              "archetypeAr",
              "archetypeEn",
              "identitySummaryAr",
              "identitySummaryEn",
              "bodyAndOutfitEn",
              "backgroundEn",
              "suggestedPoseAr",
              "autoPromptEn",
            ],
          },
        },
      });
      const raw = (res.text || "").trim();
      if (!raw) continue;
      const parsed = JSON.parse(raw) as Partial<CharacterPromptProfile>;
      const archAr = normalizeArchetypeAr(parsed.archetypeAr);
      const idEn = parsed.identitySummaryEn?.trim() || defaultProfile.identitySummaryEn;
      const bodyEn = parsed.bodyAndOutfitEn?.trim() || defaultProfile.bodyAndOutfitEn;
      const bgEn = parsed.backgroundEn?.trim() || defaultProfile.backgroundEn;
      const autoEn =
        parsed.autoPromptEn?.trim() ||
        `Unretouched realistic 35mm photograph of ${parsed.archetypeEn?.trim() || archAr}, ${idEn}, wearing ${bodyEn}, setting: ${bgEn}, preserving 100% identical facial features and clothing.`;
      return {
        archetypeAr: archAr,
        archetypeEn: parsed.archetypeEn?.trim() || defaultProfile.archetypeEn,
        identitySummaryAr: parsed.identitySummaryAr?.trim() || `${archAr} بملامح محددة`,
        identitySummaryEn: idEn,
        bodyAndOutfitEn: bodyEn,
        backgroundEn: bgEn,
        suggestedPoseAr: parsed.suggestedPoseAr?.trim() || defaultProfile.suggestedPoseAr,
        autoPromptEn: autoEn,
        detectedBy: `Gemini Vision (${model})`,
      };
    } catch (err) {
      markGeminiModelFailure(model, err);
      console.info(
        `[CharacterAnalyze] ${model} skipped (${formatGeminiCompactNote(err)}); trying next.`,
      );
    }
  }

  return defaultProfile;
}

/**
 * Gemini Vision Identity & Gender Audit Gate:
 * Compares (Ref1, Ref2) against Generated Candidate so wrong-gender or completely hallucinated strangers are rejected automatically.
 */
export async function verifyDualResultWithGemini(params: {
  image1DataUrl: string;
  image2DataUrl: string;
  resultDataUrl: string;
}): Promise<{ passed: boolean; reason: string }> {
  const apiKey = process.env["GEMINI_API_KEY"] || process.env["GOOGLE_API_KEY"];
  if (!apiKey) return { passed: true, reason: "no-key-skip" };

  const [p1, p2, resPart] = await Promise.all([
    shrinkDataUrlForVision(params.image1DataUrl, 448),
    shrinkDataUrlForVision(params.image2DataUrl, 448),
    shrinkDataUrlForVision(params.resultDataUrl, 448),
  ]);
  if (!p1 || !p2 || !resPart) return { passed: true, reason: "skip-invalid-dataurl" };

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { timeout: 14000, headers: { "User-Agent": "aistudio-build" } },
  });

  const auditPrompt = `You are a strict AI Identity & Quality Verification Gate.
Compare:
- Image A: Original Reference Person 1
- Image B: Original Reference Person 2
- Image C: Generated Merged Output

Reject (passed: false) ONLY if there is a severe identity failure:
1. Wrong GENDER for either person (e.g., Reference is a man, Output shows a woman, or vice versa).
2. Output has fewer than 2 people, or is clearly a split-screen collage / vertical seam line dividing two unblended squares.
3. Faces are completely unrelated strangers bearing zero resemblance to Image A and Image B.

Return JSON: { "passed": boolean, "reason": string }.`;

  if (isGeminiModelCoolingDown("gemini-3.1-flash-lite")) {
    return { passed: true, reason: "cooldown-skip" };
  }

  try {
    const res = await ai.models.generateContent({
      model: "gemini-3.1-flash-lite",
      contents: { parts: [p1, p2, resPart, { text: auditPrompt }] },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            passed: { type: Type.BOOLEAN },
            reason: { type: Type.STRING },
          },
        },
      },
    });
    const raw = (res.text || "").trim();
    if (!raw) return { passed: true, reason: "empty-audit" };
    const parsed = JSON.parse(raw) as { passed?: boolean; reason?: string };
    return {
      passed: parsed.passed !== false,
      reason: String(parsed.reason || "ok"),
    };
  } catch (err) {
    markGeminiModelFailure("gemini-3.1-flash-lite", err);
    return { passed: true, reason: "audit-timeout-skip" };
  }
}

export function computeIsolatedHeadCropRegions(
  imgWidth: number,
  imgHeight: number,
  rawP1: NormalizedFaceBox,
  rawP2: NormalizedFaceBox,
): {
  crop1: {
    left: number;
    top: number;
    width: number;
    height: number;
    faceCxRatio: number;
    faceCyRatio: number;
  };
  crop2: {
    left: number;
    top: number;
    width: number;
    height: number;
    faceCxRatio: number;
    faceCyRatio: number;
  };
} {
  const clampBox = (b: NormalizedFaceBox, fallback: NormalizedFaceBox): NormalizedFaceBox => {
    const xmin = Number.isFinite(b.xmin) ? Math.max(0, Math.min(0.9, b.xmin)) : fallback.xmin;
    const ymin = Number.isFinite(b.ymin) ? Math.max(0, Math.min(0.9, b.ymin)) : fallback.ymin;
    const xmax = Number.isFinite(b.xmax)
      ? Math.max(xmin + 0.08, Math.min(1, b.xmax))
      : fallback.xmax;
    const ymax = Number.isFinite(b.ymax)
      ? Math.max(ymin + 0.08, Math.min(1, b.ymax))
      : fallback.ymax;
    return { xmin, ymin, xmax, ymax };
  };

  const b1 = clampBox(rawP1, { xmin: 0.14, ymin: 0.08, xmax: 0.42, ymax: 0.42 });
  const b2 = clampBox(rawP2, { xmin: 0.56, ymin: 0.08, xmax: 0.86, ymax: 0.42 });

  const c1x = ((b1.xmin + b1.xmax) / 2) * imgWidth;
  const c1y = ((b1.ymin + b1.ymax) / 2) * imgHeight;
  const fw1 = (b1.xmax - b1.xmin) * imgWidth;
  const fh1 = (b1.ymax - b1.ymin) * imgHeight;

  const c2x = ((b2.xmin + b2.xmax) / 2) * imgWidth;
  const c2y = ((b2.ymin + b2.ymax) / 2) * imgHeight;
  const fw2 = (b2.xmax - b2.xmin) * imgWidth;
  const fh2 = (b2.ymax - b2.ymin) * imgHeight;

  const midX = Math.round((c1x + c2x) / 2);
  const gapMargin = Math.max(4, Math.round(imgWidth * 0.015));
  const p1IsLeft = c1x <= c2x;

  const buildCropFor = (
    cx: number,
    cy: number,
    fw: number,
    fh: number,
    isLeft: boolean,
  ): {
    left: number;
    top: number;
    width: number;
    height: number;
    faceCxRatio: number;
    faceCyRatio: number;
  } => {
    const padX = Math.max(fw * 1.1, imgWidth * 0.15);
    const padTop = Math.max(fh * 1.0, imgHeight * 0.1);
    const padBot = Math.max(fh * 1.35, imgHeight * 0.16);

    const minBoundX = isLeft ? 0 : Math.min(imgWidth - 80, midX + gapMargin);
    const maxBoundX = isLeft ? Math.max(80, midX - gapMargin) : imgWidth;

    const left = Math.max(minBoundX, Math.round(cx - padX));
    const right = Math.min(maxBoundX, Math.round(cx + padX));
    const finalLeft = Math.min(left, Math.max(minBoundX, right - 64));
    const cropW = Math.max(64, right - finalLeft);

    const top = Math.max(0, Math.round(cy - padTop));
    const bottom = Math.min(imgHeight, Math.round(cy + padBot));
    const cropH = Math.max(64, bottom - top);

    const faceCxRatio = Math.max(0.25, Math.min(0.75, (cx - finalLeft) / cropW));
    const faceCyRatio = Math.max(0.25, Math.min(0.75, (cy - top) / cropH));

    return { left: finalLeft, top, width: cropW, height: cropH, faceCxRatio, faceCyRatio };
  };

  return {
    crop1: buildCropFor(c1x, c1y, fw1, fh1, p1IsLeft),
    crop2: buildCropFor(c2x, c2y, fw2, fh2, !p1IsLeft),
  };
}

/**
 * Gemini Vision Face Region Locator:
 * Identifies the exact normalized bounding boxes of Person 1 (from Image 1) and Person 2 (from Image 2)
 * inside the generated Stage-1 merged photo so InsightFace swaps each subject's exact face safely without overlap.
 */
export async function locateDualFacesWithGemini(params: {
  image1DataUrl: string;
  image2DataUrl: string;
  mergedDataUrl: string;
}): Promise<DualFaceRegions> {
  const fallback: DualFaceRegions = {
    person1Box: { xmin: 0.14, ymin: 0.08, xmax: 0.42, ymax: 0.42 },
    person2Box: { xmin: 0.56, ymin: 0.08, xmax: 0.86, ymax: 0.42 },
    source: "spatial-fallback",
  };

  const apiKey = process.env["GEMINI_API_KEY"] || process.env["GOOGLE_API_KEY"];
  if (!apiKey) return fallback;

  const [p1, p2, merged] = await Promise.all([
    shrinkDataUrlForVision(params.image1DataUrl, 448),
    shrinkDataUrlForVision(params.image2DataUrl, 448),
    shrinkDataUrlForVision(params.mergedDataUrl, 512),
  ]);
  if (!p1 || !p2 || !merged) return fallback;

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { timeout: 14000, headers: { "User-Agent": "aistudio-build" } },
  });

  const locatorPrompt = `Locate the TWO human faces in Image 3 (the merged scene):
- Compare Image 3 against Image 1 (Person 1) and Image 2 (Person 2).
- Return the normalized tight face bounding boxes (0.0 to 1.0 coordinates: xmin, ymin, xmax, ymax covering forehead-to-chin and ear-to-ear) inside Image 3:
  * person1Face: the face in Image 3 corresponding to Person 1 (Image 1).
  * person2Face: the face in Image 3 corresponding to Person 2 (Image 2).`;

  if (isGeminiModelCoolingDown("gemini-3.1-flash-lite")) {
    return fallback;
  }

  try {
    const res = await ai.models.generateContent({
      model: "gemini-3.1-flash-lite",
      contents: { parts: [p1, p2, merged, { text: locatorPrompt }] },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            person1Face: {
              type: Type.OBJECT,
              properties: {
                xmin: { type: Type.NUMBER },
                ymin: { type: Type.NUMBER },
                xmax: { type: Type.NUMBER },
                ymax: { type: Type.NUMBER },
              },
            },
            person2Face: {
              type: Type.OBJECT,
              properties: {
                xmin: { type: Type.NUMBER },
                ymin: { type: Type.NUMBER },
                xmax: { type: Type.NUMBER },
                ymax: { type: Type.NUMBER },
              },
            },
          },
        },
      },
    });
    const raw = (res.text || "").trim();
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as {
      person1Face?: Partial<NormalizedFaceBox>;
      person2Face?: Partial<NormalizedFaceBox>;
    };
    const valid = (box?: Partial<NormalizedFaceBox>): box is NormalizedFaceBox =>
      Boolean(
        box &&
        typeof box.xmin === "number" &&
        typeof box.ymin === "number" &&
        typeof box.xmax === "number" &&
        typeof box.ymax === "number" &&
        box.xmax > box.xmin &&
        box.ymax > box.ymin,
      );

    if (valid(parsed.person1Face) && valid(parsed.person2Face)) {
      return {
        person1Box: parsed.person1Face,
        person2Box: parsed.person2Face,
        source: "gemini-vision",
      };
    }
    return fallback;
  } catch (err) {
    markGeminiModelFailure("gemini-3.1-flash-lite", err);
    return fallback;
  }
}

/**
 * Verifies that an extracted cutout genuinely isolated the subject rather than
 * returning an intact rectangle or blank mask (fixes bedroom-box collage failures).
 */
async function hasUsableAlphaChannel(pngBuf: Buffer): Promise<boolean> {
  try {
    const { data, info } = await sharp(pngBuf)
      .ensureAlpha()
      .resize(96, 96, { fit: "inside" })
      .raw()
      .toBuffer({ resolveWithObject: true });

    const w = info.width;
    const h = info.height;
    const total = w * h;
    if (total === 0) return false;

    let transparentCount = 0;
    let opaqueCount = 0;

    for (let i = 0; i < total; i++) {
      const alpha = data[i * 4 + 3] ?? 255;
      if (alpha < 30) transparentCount++;
      else if (alpha > 200) opaqueCount++;
    }

    const transparentRatio = transparentCount / total;
    const opaqueRatio = opaqueCount / total;
    if (transparentRatio < 0.16 || opaqueRatio < 0.08) {
      return false;
    }

    // Check top-left and top-right corners; if both corners are solid opaque, segmentation kept the wall/background
    const alphaAt = (x: number, y: number) => data[(y * w + x) * 4 + 3] ?? 255;
    const cornersOpaque =
      alphaAt(1, 1) > 200 &&
      alphaAt(w - 2, 1) > 200 &&
      alphaAt(1, h - 2) > 200 &&
      alphaAt(w - 2, h - 2) > 200;

    return !cornersOpaque;
  } catch {
    return false;
  }
}

async function callPublicGradioCutout(
  spaceUrl: string,
  endpoint: string,
  imgBuf: Buffer,
  token?: string,
  timeoutMs = 26000,
): Promise<Buffer | null> {
  try {
    const authHeaders: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
    const fd = new FormData();
    fd.append("files", new Blob([new Uint8Array(imgBuf)], { type: "image/png" }), "subject.png");

    const upRes = await fetch(`${spaceUrl}/gradio_api/upload`, {
      method: "POST",
      signal: AbortSignal.timeout(12000),
      headers: authHeaders,
      body: fd,
    });
    if (!upRes.ok) return null;
    const upData = await upRes.json();
    const filePath = Array.isArray(upData) ? upData[0] : null;
    if (!filePath) return null;

    const callRes = await fetch(`${spaceUrl}/gradio_api/call${endpoint}`, {
      method: "POST",
      signal: AbortSignal.timeout(12000),
      headers: { "Content-Type": "application/json", ...authHeaders },
      body: JSON.stringify({
        data: [{ path: filePath, meta: { _type: "gradio.FileData" } }],
      }),
    });
    if (!callRes.ok) return null;
    const { event_id } = (await callRes.json()) as { event_id?: string };
    if (!event_id) return null;

    const sseRes = await fetch(`${spaceUrl}/gradio_api/call${endpoint}/${event_id}`, {
      signal: AbortSignal.timeout(timeoutMs),
      headers: authHeaders,
    });
    if (!sseRes.ok) return null;
    const sseText = await sseRes.text();

    let resultUrl = "";
    for (const line of sseText.split("\n")) {
      if (!line.startsWith("data:")) continue;
      const raw = line.slice(5).trim();
      if (!raw || raw === "null") continue;
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed[0]) {
          // Handle both direct FileData and Slider tuple [cutout, original]
          const first = Array.isArray(parsed[0]) ? parsed[0][0] : parsed[0];
          if (first && typeof first === "object") {
            const obj = first as { url?: string; path?: string };
            resultUrl = obj.url || (obj.path ? `${spaceUrl}/gradio_api/file=${obj.path}` : "");
          }
        }
      } catch {
        // ignore partial line
      }
    }

    if (!resultUrl) return null;
    const imgRes = await fetch(resultUrl, {
      signal: AbortSignal.timeout(12000),
      headers: authHeaders,
    });
    if (!imgRes.ok) return null;
    const outBuf = Buffer.from(await imgRes.arrayBuffer());
    const pngOut = await sharp(outBuf).ensureAlpha().png().toBuffer();
    if (await hasUsableAlphaChannel(pngOut)) {
      return pngOut;
    }
    return null;
  } catch {
    return null;
  }
}

export async function createSoftFeatheredFallbackCutout(imgBuf: Buffer): Promise<Buffer> {
  const resized = await sharp(imgBuf)
    .rotate()
    .resize(720, 900, { fit: "inside", withoutEnlargement: true })
    .ensureAlpha()
    .png()
    .toBuffer({ resolveWithObject: true });

  const w = resized.info.width || 600;
  const h = resized.info.height || 750;
  const maskSvg = `<svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <radialGradient id="fgMask" cx="50%" cy="46%" r="50%">
        <stop offset="52%" stop-color="white" stop-opacity="1"/>
        <stop offset="82%" stop-color="white" stop-opacity="0.65"/>
        <stop offset="100%" stop-color="white" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect x="0" y="0" width="${w}" height="${h}" fill="url(#fgMask)"/>
  </svg>`;

  return sharp(resized.data)
    .composite([{ input: Buffer.from(maskSvg), blend: "dest-in" }])
    .png()
    .toBuffer();
}

async function extractSubjectCutout(
  imgBuf: Buffer,
  hfToken?: string,
): Promise<{ buffer: Buffer; method: string }> {
  // Without an HF token, BRIA RMBG-1.4 runs on CPU without ZeroGPU quota exhaustion
  if (!hfToken) {
    const rmbg1 = await callPublicGradioCutout(
      "https://briaai-bria-rmbg-1-4.hf.space",
      "/run",
      imgBuf,
    );
    if (rmbg1) {
      return { buffer: rmbg1, method: "BRIA-RMBG" };
    }
  }

  // 1. BRIA RMBG-2.0 (highest-precision foreground isolation)
  const rmbg2 = await callPublicGradioCutout(
    "https://briaai-bria-rmbg-2-0.hf.space",
    "/image",
    imgBuf,
    hfToken,
  );
  if (rmbg2) {
    return { buffer: rmbg2, method: "RMBG-2.0" };
  }

  // 2. BiRefNet high-resolution segmentation
  const biref = await callPublicGradioCutout(
    "https://not-lain-background-removal.hf.space",
    "/image",
    imgBuf,
    hfToken,
  );
  if (biref) {
    return { buffer: biref, method: "BiRefNet" };
  }

  // 3. BRIA RMBG-1.4 public segmentation (must pass strict corner/alpha gate!)
  const rmbg1 = await callPublicGradioCutout(
    "https://briaai-bria-rmbg-1-4.hf.space",
    "/run",
    imgBuf,
    hfToken,
  );
  if (rmbg1) {
    return { buffer: rmbg1, method: "BRIA-RMBG" };
  }

  // 4. Clean feathered portrait fallback (rejects jagged bedroom boxes)
  const feathered = await createSoftFeatheredFallbackCutout(imgBuf);
  return { buffer: feathered, method: "SoftPortraitBlend" };
}

async function fetchPollinationsBackground(
  prompt: string,
  width: number,
  height: number,
): Promise<Buffer | null> {
  try {
    const seed = Math.floor(Math.random() * 1000000);
    const headers: Record<string, string> = { Accept: "image/jpeg,image/png,image/*" };
    const apiKey = process.env["POLLINATIONS_API_KEY"];
    if (apiKey) {
      headers["Authorization"] = `Bearer ${apiKey}`;
    }
    const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(
      prompt,
    )}?width=${width}&height=${height}&seed=${seed}&nologo=true&private=true&enhance=false&model=flux`;

    const res = await fetch(url, {
      signal: AbortSignal.timeout(18000),
      headers,
    });
    if (!res.ok) return null;
    const ct = res.headers.get("content-type") || "";
    if (!ct.startsWith("image/")) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 4000) return null;
    return sharp(buf).resize(width, height, { fit: "cover" }).png().toBuffer();
  } catch {
    return null;
  }
}

async function fetchHordeBackground(
  prompt: string,
  width: number,
  height: number,
): Promise<Buffer | null> {
  try {
    const hordeW = Math.min(768, Math.max(512, Math.round((width * 0.6) / 64) * 64));
    const hordeH = Math.min(768, Math.max(512, Math.round((height * 0.6) / 64) * 64));

    const startRes = await fetch("https://stablehorde.net/api/v2/generate/async", {
      method: "POST",
      signal: AbortSignal.timeout(10000),
      headers: {
        "Content-Type": "application/json",
        apikey: "0000000000",
        "Client-Agent": "AuraCraft:1.0:studio",
      },
      body: JSON.stringify({
        prompt: `${prompt} ### people, person, man, woman, human, crowd, text, watermark`,
        params: {
          width: hordeW,
          height: hordeH,
          steps: 20,
          n: 1,
          cfg_scale: 7,
          sampler_name: "k_euler_a",
        },
        nsfw: false,
        censor_nsfw: true,
        r2: true,
      }),
    });

    if (!startRes.ok) return null;
    const { id } = (await startRes.json()) as { id?: string };
    if (!id) return null;

    for (let i = 0; i < 8; i++) {
      await new Promise((r) => setTimeout(r, 2500));
      const chk = await fetch(`https://stablehorde.net/api/v2/generate/status/${id}`, {
        signal: AbortSignal.timeout(6000),
      });
      if (!chk.ok) continue;
      const st = (await chk.json()) as {
        done?: boolean;
        faulted?: boolean;
        generations?: Array<{ img?: string }>;
      };
      if (st.faulted) return null;
      if (st.done && st.generations?.[0]?.img) {
        const imgUrl = st.generations[0].img;
        const dl = await fetch(imgUrl, { signal: AbortSignal.timeout(10000) });
        if (!dl.ok) return null;
        const buf = Buffer.from(await dl.arrayBuffer());
        return sharp(buf).resize(width, height, { fit: "cover" }).png().toBuffer();
      }
    }
    return null;
  } catch {
    return null;
  }
}

export async function generateProceduralAtmosphericBackdrop(
  width: number,
  height: number,
  tint: "warm" | "cool" | "neutral",
): Promise<Buffer> {
  const palette =
    tint === "warm"
      ? { bg1: "#1c1317", bg2: "#2f1e1a", glow1: "#f59e0b", glow2: "#be185d" }
      : tint === "cool"
        ? { bg1: "#0c1322", bg2: "#162038", glow1: "#38bdf8", glow2: "#4f46e5" }
        : { bg1: "#111521", bg2: "#1d2436", glow1: "#818cf8", glow2: "#334155" };

  const svg = `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="sky" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${palette.bg1}"/>
        <stop offset="100%" stop-color="${palette.bg2}"/>
      </linearGradient>
      <radialGradient id="keyGlow" cx="50%" cy="34%" r="56%">
        <stop offset="0%" stop-color="${palette.glow1}" stop-opacity="0.34"/>
        <stop offset="55%" stop-color="${palette.glow2}" stop-opacity="0.14"/>
        <stop offset="100%" stop-color="${palette.bg1}" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="bokehA" cx="22%" cy="28%" r="16%">
        <stop offset="0%" stop-color="${palette.glow1}" stop-opacity="0.22"/>
        <stop offset="100%" stop-color="${palette.glow1}" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="bokehB" cx="78%" cy="24%" r="18%">
        <stop offset="0%" stop-color="#ffffff" stop-opacity="0.12"/>
        <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="${width}" height="${height}" fill="url(#sky)"/>
    <rect width="${width}" height="${height}" fill="url(#keyGlow)"/>
    <rect width="${width}" height="${height}" fill="url(#bokehA)"/>
    <rect width="${width}" height="${height}" fill="url(#bokehB)"/>
  </svg>`;

  return sharp(Buffer.from(svg)).png().toBuffer();
}

async function prepareBackgroundBuffer(params: {
  backgroundMode: DualBgMode;
  img1Buf: Buffer;
  img2Buf: Buffer;
  plan: DualCompositionPlan;
  width: number;
  height: number;
}): Promise<{ buffer: Buffer; bgSource: string }> {
  const { backgroundMode, img1Buf, img2Buf, plan, width, height } = params;

  if (backgroundMode === "from_image1" || backgroundMode === "from_image2") {
    const baseSrc = backgroundMode === "from_image1" ? img1Buf : img2Buf;
    const label = backgroundMode === "from_image1" ? "Image1-Atmosphere" : "Image2-Atmosphere";
    // Deep ambient defocus + vignette removes distracting ghost faces while matching scene tone
    const bgBuf = await sharp(baseSrc)
      .rotate()
      .resize(width, height, { fit: "cover", position: "center" })
      .blur(32)
      .modulate({ brightness: 0.74, saturation: 1.08 })
      .png()
      .toBuffer();
    return { buffer: bgBuf, bgSource: label };
  }

  const pollinationsBg = await fetchPollinationsBackground(plan.backgroundPrompt, width, height);
  if (pollinationsBg) {
    return { buffer: pollinationsBg, bgSource: "Pollinations-Scene" };
  }

  const hordeBg = await fetchHordeBackground(plan.backgroundPrompt, width, height);
  if (hordeBg) {
    return { buffer: hordeBg, bgSource: "AI-Horde-Scene" };
  }

  const studioBg = await generateProceduralAtmosphericBackdrop(width, height, plan.warmthTint);
  return { buffer: studioBg, bgSource: "Studio-Atmosphere" };
}

function renderCanvasShadowsSvg(
  canvasWidth: number,
  canvasHeight: number,
  subjects: Array<{ left: number; top: number; width: number; height: number }>,
): Buffer {
  const ellipses = subjects
    .map((s) => {
      const cx = Math.round(s.left + s.width * 0.5);
      const cy = Math.round(s.top + s.height * 0.54);
      const rx = Math.max(24, Math.round(s.width * 0.42));
      const ry = Math.max(24, Math.round(s.height * 0.46));
      return `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="rgba(4,6,14,0.42)" filter="url(#softShadow)"/>`;
    })
    .join("\n    ");

  const svg = `<svg width="${canvasWidth}" height="${canvasHeight}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <filter id="softShadow" x="-30%" y="-30%" width="160%" height="160%">
        <feGaussianBlur stdDeviation="16"/>
      </filter>
    </defs>
    ${ellipses}
  </svg>`;
  return Buffer.from(svg);
}

export async function runGeminiDirectedDualComposition(params: {
  image1DataUrl: string;
  image2DataUrl: string;
  img1Buf: Buffer;
  img2Buf: Buffer;
  person1Pose?: string;
  person2Pose?: string;
  interactionPreset?: string;
  backgroundMode?: DualBgMode;
  scenePrompt?: string;
  aspectRatio?: "1:1" | "16:9" | "9:16";
  hfToken?: string;
  precomputedPlan?: DualCompositionPlan;
}): Promise<{
  imageUrl: string;
  provider: string;
  enhancedPrompt: string;
  suggestedVideoPrompt: string;
}> {
  const ratio = params.aspectRatio || "1:1";
  const width = ratio === "16:9" ? 1280 : ratio === "9:16" ? 720 : 1024;
  const height = ratio === "16:9" ? 720 : ratio === "9:16" ? 1280 : 1024;
  const bgMode: DualBgMode = params.backgroundMode || "custom";

  const [plan, cut1, cut2] = await Promise.all([
    params.precomputedPlan
      ? Promise.resolve(params.precomputedPlan)
      : analyzeDualSceneWithGemini({
          image1DataUrl: params.image1DataUrl,
          image2DataUrl: params.image2DataUrl,
          person1Pose: params.person1Pose,
          person2Pose: params.person2Pose,
          interactionPreset: params.interactionPreset,
          backgroundMode: bgMode,
          scenePrompt: params.scenePrompt,
        }),
    extractSubjectCutout(params.img1Buf, params.hfToken),
    extractSubjectCutout(params.img2Buf, params.hfToken),
  ]);

  const { buffer: bgBuf, bgSource } = await prepareBackgroundBuffer({
    backgroundMode: bgMode,
    img1Buf: params.img1Buf,
    img2Buf: params.img2Buf,
    plan,
    width,
    height,
  });

  const trimSafe = async (buf: Buffer): Promise<Buffer> => {
    try {
      return await sharp(buf).trim({ threshold: 10 }).png().toBuffer();
    } catch {
      return buf;
    }
  };

  const [trimmed1, trimmed2] = await Promise.all([trimSafe(cut1.buffer), trimSafe(cut2.buffer)]);

  const baseSubjectHeight =
    ratio === "16:9" ? Math.round(height * 0.88) : Math.round(height * 0.82);
  const maxSubjectWidth = Math.round(width * 0.49);

  // IMPORTANT: Never call sharp.tint() here — sharp.tint() converts images into monochrome duotone/grayscale!
  const preparePersonLayer = async (
    buf: Buffer,
    scaleAdjust: number,
    flip: boolean,
  ): Promise<{ data: Buffer; width: number; height: number }> => {
    const targetH = Math.min(height - 12, Math.round(baseSubjectHeight * scaleAdjust));
    let pipeline = sharp(buf);
    if (flip) {
      pipeline = pipeline.flop();
    }
    pipeline = pipeline
      .resize(maxSubjectWidth, targetH, { fit: "inside", withoutEnlargement: false })
      .modulate({
        brightness: plan.brightnessAdjust,
        saturation: plan.saturationAdjust,
      });

    const res = await pipeline.png().toBuffer({ resolveWithObject: true });
    return {
      data: res.data,
      width: Math.min(width, res.info.width || 400),
      height: Math.min(height, res.info.height || targetH),
    };
  };

  const [layer1, layer2] = await Promise.all([
    preparePersonLayer(trimmed1, plan.person1ScaleAdjust, plan.flipPerson1),
    preparePersonLayer(trimmed2, plan.person2ScaleAdjust, plan.flipPerson2),
  ]);

  const clampPos = (x: number, w: number) => Math.max(0, Math.min(width - w, Math.round(x)));
  const left1 = clampPos(width * plan.person1XRatio - layer1.width / 2, layer1.width);
  const top1 = Math.max(0, height - layer1.height);

  const left2 = clampPos(width * plan.person2XRatio - layer2.width / 2, layer2.width);
  const top2 = Math.max(0, height - layer2.height);

  const shadowsBuf = renderCanvasShadowsSvg(width, height, [
    { left: left1, top: top1, width: layer1.width, height: layer1.height },
    { left: left2, top: top2, width: layer2.width, height: layer2.height },
  ]);

  const sheenColor =
    plan.warmthTint === "warm"
      ? "rgba(255, 196, 128, 0.08)"
      : plan.warmthTint === "cool"
        ? "rgba(128, 185, 255, 0.08)"
        : "rgba(255, 255, 255, 0.04)";
  const finishOverlaySvg = `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <radialGradient id="topKey" cx="50%" cy="22%" r="75%">
        <stop offset="0%" stop-color="${sheenColor}"/>
        <stop offset="100%" stop-color="rgba(0,0,0,0.22)"/>
      </radialGradient>
    </defs>
    <rect width="${width}" height="${height}" fill="url(#topKey)"/>
  </svg>`;

  const finalBuf = await sharp(bgBuf)
    .composite([
      { input: shadowsBuf, left: 0, top: 0, blend: "over" },
      { input: layer1.data, left: left1, top: top1 },
      { input: layer2.data, left: left2, top: top2 },
      { input: Buffer.from(finishOverlaySvg), left: 0, top: 0, blend: "over" },
    ])
    .png({ compressionLevel: 6 })
    .toBuffer();

  return {
    imageUrl: `data:image/png;base64,${finalBuf.toString("base64")}`,
    provider: `${plan.engineNotes} + ${cut1.method} (${bgSource})`,
    enhancedPrompt: plan.backgroundPrompt,
    suggestedVideoPrompt: plan.suggestedVideoPrompt,
  };
}

/**
 * Gemini Vision + Pixel-Precision Single-Image Editor Fallback:
 * Runs when ZeroGPU HF Spaces have 0s quota left and GEMINI_API_KEY is available.
 * Never invokes any text-to-image synthesis fallback; operates strictly on source image bytes.
 */
export interface DeterministicEditPlan {
  editMode:
    | "background_replace"
    | "relight_color_grade"
    | "portrait_bokeh"
    | "crop_reframe"
    | "flip_mirror"
    | "monochrome";
  brightness: number;
  saturation: number;
  contrast: number;
  warmthOverlay:
    | "none"
    | "golden_sunset"
    | "warm_studio"
    | "cool_moonlight"
    | "dramatic_noir"
    | "cinematic_teal_orange";
  grayscale: boolean;
  flipHorizontal: boolean;
  blurBackgroundRadius: number;
  cropFocus?: { xmin: number; ymin: number; xmax: number; ymax: number };
  bgTint: "warm" | "cool" | "neutral";
  summaryAr: string;
}

export function buildLocalDeterministicEditPlan(editInstruction: string): DeterministicEditPlan {
  const lower = (editInstruction || "").toLowerCase();
  const isMono =
    /monochrome|black\s*(?:&|and)\s*white|\bb&w\b|أبيض\s*وأسود|ابيض\s*واسود|كلاسيك\s*أحادي/i.test(
      lower,
    );
  const isFlip = /flip|mirror|اعكس|عكس\s*أفقي|قلب\s*أفقي/i.test(lower);
  const isBokeh = /bokeh|blur\s*background|depth\s*of\s*field|عزل|ضبابي|طمس\s*الخلفية|بوكيه/i.test(
    lower,
  );
  const isBgReplace =
    /(?:change|replace|swap|remove|new|different)\s+(?:the\s+)?(?:background|bg)|replace\s*bg|تغيير\s*الخلفية|استبدال\s*الخلفية|حذف\s*الخلفية|إزالة\s*الخلفية|خلفية\s*جديدة/i.test(
      lower,
    );
  const isCrop = /\b(?:crop|zoom\s*in|close\s*-?\s*up)\b|تقريب|تكبير\s*الوجه|اقتصاص/i.test(lower);
  const isSunset = /sunset|golden|غروب|ذهبي|شفق/i.test(lower);
  const isMoonlight = /moonlight|cool|blue\s*night|قمري|ليلي|بارد|أزرق/i.test(lower);
  const isNoir = /noir|dramatic|dark|نوار|درامي|غامض|داكن/i.test(lower);
  const isTealOrange = /teal|orange|cinematic|سينمائي|أزرق\s*وبرتقالي/i.test(lower);
  const isWarmStudio = /warm|studio|دافئ|استوديو/i.test(lower);
  const isBright = /bright|lighter|إضاءة\s*أقوى|تفتيح|إشراق|ساطع/i.test(lower);

  const warmthOverlay: DeterministicEditPlan["warmthOverlay"] = isSunset
    ? "golden_sunset"
    : isMoonlight
      ? "cool_moonlight"
      : isNoir
        ? "dramatic_noir"
        : isTealOrange
          ? "cinematic_teal_orange"
          : isWarmStudio
            ? "warm_studio"
            : "none";

  const editMode: DeterministicEditPlan["editMode"] = isMono
    ? "monochrome"
    : isFlip
      ? "flip_mirror"
      : isBokeh
        ? "portrait_bokeh"
        : isBgReplace
          ? "background_replace"
          : isCrop
            ? "crop_reframe"
            : "relight_color_grade";

  const bgTint: "warm" | "cool" | "neutral" =
    isSunset || isWarmStudio ? "warm" : isMoonlight ? "cool" : "neutral";

  const summaryAr = isMono
    ? "تم تحويل الصورة إلى أبيض وأسود سينمائي مع الحفاظ الكامل على الملامح."
    : isBokeh
      ? "تم تطبيق عزل الخلفية (بوكيه احترافي) مع إبراز الشخصية بوضوح."
      : isBgReplace
        ? "تم تحديث الخلفية وإعادة موازنة الإضاءة حول الشخصية."
        : isFlip
          ? "تم عكس اتجاه الصورة أفقياً بدقة مع الحفاظ على التفاصيل."
          : isSunset
            ? "تمت إضافة إضاءة غروب ذهبية دافئة مع توازن سينمائي للألوان."
            : isMoonlight
              ? "تم تطبيق إضاءة قمرية باردة بطابع ليلي سينمائي."
              : "تم تطبيق التعديل البصري وتحسين الإضاءة والألوان مع الحفاظ الكامل على الملامح.";

  return {
    editMode,
    brightness: isBright ? 1.15 : isNoir ? 0.94 : 1.04,
    saturation: isMono ? 0 : isSunset || isTealOrange ? 1.14 : 1.06,
    contrast: isNoir || isMono ? 1.16 : 1.06,
    warmthOverlay,
    grayscale: isMono,
    flipHorizontal: isFlip,
    blurBackgroundRadius: isBokeh ? 14 : 0,
    cropFocus: isCrop ? { xmin: 0.14, ymin: 0.08, xmax: 0.86, ymax: 0.88 } : undefined,
    bgTint,
    summaryAr,
  };
}

export async function runGeminiDirectedSingleImageEdit(params: {
  dataUrl: string;
  editInstruction: string;
  hfToken?: string;
}): Promise<{
  imageUrl: string;
  provider: string;
  statusMessage: string;
} | null> {
  const commaIdx = params.dataUrl.indexOf(",");
  if (commaIdx === -1) return null;
  const imgBuf = Buffer.from(params.dataUrl.slice(commaIdx + 1), "base64");
  if (imgBuf.length < 50) return null;

  let plan: DeterministicEditPlan = buildLocalDeterministicEditPlan(params.editInstruction);
  let directedByGemini = false;

  const apiKey = process.env["GEMINI_API_KEY"] || process.env["GOOGLE_API_KEY"];
  const candidateModels = filterAvailableGeminiModels([
    "gemini-3.1-flash-lite",
    "gemini-4-hydrogen",
  ] as const);

  if (apiKey && candidateModels.length > 0) {
    // Use compact 384px image so multimodal request finishes quickly without 504 DEADLINE_EXCEEDED
    const visionPart = await shrinkDataUrlForVision(params.dataUrl, 384);
    if (visionPart) {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { timeout: 26000, headers: { "User-Agent": "aistudio-build" } },
      });

      const directorPrompt = `Inspect this image and translate the user's edit request into precise photographic editing parameters.
User edit instruction: "${params.editInstruction}"

Choose:
- editMode: one of "background_replace", "relight_color_grade", "portrait_bokeh", "crop_reframe", "flip_mirror", "monochrome".
  (Use "crop_reframe" with cropFocus if user asks to keep only one person or zoom/focus on a face/subject; use "background_replace" if changing background; use "portrait_bokeh" if blurring background; use "monochrome" for black & white).
- brightness (0.7 to 1.45, default 1.0)
- saturation (0.0 to 1.65, default 1.0; use 0.0 only if monochrome/B&W)
- contrast (0.85 to 1.4, default 1.05)
- warmthOverlay: "none" | "golden_sunset" | "warm_studio" | "cool_moonlight" | "dramatic_noir" | "cinematic_teal_orange"
- grayscale: boolean
- flipHorizontal: boolean
- blurBackgroundRadius: number (0 if not blurring background, 10..24 for bokeh)
- cropFocus: { xmin, ymin, xmax, ymax } in 0..1 coordinates covering the target subject cleanly (set full 0..1 unless cropping/focusing on one subject)
- bgTint: "warm" | "cool" | "neutral"
- summaryAr: short natural Arabic message describing the applied edit (max 80 chars).`;

      for (const model of candidateModels) {
        try {
          const res = await ai.models.generateContent({
            model,
            contents: { parts: [visionPart, { text: directorPrompt }] },
            config: {
              responseMimeType: "application/json",
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  editMode: { type: Type.STRING },
                  brightness: { type: Type.NUMBER },
                  saturation: { type: Type.NUMBER },
                  contrast: { type: Type.NUMBER },
                  warmthOverlay: { type: Type.STRING },
                  grayscale: { type: Type.BOOLEAN },
                  flipHorizontal: { type: Type.BOOLEAN },
                  blurBackgroundRadius: { type: Type.NUMBER },
                  cropFocus: {
                    type: Type.OBJECT,
                    properties: {
                      xmin: { type: Type.NUMBER },
                      ymin: { type: Type.NUMBER },
                      xmax: { type: Type.NUMBER },
                      ymax: { type: Type.NUMBER },
                    },
                  },
                  bgTint: { type: Type.STRING },
                  summaryAr: { type: Type.STRING },
                },
                required: [
                  "editMode",
                  "brightness",
                  "saturation",
                  "contrast",
                  "warmthOverlay",
                  "grayscale",
                  "flipHorizontal",
                  "blurBackgroundRadius",
                  "bgTint",
                  "summaryAr",
                ],
              },
            },
          });
          const raw = (res.text || "").trim();
          if (!raw) continue;
          const parsed = JSON.parse(raw) as Partial<DeterministicEditPlan>;
          const clamp = (v: unknown, min: number, max: number, def: number) =>
            typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : def;
          plan = {
            editMode: (parsed.editMode as DeterministicEditPlan["editMode"]) || plan.editMode,
            brightness: clamp(parsed.brightness, 0.7, 1.45, plan.brightness),
            saturation: clamp(parsed.saturation, 0.0, 1.65, plan.saturation),
            contrast: clamp(parsed.contrast, 0.85, 1.4, plan.contrast),
            warmthOverlay:
              (parsed.warmthOverlay as DeterministicEditPlan["warmthOverlay"]) ||
              plan.warmthOverlay,
            grayscale: Boolean(parsed.grayscale) || parsed.editMode === "monochrome",
            flipHorizontal: Boolean(parsed.flipHorizontal),
            blurBackgroundRadius: clamp(
              parsed.blurBackgroundRadius,
              0,
              26,
              plan.blurBackgroundRadius,
            ),
            cropFocus: parsed.cropFocus || plan.cropFocus,
            bgTint:
              parsed.bgTint === "warm" || parsed.bgTint === "cool" ? parsed.bgTint : plan.bgTint,
            summaryAr: parsed.summaryAr?.trim() || plan.summaryAr,
          };
          directedByGemini = true;
          break;
        } catch (err) {
          markGeminiModelFailure(model, err);
          console.info(
            `[ImageEdit-Gemini] ${model} skipped (${formatGeminiCompactNote(err)}); using deterministic/next path.`,
          );
        }
      }
    }
  }

  let workingBuf = await sharp(imgBuf).rotate().png().toBuffer();
  const baseMeta = await sharp(workingBuf).metadata();
  let W = baseMeta.width || 1024;
  let H = baseMeta.height || 1024;

  // 1. Optional normalized subject crop / reframe
  if (
    plan.cropFocus &&
    (plan.editMode === "crop_reframe" || /فقط|only|crop|zoom|close/i.test(params.editInstruction))
  ) {
    const xmin = Math.max(0, Math.min(0.85, Number(plan.cropFocus.xmin) || 0));
    const ymin = Math.max(0, Math.min(0.85, Number(plan.cropFocus.ymin) || 0));
    const xmax = Math.max(xmin + 0.15, Math.min(1, Number(plan.cropFocus.xmax) || 1));
    const ymax = Math.max(ymin + 0.15, Math.min(1, Number(plan.cropFocus.ymax) || 1));
    if (xmax - xmin < 0.92 || ymax - ymin < 0.92) {
      const left = Math.round(xmin * W);
      const top = Math.round(ymin * H);
      const cropW = Math.max(64, Math.min(W - left, Math.round((xmax - xmin) * W)));
      const cropH = Math.max(64, Math.min(H - top, Math.round((ymax - ymin) * H)));
      workingBuf = await sharp(workingBuf)
        .extract({ left, top, width: cropW, height: cropH })
        .resize(W, H, { fit: "inside", withoutEnlargement: false, kernel: "lanczos3" })
        .png()
        .toBuffer();
      const m2 = await sharp(workingBuf).metadata();
      W = m2.width || W;
      H = m2.height || H;
    }
  }

  // 2. Optional horizontal mirror
  if (plan.flipHorizontal || /flip|mirror|اعكس|قلب أفقي/i.test(params.editInstruction)) {
    workingBuf = await sharp(workingBuf).flop().png().toBuffer();
  }

  // 3. Background replacement or depth-of-field bokeh segmentation (CPU BRIA-RMBG, zero ZeroGPU quota)
  if (plan.editMode === "background_replace") {
    const { buffer: cutoutBuf } = await extractSubjectCutout(workingBuf, params.hfToken);
    const bgBuf = await generateProceduralAtmosphericBackdrop(W, H, plan.bgTint);
    const fgResized = await sharp(cutoutBuf)
      .resize(W, H, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toBuffer();
    workingBuf = await sharp(bgBuf)
      .composite([{ input: fgResized, left: 0, top: 0 }])
      .png()
      .toBuffer();
  } else if (plan.editMode === "portrait_bokeh" && plan.blurBackgroundRadius >= 5) {
    const { buffer: cutoutBuf } = await extractSubjectCutout(workingBuf, params.hfToken);
    const blurredBg = await sharp(workingBuf)
      .blur(Math.min(22, Math.max(6, Math.round(plan.blurBackgroundRadius))))
      .png()
      .toBuffer();
    const fgResized = await sharp(cutoutBuf)
      .resize(W, H, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toBuffer();
    workingBuf = await sharp(blurredBg)
      .composite([{ input: fgResized, left: 0, top: 0 }])
      .png()
      .toBuffer();
  }

  // 4. Photographic exposure, saturation, monochrome & atmospheric light grading (NEVER sharp.tint!)
  let graded = sharp(workingBuf).modulate({
    brightness: plan.brightness,
    saturation: plan.grayscale ? 0 : plan.saturation,
  });
  if (plan.grayscale) {
    graded = graded.grayscale();
  }
  if (Math.abs(plan.contrast - 1.0) > 0.02) {
    graded = graded.linear(plan.contrast, Math.round(-(128 * plan.contrast) + 128));
  }
  let finalBuf = await graded.png().toBuffer();

  if (plan.warmthOverlay !== "none") {
    const tintSpec: Record<string, { inner: string; outer: string }> = {
      golden_sunset: { inner: "rgba(255, 168, 76, 0.24)", outer: "rgba(180, 65, 25, 0.16)" },
      warm_studio: { inner: "rgba(255, 214, 153, 0.18)", outer: "rgba(30, 18, 10, 0.14)" },
      cool_moonlight: { inner: "rgba(96, 165, 250, 0.22)", outer: "rgba(15, 23, 42, 0.24)" },
      dramatic_noir: { inner: "rgba(255, 255, 255, 0.04)", outer: "rgba(0, 0, 0, 0.42)" },
      cinematic_teal_orange: {
        inner: "rgba(251, 146, 60, 0.18)",
        outer: "rgba(13, 148, 136, 0.18)",
      },
    };
    const spec = tintSpec[plan.warmthOverlay];
    if (spec) {
      const overlaySvg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <radialGradient id="gradeOverlay" cx="50%" cy="35%" r="72%">
            <stop offset="0%" stop-color="${spec.inner}"/>
            <stop offset="100%" stop-color="${spec.outer}"/>
          </radialGradient>
        </defs>
        <rect width="${W}" height="${H}" fill="url(#gradeOverlay)"/>
      </svg>`;
      finalBuf = await sharp(finalBuf)
        .composite([{ input: Buffer.from(overlaySvg), left: 0, top: 0, blend: "over" }])
        .png({ compressionLevel: 6 })
        .toBuffer();
    }
  }

  return {
    imageUrl: `data:image/png;base64,${finalBuf.toString("base64")}`,
    provider: directedByGemini
      ? "Gemini Vision Director + Pixel-Engine"
      : "Pixel-Engine (Deterministic Director)",
    statusMessage: plan.summaryAr,
  };
}

export async function verifySafeNonExplicitFaceTransferWithGemini(params: {
  bodyImageDataUrl: string;
  faceImageDataUrl: string;
}): Promise<{ allowed: boolean; reason?: string }> {
  const apiKey = process.env["GEMINI_API_KEY"] || process.env["GOOGLE_API_KEY"];
  if (!apiKey) return { allowed: true };

  const candidates = filterAvailableGeminiModels(["gemini-3.1-flash-lite"]);
  if (candidates.length === 0) return { allowed: true };

  const [bodyPart, facePart] = await Promise.all([
    shrinkDataUrlForVision(params.bodyImageDataUrl, 384),
    shrinkDataUrlForVision(params.faceImageDataUrl, 384),
  ]);
  if (!bodyPart || !facePart) return { allowed: true };

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { timeout: 14000, headers: { "User-Agent": "aistudio-build" } },
  });

  const safetyPrompt = `You are a strict Visual Content Safety Moderator for a portrait editing studio.
Inspect Image 1 (target body/scene) and Image 2 (reference face).
Return allowed: false ONLY if either image depicts:
- Explicit nudity, exposed genitalia, exposed breasts/nipples, or sexually explicit acts
- Highly suggestive lingerie/undergarment explicit posing unsuitable for a general creative studio
- Graphic violence or non-consensual abuse

Standard clothed portraits, casual wear, formal wear, sportswear, and editorial fashion are allowed: true.
Return JSON: { "allowed": boolean, "reason": string }.`;

  try {
    const res = await ai.models.generateContent({
      model: candidates[0],
      contents: { parts: [bodyPart, facePart, { text: safetyPrompt }] },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            allowed: { type: Type.BOOLEAN },
            reason: { type: Type.STRING },
          },
          required: ["allowed"],
        },
      },
    });
    const raw = (res.text || "").trim();
    if (!raw) return { allowed: true };
    const parsed = JSON.parse(raw) as { allowed?: boolean; reason?: string };
    if (parsed.allowed === false) {
      return {
        allowed: false,
        reason:
          "تم حظر العملية بواسطة فلتر الأمان: يُسمح فقط بالصور الملتزمة بالسياسات وغير المخالفة.",
      };
    }
    return { allowed: true };
  } catch (err) {
    markGeminiModelFailure(candidates[0], err);
    return { allowed: true };
  }
}

export async function locateSingleSubjectAndFaceBox(imageDataUrl: string): Promise<{
  faceBox: NormalizedFaceBox;
  personBox: NormalizedFaceBox;
  source: "gemini-vision" | "spatial-fallback";
}> {
  const fallback = {
    faceBox: { xmin: 0.34, ymin: 0.06, xmax: 0.66, ymax: 0.36 },
    personBox: { xmin: 0.14, ymin: 0.04, xmax: 0.86, ymax: 0.98 },
    source: "spatial-fallback" as const,
  };

  const apiKey = process.env["GEMINI_API_KEY"] || process.env["GOOGLE_API_KEY"];
  if (!apiKey) return fallback;

  const candidates = filterAvailableGeminiModels(["gemini-3.1-flash-lite"]);
  if (candidates.length === 0) return fallback;

  const imgPart = await shrinkDataUrlForVision(imageDataUrl, 384);
  if (!imgPart) return fallback;

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { timeout: 14000, headers: { "User-Agent": "aistudio-build" } },
  });

  const prompt = `Locate the primary person's face bounding box and full body bounding box in this image as normalized 0..1 coordinates (xmin, ymin, xmax, ymax).
Return JSON:
{
  "faceBox": { "xmin": number, "ymin": number, "xmax": number, "ymax": number },
  "personBox": { "xmin": number, "ymin": number, "xmax": number, "ymax": number }
}`;

  try {
    const res = await ai.models.generateContent({
      model: candidates[0],
      contents: { parts: [imgPart, { text: prompt }] },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            faceBox: {
              type: Type.OBJECT,
              properties: {
                xmin: { type: Type.NUMBER },
                ymin: { type: Type.NUMBER },
                xmax: { type: Type.NUMBER },
                ymax: { type: Type.NUMBER },
              },
              required: ["xmin", "ymin", "xmax", "ymax"],
            },
            personBox: {
              type: Type.OBJECT,
              properties: {
                xmin: { type: Type.NUMBER },
                ymin: { type: Type.NUMBER },
                xmax: { type: Type.NUMBER },
                ymax: { type: Type.NUMBER },
              },
              required: ["xmin", "ymin", "xmax", "ymax"],
            },
          },
          required: ["faceBox", "personBox"],
        },
      },
    });
    const raw = (res.text || "").trim();
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as {
      faceBox?: Partial<NormalizedFaceBox>;
      personBox?: Partial<NormalizedFaceBox>;
    };
    const clampBox = (
      b: Partial<NormalizedFaceBox> | undefined,
      def: NormalizedFaceBox,
    ): NormalizedFaceBox => {
      if (!b) return def;
      const xmin =
        typeof b.xmin === "number" && Number.isFinite(b.xmin)
          ? Math.max(0, Math.min(0.9, b.xmin))
          : def.xmin;
      const ymin =
        typeof b.ymin === "number" && Number.isFinite(b.ymin)
          ? Math.max(0, Math.min(0.9, b.ymin))
          : def.ymin;
      const xmax =
        typeof b.xmax === "number" && Number.isFinite(b.xmax)
          ? Math.max(xmin + 0.08, Math.min(1, b.xmax))
          : def.xmax;
      const ymax =
        typeof b.ymax === "number" && Number.isFinite(b.ymax)
          ? Math.max(ymin + 0.08, Math.min(1, b.ymax))
          : def.ymax;
      return { xmin, ymin, xmax, ymax };
    };
    return {
      faceBox: clampBox(parsed.faceBox, fallback.faceBox),
      personBox: clampBox(parsed.personBox, fallback.personBox),
      source: "gemini-vision",
    };
  } catch (err) {
    markGeminiModelFailure(candidates[0], err);
    return fallback;
  }
}

function rgbToYCbCr(r: number, g: number, b: number): [number, number, number] {
  const y = 0.299 * r + 0.587 * g + 0.114 * b;
  const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
  const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
  return [y, cb, cr];
}

function yCbCrToRgb(y: number, cb: number, cr: number): [number, number, number] {
  const r = Math.max(0, Math.min(255, Math.round(y + 1.402 * (cr - 128))));
  const g = Math.max(
    0,
    Math.min(255, Math.round(y - 0.344136 * (cb - 128) - 0.714136 * (cr - 128))),
  );
  const b = Math.max(0, Math.min(255, Math.round(y + 1.772 * (cb - 128))));
  return [r, g, b];
}

function computeSkinConfidence(
  r: number,
  g: number,
  b: number,
  y: number,
  cb: number,
  cr: number,
): number {
  if (y < 24 || y > 248 || cb < 72 || cb > 134 || cr < 129 || cr > 178) return 0;
  // Require natural warm skin balance: exclude blue-shifted shadows and pure crimson clothing/lipstick
  if (r < b - 4 || r - g > 78 || g < b - 10) return 0;
  // Exclude near-neutral grayscale background/walls except very deep skin
  const chromaDist = Math.abs(cb - 128) + Math.abs(cr - 128);
  if (chromaDist < 10 && y > 70) return 0;

  const smoothRamp = (
    val: number,
    low0: number,
    low1: number,
    high1: number,
    high0: number,
  ): number => {
    if (val <= low0 || val >= high0) return 0;
    if (val < low1) return (val - low0) / (low1 - low0);
    if (val > high1) return (high0 - val) / (high0 - high1);
    return 1;
  };

  const wY = smoothRamp(y, 24, 40, 232, 248);
  const wCb = smoothRamp(cb, 72, 82, 124, 134);
  const wCr = smoothRamp(cr, 129, 137, 169, 178);
  return Math.max(0, Math.min(1, wY * wCb * wCr));
}

/**
 * Deterministic pixel-level skin-tone harmonization:
 * Measures the reference face skin tone (Image 2) in BT.601 YCbCr and smoothly transfers
 * luminance/chrominance to visible body skin pixels (neck, shoulders, arms, hands, legs)
 * inside Image 1's person silhouette while keeping the face, clothing, hair, eyes, and background untouched.
 */
export async function harmonizeBodySkinToneToFace(params: {
  targetImgBuf: Buffer;
  faceRefBuf: Buffer;
  personBox?: NormalizedFaceBox;
  faceBox?: NormalizedFaceBox;
  faceBoxSource?: "gemini-vision" | "spatial-fallback";
  strength?: number;
}): Promise<{
  buffer: Buffer;
  adjustedPixelCount: number;
  targetSkin: { y: number; cb: number; cr: number } | null;
  bodySkinBefore: { y: number; cb: number; cr: number } | null;
}> {
  const strength = Math.max(0, Math.min(1, params.strength ?? 0.85));
  if (strength <= 0.01) {
    return {
      buffer: params.targetImgBuf,
      adjustedPixelCount: 0,
      targetSkin: null,
      bodySkinBefore: null,
    };
  }

  // 1. Sample target skin color from Image 2 (face reference)
  const faceSample = await sharp(params.faceRefBuf)
    .rotate()
    .resize(240, 240, { fit: "inside", withoutEnlargement: true })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const fw = faceSample.info.width;
  const fh = faceSample.info.height;
  const fData = faceSample.data;

  const sampleSkinStats = (
    xMinRatio: number,
    yMinRatio: number,
    xMaxRatio: number,
    yMaxRatio: number,
  ) => {
    let wSum = 0;
    let ySum = 0;
    let cbSum = 0;
    let crSum = 0;
    const yVals: number[] = [];
    const x0 = Math.max(0, Math.floor(xMinRatio * fw));
    const y0 = Math.max(0, Math.floor(yMinRatio * fh));
    const x1 = Math.min(fw, Math.ceil(xMaxRatio * fw));
    const y1 = Math.min(fh, Math.ceil(yMaxRatio * fh));
    for (let py = y0; py < y1; py++) {
      for (let px = x0; px < x1; px++) {
        const idx = (py * fw + px) * 4;
        const a = fData[idx + 3];
        if (a < 180) continue;
        const r = fData[idx];
        const g = fData[idx + 1];
        const b = fData[idx + 2];
        const [y, cb, cr] = rgbToYCbCr(r, g, b);
        const conf = computeSkinConfidence(r, g, b, y, cb, cr);
        if (conf >= 0.35) {
          wSum += conf;
          ySum += y * conf;
          cbSum += cb * conf;
          crSum += cr * conf;
          yVals.push(y);
        }
      }
    }
    if (wSum < 15) return null;
    const meanY = ySum / wSum;
    let varSum = 0;
    for (const yv of yVals) varSum += (yv - meanY) * (yv - meanY);
    return {
      y: meanY,
      cb: cbSum / wSum,
      cr: crSum / wSum,
      stdY: Math.sqrt(varSum / Math.max(1, yVals.length)),
    };
  };

  const refSkin = sampleSkinStats(0.2, 0.14, 0.8, 0.78) || sampleSkinStats(0.05, 0.05, 0.95, 0.95);

  if (!refSkin) {
    return {
      buffer: params.targetImgBuf,
      adjustedPixelCount: 0,
      targetSkin: null,
      bodySkinBefore: null,
    };
  }

  // 2. Inspect target body+swapped image
  const targetRaw = await sharp(params.targetImgBuf)
    .rotate()
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const tw = targetRaw.info.width;
  const th = targetRaw.info.height;
  const tData = Buffer.from(targetRaw.data);

  const pBox = params.personBox || { xmin: 0.08, ymin: 0.02, xmax: 0.92, ymax: 0.99 };
  let fBox = params.faceBox || { xmin: 0.34, ymin: 0.06, xmax: 0.66, ymax: 0.36 };

  // If faceBox came from spatial fallback (no Gemini Vision), locate the actual upper skin cluster
  // so close-up portraits wearing hats/headwear never mistake the cheeks/chin for body skin.
  if (params.faceBoxSource === "spatial-fallback") {
    let minSkinY = th;
    let sumSkinX = 0;
    let sumSkinY = 0;
    let sumW = 0;
    for (let py = Math.floor(pBox.ymin * th); py < Math.floor(Math.min(th, th * 0.72)); py++) {
      for (let px = Math.floor(pBox.xmin * tw); px < Math.floor(pBox.xmax * tw); px++) {
        const idx = (py * tw + px) * 4;
        if (tData[idx + 3] < 180) continue;
        const r = tData[idx];
        const g = tData[idx + 1];
        const b = tData[idx + 2];
        const [y, cb, cr] = rgbToYCbCr(r, g, b);
        const conf = computeSkinConfidence(r, g, b, y, cb, cr);
        if (conf >= 0.4) {
          if (py < minSkinY) minSkinY = py;
          if (py <= minSkinY + th * 0.32) {
            sumSkinX += px * conf;
            sumSkinY += py * conf;
            sumW += conf;
          }
        }
      }
    }
    if (sumW > 40) {
      const estCx = sumSkinX / sumW / tw;
      const estCy = sumSkinY / sumW / th;
      fBox = {
        xmin: Math.max(0.05, estCx - 0.16),
        ymin: Math.max(0.02, estCy - 0.16),
        xmax: Math.min(0.95, estCx + 0.16),
        ymax: Math.min(0.92, estCy + 0.16),
      };
    }
  }

  const fCx = ((fBox.xmin + fBox.xmax) / 2) * tw;
  const fCy = ((fBox.ymin + fBox.ymax) / 2) * th;
  const fRx = Math.max(12, ((fBox.xmax - fBox.xmin) / 2) * tw * 0.96);
  const fRy = Math.max(12, ((fBox.ymax - fBox.ymin) / 2) * th * 0.96);

  const pX0 = pBox.xmin * tw;
  const pY0 = pBox.ymin * th;
  const pX1 = pBox.xmax * tw;
  const pY1 = pBox.ymax * th;
  const marginX = Math.max(16, (pX1 - pX0) * 0.08);
  const marginY = Math.max(16, (pY1 - pY0) * 0.08);

  const getSpatialMask = (px: number, py: number): number => {
    const dx = px < pX0 ? pX0 - px : px > pX1 ? px - pX1 : 0;
    const dy = py < pY0 ? pY0 - py : py > pY1 ? py - pY1 : 0;
    const wx = dx <= 0 ? 1 : dx >= marginX ? 0 : 1 - dx / marginX;
    const wy = dy <= 0 ? 1 : dy >= marginY ? 0 : 1 - dy / marginY;
    return wx * wy;
  };

  let bodyWSum = 0;
  let bodyYSum = 0;
  let bodyCbSum = 0;
  let bodyCrSum = 0;
  const bodyYVals: number[] = [];

  let faceWSum = 0;
  let faceYSum = 0;
  let faceCbSum = 0;
  let faceCrSum = 0;

  for (let py = 0; py < th; py++) {
    for (let px = 0; px < tw; px++) {
      const sMask = getSpatialMask(px, py);
      if (sMask <= 0.05) continue;
      const idx = (py * tw + px) * 4;
      if (tData[idx + 3] < 180) continue;
      const r = tData[idx];
      const g = tData[idx + 1];
      const b = tData[idx + 2];
      const [y, cb, cr] = rgbToYCbCr(r, g, b);
      const conf = computeSkinConfidence(r, g, b, y, cb, cr);
      if (conf < 0.3) continue;

      const ell = Math.pow((px - fCx) / fRx, 2) + Math.pow((py - fCy) / fRy, 2);
      if (ell <= 0.9) {
        faceWSum += conf;
        faceYSum += y * conf;
        faceCbSum += cb * conf;
        faceCrSum += cr * conf;
      } else {
        const w = conf * sMask;
        bodyWSum += w;
        bodyYSum += y * w;
        bodyCbSum += cb * w;
        bodyCrSum += cr * w;
        bodyYVals.push(y);
      }
    }
  }

  if (bodyWSum < 25) {
    return {
      buffer: params.targetImgBuf,
      adjustedPixelCount: 0,
      targetSkin: { y: refSkin.y, cb: refSkin.cb, cr: refSkin.cr },
      bodySkinBefore: null,
    };
  }

  const bodyMeanY = bodyYSum / bodyWSum;
  const bodyMeanCb = bodyCbSum / bodyWSum;
  const bodyMeanCr = bodyCrSum / bodyWSum;
  let bodyVarY = 0;
  for (const yv of bodyYVals) bodyVarY += (yv - bodyMeanY) * (yv - bodyMeanY);
  const bodyStdY = Math.sqrt(bodyVarY / Math.max(1, bodyYVals.length));

  const swappedFaceY = faceWSum >= 20 ? faceYSum / faceWSum : refSkin.y;
  const swappedFaceCb = faceWSum >= 20 ? faceCbSum / faceWSum : refSkin.cb;
  const swappedFaceCr = faceWSum >= 20 ? faceCrSum / faceWSum : refSkin.cr;

  // Goal skin tone blends 82% Image-2 reference face + 18% swapped face lighting so neck & body match seamlessly
  const goalY = refSkin.y * 0.82 + swappedFaceY * 0.18;
  const goalCb = refSkin.cb * 0.85 + swappedFaceCb * 0.15;
  const goalCr = refSkin.cr * 0.85 + swappedFaceCr * 0.15;

  const deltaY = Math.max(-42, Math.min(42, goalY - bodyMeanY));
  const deltaCb = Math.max(-28, Math.min(28, goalCb - bodyMeanCb));
  const deltaCr = Math.max(-28, Math.min(28, goalCr - bodyMeanCr));
  const stdScale = bodyStdY > 6 ? Math.max(0.86, Math.min(1.16, refSkin.stdY / bodyStdY)) : 1.0;

  let adjustedPixelCount = 0;
  for (let py = 0; py < th; py++) {
    for (let px = 0; px < tw; px++) {
      const sMask = getSpatialMask(px, py);
      if (sMask <= 0.02) continue;
      const idx = (py * tw + px) * 4;
      if (tData[idx + 3] < 120) continue;
      const r = tData[idx];
      const g = tData[idx + 1];
      const b = tData[idx + 2];
      const [y, cb, cr] = rgbToYCbCr(r, g, b);
      const conf = computeSkinConfidence(r, g, b, y, cb, cr);
      if (conf <= 0.05) continue;

      // Never recolor pixels inside the inner face ellipse; smoothly ramp onto neck, shoulders, chest & arms
      const ell = Math.pow((px - fCx) / fRx, 2) + Math.pow((py - fCy) / fRy, 2);
      const faceAttenuation = ell <= 0.85 ? 0 : ell < 1.3 ? (ell - 0.85) / 0.45 : 1.0;

      const w = conf * sMask * strength * faceAttenuation;
      if (w <= 0.02) continue;

      const shiftedY = bodyMeanY + (y - bodyMeanY) * (1 + (stdScale - 1) * w) + deltaY * w;
      const shiftedCb = cb + deltaCb * w;
      const shiftedCr = cr + deltaCr * w;

      const [nr, ng, nb] = yCbCrToRgb(shiftedY, shiftedCb, shiftedCr);
      tData[idx] = nr;
      tData[idx + 1] = ng;
      tData[idx + 2] = nb;
      adjustedPixelCount++;
    }
  }

  const outBuf = await sharp(tData, {
    raw: { width: tw, height: th, channels: 4 },
  })
    .png({ compressionLevel: 6 })
    .toBuffer();

  return {
    buffer: outBuf,
    adjustedPixelCount,
    targetSkin: { y: goalY, cb: goalCb, cr: goalCr },
    bodySkinBefore: { y: bodyMeanY, cb: bodyMeanCb, cr: bodyMeanCr },
  };
}
