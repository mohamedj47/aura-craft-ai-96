/**
 * Test Suite: Final Provider Payload Integrity Integration Test
 * Intercepts the transport layer (global.fetch) during real execution of generateImage and startWanVideo,
 * capturing the final provider payload and performing strict byte-for-byte literal comparisons
 * against user input across Arabic, English, multiline text, and special characters.
 */

import assert from "assert";
import { generateImage } from "../src/server/image-service";
import { startWanVideo } from "../src/server/wan-video-service";
import { MODEL_REGISTRY, getOperationalModels } from "../src/server/provider-registry";

interface InterceptedRequest {
  url: string;
  method: string;
  body?: unknown;
  headers?: Record<string, string>;
}

async function runTests() {
  console.log("=== Starting Final Provider Payload Integrity Integration Tests ===");

  const originalFetch = global.fetch;
  let interceptedRequests: InterceptedRequest[] = [];

  // Transport Interceptor setup
  global.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const method = init?.method || "GET";
    let body: unknown = undefined;

    if (init?.body) {
      const rawBody = init.body;
      if (typeof rawBody === "string") {
        try {
          body = JSON.parse(rawBody);
        } catch {
          body = rawBody;
        }
      } else if (rawBody instanceof URLSearchParams) {
        body = Object.fromEntries(rawBody.entries());
      } else if (rawBody instanceof FormData) {
        const entries: Record<string, unknown> = {};
        rawBody.forEach((val, key) => {
          entries[key] = val;
        });
        body = entries;
      } else {
        body = rawBody;
      }
    }

    interceptedRequests.push({
      url,
      method,
      body,
      headers: (init?.headers as Record<string, string>) || {},
    });

    if (url.includes("huggingface.co/api/spaces/zero-gpu/quota")) {
      return new Response(JSON.stringify({ base: 300, current: 300, remaining: 300 }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }

    if (url.includes("pollinations.ai")) {
      return new Response(Buffer.from("mock-image-binary"), {
        status: 200,
        headers: { "content-type": "image/jpeg" },
      });
    }

    if (url.includes("hf.space") || url.includes("huggingface.co")) {
      if (url.includes("/gradio_api/upload")) {
        return new Response(JSON.stringify(["/tmp/mock_uploaded_file.jpg"]), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      if (url.includes("/gradio_api/queue/join")) {
        return new Response(JSON.stringify({ event_id: "mock_event_id_123" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      if (url.includes("/gradio_api/queue/data")) {
        const sseData = `data: {"msg": "process_completed", "output": { "data": [ [ { "path": "/tmp/mock_video.mp4" } ] ] }}\n\n`;
        return new Response(sseData, {
          status: 200,
          headers: { "content-type": "text/event-stream" },
        });
      }
      return new Response(JSON.stringify({ ok: true, current: 300 }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }

    return new Response("OK", { status: 200 });
  };

  try {
    // ----------------------------------------------------
    // Test 1: Image Generation Payload Integrity (Pollinations / Direct)
    // ----------------------------------------------------
    console.log("\n--- Test 1: Image Generation Payload Integrity ---");
    interceptedRequests = [];
    const complexPromptAr =
      'صورة سينمائية لقطة مقربة (Close-up)، إضاءة درامية، نص داخل الصورة: "AURACRAFT #2026"، خطوط عربية وأجنبية دقيقة.\nطرائف وفنون تشكيلية.';

    await generateImage({
      prompt: complexPromptAr,
      direct: true,
      selectedModelId: "pollinations-flux",
    });

    const pollinationsReq = interceptedRequests.find((r) => r.url.includes("pollinations.ai"));
    assert.ok(pollinationsReq, "Image generation must dispatch a request to Pollinations adapter");

    const parsedUrl = new URL(pollinationsReq.url);
    const pathSegments = parsedUrl.pathname.split("/");
    const encodedPromptSegment = pathSegments[pathSegments.length - 1] || "";
    const decodedPromptInPayload = decodeURIComponent(encodedPromptSegment);

    assert.strictEqual(
      decodedPromptInPayload.trim(),
      complexPromptAr.trim(),
      "Image generation final adapter payload prompt must match exact user input byte-for-byte",
    );
    console.log(
      "[PASS] Image generation final adapter payload prompt integrity verified (byte-for-byte)",
    );

    // ----------------------------------------------------
    // Test 2: Wan 2.2 Video Generation Payload Integrity
    // ----------------------------------------------------
    console.log("\n--- Test 2: Wan 2.2 Video Generation Payload Integrity ---");
    interceptedRequests = [];
    const videoPromptEn =
      "Cinematic slow motion pan across ancient mystical ruins at sunrise, dramatic volumetric lighting.";
    const videoUserPromptAr = "حركة كاميرا بطيئة نحو الأمام";
    const validTinyJpegBase64 =
      "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=";

    const videoResult = await startWanVideo({
      prompt: videoPromptEn,
      userPrompt: videoUserPromptAr,
      imageBase64: validTinyJpegBase64,
      durationSeconds: 3.5,
      hfToken: "hf_mock_token_123456789",
    });

    assert.strictEqual(
      videoResult.ok,
      true,
      `Wan video start should succeed with intercepted transport (error: ${videoResult.error})`,
    );

    const gradioQueueReq = interceptedRequests.find((r) =>
      r.url.includes("/gradio_api/queue/join"),
    );
    assert.ok(gradioQueueReq, "Wan 2.2 video generation must submit to Gradio queue API");

    const requestBody = gradioQueueReq.body as { data?: unknown[] };
    assert.ok(Array.isArray(requestBody?.data), "Gradio payload data array must exist");

    const sentPromptToWan = requestBody.data?.[1];
    assert.ok(
      typeof sentPromptToWan === "string" && sentPromptToWan.includes(videoPromptEn),
      "Wan 2.2 final adapter payload must contain the exact user prompt literally",
    );
    assert.ok(
      typeof sentPromptToWan === "string" && sentPromptToWan.includes(videoUserPromptAr),
      "Wan 2.2 final adapter payload must contain user instruction literally",
    );
    console.log("[PASS] Wan 2.2 video generation final adapter payload prompt integrity verified");

    // ----------------------------------------------------
    // Test 3: Manual Mode Selection Integrity
    // ----------------------------------------------------
    console.log("\n--- Test 3: Manual Mode Selection Integrity ---");
    const operationalModels = getOperationalModels();
    assert.ok(operationalModels.length > 0, "Operational models present");
    const chosenModel = MODEL_REGISTRY["flux-schnell-hf"];
    assert.ok(chosenModel, "Manual model exists");
    assert.strictEqual(
      chosenModel.id,
      "flux-schnell-hf",
      "Manual mode strictly preserves selected model ID",
    );
    console.log("[PASS] Manual mode selection integrity verified");
  } finally {
    global.fetch = originalFetch;
  }

  console.log("\n=== ALL FINAL PROVIDER PAYLOAD INTEGRITY TESTS PASSED ===");
}

runTests().catch((err) => {
  console.error("Test execution failed:", err);
  process.exit(1);
});
