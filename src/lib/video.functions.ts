import { createServerFn } from "@tanstack/react-start";
import type { VideoPromptOptions } from "./video-prompt";

export interface GenerateVideoInput extends VideoPromptOptions {
  image: string;
}

export const generateWanVideoServerFn = createServerFn({ method: "POST" })
  .validator((data: GenerateVideoInput) => data)
  .handler(async ({ data }) => {
    const { generateVideo } = await import("@/server/video-service");
    return await generateVideo(data);
  });
