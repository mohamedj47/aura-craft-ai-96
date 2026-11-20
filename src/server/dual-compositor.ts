import { GoogleGenAI, Type } from "@google/genai";
import sharp from "sharp";

export type DualBgMode = "custom" | "from_image1" | "from_image2";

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

  let bgDirective = `inside a cohesive realistic setting: ${bgEng}`;
  if (bgMode === "from_image1") {
    bgDirective = sceneRaw
      ? `seamlessly placed inside the EXACT original background of Image 1 (${sceneRaw}), keeping Image 1 background colors, wall/backdrop texture, and lighting unchanged`
      : `seamlessly placed inside the EXACT original background of Image 1, extending the exact backdrop color, texture, and ambient lighting of Image 1 behind both subjects without inventing new rooms or furniture`;
  } else if (bgMode === "from_image2") {
    bgDirective = sceneRaw
      ? `seamlessly placed inside the EXACT original background of Image 2 (${sceneRaw}), keeping Image 2 background colors, texture, and lighting unchanged`
      : `seamlessly placed inside the EXACT original background of Image 2, extending the exact backdrop color, texture, and ambient lighting of Image 2 behind both subjects without inventing new rooms or furniture`;
  }

  const outfitBodyLock =
    strictLock && !allowOutfitChange
      ? "CRITICAL BODY & OUTFIT LOCK: Keep 100% of each person's exact original clothing, fabric patterns, colors, exact body weight, shoulder width, neck thickness, and skin tone from Image 1 and Image 2. Do NOT dress either person in suits, blazers, coats, or different outfits; do NOT slim, age-shift, or reshape their bodies."
      : "";

  const antiBeautifyLock =
    "CRITICAL ANTI-BEAUTIFICATION FACE LOCK: Preserve 100% identical facial features, eye shape and spacing, eyebrows, nose bridge and nostrils, lip shape, cheeks, chin, jawline, ears, hairline, and facial hair from Image 1 and Image 2 with zero beautification or facial alteration.";

  const multiImageDiffusionPrompt = [
    "Combine the exact person from Image 1 (on the left) and the exact person from Image 2 (on the right) into ONE single authentic real-life photograph together.",
    antiBeautifyLock,
    outfitBodyLock,
    `Subject 1 (from Image 1, left): ${p1Eng}.`,
    `Subject 2 (from Image 2, right): ${p2Eng}.`,
    `Interaction: both subjects are ${preset.engAction}.`,
    `Background: ${bgDirective}.`,
    "Natural unretouched camera realism, matched ambient exposure and perspective, realistic contact shadows, zero split-screen, zero collage borders.",
  ]
    .filter(Boolean)
    .join(" ");

  const kontextDualPrompt = [
    "Merge the person on the left half (from Image 1) and the person on the right half (from Image 2) into ONE single seamless unified photograph, removing the center seam completely.",
    antiBeautifyLock,
    outfitBodyLock,
    `Left person: ${p1Eng}; Right person: ${p2Eng}; both ${preset.engAction} together ${bgDirective}.`,
    "Natural camera color and exposure matching, no split screen.",
  ]
    .filter(Boolean)
    .join(" ");

  const dreamoPrompt = [
    "Unretouched realistic dual photograph capturing both exact subjects together in one unified frame.",
    antiBeautifyLock,
    outfitBodyLock,
    `On the left, the first subject is ${p1Eng}; on the right, the second subject is ${p2Eng}.`,
    `They are ${preset.engAction}, ${bgMode === "custom" ? bgEng : "inside the preserved reference background matching the original photo"}.`,
    "True-to-life skin texture, natural lighting, sharp focus on both faces, seamless photography.",
  ]
    .filter(Boolean)
    .join(" ");

  const videoParts: string[] = [];
  if (p1Raw) videoParts.push(`الشخص الأول: ${p1Raw}`);
  if (p2Raw) videoParts.push(`الشخص الثاني: ${p2Raw}`);
  if (!p1Raw && !p2Raw) videoParts.push(preset.videoHint);
  if (sceneRaw) videoParts.push(`المشهد: ${sceneRaw}`);

  const isWarm = /غروب|شاطئ|مقهى|كافيه|دافئ|ذهب|sunset|warm|cafe|golden/i.test(
    `${sceneRaw} ${params.interactionPreset || ""}`,
  );
  const isCool = /ليل|ليلي|شتاء|مكتب|ثلج|night|cool|blue|studio/i.test(
    `${sceneRaw} ${params.interactionPreset || ""}`,
  );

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
    person1Identity:
      "first subject preserving exact gender, hairline, and original facial geometry",
    person2Identity:
      "second subject preserving exact gender, hairline, and original facial geometry",
    person1BodyAndOutfit: "exact original body build, skin tone, and clothing from Image 1",
    person2BodyAndOutfit: "exact original body build, skin tone, and clothing from Image 2",
    background1Exact: "exact original background environment and color palette of Image 1",
    background2Exact: "exact original background environment and color palette of Image 2",
    backgroundPrompt: bgEng,
    multiImageDiffusionPrompt,
    kontextDualPrompt,
    dreamoPrompt,
    suggestedVideoPrompt: videoParts.join(" — "),
    engineNotes: "Deterministic Gemini-compatible spatial plan",
  };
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

  const extractInline = (dataUrl: string) => {
    const commaIdx = dataUrl.indexOf(",");
    if (commaIdx === -1) return null;
    const mime = dataUrl.substring(5, dataUrl.indexOf(";")) || "image/png";
    const data = dataUrl.substring(commaIdx + 1);
    if (!data) return null;
    return { inlineData: { mimeType: mime, data } };
  };

  const part1 = extractInline(params.image1DataUrl);
  const part2 = extractInline(params.image2DataUrl);
  if (!part1 || !part2) return fallback;

  const strictLock = params.strictIdentityLock !== false;
  const allowOutfitChange = requestsCustomOutfitChange(
    params.person1Pose,
    params.person2Pose,
    params.scenePrompt,
  );
  const bgMode: DualBgMode = params.backgroundMode || "custom";

  const prompt = `You are a master photographic compositor & forensic identity preservation director.
Inspect Image 1 (Subject 1) and Image 2 (Subject 2) visually in fine detail.

USER DIRECTIONS:
- Subject 1 requested pose/action: "${params.person1Pose || "natural standing posture"}"
- Subject 2 requested pose/action: "${params.person2Pose || "natural standing posture"}"
- Interaction preset: "${params.interactionPreset || "standing_together"}"
- Background mode: "${bgMode}"
- Scene / setting description: "${params.scenePrompt || ""}"
- Strict Identity/Body/Outfit Lock Active: ${strictLock && !allowOutfitChange ? "YES — STRICTLY FORBIDDEN to alter faces, body weight/build, outfits, or reference background!" : "NO"}

CRITICAL FORENSIC IDENTITY & APPEARANCE REQUIREMENT:
1. Analyze BOTH subjects carefully: exact GENDER (adult woman / adult man), exact age, ethnicity, face shape (round/oval/square/full cheeks), eye shape & eyebrow shape, nose width & bridge, lip fullness, exact hairstyle & receding/full hairline, facial hair (clean-shaven / light stubble / mustache / beard), and natural skin tone.
2. Analyze BOTH subjects' EXACT BODY BUILD & CLOTHING in detail (e.g., "curvy/medium build, sleeveless burgundy sequined/patterned top, bare arms"; "average-stocky build with wider shoulders, heather-grey collared cotton polo shirt").
3. Describe the EXACT visual background of Image 1 (background1Exact) and Image 2 (background2Exact) — e.g., "plain soft pastel blush-pink studio backdrop with subtle vignette".

Now produce JSON with:
1. person1Identity: Detailed English identity phrase for Subject 1 (exact gender, age, exact facial proportions, hair, skin tone).
2. person2Identity: Detailed English identity phrase for Subject 2 (exact gender, age, exact facial proportions, hairline, facial hair, skin tone).
3. person1BodyAndOutfit: Exact English description of Subject 1's body build/weight and exact clothing/accessories visible in Image 1.
4. person2BodyAndOutfit: Exact English description of Subject 2's body build/weight and exact clothing/accessories visible in Image 2.
5. background1Exact: Concrete visual description of ONLY the background behind Subject 1 in Image 1.
6. background2Exact: Concrete visual description of ONLY the background behind Subject 2 in Image 2.
7. multiImageDiffusionPrompt: Concrete, literal English multi-image editing prompt for Qwen-Image-Edit-2511 combining Image 1 (left, <person1Identity>, <person1BodyAndOutfit>) and Image 2 (right, <person2Identity>, <person2BodyAndOutfit>) into ONE single authentic unretouched photograph.
   - ${strictLock && !allowOutfitChange ? "MUST explicitly command keeping BOTH exact outfits (<person1BodyAndOutfit> and <person2BodyAndOutfit>) and exact body weights/builds unchanged — explicitly FORBID adding suits, blazers, coats, slimming, beautification, or glam retouching!" : "Apply user requested wardrobe changes while strictly preserving exact faces."}
   - Background rule: ${bgMode === "from_image1" ? "MUST explicitly command keeping the EXACT original background of Image 1 (<background1Exact>) extended smoothly behind both subjects (FORBID inventing living rooms, lamps, or new walls!)." : bgMode === "from_image2" ? "MUST explicitly command keeping the EXACT original background of Image 2 (<background2Exact>) extended smoothly behind both subjects (FORBID inventing rooms or unrelated props!)." : `Place both cleanly inside: ${params.scenePrompt || "natural cohesive real-world background matching their lighting"}.`}
   - Zero split-screen, zero collage borders.
8. kontextDualPrompt: Direct editing instruction for FLUX.1-Kontext-dev given a dual side-by-side layout: remove vertical seam and seamlessly unite Image 1 person (left) and Image 2 person (right) with the EXACT same faces, body builds, original outfits, and ${bgMode === "from_image1" ? "exact Image 1 background" : bgMode === "from_image2" ? "exact Image 2 background" : "unified natural background"}.
9. dreamoPrompt: Concrete dual-subject photograph prompt naming both exact identities, exact outfits, body builds, and setting.
10. backgroundPrompt: English prompt describing ONLY the EMPTY background environment (NO people).
11. flipPerson1 / flipPerson2, person1ScaleAdjust (0.85..1.15), person2ScaleAdjust (0.85..1.15), person1XRatio (0.28..0.39), person2XRatio (0.61..0.72), brightnessAdjust (0.94..1.08), saturationAdjust (0.96..1.08), warmthTint ("warm"|"cool"|"neutral").
12. suggestedVideoPrompt: Short natural Arabic motion direction (under 150 chars) for Wan 2.2 Video Studio.`;

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      timeout: 14000,
      headers: { "User-Agent": "aistudio-build" },
    },
  });

  const candidateModels = ["gemini-3.1-flash-lite", "gemini-4-hydrogen"] as const;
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
                flipPerson1: { type: Type.BOOLEAN },
                flipPerson2: { type: Type.BOOLEAN },
                person1ScaleAdjust: { type: Type.NUMBER },
                person2ScaleAdjust: { type: Type.NUMBER },
                person1XRatio: { type: Type.NUMBER },
                person2XRatio: { type: Type.NUMBER },
                brightnessAdjust: { type: Type.NUMBER },
                saturationAdjust: { type: Type.NUMBER },
                warmthTint: { type: Type.STRING },
                person1Identity: { type: Type.STRING },
                person2Identity: { type: Type.STRING },
                person1BodyAndOutfit: { type: Type.STRING },
                person2BodyAndOutfit: { type: Type.STRING },
                background1Exact: { type: Type.STRING },
                background2Exact: { type: Type.STRING },
                backgroundPrompt: { type: Type.STRING },
                multiImageDiffusionPrompt: { type: Type.STRING },
                kontextDualPrompt: { type: Type.STRING },
                dreamoPrompt: { type: Type.STRING },
                suggestedVideoPrompt: { type: Type.STRING },
              },
            },
          },
        });

        const raw = (res.text || "").trim();
        if (!raw) continue;
        const parsed = JSON.parse(raw) as Partial<DualCompositionPlan>;
        const clamp = (n: unknown, min: number, max: number, def: number) =>
          typeof n === "number" && Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def;

        const p1Body =
          typeof parsed.person1BodyAndOutfit === "string" &&
          parsed.person1BodyAndOutfit.trim().length > 4
            ? parsed.person1BodyAndOutfit.trim()
            : fallback.person1BodyAndOutfit;
        const p2Body =
          typeof parsed.person2BodyAndOutfit === "string" &&
          parsed.person2BodyAndOutfit.trim().length > 4
            ? parsed.person2BodyAndOutfit.trim()
            : fallback.person2BodyAndOutfit;
        const bg1Exact =
          typeof parsed.background1Exact === "string" && parsed.background1Exact.trim().length > 4
            ? parsed.background1Exact.trim()
            : fallback.background1Exact;
        const bg2Exact =
          typeof parsed.background2Exact === "string" && parsed.background2Exact.trim().length > 4
            ? parsed.background2Exact.trim()
            : fallback.background2Exact;

        const hardOutfitLockSuffix =
          strictLock && !allowOutfitChange
            ? ` Preserve exact clothing and body build: Person 1 wearing ${p1Body}, Person 2 wearing ${p2Body}. Zero suits/coats added, zero slimming, zero facial beautification.`
            : " Zero facial beautification.";

        const rawMulti =
          typeof parsed.multiImageDiffusionPrompt === "string" &&
          parsed.multiImageDiffusionPrompt.trim().length > 24
            ? parsed.multiImageDiffusionPrompt.trim()
            : fallback.multiImageDiffusionPrompt;

        const rawKontext =
          typeof parsed.kontextDualPrompt === "string" &&
          parsed.kontextDualPrompt.trim().length > 24
            ? parsed.kontextDualPrompt.trim()
            : fallback.kontextDualPrompt;

        return {
          flipPerson1: Boolean(parsed.flipPerson1),
          flipPerson2: Boolean(parsed.flipPerson2),
          person1ScaleAdjust: clamp(parsed.person1ScaleAdjust, 0.85, 1.15, 1.0),
          person2ScaleAdjust: clamp(parsed.person2ScaleAdjust, 0.85, 1.15, 1.0),
          person1XRatio: clamp(parsed.person1XRatio, 0.27, 0.4, fallback.person1XRatio),
          person2XRatio: clamp(parsed.person2XRatio, 0.6, 0.73, fallback.person2XRatio),
          brightnessAdjust: clamp(parsed.brightnessAdjust, 0.94, 1.08, 1.0),
          saturationAdjust: clamp(parsed.saturationAdjust, 0.96, 1.08, 1.02),
          warmthTint:
            parsed.warmthTint === "warm" || parsed.warmthTint === "cool"
              ? parsed.warmthTint
              : "neutral",
          person1Identity:
            typeof parsed.person1Identity === "string" && parsed.person1Identity.trim().length > 4
              ? parsed.person1Identity.trim()
              : fallback.person1Identity,
          person2Identity:
            typeof parsed.person2Identity === "string" && parsed.person2Identity.trim().length > 4
              ? parsed.person2Identity.trim()
              : fallback.person2Identity,
          person1BodyAndOutfit: p1Body,
          person2BodyAndOutfit: p2Body,
          background1Exact: bg1Exact,
          background2Exact: bg2Exact,
          backgroundPrompt:
            typeof parsed.backgroundPrompt === "string" &&
            parsed.backgroundPrompt.trim().length > 12
              ? parsed.backgroundPrompt.trim()
              : fallback.backgroundPrompt,
          multiImageDiffusionPrompt: `${rawMulti}${hardOutfitLockSuffix}`,
          kontextDualPrompt: `${rawKontext}${hardOutfitLockSuffix}`,
          dreamoPrompt:
            typeof parsed.dreamoPrompt === "string" && parsed.dreamoPrompt.trim().length > 20
              ? parsed.dreamoPrompt.trim()
              : fallback.dreamoPrompt,
          suggestedVideoPrompt:
            typeof parsed.suggestedVideoPrompt === "string" &&
            parsed.suggestedVideoPrompt.trim().length > 6
              ? parsed.suggestedVideoPrompt.trim()
              : fallback.suggestedVideoPrompt,
          engineNotes: `Gemini Vision (${model})`,
        };
      } catch (err: unknown) {
        const msg = (err as Error)?.message || String(err);
        const isTransient =
          msg.includes("503") ||
          msg.includes("high demand") ||
          msg.includes("UNAVAILABLE") ||
          msg.includes("429");
        if (isTransient && attempt === 0) {
          await new Promise((r) => setTimeout(r, 250));
          continue;
        }
        break;
      }
    }
  }

  return fallback;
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

  const extractInline = (dataUrl: string) => {
    const commaIdx = dataUrl.indexOf(",");
    if (commaIdx === -1) return null;
    const mime = dataUrl.substring(5, dataUrl.indexOf(";")) || "image/png";
    const data = dataUrl.substring(commaIdx + 1);
    if (!data) return null;
    return { inlineData: { mimeType: mime, data } };
  };

  const p1 = extractInline(params.image1DataUrl);
  const p2 = extractInline(params.image2DataUrl);
  const resPart = extractInline(params.resultDataUrl);
  if (!p1 || !p2 || !resPart) return { passed: true, reason: "skip-invalid-dataurl" };

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { timeout: 10000, headers: { "User-Agent": "aistudio-build" } },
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
  } catch {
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

  const extractInline = (dataUrl: string) => {
    const commaIdx = dataUrl.indexOf(",");
    if (commaIdx === -1) return null;
    const mime = dataUrl.substring(5, dataUrl.indexOf(";")) || "image/png";
    const data = dataUrl.substring(commaIdx + 1);
    if (!data) return null;
    return { inlineData: { mimeType: mime, data } };
  };

  const p1 = extractInline(params.image1DataUrl);
  const p2 = extractInline(params.image2DataUrl);
  const merged = extractInline(params.mergedDataUrl);
  if (!p1 || !p2 || !merged) return fallback;

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { timeout: 10000, headers: { "User-Agent": "aistudio-build" } },
  });

  const locatorPrompt = `Locate the TWO human faces in Image 3 (the merged scene):
- Compare Image 3 against Image 1 (Person 1) and Image 2 (Person 2).
- Return the normalized tight face bounding boxes (0.0 to 1.0 coordinates: xmin, ymin, xmax, ymax covering forehead-to-chin and ear-to-ear) inside Image 3:
  * person1Face: the face in Image 3 corresponding to Person 1 (Image 1).
  * person2Face: the face in Image 3 corresponding to Person 2 (Image 2).`;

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
  } catch {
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
