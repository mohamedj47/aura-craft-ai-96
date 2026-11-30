import assert from "node:assert/strict";
import {
  buildTurnaroundEditPrompt,
  buildTurnaroundVideoDirection,
  CORE_TURNAROUND_SEQUENCE,
  getNextAngleLeftToRight,
  getNextAngleRightToLeft,
  getTurnaroundPreset,
  TURNAROUND_ANGLES,
  type TurnaroundAngleId,
} from "../src/lib/turnaround-angles";
import { buildVideoPrompt, detectCameraMotionFromPrompt } from "../src/lib/video-prompt";
import { turnaroundImage } from "../src/server/image-service";

async function runTests() {
  // 1. Angle presets completeness
  assert.equal(TURNAROUND_ANGLES.length, 6, "Should define 6 turnaround angles");
  assert.deepEqual(
    CORE_TURNAROUND_SEQUENCE,
    ["front_face", "profile_right", "back_view", "profile_left"],
    "Core 4-angle turnaround covers front, right, back, left",
  );
  assert.equal(getTurnaroundPreset("front_face").degrees, 0);
  assert.equal(getTurnaroundPreset("back_view").degrees, 180);

  // 2. Full directional stepping loops (Right-to-Left and Left-to-Right)
  let rtlCursor: TurnaroundAngleId = "front_face";
  const rtlVisited = new Set<TurnaroundAngleId>();
  for (let i = 0; i < 6; i++) {
    rtlCursor = getNextAngleRightToLeft(rtlCursor);
    rtlVisited.add(rtlCursor);
  }
  assert.equal(rtlVisited.size, 6, "Right-to-Left stepping should cycle through all 6 angles");

  let ltrCursor: TurnaroundAngleId = "front_face";
  const ltrVisited = new Set<TurnaroundAngleId>();
  for (let i = 0; i < 6; i++) {
    ltrCursor = getNextAngleLeftToRight(ltrCursor);
    ltrVisited.add(ltrCursor);
  }
  assert.equal(ltrVisited.size, 6, "Left-to-Right stepping should cycle through all 6 angles");
  assert.equal(
    getNextAngleRightToLeft("front_face"),
    "quarter_left",
    "From front, stepping right-to-left moves toward left angle",
  );
  assert.equal(
    getNextAngleLeftToRight("front_face"),
    "quarter_right",
    "From front, stepping left-to-right moves toward right angle",
  );

  // 3. Edit prompt builder clarity
  const frontPrompt = buildTurnaroundEditPrompt("front_face");
  assert.ok(
    frontPrompt.toLowerCase().includes("full face") &&
      frontPrompt.toLowerCase().includes("0 degrees"),
    "Front angle prompt requests clear front face view",
  );
  const backPrompt = buildTurnaroundEditPrompt("back_view", "إظهار تفاصيل الشعر من الخلف");
  assert.ok(
    backPrompt.toLowerCase().includes("back view") &&
      backPrompt.toLowerCase().includes("180 degrees") &&
      backPrompt.includes("إظهار تفاصيل الشعر من الخلف"),
    "Back view prompt requests 180-degree back view and includes optional custom note",
  );

  // 4. Video turnaround detection & prompt builder
  assert.equal(detectCameraMotionFromPrompt("اجعل الشخصية تلتف من اليمين إلى اليسار"), "orbit_rtl");
  assert.equal(detectCameraMotionFromPrompt("تلتف من اليسار إلى اليمين ببطء"), "orbit_ltr");
  assert.equal(detectCameraMotionFromPrompt("إظهار خلفية الشخصية من الخلف"), "turn_back");
  assert.equal(detectCameraMotionFromPrompt("إظهار الوجه أمام الكاميرا"), "turn_face");

  const videoDirection = buildTurnaroundVideoDirection("rtl");
  const builtVideoPrompt = buildVideoPrompt({
    duration: "5",
    cameraMotion: videoDirection.cameraMotion,
    motionLevel: "medium",
    style: "cinematic_realistic",
    aspectRatio: "1:1",
    isAuto: false,
    userPrompt: videoDirection.prompt,
  });
  assert.ok(
    builtVideoPrompt.includes("from right to left"),
    "Video prompt preserves right-to-left orbital camera motion",
  );

  // 5. Server turnaroundImage validation invariants
  const missingSourceRes = await turnaroundImage({ angleId: "back_view" });
  assert.equal(missingSourceRes.ok, false);
  assert.equal(missingSourceRes.imageUrl, "");

  const unsafeNoteRes = await turnaroundImage({
    angleId: "front_face",
    imageBase64:
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
    mimeType: "image/png",
    customNote: "explicit nsfw",
  });
  assert.equal(unsafeNoteRes.ok, false);
  assert.equal(unsafeNoteRes.imageUrl, "");

  console.log("PASS: All 5 turnaround-angles & video orbit tests passed!");
}

runTests().catch((err) => {
  console.error("Turnaround tests failed:", err);
  process.exit(1);
});
