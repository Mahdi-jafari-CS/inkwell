import type { Metadata } from "next"
import { Suspense } from "react"
import { AuthForm } from "@/components/auth-form"

export const metadata: Metadata = { title: "Sign in" }

export default function SignInPage() {
  return (
    <>
      <h1 className="mb-1 text-xl font-semibold">Welcome back</h1>
      <p className="mb-6 text-sm text-zinc-600 dark:text-zinc-400">Sign in to your documents.</p>
      <Suspense>
        <AuthForm mode="sign-in" />
      </Suspense>
    </>
  )
}
