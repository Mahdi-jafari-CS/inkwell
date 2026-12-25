import type { Metadata } from "next"
import { Suspense } from "react"
import { AuthForm } from "@/components/auth-form"

export const metadata: Metadata = { title: "Create an account" }

export default function SignUpPage() {
  return (
    <>
      <h1 className="mb-1 text-xl font-semibold">Create your account</h1>
      <p className="mb-6 text-sm text-zinc-600 dark:text-zinc-400">
        Start writing with your team in seconds.
      </p>
      <Suspense>
        <AuthForm mode="sign-up" />
      </Suspense>
    </>
  )
}
