import { NextResponse, type NextRequest } from "next/server"
import { createServerClient } from "@supabase/ssr"
import { cookies } from "next/headers"

export async function GET(request: NextRequest) {
  try {
    const courseId = request.nextUrl.searchParams.get("courseId")
    if (!courseId) {
      return NextResponse.json({ error: "courseId is required" }, { status: 400 })
    }

    const cookieStore = await cookies()
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return cookieStore.getAll()
          },
          setAll() {},
        },
      },
    )

    // Authorize
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    // Ensure user owns the course (or is admin)
    const { data: roleData } = await supabase.from("users").select("role").eq("id", user.id).single()
    const isAdmin = roleData?.role === "admin"
    const { data: course } = await supabase.from("courses").select("id, lecturer_id, course_code, course_name").eq("id", courseId).single()
    if (!course || (!isAdmin && course.lecturer_id !== user.id)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    // Fetch sessions for this course
    const { data: sessions } = await supabase
      .from("attendance_sessions")
      .select("id, session_date, start_time, end_time, status, location, course_name, course_code")
      .eq("course_id", courseId)
      .order("session_date", { ascending: true })

    // Fetch attendance per session
    const { data: attendance } = await supabase
      .from("attendance_records")
      .select("session_id, student_id, status")
      .in("session_id", (sessions || []).map(s => s.id))

    // Build CSV
    const headers = [
      "Course Code",
      "Course Name",
      "Session Date",
      "Start Time",
      "End Time",
      "Location",
      "Status",
      "Present",
      "Absent",
    ]

    const rows: string[] = []
    for (const s of sessions || []) {
      const sessionRecords = (attendance || []).filter(a => a.session_id === s.id)
      const present = sessionRecords.filter(a => a.status === "present").length
      const absent = sessionRecords.filter(a => a.status === "absent").length
      rows.push([
        s.course_code || course.course_code,
        s.course_name || course.course_name,
        s.session_date,
        s.start_time,
        s.end_time,
        s.location,
        s.status,
        String(present),
        String(absent),
      ].map(v => (v ?? "")).join(","))
    }

    const csv = [headers.join(","), ...rows].join("\n")
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${course.course_code}-export.csv"`,
      },
    })
  } catch (error) {
    console.error("Export error:", error)
    return NextResponse.json({ error: "Failed to export" }, { status: 500 })
  }
}


