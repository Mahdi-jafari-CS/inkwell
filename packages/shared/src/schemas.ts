import { z } from "zod"

export const titleSchema = z
  .string()
  .trim()
  .min(1, "Give the document a title")
  .max(120, "Keep titles under 120 characters")

export const shareInputSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  role: z.enum(["editor", "viewer"]),
})

export const searchQuerySchema = z.string().trim().max(200)

export const versionLabelSchema = z.string().trim().max(80).optional()

/** Name of the shared Y.Text that holds the markdown source. */
export const YTEXT_FIELD = "content"
