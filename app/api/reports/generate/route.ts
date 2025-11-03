import { type NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@supabase/ssr"
import { cookies } from "next/headers"

interface AttendanceRecord {
  status: string
}

interface SessionRecord {
  id: string
}

interface UserRecord {
  role: string
}

interface ReportFilters {
  studentId?: string
  courseId?: string
  courseIdAnalytics?: string
  startDate?: string
  endDate?: string
}

interface ReportData {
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

    const {
      reportType,
      filters,
      format: reportFormat = "json",
    } = (await request.json()) as {
      reportType: string
      filters: ReportFilters
      format?: string
    }

    if (!reportType) {
      return NextResponse.json({ error: "Missing report type" }, { status: 400 })
    }

    let data: ReportData = {}

    switch (reportType) {
      case "attendance_summary":
        // Get attendance summary for a student or course
        const { studentId, courseId, startDate, endDate } = filters

        let query = supabase.from("attendance_records").select("*")

        if (studentId) {
          query = query.eq("student_id", studentId)
        }
        if (courseId) {
          query = query.eq("session_id", courseId)
        }
        if (startDate) {
          query = query.gte("created_at", startDate)
        }
        if (endDate) {
          query = query.lte("created_at", endDate)
        }

        const { data: records } = await query

        const summary = {
          total: records?.length || 0,
          present: (records as AttendanceRecord[] | null)?.filter((r) => r.status === "present").length || 0,
          absent: (records as AttendanceRecord[] | null)?.filter((r) => r.status === "absent").length || 0,
          late: (records as AttendanceRecord[] | null)?.filter((r) => r.status === "late").length || 0,
          excused: (records as AttendanceRecord[] | null)?.filter((r) => r.status === "excused").length || 0,
          attendance_rate:
            records && records.length > 0
              ? (
                  ((records as AttendanceRecord[]).filter((r) => r.status === "present").length / records.length) *
                  100
                ).toFixed(2)
              : 0,
        }

        data = summary
        break

      case "course_analytics":
        // Get analytics for a course
        const { courseIdAnalytics } = filters

        const { data: sessions } = await supabase
          .from("attendance_sessions")
          .select("id")
          .eq("course_id", courseIdAnalytics)

        const sessionIds = (sessions as SessionRecord[] | null)?.map((s) => s.id) || []

        if (sessionIds.length > 0) {
          const { data: allRecords } = await supabase
            .from("attendance_records")
            .select("*")
            .in("session_id", sessionIds)

          data = {
            total_sessions: sessionIds.length,
            total_records: allRecords?.length || 0,
            average_attendance:
              allRecords && allRecords.length > 0
                ? (
                    ((allRecords as AttendanceRecord[]).filter((r) => r.status === "present").length /
                      allRecords.length) *
                    100
                  ).toFixed(2)
                : 0,
            by_status: {
              present: (allRecords as AttendanceRecord[] | null)?.filter((r) => r.status === "present").length || 0,
              absent: (allRecords as AttendanceRecord[] | null)?.filter((r) => r.status === "absent").length || 0,
              late: (allRecords as AttendanceRecord[] | null)?.filter((r) => r.status === "late").length || 0,
              excused: (allRecords as AttendanceRecord[] | null)?.filter((r) => r.status === "excused").length || 0,
            },
          }
        }
        break

      case "institution_overview":
        // Get institution-wide overview (admin only)
        const { data: userData } = await supabase.from("users").select("role")

        if ((userData as UserRecord[] | null)?.[0]?.role !== "admin") {
          return NextResponse.json({ error: "Forbidden" }, { status: 403 })
        }

        const { data: allUsers } = await supabase.from("users").select("role")
        const { data: allSessions } = await supabase.from("attendance_sessions").select("id")
        const { data: allRecords } = await supabase.from("attendance_records").select("status")

        data = {
          total_users: allUsers?.length || 0,
          students: (allUsers as UserRecord[] | null)?.filter((u) => u.role === "student").length || 0,
          lecturers: (allUsers as UserRecord[] | null)?.filter((u) => u.role === "lecturer").length || 0,
          admins: (allUsers as UserRecord[] | null)?.filter((u) => u.role === "admin").length || 0,
          total_sessions: allSessions?.length || 0,
          total_check_ins: allRecords?.length || 0,
          overall_attendance_rate:
            allRecords && allRecords.length > 0
              ? (
                  ((allRecords as AttendanceRecord[]).filter((r) => r.status === "present").length /
                    allRecords.length) *
                  100
                ).toFixed(2)
              : 0,
        }
        break

      default:
        return NextResponse.json({ error: "Invalid report type" }, { status: 400 })
    }

    // Log report generation
    await supabase.from("audit_logs").insert({
      user_id: user.id,
      action: "generate_report",
      entity_type: "report",
      new_values: { reportType, filters },
      ip_address: request.headers.get("x-forwarded-for") || "unknown",
      user_agent: request.headers.get("user-agent"),
    })

    if (reportFormat === "csv") {
      // Convert to CSV
      const csv = convertToCSV(data)
      return new NextResponse(csv, {
        headers: {
          "Content-Type": "text/csv",
          "Content-Disposition": `attachment; filename="report-${reportType}-${Date.now()}.csv"`,
        },
      })
    }

    return NextResponse.json({
      success: true,
      reportType,
      data,
      generatedAt: new Date().toISOString(),
    })
  } catch (error) {
    console.error("[v0] Error generating report:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

function convertToCSV(data: ReportData): string {
  if (Array.isArray(data)) {
    const headers = Object.keys(data[0] as Record<string, unknown>)
    const rows = data.map((item: unknown) => {
      const record = item as Record<string, unknown>
      return headers.map((h) => record[h]).join(",")
    })
    return [headers.join(","), ...rows].join("\n")
  } else {
    const headers = Object.keys(data)
    const values = headers.map((h) => data[h])
    return [headers.join(","), values.join(",")].join("\n")
  }
}
