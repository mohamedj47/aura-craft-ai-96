import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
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
} from "lucide-react";
import LivingPortrait from "@/components/LivingPortrait";
import { autoSaveGeneratedImage } from "@/lib/gallery-store";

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
  country?: string;
  countryFlag?: string;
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

  // 5. Anatomical & facial accuracy safeguards for character depictions
  const depictsPerson =
    lower.includes("girl") ||
    lower.includes("woman") ||
    lower.includes("man") ||
    lower.includes("boy") ||
    lower.includes("person") ||
    lower.includes("riding") ||
    lower.includes("horse") ||
    lower.includes("portrait") ||
    lower.includes("face") ||
    lower.includes("character") ||
    lower.includes("فتاة") ||
    lower.includes("امرأة") ||
    lower.includes("رجل") ||
    lower.includes("شخص");

  if (depictsPerson && !hidesFace) {
    additions.push(
      "flawless human anatomy, realistic well-formed hands holding reins, detailed symmetrical facial features, clear expressive eyes, natural proportions",
    );
  }

  // 6. Style enhancements
  if (style === "raw") {
    additions.push(
      "natural direct photography, clean natural lighting, sharp focus, true-to-life colors, pristine details",
    );
  } else if (style === "photo") {
    additions.push(
      "candid 35mm photography, realistic skin texture, authentic human proportions, natural soft lighting, highly detailed, photorealistic, non-stylized",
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

function Index() {
  const [tokens, setTokens] = useState(150);
  const [prompt, setPrompt] = useState("");
  const [ratio, setRatio] = useState<Ratio>("1:1");
  const [selectedCountry, setSelectedCountry] = useState<string>("none");
  const [culturalBackground, setCulturalBackground] = useState<CulturalBackground>("auto");
  const [imageStyle, setImageStyle] = useState<ImageStyle>("photo");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [creations, setCreations] = useState<Creation[]>([]);
  const [saveStatus, setSaveStatus] = useState<{
    state: "saving" | "success" | "error";
    message: string;
  } | null>(null);

  const activeCountry =
    CHARACTER_COUNTRIES.find((c) => c.code === selectedCountry) || CHARACTER_COUNTRIES[0];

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
    const finalPrompt = optimizePrompt(text, culturalBackground, imageStyle, selectedCountry);

    try {
      // Request generation from server image service (AI Horde -> Wikimedia -> Picsum)
      const res = await fetch("/api/image/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: finalPrompt,
          width,
          height,
          ratio,
          style: imageStyle,
        }),
      });

      let targetUrl = "";
      if (res.ok) {
        const data = await res.json();
        if (data.ok && data.imageUrl) {
          targetUrl = data.imageUrl;
        }
      }

      if (!targetUrl) {
        const seed = Math.floor(Math.random() * 1000000);
        targetUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(
          finalPrompt,
        )}?width=${width}&height=${height}&seed=${seed}&nologo=true`;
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
        fallbackImg.onload = () => {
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
            },
            ...prev,
          ]);
          setLoading(false);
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
        },
        ...prev,
      ]);
      setLoading(false);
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
            className="px-3.5 py-1.5 rounded-lg bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 text-xs font-mono font-bold flex items-center gap-1.5"
          >
            <Zap className="w-3.5 h-3.5" />
            <span>{tokens} ⚡ tokens</span>
          </div>
          <Link
            to="/gallery"
            className="px-4 py-2 rounded-xl border border-indigo-500/40 bg-indigo-950/40 text-indigo-300 font-bold text-xs hover:bg-indigo-900/50 hover:text-white transition flex items-center gap-1.5 shadow-sm"
          >
            <span>🖼️ معرض الصور</span>
          </Link>
          <Link
            to="/enhance"
            className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-bold text-xs hover:bg-indigo-500 shadow-md transition flex items-center gap-2"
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
            to="/anatomy"
            className="px-4 py-2 rounded-xl border border-amber-500/40 bg-amber-950/40 text-amber-300 font-bold text-xs hover:bg-amber-900/50 hover:text-white transition flex items-center gap-2 shadow-sm"
          >
            <Compass className="w-3.5 h-3.5 text-amber-400" />
            <span>AnatomaArt</span>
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
              <label className="block text-xs text-slate-400 mb-1">Prompt</label>
              <textarea
                rows={4}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="A neon cyberpunk city in the rain, cinematic lighting..."
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500"
              />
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
          </aside>

          {/* Generation feed */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">Your Creations</h3>
              <Link
                to="/gallery"
                className="text-xs font-semibold text-indigo-400 hover:text-indigo-300 flex items-center gap-1 transition"
              >
                <span>فتح معرض الصور</span>
                <span dir="ltr">→</span>
              </Link>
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
                  className="group relative overflow-hidden rounded-2xl bg-slate-900 border border-slate-800 hover:border-indigo-500/50 transition shadow-lg"
                >
                  <img
                    src={c.url}
                    alt={c.prompt}
                    loading="lazy"
                    className="w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                  {/* Top metadata tags */}
                  <div className="absolute top-2 inset-x-2 flex items-center justify-between pointer-events-none z-10">
                    {c.country ? (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-slate-950/80 text-emerald-300 border border-emerald-500/30 backdrop-blur-md shadow-sm">
                        {c.country}
                      </span>
                    ) : (
                      <span />
                    )}
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-mono bg-slate-950/80 text-slate-300 border border-slate-700/60 backdrop-blur-md">
                      {c.ratio}
                    </span>
                  </div>
                  <div className="absolute inset-x-0 bottom-0 p-3 bg-slate-950/80 backdrop-blur opacity-0 group-hover:opacity-100 transition flex items-center justify-between gap-2">
                    <p className="text-xs text-slate-300 line-clamp-2">{c.prompt}</p>
                    <div className="flex items-center gap-1.5 shrink-0">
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
              ))}
              {!loading && creations.length === 0 && (
                <p className="text-xs text-slate-500">
                  No creations yet — write a prompt and hit Generate.
                </p>
              )}
            </div>
          </div>
        </section>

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
    </div>
  );
}
