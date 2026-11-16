import assert from "assert";
import { execFile } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";
import { promisify } from "util";
import { generateAudioSyncedTalkingVideo } from "../src/server/lipsync-service";

const execFileAsync = promisify(execFile);

async function createMinimalWavAndMp4(): Promise<{ wav: Buffer; mp4: Buffer; png: Buffer }> {
  const id = `${Date.now()}`;
  const wavPath = path.join(os.tmpdir(), `test_ls_${id}.wav`);
  const mp4Path = path.join(os.tmpdir(), `test_ls_${id}.mp4`);
  const pngPath = path.join(os.tmpdir(), `test_ls_${id}.png`);
  try {
    await execFileAsync("ffmpeg", [
      "-y",
      "-f",
      "lavfi",
      "-i",
      "sine=frequency=440:duration=1.5",
      "-ar",
      "16000",
      "-ac",
      "1",
      wavPath,
    ]);
    await execFileAsync("ffmpeg", [
      "-y",
      "-f",
      "lavfi",
      "-i",
      "color=c=0x1e293b:s=320x320:d=1.72",
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      mp4Path,
    ]);
    await execFileAsync("ffmpeg", [
      "-y",
      "-f",
      "lavfi",
      "-i",
      "color=c=0x334155:s=128x128:d=1",
      "-vframes",
      "1",
      pngPath,
    ]);
    return {
      wav: fs.readFileSync(wavPath),
      mp4: fs.readFileSync(mp4Path),
      png: fs.readFileSync(pngPath),
    };
  } finally {
    for (const p of [wavPath, mp4Path, pngPath]) {
      if (fs.existsSync(p)) fs.unlinkSync(p);
    }
  }
}

async function run() {
  console.log("=== Starting LipSync ZeroGPU Quota Routing Tests ===");
  const { wav, mp4, png } = await createMinimalWavAndMp4();

  const origFetch = globalThis.fetch;
  const origWarn = console.warn;
  const warned: string[] = [];
  console.warn = (...args: unknown[]) => {
    warned.push(args.map(String).join(" "));
  };

  try {
    // Case 1: Token has 125s left (< 180s needed by MoDA) -> MoDA MUST be skipped cleanly, LeapTalk 1-NFE MUST succeed
    const calledUrls1: string[] = [];
    let leapJoinBody: { data?: unknown[] } | null = null;
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      calledUrls1.push(url);
      if (url.includes("huggingface.co/api/spaces/zero-gpu/quota")) {
        return new Response(JSON.stringify({ current: 125, base: 300 }), { status: 200 });
      }
      if (url.includes("/upload")) {
        return new Response(JSON.stringify(["/tmp/p.png", "/tmp/s.wav"]), { status: 200 });
      }
      if (url.includes("/queue/join")) {
        leapJoinBody = JSON.parse(String(init?.body || "{}"));
        return new Response(JSON.stringify({ event_id: "evt1" }), { status: 200 });
      }
      if (url.includes("/queue/data")) {
        const sse = `data: ${JSON.stringify({
          msg: "process_completed",
          success: true,
          output: { data: [{ url: "https://mock.hf.space/out.mp4" }] },
        })}\n\n`;
        return new Response(sse, { status: 200 });
      }
      if (url === "https://mock.hf.space/out.mp4") {
        return new Response(new Uint8Array(mp4), { status: 200 });
      }
      throw new Error(`Unexpected URL: ${url}`);
    }) as typeof fetch;

    const res1 = await generateAudioSyncedTalkingVideo({
      imageBuffer: png,
      imageMime: "image/png",
      audioBuffer: wav,
      audioExt: "wav",
      hfTokens: ["hf_low_quota_125s"],
    });

    assert.strictEqual(res1.engine, "leaptalk");
    assert.ok(
      !calledUrls1.some((u) => u.includes("moda-fast-talking-head")),
      "MoDA must be skipped when token has 125s < 180s",
    );
    assert.strictEqual(leapJoinBody?.data?.[3], 1, "LeapTalk must use 1 inference step (1 NFE)");
    assert.strictEqual(
      leapJoinBody?.data?.[4],
      1.0,
      "LeapTalk must use guidance_scale=1.0 (1 NFE)",
    );
    assert.strictEqual(warned.length, 0, "No console.warn should fire on quota skip");
    console.log("[PASS] Case 1: 125s quota skipped MoDA cleanly and succeeded on 1-NFE LeapTalk");

    // Case 2: Token has 0s left -> both MoDA and LeapTalk skipped cleanly, Wav2Lip CPU succeeds
    const calledUrls2: string[] = [];
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      calledUrls2.push(url);
      if (url.includes("huggingface.co/api/spaces/zero-gpu/quota")) {
        return new Response(JSON.stringify({ current: 0, base: 300 }), { status: 200 });
      }
      if (url.includes("fatma812-wav2lip-zerogpu2.hf.space/upload")) {
        return new Response(JSON.stringify(["/tmp/p.png", "/tmp/s.wav"]), { status: 200 });
      }
      if (url.includes("fatma812-wav2lip-zerogpu2.hf.space/queue/join")) {
        return new Response(JSON.stringify({ event_id: "evt2" }), { status: 200 });
      }
      if (url.includes("fatma812-wav2lip-zerogpu2.hf.space/queue/data")) {
        const sse = `data: ${JSON.stringify({
          msg: "process_completed",
          success: true,
          output: { data: [{ video: { url: "https://mock.hf.space/cpu_out.mp4" } }] },
        })}\n\n`;
        return new Response(sse, { status: 200 });
      }
      if (url === "https://mock.hf.space/cpu_out.mp4") {
        return new Response(new Uint8Array(mp4), { status: 200 });
      }
      throw new Error(`Unexpected URL: ${url}`);
    }) as typeof fetch;

    const res2 = await generateAudioSyncedTalkingVideo({
      imageBuffer: png,
      imageMime: "image/png",
      audioBuffer: wav,
      audioExt: "wav",
      hfTokens: ["hf_zero_quota_0s"],
    });

    assert.strictEqual(res2.engine, "wav2lip_cpu");
    assert.ok(
      !calledUrls2.some((u) => u.includes("moda-fast-talking-head") || u.includes("leaptalk")),
      "Both ZeroGPU engines must be skipped when token has 0s left",
    );
    assert.strictEqual(warned.length, 0, "No console.warn should fire on zero-quota CPU routing");
    console.log("[PASS] Case 2: 0s ZeroGPU quota routed cleanly to zero-quota CPU Wav2Lip");
  } finally {
    globalThis.fetch = origFetch;
    console.warn = origWarn;
  }

  console.log("=== ALL LIPSYNC ZEROGPU QUOTA ROUTING TESTS PASSED ===");
}

run().catch((err) => {
  console.error("LipSync quota routing test failed:", err);
  process.exit(1);
});
