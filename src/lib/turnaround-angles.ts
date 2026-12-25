export type TurnaroundAngleId =
  "front_face" | "quarter_right" | "profile_right" | "back_view" | "profile_left" | "quarter_left";

export type RotationDirection = "right_to_left" | "left_to_right";

export interface TurnaroundAnglePreset {
  id: TurnaroundAngleId;
  degrees: number;
  labelAr: string;
  shortLabelAr: string;
  labelEn: string;
  descriptionAr: string;
  cameraDirective: string;
}

/**
 * Ordered circularly from Front (0°), sweeping Right (+45° -> +90°),
 * through Back (180°), and returning from Left (270° -> 315°).
 */
export const TURNAROUND_ANGLES: TurnaroundAnglePreset[] = [
  {
    id: "front_face",
    degrees: 0,
    labelAr: "الوجه والأمام (0°)",
    shortLabelAr: "الوجه 0°",
    labelEn: "Front / Face View (0°)",
    descriptionAr: "إظهار وجه الشخصية وملامحها والأزياء من الأمام مباشرة",
    cameraDirective:
      "Rotate camera and character to a direct front-facing portrait view (0 degrees). Show the character's full face, eyes, natural expression, and exact body from the front, strictly preserving exact facial identity, hairstyle, skin tone, and body state (strictly preserve exact clothing or nudity/undress 1:1 with zero added garments, tops, or underwear).",
  },
  {
    id: "quarter_right",
    degrees: 45,
    labelAr: "التفاف يمين (45°)",
    shortLabelAr: "يمين 45°",
    labelEn: "Right Three-Quarter (45°)",
    descriptionAr: "زاوية التفاف 45° نحو اليمين لإبراز أبعاد الوجه والكتف",
    cameraDirective:
      "Rotate viewpoint 45 degrees from left to right to show a natural three-quarter right angle view of the character. Preserve exact facial features, hairstyle, body state (clothing or nudity/undress 1:1 with zero added garments), lighting, and background consistency.",
  },
  {
    id: "profile_right",
    degrees: 90,
    labelAr: "جانب أيمن (90°)",
    shortLabelAr: "يمين 90°",
    labelEn: "Right Side Profile (90°)",
    descriptionAr: "إظهار الجانب الأيمن الكامل للشخصية والملابس",
    cameraDirective:
      "Rotate viewpoint 90 degrees from left to right to show a crisp right-side profile view of the character. Preserve exact facial profile structure, hairstyle from the side, body state (clothing or nudity/undress 1:1 with zero added garments), and matching scene environment.",
  },
  {
    id: "back_view",
    degrees: 180,
    labelAr: "خلفية وظهر الشخصية (180°)",
    shortLabelAr: "الخلفية 180°",
    labelEn: "Back View (180°)",
    descriptionAr: "التفاف كامل 180° لإظهار ظهر الشخصية والشعر والأزياء من الخلف",
    cameraDirective:
      "Rotate viewpoint 180 degrees around the subject to show the complete back view of the character seen from behind. Show the back of the head, full back of the hairstyle, shoulders, and back design matching the exact body state (clothing or nudity/undress 1:1 with zero added garments) from input image with lighting and environment seamlessly.",
  },
  {
    id: "profile_left",
    degrees: 270,
    labelAr: "جانب أيسر (90° يسار)",
    shortLabelAr: "يسار 90°",
    labelEn: "Left Side Profile (270°)",
    descriptionAr: "إظهار الجانب الأيسر الكامل للشخصية والملابس",
    cameraDirective:
      "Rotate viewpoint 90 degrees from right to left to show a crisp left-side profile view of the character. Preserve exact facial profile structure, hairstyle from the left side, body state (clothing or nudity/undress 1:1 with zero added garments), and matching scene environment.",
  },
  {
    id: "quarter_left",
    degrees: 315,
    labelAr: "التفاف يسار (45° يسار)",
    shortLabelAr: "يسار 45°",
    labelEn: "Left Three-Quarter (315°)",
    descriptionAr: "زاوية التفاف 45° نحو اليسار لإبراز الملامح والملابس",
    cameraDirective:
      "Rotate viewpoint 90 degrees from right to left to show a natural three-quarter left angle view of the character. Preserve exact facial features, hairstyle, body state (clothing or nudity/undress 1:1 with zero added garments), lighting, and background consistency.",
  },
];

export const CORE_TURNAROUND_SEQUENCE: TurnaroundAngleId[] = [
  "front_face",
  "profile_right",
  "back_view",
  "profile_left",
];

export function getTurnaroundPreset(id: TurnaroundAngleId): TurnaroundAnglePreset {
  return TURNAROUND_ANGLES.find((a) => a.id === id) || TURNAROUND_ANGLES[0]!;
}

/**
 * Steps one notch Right-to-Left (counter-clockwise around subject: Right -> Front -> Left -> Back -> Right)
 */
export function getNextAngleRightToLeft(currentId: TurnaroundAngleId): TurnaroundAngleId {
  const rtlOrder: TurnaroundAngleId[] = [
    "profile_right",
    "quarter_right",
    "front_face",
    "quarter_left",
    "profile_left",
    "back_view",
  ];
  const idx = rtlOrder.indexOf(currentId);
  const nextIdx = idx === -1 ? 0 : (idx + 1) % rtlOrder.length;
  return rtlOrder[nextIdx]!;
}

/**
 * Steps one notch Left-to-Right (clockwise around subject: Left -> Front -> Right -> Back -> Left)
 */
export function getNextAngleLeftToRight(currentId: TurnaroundAngleId): TurnaroundAngleId {
  const ltrOrder: TurnaroundAngleId[] = [
    "profile_left",
    "quarter_left",
    "front_face",
    "quarter_right",
    "profile_right",
    "back_view",
  ];
  const idx = ltrOrder.indexOf(currentId);
  const nextIdx = idx === -1 ? 0 : (idx + 1) % ltrOrder.length;
  return ltrOrder[nextIdx]!;
}

export function buildTurnaroundEditPrompt(angleId: TurnaroundAngleId, customNote?: string): string {
  const preset = getTurnaroundPreset(angleId);
  const extra = (customNote || "").trim();
  if (!extra) {
    return preset.cameraDirective;
  }
  return `${preset.cameraDirective} Additional detail: ${extra}`;
}

export function buildTurnaroundVideoDirection(mode: "rtl" | "ltr" | "back" | "face"): {
  cameraMotion: "orbit_rtl" | "orbit_ltr" | "turn_back" | "turn_face";
  prompt: string;
  labelAr: string;
} {
  switch (mode) {
    case "rtl":
      return {
        cameraMotion: "orbit_rtl",
        labelAr: "التفاف من اليمين إلى اليسار",
        prompt:
          "The character and camera smoothly rotate 360 degrees from right to left, revealing the right side profile, front face cleanly, left profile, and back view with natural posture and seamless identity consistency",
      };
    case "ltr":
      return {
        cameraMotion: "orbit_ltr",
        labelAr: "التفاف من اليسار إلى اليمين",
        prompt:
          "The character and camera smoothly rotate 360 degrees from left to right, revealing the left side profile, front face cleanly, right profile, and back view with natural posture and seamless identity consistency",
      };
    case "back":
      return {
        cameraMotion: "turn_back",
        labelAr: "التفاف لإظهار خلفية الشخصية",
        prompt:
          "The camera smoothly orbits 180 degrees around the character to clearly reveal the back view, back of hair, shoulders, and back outfit details while preserving lighting and environment",
      };
    case "face":
      return {
        cameraMotion: "turn_face",
        labelAr: "التفاف لإظهار الوجه بوضوح",
        prompt:
          "The character gracefully turns forward to face the camera directly, revealing the full front face, expressive eyes, and front outfit details clearly with consistent identity",
      };
  }
}
