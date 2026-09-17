import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";

const backgrounds = [
  "Middle Eastern / Mediterranean",
  "Egyptian",
  "European",
  "Latin American",
  "African",
  "Asian",
  "Diverse",
] as const;

export default defineTool({
  name: "optimize_image_prompt",
  title: "Optimize image prompt",
  description:
    "Turn a short image idea into an AuraCraft-ready prompt with cultural direction, realism, and aspect-ratio dimensions.",
  inputSchema: {
    prompt: z.string().trim().min(1).max(2_000).describe("The image idea to optimize."),
    culturalBackground: z
      .enum(backgrounds)
      .default("Middle Eastern / Mediterranean")
      .describe("The requested cultural or demographic direction when people appear."),
    aspectRatio: z
      .enum(["1:1", "16:9", "9:16"])
      .default("1:1")
      .describe("The target image aspect ratio."),
  },
  annotations: {
    readOnlyHint: true,
    idempotentHint: true,
    openWorldHint: false,
  },
  handler: ({ prompt, culturalBackground, aspectRatio }, ctx) => {
    if (!ctx.isAuthenticated()) throw new ToolError("Sign in is required.");

    const dimensions = {
      "1:1": { width: 1024, height: 1024 },
      "16:9": { width: 1024, height: 576 },
      "9:16": { width: 576, height: 1024 },
    }[aspectRatio];
    const peopleDirection =
      culturalBackground === "Diverse"
        ? "If people are present, depict a natural mix of distinct backgrounds and facial features"
        : `If people are present, depict authentic ${culturalBackground} facial features and cultural context`;
    const optimizedPrompt = `${prompt}. ${peopleDirection}, realistic skin texture, natural facial variation, highly detailed, photorealistic`;
    const result = {
      optimizedPrompt,
      aspectRatio,
      width: dimensions.width,
      height: dimensions.height,
    };

    return {
      content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
      structuredContent: result,
    };
  },
});
