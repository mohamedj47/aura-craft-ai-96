import { createServerFn } from "@tanstack/react-start";

const GATEWAY = "https://ai.gateway.lovable.dev/v1/videos";

interface StartInput {
  image: string;
  prompt: string;
  duration?: number;
  aspectRatio?: string;
  speechText?: string;
  voice?: "female" | "male";
}

async function readError(res: Response): Promise<string> {
  const text = await res.text();
  try {
    const j = JSON.parse(text) as { error?: { message?: string }; message?: string };
    return j.error?.message || j.message || text;
  } catch {
    return text;
  }
}

export const startBackupVideo = createServerFn({ method: "POST" })
  .inputValidator((d: StartInput) => d)
  .handler(async ({ data }) => {
    const key = process.env["LOVABLE_API_KEY"];
    if (!key) return { ok: false as const, error: "مولد الفيديو الاحتياطي غير مُعدّ." };

    let image = data.image;
    if (!image.startsWith("data:")) {
      const r = await fetch(image);
      if (!r.ok) return { ok: false as const, error: "تعذّر تحميل الصورة." };
      const buf = Buffer.from(await r.arrayBuffer());
      image = `data:${r.headers.get("content-type") || "image/jpeg"};base64,${buf.toString("base64")}`;
    }
    const [header, b64] = image.split(",");
    const mime = header?.split(":")[1]?.split(";")[0] || "image/png";

    const secs = Math.min(10, Math.max(3, Math.round(data.duration || 5)));
    const rf: Record<string, string> = { type: "video", resolution: "720p", duration: `${secs}s` };
    if (data.aspectRatio === "16:9" || data.aspectRatio === "9:16")
      rf["aspect_ratio"] = data.aspectRatio;

    const speechText = data.speechText?.trim();
    const voiceDirection = data.voice === "male" ? "a natural adult male voice" : "a natural adult female voice";
    const audioDirection = speechText
      ? `The person looks toward the camera and speaks this exact Arabic dialogue clearly: "${speechText}". Use ${voiceDirection}, natural Egyptian Arabic pronunciation, audible clean speech, and precise lip synchronization for every word. Add subtle blinking, breathing, and small natural head movements while speaking. Preserve the original face and identity. No subtitles, captions, written text, background music, or extra dialogue.`
      : "Add soft ambient sound that matches the scene. No dialogue.";

    const res = await fetch(GATEWAY, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "google/gemini-omni-1.1-flash",
        input: [
          { type: "image", data: b64 || "", mime_type: mime },
          {
            type: "text",
            text: `Animate this image <FIRST_FRAME> in a single continuous shot. ${data.prompt} ${audioDirection} Keep the person's identity and appearance exactly the same. Consider facial micro-detail, expression, speech timing, and stable anatomy.`,
          },
        ],
        response_format: rf,
      }),
    });
    if (!res.ok) {
      const msg = await readError(res);
      console.error(`[BackupVideo] create failed ${res.status}: ${msg}`);
      if (res.status === 402)
        return { ok: false as const, error: "رصيد الذكاء الاصطناعي غير كافٍ لتوليد الفيديو." };
      return { ok: false as const, error: msg || `فشل بدء التوليد (${res.status}).` };
    }
    const job = (await res.json()) as { id: string };
    return { ok: true as const, id: job.id };
  });

export const checkBackupVideo = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string }) => d)
  .handler(async ({ data }) => {
    const key = process.env["LOVABLE_API_KEY"]!;
    let res: Response;
    try {
      res = await fetch(`${GATEWAY}/${encodeURIComponent(data.id)}`, {
        headers: { Authorization: `Bearer ${key}` },
      });
    } catch {
      return { status: "pending" as const };
    }
    if (!res.ok) {
      if (res.status === 429 || res.status >= 500) return { status: "pending" as const };
      return { status: "failed" as const, error: await readError(res) };
    }
    const job = (await res.json()) as { status: string; error?: { message?: string } };
    if (job.status === "failed") {
      return { status: "failed" as const, error: job.error?.message || "فشل توليد الفيديو." };
    }
    if (job.status !== "completed") return { status: "pending" as const };

    const content = await fetch(`${GATEWAY}/${encodeURIComponent(data.id)}/content`, {
      headers: { Authorization: `Bearer ${key}` },
    });
    if (!content.ok) return { status: "failed" as const, error: "تعذّر تنزيل الفيديو." };
    const buf = Buffer.from(await content.arrayBuffer());
    return {
      status: "completed" as const,
      videoUrl: `data:video/mp4;base64,${buf.toString("base64")}`,
    };
  });
