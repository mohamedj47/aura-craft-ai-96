import assert from "node:assert/strict";
import sharp from "sharp";
import {
  analyzeSingleCharacterFromImage,
  buildFallbackCompositionPlan,
  createSoftFeatheredFallbackCutout,
  generateProceduralAtmosphericBackdrop,
} from "../src/server/dual-compositor";
import {
  analyzeDualCharactersFromRequest,
  buildDeterministicDualComposePrompt,
  buildSideBySideCompositeDataUrl,
  composeDualSceneImage,
} from "../src/server/image-service";

async function run() {
  // 1. Deterministic dual prompt — custom scene & Arabic actions
  const customPrompt = buildDeterministicDualComposePrompt({
    person1Pose: "يقف بثقة ويمد يده للمصافحة",
    person2Pose: "يبتسم ويتحدث أمام الكاميرا",
    interactionPreset: "handshake",
    backgroundMode: "custom",
    scenePrompt: "مقهى هادئ وقت الغروب",
  });
  assert.match(customPrompt.composePrompt, /Image 1/i);
  assert.match(customPrompt.composePrompt, /Image 2/i);
  assert.match(customPrompt.composePrompt, /handshake/i);
  assert.match(customPrompt.composePrompt, /sunset|cafe/i);
  assert.match(customPrompt.suggestedVideoPrompt, /الشخص الأول/);
  assert.match(customPrompt.suggestedVideoPrompt, /الشخص الثاني/);
  console.log("PASS 1: Deterministic custom dual compose prompt valid");

  // 2. Deterministic dual prompt — from_image1 & from_image2
  const bg1 = buildDeterministicDualComposePrompt({
    backgroundMode: "from_image1",
  });
  assert.match(bg1.composePrompt, /background of Image 1/i);

  const bg2 = buildDeterministicDualComposePrompt({
    backgroundMode: "from_image2",
  });
  assert.match(bg2.composePrompt, /background of Image 2/i);
  console.log("PASS 2: Background selection modes (from_image1 / from_image2) valid");

  // 3. Sharp side-by-side composite fallback generator
  const img1Buf = await sharp({
    create: { width: 240, height: 320, channels: 3, background: { r: 210, g: 80, b: 80 } },
  })
    .png()
    .toBuffer();
  const img2Buf = await sharp({
    create: { width: 240, height: 320, channels: 3, background: { r: 70, g: 110, b: 220 } },
  })
    .png()
    .toBuffer();

  const compositeDataUrl = await buildSideBySideCompositeDataUrl(img1Buf, img2Buf);
  assert.ok(compositeDataUrl && compositeDataUrl.startsWith("data:image/png;base64,"));
  const outBuf = Buffer.from(compositeDataUrl.split(",")[1] || "", "base64");
  const meta = await sharp(outBuf).metadata();
  assert.equal(meta.width, 1024);
  assert.equal(meta.height, 640);
  console.log("PASS 3: Sharp side-by-side reference composite generated (1024x640)");

  // 4. Missing image validation
  const missingRes = await composeDualSceneImage({
    image1Base64: `data:image/png;base64,${img1Buf.toString("base64")}`,
    person1Pose: "يقف",
    person2Pose: "يجلس",
  });
  assert.equal(missingRes.ok, false);
  assert.ok(missingRes.error && missingRes.error.includes("الصورتين"));
  console.log("PASS 4: Missing second image gracefully rejected");

  // 5. Fallback composition plan & backdrop/cutout helpers
  const warmPlan = buildFallbackCompositionPlan({
    person1Pose: "ينظر نحو صديقه",
    person2Pose: "يبتسم بحماس",
    interactionPreset: "talking",
    backgroundMode: "custom",
    scenePrompt: "مقهى دافئ وقت الغروب",
  });
  assert.equal(warmPlan.warmthTint, "warm");
  assert.match(warmPlan.backgroundPrompt, /cafe|sunset/i);
  assert.match(warmPlan.multiImageDiffusionPrompt, /Image 1/i);
  assert.match(warmPlan.multiImageDiffusionPrompt, /Image 2/i);
  assert.match(warmPlan.dreamoPrompt, /dual photograph|dual portrait/i);
  assert.match(warmPlan.suggestedVideoPrompt, /الشخص الأول/);

  const feathered = await createSoftFeatheredFallbackCutout(img1Buf);
  const fMeta = await sharp(feathered).metadata();
  assert.equal(fMeta.hasAlpha, true);

  const studioBg = await generateProceduralAtmosphericBackdrop(1280, 720, "cool");
  const bgMeta = await sharp(studioBg).metadata();
  assert.equal(bgMeta.width, 1280);
  assert.equal(bgMeta.height, 720);
  console.log("PASS 5: Dual compositor plan, cutout alpha, and procedural backdrop valid");

  // 6. Full end-to-end composeDualSceneImage without HF token + verify full color preservation (NOT grayscale!)
  const fullRes = await composeDualSceneImage({
    image1Base64: `data:image/png;base64,${img1Buf.toString("base64")}`,
    image2Base64: `data:image/png;base64,${img2Buf.toString("base64")}`,
    person1Pose: "يقف على اليسار بابتسامة",
    person2Pose: "يقف على اليمين وينظر للكاميرا",
    interactionPreset: "dramatic_duo",
    backgroundMode: "custom",
    scenePrompt: "مقهى دافئ وقت الغروب",
    aspectRatio: "16:9",
  });
  assert.equal(fullRes.ok, true);
  assert.ok(fullRes.imageUrl && fullRes.imageUrl.startsWith("data:image/png;base64,"));
  assert.ok(fullRes.suggestedVideoPrompt && fullRes.suggestedVideoPrompt.length > 5);
  const composedBuf = Buffer.from(fullRes.imageUrl.split(",")[1] || "", "base64");
  const composedMeta = await sharp(composedBuf).metadata();
  assert.equal(composedMeta.width, 1280);
  assert.equal(composedMeta.height, 720);

  // Sample left-center pixel (Person 1 = warm red) & right-center pixel (Person 2 = cool blue) to ensure zero grayscale tint bug
  const { data: rawPixels, info: rawInfo } = await sharp(composedBuf)
    .raw()
    .toBuffer({ resolveWithObject: true });
  const ch = rawInfo.channels;
  const p1Offset =
    (Math.round(rawInfo.height * 0.65) * rawInfo.width + Math.round(rawInfo.width * 0.36)) * ch;
  const p2Offset =
    (Math.round(rawInfo.height * 0.65) * rawInfo.width + Math.round(rawInfo.width * 0.64)) * ch;
  const p1R = rawPixels[p1Offset] ?? 0;
  const p1B = rawPixels[p1Offset + 2] ?? 0;
  const p2R = rawPixels[p2Offset] ?? 0;
  const p2B = rawPixels[p2Offset + 2] ?? 0;
  assert.ok(p1R > p1B + 30, `Expected vibrant red tone for Person 1, got R=${p1R}, B=${p1B}`);
  assert.ok(p2B > p2R + 30, `Expected vibrant blue tone for Person 2, got R=${p2R}, B=${p2B}`);
  console.log(
    "PASS 6: Full composeDualSceneImage succeeded with vibrant full-color preservation (zero grayscale)",
  );

  // 7. Strict body/outfit lock & non-overlapping isolated head crop geometry
  const { computeIsolatedHeadCropRegions, requestsCustomOutfitChange } =
    await import("../src/server/dual-compositor");
  const { applyDualFaceIdentityLock } = await import("../src/server/image-service");

  const lockedPlan = buildFallbackCompositionPlan({
    person1Pose: "واقف بثقة",
    person2Pose: "واقف بجانبه",
    backgroundMode: "from_image1",
    strictIdentityLock: true,
  });
  assert.match(lockedPlan.multiImageDiffusionPrompt, /BODY & OUTFIT LOCK/i);
  assert.match(lockedPlan.multiImageDiffusionPrompt, /EXACT original background of Image 1/i);
  assert.equal(requestsCustomOutfitChange("واقف بثقة"), false);
  assert.equal(requestsCustomOutfitChange("تغيير الملابس إلى بدلة رسمية"), true);

  const crops = computeIsolatedHeadCropRegions(
    1024,
    1024,
    { xmin: 0.25, ymin: 0.12, xmax: 0.45, ymax: 0.36 },
    { xmin: 0.52, ymin: 0.14, xmax: 0.72, ymax: 0.38 },
  );
  assert.ok(
    crops.crop1.left + crops.crop1.width < crops.crop2.left,
    "Crops must not overlap horizontally",
  );
  assert.ok(crops.crop1.width >= 64 && crops.crop1.height >= 64);
  assert.ok(crops.crop2.width >= 64 && crops.crop2.height >= 64);
  console.log("PASS 7: Strict body/outfit lock prompts and isolated face crop math valid");

  assert.ok(warmPlan.person1ArchetypeAr);
  assert.ok(warmPlan.person2ArchetypeAr);

  // 8. Stage-2 Identity-Lock & Character Recognition contracts
  const stage2NoFace = await applyDualFaceIdentityLock({
    stage1DataUrl: fullRes.imageUrl,
    cleanDataUrl1: `data:image/png;base64,${img1Buf.toString("base64")}`,
    cleanDataUrl2: `data:image/png;base64,${img2Buf.toString("base64")}`,
    buf1: img1Buf,
    buf2: img2Buf,
  });
  assert.ok(stage2NoFace.dataUrl.startsWith("data:image/png;base64,"));

  assert.ok(fullRes.detectedCharacters, "composeDualSceneImage must include detectedCharacters");
  assert.ok(fullRes.detectedCharacters.person1ArchetypeAr);
  assert.ok(fullRes.detectedCharacters.person2ArchetypeAr);

  const validArchetypes = new Set(["رجل", "امرأة", "فتاة", "شاب", "طفل", "طفلة"]);
  assert.ok(validArchetypes.has(fullRes.detectedCharacters.person1ArchetypeAr));
  assert.ok(validArchetypes.has(fullRes.detectedCharacters.person2ArchetypeAr));

  const charProfile = await analyzeSingleCharacterFromImage(
    `data:image/png;base64,${img1Buf.toString("base64")}`,
  );
  assert.ok(validArchetypes.has(charProfile.archetypeAr));
  assert.ok(charProfile.autoPromptEn.length > 10);

  const dualAnalyzeRes = await analyzeDualCharactersFromRequest({
    image1Base64: `data:image/png;base64,${img1Buf.toString("base64")}`,
    image2Base64: `data:image/png;base64,${img2Buf.toString("base64")}`,
  });
  assert.equal(dualAnalyzeRes.ok, true);
  assert.ok(dualAnalyzeRes.person1 && validArchetypes.has(dualAnalyzeRes.person1.archetypeAr));
  assert.ok(dualAnalyzeRes.person2 && validArchetypes.has(dualAnalyzeRes.person2.archetypeAr));
  console.log(
    "PASS 8: Stage-2 Dual Face-Lock, Character Archetype Recognition & Prompt Extraction valid",
  );
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
