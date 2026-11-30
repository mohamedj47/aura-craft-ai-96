import assert from "node:assert/strict";
import {
  applyCinematographyToPrompt,
  buildCinematographySuffix,
  COLOR_GRADE_PRESETS,
  FRAMING_PRESETS,
  LENS_PRESETS,
  LIGHTING_PRESETS,
  POSE_PRESETS,
  QUICK_DIRECTOR_RECIPES,
  TEXTURE_FINISH_PRESETS,
} from "../src/lib/cinematography-presets";
import { computeCreativeAnalytics } from "../src/lib/creative-analytics";
import type { SavedImage, SavedVideo } from "../src/lib/gallery-store";
import type { CharacterPreset } from "../src/lib/character-bible";

function runTests() {
  // 1. Cinematography presets integrity
  assert.ok(LENS_PRESETS.length >= 6, "Should provide studio lens presets");
  assert.ok(LIGHTING_PRESETS.length >= 6, "Should provide lighting presets");
  assert.ok(FRAMING_PRESETS.length >= 5, "Should provide framing presets");
  assert.ok(POSE_PRESETS.length >= 5, "Should provide pose presets");
  assert.ok(COLOR_GRADE_PRESETS.length >= 5, "Should provide color grade presets");
  assert.ok(TEXTURE_FINISH_PRESETS.length >= 5, "Should provide texture finish presets");
  assert.ok(QUICK_DIRECTOR_RECIPES.length >= 4, "Should provide quick director recipes");

  // 2. Empty suffix when 'none' selected
  assert.equal(buildCinematographySuffix("none", "none"), "");
  assert.equal(
    applyCinematographyToPrompt("Ancient courtyard", "none", "none"),
    "Ancient courtyard",
  );

  // 3. Apply Lens + Lighting + Extended Director Options cleanly
  const enhanced = applyCinematographyToPrompt("Traveler in Cairo alley", "85mm-f14", "rembrandt", {
    framingId: "three-quarter",
    poseId: "contrapposto",
    colorGradeId: "portra-400",
    finishId: "ultra-real-skin",
  });
  assert.ok(enhanced.startsWith("Traveler in Cairo alley,"), "Base prompt must be preserved");
  assert.ok(enhanced.includes("85mm"), "Should include 85mm lens directive");
  assert.ok(
    enhanced.toLowerCase().includes("rembrandt"),
    "Should include Rembrandt lighting directive",
  );
  assert.ok(enhanced.toLowerCase().includes("contrapposto"), "Should include pose directive");
  assert.ok(enhanced.includes("Portra 400"), "Should include film color grade directive");
  assert.ok(enhanced.toLowerCase().includes("skin pores"), "Should include skin realism directive");

  // 4. Re-applying same preset & extended options does not duplicate tokens
  const enhancedTwice = applyCinematographyToPrompt(enhanced, "85mm-f14", "rembrandt", {
    framingId: "three-quarter",
    poseId: "contrapposto",
    colorGradeId: "portra-400",
    finishId: "ultra-real-skin",
  });
  assert.equal(enhancedTwice, enhanced, "Idempotent cinematography application");

  // 5. Empty analytics state (0 hallucinated numbers)
  const emptyStats = computeCreativeAnalytics({
    images: [],
    videos: [],
    characters: [],
    sessionCreations: [],
  });
  assert.equal(emptyStats.totalOutputs, 0);
  assert.equal(emptyStats.totalImages, 0);
  assert.equal(emptyStats.totalVideos, 0);
  assert.equal(emptyStats.averagePromptWords, 0);
  assert.equal(emptyStats.topMotifs.length, 0);
  assert.equal(emptyStats.recentActivityDays.length, 0);

  // 6. Populated analytics computation
  const sampleImages: SavedImage[] = [
    {
      id: "img_100",
      image_url: "data:image/png;base64,aGVsbG8=",
      prompt: "cinematic portrait with Rembrandt lighting on 85mm lens",
      created_at: "2026-11-20T10:00:00.000Z",
      source: "auracraft-studio",
      ratio: "16:9",
      country: "🇪🇬 مصر (Egypt)",
    },
    {
      id: "img_101",
      image_url: "data:image/png;base64,aGVsbG8=",
      prompt: "مشهد مدمج في مقهى ليلي بإضاءة دافئة",
      created_at: "2026-11-20T12:00:00.000Z",
      source: "dual-scene-composer",
      ratio: "1:1",
    },
  ];
  const sampleVideos: SavedVideo[] = [
    {
      id: "vid_1",
      video_url: "blob:local",
      prompt: "cinematic sunset landscape motion",
      created_at: "2026-11-21T08:00:00.000Z",
      duration: "5s",
      camera_motion: "Orbit Left",
      motion_level: "medium",
      style: "cinematic",
      aspect_ratio: "16:9",
      source: "image-to-video",
    },
  ];
  const sampleChars: CharacterPreset[] = [
    {
      id: "char_1",
      name: "Nabil",
      portraitDataUrl: "data:image/png;base64,aGVsbG8=",
      voice: "auto",
      dialectMode: "egyptian",
      style: "cinematic",
      aspectRatio: "16:9",
      createdAt: "2026-11-20T09:00:00.000Z",
    },
  ];

  // Include 1 duplicate sessionCreation (id 100 matches img_100) + 1 new creation (id 200)
  const populated = computeCreativeAnalytics({
    images: sampleImages,
    videos: sampleVideos,
    characters: sampleChars,
    sessionCreations: [
      { id: 100, url: "data:image/png;base64,aGVsbG8=", prompt: "dup", ratio: "16:9" },
      {
        id: Date.parse("2026-11-21T09:00:00.000Z"),
        url: "data:image/png;base64,aGVsbG8=",
        prompt: "classical architecture museum study",
        ratio: "9:16",
      },
    ],
  });

  assert.equal(populated.totalImages, 3, "Should deduplicate img_100 and include id 200");
  assert.equal(populated.totalVideos, 1);
  assert.equal(populated.totalCharacters, 1);
  assert.equal(populated.totalOutputs, 4);
  assert.equal(populated.uniqueCountriesCount, 1);

  const ratio169 = populated.ratioDistribution.find((r) => r.key === "16:9");
  assert.ok(ratio169 && ratio169.count === 2 && ratio169.percentage === 50);

  const lightingMotif = populated.topMotifs.find((m) => m.id === "lighting");
  assert.ok(lightingMotif && lightingMotif.count === 2);

  assert.equal(populated.recentActivityDays.length, 2);
  assert.equal(populated.recentActivityDays[0]?.date, "2026-11-21");

  console.log("PASS: All 6 creative-suite tests passed!");
}

runTests();
