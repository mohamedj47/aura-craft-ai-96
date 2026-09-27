import { createServerFn } from "@tanstack/react-start";

export interface GenerateVideoInput {
  image: string;
  userPrompt?: string;
  uiDuration?: 5 | 10;
  uiCameraMotion?: string;
  uiMotionLevel?: string;
  uiStyle?: string;
  uiAspectRatio?: "16:9" | "9:16" | "1:1";
}

export const generateWanVideoServerFn = createServerFn({ method: "POST" })
  .validator((data: GenerateVideoInput) => data)
  .handler(async ({ data }) => {
    const { generateVideo } = await import("@/server/video-service");
    return await generateVideo(data);
  });
