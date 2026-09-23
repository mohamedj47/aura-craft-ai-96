export type CameraMotion =
  | "static"
  | "pan_left"
  | "pan_right"
  | "tilt_up"
  | "tilt_down"
  | "zoom_in"
  | "zoom_out"
  | "dolly_in"
  | "dolly_out"
  | "orbit";

export type MotionLevel = "low" | "medium" | "high";

export type VideoStyle = "cinematic" | "realistic" | "anime" | "3d" | "vibrant" | "none";

export interface VideoPromptOptions {
  userPrompt: string;
  uiCameraMotion?: CameraMotion | string;
  uiMotionLevel?: MotionLevel | string;
  uiDuration?: 5 | 10 | number;
  uiStyle?: VideoStyle | string;
  uiAspectRatio?: "16:9" | "9:16" | "1:1" | string;
  imageDescription?: string;
}

export interface BuildPromptResult {
  finalPrompt: string;
  resolvedCameraMotion: CameraMotion;
  motionLevel: MotionLevel;
  duration: number;
  style: string;
  cameraSource: "USER_PROMPT" | "CAMERA_UI_DEFAULT";
}

/**
 * Detects explicit camera motion requested by the user inside their prompt text.
 * Rule: USER PROMPT > CAMERA UI DEFAULT.
 * If user requests static camera (e.g. "camera remains completely static"),
 * camera motion MUST be resolved to "static" and never overridden by UI or secondary additions.
 */
export function detectCameraMotionInPrompt(prompt: string): CameraMotion | null {
  const p = prompt.toLowerCase();

  // Explicit static camera requests
  if (
    /\b(static camera|camera (?:remains|stays|is)? (?:completely )?static|stationary camera|no camera (?:movement|motion)|fixed camera|locked[- ](?:off|down) camera|without (?:any )?camera (?:movement|motion))\b/i.test(
      p,
    )
  ) {
    return "static";
  }

  // Zoom / Dolly in
  if (/\b(zoom(?:ing)? in|dolly in|camera zooms? in|push in|pushing in)\b/i.test(p)) {
    return "zoom_in";
  }

  // Zoom / Dolly out
  if (/\b(zoom(?:ing)? out|dolly out|camera zooms? out|pull back|pulling back)\b/i.test(p)) {
    return "zoom_out";
  }

  // Pan left
  if (/\b(pan(?:ning)? left|camera pans? left)\b/i.test(p)) {
    return "pan_left";
  }

  // Pan right
  if (/\b(pan(?:ning)? right|camera pans? right)\b/i.test(p)) {
    return "pan_right";
  }

  // Tilt up
  if (/\b(tilt(?:ing)? up|camera tilts? up)\b/i.test(p)) {
    return "tilt_up";
  }

  // Tilt down
  if (/\b(tilt(?:ing)? down|camera tilts? down)\b/i.test(p)) {
    return "tilt_down";
  }

  // Orbit
  if (/\b(orbit(?:ing)?|camera orbits?|360(?: degree)? camera)\b/i.test(p)) {
    return "orbit";
  }

  return null;
}

/**
 * Normalizes CameraMotion string safely.
 */
function normalizeCameraMotion(val?: string): CameraMotion {
  const valid: CameraMotion[] = [
    "static",
    "pan_left",
    "pan_right",
    "tilt_up",
    "tilt_down",
    "zoom_in",
    "zoom_out",
    "dolly_in",
    "dolly_out",
    "orbit",
  ];
  if (val && valid.includes(val as CameraMotion)) {
    return val as CameraMotion;
  }
  return "static";
}

/**
 * Builds the Final Video Prompt respecting:
 * 1. User Prompt is the primary source of truth for motion.
 * 2. Never invent verbs or unsolicited actions (e.g. NO "friendly waving motion", NO walking, smiling, breathing).
 * 3. Never inject subjective adjectives ("friendly", "warm", "authentic", "gentle") unless requested by user or style.
 * 4. Priority: USER PROMPT > CAMERA UI DEFAULT.
 * 5. Camera Motion must NEVER conflict with user prompt.
 */
export function buildVideoPrompt(options: VideoPromptOptions): BuildPromptResult {
  const rawUserPrompt = (options.userPrompt || "").trim();

  // 1. Detect camera motion priority
  const detectedCamera = detectCameraMotionInPrompt(rawUserPrompt);
  let resolvedCameraMotion: CameraMotion;
  let cameraSource: "USER_PROMPT" | "CAMERA_UI_DEFAULT";

  if (detectedCamera) {
    resolvedCameraMotion = detectedCamera;
    cameraSource = "USER_PROMPT";
  } else {
    resolvedCameraMotion = normalizeCameraMotion(options.uiCameraMotion);
    cameraSource = "CAMERA_UI_DEFAULT";
  }

  const duration = options.uiDuration === 10 ? 10 : 5;
  const motionLevel: MotionLevel =
    options.uiMotionLevel === "high" || options.uiMotionLevel === "low"
      ? options.uiMotionLevel
      : "medium";

  // Build the camera direction phrase only if not already explicitly stated
  let cameraInstruction = "";
  if (resolvedCameraMotion === "static") {
    const alreadyMentionsStatic = /\b(static|stationary|no camera movement|fixed camera)\b/i.test(
      rawUserPrompt,
    );
    if (!alreadyMentionsStatic) {
      cameraInstruction = "Camera remains completely static.";
    }
  } else if (cameraSource === "CAMERA_UI_DEFAULT") {
    switch (resolvedCameraMotion) {
      case "pan_left":
        cameraInstruction = "Smooth camera pan left.";
        break;
      case "pan_right":
        cameraInstruction = "Smooth camera pan right.";
        break;
      case "tilt_up":
        cameraInstruction = "Smooth camera tilt up.";
        break;
      case "tilt_down":
        cameraInstruction = "Smooth camera tilt down.";
        break;
      case "zoom_in":
      case "dolly_in":
        cameraInstruction = "Smooth camera zoom in.";
        break;
      case "zoom_out":
      case "dolly_out":
        cameraInstruction = "Smooth camera zoom out.";
        break;
      case "orbit":
        cameraInstruction = "Smooth orbit camera motion.";
        break;
    }
  }

  // Style directive (technical camera/render characteristics only, NO unsolicited emotional adjectives)
  let styleInstruction = "";
  const selectedStyle = options.uiStyle || "none";
  switch (selectedStyle) {
    case "cinematic":
      styleInstruction = "Cinematic lighting, high fidelity, 35mm film aesthetic.";
      break;
    case "realistic":
      styleInstruction = "Photorealistic, natural physical lighting, sharp details.";
      break;
    case "anime":
      styleInstruction = "High quality anime aesthetic, clean lines.";
      break;
    case "3d":
      styleInstruction = "3D render aesthetic, octanerender fidelity.";
      break;
    case "vibrant":
      styleInstruction = "Rich vibrant color grading, high dynamic range.";
      break;
    default:
      break;
  }

  // Motion level note if specified
  let motionInstruction = "";
  if (motionLevel === "low") {
    motionInstruction = "Subtle, controlled motion speed.";
  } else if (motionLevel === "high") {
    motionInstruction = "Dynamic, energetic motion speed.";
  }

  // Assemble Final Prompt preserving User Prompt faithfully as primary component
  const parts: string[] = [];
  if (rawUserPrompt) {
    parts.push(rawUserPrompt);
  } else if (options.imageDescription) {
    parts.push(options.imageDescription);
  } else {
    parts.push("Subject animated faithfully to the visual context.");
  }

  if (cameraInstruction) {
    parts.push(cameraInstruction);
  }

  if (styleInstruction) {
    parts.push(styleInstruction);
  }

  if (motionInstruction) {
    parts.push(motionInstruction);
  }

  const finalPrompt = parts
    .join(" ")
    .replace(/\s{2,}/g, " ")
    .trim();

  return {
    finalPrompt,
    resolvedCameraMotion,
    motionLevel,
    duration,
    style: selectedStyle,
    cameraSource,
  };
}
