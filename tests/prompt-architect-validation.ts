/**
 * Prompt Architect Validation & Regression Test Suite
 *
 * Verifies:
 * 1. Validation for empty or missing prompt input.
 * 2. Architect execution using candidate models with timeout resilience (no HeadersTimeoutError).
 * 3. Deterministic local architect fallback when API key is missing or cloud models are unavailable.
 * 4. Model variants output formatting (Midjourney, DALL-E 3, Stable Diffusion, Flux).
 * 5. Presence of required professional directives and breakdown details.
 */

import { architectPrompt } from "../src/server/prompt-architect";

async function runTests() {
  console.log("=== Starting Prompt Architect Verification Tests ===");
  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, msg: string) {
    if (condition) {
      console.log(`[PASS] ${msg}`);
      passed++;
    } else {
      console.error(`[FAIL] ${msg}`);
      failed++;
    }
  }

  // Test 1: Empty input rejection
  console.log("\n--- Test 1: Empty input validation ---");
  const res1 = await architectPrompt({ input: "" });
  assert(!res1.ok, "Empty input returns ok: false");
  assert(res1.architectedPrompt === "", "Empty input returns empty architectedPrompt");
  assert(Boolean(res1.error), "Error message is returned for empty input");

  // Test 2: Execution with valid input
  console.log("\n--- Test 2: Prompt architecting with valid input ---");
  const t0 = Date.now();
  const res2 = await architectPrompt({
    input: "a brave knight on horseback",
    aspectRatio: "16:9",
    lightingPreference: "Cinematic God Rays",
    lensPreference: "85mm Portrait Prime",
  });
  const duration = Date.now() - t0;
  console.log(`Architect completed in ${duration}ms`);
  assert(res2.ok, "Valid input returns ok: true");
  assert(res2.architectedPrompt.length > 30, "Architected prompt has substantial creative detail");
  assert(
    res2.architectedPrompt.toLowerCase().includes("masterpiece") ||
      res2.architectedPrompt.toLowerCase().includes("trending on artstation"),
    "Architected prompt includes professional directives",
  );
  assert(Boolean(res2.breakdown.subject), "Breakdown contains subject");
  assert(Boolean(res2.breakdown.lighting), "Breakdown contains lighting");
  assert(Boolean(res2.breakdown.cameraSpecs), "Breakdown contains camera specs");
  assert(
    res2.modelVariants.midjourney.includes("--ar 16:9"),
    "Midjourney variant includes aspect ratio",
  );
  assert(Boolean(res2.modelVariants.dalle3), "DALL-E 3 variant is generated");
  assert(
    Boolean(res2.modelVariants.stableDiffusion.positive),
    "Stable Diffusion positive prompt is generated",
  );
  assert(Boolean(res2.modelVariants.flux), "Flux variant is generated");

  // Test 3: Local architect fallback when API key is missing
  console.log("\n--- Test 3: Deterministic local architect fallback ---");
  const savedKey = process.env.GEMINI_API_KEY;
  const savedGoogleKey = process.env.GOOGLE_API_KEY;
  delete process.env.GEMINI_API_KEY;
  delete process.env.GOOGLE_API_KEY;

  try {
    const res3 = await architectPrompt({
      input: "cyberpunk street vendor",
      aspectRatio: "9:16",
    });
    assert(res3.ok, "Fallback returns ok: true");
    assert(res3.architectedPrompt.length > 20, "Fallback generates rich prompt");
    assert(
      res3.architectedPrompt.toLowerCase().includes("trending on artstation"),
      "Fallback contains required directives",
    );
    assert(res3.modelVariants.midjourney.includes("--ar 9:16"), "Fallback respects aspect ratio");
  } finally {
    if (savedKey) process.env.GEMINI_API_KEY = savedKey;
    if (savedGoogleKey) process.env.GOOGLE_API_KEY = savedGoogleKey;
  }

  console.log(`\n=== Verification Summary: ${passed} Passed, ${failed} Failed ===`);
  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch((e) => {
  console.error("Test execution failed:", e);
  process.exit(1);
});
