"use client"

import { CreateSession } from '@/components/create-session'
import { DashboardNav } from '@/components/dashboard-nav'
import { useAuth } from '@/lib/auth-context'

export default function SessionManagementPage() {
  const { userRole, authReady } = useAuth()

  // FIX: Avoid rendering before auth is ready to prevent layout flicker
  if (!authReady) {
    return null
  }

  const effectiveRole = userRole ?? 'lecturer'

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 border-b border-border bg-card shadow-sm">
        <div className="flex items-center justify-between h-16 px-4 md:px-6">
          <h1 className="text-xl font-bold text-foreground">Session Management</h1>
        </div>
      </header>
      <div className="flex">
        <aside className="hidden md:block">
          <DashboardNav userRole={effectiveRole as any} />
        </aside>
        <main className="flex-1 p-4 md:p-6">
          <div className="max-w-5xl mx-auto">
            <CreateSession />
          </div>
        </main>
      </div>
    </div>
  )
}
