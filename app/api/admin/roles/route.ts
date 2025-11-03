import { NextResponse } from "next/server"
import { createServerClient } from "@supabase/ssr"
import { cookies } from "next/headers"

interface Role {
  id: string
  name: string
  description: string
  permissions: string[]
}

export async function GET(): Promise<NextResponse> {
  try {
    const cookieStore = await cookies()
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return cookieStore.getAll()
          },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options))
          },
        },
      },
    )

    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Check if user is admin
    const { data: userData } = await supabase.from("users").select("role").eq("id", user.id).single()

    if (userData?.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const roles: Role[] = [
      {
        id: "admin",
        name: "Administrator",
        description: "Full system access and management",
        permissions: [
          "manage_users",
          "manage_roles",
          "view_audit_logs",
          "system_config",
          "backup_restore",
          "view_all_data",
        ],
      },
      {
        id: "lecturer",
        name: "Lecturer",
        description: "Manage courses and attendance",
        permissions: ["manage_sessions", "record_attendance", "view_students", "send_announcements"],
      },
      {
        id: "student",
        name: "Student",
        description: "Check in and view attendance",
        permissions: ["check_in", "view_own_attendance", "submit_feedback"],
      },
    ]

    return NextResponse.json(roles)
  } catch (error) {
    console.error("[v0] Error fetching roles:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
