/**
 * Recipe definitions used to pre-fill the generate page.
 * Mirrors the seed data in supabase/migrations/001_init.sql.
 */

export interface RecipeDef {
  id: string;
  prompt: string;
  aspect: string;
  resolution: string;
}

export const RECIPE_PROMPTS: Record<string, RecipeDef> = {
  "sl-character": {
    id: "sl-character",
    prompt:
      "A photorealistic portrait of a Sri Lankan {gender}, {age}, wearing traditional {clothing}. Soft natural lighting, kind expression, detailed texture.",
    aspect: "3:4",
    resolution: "1K",
  },
  "make-character": {
    id: "make-character",
    prompt:
      "An original character: {description}. Studio photography style, soft three-point lighting, neutral background.",
    aspect: "3:4",
    resolution: "1K",
  },
  "swap-outfit": {
    id: "swap-outfit",
    prompt:
      "Change the clothing of the character in image 1 to match the outfit shown in image 2. Keep the face, hair, and pose consistent. Photorealistic, well-lit.",
    aspect: "3:4",
    resolution: "1K",
  },
  // swap-bulk: lands on Edit → Batch (handled in EditPanel by initialEditMode)
  "swap-bulk": {
    id: "swap-bulk",
    prompt: "",
    aspect: "3:4",
    resolution: "1K",
  },
};

// ============================================================
// Batch prompt construction (structured)
// ============================================================

/**
 * Default starting values for the three batch fields.
 * The user can edit any of them before running.
 */
export const BATCH_DEFAULTS = {
  instruction: "Change her clothes to the outfit shown in the second reference image.",
  outfitDetails:
    "The outfit is a complete look — keep the colors, patterns, and silhouette accurate to the reference.",
  environment:
    "Set in a clean photography studio with soft natural lighting and a neutral backdrop.",
} as const;

/**
 * Hardcoded continuity instruction appended to every batch step.
 * (Hidden from the UI — applied automatically.)
 */
const SESSION_CONTINUITY =
  "Change the pose and perspective so it seems like it was shot in the same photography session. Keep her face, hair, and identity exactly the same.";

/**
 * Build the final prompt sent to kie for a single batch step.
 *
 * - First step: character + first outfit. Includes environment so the
 *   model establishes the scene.
 * - Subsequent steps: previous result + next outfit. Environment is
 *   dropped (already established by the previous image), but the rest
 *   of the structured prompt + continuity instruction stays.
 */
export function buildStructuredBatchPrompt(opts: {
  instruction: string;
  outfitDetails: string;
  environment: string;
  isFirst: boolean;
}): string {
  const { instruction, outfitDetails, environment, isFirst } = opts;

  const parts: string[] = [instruction.trim(), outfitDetails.trim()];

  if (isFirst) {
    parts.push(environment.trim());
  }

  parts.push(SESSION_CONTINUITY);

  return parts.filter(Boolean).join("\n\n");
}
