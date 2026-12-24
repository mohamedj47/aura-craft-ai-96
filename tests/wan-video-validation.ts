import assert from "assert";
import fs from "fs";
import path from "path";
import { checkVideoStatus, streamVideoFromUri } from "../src/server/video-service";
import { CACHE_DIR, activeJobs, diagnoseZeroGpuQuota } from "../src/server/wan-video-service";
import { isQuotaExhaustedError, isZeroGpuUnavailableError } from "../src/server/video-quota";

async function runTests() {
  console.log("=== Starting Wan 2.2 Video Service Tests ===");

  // Test 0: UI must only offer supported Wan durations and forward quality selection.
  console.log("\n--- Test 0: Wan UI duration and quality contract ---");
  const portraitSource = fs.readFileSync(
    path.join(process.cwd(), "src/components/LivingPortrait.tsx"),
    "utf8",
  );
  const videoServiceSource = fs.readFileSync(
    path.join(process.cwd(), "src/server/video-service.ts"),
    "utf8",
  );
  assert.ok(portraitSource.includes("{[3, 5].map((d) => ("), "UI must not offer unsupported 10-second Wan generation");
  assert.ok(portraitSource.includes("Math.min(5, Math.max(1, Number(staged.duration) || 5))"), "Staged scenes must be clamped to Wan supported duration");
  assert.ok(videoServiceSource.includes("qualityMode: req.qualityMode"), "Selected quality mode must reach the Wan service");
  console.log("[PASS] Wan duration and quality settings are consistent end-to-end");

  // Test 1: Unknown operationName with no cached MP4
  console.log("\n--- Test 1: Unknown operationName with no cached MP4 ---");
  const unknownResult = await checkVideoStatus("wan_unknown_test_job_12345");
  assert.strictEqual(unknownResult.ok, false, "Unknown job should return ok: false");
  assert.strictEqual(
    unknownResult.error,
    "invalid_operation",
    "Unknown job should return invalid_operation",
  );
  console.log("[PASS] Unknown operation returns invalid_operation");

  // Test 2: Server restart recovery from cached MP4
  console.log("\n--- Test 2: Server restart recovery from cached MP4 ---");
  const testJobId = `wan_recovery_test_${Date.now()}`;
  const testMp4Path = path.join(CACHE_DIR, `${testJobId}.mp4`);

  if (!fs.existsSync(CACHE_DIR)) {
    fs.mkdirSync(CACHE_DIR, { recursive: true });
  }

  // Create a mock MP4 file on disk
  const sampleMp4Buffer = Buffer.from("test-mp4-binary-content-simulation-12345");
  fs.writeFileSync(testMp4Path, sampleMp4Buffer);

  // Ensure activeJobs has NO in-memory record of this job (simulating server restart)
  activeJobs.delete(testJobId);

  // Poll status
  const recoveredStatus = await checkVideoStatus(testJobId);
  assert.strictEqual(recoveredStatus.ok, true, "Recovered job should return ok: true");
  assert.strictEqual(recoveredStatus.done, true, "Recovered job should return done: true");
  assert.ok(
    recoveredStatus.videoUri?.includes(testJobId),
    "Recovered status should point to the stream URI for the job",
  );
  console.log("[PASS] checkVideoStatus successfully recovers completed job from disk cache");

  // Stream the recovered job
  const streamResponse = await streamVideoFromUri(recoveredStatus.videoUri!);
  assert.strictEqual(streamResponse.status, 200, "Stream response should be 200");
  assert.strictEqual(
    streamResponse.headers.get("Content-Type"),
    "video/mp4",
    "Stream should serve video/mp4",
  );
  const streamBody = Buffer.from(await streamResponse.arrayBuffer());
  assert.deepStrictEqual(
    streamBody,
    sampleMp4Buffer,
    "Streamed buffer matches cached disk content",
  );
  console.log("[PASS] streamVideoFromUri successfully streams recovered MP4 from disk");

  // Clean up test file
  try {
    fs.unlinkSync(testMp4Path);
  } catch {
    // ignore
  }

  // Test 3: Quota exhausted error classification
  console.log("\n--- Test 3: ZeroGPU Quota exhausted error classification ---");
  const quotaErr1 = "You have exceeded your free ZeroGPU quota (150s requested vs. 103s left)";
  const isQuota1 = isQuotaExhaustedError(quotaErr1);
  assert.strictEqual(isQuota1, true, "Should identify ZeroGPU quota exceeded message");

  const quotaErr2 = { message: "GPU quota exceeded. Please try again after quota resets." };
  const isQuota2 = isQuotaExhaustedError(quotaErr2);
  assert.strictEqual(isQuota2, true, "Should identify quota object message");
  console.log("[PASS] Quota error classification verified");

  // Test 4: ZeroGPU unavailable error classification
  console.log("\n--- Test 4: ZeroGPU unavailable error classification ---");
  assert.strictEqual(
    isZeroGpuUnavailableError(
      "HuggingFace ZeroGPU unavailable: 503 Service Temporarily Unavailable",
    ),
    true,
    "Should identify 503 service unavailable",
  );
  assert.strictEqual(
    isZeroGpuUnavailableError("The Space is sleeping, please wake up"),
    true,
    "Should identify space sleeping error",
  );
  console.log("[PASS] ZeroGPU unavailable error classification verified");

  // Test 5: ZeroGPU Diagnostic Preflight & Security Check
  console.log("\n--- Test 5: ZeroGPU Diagnostic Preflight & Security Check ---");
  const diag = await diagnoseZeroGpuQuota();
  assert.strictEqual(diag.ok, true, "Diagnostic should return ok: true");
  assert.strictEqual(diag.provider, "Wan 2.2", "Provider should be Wan 2.2");
  assert.ok(
    ["AVAILABLE", "INSUFFICIENT", "UNKNOWN", "UNAVAILABLE"].includes(diag.quotaStatus),
    "quotaStatus must be one of the specified statuses",
  );
  assert.strictEqual(typeof diag.tokenPresent, "boolean", "tokenPresent must be boolean");
  assert.ok(
    ["params.hfToken", "HF_TOKEN_1", "HF_TOKEN", "none"].includes(diag.tokenSource),
    "tokenSource must be valid source identifier",
  );
  // Ensure no token secret leaks in output object
  const jsonStr = JSON.stringify(diag);
  if (process.env.HF_TOKEN_1) {
    assert.strictEqual(
      jsonStr.includes(process.env.HF_TOKEN_1),
      false,
      "Diagnostic output must never leak HF_TOKEN_1",
    );
  }
  if (process.env.HF_TOKEN) {
    assert.strictEqual(
      jsonStr.includes(process.env.HF_TOKEN),
      false,
      "Diagnostic output must never leak HF_TOKEN",
    );
  }
  console.log("[PASS] ZeroGPU Diagnostic Preflight & Security Check verified");

  console.log("\n=== ALL WAN 2.2 VIDEO TESTS PASSED ===");
  process.exit(0);
}

runTests().catch((err) => {
  console.error("Test execution failed:", err);
  process.exit(1);
});
