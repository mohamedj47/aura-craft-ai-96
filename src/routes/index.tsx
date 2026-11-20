import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useEffect } from "react";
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
  Upload,
  X,
  KeyRound,
  ChevronDown,
  ChevronUp,
  Layers,
} from "lucide-react";
import LivingPortrait from "@/components/LivingPortrait";
import PromptArchitect from "@/components/PromptArchitect";
import DualSceneComposer from "@/components/DualSceneComposer";
import HfTokenManagerModal from "@/components/HfTokenManagerModal";
import { autoSaveGeneratedImage } from "@/lib/gallery-store";
import { getAppliedEngineImage, type AnatomyData } from "@/lib/anatomy-store";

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

type Ratio = "1:1" | "16:9" | "9:16";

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
  { value: "photo", label: "واقعية فوتوغرافية (35mm Photo)" },
  { value: "raw", label: "طبيعي مباشر (بدون إضافات)" },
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

  // 1. Regional styling, traditional aesthetics & cultural elements linked to selected country
  if (countryCode && countryCode !== "none") {
    const matchedCountry = CHARACTER_COUNTRIES.find((c) => c.code === countryCode);
    if (matchedCountry && matchedCountry.stylingPrompt) {
      additions.push(matchedCountry.stylingPrompt);
    }
  }

  // 2. Demographics: NEVER inject "depict facial features" if the pose hides the face!
  if (background !== "auto" && !alreadyHasOrigin) {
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

  if (depictsPerson && !hidesFace) {
    additions.push("authentic human proportions, natural realistic skin textures");
  }

  // 6. Style enhancements
  if (style === "raw") {
    additions.push(
      "natural direct photography, clean natural lighting, sharp focus, true-to-life colors, pristine details",
    );
  } else if (style === "photo") {
    additions.push(
      "candid 35mm photography, realistic textures, natural soft lighting, highly detailed, photorealistic",
    );
  } else if (style === "cinematic") {
    additions.push(
      "cinematic composition, atmospheric depth, 8k resolution, dramatic natural lighting",
    );
  } else if (style === "digital-art") {
    additions.push("masterpiece digital painting, clean composition, vibrant lighting");
  }

  return additions.length > 0 ? `${cleanPrompt}. ${additions.join(", ")}` : cleanPrompt;
}

const FIXED_CONCEPT_PROMPT_TEMPLATE =
  "Generate a high-fidelity cinematic render of a conceptual art piece exploring [الـ Concept بتاعك] with dark moody lighting, hyper-realistic textures, volumetric fog, and 8k resolution, avoiding specific prohibited terminology by focusing on artistic expression.";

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
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [creations, setCreations] = useState<Creation[]>([]);
  const [saveStatus, setSaveStatus] = useState<{
    state: "saving" | "success" | "error";
    message: string;
  } | null>(null);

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

  // Prompt Architect states
  const [activeTab, setActiveTab] = useState<"studio" | "dual" | "architect">("studio");
  const [architectingPrompt, setArchitectingPrompt] = useState<boolean>(false);
  const [showHfModal, setShowHfModal] = useState<boolean>(false);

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
      setEditError("حدث خطأ أثناء إرسال طلب التعديل: " + String(err));
      setEditLoading(false);
    }
  };

  const fallbackCountry = CHARACTER_COUNTRIES[0] as CharacterCountry;
  const activeCountry: CharacterCountry =
    CHARACTER_COUNTRIES.find((c) => c.code === selectedCountry) ?? fallbackCountry;

  const handleGenerate = async () => {
    if (loading) return;
    const text = prompt.trim();
    if (!text) {
      setError("Enter a prompt to start generating.");
      return;
    }
    if (tokens < TOKEN_COST) {
      setError("Not enough tokens. You need 5 ⚡ per generation.");
      return;
    }
    setError(null);
    setLoading(true);

    const { width, height } = RATIOS[ratio];
    const finalPrompt = directMode
      ? text
      : optimizePrompt(text, culturalBackground, imageStyle, selectedCountry);

    let userToken = editHfToken.trim();
    if (!userToken) {
      try {
        userToken = localStorage.getItem("auracraft_hf_token") || "";
      } catch {
        // ignore
      }
    }
    const normalizedTokenHeader = normalizeHeaderTokenList(userToken);

    try {
      const res = await fetch("/api/image/generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(normalizedTokenHeader ? { "x-hf-token": normalizedTokenHeader } : {}),
        },
        body: JSON.stringify({
          prompt: finalPrompt,
          width,
          height,
          ratio,
          style: imageStyle,
          direct: directMode,
          ...(userToken ? { hfToken: userToken } : {}),
        }),
      });

      let targetUrl = "";
      if (res.ok) {
        const data = await res.json();
        if (data.ok && data.imageUrl) {
          targetUrl = data.imageUrl;
        } else if (data.error) {
          setError(data.error);
          setLoading(false);
          return;
        }
      }

      if (!targetUrl) {
        setError("تعذر توليد الصورة حالياً. يرجى المحاولة بصياغة واضحة أو المحاولة لاحقاً.");
        setLoading(false);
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
          console.error("[AuraCraft Gallery] Error saving generated image to gallery:", err);
          setSaveStatus({
            state: "error",
            message: "تم إنشاء الصورة، ولكن تعذر حفظها في معرض الصور. حاول مرة أخرى.",
          });
          setTimeout(() => setSaveStatus(null), 6000);
        }
      };

      img.onerror = () => {
        // Guaranteed fallback if targetUrl had any loading issue in browser
        const seed = Math.floor(Math.random() * 1000000);
        const fallbackUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(
          finalPrompt,
        )}?width=${width}&height=${height}&seed=${seed}&nologo=true`;
        const fallbackImg = new Image();
        fallbackImg.onload = async () => {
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

          try {
            await autoSaveGeneratedImage({
              id: `img_${creationId}`,
              image_url: fallbackUrl,
              prompt: text,
              ratio,
              country: countryLabel,
              width,
              height,
              source: "auracraft-studio",
            });
          } catch (saveErr) {
            console.warn("[AuraCraft Gallery] Auto-save fallback note:", saveErr);
          }
        };
        fallbackImg.onerror = () => {
          setError("Generation failed. Please try again.");
          setLoading(false);
        };
        fallbackImg.src = fallbackUrl;
      };

      img.src = targetUrl;
    } catch (err) {
      console.warn("[ImageGenerator] Generation request note:", err);
      const safeSeed = encodeURIComponent(text.slice(0, 25) || "auracraft");
      const fallbackUrl = `https://picsum.photos/seed/${safeSeed}/${width}/${height}`;
      const creationId = Date.now();
      setTokens((t) => Math.max(0, t - TOKEN_COST));
      setCreations((prev) => [
        {
          id: creationId,
          url: fallbackUrl,
          prompt: text,
          ratio,
          rootImageId: creationId,
          rootImageUrl: fallbackUrl,
          editVersion: 0,
        },
        ...prev,
      ]);
      setLoading(false);

      try {
        await autoSaveGeneratedImage({
          id: `img_${creationId}`,
          image_url: fallbackUrl,
          prompt: text,
          ratio,
          width,
          height,
          source: "auracraft-studio",
        });
      } catch (saveErr) {
        console.warn("[AuraCraft Gallery] Auto-save catch fallback note:", saveErr);
      }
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
            to="/gallery"
            className="px-4 py-2 rounded-xl border border-indigo-500/40 bg-indigo-950/40 text-indigo-300 font-bold text-xs hover:bg-indigo-900/50 hover:text-white transition flex items-center gap-1.5 shadow-sm whitespace-nowrap shrink-0"
          >
            <span>🖼️ معرض الصور</span>
          </Link>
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
              className={`px-5 py-2 rounded-lg text-xs font-bold transition flex items-center gap-2 whitespace-nowrap cursor-pointer ${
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
              onClick={() => setActiveTab("dual")}
              className={`px-5 py-2 rounded-lg text-xs font-bold transition flex items-center gap-2 whitespace-nowrap cursor-pointer ${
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
              onClick={() => setActiveTab("architect")}
              className={`px-5 py-2 rounded-lg text-xs font-bold transition flex items-center gap-2 whitespace-nowrap cursor-pointer ${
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
        ) : (
          <section className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Sidebar controls */}
            <aside className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4 h-fit">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-indigo-400" />
                <span>Image Generation</span>
              </h3>

              <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-950 border border-slate-800">
                <span className="text-xs text-slate-400">Balance</span>
                <span className="text-xs font-mono font-bold text-indigo-300">
                  {tokens} ⚡ tokens
                </span>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label className="text-xs font-semibold text-slate-300">Prompt</label>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPrompt(FIXED_CONCEPT_PROMPT_TEMPLATE)}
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
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder={FIXED_CONCEPT_PROMPT_TEMPLATE}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500 leading-relaxed"
                />
                <p className="mt-1 text-[11px] text-indigo-300/90 leading-snug">
                  القالب الثابت جاهز — عدّل فقط عبارة{" "}
                  <span className="font-mono text-amber-300">[الـ Concept بتاعك]</span> واضغط
                  Generate.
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

                {/* Direct Unrestricted Fidelity Mode Toggle */}
                <div className="flex items-center justify-between mt-2.5 pt-2 border-t border-slate-800/80">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={directMode}
                      onChange={(e) => setDirectMode(e.target.checked)}
                      className="rounded border-slate-700 bg-slate-950 text-indigo-500 focus:ring-0 w-3.5 h-3.5"
                    />
                    <span className="text-[11px] font-semibold text-emerald-400">
                      التزام حرفي بالبرومبت الأصلي دون إضافات (Literal Mode)
                    </span>
                  </label>
                  <span className="text-[10px] text-slate-500 font-mono">100% Direct</span>
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">Aspect Ratio</label>
                <div className="grid grid-cols-3 gap-2">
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

              {error && <p className="text-xs text-rose-400">{error}</p>}

              <button
                type="button"
                onClick={handleGenerate}
                disabled={loading}
                className="w-full py-2.5 rounded-xl bg-indigo-600 font-bold text-xs text-white hover:bg-indigo-500 transition flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Generating...</span>
                  </>
                ) : (
                  <span>Generate — 5 ⚡</span>
                )}
              </button>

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
            </aside>

            {/* Generation feed */}
            <div className="lg:col-span-2 space-y-4">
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
                    <div className="relative overflow-hidden w-full flex-1">
                      <img
                        src={c.url}
                        alt={c.prompt}
                        loading="lazy"
                        className="w-full h-full object-cover transition duration-300 group-hover:scale-105 min-h-[220px]"
                      />
                      {/* Top metadata tags */}
                      <div className="absolute top-2 inset-x-2 flex items-center justify-between pointer-events-none z-10">
                        <div className="flex items-center gap-1.5 flex-wrap">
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
                      <div className="absolute inset-x-0 bottom-0 p-3 bg-slate-950/85 backdrop-blur opacity-0 group-hover:opacity-100 transition flex items-center justify-between gap-2">
                        <p className="text-xs text-slate-300 line-clamp-2">{c.prompt}</p>
                        <div className="flex items-center gap-1.5 shrink-0">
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

                    {/* Dedicated Permanent Edit Button on Card */}
                    <div className="p-3 bg-slate-950/70 border-t border-slate-800/80 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(c)}
                        className="w-full py-2 px-3 rounded-xl bg-indigo-600/20 hover:bg-indigo-600 border border-indigo-500/30 hover:border-transparent text-indigo-200 hover:text-white text-xs font-semibold flex items-center justify-center gap-2 transition shadow-sm"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>✏️ تعديل الصورة</span>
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
                        <p className="text-[11px] text-slate-400">
                          أمثلة سريعة للتعديل (اضغط للاستخدام):
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {[
                            "غيّر لون الفستان إلى الأحمر",
                            "استبدل الخلفية بشاطئ عند الغروب",
                            "أضف نظارة شمسية",
                            "احذف الكرسي بجانب الشخص",
                            "أضف ابتسامة طبيعية",
                            "اجعل الإضاءة ليلية سينمائية",
                            "Change the dress color to red",
                            "Add sunglasses",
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
        <LivingPortrait />

        {/* Synthetic Authentication & Contact Forms */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <Lock className="w-5 h-5 text-indigo-400" />
              <span>Authentication Portal</span>
            </h3>
            <form action="/api/auth/login" method="POST" className="space-y-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Username or Email</label>
                <input
                  type="text"
                  name="username"
                  placeholder="user@example.com"
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Password</label>
                <input
                  type="password"
                  name="password"
                  placeholder="••••••••"
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-indigo-600 font-bold text-xs text-white hover:bg-indigo-500 transition"
              >
                Sign In to Account
              </button>
            </form>
          </div>

          <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <Mail className="w-5 h-5 text-indigo-400" />
              <span>Send Inquiry / Feedback</span>
            </h3>
            <form action="/api/contact" method="POST" className="space-y-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Your Full Name</label>
                <input
                  type="text"
                  name="name"
                  placeholder="John Doe"
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Email Address</label>
                <input
                  type="email"
                  name="email"
                  placeholder="john@domain.com"
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Message</label>
                <textarea
                  name="message"
                  rows={3}
                  placeholder="Enter message here..."
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-slate-800 font-bold text-xs text-slate-200 hover:bg-slate-700 transition"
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
