/** Only allow same-site relative redirects after sign-in (blocks open redirects). */
export function safeNext(value: string | null | undefined): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\"))
    return "/docs"
  return value
}
