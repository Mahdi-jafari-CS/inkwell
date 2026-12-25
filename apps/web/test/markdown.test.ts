import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import ReactMarkdown from "react-markdown"
import rehypeSanitize from "rehype-sanitize"
import remarkGfm from "remark-gfm"
import { describe, expect, it } from "vitest"
import { sanitizeSchema } from "@/lib/markdown"

const render = (md: string) =>
  renderToStaticMarkup(
    createElement(
      ReactMarkdown,
      { remarkPlugins: [remarkGfm], rehypePlugins: [[rehypeSanitize, sanitizeSchema]] },
      md,
    ),
  )

describe("markdown rendering", () => {
  it("renders GitHub-flavored markdown", () => {
    const html = render("# Title\n\n- [x] done\n\n| a | b |\n| - | - |\n| 1 | 2 |\n\n~~old~~")
    expect(html).toContain("<h1>Title</h1>")
    expect(html).toContain('type="checkbox"')
    expect(html).toContain("<table>")
    expect(html).toContain("<del>old</del>")
  })

  it("keeps code block languages for highlighting", () => {
    expect(render("```ts\nconst a = 1\n```")).toContain('class="language-ts"')
  })

  it("strips scripts, event handlers and javascript: links", () => {
    const html = render(
      '<script>alert(1)</script>\n\n<img src=x onerror="alert(1)">\n\n[click](javascript:alert(1))\n\n<a href="javascript:alert(1)">x</a>',
    )
    expect(html).not.toMatch(/<script/i)
    expect(html).not.toMatch(/onerror/i)
    expect(html).not.toMatch(/javascript:/i)
  })
})
