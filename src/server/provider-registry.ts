/**
 * Centralized Provider and Model Registry (Phase 3 Expanded)
 * Defines verified image generation, editing, inpainting, and composition models,
 * supported operations, input formats, availability, and provider policies.
 */

export type ModelOperation =
  | "text-to-image"
  | "image-to-image"
  | "image-editing"
  | "inpainting"
  | "outpainting"
  | "multi-image-composition"
  | "character-reference"
  | "upscaling";

export interface ModelRegistryEntry {
  id: string;
  name: string;
  provider: string;
  providerType: "huggingface-space" | "huggingface-router" | "fal-ai" | "pollinations" | "ai-horde";
  supportedOperations: ModelOperation[];
  inputFormats: string[];
  aspectRatios: string[];
  status: "operational" | "degraded" | "unavailable";
  requiresCredentials: boolean;
  credentialEnvKey?: string;
  knownRestrictions: string;
  verified: boolean;
}

export const MODEL_REGISTRY: Record<string, ModelRegistryEntry> = {
  "flux-schnell-hf": {
    id: "flux-schnell-hf",
    name: "FLUX.1-schnell",
    provider: "Hugging Face Spaces (ZeroGPU)",
    providerType: "huggingface-space",
    supportedOperations: ["text-to-image"],
    inputFormats: ["text"],
    aspectRatios: ["1:1", "16:9", "9:16"],
    status: "operational",
    requiresCredentials: false,
    credentialEnvKey: "HF_TOKEN",
    knownRestrictions:
      "Subject to ZeroGPU daily GPU-second rate limits and HF space queue availability. Inpainting/Outpainting NOT AVAILABLE.",
    verified: true,
  },
  "flux-dev-hf": {
    id: "flux-dev-hf",
    name: "FLUX.1-dev",
    provider: "Hugging Face Spaces (ZeroGPU)",
    providerType: "huggingface-space",
    supportedOperations: ["text-to-image"],
    inputFormats: ["text"],
    aspectRatios: ["1:1", "16:9", "9:16"],
    status: "operational",
    requiresCredentials: false,
    credentialEnvKey: "HF_TOKEN",
    knownRestrictions:
      "Higher GPU resource requirement; subject to ZeroGPU quota limits. Inpainting/Outpainting NOT AVAILABLE.",
    verified: true,
  },
  "flux-kontext": {
    id: "flux-kontext",
    name: "FLUX.1-Kontext-dev",
    provider: "Hugging Face Spaces",
    providerType: "huggingface-space",
    supportedOperations: ["multi-image-composition", "image-editing"],
    inputFormats: ["image/png", "image/jpeg", "image/webp"],
    aspectRatios: ["1:1", "16:9", "9:16"],
    status: "operational",
    requiresCredentials: false,
    credentialEnvKey: "HF_TOKEN",
    knownRestrictions:
      "Requires valid reference images. Mask Inpainting & Outpainting NOT AVAILABLE on free API tier.",
    verified: true,
  },
  "qwen-image-edit": {
    id: "qwen-image-edit",
    name: "Qwen Image Edit 2511",
    provider: "Hugging Face Spaces",
    providerType: "huggingface-space",
    supportedOperations: ["image-editing", "multi-image-composition"],
    inputFormats: ["image/png", "image/jpeg", "image/webp"],
    aspectRatios: ["1:1", "16:9", "9:16"],
    status: "operational",
    requiresCredentials: false,
    credentialEnvKey: "HF_TOKEN",
    knownRestrictions:
      "Requires clear edit instruction and source image. Mask Inpainting & Outpainting NOT AVAILABLE on free API tier.",
    verified: true,
  },
  "dreamo-dual": {
    id: "dreamo-dual",
    name: "ByteDance DreamO Dual-ID",
    provider: "Hugging Face Spaces",
    providerType: "huggingface-space",
    supportedOperations: ["multi-image-composition", "character-reference"],
    inputFormats: ["image/png", "image/jpeg"],
    aspectRatios: ["1:1"],
    status: "operational",
    requiresCredentials: false,
    credentialEnvKey: "HF_TOKEN",
    knownRestrictions: "Gated by strict face-lock and identity verification checks.",
    verified: true,
  },
  "fal-ai-flux": {
    id: "fal-ai-flux",
    name: "Fal.ai FLUX.1-dev",
    provider: "Fal.ai Cloud",
    providerType: "fal-ai",
    supportedOperations: ["text-to-image"],
    inputFormats: ["text"],
    aspectRatios: ["1:1", "16:9", "9:16"],
    status: "operational",
    requiresCredentials: true,
    credentialEnvKey: "FAL_KEY",
    knownRestrictions:
      "Requires valid FAL_KEY configured in environment. Inpainting/Outpainting NOT AVAILABLE.",
    verified: true,
  },
  "pollinations-flux": {
    id: "pollinations-flux",
    name: "Pollinations FLUX",
    provider: "Pollinations.ai",
    providerType: "pollinations",
    supportedOperations: ["text-to-image"],
    inputFormats: ["text"],
    aspectRatios: ["1:1", "16:9", "9:16"],
    status: "operational",
    requiresCredentials: false,
    knownRestrictions:
      "Public endpoint subject to public traffic congestion and rate limits. Inpainting/Outpainting NOT AVAILABLE.",
    verified: true,
  },
  "ai-horde-sd": {
    id: "ai-horde-sd",
    name: "AI Horde Stable Diffusion",
    provider: "AI Horde Network",
    providerType: "ai-horde",
    supportedOperations: ["text-to-image"],
    inputFormats: ["text"],
    aspectRatios: ["1:1", "16:9", "9:16"],
    status: "operational",
    requiresCredentials: false,
    knownRestrictions:
      "Crowdsourced worker network with variable queue times. Inpainting/Outpainting NOT AVAILABLE.",
    verified: true,
  },
};

export function getOperationalModels(operation?: ModelOperation): ModelRegistryEntry[] {
  const all = Object.values(MODEL_REGISTRY);
  if (!operation) return all.filter((m) => m.status === "operational");
  return all.filter((m) => m.status === "operational" && m.supportedOperations.includes(operation));
}

export function getModelById(modelId: string): ModelRegistryEntry | undefined {
  return MODEL_REGISTRY[modelId];
}
