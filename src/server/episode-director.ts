import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";

export type EpisodeDialect = "fusha" | "egyptian" | "gulf" | "levantine" | "english";
export type EpisodeTone = "dramatic" | "epic" | "calm" | "interview";
export type SceneCameraMotion =
  "none" | "zoom_in" | "zoom_out" | "pan_left" | "pan_right" | "orbit";
export type SceneVoiceRole =
  | "auto"
  | "warrior_man"
  | "warrior_woman"
  | "mature_man"
  | "young_man"
  | "mature_woman"
  | "young_girl"
  | "child";

export interface EpisodeDirectorRequest {
  idea: string;
  sceneCount?: number;
  characterName?: string;
  dialect?: EpisodeDialect;
  tone?: EpisodeTone;
  durationPerScene?: 5 | 10;
}

export interface DirectedScene {
  sceneNumber: number;
  titleAr: string;
  motionPromptEn: string;
  cameraMotion: SceneCameraMotion;
  speechText: string;
  voiceRole: SceneVoiceRole;
  emotionCue: string;
  durationSeconds: 5 | 10;
}

export interface EpisodeDirectorResponse {
  ok: boolean;
  title?: string;
  logline?: string;
  visualStyleSummary?: string;
  scenes?: DirectedScene[];
  error?: string;
}

function getDialectGuidance(dialect: EpisodeDialect): string {
  switch (dialect) {
    case "egyptian":
      return "Write all spoken dialogue (speechText) in natural, authentic Egyptian Colloquial Arabic (العامية المصرية الطبيعية) matching the dramatic mood.";
    case "gulf":
      return "Write all spoken dialogue (speechText) in natural Gulf Arabic (اللهجة الخليجية الأصيلة).";
    case "levantine":
      return "Write all spoken dialogue (speechText) in natural Levantine Arabic (اللهجة الشامية).";
    case "english":
      return "Write all spoken dialogue (speechText) in crisp cinematic English.";
    default:
      return "Write all spoken dialogue (speechText) in eloquent Modern Standard Arabic (العربية الفصحى المسموعة والمشكولة جزئياً عند الحاجة).";
  }
}

function buildFallbackEpisodePlan(params: {
  idea: string;
  sceneCount: number;
  durationPerScene: 5 | 10;
  dialect: EpisodeDialect;
  tone: EpisodeTone;
  charHint: string;
}): EpisodeDirectorResponse {
  const { idea, sceneCount, durationPerScene, dialect, tone, charHint } = params;
  const cameraSequence: SceneCameraMotion[] = [
    "zoom_in",
    "pan_right",
    "orbit",
    "zoom_out",
    "pan_left",
    "none",
  ];
  const beatLabelsAr = [
    "المشهد الافتتاحي: شرارة البداية",
    "المشهد الثاني: تصاعد التوتر",
    "المشهد الثالث: المواجهة الحاسمة",
    "المشهد الرابع: نقطة التحول",
    "المشهد الخامس: الذروة الدرامية",
    "المشهد السادس: الخاتمة والنتيجة",
  ];

  const beatEn = [
    "Wide cinematic opening shot establishing the scene atmosphere, dramatic lighting, smooth motion, consistent character wardrobe and environment",
    "Medium tracking shot capturing rising dramatic emotion, expressive facial focus, shifting natural light across the scene, continuous action",
    "Dynamic medium close-up during the pivotal dramatic turning moment, focused emotional expression, subtle wind and environmental depth, continuous lighting",
    "Tight dramatic angle highlighting a decisive realization, warm rim light, realistic motion physics, faithful continuity",
    "Dramatic peak wide-to-medium shot with sweeping atmospheric lighting, sharp visual detail, balanced composition",
    "Closing reflective cinematic shot in calm evening atmosphere, golden-to-cool dramatic contrast, steady framing",
  ];

  const dialogueByDialect: Record<EpisodeDialect, string[]> = {
    egyptian: [
      `اللحظة دي هتغير كل حاجة حوالين ${idea} ومفيش رجوع.`,
      "اسمعني كويس، الخطوة الجاية هي اللي هتحسم مصيرنا.",
      "مهما كان الخطر قدامنا، مش هنتنازل عن حقنا النهارده.",
      "كل شيء اتكشف دلوقتي، ولازم نتحرك بأقصى سرعة.",
      "دي اللحظة اللي استنيناها، خلي عينك على الهدف.",
      "الحكاية لسه مخلصتش، بس إحنا اللي هنكتب نهايتها.",
    ],
    gulf: [
      `هذه اللحظة بتغيّر كل شي حول ${idea} ولا فيه تراجع.`,
      "اسمعني زين، الخطوة الجاية هي اللي تحسم الأمر.",
      "مهما زاد الخطر قدامنا، ثابتين وما نلين أبد.",
      "الحين انكشف كل شي، ولازم نتحرك الحين بسرعة.",
      "هذه ساعة الحسم، ركز وخلك جاهز للمواجهة.",
      "القصة توها ما انتهت، وحنا اللي نكتب نهايتها.",
    ],
    levantine: [
      `هي اللحظة رح تغير كل شي بخصوص ${idea} وما في رجعة.`,
      "اسمعني منيح، الخطوة الجاية هي اللي بتحسم المصير.",
      "مهما كبر الخطر قدامنا، رح نضل ثابتين للاخر.",
      "هلأ انكشف كل شي، ولازم نتحرك بأسرع وقت.",
      "هي ساعة الحقيقة، خليك مركز على الهدف.",
      "الحكاية بعد ما خلصت، بس نحنا رح نرسم نهايتها.",
    ],
    english: [
      `This moment changes everything about ${idea}; there is no turning back.`,
      "Listen closely—our next move decides everything that follows.",
      "No matter the storm ahead, we hold our ground right here.",
      "The truth is finally clear, and we have to act right now.",
      "This is the decisive moment; keep your eyes forward.",
      "The story isn't over yet, and we decide how it ends.",
    ],
    fusha: [
      `هذه اللحظة ستُغيّر مجرى ${idea} ولن يكون هناك تراجع.`,
      "استمع جيداً، فالخطوة القادمة هي التي ستحسم المصير.",
      "مهما اشتدت المخاطر أمامنا، سنثبت حتى النهاية.",
      "لقد اتضحت الحقيقة الآن، وعلينا التحرك دون تردد.",
      "إنها ساعة الحسم الكبرى، فاجعل تركيزك على الهدف.",
      "لم تنتهِ القصة بعد، ونحن من سيكتب فصلها الأخير.",
    ],
  };

  const lines = dialogueByDialect[dialect] || dialogueByDialect.fusha;
  const effectiveCharHint =
    charHint && charHint.includes("distinguished traveler") && !idea.includes("traveler")
      ? `cinematic protagonist in scene reflecting: ${idea}`
      : charHint;
  const charPrefix = effectiveCharHint ? `${effectiveCharHint} in scene, ` : "";
  const scenes: DirectedScene[] = [];

  for (let i = 0; i < sceneCount; i++) {
    scenes.push({
      sceneNumber: i + 1,
      titleAr: beatLabelsAr[i] || `المشهد ${i + 1}`,
      motionPromptEn: `${charPrefix}${beatEn[i % beatEn.length]}, inspired by: ${idea}, tone: ${tone}, 4k cinematic film continuity`,
      cameraMotion: cameraSequence[i % cameraSequence.length] || "none",
      speechText: lines[i % lines.length] || lines[0] || idea,
      voiceRole: "auto",
      emotionCue: tone === "calm" ? "calm reflective" : "dramatic intense",
      durationSeconds: durationPerScene,
    });
  }

  return {
    ok: true,
    title: idea.slice(0, 60),
    logline: `قصة درامية متصلة من ${sceneCount} مشاهد حول ${idea}.`,
    visualStyleSummary:
      "إضاءة سينمائية متناسقة وتدرج لوني موحد مع الحفاظ على ثبات الشخصية والخلفية عبر جميع المشاهد.",
    scenes,
  };
}

export async function generateEpisodePlan(
  req: EpisodeDirectorRequest,
): Promise<EpisodeDirectorResponse> {
  const idea = (req.idea || "").trim();
  if (!idea || idea.length < 4) {
    return {
      ok: false,
      error: "يرجى كتابة فكرة أو ملخص واضح للحلقة أولاً (على الأقل 4 أحرف).",
    };
  }

  const sceneCount = Math.min(6, Math.max(2, Math.round(req.sceneCount || 4)));
  const durationPerScene: 5 | 10 = req.durationPerScene === 10 ? 10 : 5;
  const dialect: EpisodeDialect = req.dialect || "fusha";
  const tone: EpisodeTone = req.tone || "dramatic";
  const charHint = (req.characterName || "").trim();

  const apiKey = (process.env["GEMINI_API_KEY"] || process.env["GOOGLE_API_KEY"] || "").trim();
  if (!apiKey) {
    console.info(
      "[EpisodeDirector] No GEMINI_API_KEY configured; using local episode director plan.",
    );
    return buildFallbackEpisodePlan({
      idea,
      sceneCount,
      durationPerScene,
      dialect,
      tone,
      charHint,
    });
  }

  const maxWordsPerScene = durationPerScene === 10 ? "12-20 words" : "6-11 words";

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      timeout: 20000,
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });

  const systemInstruction = [
    "You are an expert episodic film director and continuity planner for AI video generation (Wan 2.2 Image-to-Video + lip-synced voice acting).",
    `Split the user's episode concept into exactly ${sceneCount} tightly connected sequential scenes (${durationPerScene} seconds each).`,
    "Rules:",
    "1. Maintain strict visual, wardrobe, lighting, and location continuity across every scene so stitching them forms one cohesive short film.",
    "2. Write motionPromptEn in fluent, vivid cinematic English describing character action, facial expression, lighting, environment continuity, and body motion suitable for Wan 2.2 I2V.",
    `3. ${getDialectGuidance(dialect)}`,
    `4. Keep each scene's speechText concise (${maxWordsPerScene}) so it finishes comfortably inside ${durationPerScene} seconds without rushing.`,
    "5. Choose cameraMotion strictly from: none, zoom_in, zoom_out, pan_left, pan_right, orbit.",
    "6. Choose voiceRole strictly from: auto, warrior_man, warrior_woman, mature_man, young_man, mature_woman, young_girl, child.",
    "7. Provide titleAr, title, logline, and visualStyleSummary in clear Arabic.",
    "8. Keep all motionPromptEn descriptions visually grounded, non-violent (unless user explicitly requested harmless historical choreography), and free of gratuitous weapons, blood, injury, or suggestive/filter-triggering words (avoid 'climax', 'gore', 'intimate', 'bloodshed').",
  ].join("\n");

  const promptContent = [
    `Episode idea: ${idea}`,
    charHint ? `Lead character note: ${charHint}` : "",
    `Tone: ${tone}`,
    `Number of scenes: ${sceneCount}`,
    `Duration per scene: ${durationPerScene} seconds`,
  ]
    .filter(Boolean)
    .join("\n");

  const candidateModels = ["gemini-4-hydrogen", "gemini-3.1-flash-lite"] as const;
  let rawText = "";

  for (const model of candidateModels) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const config: Record<string, unknown> = {
          systemInstruction,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING, description: "Arabic episode title" },
              logline: { type: Type.STRING, description: "One-sentence Arabic logline" },
              visualStyleSummary: {
                type: Type.STRING,
                description: "Consistent lighting, wardrobe, and environment note in Arabic",
              },
              scenes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    sceneNumber: { type: Type.INTEGER },
                    titleAr: { type: Type.STRING },
                    motionPromptEn: { type: Type.STRING },
                    cameraMotion: { type: Type.STRING },
                    speechText: { type: Type.STRING },
                    voiceRole: { type: Type.STRING },
                    emotionCue: { type: Type.STRING },
                  },
                  required: [
                    "sceneNumber",
                    "titleAr",
                    "motionPromptEn",
                    "cameraMotion",
                    "speechText",
                    "voiceRole",
                    "emotionCue",
                  ],
                },
              },
            },
            required: ["title", "logline", "visualStyleSummary", "scenes"],
          },
        };

        if (model === "gemini-4-hydrogen") {
          config["thinkingConfig"] = { thinkingLevel: ThinkingLevel.LOW };
        }

        const response = await ai.models.generateContent({
          model,
          contents: promptContent,
          config,
        });

        const txt = (response.text || "").trim();
        if (txt) {
          rawText = txt;
          break;
        }
      } catch (err) {
        const msg = (err as Error)?.message || String(err);
        const isTransient =
          msg.includes("503") ||
          msg.includes("UNAVAILABLE") ||
          msg.includes("high demand") ||
          msg.includes("429") ||
          msg.includes("timeout") ||
          msg.includes("ECONNRESET");
        console.info(
          `[EpisodeDirector] Model ${model} attempt ${attempt + 1} unavailable (${isTransient ? "transient capacity spike" : "switchover"}), advancing fallback...`,
        );
        if (isTransient && attempt === 0) {
          await new Promise((r) => setTimeout(r, 400));
          continue;
        }
        break;
      }
    }
    if (rawText) break;
  }

  if (!rawText) {
    console.info(
      "[EpisodeDirector] Gemini planners unavailable; using local episode director plan.",
    );
    return buildFallbackEpisodePlan({
      idea,
      sceneCount,
      durationPerScene,
      dialect,
      tone,
      charHint,
    });
  }

  try {
    const parsed = JSON.parse(rawText) as {
      title?: string;
      logline?: string;
      visualStyleSummary?: string;
      scenes?: Array<Partial<DirectedScene>>;
    };

    const allowedCamera = new Set<SceneCameraMotion>([
      "none",
      "zoom_in",
      "zoom_out",
      "pan_left",
      "pan_right",
      "orbit",
    ]);
    const allowedVoice = new Set<SceneVoiceRole>([
      "auto",
      "warrior_man",
      "warrior_woman",
      "mature_man",
      "young_man",
      "mature_woman",
      "young_girl",
      "child",
    ]);

    const normalizedScenes: DirectedScene[] = (parsed.scenes || []).map((sc, idx) => {
      const cam = allowedCamera.has(sc.cameraMotion as SceneCameraMotion)
        ? (sc.cameraMotion as SceneCameraMotion)
        : "none";
      const voice = allowedVoice.has(sc.voiceRole as SceneVoiceRole)
        ? (sc.voiceRole as SceneVoiceRole)
        : "auto";
      return {
        sceneNumber: idx + 1,
        titleAr: (sc.titleAr || `المشهد ${idx + 1}`).trim(),
        motionPromptEn: (sc.motionPromptEn || "").trim(),
        cameraMotion: cam,
        speechText: (sc.speechText || "").trim(),
        voiceRole: voice,
        emotionCue: (sc.emotionCue || "dramatic").trim(),
        durationSeconds: durationPerScene,
      };
    });

    if (normalizedScenes.length === 0) {
      return buildFallbackEpisodePlan({
        idea,
        sceneCount,
        durationPerScene,
        dialect,
        tone,
        charHint,
      });
    }

    return {
      ok: true,
      title: (parsed.title || "حلقة جديدة").trim(),
      logline: (parsed.logline || "").trim(),
      visualStyleSummary: (parsed.visualStyleSummary || "").trim(),
      scenes: normalizedScenes,
    };
  } catch {
    console.info("[EpisodeDirector] Structured output mismatch; using local fallback plan.");
    return buildFallbackEpisodePlan({
      idea,
      sceneCount,
      durationPerScene,
      dialect,
      tone,
      charHint,
    });
  }
}
