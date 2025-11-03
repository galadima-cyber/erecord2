import { type NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@supabase/ssr"
import { cookies } from "next/headers"

interface ExportData {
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

    const { exportType, tables = [] } = (await request.json()) as { exportType: string; tables?: string[] }

    const exportData: ExportData = {
      metadata: {
        timestamp: new Date().toISOString(),
        exportType,
      },
    }

    let tablesToExport = tables

    if (exportType === "all") {
      tablesToExport = [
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
    } else if (exportType === "attendance") {
      tablesToExport = ["attendance_sessions", "attendance_records", "course_enrollments"]
    } else if (exportType === "users") {
      tablesToExport = ["users"]
    }

    for (const table of tablesToExport) {
      const { data, error } = await supabase.from(table).select("*")

      if (error) {
        console.error(`[v0] Error exporting ${table}:`, error)
      } else {
        exportData[table] = data || []
      }
    }

    // Log export
    await supabase.from("audit_logs").insert({
      user_id: user.id,
      action: "export_data",
      entity_type: "export",
      new_values: { exportType, tables: tablesToExport },
      ip_address: request.headers.get("x-forwarded-for") || "unknown",
      user_agent: request.headers.get("user-agent"),
    })

    return NextResponse.json({
      success: true,
      message: "Data exported successfully",
      data: exportData,
    })
  } catch (error) {
    console.error("[v0] Error exporting data:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
