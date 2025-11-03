import type React from "react"
import { Suspense } from "react"
import InviteLoading from "./loading"

export default function InviteLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <Suspense fallback={<InviteLoading />}>{children}</Suspense>
}
