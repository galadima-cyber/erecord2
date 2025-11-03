import type { ReactNode } from "react"

// FIX: Force runtime rendering for this route segment to avoid prerender errors
export const dynamic = "force-dynamic"
export const revalidate = 0

export default function AdminSessionsLayout({ children }: { children: ReactNode }) {
  return children
}


