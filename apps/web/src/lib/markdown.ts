import { defaultSchema, type Options as SanitizeSchema } from "rehype-sanitize"

/**
 * GitHub-style sanitize schema plus task-list checkboxes. Markdown comes from
 * other users, so raw HTML is never trusted: scripts, event handlers and
 * javascript: links are stripped before anything reaches the DOM.
 */
export const sanitizeSchema: SanitizeSchema = {
  ...defaultSchema,
  attributes: {
    ...defaultSchema.attributes,
    input: [
      ...(defaultSchema.attributes?.input ?? []),
      ["type", "checkbox"],
      "checked",
      "disabled",
    ],
    code: [...(defaultSchema.attributes?.code ?? []), ["className", /^language-./]],
  },
}
