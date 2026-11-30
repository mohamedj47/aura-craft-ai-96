export interface LensPreset {
  id: string;
  labelAr: string;
  labelEn: string;
  focalBadge: string;
  descriptionAr: string;
  promptDirective: string;
}

export interface LightingPreset {
  id: string;
  labelAr: string;
  labelEn: string;
  moodBadge: string;
  descriptionAr: string;
  promptDirective: string;
}

export interface DirectorOptionPreset {
  id: string;
  labelAr: string;
  badge: string;
  descriptionAr: string;
  promptDirective: string;
}

export interface QuickDirectorRecipe {
  id: string;
  labelAr: string;
  descriptionAr: string;
  lensId: string;
  lightingId: string;
  framingId: string;
  poseId: string;
  colorGradeId: string;
  finishId: string;
}

export interface CinematographyOptions {
  framingId?: string | null;
  poseId?: string | null;
  colorGradeId?: string | null;
  finishId?: string | null;
}

export const LENS_PRESETS: LensPreset[] = [
  {
    id: "none",
    labelAr: "بدون إعداد إضافي (حسب الوصف)",
    labelEn: "No Extra Lens Setting",
    focalBadge: "None",
    descriptionAr: "لا يضيف أي إعداد عدسة أو بُعد بؤري على النص المكتوب.",
    promptDirective: "",
  },
  {
    id: "85mm-f14",
    labelAr: "85mm f/1.4 بورتريه احترافي",
    labelEn: "85mm f/1.4 Prime Portrait",
    focalBadge: "85mm f/1.4",
    descriptionAr: "عزل خيالي للخلفية (Bokeh) مع تناسب طبيعي لملامح الوجه والعيون.",
    promptDirective:
      "shot on 85mm f/1.4 prime portrait lens, shallow depth of field, creamy optical bokeh, crisp iris catchlights, natural facial proportion compression",
  },
  {
    id: "35mm-anamorphic",
    labelAr: "35mm أنامورفيك سينمائي",
    labelEn: "35mm Anamorphic Cinema",
    focalBadge: "35mm Anamorphic",
    descriptionAr: "لقطة سينمائية متسعة تحافظ على الشخصية والبيئة بتفاصيل فيلمية.",
    promptDirective:
      "35mm anamorphic cinema lens, subtle optical horizontal flare, organic film grain, immersive environmental framing, rich 2.39:1 motion picture aesthetic",
  },
  {
    id: "50mm-leica",
    labelAr: "50mm لايكا وثائقي طبيعي",
    labelEn: "50mm Leica Summilux",
    focalBadge: "50mm f/1.4",
    descriptionAr: "منظور قريب من العين البشرية بواقعية دقيقة وتباين متوازن.",
    promptDirective:
      "captured with 50mm f/1.4 rangefinder lens, true-to-eye natural perspective, fine micro-contrast, candid editorial documentary realism",
  },
  {
    id: "24mm-wide",
    labelAr: "24mm عدسة معمارية واسعة",
    labelEn: "24mm f/2.8 Wide Scene",
    focalBadge: "24mm f/2.8",
    descriptionAr: "مثالية للمشاهد التأسيسية والعمارة والديكور الواسع مع عمق كامل.",
    promptDirective:
      "24mm f/2.8 wide-angle lens, expansive spatial depth, sharp foreground-to-background architectural geometry, minimal barrel distortion",
  },
  {
    id: "135mm-tele",
    labelAr: "135mm عزل تام (Telephoto)",
    labelEn: "135mm f/1.8 Telephoto",
    focalBadge: "135mm f/1.8",
    descriptionAr: "تركيز مكثف على الموضوع مع ضغط المسافة وعزل ناعم للخلفية.",
    promptDirective:
      "135mm f/1.8 telephoto prime lens, compressed atmospheric background, ultra-clean subject isolation, silky smooth tonal falloff",
  },
  {
    id: "105mm-macro",
    labelAr: "105mm ماكرو للتفاصيل الدقيقة",
    labelEn: "105mm f/2.8 Macro Detail",
    focalBadge: "105mm Macro",
    descriptionAr: "تركيز فائق الحدة يبرز نسيج القماش وتفاصيل الوجه والضوء عن قرب.",
    promptDirective:
      "105mm f/2.8 macro prime lens, razor-sharp optical focus on fine textures and eye reflections, ultra-smooth background falloff",
  },
];

export const LIGHTING_PRESETS: LightingPreset[] = [
  {
    id: "none",
    labelAr: "بدون إعداد إضافي (حسب الوصف)",
    labelEn: "No Extra Lighting Setting",
    moodBadge: "None",
    descriptionAr: "لا يضيف أي إعداد إضاءة إضافي على النص المكتوب.",
    promptDirective: "",
  },
  {
    id: "rembrandt",
    labelAr: "إضاءة رامبرانت الدرامية",
    labelEn: "Rembrandt Chiaroscuro",
    moodBadge: "45° Key",
    descriptionAr: "ضوء جانبي بزاوية 45 درجة ينحت الملامح مع ظلال ناعمة ودفء كلاسيكي.",
    promptDirective:
      "Rembrandt chiaroscuro lighting, 45-degree warm key light with soft cheek shadow triangle, deep sculptural depth, rich tonal contrast",
  },
  {
    id: "golden-rim",
    labelAr: "الساعة الذهبية وإضاءة الحافة",
    labelEn: "Golden Hour Rim Light",
    moodBadge: "3200K Warm",
    descriptionAr: "ضوء شمس دافئ قبل الغروب يحدد الشعر والكتفين بهالة ذهبية ناعمة.",
    promptDirective:
      "golden hour directional sunlight, glowing warm rim light along hair and shoulders, soft atmospheric amber haze, natural luminous skin tones",
  },
  {
    id: "atelier-softbox",
    labelAr: "إضاءة أتيليه ناعمة",
    labelEn: "Classical Atelier Softbox",
    moodBadge: "Diffused North",
    descriptionAr: "ضوء نافذة فنية منتشرة تبرز أدق تفاصيل الأقمشة والملامح بدون ظلال قاسية.",
    promptDirective:
      "diffused northern atelier window illumination, large studio softbox fill, balanced midtones, museum-grade fabric and skin micro-texture clarity",
  },
  {
    id: "volumetric-noir",
    labelAr: "أشعة ضبابية ليلية (Volumetric)",
    labelEn: "Volumetric Nocturne Beams",
    moodBadge: "Atmosphere",
    descriptionAr: "أشعة ضوء سينمائية تخترق ضباباً خفيفاً مع تباين ألوان دافئة وباردة.",
    promptDirective:
      "volumetric light rays piercing soft ambient mist, balanced warm tungsten key against cool slate shadows, atmospheric cinematic depth",
  },
  {
    id: "butterfly-studio",
    labelAr: "إضاءة بورتريه علوية متوازنة",
    labelEn: "Butterfly Studio Key",
    moodBadge: "Soft Key",
    descriptionAr: "ضوء علوي متماثل يبرز ملامح الوجه بنقاء استوديو نظيف ومتوازن.",
    promptDirective:
      "clean butterfly overhead studio key light with subtle lower reflector fill, crisp facial definition, smooth shadow transitions, commercial clarity",
  },
  {
    id: "candlelight-warm",
    labelAr: "إضاءة دافئة خافتة (أباجور / شموع)",
    labelEn: "Practical Amber Lamps",
    moodBadge: "2400K Amber",
    descriptionAr: "إضاءة منزلية دافئة ناعمة من مصابيح جانبية تمنح مشهداً هادئاً أنيقاً.",
    promptDirective:
      "warm 2400K practical bedside lamp illumination, soft amber wraparound glow, gentle velvety room shadows, rich warm highlights",
  },
  {
    id: "neon-rim",
    labelAr: "إضاءة حافة نيون عصرية (Dual Rim)",
    labelEn: "Modern Editorial Dual Neon",
    moodBadge: "Dual Edge",
    descriptionAr: "ضوء جانبي بارد ودافئ متقابل يمنح عمقاً عصرياً للتصوير الليلي.",
    promptDirective:
      "editorial split rim lighting with cool moonlight blue edge and warm amber key fill, crisp specular highlights, modern fashion depth",
  },
];

export const FRAMING_PRESETS: DirectorOptionPreset[] = [
  {
    id: "none",
    labelAr: "بدون إعداد إضافي (حسب الوصف)",
    badge: "None",
    descriptionAr: "لا يضيف أي توجيه كادر أو زاوية كاميرا على النص.",
    promptDirective: "",
  },
  {
    id: "close-up",
    labelAr: "لقطة قريبة للوجه والعيون (Close-Up)",
    badge: "Close-Up",
    descriptionAr: "تركيز قريب يبرز تعابير الوجه والعيون والكتفين بوضوح فائق.",
    promptDirective:
      "close-up portrait framing from shoulders up, head and eyes sharp in focus, balanced headroom",
  },
  {
    id: "medium-shot",
    labelAr: "لقطة متوسطة حتى الخصر (Medium Shot)",
    badge: "Waist-Up",
    descriptionAr: "توازن مثالي بين تعابير الوجه ووقفة الجسد وتفاصيل الأزياء.",
    promptDirective:
      "classic medium waist-up editorial shot, clear expression with upper-body posture and wardrobe visibility",
  },
  {
    id: "three-quarter",
    labelAr: "لقطة ثلاثة أرباع (3/4 Editorial)",
    badge: "3/4 Shot",
    descriptionAr: "إطار مجلات احترافي يظهر الشخصية حتى ما بعد الركبتين مع سياق المكان.",
    promptDirective:
      "three-quarter length fashion editorial framing, graceful posture alignment, cohesive environmental depth",
  },
  {
    id: "full-body",
    labelAr: "لقطة كاملة للجسد والوقفة (Full Body)",
    badge: "Full Body",
    descriptionAr: "إظهار كامل القامة من الرأس حتى القدمين بتناسب تشريحي دقيق.",
    promptDirective:
      "full-body head-to-toe composition with generous floor space, grounded stance, accurate anatomical proportions",
  },
  {
    id: "low-angle",
    labelAr: "زاوية منخفضة مهيبة (Low Angle)",
    badge: "Low Angle",
    descriptionAr: "كاميرا منخفضة قليلاً تمنح الشخصية حضوراً قيادياً وشامخاً.",
    promptDirective:
      "subtle low-angle hero camera perspective looking slightly upward, commanding presence and elongated silhouette",
  },
  {
    id: "over-shoulder",
    labelAr: "من فوق الكتف سينمائي (Over-Shoulder)",
    badge: "Over Shoulder",
    descriptionAr: "زاوية سردية غامرة تخلق عمقاً وتواصلاً بصرياً مباشراً.",
    promptDirective:
      "over-the-shoulder cinematic framing, foreground depth blur leading toward clear expressive eye contact",
  },
];

export const POSE_PRESETS: DirectorOptionPreset[] = [
  {
    id: "none",
    labelAr: "بدون إعداد إضافي (حسب الوصف)",
    badge: "None",
    descriptionAr: "يعتمد الوضعية والتعبير المذكورين في النص فقط دون أي إضافات.",
    promptDirective: "",
  },
  {
    id: "direct-gaze",
    labelAr: "نظرة واثقة وجذابة للكاميرا",
    badge: "Eye Contact",
    descriptionAr: "تواصل بصري مباشر وحضور واثق مع استرخاء طبيعي للكتفين.",
    promptDirective:
      "poised upright posture, relaxed shoulders, captivating direct eye contact into the lens, composed natural expression",
  },
  {
    id: "contrapposto",
    labelAr: "وقفة كلاسيكية متوازنة (Contrapposto)",
    badge: "Classical Pose",
    descriptionAr: "توزيع وزن الجسد بأسلوب المنحوتات الكلاسيكية لإبراز الانسيابية.",
    promptDirective:
      "classical contrapposto weight-shift stance, natural S-curve torso poise, balanced relaxed limbs, sculptural elegance",
  },
  {
    id: "over-shoulder-glance",
    labelAr: "التفاتة من فوق الكتف",
    badge: "Shoulder Look",
    descriptionAr: "وضعية بورتريه فنية يلتفت فيها الرأس نحو الكاميرا برقة.",
    promptDirective:
      "graceful torso angled away with head turning gently back over the shoulder toward the camera, expressive poised gaze",
  },
  {
    id: "seated-relaxed",
    labelAr: "جلسة استرخاء أنيقة (Seated Editorial)",
    badge: "Seated",
    descriptionAr: "جلوس طبيعي مسترخٍ يناسب غرف الاستقبال والأرائك والأماكن الداخلية.",
    promptDirective:
      "relaxed natural seated posture, effortless editorial lounge poise, hands resting naturally with authentic grace",
  },
  {
    id: "candid-motion",
    labelAr: "حركة عفوية وتدفق أقمشة وشعر",
    badge: "In Motion",
    descriptionAr: "لقطة حية وسط حركة طبيعية مع انسياب الشعر والأقمشة.",
    promptDirective:
      "candid mid-stride subtle movement, organic wind movement in hair strands and flowing fabric folds, lifelike dynamism",
  },
  {
    id: "serene-profile",
    labelAr: "بورتريه جانبي تأملي (Profile)",
    badge: "Profile",
    descriptionAr: "ملامح جانبية نقية تبرز خط الفك والأنف مع إضاءة ناعمة.",
    promptDirective:
      "refined side-profile silhouette composition, serene thoughtful gaze off-camera, clean facial contour definition",
  },
];

export const COLOR_GRADE_PRESETS: DirectorOptionPreset[] = [
  {
    id: "none",
    labelAr: "بدون إعداد إضافي (ألوان طبيعية)",
    badge: "None",
    descriptionAr: "ألوان طبيعية بدون أي تدرج أو فلتر لوني مضاف.",
    promptDirective: "",
  },
  {
    id: "portra-400",
    labelAr: "Kodak Portra 400 (بشرة دافئة طبيعية)",
    badge: "Portra 400",
    descriptionAr: "درجات بشرة ناعمة دافئة محببة وتدرج ظلال سينمائي أصيل.",
    promptDirective:
      "Kodak Portra 400 analog color science, warm creamy skin undertones, soft pastel highlight rolloff, subtle organic film grain",
  },
  {
    id: "cinestill-800t",
    labelAr: "Cinestill 800T (سينما ليلية دافئة)",
    badge: "800T Cinema",
    descriptionAr: "مثالية للمشاهد الداخلية والليلية مع هالة ضوئية دافئة حول المصابيح.",
    promptDirective:
      "CineStill 800T tungsten motion picture film stock, lush shadow depth, subtle warm halation around highlights, rich nocturnal atmosphere",
  },
  {
    id: "bw-tri-x",
    labelAr: "Kodak Tri-X أبيض وأسود كلاسيكي",
    badge: "Tri-X B&W",
    descriptionAr: "مونوكروم فاخر بتباين غني وتدرجات رمادية عميقة.",
    promptDirective:
      "Kodak Tri-X 400 fine-art black and white photography, rich deep silver-gelatin blacks, crisp tonal separation, timeless monochrome contrast",
  },
  {
    id: "teal-amber",
    labelAr: "تباين سينمائي (Amber & Slate)",
    badge: "Cinema Grade",
    descriptionAr: "درجات عنبر دافئة للبشرة مقابل ظلال زرقاء رمادية عميقة.",
    promptDirective:
      "theatrical motion picture color grading, warm golden-amber midtones and skin highlights contrasted against deep cool slate shadows",
  },
  {
    id: "magazine-editorial",
    labelAr: "تدرج مجلات راقٍ (Soft Luxury)",
    badge: "Editorial",
    descriptionAr: "أبيض نقي مع ألوان هادئة متناغمة مناسبة للأزياء الراقية.",
    promptDirective:
      "high-fashion glossy magazine color calibration, clean highlights, velvety blacks, refined muted luxury palette",
  },
];

export const TEXTURE_FINISH_PRESETS: DirectorOptionPreset[] = [
  {
    id: "none",
    labelAr: "بدون إعداد إضافي (حسب الوصف)",
    badge: "None",
    descriptionAr: "يعتمد تفاصيل البيئة والخامات من النص فقط دون إضافات.",
    promptDirective: "",
  },
  {
    id: "ultra-real-skin",
    labelAr: "واقعية فائقة للبشرة والمسام والخامات",
    badge: "Real Texture",
    descriptionAr: "إبراز المسام الطبيعية وتفاصيل الشعر والقماش دون تنعيم بلاستيكي.",
    promptDirective:
      "hyper-realistic natural skin pores and fine surface imperfections, authentic woven fabric threads, crisp hair strand separation, zero plastic airbrushing",
  },
  {
    id: "luxury-warm-interior",
    labelAr: "ديكور غرفة فاخرة وإضاءة منزلية دافئة",
    badge: "Warm Interior",
    descriptionAr: "أجواء غرفة راقية بأقمشة ناعمة وإضاءة أباجورات دافئة هادئة.",
    promptDirective:
      "refined luxury interior suite background with plush neutral upholstery, soft ambient warm lamp glow, tasteful architectural depth",
  },
  {
    id: "classical-atelier",
    labelAr: "مرسم فني كلاسيكي (رخام وأقمشة)",
    badge: "Atelier Set",
    descriptionAr: "خلفية استوديو فني بأعمدة كلاسيكية وستائر منسدلة.",
    promptDirective:
      "classical fine-art sculpture atelier backdrop, draped linen textiles, warm plaster walls, timeless museum gallery atmosphere",
  },
  {
    id: "minimal-dark-studio",
    labelAr: "خلفية استوديو داكنة نقية",
    badge: "Dark Studio",
    descriptionAr: "خلفية داكنة ناعمة تعزل الشخصية تماماً وتبرز الإضاءة.",
    promptDirective:
      "clean seamless dark charcoal studio cyclorama background, zero visual distractions, sculpted edge separation",
  },
  {
    id: "mist-atmosphere",
    labelAr: "ضباب جوي وعمق سينمائي ناعم",
    badge: "Mist Depth",
    descriptionAr: "طبقة ضباب خفيفة في الخلفية تضفي عمقاً وبعداً ثالثاً للمشهد.",
    promptDirective:
      "subtle atmospheric mist and soft floating dust motes catching light, layered foreground-to-background atmospheric perspective",
  },
];

export const QUICK_DIRECTOR_RECIPES: QuickDirectorRecipe[] = [
  {
    id: "cinematic-portrait",
    labelAr: "بورتريه سينمائي دافئ",
    descriptionAr: "عدسة 85mm + ساعة ذهبية + لقطة متوسطة + Portra 400 + واقعية البشرة",
    lensId: "85mm-f14",
    lightingId: "golden-rim",
    framingId: "medium-shot",
    poseId: "direct-gaze",
    colorGradeId: "portra-400",
    finishId: "ultra-real-skin",
  },
  {
    id: "fashion-editorial",
    labelAr: "جلسة فاشون وتصوير مجلات",
    descriptionAr: "عدسة 85mm + إضاءة أتيليه ناعمة + كادر 3/4 + وقفة كلاسيكية + تدرج مجلات",
    lensId: "85mm-f14",
    lightingId: "atelier-softbox",
    framingId: "three-quarter",
    poseId: "contrapposto",
    colorGradeId: "magazine-editorial",
    finishId: "ultra-real-skin",
  },
  {
    id: "warm-evening-suite",
    labelAr: "مشهد مسائي دافئ خافت",
    descriptionAr: "عدسة 50mm + إضاءة عنبر خافتة + جلسة مسترخية + 800T + ديكور فاخر",
    lensId: "50mm-leica",
    lightingId: "candlelight-warm",
    framingId: "three-quarter",
    poseId: "seated-relaxed",
    colorGradeId: "cinestill-800t",
    finishId: "luxury-warm-interior",
  },
  {
    id: "classical-sculpture",
    labelAr: "دراسة تشريح وفن كلاسيكي",
    descriptionAr: "عدسة 50mm + إضاءة رامبرانت + كادر كامل + Contrapposto + مرسم كلاسيكي",
    lensId: "50mm-leica",
    lightingId: "rembrandt",
    framingId: "full-body",
    poseId: "contrapposto",
    colorGradeId: "bw-tri-x",
    finishId: "classical-atelier",
  },
  {
    id: "cinema-action",
    labelAr: "مشهد فيلمي متسع ودرامي",
    descriptionAr: "عدسة 35mm أنامورفيك + أشعة ضبابية + زاوية مهيبة + حركة + Teal & Amber",
    lensId: "35mm-anamorphic",
    lightingId: "volumetric-noir",
    framingId: "low-angle",
    poseId: "candid-motion",
    colorGradeId: "teal-amber",
    finishId: "mist-atmosphere",
  },
];

export function getLensPresetById(id?: string | null): LensPreset {
  return LENS_PRESETS.find((l) => l.id === id) ?? LENS_PRESETS[0]!;
}

export function getLightingPresetById(id?: string | null): LightingPreset {
  return LIGHTING_PRESETS.find((l) => l.id === id) ?? LIGHTING_PRESETS[0]!;
}

export function getFramingPresetById(id?: string | null): DirectorOptionPreset {
  return FRAMING_PRESETS.find((f) => f.id === id) ?? FRAMING_PRESETS[0]!;
}

export function getPosePresetById(id?: string | null): DirectorOptionPreset {
  return POSE_PRESETS.find((p) => p.id === id) ?? POSE_PRESETS[0]!;
}

export function getColorGradePresetById(id?: string | null): DirectorOptionPreset {
  return COLOR_GRADE_PRESETS.find((c) => c.id === id) ?? COLOR_GRADE_PRESETS[0]!;
}

export function getTextureFinishPresetById(id?: string | null): DirectorOptionPreset {
  return TEXTURE_FINISH_PRESETS.find((t) => t.id === id) ?? TEXTURE_FINISH_PRESETS[0]!;
}

/**
 * Composes selected Lens + Lighting + optional Director Extensions cleanly into a prompt directive string.
 */
export function buildCinematographySuffix(
  lensId?: string | null,
  lightingId?: string | null,
  options?: CinematographyOptions,
): string {
  const lens = getLensPresetById(lensId);
  const lighting = getLightingPresetById(lightingId);
  const framing = getFramingPresetById(options?.framingId);
  const pose = getPosePresetById(options?.poseId);
  const colorGrade = getColorGradePresetById(options?.colorGradeId);
  const finish = getTextureFinishPresetById(options?.finishId);

  const parts = [
    framing.promptDirective,
    pose.promptDirective,
    lens.promptDirective,
    lighting.promptDirective,
    colorGrade.promptDirective,
    finish.promptDirective,
  ].filter((p) => p.length > 0);
  return parts.join(", ");
}

/**
 * Safely appends cinematography optical, lighting, framing, pose, color grade, and finish directives
 * to a base prompt without duplicating existing clauses when re-applied.
 */
export function applyCinematographyToPrompt(
  basePrompt: string,
  lensId?: string | null,
  lightingId?: string | null,
  options?: CinematographyOptions,
): string {
  const trimmed = basePrompt.trim();
  const suffix = buildCinematographySuffix(lensId, lightingId, options);
  if (!suffix) return trimmed;
  if (!trimmed) return suffix;

  const lens = getLensPresetById(lensId);
  const lighting = getLightingPresetById(lightingId);
  const framing = getFramingPresetById(options?.framingId);
  const pose = getPosePresetById(options?.poseId);
  const colorGrade = getColorGradePresetById(options?.colorGradeId);
  const finish = getTextureFinishPresetById(options?.finishId);

  const piecesToAppend: string[] = [];
  const lower = trimmed.toLowerCase();

  const tryAddDirective = (directive: string, uniqueNeedle?: string) => {
    if (!directive) return;
    const needle = (uniqueNeedle || directive.split(",")[0] || "").trim().toLowerCase();
    if (!needle || !lower.includes(needle)) {
      piecesToAppend.push(directive);
    }
  };

  tryAddDirective(framing.promptDirective);
  tryAddDirective(pose.promptDirective);
  tryAddDirective(lens.promptDirective, lens.focalBadge.split(" ")[0]);
  tryAddDirective(lighting.promptDirective);
  tryAddDirective(colorGrade.promptDirective);
  tryAddDirective(finish.promptDirective);

  if (piecesToAppend.length === 0) return trimmed;

  const sep = /[.!?،,:؛]$/.test(trimmed) ? " " : ", ";
  return `${trimmed}${sep}${piecesToAppend.join(", ")}`;
}
