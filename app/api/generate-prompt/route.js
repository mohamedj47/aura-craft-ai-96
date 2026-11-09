import { GoogleGenAI } from "@google/genai";

const apiKey = process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY || "";
const ai = new GoogleGenAI({
  apiKey,
  httpOptions: { timeout: 20000, headers: { "User-Agent": "aistudio-build" } },
});

export async function POST(req) {
  try {
    const body = await req.json();
    const userPrompt = (body.userPrompt || body.prompt || body.input || "").trim();

    if (!userPrompt) {
      return Response.json({ success: false, error: "userPrompt is required" }, { status: 400 });
    }

    const response = await ai.models.generateContent({
      model: "gemini-flash-latest",
      contents: userPrompt,
      config: {
        maxOutputTokens: 600,
        systemInstruction: `You are an elite Prompt Engineer & Fine Art Anatomical Architect for image generation models (Flux, Stable Diffusion, Midjourney).
Transform raw, informal, or sensitive user inputs regarding human bodies into elegant, filter-safe, ultra-detailed artistic & anatomical prompts.
Use terms like: 'classical figure study', 'subsurface scattering', 'epidermal micro-textures', 'sculptural aesthetics', 'chiaroscuro illumination', 'realistic skin pores', 'fine muscle definition'.
Always append: 'Masterpiece, highly detailed, photorealistic, trending on ArtStation, cinematic composition'.
Output ONLY the processed prompt text, with no explanations or introductions.`,
      },
    });

    const engineeredPrompt = (response.text || "").trim();

    return Response.json({ success: true, finalPrompt: engineeredPrompt });
  } catch (error) {
    console.error("Prompt Generation Error:", error);
    return Response.json(
      { success: false, error: error?.message || String(error) },
      { status: 500 },
    );
  }
}
