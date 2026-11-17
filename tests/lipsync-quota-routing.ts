import assert from "assert";
import { execFile } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";
import { promisify } from "util";
import { generateAudioSyncedTalkingVideo, syncLipsOnVideo } from "../src/server/lipsync-service";
import { startWanVideo } from "../src/server/wan-video-service";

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
  console.log("=== Starting LipSync & Wan 2.2 Video Pipeline Routing Tests ===");
  const { wav, mp4, png } = await createMinimalWavAndMp4();

  const origFetch = globalThis.fetch;
  const origWarn = console.warn;
  const warned: string[] = [];
  console.warn = (...args: unknown[]) => {
    warned.push(args.map(String).join(" "));
  };

  try {
    // Case 1: Video-to-Video Oraenzya MuseTalk 1.5 lip-sync on top of animated Wan 2.2 MP4 (7-arg /generate payload)
    const calledUrls1: string[] = [];
    let oraenzyaJoinBody: { data?: unknown[]; api_name?: string } | null = null;
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      calledUrls1.push(url);
      if (url.includes("huggingface.co/api/spaces/zero-gpu/quota")) {
        return new Response(JSON.stringify({ current: 90, base: 300 }), { status: 200 });
      }
      if (url.includes("oraenzya-musetalk-1-5.hf.space/gradio_api/upload")) {
        return new Response(JSON.stringify(["/tmp/s.wav", "/tmp/wan.mp4"]), { status: 200 });
      }
      if (url.includes("oraenzya-musetalk-1-5.hf.space/gradio_api/queue/join")) {
        oraenzyaJoinBody = JSON.parse(String(init?.body || "{}"));
        return new Response(JSON.stringify({ event_id: "evt_mt" }), { status: 200 });
      }
      if (url.includes("oraenzya-musetalk-1-5.hf.space/gradio_api/queue/data")) {
        const sse = `data: ${JSON.stringify({
          msg: "process_completed",
          success: true,
          output: { data: [{ video: { url: "https://mock.hf.space/musetalk.mp4" } }] },
        })}\n\n`;
        return new Response(sse, { status: 200 });
      }
      if (url === "https://mock.hf.space/musetalk.mp4") {
        return new Response(new Uint8Array(mp4), { status: 200 });
      }
      throw new Error(`Unexpected URL: ${url}`);
    }) as typeof fetch;

    const v2vRes = await syncLipsOnVideo({
      videoBuffer: mp4,
      audioBuffer: wav,
      audioExt: "wav",
      hfTokens: ["hf_token_90s"],
    });

    assert.ok(v2vRes, "MuseTalk video lip-sync should succeed when quota >= estimated GPU seconds");
    assert.strictEqual(v2vRes.engine, "musetalk_video");
    assert.strictEqual(oraenzyaJoinBody?.api_name, "/generate");
    assert.strictEqual(oraenzyaJoinBody?.data?.length, 7);
    assert.strictEqual(oraenzyaJoinBody?.data?.[4], "jaw");
    assert.strictEqual(warned.length, 0);
    console.log(
      "[PASS] Case 1: Oraenzya MuseTalk 1.5 (7-arg /generate) lip-synced onto Wan 2.2 MP4 cleanly",
    );

    // Case 1b: If primary Space has server HTTP 500, secondary Space uses exact 9-arg payload with hidden 'v15' gr.State
    let secondaryJoinBody: { data?: unknown[]; api_name?: string } | null = null;
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("huggingface.co/api/spaces/zero-gpu/quota")) {
        return new Response(JSON.stringify({ current: 120, base: 300 }), { status: 200 });
      }
      if (url.includes("oraenzya-musetalk-1-5.hf.space/gradio_api/upload")) {
        return new Response(JSON.stringify(["/tmp/s.wav", "/tmp/wan.mp4"]), { status: 200 });
      }
      if (url.includes("oraenzya-musetalk-1-5.hf.space/gradio_api/queue/join")) {
        return new Response(JSON.stringify({ event_id: "evt_mt1" }), { status: 200 });
      }
      if (url.includes("oraenzya-musetalk-1-5.hf.space/gradio_api/queue/data")) {
        return new Response("Worker error", { status: 500 });
      }
      if (url.includes("shaiksuleman81-musetalk-interviewer.hf.space/gradio_api/upload")) {
        return new Response(JSON.stringify(["/tmp/s.wav", "/tmp/wan.mp4"]), { status: 200 });
      }
      if (url.includes("shaiksuleman81-musetalk-interviewer.hf.space/gradio_api/queue/join")) {
        secondaryJoinBody = JSON.parse(String(init?.body || "{}"));
        return new Response(JSON.stringify({ event_id: "evt_mt2" }), { status: 200 });
      }
      if (url.includes("shaiksuleman81-musetalk-interviewer.hf.space/gradio_api/queue/data")) {
        const sse = `data: ${JSON.stringify({
          msg: "process_completed",
          success: true,
          output: { data: [{ video: { url: "https://mock.hf.space/musetalk2.mp4" } }] },
        })}\n\n`;
        return new Response(sse, { status: 200 });
      }
      if (url === "https://mock.hf.space/musetalk2.mp4") {
        return new Response(new Uint8Array(mp4), { status: 200 });
      }
      throw new Error(`Unexpected URL: ${url}`);
    }) as typeof fetch;

    const v2vSecondary = await syncLipsOnVideo({
      videoBuffer: mp4,
      audioBuffer: wav,
      audioExt: "wav",
      hfTokens: ["hf_token_120s"],
    });

    assert.ok(v2vSecondary, "Secondary MuseTalk fallback should succeed");
    assert.strictEqual(secondaryJoinBody?.api_name, "/generate_lipsync");
    assert.strictEqual(secondaryJoinBody?.data?.length, 9);
    assert.strictEqual(secondaryJoinBody?.data?.[4], "v15");
    assert.ok(secondaryJoinBody?.data?.[2], "Index 2 video_in FileData must be populated");
    assert.strictEqual(warned.length, 0);
    console.log(
      "[PASS] Case 1b: Secondary MuseTalk fallback sends 9-arg payload including 'v15' state",
    );

    // Case 2: Low quota (< estimated GPU seconds) skips MuseTalk cleanly and preserves Wan 2.2 video + audio mux
    const calledUrls2: string[] = [];
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      calledUrls2.push(url);
      if (url.includes("huggingface.co/api/spaces/zero-gpu/quota")) {
        return new Response(JSON.stringify({ current: 30, base: 300 }), { status: 200 });
      }
      throw new Error(`Unexpected URL: ${url}`);
    }) as typeof fetch;

    const v2vSkipped = await syncLipsOnVideo({
      videoBuffer: mp4,
      audioBuffer: wav,
      audioExt: "wav",
      hfTokens: ["hf_token_30s"],
    });

    assert.strictEqual(v2vSkipped, null, "Must return null cleanly when quota is insufficient");
    assert.ok(
      !calledUrls2.some(
        (u) => u.includes("oraenzya-musetalk") || u.includes("musetalk-interviewer"),
      ),
    );
    assert.strictEqual(warned.length, 0);
    console.log("[PASS] Case 2: Low quota skips MuseTalk cleanly without discarding Wan 2.2 video");

    // Case 3: Token with 125s left skips MoDA (<180s) and uses 1-NFE LeapTalk cleanly
    const calledUrls3: string[] = [];
    let leapJoinBody: { data?: unknown[] } | null = null;
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      calledUrls3.push(url);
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

    const res3 = await generateAudioSyncedTalkingVideo({
      imageBuffer: png,
      imageMime: "image/png",
      audioBuffer: wav,
      audioExt: "wav",
      hfTokens: ["hf_low_quota_125s"],
    });

    assert.strictEqual(res3.engine, "leaptalk");
    assert.ok(!calledUrls3.some((u) => u.includes("moda-fast-talking-head")));
    assert.strictEqual(leapJoinBody?.data?.[3], 1);
    assert.strictEqual(leapJoinBody?.data?.[4], 1.0);
    assert.strictEqual(warned.length, 0);
    console.log("[PASS] Case 3: 125s quota skipped MoDA cleanly and used 1-NFE LeapTalk");

    // Case 4: startWanVideo with speechText NEVER bypasses Wan 2.2 into static Wav2Lip-CPU
    const prevEnvKeys: Record<string, string | undefined> = {};
    for (let i = 1; i <= 10; i++) {
      prevEnvKeys[`HF_TOKEN_${i}`] = process.env[`HF_TOKEN_${i}`];
      delete process.env[`HF_TOKEN_${i}`];
    }
    prevEnvKeys["HF_TOKEN"] = process.env["HF_TOKEN"];
    delete process.env["HF_TOKEN"];

    try {
      const wanNoCredRes = await startWanVideo({
        imageBase64: png.toString("base64"),
        mimeType: "image/png",
        prompt: "A warrior speaks",
        speechText: "مرحباً بكم جميعاً",
      });
      assert.strictEqual(wanNoCredRes.ok, false);
      assert.notStrictEqual(
        wanNoCredRes.operationName?.startsWith("wan_talk_"),
        true,
        "Must never dispatch static-photo wan_talk_ job bypassing Wan 2.2",
      );
      console.log(
        "[PASS] Case 4: startWanVideo with speechText always routes through Wan 2.2 (never static Wav2Lip)",
      );
    } finally {
      for (const [k, v] of Object.entries(prevEnvKeys)) {
        if (v !== undefined) process.env[k] = v;
      }
    }
  } finally {
    globalThis.fetch = origFetch;
    console.warn = origWarn;
  }

  console.log("=== ALL LIPSYNC & WAN 2.2 VIDEO PIPELINE ROUTING TESTS PASSED ===");
}

run().catch((err) => {
  console.error("LipSync routing test failed:", err);
  process.exit(1);
});
