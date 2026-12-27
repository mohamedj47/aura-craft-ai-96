import assert from "assert";
import sharp from "sharp";
import { editImage } from "../src/server/image-service";
import { runGeminiDirectedSingleImageEdit } from "../src/server/dual-compositor";

async function run() {
  console.log("=== Starting Image-to-Image Fallback & Token Isolation Validation ===");

  // Create a 1600x900 RGBA PNG (simulating a desktop screenshot)
  const bigScreenshot = await sharp({
    create: {
      width: 1600,
      height: 900,
      channels: 4,
      background: { r: 240, g: 240, b: 240, alpha: 0.5 },
    },
  })
    .png()
    .toBuffer();

  const tinyResultPng = await sharp({
    create: {
      width: 128,
      height: 128,
      channels: 3,
      background: { r: 40, g: 90, b: 140 },
    },
  })
    .png()
    .toBuffer();

  const originalFetch = globalThis.fetch;

  try {
    // Case 1: FLUX.1-Kontext emits event:error + data:null with user token.
    // Token must NOT be poisoned, so Qwen-2511 still receives Authorization header and succeeds!
    const qwen2511AuthHeaders: Array<string | null> = [];
    let uploadedBytesLen = 0;

    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input.toString();
      const auth =
        init?.headers && typeof init.headers === "object" && !Array.isArray(init.headers)
          ? (init.headers as Record<string, string>)["Authorization"] || null
          : null;

      if (url.startsWith("https://router.huggingface.co/")) {
        return new Response("Payment required", { status: 402 });
      }
      if (url.includes("black-forest-labs-flux-1-kontext-dev.hf.space/gradio_api/upload")) {
        const bodyForm = init?.body as FormData | undefined;
        const f = bodyForm?.get("files") as Blob | null;
        if (f) uploadedBytesLen = f.size;
        return new Response(JSON.stringify(["/tmp/test.png"]), { status: 200 });
      }
      if (url.endsWith("black-forest-labs-flux-1-kontext-dev.hf.space/gradio_api/call/infer")) {
        return new Response(JSON.stringify({ event_id: "evt_k1" }), { status: 200 });
      }
      if (
        url.includes("black-forest-labs-flux-1-kontext-dev.hf.space/gradio_api/call/infer/evt_k1")
      ) {
        return new Response("event: error\ndata: null\n\n", { status: 200 });
      }
      if (
        url.endsWith(
          "prithivmlmods-qwen-image-edit-2511-loras-fast.hf.space/gradio_api/call/edit_image",
        )
      ) {
        qwen2511AuthHeaders.push(auth);
        return new Response(JSON.stringify({ event_id: "evt_q1" }), { status: 200 });
      }
      if (
        url.includes(
          "prithivmlmods-qwen-image-edit-2511-loras-fast.hf.space/gradio_api/call/edit_image/evt_q1",
        )
      ) {
        const outUrl = `data:image/png;base64,${tinyResultPng.toString("base64")}`;
        return new Response(`event: complete\ndata: ${JSON.stringify([{ image: outUrl }])}\n\n`, {
          status: 200,
        });
      }
      return new Response("Not Found", { status: 404 });
    }) as typeof fetch;

    const res1 = await editImage({
      imageBase64: bigScreenshot.toString("base64"),
      mimeType: "image/png",
      prompt: "اجعل الصوره تحتوي على صورة المراه فقط",
      hfToken: "hf_test_valid_token_123",
    });

    assert.strictEqual(res1.ok, true);
    assert.ok(res1.imageUrl.startsWith("data:image/png;base64,"));
    assert.ok(
      res1.enhancedPrompt?.toLowerCase().includes("woman"),
      `Expected English translation containing 'woman', got: ${res1.enhancedPrompt}`,
    );
    assert.ok(
      qwen2511AuthHeaders.includes("Bearer hf_test_valid_token_123"),
      "Expected Qwen-2511 to receive the user's HF token without cross-Space poisoning",
    );
    assert.ok(uploadedBytesLen > 0, "Expected normalized image upload to Kontext");
    console.log("[PASS] Case 1: FLUX.1-Kontext data:null no longer poisons Qwen-2511 token");

    // Case 2: FLUX.1-Kontext says "60s requested vs. 20s left" -> Qwen-2511 (10s) STILL runs with token!
    const case2AuthHeaders: Array<string | null> = [];
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input.toString();
      const auth =
        init?.headers && typeof init.headers === "object" && !Array.isArray(init.headers)
          ? (init.headers as Record<string, string>)["Authorization"] || null
          : null;

      if (url.startsWith("https://router.huggingface.co/")) {
        return new Response("Payment required", { status: 402 });
      }
      if (url.includes("black-forest-labs-flux-1-kontext-dev.hf.space/gradio_api/upload")) {
        return new Response(JSON.stringify(["/tmp/test.png"]), { status: 200 });
      }
      if (url.endsWith("black-forest-labs-flux-1-kontext-dev.hf.space/gradio_api/call/infer")) {
        return new Response(JSON.stringify({ event_id: "evt_k2" }), { status: 200 });
      }
      if (
        url.includes("black-forest-labs-flux-1-kontext-dev.hf.space/gradio_api/call/infer/evt_k2")
      ) {
        return new Response(
          `event: error\ndata: ${JSON.stringify({ error: "You have exceeded your ZeroGPU quota (60s requested vs. 20s left). Try again in 01:00:00." })}\n\n`,
          { status: 200 },
        );
      }
      if (
        url.endsWith(
          "prithivmlmods-qwen-image-edit-2511-loras-fast.hf.space/gradio_api/call/edit_image",
        )
      ) {
        case2AuthHeaders.push(auth);
        return new Response(JSON.stringify({ event_id: "evt_q2" }), { status: 200 });
      }
      if (
        url.includes(
          "prithivmlmods-qwen-image-edit-2511-loras-fast.hf.space/gradio_api/call/edit_image/evt_q2",
        )
      ) {
        const outUrl = `data:image/png;base64,${tinyResultPng.toString("base64")}`;
        return new Response(`event: complete\ndata: ${JSON.stringify([{ image: outUrl }])}\n\n`, {
          status: 200,
        });
      }
      return new Response("Not Found", { status: 404 });
    }) as typeof fetch;

    const res2 = await editImage({
      imageBase64: bigScreenshot.toString("base64"),
      mimeType: "image/png",
      prompt: "Add sunglasses",
      hfToken: "hf_partial_quota_20s",
    });

    assert.strictEqual(res2.ok, true);
    assert.ok(
      case2AuthHeaders.includes("Bearer hf_partial_quota_20s"),
      "Expected Qwen-2511 (10s cost) to run cleanly with token that has 20s left",
    );
    console.log("[PASS] Case 2: Partial ZeroGPU quota (20s left) runs lighter 10s Qwen-2511 model");

    // Case 3: No HF tokens + all anonymous Spaces exhausted -> clean Arabic actionable error + isQuotaError
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.includes("/gradio_api/upload")) {
        return new Response(JSON.stringify(["/tmp/test.png"]), { status: 200 });
      }
      if (url.includes("/gradio_api/call/") && !url.includes("/evt_")) {
        return new Response(JSON.stringify({ event_id: "evt_exhausted" }), { status: 200 });
      }
      if (url.includes("/evt_exhausted")) {
        return new Response(
          `event: error\ndata: ${JSON.stringify({ error: "You have exceeded your ZeroGPU quota (60s requested vs. 0s left). Try again in 02:15:00." })}\n\n`,
          { status: 200 },
        );
      }
      return new Response("Service unavailable", { status: 503 });
    }) as typeof fetch;

    const res3 = await editImage({
      imageBase64: tinyResultPng.toString("base64"),
      mimeType: "image/png",
      prompt: "Add sunglasses",
    });

    assert.strictEqual(res3.ok, false);
    assert.strictEqual(res3.isQuotaError, true);
    assert.ok(
      !res3.error?.startsWith("FLUX.1-Kontext: FLUX.1-Kontext ZeroGPU"),
      "Must never return raw technical FLUX.1-Kontext error prefix",
    );
    console.log(
      "[PASS] Case 3: Genuine quota exhaustion produces actionable Arabic error + isQuotaError",
    );

    // Case 4: The local pixel engine may only claim success for edits it can truly perform.
    const originalGeminiKey = process.env["GEMINI_API_KEY"];
    const originalGoogleKey = process.env["GOOGLE_API_KEY"];
    delete process.env["GEMINI_API_KEY"];
    delete process.env["GOOGLE_API_KEY"];
    try {
      const pixelInput = `data:image/png;base64,${tinyResultPng.toString("base64")}`;
      const supportedPixelEdit = await runGeminiDirectedSingleImageEdit({
        dataUrl: pixelInput,
        editInstruction: "make it brighter",
      });
      assert.ok(
        supportedPixelEdit?.imageUrl.startsWith("data:image/png;base64,"),
        "Supported brightness adjustment should return a real processed image",
      );

      const unsupportedPixelEdit = await runGeminiDirectedSingleImageEdit({
        dataUrl: pixelInput,
        editInstruction: "Add sunglasses",
      });
      assert.strictEqual(
        unsupportedPixelEdit,
        null,
        "Pixel-only fallback must reject generative object insertion instead of claiming success",
      );
      console.log("[PASS] Case 4: Pixel engine accepts supported adjustments and rejects generative edits");
    } finally {
      if (originalGeminiKey === undefined) delete process.env["GEMINI_API_KEY"];
      else process.env["GEMINI_API_KEY"] = originalGeminiKey;
      if (originalGoogleKey === undefined) delete process.env["GOOGLE_API_KEY"];
      else process.env["GOOGLE_API_KEY"] = originalGoogleKey;
    }

    console.log("=== ALL IMAGE-TO-IMAGE FALLBACK & TOKEN TESTS PASSED ===");
  } finally {
    globalThis.fetch = originalFetch;
  }
}

run().catch((err) => {
  console.error("Image edit fallback test failed:", err);
  process.exit(1);
});
