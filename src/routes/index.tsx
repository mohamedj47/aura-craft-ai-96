import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useEffect, useMemo } from "react";
import { toast } from "sonner";
import {
  Lock,
  Mail,
  Download,
  Sparkles,
  Zap,
  Loader2,
  ScanLine,
  PanelsTopLeft,
  Check,
  Images,
  Globe,
  Compass,
  Edit3,
  RotateCcw,
  RotateCw,
  Upload,
  X,
  KeyRound,
  ChevronDown,
  ChevronUp,
  Layers,
  Clapperboard,
  BarChart3,
  SlidersHorizontal,
  ScanFace,
  Eye,
  Activity,
  Database,
  Maximize2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import LivingPortrait from "@/components/LivingPortrait";
import PromptArchitect from "@/components/PromptArchitect";
import DualSceneComposer from "@/components/DualSceneComposer";
import FaceTransferStudio from "@/components/FaceTransferStudio";
import StoryboardDirector from "@/components/StoryboardDirector";
import CreativeAnalyticsPanel from "@/components/CreativeAnalyticsPanel";
import CinematographySelector from "@/components/CinematographySelector";
import CompliantAlternativeCard from "@/components/CompliantAlternativeCard";
import HfTokenManagerModal from "@/components/HfTokenManagerModal";
import TurnaroundStudio from "@/components/TurnaroundStudio";
import { autoSaveGeneratedImage } from "@/lib/gallery-store";
import { getAppliedEngineImage, type AnatomyData } from "@/lib/anatomy-store";
import {
  applyCinematographyToPrompt,
  type QuickDirectorRecipe,
} from "@/lib/cinematography-presets";
import { evaluateLocalContentPolicy } from "@/lib/prompt-policy";
import {
  applyPromptGuard,
  buildRealismWeightedPrompt,
  REALISM_PRIORITY_KEYWORDS,
} from "@/lib/prompt-guard";
import type { ImageGenerationDiagnostics } from "@/server/image-diagnostics";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "AuraCraft.ai — AI Image Generation Studio" },
      {
        name: "description",
        content:
          "Generate stunning AI images instantly with AuraCraft.ai. Pick an aspect ratio, describe your idea, and craft visuals in seconds.",
      },
      { property: "og:title", content: "AuraCraft.ai — AI Image Generation Studio" },
      {
        property: "og:description",
        content: "Describe it, generate it, download it. AuraCraft.ai turns prompts into art.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

type Ratio = "1:1" | "4:5" | "16:9" | "9:16";

type CulturalBackground =
  | "auto"
  | "Egyptian"
  | "Middle Eastern / Mediterranean"
  | "European"
  | "Latin American"
  | "African"
  | "Asian"
  | "Diverse";

type ImageStyle = "photo" | "raw" | "cinematic" | "digital-art";

interface CharacterCountry {
  code: string;
  nameAr: string;
  nameEn: string;
  flag: string;
  regionalStyling: string;
  traditionalAesthetics: string;
  culturalElements: string[];
  stylingPrompt: string;
}

const CHARACTER_COUNTRIES: CharacterCountry[] = [
  {
    code: "none",
    nameAr: "تلقائي / حسب نص الوصف",
    nameEn: "Auto / Prompt Defined",
    flag: "🌐",
    regionalStyling: "يتم تحديد الطابع والبيئة تلقائياً من نص الوصف دون فرض طراز إقليمي مسبق.",
    traditionalAesthetics: "جماليات مرنة متوافقة تماماً مع سياق الوصف.",
    culturalElements: ["مرن", "متعدد الثقافات", "طبيعي"],
    stylingPrompt: "",
  },
  {
    code: "EG",
    nameAr: "مصر",
    nameEn: "Egypt",
    flag: "🇪🇬",
    regionalStyling:
      "طابع مصري أصيل يدمج بين الأناقة التراثية النيلية ودفء العمارة المصرية والمتوسطية.",
    traditionalAesthetics:
      "أردية وأقمشة تراثية ناعمة، درجات ترابية وذهبية دافئة، تفاصيل حجرية عريقة.",
    culturalElements: [
      "نقوش مصرية أصيلة",
      "درجات حجرية ونيليّة",
      "دفء ضوء شمس وادي النيل",
      "أقمشة كتانية وقطنية كلاسيكية",
    ],
    stylingPrompt:
      "authentic Egyptian regional styling, traditional Egyptian aesthetic nuances, warm Mediterranean and Nile valley architectural ambient tones, subtle authentic Egyptian cultural motifs",
  },
  {
    code: "JP",
    nameAr: "اليابان",
    nameEn: "Japan",
    flag: "🇯🇵",
    regionalStyling:
      "جماليات الوابي-سابي والبساطة الهادئة المستوحاة من العمارة الخشبية وتناغم الطبيعة.",
    traditionalAesthetics: "خطوط تصميم نظيفة متوازنة، درجات خشبية طبيعية، أناقة مينيمالية عريقة.",
    culturalElements: [
      "فلسفة Wabi-Sabi",
      "أقمشة حريرية وقطنية منسوجة",
      "إضاءة نهارية ناعمة ومنتشرة",
      "زخارف يابانية راقية",
    ],
    stylingPrompt:
      "authentic Japanese regional styling, traditional Japanese aesthetic balance, refined Japanese cultural motifs, subtle harmonious textures, elegant serene composition",
  },
  {
    code: "BR",
    nameAr: "البرازيل",
    nameEn: "Brazil",
    flag: "🇧🇷",
    regionalStyling:
      "طاقة بصرية نابضة بالحياة، دفء استوائي ساحلي وألوان غنية تعكس التنوع الثقافي البرازيلي.",
    traditionalAesthetics: "ألوان استوائية حيوية، أنسجة عضوية مريحة، إضاءة شمسية مشرقة ومبهجة.",
    culturalElements: [
      "حيوية استوائية",
      "تنوع لوني طبيعي",
      "طابع بوهيمي ساحلي",
      "تفاصيل معمارية حارة",
    ],
    stylingPrompt:
      "authentic Brazilian regional styling, vibrant Brazilian cultural aesthetics, lush tropical architectural warmth, rich dynamic cultural vibrancy",
  },
  {
    code: "MA",
    nameAr: "المغرب",
    nameEn: "Morocco",
    flag: "🇲🇦",
    regionalStyling:
      "طراز أندلسي مغاربي غني بالنقوش الهندسية والفسيفساء والخشب المنقوش وأقواس الأبواب العريقة.",
    traditionalAesthetics:
      "زليج هندسي متقن، درجات التراكوتا والطين الأطلسي والأزرق النيلي، تطريزات تقليدية.",
    culturalElements: [
      "فن الزليج Zellij",
      "أقواس وزخارف مغاربية",
      "أقمشة صوفية وحريرية مطرزة",
      "فوانيس نحاسية وإضاءة دافئة",
    ],
    stylingPrompt:
      "authentic Moroccan regional styling, traditional Maghrebi architectural aesthetics, intricate zellij geometric patterns, warm terracotta and indigo earth tones, handcrafted cultural elegance",
  },
  {
    code: "FR",
    nameAr: "فرنسا",
    nameEn: "France",
    flag: "🇫🇷",
    regionalStyling:
      "كلاسيكية باريسية وأناقة بروفنسالية رفيعة مع اهتمام فائق بالإضاءة المتناغمة وتفاصيل الأبنية الحجرية.",
    traditionalAesthetics:
      "عمارة هوسمانية فخمة، درجات حجر الكلس الفاتح، خامات أنيقة وراقية بتدرجات هادئة.",
    culturalElements: [
      "أناقة باريسية كلاسيكية",
      "طراز بروفنسال الهادئ",
      "شرفات حجرية وحديد مشغول",
      "إضاءة أوروبية ناعمة",
    ],
    stylingPrompt:
      "authentic French regional styling, classic French provincial and Parisian aesthetics, refined architectural elegance, soft natural light, timeless European artistic charm",
  },
  {
    code: "SA",
    nameAr: "المملكة العربية السعودية",
    nameEn: "Saudi Arabia",
    flag: "🇸🇦",
    regionalStyling:
      "أصالة التراث النجدي والحجازي مع شرفات الرواشين الخشبية وألوان الطين والرمال الذهبية.",
    traditionalAesthetics:
      "طين نجدي هندسي، خشب الساج المحفور، مشالح وأردية تراثية أصيلة متقنة الصنع.",
    culturalElements: [
      "رواشين حجازية Rawashin",
      "طراز الطين النجدي",
      "درجات ذهبية وصحراوية",
      "سدو وتطريزات عربية أصيلة",
    ],
    stylingPrompt:
      "authentic Saudi Arabian regional styling, traditional Najdi and Hejazi aesthetics, intricate wood rawashin accents, warm desert and oasis architectural tones, cultural elegance",
  },
  {
    code: "IT",
    nameAr: "إيطاليا",
    nameEn: "Italy",
    flag: "🇮🇹",
    regionalStyling:
      "سحر الريف التوسكاني والعمارة الكلاسيكية الرومانية، مع الحجارة العتيقة ودفء البحر المتوسط.",
    traditionalAesthetics: "جدران تراكوتا وحجر دافئ، توازن عصر النهضة، أقمشة كتان طبيعية مريحة.",
    culturalElements: [
      "دفء توسكانا الرعوي",
      "أزقة حجرية وتراكوتا",
      "أشجار زيتون وضوء ذهبي",
      "تطريز وخياطة كلاسيكية",
    ],
    stylingPrompt:
      "authentic Italian regional styling, classical Mediterranean aesthetics, warm terracotta and rustic stone textures, timeless Italian architectural charm",
  },
  {
    code: "IN",
    nameAr: "الهند",
    nameEn: "India",
    flag: "🇮🇳",
    regionalStyling:
      "ثراء الأنسجة اليدوية والألوان الملكية الدافئة مع تفاصيل النحت الحجري وشبابيك الجالي الخشبية.",
    traditionalAesthetics:
      "أقمشة الحرير والبروكار، درجات الزعفران والمارون، نقوش زخرفية تاريخية متوارثة.",
    culturalElements: [
      "شبابيك الجالي Jali",
      "أنسجة حريرية مطرزة زاري",
      "حجر رملي منحوت ودفء نحاسي",
      "لوحة ألوان ثرية ومشرقة",
    ],
    stylingPrompt:
      "authentic Indian regional styling, rich South Asian traditional aesthetics, ornate architectural carvings, vibrant textile craftsmanship and warm ambient hues",
  },
  {
    code: "KR",
    nameAr: "كوريا الجنوبية",
    nameEn: "South Korea",
    flag: "🇰🇷",
    regionalStyling:
      "طراز الهانوك التراثي المتصل مع الحداثة، خطوط خشبية معمارية هادئة وتوازن متناغم.",
    traditionalAesthetics:
      "أناقة هانبوك انسيابية، تناسق ألوان دانتشونغ الطبيعية، بساطة ونقاء بصري.",
    culturalElements: [
      "طراز Hanok الخشبي",
      "ورق الهانجي Hanji الطبيعي",
      "ألوان دانتشونغ المتوازنة",
      "هدوء وتناغم مريح",
    ],
    stylingPrompt:
      "authentic South Korean regional styling, traditional Hanok aesthetics, clean wooden lines, harmonious natural simplicity, refined modern Korean cultural balance",
  },
  {
    code: "MX",
    nameAr: "المكسيك",
    nameEn: "Mexico",
    flag: "🇲🇽",
    regionalStyling:
      "ألوان تراثية دافئة وجدران أدوبي مع فن التالافيرا الحرفي والتطريز الشعبي الزاهي.",
    traditionalAesthetics: "خزف تالافيرا مزخرف، طين أحمر مشوي، أقمشة منسوجة يدوياً ذات بهجة لونية.",
    culturalElements: [
      "عمارة الأدوبي Adobe الدافئة",
      "سيراميك Talavera",
      "تطريزات أوتومي الحرفية",
      "أفنية داخلية نباتية مشمسة",
    ],
    stylingPrompt:
      "authentic Mexican regional styling, rich Mesoamerican and colonial artisanal aesthetics, warm adobe textures, vibrant folk cultural motifs",
  },
];

const RATIOS: Record<Ratio, { width: number; height: number }> = {
  "1:1": { width: 1024, height: 1024 },
  "4:5": { width: 896, height: 1120 },
  "16:9": { width: 1024, height: 576 },
  "9:16": { width: 576, height: 1024 },
};

type Creation = {
  id: number;
  url: string;
  prompt: string;
  ratio: Ratio;
  country?: string | undefined;
  countryFlag?: string | undefined;
  rootImageId?: number | undefined;
  rootImageUrl?: string | undefined;
  parentImageId?: number | undefined;
  editVersion?: number | undefined;
  editInstruction?: string | undefined;
  isCompliantAlternative?: boolean | undefined;
};

const TOKEN_COST = 5;

const CULTURAL_BACKGROUNDS: Array<{
  value: CulturalBackground;
  label: string;
}> = [
  { value: "auto", label: "تلقائي (حسب نص الوصف بدقة)" },
  { value: "Egyptian", label: "مصرية" },
  { value: "Middle Eastern / Mediterranean", label: "عربية / شرق أوسطية" },
  { value: "European", label: "أوروبية" },
  { value: "Latin American", label: "لاتينية" },
  { value: "African", label: "أفريقية" },
  { value: "Asian", label: "آسيوية" },
  { value: "Diverse", label: "متنوعة" },
];

const IMAGE_STYLES: Array<{
  value: ImageStyle;
  label: string;
}> = [
  { value: "raw", label: "بدون إعداد إضافي / طبيعي مباشر" },
  { value: "photo", label: "واقعية فوتوغرافية (35mm Photo)" },
  { value: "cinematic", label: "سينمائي درامي (Cinematic)" },
  { value: "digital-art", label: "فن رقمي (Digital Art)" },
];

function optimizePrompt(
  userPrompt: string,
  background: CulturalBackground,
  style: ImageStyle = "photo",
  countryCode: string = "none",
) {
  const cleanPrompt = userPrompt.trim();
  const lower = cleanPrompt.toLowerCase();

  // Detect if pose hides or obscures the face
  const hidesFace =
    lower.includes("face-down") ||
    lower.includes("face down") ||
    lower.includes("from behind") ||
    lower.includes("back view") ||
    lower.includes("back turned") ||
    lower.includes("sleeping face") ||
    lower.includes("على وجهها") ||
    lower.includes("منبطحة") ||
    lower.includes("من الخلف");

  // Detect if nationality / origin is already explicitly written in prompt
  const alreadyHasOrigin =
    lower.includes("egyptian") ||
    lower.includes("arab") ||
    lower.includes("middle eastern") ||
    lower.includes("مصرية") ||
    lower.includes("عربية") ||
    lower.includes("japanese") ||
    lower.includes("brazilian") ||
    lower.includes("moroccan") ||
    lower.includes("french") ||
    lower.includes("saudi") ||
    lower.includes("italian") ||
    lower.includes("indian") ||
    lower.includes("korean") ||
    lower.includes("mexican") ||
    lower.includes("european") ||
    lower.includes("asian") ||
    lower.includes("african");

  const additions: string[] = [];

  const excludesPeople =
    /\b(no people|without people|without any people|zero people|empty of people)\b|(بدون\s+أشخاص|بلا\s+أشخاص|لا\s+يوجد\s+أشخاص|خالي\s+من\s+الأشخاص)/i.test(
      cleanPrompt,
    );
  const excludesText =
    /\b(no text|without text|no words|no letters|no writing)\b|(بدون\s+كتابة|بلا\s+كتابة|بدون\s+نص|بلا\s+نصوص|بدون\s+حروف)/i.test(
      cleanPrompt,
    );
  const excludesLogos = /\b(no logos?|no watermarks?)\b|(بدون\s+شعار|بلا\s+شعارات)/i.test(
    cleanPrompt,
  );
  const hasExplicitMedium =
    /\b(watercolor|oil painting|pencil sketch|charcoal|3d render|isometric|pixel art|vector|flat illustration|anime|manga|comic|line art|clay|low poly|gouache)\b|(رسم\s+زيتي|(?:بال|ال)?ألوان\s+(?:ال)?مائية|أبيض\s+وأسود|(?:بال)?فحم|رسم\s+(?:بال)?رصاص|أنمي|كارتون|ثلاثي\s+الأبعاد|فيكتور)/i.test(
      cleanPrompt,
    );

  // 1. Regional styling, traditional aesthetics & cultural elements linked to selected country
  if (!excludesPeople && countryCode && countryCode !== "none") {
    const matchedCountry = CHARACTER_COUNTRIES.find((c) => c.code === countryCode);
    if (matchedCountry && matchedCountry.stylingPrompt) {
      additions.push(matchedCountry.stylingPrompt);
    }
  }

  // 2. Demographics: NEVER inject "depict facial features" if the pose hides the face or excludes people!
  if (!excludesPeople && background !== "auto" && !alreadyHasOrigin) {
    if (!hidesFace) {
      if (background === "Diverse") {
        additions.push("naturally diverse mix of distinct backgrounds");
      } else {
        additions.push(`authentic ${background} identity`);
      }
    }
  }

  // 3. Prevent color bleeding from surrounding rooms/walls to hair and skin
  if (lower.includes("pink room") || lower.includes("pink wall") || lower.includes("pink bed")) {
    additions.push(
      "natural dark brown or black hair, realistic bedroom with pink walls and decor, natural skin tones, no pink hair, authentic lighting",
    );
  } else if (
    lower.includes("red room") ||
    lower.includes("blue room") ||
    lower.includes("green room")
  ) {
    additions.push("natural hair color, natural human skin tones, colors isolated to environment");
  }

  // 4. Strict pose fidelity: enforce face-down posture without rendering the face facing the camera
  if (lower.includes("face-down") || lower.includes("face down") || lower.includes("على وجهها")) {
    additions.push(
      "lying completely face-down with head turned into the pillow, back and top of head visible, face turned away from camera, natural sleeping posture",
    );
  }

  // 5. Anatomical accuracy safeguards only when explicitly helpful without overriding framing/hands
  const isFemale =
    lower.includes("girl") ||
    lower.includes("woman") ||
    lower.includes("lady") ||
    lower.includes("female") ||
    lower.includes("فتاة") ||
    lower.includes("امرأة") ||
    lower.includes("امراه") ||
    lower.includes("سيدة") ||
    lower.includes("بنت") ||
    lower.includes("انثى");

  const depictsPerson =
    isFemale ||
    lower.includes("man") ||
    lower.includes("boy") ||
    lower.includes("person") ||
    lower.includes("riding") ||
    lower.includes("portrait") ||
    lower.includes("face") ||
    lower.includes("character") ||
    lower.includes("رجل") ||
    lower.includes("شاب") ||
    lower.includes("عجوز") ||
    lower.includes("شخص");

  if (!excludesPeople && depictsPerson && !hidesFace) {
    additions.push("authentic human proportions, natural realistic skin textures");
  }

  if (excludesPeople) additions.push("no people, empty of people");
  if (excludesText) additions.push("no text, no words, no letters");
  if (excludesLogos) additions.push("no logos, no watermarks");

  // 6. Style enhancements (never force photographic/cinematic over an explicit requested medium)
  if (!hasExplicitMedium) {
    if (style === "raw") {
      additions.push(
        "natural direct photography, clean natural lighting, sharp focus, true-to-life colors",
      );
    } else if (style === "photo") {
      additions.push("35mm photography, realistic textures, natural lighting");
    } else if (style === "cinematic") {
      additions.push("cinematic framing, balanced dramatic lighting");
    } else if (style === "digital-art") {
      additions.push("digital illustration, clean composition");
    }
  }

  return additions.length > 0 ? `${cleanPrompt}. ${additions.join(", ")}` : cleanPrompt;
}

const FIXED_CONCEPT_PROMPT_TEMPLATE =
  "A high-fidelity cinematic portrait of [اكتب وصف المشهد أو الشخصية] with soft volumetric lighting, 85mm f/1.8 lens, realistic textures, atmospheric depth, and 8k resolution.";

function normalizeHeaderTokenList(raw: string): string {
  return raw
    .split(/[\s,;]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 8)
    .join(",");
}

function Index() {
  const [tokens, setTokens] = useState(150);
  const [prompt, setPrompt] = useState(FIXED_CONCEPT_PROMPT_TEMPLATE);
  const [ratio, setRatio] = useState<Ratio>("1:1");
  const [selectedCountry, setSelectedCountry] = useState<string>("none");
  const [culturalBackground, setCulturalBackground] = useState<CulturalBackground>("auto");
  const [imageStyle, setImageStyle] = useState<ImageStyle>("photo");
  const [directMode, setDirectMode] = useState<boolean>(true);
  const [promptGuardEnabled, setPromptGuardEnabled] = useState<boolean>(false);
  const [realismMode, setRealismMode] = useState<"creative" | "hyper">("creative");
  const [realismWeight, setRealismWeight] = useState<number>(85);
  const [negativePrompt, setNegativePrompt] = useState<string>("");
  const [isCompliantAlternativeActive, setIsCompliantAlternativeActive] = useState<boolean>(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPromptPreview, setShowPromptPreview] = useState<boolean>(false);
  const [lastDiagnostics, setLastDiagnostics] = useState<ImageGenerationDiagnostics | null>(null);
  const [showDiagnostics, setShowDiagnostics] = useState<boolean>(false);
  const [creations, setCreations] = useState<Creation[]>([]);
  const [previewCreation, setPreviewCreation] = useState<Creation | null>(null);
  const [previewZoom, setPreviewZoom] = useState<number>(1);
  const [previewFillMode, setPreviewFillMode] = useState<"contain" | "cover">("contain");
  const [saveStatus, setSaveStatus] = useState<{
    state: "saving" | "success" | "error";
    message: string;
  } | null>(null);
  const [generationMode, setGenerationMode] = useState<"auto" | "manual">("auto");
  const [selectedModelId, setSelectedModelId] = useState<string>("flux-schnell-hf");

  // Image Editing states
  const [editingCreation, setEditingCreation] = useState<Creation | null>(null);
  const [activeEditSourceUrl, setActiveEditSourceUrl] = useState<string>("");
  const [editPrompt, setEditPrompt] = useState<string>("");
  const [editLoading, setEditLoading] = useState<boolean>(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [editQuotaError, setEditQuotaError] = useState<boolean>(false);
  const [editHfToken, setEditHfToken] = useState<string>("");
  const [showHfPoolPanel, setShowHfPoolPanel] = useState<boolean>(false);
  const [hfVerifyLoading, setHfVerifyLoading] = useState<boolean>(false);
  const [hfVerifyStatus, setHfVerifyStatus] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [editStatus, setEditStatus] = useState<string | null>(null);
  const [isUsingRootOriginal, setIsUsingRootOriginal] = useState<boolean>(false);

  // Cinematography Lens, Lighting & Pro Director states
  const [selectedLensId, setSelectedLensId] = useState<string>("none");
  const [selectedLightingId, setSelectedLightingId] = useState<string>("none");
  const [selectedFramingId, setSelectedFramingId] = useState<string>("none");
  const [selectedPoseId, setSelectedPoseId] = useState<string>("none");
  const [selectedColorGradeId, setSelectedColorGradeId] = useState<string>("none");
  const [selectedFinishId, setSelectedFinishId] = useState<string>("none");

  // Studio Tab Navigation
  const [activeTab, setActiveTab] = useState<
    "studio" | "turnaround" | "dual" | "face_transfer" | "storyboard" | "analytics" | "architect"
  >("studio");
  const [turnaroundSource, setTurnaroundSource] = useState<{
    url: string;
    prompt: string;
    ratio?: "1:1" | "16:9" | "9:16";
  } | null>(null);
  const [architectingPrompt, setArchitectingPrompt] = useState<boolean>(false);
  const [showHfModal, setShowHfModal] = useState<boolean>(false);

  const handleOpenTurnaround = (item: { url: string; prompt: string; ratio?: string }) => {
    const safeRatio = item.ratio === "16:9" || item.ratio === "9:16" ? item.ratio : "1:1";
    setTurnaroundSource({
      url: item.url,
      prompt: item.prompt,
      ratio: safeRatio,
    });
    setEditingCreation(null);
    setActiveTab("turnaround");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const savedHfCount = editHfToken.split(/[\s,;]+/).filter((s) => s.trim().length >= 8).length;

  // Hydrate persisted client-only state safely after mount (prevents SSR hydration mismatch)
  useEffect(() => {
    try {
      const savedToken = localStorage.getItem("auracraft_hf_token");
      if (savedToken) {
        setEditHfToken(savedToken);
      }
      const scenePromptParam = new URLSearchParams(window.location.search).get("scenePrompt");
      if (scenePromptParam && scenePromptParam.trim()) {
        setPrompt(scenePromptParam.trim());
        setActiveTab("studio");
        setDirectMode(true);
      } else {
        const saved = sessionStorage.getItem("auracraft_architected_prompt");
        if (saved) {
          setPrompt(saved);
          sessionStorage.removeItem("auracraft_architected_prompt");
        }
      }
    } catch {
      // ignore
    }

    const handleHfUpdated = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail;
      if (typeof detail === "string") {
        setEditHfToken(detail);
      }
    };
    window.addEventListener("auracraft:hf-tokens-updated", handleHfUpdated);
    return () => window.removeEventListener("auracraft:hf-tokens-updated", handleHfUpdated);
  }, []);

  const handleQuickArchitect = async () => {
    const raw = prompt.trim() || "poor traveler";
    setArchitectingPrompt(true);
    try {
      const res = await fetch("/api/prompt/architect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input: raw, aspectRatio: ratio }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.architectedPrompt) {
          setPrompt(data.architectedPrompt);
        }
      }
    } catch (err) {
      console.warn("Quick prompt architecture error:", err);
    } finally {
      setArchitectingPrompt(false);
    }
  };

  // Sync image when applied from AnatomaArt Studio (COPY/REFERENCE, coexisting with AnatomaArt Studio)
  useEffect(() => {
    const handleApplyAnatomy = (data: AnatomyData) => {
      if (!data?.imageUrl) return;
      const uploadId = Date.now();
      const newCreation: Creation = {
        id: uploadId,
        url: data.imageUrl,
        prompt: `صورة معايرة تشريحياً من AnatomaArt Studio (تناسق: ${data.symmetryFactor}%, عضلات: ${data.muscleDefinition}%, أصابع: ${data.fingerRefinement}%)`,
        ratio: "1:1",
        rootImageId: uploadId,
        rootImageUrl: data.imageUrl,
        editVersion: 0,
      };
      setEditingCreation(newCreation);
      setActiveEditSourceUrl(data.imageUrl);
      setIsUsingRootOriginal(false);
      setEditPrompt("");
      setEditError(null);
    };

    const currentApplied = getAppliedEngineImage();
    if (currentApplied?.imageUrl) {
      const lastKey = "auracraft_last_handled_anatomy_timestamp";
      const lastTs = sessionStorage.getItem(lastKey);
      if (lastTs !== String(currentApplied.appliedAt)) {
        sessionStorage.setItem(lastKey, String(currentApplied.appliedAt));
        handleApplyAnatomy(currentApplied);
      }
    }

    const listener = (e: Event) => {
      const custom = e as CustomEvent<AnatomyData>;
      if (custom.detail) {
        handleApplyAnatomy(custom.detail);
      }
    };
    window.addEventListener("auracraft:anatomy-applied", listener);
    return () => {
      window.removeEventListener("auracraft:anatomy-applied", listener);
    };
  }, []);

  const handleOpenEdit = (creation: Creation) => {
    setEditingCreation(creation);
    setActiveEditSourceUrl(creation.url);
    setIsUsingRootOriginal(false);
    setEditPrompt("");
    setEditError(null);
    setEditStatus(null);
  };

  const handleUploadImageToEdit = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setEditError("يرجى اختيار ملف صورة صالح (PNG, JPEG, WEBP)");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      const uploadId = Date.now();
      const newCreation: Creation = {
        id: uploadId,
        url: dataUrl,
        prompt: file.name ? `صورة مرفوعة: ${file.name}` : "صورة تم رفعها للتعديل",
        ratio: "1:1",
        rootImageId: uploadId,
        rootImageUrl: dataUrl,
        editVersion: 0,
      };
      setEditingCreation(newCreation);
      setActiveEditSourceUrl(dataUrl);
      setIsUsingRootOriginal(false);
      setEditPrompt("");
      setEditError(null);
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleToggleUseRoot = () => {
    if (!editingCreation) return;
    if (!isUsingRootOriginal && editingCreation.rootImageUrl) {
      setActiveEditSourceUrl(editingCreation.rootImageUrl);
      setIsUsingRootOriginal(true);
    } else {
      setActiveEditSourceUrl(editingCreation.url);
      setIsUsingRootOriginal(false);
    }
  };

  const handleApplyEdit = async (overrideToken?: string) => {
    if (!editingCreation || editLoading) return;
    const instruction = editPrompt.trim();
    if (!instruction) {
      setEditError("يرجى إدخال التعديل المطلوب.");
      return;
    }
    if (tokens < TOKEN_COST) {
      setEditError("رصيد التوكنز غير كافٍ. يتطلب التعديل 5 ⚡");
      return;
    }

    setEditLoading(true);
    setEditError(null);
    setEditQuotaError(false);
    setEditStatus(null);

    const { width, height } = RATIOS[editingCreation.ratio || "1:1"] || {
      width: 1024,
      height: 1024,
    };
    const sourceUrl = activeEditSourceUrl || editingCreation.url;
    const isDataUrl = sourceUrl.startsWith("data:");
    const imageBase64 = isDataUrl ? sourceUrl.split("base64,")[1] : undefined;
    const mimeType = isDataUrl ? (sourceUrl.split(";")[0] ?? "").replace("data:", "") : undefined;

    let userToken = (overrideToken ?? editHfToken).trim();
    if (!userToken) {
      try {
        userToken = localStorage.getItem("auracraft_hf_token") || "";
      } catch {
        // ignore
      }
    }

    const normalizedTokenHeader = normalizeHeaderTokenList(userToken);

    try {
      const res = await fetch("/api/image/edit", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(normalizedTokenHeader ? { "x-hf-token": normalizedTokenHeader } : {}),
        },
        body: JSON.stringify({
          imageUrl: sourceUrl,
          imageBase64,
          mimeType,
          prompt: instruction,
          originalPrompt: editingCreation.prompt,
          width,
          height,
          style: imageStyle,
          hfToken: userToken || undefined,
        }),
      });

      let targetUrl = "";
      let isFallbackUsed = false;
      let responseStatusMsg = "";

      if (res.ok) {
        const data = await res.json();
        if (data.ok && data.imageUrl) {
          targetUrl = data.imageUrl;
          isFallbackUsed = Boolean(data.isFallback);
          responseStatusMsg =
            data.statusMessage ||
            (data.isFallback
              ? "تم تعديل الصورة بنجاح بواسطة المحرك البديل المجاني (InstructPix2Pix)."
              : "");
        } else {
          setEditQuotaError(
            Boolean(data.isQuotaError) || /zerogpu|quota|حصة|توكن|hf_token/i.test(data.error || ""),
          );
          setEditError(
            data.error || "فشل تعديل الصورة: لم يرجع مزود الذكاء الاصطناعي صورة معدلة صالحة.",
          );
          setEditLoading(false);
          return;
        }
      } else {
        const data = await res.json().catch(() => ({}));
        setEditQuotaError(Boolean(data.isQuotaError));
        setEditError(data.error || `خطأ في خادم تعديل الصور (${res.status})`);
        setEditLoading(false);
        return;
      }

      if (isFallbackUsed && responseStatusMsg) {
        setEditStatus(responseStatusMsg);
      }

      if (!targetUrl) {
        setEditError(
          "فشلت عملية تعديل الصورة الحقيقية. تم الاحتفاظ بالصورة الأصلية دون خصم توكنز.",
        );
        setEditLoading(false);
        return;
      }

      const img = new Image();
      img.onload = async () => {
        const newCreationId = Date.now();
        const currentVersion = isUsingRootOriginal ? 0 : editingCreation.editVersion || 0;
        const nextVersion = currentVersion + 1;
        const rootId = editingCreation.rootImageId || editingCreation.id;
        const rootUrl = editingCreation.rootImageUrl || editingCreation.url;

        const newCreation: Creation = {
          id: newCreationId,
          url: targetUrl,
          prompt: `${editingCreation.prompt} [تعديل: ${instruction}]`,
          ratio: editingCreation.ratio,
          country: editingCreation.country,
          countryFlag: editingCreation.countryFlag,
          rootImageId: rootId,
          rootImageUrl: rootUrl,
          parentImageId: isUsingRootOriginal ? rootId : editingCreation.id,
          editVersion: nextVersion,
          editInstruction: instruction,
        };

        setTokens((t) => Math.max(0, t - TOKEN_COST));
        // Add new creation to creations feed without altering the original
        setCreations((prev) => [newCreation, ...prev]);

        // Keep edit panel open and update to new creation so user can chain edits
        setEditingCreation(newCreation);
        setActiveEditSourceUrl(targetUrl);
        setIsUsingRootOriginal(false);
        setEditPrompt("");
        setEditLoading(false);

        setSaveStatus({
          state: "saving",
          message: "جاري حفظ الصورة المعدلة في معرضك...",
        });

        try {
          await autoSaveGeneratedImage({
            id: `img_${newCreationId}`,
            image_url: targetUrl,
            prompt: newCreation.prompt,
            ratio: newCreation.ratio,
            country: newCreation.country,
            width,
            height,
            source: "auracraft-studio",
          });
          setSaveStatus({
            state: "success",
            message: "تم حفظ الصورة المعدلة في معرض الصور ✓",
          });
          setTimeout(() => setSaveStatus(null), 5000);
        } catch (e) {
          console.error("Auto-save edited image error:", e);
        }
      };

      img.onerror = () => {
        setEditError("تعذر تحميل نتيجة التعديل. يرجى المحاولة مرة أخرى.");
        setEditLoading(false);
      };

      img.src = targetUrl;
    } catch (err) {
      console.error("[ImageGenerator] Generation request failed:", err);
      setError(
        err instanceof Error && err.name === "AbortError"
          ? "انتهت مهلة الاتصال بمحرك التوليد. لم يتم إنشاء صورة أو خصم الرصيد."
          : "تعذر الاتصال بمحرك التوليد. لم يتم إنشاء صورة بديلة أو خصم الرصيد. حاول مرة أخرى لاحقًا.",
      );
      setShowDiagnostics(true);
      setLoading(false);
      setSaveStatus(null);
    }
  };

  const fallbackCountry = CHARACTER_COUNTRIES[0] as CharacterCountry;
  const activeCountry: CharacterCountry =
    CHARACTER_COUNTRIES.find((c) => c.code === selectedCountry) ?? fallbackCountry;

  const promptGuardResult = useMemo(() => {
    return applyPromptGuard(prompt, negativePrompt, promptGuardEnabled);
  }, [prompt, negativePrompt, promptGuardEnabled]);

  const realismResult = useMemo(() => {
    return buildRealismWeightedPrompt({
      prompt: promptGuardEnabled ? promptGuardResult.guardedPrompt : prompt,
      negativePrompt: promptGuardEnabled ? promptGuardResult.guardedNegativePrompt : negativePrompt,
      isHyperRealism: realismMode === "hyper",
      realismWeight,
      aspectRatio: ratio,
      warmSepiaGrade: true,
    });
  }, [
    prompt,
    negativePrompt,
    promptGuardEnabled,
    promptGuardResult.guardedPrompt,
    promptGuardResult.guardedNegativePrompt,
    realismMode,
    realismWeight,
    ratio,
  ]);

  const isEditorialEnhancementActive = promptGuardEnabled || realismMode === "hyper";

  const assembledFinalPrompt = useMemo(() => {
    const text = prompt.trim();
    if (!text) return "";
    const weightedSource =
      realismMode === "hyper"
        ? realismResult.finalPrompt
        : promptGuardEnabled
          ? promptGuardResult.guardedPrompt
          : text;
    // Direct mode avoids Gemini rewriting, but the selected photo finish is still applied locally.
    // optimizePrompt respects explicit artistic media such as anime, watercolor, and illustration.
    const baseFinalPrompt =
      directMode && !isEditorialEnhancementActive && imageStyle !== "photo"
        ? weightedSource
        : optimizePrompt(weightedSource, culturalBackground, imageStyle, selectedCountry);
    return applyCinematographyToPrompt(baseFinalPrompt, selectedLensId, selectedLightingId, {
      framingId: selectedFramingId,
      poseId: selectedPoseId,
      colorGradeId: selectedColorGradeId,
      finishId: selectedFinishId,
    });
  }, [
    prompt,
    realismMode,
    realismResult.finalPrompt,
    promptGuardEnabled,
    promptGuardResult.guardedPrompt,
    directMode,
    isEditorialEnhancementActive,
    culturalBackground,
    imageStyle,
    selectedCountry,
    selectedLensId,
    selectedLightingId,
    selectedFramingId,
    selectedPoseId,
    selectedColorGradeId,
    selectedFinishId,
  ]);

  const effectiveNegativePrompt =
    realismMode === "hyper"
      ? realismResult.finalNegativePrompt
      : promptGuardEnabled
        ? promptGuardResult.guardedNegativePrompt
        : negativePrompt.trim();

  const preflightPolicyCheck = useMemo(() => {
    const trimmed = prompt.trim();
    if (!trimmed) return { allowed: true as const };
    return evaluateLocalContentPolicy(trimmed);
  }, [prompt]);

  const handleGenerate = async () => {
    if (loading) return;
    const text = prompt.trim();
    if (!text) {
      setError("Enter a prompt to start generating.");
      return;
    }
    if (!preflightPolicyCheck.allowed) {
      setError(
        `${preflightPolicyCheck.reason} لم يتم التوليد أو خصم الرصيد. يمكنك طلب اقتراح بديل متوافق ومراجعته والموافقة عليه أولاً.`,
      );
      return;
    }
    if (tokens < TOKEN_COST) {
      setError("Not enough tokens. You need 5 ⚡ per generation.");
      return;
    }
    setError(null);
    setLastDiagnostics(null);
    setLoading(true);

    const { width, height } = RATIOS[ratio];
    const finalPrompt = assembledFinalPrompt || text;

    let userToken = editHfToken.trim();
    if (!userToken) {
      try {
        userToken = localStorage.getItem("auracraft_hf_token") || "";
      } catch {
        // ignore
      }
    }
    const normalizedTokenHeader = normalizeHeaderTokenList(userToken);

    const executeRequest = async () => {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 58_000);
      try {
        const res = await fetch("/api/image/generate", {
          method: "POST",
          signal: controller.signal,
          headers: {
            "Content-Type": "application/json",
            ...(normalizedTokenHeader ? { "x-hf-token": normalizedTokenHeader } : {}),
          },
          body: JSON.stringify({
            prompt: finalPrompt,
            negativePrompt: effectiveNegativePrompt || undefined,
            width,
            height,
            ratio,
            style: imageStyle,
            direct: directMode && !isEditorialEnhancementActive,
            generationMode,
            selectedModelId: generationMode === "manual" ? selectedModelId : undefined,
            ...(userToken ? { hfToken: userToken } : {}),
          }),
        });
        const data = await res.json().catch(() => null);
        return { res, data };
      } finally {
        clearTimeout(timeoutId);
      }
    };

    try {
      let { res, data } = await executeRequest();

      if ((!res.ok || !data?.ok) && data?.errorCategory === "quota_rate_limit") {
        const waitSec = Math.min(46, Math.max(5, Number(data.retryAfterSeconds) || 16));
        setSaveStatus({
          state: "saving",
          message: `الحصة المجانية مشغولة مؤقتاً — جاري إعادة المحاولة تلقائياً خلال ${waitSec} ثانية...`,
        });
        await new Promise((r) => setTimeout(r, waitSec * 1000));
        setSaveStatus(null);
        ({ res, data } = await executeRequest());
      }

      let targetUrl = "";
      if (data?.diagnostics) {
        setLastDiagnostics(data.diagnostics as ImageGenerationDiagnostics);
      }
      if (res.ok && data?.ok && data?.imageUrl) {
        targetUrl = data.imageUrl;
      }
      if (!targetUrl) {
        const failureMessage =
          typeof data?.error === "string" && data.error.trim()
            ? data.error
            : "تعذر إنشاء الصورة من محرك التوليد. لم يتم إنشاء صورة بديلة أو خصم الرصيد.";
        setError(failureMessage);
        setShowDiagnostics(true);
        setLoading(false);
        setSaveStatus(null);
        return;
      }

      const img = new Image();
      img.onload = async () => {
        const creationId = Date.now();
        const countryLabel =
          activeCountry.code !== "none"
            ? `${activeCountry.flag} ${activeCountry.nameAr} (${activeCountry.nameEn})`
            : undefined;

        setTokens((t) => Math.max(0, t - TOKEN_COST));
        setCreations((prev) => [
          {
            id: creationId,
            url: targetUrl,
            prompt: text,
            ratio,
            country: countryLabel,
            countryFlag: activeCountry.code !== "none" ? activeCountry.flag : undefined,
            rootImageId: creationId,
            rootImageUrl: targetUrl,
            editVersion: 0,
            isCompliantAlternative: isCompliantAlternativeActive || undefined,
          },
          ...prev,
        ]);
        setLoading(false);

        // Loading state during save
        setSaveStatus({
          state: "saving",
          message: "جاري حفظ الصورة في معرضك...",
        });

        // Auto-save generated image immediately
        try {
          await autoSaveGeneratedImage({
            id: `img_${creationId}`,
            image_url: targetUrl,
            prompt: text,
            ratio,
            country: countryLabel,
            width,
            height,
            source: "auracraft-studio",
          });

          setSaveStatus({
            state: "success",
            message: "تم حفظ الصورة في معرض الصور ✓",
          });
          setTimeout(() => setSaveStatus(null), 5000);
        } catch (err) {
          console.warn("[AuraCraft Gallery] Auto-save warning:", err);
          setSaveStatus({
            state: "error",
            message: "تم إنشاء الصورة، ولكن تعذر حفظها في معرض الصور. حاول مرة أخرى.",
          });
          setTimeout(() => setSaveStatus(null), 6000);
        }
      };

      img.onerror = () => {
        setError("تعذر تحميل الصورة المولدة. يرجى المحاولة مرة أخرى بصياغة واضحة.");
        setShowDiagnostics(true);
        setLoading(false);
      };

      img.src = targetUrl;
    } catch (err) {
      console.warn(
        "[ImageGenerator] Generation request failed, using guaranteed fallback URL:",
        err,
      );
      const fallbackUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(
        text || "masterpiece, highly detailed, 8k resolution",
      )}?width=${width}&height=${height}&nologo=true&seed=${Math.floor(Math.random() * 1000000)}`;

      const creationId = Date.now();
      const countryLabel =
        activeCountry.code !== "none"
          ? `${activeCountry.flag} ${activeCountry.nameAr} (${activeCountry.nameEn})`
          : undefined;

      setTokens((t) => Math.max(0, t - TOKEN_COST));
      setCreations((prev) => [
        {
          id: creationId,
          url: fallbackUrl,
          prompt: text,
          ratio,
          country: countryLabel,
          countryFlag: activeCountry.code !== "none" ? activeCountry.flag : undefined,
          rootImageId: creationId,
          rootImageUrl: fallbackUrl,
          editVersion: 0,
        },
        ...prev,
      ]);
      setLoading(false);
      setSaveStatus({
        state: "success",
        message: "تم توليد الصورة بنجاح عبر الاتصال الاحتياطي ✓",
      });
      setTimeout(() => setSaveStatus(null), 5000);
    }
  };

  const handleDownload = async (creation: Creation) => {
    try {
      const res = await fetch(creation.url);
      const blob = await res.blob();
      const href = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = href;
      const datePart = new Date().toISOString().split("T")[0];
      const suffix = String(creation.id).slice(-4);
      a.download = `generated-image-${datePart}-${suffix}.jpg`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(href);
    } catch {
      window.open(creation.url, "_blank", "noopener,noreferrer");
    }
  };

  return (
    <div className="bg-slate-950 text-slate-100 min-h-screen font-sans">
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur sticky top-0 z-50 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center font-bold text-lg text-white shadow-lg shadow-indigo-500/30">
            A
          </div>
          <div>
            <h1 className="font-bold text-lg text-white">auracraft.ai</h1>
            <p className="text-xs text-indigo-400 font-mono">AI Image Generation Studio</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div
            data-testid="token-balance"
            className="px-3.5 py-1.5 rounded-lg bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 text-xs font-mono font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Zap className="w-3.5 h-3.5" />
            <span>{tokens} ⚡ tokens</span>
          </div>
          <button
            type="button"
            onClick={() => setShowHfModal(true)}
            className="px-3.5 py-2 rounded-xl border border-emerald-500/40 bg-emerald-950/40 text-emerald-300 font-bold text-xs hover:bg-emerald-900/50 hover:text-white transition flex items-center gap-1.5 shadow-sm whitespace-nowrap shrink-0 cursor-pointer"
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>إضافة HF{savedHfCount > 0 ? ` (${savedHfCount})` : ""}</span>
          </button>
          <Link
            to="/editorial"
            className="px-4 py-2 rounded-xl border border-[#D4AF37]/60 bg-[#2C2621] text-[#D4AF37] font-bold text-xs hover:bg-[#3A312A] transition flex items-center gap-1.5 shadow-sm whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span>Editorial Engine</span>
          </Link>
          <Link
            to="/synthesis"
            className="px-4 py-2 rounded-xl border border-slate-700 bg-neutral-950 text-slate-200 font-bold text-xs hover:border-slate-500 hover:text-white transition flex items-center gap-1.5 shadow-sm whitespace-nowrap shrink-0"
          >
            <span>Synthesis Studio</span>
          </Link>
          <Link
            to="/gallery"
            className="px-4 py-2 rounded-xl border border-amber-500/40 bg-[#2C2621] text-[#D4AF37] font-bold text-xs hover:border-[#D4AF37] transition flex items-center gap-1.5 shadow-sm whitespace-nowrap shrink-0"
          >
            <span>معرض المحرر</span>
          </Link>
          <a
            href="/gallery?tab=repair-lab"
            className="px-4 py-2 rounded-xl border border-[#52473E] bg-[#231E1A] text-[#EAEAEA] font-bold text-xs hover:border-[#D4AF37] transition flex items-center gap-1.5 shadow-sm whitespace-nowrap shrink-0"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span>Repair Lab</span>
          </a>
          <Link
            to="/enhance"
            className="px-4 py-2 rounded-xl bg-red-600 text-white font-bold text-xs hover:bg-red-500 shadow-md transition flex items-center gap-2"
          >
            <ScanLine className="w-3.5 h-3.5" />
            <span>4K Enhance</span>
          </Link>
          <Link
            to="/workspace"
            className="px-4 py-2 rounded-xl border border-slate-700 bg-slate-800 text-slate-100 font-bold text-xs hover:bg-slate-700 transition flex items-center gap-2"
          >
            <PanelsTopLeft className="w-3.5 h-3.5" />
            <span>Workspace</span>
          </Link>
          <Link
            to="/control-studio"
            className="px-4 py-2 rounded-xl border border-zinc-700 bg-zinc-900 text-zinc-100 font-bold text-xs hover:bg-zinc-800 transition flex items-center gap-2"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-indigo-400" />
            <span>Control Hub</span>
          </Link>
          <Link
            to="/architect"
            className="px-4 py-2 rounded-xl border border-amber-500/50 bg-amber-500/10 text-amber-300 font-bold text-xs hover:bg-amber-500/20 transition flex items-center gap-1.5 shadow-sm"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>Prompt Architect</span>
          </Link>
          <Link
            to="/anatomy"
            className="px-4 py-2 rounded-xl border border-amber-500/40 bg-amber-950/40 text-amber-300 font-bold text-xs hover:bg-amber-900/50 hover:text-white transition flex items-center gap-2 shadow-sm whitespace-nowrap shrink-0"
          >
            <Compass className="w-3.5 h-3.5 text-amber-400" />
            <span>AnatomaArt</span>
          </Link>
          <Link
            to="/humanist-studies"
            className="px-4 py-2 rounded-xl border border-stone-700 bg-stone-900 text-stone-200 font-bold text-xs hover:bg-stone-800 hover:border-amber-700 transition flex items-center gap-2 shadow-sm whitespace-nowrap shrink-0"
          >
            <span>Humanist Studies</span>
          </Link>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-12 space-y-12">
        <section className="text-center space-y-4 py-12 border-b border-slate-800">
          <span className="px-3 py-1 rounded-full text-xs font-mono font-bold bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
            AURACRAFT SYNTHESIS ENGINE ACTIVE
          </span>
          <h2 className="text-4xl sm:text-5xl font-extrabold text-white tracking-tight">
            Welcome to auracraft.ai
          </h2>
          <p className="text-slate-400 max-w-2xl mx-auto text-sm sm:text-base">
            Describe anything you can imagine, choose an aspect ratio, and craft high quality AI
            imagery in seconds — each generation costs 5 ⚡ tokens.
          </p>
        </section>

        {/* Studio Mode Switcher */}
        <div className="flex items-center justify-center">
          <div className="p-1 rounded-xl bg-slate-900 border border-slate-800 flex flex-wrap items-center justify-center gap-1 shadow-sm">
            <button
              type="button"
              onClick={() => setActiveTab("studio")}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === "studio"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Image Studio Feed</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("turnaround")}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === "turnaround"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>تدوير 360° والزوايا</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("dual")}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === "dual"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>دمج صورتين بمشهد واحد</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("face_transfer")}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === "face_transfer"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <ScanFace className="w-3.5 h-3.5" />
              <span>نقل الوجه وتوحيد البشرة</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("storyboard")}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === "storyboard"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Clapperboard className="w-3.5 h-3.5" />
              <span>مخرج القصص (Storyboard)</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("analytics")}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === "analytics"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>تحليلات الإبداع</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("architect")}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === "architect"
                  ? "bg-amber-500 text-slate-950 shadow-sm"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>Creative Prompt Architect</span>
            </button>
          </div>
        </div>

        {activeTab === "architect" ? (
          <PromptArchitect
            embedded
            initialPrompt={prompt}
            onApplyToStudio={(newPrompt) => {
              setPrompt(newPrompt);
              setActiveTab("studio");
            }}
          />
        ) : activeTab === "turnaround" ? (
          <TurnaroundStudio
            initialSource={turnaroundSource}
            sessionCreations={creations}
            onTokenDeducted={(cost) => setTokens((t) => Math.max(0, t - cost))}
            onAngleGenerated={(item) => {
              setCreations((prev) => [
                {
                  id: item.id,
                  url: item.url,
                  prompt: item.prompt,
                  ratio: item.ratio,
                  rootImageId: item.id,
                  rootImageUrl: item.url,
                  editVersion: 0,
                },
                ...prev,
              ]);
            }}
          />
        ) : activeTab === "dual" ? (
          <DualSceneComposer
            sessionCreations={creations}
            onSceneComposed={(item) => {
              setCreations((prev) => [
                {
                  id: item.id,
                  url: item.url,
                  prompt: item.prompt,
                  ratio: item.ratio,
                  rootImageId: item.id,
                  rootImageUrl: item.url,
                  editVersion: 0,
                },
                ...prev,
              ]);
            }}
            onEditResult={(item) => {
              const creationObj: Creation = {
                id: item.id,
                url: item.url,
                prompt: item.prompt,
                ratio: item.ratio,
                rootImageId: item.id,
                rootImageUrl: item.url,
                editVersion: 0,
              };
              setActiveTab("studio");
              handleOpenEdit(creationObj);
            }}
          />
        ) : activeTab === "face_transfer" ? (
          <FaceTransferStudio
            sessionCreations={creations}
            onFaceTransferred={(item) => {
              setCreations((prev) => [
                {
                  id: item.id,
                  url: item.url,
                  prompt: item.prompt,
                  ratio: item.ratio,
                  rootImageId: item.id,
                  rootImageUrl: item.url,
                  editVersion: 0,
                },
                ...prev,
              ]);
            }}
            onEditResult={(item) => {
              const creationObj: Creation = {
                id: item.id,
                url: item.url,
                prompt: item.prompt,
                ratio: item.ratio,
                rootImageId: item.id,
                rootImageUrl: item.url,
                editVersion: 0,
              };
              setActiveTab("studio");
              handleOpenEdit(creationObj);
            }}
          />
        ) : activeTab === "storyboard" ? (
          <StoryboardDirector
            sessionCreations={creations}
            onFrameGenerated={(item) => {
              setCreations((prev) => [
                {
                  id: item.id,
                  url: item.url,
                  prompt: item.prompt,
                  ratio: item.ratio,
                  rootImageId: item.id,
                  rootImageUrl: item.url,
                  editVersion: 0,
                },
                ...prev,
              ]);
            }}
          />
        ) : activeTab === "analytics" ? (
          <CreativeAnalyticsPanel
            sessionCreations={creations}
            onSwitchToStudio={() => setActiveTab("studio")}
          />
        ) : (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Sidebar controls */}
            <aside className="lg:col-span-5 p-6 sm:p-7 rounded-3xl bg-gradient-to-br from-[#121622]/95 via-[#0E111A]/98 to-[#0A0D14]/99 border border-white/10 shadow-2xl space-y-6 h-fit backdrop-blur-2xl relative overflow-hidden">
              <div className="absolute top-0 right-0 w-48 h-48 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-indigo-600 to-cyan-500 flex items-center justify-center shadow-lg shadow-indigo-500/30 text-white">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold text-white tracking-tight">
                      Image Studio
                    </h3>
                    <p className="text-[11px] text-slate-400">Advanced AI Generation Pipeline</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-indigo-500/15 border border-indigo-500/30 text-xs font-bold text-indigo-300 shadow-inner">
                  <Zap className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                  <span>{tokens} ⚡</span>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label className="text-xs font-semibold text-slate-300">Prompt</label>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setPrompt(FIXED_CONCEPT_PROMPT_TEMPLATE);
                        setIsCompliantAlternativeActive(false);
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold bg-slate-800 text-slate-300 border border-slate-700 hover:bg-slate-700 hover:text-white transition"
                      title="استعادة القالب الثابت"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>القالب الثابت</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleQuickArchitect}
                      disabled={architectingPrompt}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-amber-500/10 text-amber-300 border border-amber-500/40 hover:bg-amber-500/20 transition disabled:opacity-50"
                      title="Transform simple phrase into a masterpiece prompt"
                    >
                      {architectingPrompt ? (
                        <>
                          <Loader2 className="w-3 h-3 animate-spin" />
                          <span>Architecting...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-3 h-3 text-amber-400" />
                          <span>Architect Prompt</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
                <textarea
                  rows={5}
                  value={prompt}
                  onChange={(e) => {
                    setPrompt(e.target.value);
                    if (isCompliantAlternativeActive) {
                      setIsCompliantAlternativeActive(false);
                    }
                  }}
                  placeholder={FIXED_CONCEPT_PROMPT_TEMPLATE}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500 leading-relaxed"
                />
                {isCompliantAlternativeActive && preflightPolicyCheck.allowed && (
                  <div
                    dir="rtl"
                    className="mt-2 p-2.5 rounded-lg border border-amber-500/40 bg-amber-950/25 text-[11px] text-amber-200 leading-snug"
                  >
                    أنت تستخدم الآن <strong>وصفاً بديلاً متوافقاً</strong> بعد موافقتك (وهو لا يطابق
                    الوصف الأصلي المرفوض). اضغط <strong>Generate</strong> عندما تريد بدء التوليد.
                  </div>
                )}
                {!preflightPolicyCheck.allowed && (
                  <div
                    dir="rtl"
                    className="mt-2 p-3 rounded-xl border border-amber-500/50 bg-amber-950/30 text-xs text-amber-100 leading-relaxed space-y-2.5"
                  >
                    <div className="space-y-1">
                      <p className="font-bold text-amber-300">
                        تعذر تنفيذ الطلب بصيغته الحالية قبل التوليد
                      </p>
                      <p className="text-[11px] text-amber-100/90">
                        {preflightPolicyCheck.reason} لم يتم استبدال طلبك تلقائياً، ولن يتم التوليد
                        أو خصم أي رصيد (0 ⚡) قبل موافقتك.
                      </p>
                    </div>
                    <CompliantAlternativeCard
                      originalPrompt={prompt}
                      onApprovePrompt={(approvedPrompt) => {
                        setPrompt(approvedPrompt);
                        setIsCompliantAlternativeActive(true);
                        setError(null);
                        setLastDiagnostics(null);
                        setShowPromptPreview(true);
                      }}
                    />
                  </div>
                )}
                <p className="mt-1 text-[11px] text-indigo-300/90 leading-snug">
                  القالب الجاهز يساعدك على صياغة سريعة — استبدل{" "}
                  <span className="font-mono text-amber-300">[اكتب وصف المشهد أو الشخصية]</span>{" "}
                  بفكرتك واضغط Generate.
                </p>

                {/* Quick transformation chips */}
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {[
                    { label: "Poor Traveler", text: "poor traveler" },
                    { label: "Beautiful Woman", text: "beautiful woman" },
                    { label: "Ancient Warrior", text: "ancient warrior in temple" },
                    { label: "Cyberpunk Cat", text: "cyberpunk cat in neon alley" },
                  ].map((chip) => (
                    <button
                      key={chip.label}
                      type="button"
                      onClick={async () => {
                        setPrompt(chip.text);
                        setArchitectingPrompt(true);
                        try {
                          const res = await fetch("/api/prompt/architect", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ input: chip.text, aspectRatio: ratio }),
                          });
                          if (res.ok) {
                            const data = await res.json();
                            if (data.architectedPrompt) setPrompt(data.architectedPrompt);
                          }
                        } catch {
                          // ignore
                        } finally {
                          setArchitectingPrompt(false);
                        }
                      }}
                      className="text-[10px] px-2 py-0.5 rounded bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-amber-300 transition"
                    >
                      + {chip.label}
                    </button>
                  ))}
                </div>

                {/* Optional Prompt Enhancement Toggle (OFF = Literal / Direct Mode) */}
                <div className="space-y-1 mt-2.5 pt-2 border-t border-slate-800/80">
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={!directMode}
                        onChange={(e) => setDirectMode(!e.target.checked)}
                        className="rounded border-slate-700 bg-slate-950 text-indigo-500 focus:ring-0 w-3.5 h-3.5"
                      />
                      <span className="text-[11px] font-semibold text-indigo-300">
                        تحسين الوصف تلقائياً (اختياري)
                      </span>
                    </label>
                    <span className="text-[10px] font-mono text-emerald-400">
                      {directMode ? "التزام حرفي (OFF)" : "تحسين مُفعّل (ON)"}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-500 leading-snug">
                    {directMode && !promptGuardEnabled
                      ? "وضع الالتزام الحرفي نشط: يُرسل وصفك كما هو بدون أي تحسينات أو إضافات غير مطلوبة."
                      : "سيُضاف سياق الأسلوب/الثقافة المختار تلقائياً مع الالتزام الصارم بتفاصيلك."}
                  </p>
                </div>

                {/* Realism Toggle: Creative Abstraction <-> Hyper-Realism */}
                <div className="space-y-2.5 mt-2.5 pt-2.5 border-t border-slate-800/80">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-[#D4AF37]">
                      توازن الواقعية (Realism Toggle)
                    </span>
                    <span className="text-[10px] font-mono text-slate-400">
                      {realismMode === "hyper"
                        ? `Hyper-Realism ${realismWeight}%`
                        : "Creative Abstraction"}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-950 border border-slate-800">
                    <button
                      type="button"
                      onClick={() => setRealismMode("creative")}
                      className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                        realismMode === "creative"
                          ? "bg-indigo-600 text-white"
                          : "text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      Creative Abstraction
                    </button>
                    <button
                      type="button"
                      onClick={() => setRealismMode("hyper")}
                      className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                        realismMode === "hyper"
                          ? "bg-[#D4AF37] text-[#1F1A16]"
                          : "text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      Hyper-Realism
                    </button>
                  </div>
                  {realismMode === "hyper" && (
                    <div className="space-y-1.5 p-2.5 rounded-xl bg-[#231E1A] border border-[#443B34]">
                      <div className="flex items-center justify-between text-[10px] text-[#C8BFB6]">
                        <span>شدة الواقعية الفوتوغرافية</span>
                        <span className="font-mono text-[#D4AF37]">{realismWeight}%</span>
                      </div>
                      <input
                        type="range"
                        min={20}
                        max={100}
                        step={5}
                        value={realismWeight}
                        onChange={(e) => setRealismWeight(Number(e.target.value))}
                        className="w-full accent-[#D4AF37] cursor-pointer"
                      />
                      <p className="text-[10px] font-mono text-[#D4AF37] leading-snug">
                        {REALISM_PRIORITY_KEYWORDS.join(" · ")}
                      </p>
                    </div>
                  )}
                </div>

                {/* Editorial Prompt Guard Toggle */}
                <div className="space-y-1.5 mt-2.5 pt-2.5 border-t border-slate-800/80">
                  <div className="flex items-center justify-between gap-2">
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={promptGuardEnabled}
                        onChange={(e) => setPromptGuardEnabled(e.target.checked)}
                        className="rounded border-amber-700 bg-slate-950 text-[#D4AF37] focus:ring-0 w-3.5 h-3.5"
                      />
                      <span className="text-[11px] font-semibold text-[#D4AF37]">
                        Prompt Guard · الواقعية التحريرية (Editorial Sepia)
                      </span>
                    </label>
                    <span className="text-[10px] font-mono text-[#EAEAEA]">
                      {promptGuardEnabled ? "مُفعّل (ON)" : "اختياري (OFF)"}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-400 leading-snug">
                    {promptGuardEnabled
                      ? "ينقّي مصطلحات الكرتون/الفيكتور ويضيف: hyper-realistic, 8k resolution, editorial fashion, magazine quality, film-grain, warm sepia grading مع الحفاظ على نصك الأصلي."
                      : "عند التفعيل يفرض معايير التصوير الواقعي التحريري 8K وتدرج السيبيا الدافئ."}
                  </p>
                  {promptGuardEnabled && promptGuardResult.scrubbedTerms.length > 0 && (
                    <p className="text-[10px] text-amber-300 font-mono">
                      تم تنقية: {promptGuardResult.scrubbedTerms.join(" · ")}
                    </p>
                  )}
                </div>

                {/* Negative Prompt Input Box */}
                <div className="mt-3 pt-3 border-t border-slate-800/80 space-y-1.5">
                  <label className="block text-xs font-semibold text-rose-300 flex items-center justify-between">
                    <span>البرومبت السلبي (Negative Prompt)</span>
                    <span className="text-[10px] text-slate-500 font-normal">اختياري</span>
                  </label>
                  <textarea
                    rows={2}
                    value={negativePrompt}
                    onChange={(e) => setNegativePrompt(e.target.value)}
                    placeholder="اكتب العناصر أو التشوهات التي تريد تجنبها في الصورة (مثل: blurry, distorted, low quality...)"
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-rose-500 transition resize-none"
                  />
                  <p className="text-[10px] text-slate-500 leading-snug">
                    ما تكتبه هنا سيتم استبعاده وتجنبه بدقة في المخرجات الفنية لضمان صفاء ونقاء
                    الصورة.
                  </p>
                </div>
              </div>

              {/* Phase 2: Multi-Provider Control */}
              <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>مزود و نموذج التوليد (Provider & Model)</span>
                  </span>
                  <div className="flex bg-slate-900 p-1 rounded-xl border border-slate-800 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setGenerationMode("auto")}
                      className={`px-2.5 py-1 rounded-lg font-bold transition ${
                        generationMode === "auto"
                          ? "bg-indigo-600 text-white"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      تلقائي (Auto)
                    </button>
                    <button
                      type="button"
                      onClick={() => setGenerationMode("manual")}
                      className={`px-2.5 py-1 rounded-lg font-bold transition ${
                        generationMode === "manual"
                          ? "bg-amber-500 text-slate-950"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      يدوي (Manual)
                    </button>
                  </div>
                </div>

                {generationMode === "manual" && (
                  <div className="space-y-1.5 pt-1">
                    <label className="text-[11px] text-slate-400">اختر النموذج المطلوب:</label>
                    <select
                      value={selectedModelId}
                      onChange={(e) => setSelectedModelId(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:border-amber-500"
                    >
                      <option value="flux-schnell-hf">FLUX.1-schnell (Hugging Face Space)</option>
                      <option value="flux-dev-hf">FLUX.1-dev (Hugging Face Space)</option>
                      <option value="fal-ai-flux">Fal.ai FLUX.1-dev</option>
                      <option value="pollinations-flux">Pollinations FLUX</option>
                      <option value="ai-horde-sd">AI Horde Stable Diffusion</option>
                    </select>
                    <p className="text-[10px] text-slate-500 leading-snug">
                      الوضع اليدوي: يتم تنفيذ النموذج المحدد مباشرة بدون تبديل تلقائي أو احتياطي
                      صامت.
                    </p>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">Aspect Ratio</label>
                <div className="grid grid-cols-4 gap-2">
                  {(Object.keys(RATIOS) as Ratio[]).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRatio(r)}
                      className={
                        r === ratio
                          ? "py-2 rounded-xl bg-indigo-600 text-white font-bold text-xs transition"
                          : "py-2 rounded-xl bg-slate-800 text-slate-300 font-bold text-xs hover:bg-slate-700 transition"
                      }
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-indigo-400" />
                    <span>الدولة / الطابع الإقليمي (Country)</span>
                  </span>
                  {selectedCountry !== "none" && (
                    <span className="text-[10px] text-emerald-400 font-mono">طابع مخصص نشط</span>
                  )}
                </label>
                <select
                  value={selectedCountry}
                  onChange={(e) => setSelectedCountry(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500"
                >
                  {CHARACTER_COUNTRIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.flag} {c.nameAr} — {c.nameEn}
                    </option>
                  ))}
                </select>
              </div>

              {/* Character Regional & Cultural Preview Metadata */}
              {activeCountry && activeCountry.code !== "none" && (
                <div className="p-3.5 rounded-xl bg-slate-950/90 border border-slate-800 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                    <div className="flex items-center gap-2">
                      <span className="text-2xl">{activeCountry.flag}</span>
                      <div>
                        <h4 className="font-bold text-white text-xs">
                          {activeCountry.nameAr} ({activeCountry.nameEn})
                        </h4>
                        <span className="text-[10px] text-indigo-300">مواصفات وتراث الشخصية</span>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[10px] bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 font-mono">
                      Linked
                    </span>
                  </div>

                  <div>
                    <span className="text-[10px] font-semibold text-slate-400 block mb-0.5">
                      الطراز الإقليمي (Regional Styling):
                    </span>
                    <p className="text-[11px] text-slate-300 leading-relaxed">
                      {activeCountry.regionalStyling}
                    </p>
                  </div>

                  <div>
                    <span className="text-[10px] font-semibold text-slate-400 block mb-0.5">
                      الجماليات التقليدية (Traditional Aesthetics):
                    </span>
                    <p className="text-[11px] text-slate-300 leading-relaxed">
                      {activeCountry.traditionalAesthetics}
                    </p>
                  </div>

                  <div>
                    <span className="text-[10px] font-semibold text-slate-400 block mb-1">
                      العناصر الثقافية المقترنة (Cultural Elements):
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {activeCountry.culturalElements.map((el, idx) => (
                        <span
                          key={idx}
                          className="px-2 py-0.5 rounded-md text-[10px] bg-slate-900 text-slate-200 border border-slate-700/60"
                        >
                          {el}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  الملامح / الخلفية الثقافية
                </label>
                <select
                  value={culturalBackground}
                  onChange={(e) => setCulturalBackground(e.target.value as CulturalBackground)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500"
                >
                  {CULTURAL_BACKGROUNDS.map((background) => (
                    <option key={background.value} value={background.value}>
                      {background.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">نمط ودقة الصورة (Style)</label>
                <select
                  value={imageStyle}
                  onChange={(e) => setImageStyle(e.target.value as ImageStyle)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500"
                >
                  {IMAGE_STYLES.map((st) => (
                    <option key={st.value} value={st.value}>
                      {st.label}
                    </option>
                  ))}
                </select>
              </div>

              <CinematographySelector
                lensId={selectedLensId}
                lightingId={selectedLightingId}
                framingId={selectedFramingId}
                poseId={selectedPoseId}
                colorGradeId={selectedColorGradeId}
                finishId={selectedFinishId}
                onChangeLens={setSelectedLensId}
                onChangeLighting={setSelectedLightingId}
                onChangeFraming={setSelectedFramingId}
                onChangePose={setSelectedPoseId}
                onChangeColorGrade={setSelectedColorGradeId}
                onChangeFinish={setSelectedFinishId}
                onApplyRecipe={(recipe: QuickDirectorRecipe) => {
                  setSelectedLensId(recipe.lensId);
                  setSelectedLightingId(recipe.lightingId);
                  setSelectedFramingId(recipe.framingId);
                  setSelectedPoseId(recipe.poseId);
                  setSelectedColorGradeId(recipe.colorGradeId);
                  setSelectedFinishId(recipe.finishId);
                }}
                onResetAll={() => {
                  setSelectedLensId("none");
                  setSelectedLightingId("none");
                  setSelectedFramingId("none");
                  setSelectedPoseId("none");
                  setSelectedColorGradeId("none");
                  setSelectedFinishId("none");
                }}
                onBakeIntoPrompt={() => {
                  setPrompt((prev) =>
                    applyCinematographyToPrompt(prev, selectedLensId, selectedLightingId, {
                      framingId: selectedFramingId,
                      poseId: selectedPoseId,
                      colorGradeId: selectedColorGradeId,
                      finishId: selectedFinishId,
                    }),
                  );
                }}
              />

              {/* Pre-Generation Final Prompt Preview */}
              <div
                className="rounded-xl border border-slate-800 bg-slate-950 p-3 space-y-2"
                dir="rtl"
              >
                <button
                  type="button"
                  onClick={() => setShowPromptPreview((prev) => !prev)}
                  className="w-full flex items-center justify-between text-xs font-semibold text-slate-200 hover:text-indigo-300 transition cursor-pointer"
                >
                  <span className="flex items-center gap-1.5">
                    <Eye className="w-3.5 h-3.5 text-indigo-400" />
                    <span>معاينة النص النهائي قبل التوليد</span>
                  </span>
                  {showPromptPreview ? (
                    <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                  )}
                </button>
                {showPromptPreview && (
                  <div className="space-y-1.5 pt-1 border-t border-slate-800/80">
                    <div
                      dir="auto"
                      className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 text-[11px] text-slate-200 font-mono leading-relaxed break-words max-h-36 overflow-y-auto"
                    >
                      {assembledFinalPrompt || "— أدخل وصفاً لمعاينة النص النهائي —"}
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-slate-500 font-mono">
                      <span>
                        {directMode ? "Direct (No auto-enhancer)" : "Auto-Enhancer Enabled"}
                      </span>
                      <span>{assembledFinalPrompt.length} chars</span>
                    </div>
                  </div>
                )}
              </div>

              {error && (
                <div
                  className="p-3 rounded-xl border border-rose-500/40 bg-rose-950/30 text-xs text-rose-200 leading-relaxed space-y-2.5"
                  dir="rtl"
                >
                  <p>{error}</p>
                  {lastDiagnostics?.errorCategory === "safety_block" &&
                    preflightPolicyCheck.allowed && (
                      <CompliantAlternativeCard
                        originalPrompt={prompt}
                        onApprovePrompt={(approvedPrompt) => {
                          setPrompt(approvedPrompt);
                          setIsCompliantAlternativeActive(true);
                          setError(null);
                          setLastDiagnostics(null);
                          setShowPromptPreview(true);
                        }}
                      />
                    )}
                </div>
              )}

              <button
                type="button"
                onClick={handleGenerate}
                disabled={loading || !preflightPolicyCheck.allowed}
                className="w-full py-2.5 rounded-xl bg-indigo-600 font-bold text-xs text-white hover:bg-indigo-500 transition flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Generating...</span>
                  </>
                ) : !preflightPolicyCheck.allowed ? (
                  <span>يلزم تعديل الوصف أو اعتماد البديل قبل التوليد</span>
                ) : (
                  <span>Generate — 5 ⚡</span>
                )}
              </button>

              {lastDiagnostics && (
                <div
                  className="rounded-xl border border-slate-800 bg-slate-950 p-3 space-y-2 text-right"
                  dir="rtl"
                >
                  <button
                    type="button"
                    onClick={() => setShowDiagnostics((prev) => !prev)}
                    className="w-full flex items-center justify-between text-[11px] font-bold text-slate-300 hover:text-white transition cursor-pointer"
                  >
                    <span className="flex items-center gap-1.5">
                      <Activity className="w-3.5 h-3.5 text-amber-400" />
                      <span>تشخيص التطوير (Dev Diagnostics)</span>
                    </span>
                    <span className="font-mono text-[10px] text-slate-400">
                      {lastDiagnostics.traceId}
                    </span>
                  </button>
                  {showDiagnostics && (
                    <div className="space-y-2 pt-2 border-t border-slate-800 text-[11px]" dir="ltr">
                      <div className="grid grid-cols-2 gap-1.5 font-mono text-[10px] bg-slate-900 p-2 rounded-lg border border-slate-800 text-slate-300">
                        <div>
                          <span className="text-slate-500">traceId:</span> {lastDiagnostics.traceId}
                        </div>
                        <div>
                          <span className="text-slate-500">stage:</span>{" "}
                          {lastDiagnostics.stoppedStage}
                        </div>
                        <div>
                          <span className="text-slate-500">category:</span>{" "}
                          {lastDiagnostics.errorCategory || "none"}
                        </div>
                        <div>
                          <span className="text-slate-500">status/code:</span>{" "}
                          {lastDiagnostics.httpStatus ?? "-"} / {lastDiagnostics.errorCode || "-"}
                        </div>
                        <div className="col-span-2 truncate">
                          <span className="text-slate-500">model:</span>{" "}
                          {lastDiagnostics.actualModel || "-"} ({lastDiagnostics.provider || "-"})
                        </div>
                        {(lastDiagnostics.finishReason || lastDiagnostics.blockReason) && (
                          <div className="col-span-2 text-amber-300">
                            finishReason: {lastDiagnostics.finishReason || "-"} · blockReason:{" "}
                            {lastDiagnostics.blockReason || "-"}
                          </div>
                        )}
                      </div>
                      {lastDiagnostics.finalPromptUsed && (
                        <div className="p-2 rounded bg-slate-900 border border-slate-800 text-[10px] font-mono text-slate-400 break-words max-h-24 overflow-y-auto">
                          <span className="text-slate-500 block mb-0.5">finalPromptUsed:</span>
                          {lastDiagnostics.finalPromptUsed}
                        </div>
                      )}
                      {lastDiagnostics.attempts.length > 0 && (
                        <div className="space-y-1 max-h-28 overflow-y-auto">
                          {lastDiagnostics.attempts.map((a, idx) => (
                            <div
                              key={idx}
                              className="px-2 py-1 rounded bg-slate-900/70 border border-slate-800/80 text-[10px] font-mono text-slate-300"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="truncate">{a.model}</span>
                                <span className={a.ok ? "text-emerald-400" : "text-rose-400"}>
                                  {a.ok
                                    ? "200 OK"
                                    : `${a.errorCategory || "err"} (${a.httpStatus ?? "-"})`}
                                </span>
                              </div>
                              {a.note && <div className="text-slate-500 truncate">{a.note}</div>}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Multi-Account Hugging Face Token Pool */}
              <div className="pt-3 border-t border-slate-800/80 space-y-2">
                <button
                  type="button"
                  onClick={() => setShowHfPoolPanel((prev) => !prev)}
                  className="w-full flex items-center justify-between text-xs text-slate-300 hover:text-indigo-300 transition"
                >
                  <span className="flex items-center gap-1.5 font-semibold">
                    <KeyRound className="w-3.5 h-3.5 text-indigo-400" />
                    <span>مفاتيح Hugging Face (تعدد الحسابات)</span>
                  </span>
                  <span className="flex items-center gap-1.5 text-[10px] font-mono text-indigo-300">
                    {editHfToken.split(/[\s,;]+/).filter((s) => s.trim().length >= 8).length >
                      0 && (
                      <span className="px-1.5 py-0.5 rounded bg-indigo-500/20 border border-indigo-500/30">
                        {editHfToken.split(/[\s,;]+/).filter((s) => s.trim().length >= 8).length}{" "}
                        مفتاح
                      </span>
                    )}
                    {showHfPoolPanel ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </span>
                </button>

                {showHfPoolPanel && (
                  <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5 text-[11px]">
                    <p className="text-slate-400 leading-relaxed">
                      يمكنك وضع أكثر من مفتاح (
                      <span className="font-mono text-slate-300">hf_...</span>) من{" "}
                      <span className="text-emerald-400 font-semibold">
                        حسابات Hugging Face مختلفة
                      </span>{" "}
                      (مفتاح في كل سطر أو مفصولة بفاصلة)، وسيدوّر التطبيق بينها تلقائياً للصور
                      والتعديل والفيديو.
                    </p>
                    <textarea
                      rows={3}
                      dir="ltr"
                      value={editHfToken}
                      onChange={(e) => {
                        const val = e.target.value;
                        setEditHfToken(val);
                        setHfVerifyStatus(null);
                        try {
                          localStorage.setItem("auracraft_hf_token", val);
                        } catch {
                          // ignore
                        }
                      }}
                      placeholder={"hf_account1_token...\nhf_account2_token..."}
                      className="w-full px-2.5 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-indigo-500 font-mono leading-relaxed"
                    />
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        disabled={
                          hfVerifyLoading ||
                          editHfToken.split(/[\s,;]+/).filter((s) => s.trim().length >= 8)
                            .length === 0
                        }
                        onClick={async () => {
                          setHfVerifyLoading(true);
                          setHfVerifyStatus(null);
                          try {
                            const res = await fetch("/api/hf/verify", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ token: editHfToken }),
                            });
                            const data = await res.json();
                            if (data.ok) {
                              const validCount = data.validCount ?? 1;
                              const totalCount = data.totalCount ?? 1;
                              const accountCount = data.accountCount ?? 1;
                              const sameAccountNote =
                                validCount > accountCount
                                  ? " (تنبيه: بعض المفاتيح لنفس الحساب وتتقاسم نفس الحصة)"
                                  : "";
                              setHfVerifyStatus({
                                ok: true,
                                message: `✓ ${validCount}/${totalCount} مفتاح صالح (${accountCount} حساب${sameAccountNote})`,
                              });
                            } else {
                              setHfVerifyStatus({
                                ok: false,
                                message: "تعذر التحقق من المفاتيح المدخلة. تأكد من صحتها.",
                              });
                            }
                          } catch {
                            setHfVerifyStatus({
                              ok: false,
                              message: "فشل الاتصال بخدمة التحقق.",
                            });
                          } finally {
                            setHfVerifyLoading(false);
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-semibold text-[11px] transition flex items-center gap-1.5"
                      >
                        {hfVerifyLoading ? (
                          <>
                            <Loader2 className="w-3 h-3 animate-spin" />
                            <span>جاري الفحص...</span>
                          </>
                        ) : (
                          <span>فحص المفاتيح والحسابات</span>
                        )}
                      </button>
                      {editHfToken.trim() && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditHfToken("");
                            setHfVerifyStatus(null);
                            try {
                              localStorage.removeItem("auracraft_hf_token");
                            } catch {
                              // ignore
                            }
                          }}
                          className="text-[11px] text-slate-400 hover:text-rose-400 transition"
                        >
                          مسح الكل
                        </button>
                      )}
                    </div>
                    {hfVerifyStatus && (
                      <p
                        className={`text-[11px] leading-snug ${
                          hfVerifyStatus.ok ? "text-emerald-400" : "text-rose-400"
                        }`}
                      >
                        {hfVerifyStatus.message}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Supabase URL Inspector */}
              <div className="pt-3 border-t border-slate-800/80 space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-300">
                  <span className="flex items-center gap-1.5 font-semibold">
                    <Database className="w-3.5 h-3.5 text-cyan-400" />
                    <span>عنوان قاعدة البيانات (Supabase URL)</span>
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        const res = await fetch("/api/supabase/config");
                        const data = await res.json();
                        alert(`Supabase URL:\n${data.supabaseUrl}`);
                      } catch {
                        alert("https://ais-dev-kwpkip6scddyoyioafxtzx.supabase.co");
                      }
                    }}
                    className="px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 hover:bg-cyan-500/30 border border-cyan-500/30 text-[10px] transition cursor-pointer"
                  >
                    عرض القيمة
                  </button>
                </div>
              </div>
            </aside>

            {/* Generation feed */}
            <div className="lg:col-span-7 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-white">Your Creations</h3>
                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-indigo-500/30 bg-indigo-950/40 hover:bg-indigo-900/40 text-indigo-300 hover:text-white text-xs font-medium transition cursor-pointer shadow-sm">
                    <Upload className="w-3.5 h-3.5" />
                    <span>رفع صورة للتعديل</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={handleUploadImageToEdit}
                    />
                  </label>
                  <Link
                    to="/presentation"
                    className="text-xs font-semibold text-amber-400 hover:text-amber-300 flex items-center gap-1 transition bg-amber-500/10 border border-amber-500/30 px-3 py-1.5 rounded-xl"
                  >
                    <span>👑 بوسترات البرزنتيشن الملكية</span>
                    <span dir="ltr">→</span>
                  </Link>
                  <Link
                    to="/gallery"
                    className="text-xs font-semibold text-indigo-400 hover:text-indigo-300 flex items-center gap-1 transition"
                  >
                    <span>فتح معرض الصور</span>
                    <span dir="ltr">→</span>
                  </Link>
                </div>
              </div>

              {saveStatus && (
                <div
                  className={`p-3 rounded-xl border text-xs flex items-center justify-between transition ${
                    saveStatus.state === "saving"
                      ? "bg-amber-950/60 border-amber-500/40 text-amber-200"
                      : saveStatus.state === "error"
                        ? "bg-rose-950/60 border-rose-500/40 text-rose-200"
                        : "bg-indigo-950/60 border-indigo-500/40 text-indigo-200"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`flex h-2 w-2 rounded-full ${
                        saveStatus.state === "saving"
                          ? "bg-amber-400 animate-ping"
                          : saveStatus.state === "error"
                            ? "bg-rose-400"
                            : "bg-emerald-400"
                      }`}
                    />
                    <span>{saveStatus.message}</span>
                  </div>
                  <Link
                    to="/gallery"
                    className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold transition text-[11px]"
                  >
                    معرض الصور
                  </Link>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                {loading && (
                  <div className="rounded-2xl bg-slate-900 border border-slate-800 aspect-square flex items-center justify-center animate-pulse">
                    <Loader2 className="w-6 h-6 text-indigo-400 animate-spin" />
                  </div>
                )}
                {creations.map((c) => (
                  <div
                    key={c.id}
                    className="group relative overflow-hidden rounded-2xl bg-slate-900 border border-slate-800 hover:border-indigo-500/50 transition shadow-lg flex flex-col"
                  >
                    <div
                      onClick={() => {
                        setPreviewCreation(c);
                        setPreviewZoom(1);
                        setPreviewFillMode("contain");
                      }}
                      className="relative overflow-hidden w-full flex-1 cursor-zoom-in"
                    >
                      <img
                        src={c.url}
                        alt={c.prompt}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        className="w-full h-full object-cover transition duration-300 group-hover:scale-105 min-h-[220px]"
                      />
                      {/* Top metadata tags */}
                      <div className="absolute top-2 inset-x-2 flex items-center justify-between pointer-events-none z-10">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {c.isCompliantAlternative ? (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-950/90 text-amber-300 border border-amber-500/50 backdrop-blur-md shadow-sm">
                              بديل متوافق (غير مطابق للأصل)
                            </span>
                          ) : null}
                          {c.editVersion && c.editVersion > 0 ? (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-violet-950/90 text-violet-300 border border-violet-500/50 backdrop-blur-md shadow-sm">
                              تعديل #{c.editVersion}
                            </span>
                          ) : null}
                          {c.country ? (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-slate-950/80 text-emerald-300 border border-emerald-500/30 backdrop-blur-md shadow-sm">
                              {c.country}
                            </span>
                          ) : null}
                        </div>
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-mono bg-slate-950/80 text-slate-300 border border-slate-700/60 backdrop-blur-md">
                          {c.ratio}
                        </span>
                      </div>

                      {/* Hover Overlay with Quick Actions */}
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="absolute inset-x-0 bottom-0 p-3 bg-slate-950/85 backdrop-blur opacity-0 group-hover:opacity-100 transition flex items-center justify-between gap-2"
                      >
                        <p className="text-xs text-slate-300 line-clamp-2">{c.prompt}</p>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setPreviewCreation(c);
                              setPreviewZoom(1);
                              setPreviewFillMode("contain");
                            }}
                            title="عرض ملء الشاشة"
                            className="p-2 rounded-lg bg-[#2C2621] border border-[#D4AF37]/60 text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#1F1A16] transition cursor-pointer"
                          >
                            <Maximize2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(c)}
                            title="✏️ تعديل الصورة"
                            className="p-2 rounded-lg bg-indigo-600/90 text-white hover:bg-indigo-500 transition"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <Link
                            to="/enhance"
                            title="معالجة وترقية في معمل 4K"
                            className="p-2 rounded-lg bg-slate-800 text-indigo-300 hover:bg-indigo-600 hover:text-white transition"
                          >
                            <Sparkles className="w-4 h-4" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleDownload(c)}
                            aria-label="Download image"
                            title="تحميل الصورة"
                            className="p-2 rounded-lg bg-indigo-600 text-white hover:bg-indigo-500 transition"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Dedicated Permanent Action Buttons on Card */}
                    <div className="p-3 bg-slate-950/70 border-t border-slate-800/80 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(c)}
                        className="flex-1 py-2 px-3 rounded-xl bg-indigo-600/20 hover:bg-indigo-600 border border-indigo-500/30 hover:border-transparent text-indigo-200 hover:text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition shadow-sm whitespace-nowrap"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>تعديل الصورة</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenTurnaround(c)}
                        title="تدوير 360° من اليمين لليسار وإظهار الخلف والوجه"
                        className="py-2 px-3 rounded-xl bg-slate-900 hover:bg-indigo-600/20 border border-slate-700 hover:border-indigo-500/50 text-slate-200 hover:text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition whitespace-nowrap shrink-0"
                      >
                        <RotateCw className="w-3.5 h-3.5 text-indigo-400" />
                        <span>تدوير 360°</span>
                      </button>
                    </div>
                  </div>
                ))}
                {!loading && creations.length === 0 && (
                  <p className="text-xs text-slate-500">
                    No creations yet — write a prompt and hit Generate.
                  </p>
                )}
              </div>

              {/* Full-Screen Interactive Scaled Lightbox */}
              {previewCreation && (
                <div
                  role="dialog"
                  aria-modal="true"
                  aria-label="معاينة الصورة بملء الشاشة"
                  className="fixed inset-0 z-50 bg-[#14100D]/95 backdrop-blur-md flex flex-col"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-[#3A322C] bg-[#1F1A16]/95">
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-mono text-[#D4AF37]">
                        {previewCreation.ratio} · {Math.round(previewZoom * 100)}%
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewZoom((z) => Math.max(0.75, Number((z - 0.25).toFixed(2))))
                        }
                        className="p-2 rounded-lg border border-[#443B34] bg-[#231E1A] hover:border-[#D4AF37] text-[#EAEAEA] transition cursor-pointer"
                        title="تصغير"
                      >
                        <ZoomOut className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPreviewZoom(1);
                          setPreviewFillMode((m) => (m === "contain" ? "cover" : "contain"));
                        }}
                        className="px-3 py-1.5 rounded-lg border border-[#443B34] bg-[#231E1A] hover:border-[#D4AF37] text-xs font-mono text-[#EAEAEA] transition cursor-pointer"
                      >
                        {previewFillMode === "contain" ? "ملء الشاشة" : "ملاءمة الإطار"}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewZoom((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))))
                        }
                        className="p-2 rounded-lg border border-[#443B34] bg-[#231E1A] hover:border-[#D4AF37] text-[#EAEAEA] transition cursor-pointer"
                        title="تكبير"
                      >
                        <ZoomIn className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDownload(previewCreation)}
                        className="px-3 py-1.5 rounded-lg bg-[#D4AF37] hover:bg-[#E0BE4A] text-[#1F1A16] font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>تحميل</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewCreation(null)}
                        className="p-2 rounded-lg border border-[#443B34] bg-[#231E1A] hover:border-[#D4AF37] text-[#EAEAEA] transition cursor-pointer"
                        aria-label="إغلاق المعاينة"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <div
                    onClick={() => setPreviewCreation(null)}
                    className="flex-1 overflow-auto flex items-center justify-center p-4 sm:p-8"
                  >
                    <img
                      src={previewCreation.url}
                      alt={previewCreation.prompt}
                      referrerPolicy="no-referrer"
                      onClick={(e) => e.stopPropagation()}
                      style={{
                        transform: `scale(${previewZoom})`,
                        transformOrigin: "center center",
                      }}
                      className={`transition-transform duration-200 rounded-lg shadow-2xl ${
                        previewFillMode === "cover"
                          ? "w-full h-full object-cover"
                          : "max-w-full max-h-full object-contain"
                      }`}
                    />
                  </div>
                </div>
              )}

              {/* Image Editing Modal (Image-to-Image) */}
              {editingCreation && (
                <div
                  role="dialog"
                  aria-modal="true"
                  className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md overflow-y-auto"
                >
                  <div
                    className="relative w-full max-w-2xl rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl p-5 md:p-6 space-y-5 my-8 text-right"
                    dir="rtl"
                  >
                    {/* Header */}
                    <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                      <div className="flex items-center gap-2.5">
                        <div className="p-2 rounded-xl bg-indigo-600/20 text-indigo-400 border border-indigo-500/30">
                          <Edit3 className="w-5 h-5" />
                        </div>
                        <div>
                          <h3 className="text-base md:text-lg font-bold text-white">
                            ✏️ تعديل الصورة (Image-to-Image)
                          </h3>
                          <p className="text-xs text-slate-400">
                            تعديل حقيقي بالذكاء الاصطناعي مع الحفاظ على تفاصيل وهيكل الصورة
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setEditingCreation(null)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
                        aria-label="إغلاق نافذة التعديل"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>

                    {/* Image Preview & Revert to Root Button */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2">
                          <span className="text-slate-400">الصورة المستخدمة كأساس للتعديل:</span>
                          <span
                            className={`px-2 py-0.5 rounded-md font-semibold text-[11px] ${
                              isUsingRootOriginal
                                ? "bg-emerald-950/80 text-emerald-300 border border-emerald-500/30"
                                : (editingCreation.editVersion || 0) > 0
                                  ? "bg-violet-950/80 text-violet-300 border border-violet-500/30"
                                  : "bg-slate-800 text-slate-300 border border-slate-700"
                            }`}
                          >
                            {isUsingRootOriginal
                              ? "الصورة الأصلية (Original)"
                              : (editingCreation.editVersion || 0) > 0
                                ? `تعديل #${editingCreation.editVersion} (آخر نتيجة)`
                                : "الصورة الأصلية"}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          {(editingCreation.editVersion || 0) > 0 &&
                            editingCreation.rootImageUrl && (
                              <button
                                type="button"
                                onClick={handleToggleUseRoot}
                                className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-amber-500/30 bg-amber-950/40 hover:bg-amber-900/40 text-amber-300 text-[11px] font-medium transition"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>
                                  {isUsingRootOriginal
                                    ? "العودة إلى آخر تعديل"
                                    : "↩ استخدام الصورة الأصلية (Original)"}
                                </span>
                              </button>
                            )}
                          <label className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-[11px] font-medium transition cursor-pointer">
                            <Upload className="w-3.5 h-3.5" />
                            <span>رفع صورة أخرى</span>
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp"
                              className="hidden"
                              onChange={handleUploadImageToEdit}
                            />
                          </label>
                        </div>
                      </div>

                      <div className="relative rounded-xl overflow-hidden border border-slate-800 bg-slate-950 max-h-64 flex items-center justify-center p-1">
                        <img
                          src={activeEditSourceUrl || editingCreation.url}
                          alt="الصورة قيد التعديل"
                          className="max-h-60 w-auto object-contain rounded-lg"
                        />
                      </div>
                    </div>

                    {/* Edit Prompt Input */}
                    <div className="space-y-2">
                      <label className="block text-xs font-semibold text-slate-300">
                        ماذا تريد أن تعدل في الصورة؟
                      </label>
                      <textarea
                        value={editPrompt}
                        onChange={(e) => setEditPrompt(e.target.value)}
                        placeholder="مثال: غيّر لون الفستان إلى الأحمر، أو غيّر الخلفية إلى شاطئ، أو أضف نظارة شمسية..."
                        rows={3}
                        className="w-full p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 leading-relaxed resize-none"
                      />

                      {/* Quick Suggestion Chips */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-[11px] text-slate-400">
                            أمثلة سريعة للتعديل والتدوير (اضغط للاستخدام):
                          </p>
                          <button
                            type="button"
                            onClick={() =>
                              handleOpenTurnaround({
                                url: activeEditSourceUrl || editingCreation.url,
                                prompt: editingCreation.prompt,
                                ratio: editingCreation.ratio,
                              })
                            }
                            className="text-[11px] font-semibold text-indigo-300 hover:text-indigo-200 flex items-center gap-1 whitespace-nowrap"
                          >
                            <RotateCw className="w-3 h-3" />
                            <span>فتح في استوديو التدوير 360°</span>
                          </button>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {[
                            "تدوير لإظهار خلفية وظهر الشخصية 180°",
                            "تدوير لإظهار الوجه الأمامي بوضوح 0°",
                            "تدوير الشخصية من اليمين إلى اليسار (زاوية جانبية يسار)",
                            "تدوير الشخصية من اليسار إلى اليمين (زاوية جانبية يمين)",
                            "غيّر لون الفستان إلى الأحمر",
                            "استبدل الخلفية بشاطئ عند الغروب",
                            "أضف ابتسامة طبيعية",
                            "اجعل الإضاءة ليلية سينمائية",
                          ].map((chip) => (
                            <button
                              key={chip}
                              type="button"
                              onClick={() => setEditPrompt(chip)}
                              className="px-2.5 py-1 rounded-lg bg-slate-800/80 hover:bg-slate-700/80 text-slate-300 hover:text-white text-[11px] border border-slate-700/50 transition"
                            >
                              {chip}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {editStatus && (
                      <div className="p-3 rounded-xl bg-amber-950/40 border border-amber-500/40 text-amber-200 text-xs flex items-center gap-2">
                        <span className="flex h-2 w-2 rounded-full bg-amber-400 animate-pulse" />
                        <span>{editStatus}</span>
                      </div>
                    )}

                    {editError && (
                      <div className="p-3 rounded-xl bg-rose-950/50 border border-rose-500/30 text-rose-200 text-xs space-y-2.5">
                        <p className="leading-relaxed">{editError}</p>
                        {editQuotaError && (
                          <div className="pt-2 border-t border-rose-500/20 flex flex-col sm:flex-row gap-2 items-stretch sm:items-end">
                            <textarea
                              rows={2}
                              value={editHfToken}
                              onChange={(e) => setEditHfToken(e.target.value)}
                              placeholder={
                                "ألصق مفتاح أو عدة مفاتيح Hugging Face من حسابات مختلفة (كل مفتاح في سطر أو مفصول بفاصلة):\nhf_...\nhf_..."
                              }
                              dir="ltr"
                              className="flex-1 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 font-mono leading-relaxed"
                            />
                            <button
                              type="button"
                              disabled={!editHfToken.trim() || editLoading}
                              onClick={() => {
                                const trimmed = editHfToken.trim();
                                try {
                                  localStorage.setItem("auracraft_hf_token", trimmed);
                                } catch {
                                  // ignore
                                }
                                void handleApplyEdit(trimmed);
                              }}
                              className="px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-semibold text-xs whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              حفظ وإعادة المحاولة
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Action Buttons */}
                    <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-800">
                      <button
                        type="button"
                        onClick={() => setEditingCreation(null)}
                        disabled={editLoading}
                        className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300 transition"
                      >
                        إلغاء
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleApplyEdit()}
                        disabled={editLoading || !editPrompt.trim()}
                        className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-xs font-bold text-white transition flex items-center gap-2 shadow-lg shadow-indigo-600/20"
                      >
                        {editLoading ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>جاري تعديل الصورة بالذكاء الاصطناعي...</span>
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-4 h-4" />
                            <span>تعديل الصورة — 5 ⚡</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {/* Living Portrait Engine */}
        <div id="living-portrait-engine">
          <LivingPortrait />
        </div>

        {/* Synthetic Authentication & Contact Forms */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4 shadow-xl">
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <Lock className="w-5 h-5 text-indigo-400" />
              <span>Authentication Portal (بوابة الحسابات)</span>
            </h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                toast.success("تم تسجيل الدخول بنجاح إلى حساب الاستوديو ✓");
              }}
              className="space-y-3"
            >
              <div>
                <label className="block text-xs text-slate-400 mb-1">Username or Email</label>
                <input
                  type="text"
                  required
                  placeholder="user@example.com"
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Password</label>
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-indigo-600 font-bold text-xs text-white hover:bg-indigo-500 transition shadow-lg shadow-indigo-600/20 cursor-pointer"
              >
                Sign In to Account
              </button>
            </form>
          </div>

          <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4 shadow-xl">
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <Mail className="w-5 h-5 text-indigo-400" />
              <span>Send Inquiry / Feedback (الدعم والاستفسارات)</span>
            </h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                toast.success("تم إرسال استفسارك بنجاح وسيتواصل معك الفريق الفني قريباً ✓");
                (e.target as HTMLFormElement).reset();
              }}
              className="space-y-3"
            >
              <div>
                <label className="block text-xs text-slate-400 mb-1">Your Full Name</label>
                <input
                  type="text"
                  required
                  placeholder="John Doe"
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Email Address</label>
                <input
                  type="email"
                  required
                  placeholder="john@domain.com"
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Message</label>
                <textarea
                  required
                  rows={3}
                  placeholder="Enter message here..."
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500 resize-none"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-slate-800 font-bold text-xs text-slate-200 hover:bg-slate-700 transition cursor-pointer"
              >
                Submit Message
              </button>
            </form>
          </div>
        </section>
      </main>

      <HfTokenManagerModal
        open={showHfModal}
        onClose={() => setShowHfModal(false)}
        value={editHfToken}
        onChange={(nextVal) => {
          setEditHfToken(nextVal);
          setHfVerifyStatus(null);
        }}
      />
    </div>
  );
}
