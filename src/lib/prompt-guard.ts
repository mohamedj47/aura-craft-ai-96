/**
 * Prompt Guard Module — Editorial Photorealism Pre-Processing Layer
 * Opt-in editorial enhancer that scrubs toon/vector artifacts and appends
 * magazine-grade photographic directives while keeping raw user text visible.
 */

export const EDITORIAL_POSITIVE_DIRECTIVES =
  "hyper-realistic, 8k resolution, editorial fashion, magazine quality, film-grain, warm sepia grading, natural skin tone variances, 4:5 vertical editorial composition";

export const EDITORIAL_NEGATIVE_EXCLUSIONS =
  "toon-shading, vector-graphic artifacts, cartoon, anime, cel-shaded, illustration, 3d render, plastic skin, wax figure, airbrushed, blurry, deformed, low quality";

const STYLIZED_REPLACEMENTS: Array<{ pattern: RegExp; replacement: string; label: string }> = [
  {
    pattern: /\b(?:cartoon(?:ish)?|toon[-\s]?shad(?:ing|ed)?)\b/gi,
    replacement: "candid editorial photography",
    label: "cartoon/toon-shading",
  },
  {
    pattern: /\b(?:anime|manga|chibi)\b/gi,
    replacement: "photorealistic editorial portrait",
    label: "anime/manga",
  },
  {
    pattern: /\b(?:vector[-\s]?art|vector[-\s]?graphic|flat\s+illustration)\b/gi,
    replacement: "fine-art studio photograph",
    label: "vector/illustration",
  },
  {
    pattern: /\b(?:3d\s+render|cgi|unreal\s+engine|octane\s+render)\b/gi,
    replacement: "medium-format analog studio photograph",
    label: "3D/CGI",
  },
  {
    pattern: /\b(?:cel[-\s]?shaded|digital\s+painting|oil\s+painting)\b/gi,
    replacement: "natural film photography",
    label: "cel-shaded/painting",
  },
  {
    pattern: /\b(?:plastic\s+skin|airbrushed|porcelain\s+doll)\b/gi,
    replacement: "natural skin pores and texture",
    label: "plastic/airbrushed",
  },
];

export interface PromptGuardResult {
  originalPrompt: string;
  guardedPrompt: string;
  guardedNegativePrompt: string;
  scrubbedTerms: string[];
  applied: boolean;
}

export function applyPromptGuard(
  rawPrompt: string,
  rawNegativePrompt = "",
  enabled = true,
): PromptGuardResult {
  const originalPrompt = rawPrompt.trim();
  const baseNegative = rawNegativePrompt.trim();

  if (!enabled || !originalPrompt) {
    return {
      originalPrompt,
      guardedPrompt: originalPrompt,
      guardedNegativePrompt: baseNegative,
      scrubbedTerms: [],
      applied: false,
    };
  }

  let processed = originalPrompt;
  const scrubbedTerms: string[] = [];

  for (const rule of STYLIZED_REPLACEMENTS) {
    if (rule.pattern.test(processed)) {
      processed = processed.replace(rule.pattern, rule.replacement);
      scrubbedTerms.push(rule.label);
    }
  }

  const lower = processed.toLowerCase();
  const requiredTokens = [
    "hyper-realistic",
    "8k resolution",
    "editorial fashion",
    "magazine quality",
    "film-grain",
    "warm sepia grading",
  ];
  const missingTokens = requiredTokens.filter((token) => !lower.includes(token));

  const guardedPrompt =
    missingTokens.length > 0 ? `${processed}, ${EDITORIAL_POSITIVE_DIRECTIVES}` : processed;

  const negLower = baseNegative.toLowerCase();
  const extraNegs = EDITORIAL_NEGATIVE_EXCLUSIONS.split(",")
    .map((s) => s.trim())
    .filter((term) => term && !negLower.includes(term.toLowerCase()));

  const guardedNegativePrompt = baseNegative
    ? extraNegs.length > 0
      ? `${baseNegative}, ${extraNegs.join(", ")}`
      : baseNegative
    : EDITORIAL_NEGATIVE_EXCLUSIONS;

  return {
    originalPrompt,
    guardedPrompt,
    guardedNegativePrompt,
    scrubbedTerms,
    applied: true,
  };
}

export const REALISM_PRIORITY_KEYWORDS = [
  "Cinematic",
  "8k",
  "Photographic",
  "Raw",
  "Deep Depth of Field",
] as const;

export interface RealismWeightedResult {
  originalPrompt: string;
  finalPrompt: string;
  finalNegativePrompt: string;
  mode: "hyper-realism" | "creative-abstraction";
  realismWeight: number;
  activeKeywords: string[];
  scrubbedTerms: string[];
  directBackendMode: boolean;
}

export function buildRealismWeightedPrompt(params: {
  prompt: string;
  negativePrompt?: string;
  isHyperRealism: boolean;
  realismWeight: number;
  aspectRatio?: string;
  warmSepiaGrade?: boolean;
}): RealismWeightedResult {
  const originalPrompt = params.prompt.trim();
  const baseNegative = (params.negativePrompt || "").trim();
  const weight = Math.max(0, Math.min(100, Math.round(params.realismWeight)));

  if (!originalPrompt) {
    return {
      originalPrompt: "",
      finalPrompt: "",
      finalNegativePrompt: baseNegative,
      mode: params.isHyperRealism ? "hyper-realism" : "creative-abstraction",
      realismWeight: weight,
      activeKeywords: [],
      scrubbedTerms: [],
      directBackendMode: !params.isHyperRealism,
    };
  }

  if (!params.isHyperRealism) {
    return {
      originalPrompt,
      finalPrompt: originalPrompt,
      finalNegativePrompt: baseNegative,
      mode: "creative-abstraction",
      realismWeight: weight,
      activeKeywords: [],
      scrubbedTerms: [],
      directBackendMode: true,
    };
  }

  let processed = originalPrompt;
  const scrubbedTerms: string[] = [];

  for (const rule of STYLIZED_REPLACEMENTS) {
    if (rule.pattern.test(processed)) {
      processed = processed.replace(rule.pattern, rule.replacement);
      scrubbedTerms.push(rule.label);
    }
  }

  const lower = processed.toLowerCase();
  const activeKeywords: string[] = [...REALISM_PRIORITY_KEYWORDS];

  if (weight >= 75) {
    activeKeywords.push(
      "hyper-realistic editorial photography",
      "natural skin pores and micro-texture",
      "medium-format lens optical clarity",
    );
  } else if (weight >= 40) {
    activeKeywords.push("editorial studio photography", "authentic natural lighting");
  }

  if (params.warmSepiaGrade !== false) {
    activeKeywords.push("warm sepia golden-hour diffusion", "subtle analog film grain");
  }

  if (params.aspectRatio === "4:5") {
    activeKeywords.push("4:5 vertical editorial portrait framing");
  }

  const missingAdditions = activeKeywords.filter((kw) => !lower.includes(kw.toLowerCase()));
  const finalPrompt =
    missingAdditions.length > 0 ? `${processed}, ${missingAdditions.join(", ")}` : processed;

  const negLower = baseNegative.toLowerCase();
  const extraNegs = EDITORIAL_NEGATIVE_EXCLUSIONS.split(",")
    .map((s) => s.trim())
    .filter((term) => term && !negLower.includes(term.toLowerCase()));

  const finalNegativePrompt = baseNegative
    ? extraNegs.length > 0
      ? `${baseNegative}, ${extraNegs.join(", ")}`
      : baseNegative
    : EDITORIAL_NEGATIVE_EXCLUSIONS;

  return {
    originalPrompt,
    finalPrompt,
    finalNegativePrompt,
    mode: "hyper-realism",
    realismWeight: weight,
    activeKeywords,
    scrubbedTerms,
    directBackendMode: false,
  };
}
