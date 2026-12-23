import { createServerFn } from "@tanstack/react-start";
import type { VideoPromptOptions } from "./video-prompt";

declare const __CLOUDFLARE_BUILD__: boolean;

export interface GenerateVideoInput extends VideoPromptOptions {
  image: string;
}

export const generateWanVideoServerFn = createServerFn({ method: "POST" })
  .validator((data: GenerateVideoInput) => data)
  .handler(async ({ data }) => {
    // Cloudflare proxies /_serverFn to Vercel; never bundle Node media code here.
    if (__CLOUDFLARE_BUILD__) {
      throw new Error("Wan video generation must be executed by the configured backend.");
    }

    const { generateVideo } = await import("@/server/video-service");
    return await generateVideo(data);
  });
