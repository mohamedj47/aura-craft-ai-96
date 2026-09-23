/**
 * Secondary Video Service.
 *
 * IMPORTANT GOVERNANCE RULE:
 * This service MUST NEVER be used as a fake fallback for Wan 2.2 when:
 * - Hugging Face ZeroGPU quota is exhausted
 * - HTTP 429 occurs
 * - Provider fails
 *
 * Fake video fallbacks (canvas animation, pan/zoom simulation, synthetic renderers)
 * are strictly prohibited in the current Image-to-Video pipeline.
 */

export interface SecondaryVideoParams {
  image: string;
  prompt: string;
  duration?: number;
}

export class SecondaryVideoService {
  /**
   * Refuses fake fallback execution in compliance with Image-to-Video specifications.
   */
  async generateVideo(_params: SecondaryVideoParams): Promise<never> {
    console.warn(
      "[SecondaryVideoService] Fake/synthetic fallback invocation prevented in Image-to-Video path.",
    );
    throw new Error(
      "Secondary fake video fallback is disabled. Real AI video generation requires Wan 2.2.",
    );
  }
}

export const secondaryVideoService = new SecondaryVideoService();
