import { cn } from "@/lib/utils"

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger"
  size?: "sm" | "md"
}

export const buttonClass = (
  variant: ButtonProps["variant"] = "primary",
  size: ButtonProps["size"] = "md",
) =>
  cn(
    "inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors disabled:pointer-events-none disabled:opacity-50",
    size === "sm" ? "h-8 px-3 text-sm" : "h-10 px-4 text-sm",
    variant === "primary" && "bg-ink-600 text-white hover:bg-ink-700",
    variant === "secondary" &&
      "border border-zinc-300 bg-white text-zinc-900 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800",
    variant === "ghost" &&
      "text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800",
    variant === "danger" && "bg-red-700 text-white hover:bg-red-800",
  )

export const inputClass =
  "h-10 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-900 placeholder:text-zinc-500 focus:border-ink-500 focus:outline-none focus:ring-2 focus:ring-ink-500/30 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
