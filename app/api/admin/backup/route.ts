import { type NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@supabase/ssr"
import { cookies } from "next/headers"

interface BackupData {
  [key: string]: unknown
}

export async function POST(request: NextRequest) {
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

    const { backupType = "full" } = (await request.json()) as { backupType?: string }

    const backup: BackupData = {
      metadata: {
        timestamp: new Date().toISOString(),
        backupType,
        version: "1.0",
      },
    }

    const tables = [
      "users",
      "courses",
      "attendance_sessions",
      "course_enrollments",
      "attendance_records",
      "notifications",
      "announcements",
      "feedback",
      "audit_logs",
    ]

    for (const table of tables) {
      const { data, error } = await supabase.from(table).select("*")

      if (error) {
        console.error(`[v0] Error backing up ${table}:`, error)
      } else {
        backup[table] = data || []
      }
    }

    // Log backup creation
    await supabase.from("audit_logs").insert({
      user_id: user.id,
      action: "create_backup",
      entity_type: "backup",
      new_values: { backupType, timestamp: backup.metadata },
      ip_address: request.headers.get("x-forwarded-for") || "unknown",
      user_agent: request.headers.get("user-agent"),
    })

    return NextResponse.json({
      success: true,
      message: "Backup created successfully",
      backup,
      size: JSON.stringify(backup).length,
    })
  } catch (error) {
    console.error("[v0] Error creating backup:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function GET() {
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

    // Get backup history from audit logs
    const { data: backupLogs } = await supabase
      .from("audit_logs")
      .select("*")
      .eq("action", "create_backup")
      .order("created_at", { ascending: false })
      .limit(10)

    return NextResponse.json({
      success: true,
      backups: backupLogs || [],
    })
  } catch (error) {
    console.error("[v0] Error fetching backup history:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
