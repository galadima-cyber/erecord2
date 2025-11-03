import { type NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@supabase/ssr"
import { cookies } from "next/headers"

interface EnrolledStudent {
  student_id: string
}

interface RecordedStudent {
  student_id: string
}

interface SessionData {
  allow_late_checkin?: boolean
  late_threshold_minutes?: number
  geofence_radius?: number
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

    const { sessionId, action, data } = (await request.json()) as {
      sessionId: string
      action: string
      data?: SessionData
    }

    if (!sessionId || !action) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 })
    }

    // Verify lecturer owns this session
    const { data: session, error: sessionError } = await supabase
      .from("attendance_sessions")
      .select("*")
      .eq("id", sessionId)
      .eq("lecturer_id", user.id)
      .single()

    if (sessionError || !session) {
      return NextResponse.json({ error: "Session not found or unauthorized" }, { status: 404 })
    }

    let result: { success: boolean; message: string } = { success: false, message: "" }

    switch (action) {
      case "end_session":
        // End the session and mark all absent students
        const { error: updateError } = await supabase
          .from("attendance_sessions")
          .update({ status: "completed" })
          .eq("id", sessionId)

        if (updateError) {
          return NextResponse.json({ error: "Failed to end session" }, { status: 500 })
        }

        // Mark all unrecorded students as absent
        const { data: enrolledStudents } = await supabase
          .from("course_enrollments")
          .select("student_id")
          .eq("session_id", sessionId)

        if (enrolledStudents) {
          const { data: recordedStudents } = await supabase
            .from("attendance_records")
            .select("student_id")
            .eq("session_id", sessionId)

          const recordedIds = (recordedStudents as RecordedStudent[] | null)?.map((r) => r.student_id) || []
          const absentStudents = (enrolledStudents as EnrolledStudent[]).filter(
            (e) => !recordedIds.includes(e.student_id),
          )

          if (absentStudents.length > 0) {
            await supabase.from("attendance_records").insert(
              absentStudents.map((s) => ({
                session_id: sessionId,
                student_id: s.student_id,
                status: "absent",
                is_manual: true,
                marked_by: user.id,
              })),
            )
          }
        }

        result = { success: true, message: "Session ended successfully" }
        break

      case "update_rules":
        // Update attendance rules for session
        const { error: rulesError } = await supabase
          .from("attendance_sessions")
          .update({
            allow_late_checkin: data?.allow_late_checkin,
            late_threshold_minutes: data?.late_threshold_minutes,
            geofence_radius: data?.geofence_radius,
          })
          .eq("id", sessionId)

        if (rulesError) {
          return NextResponse.json({ error: "Failed to update rules" }, { status: 500 })
        }

        result = { success: true, message: "Attendance rules updated" }
        break

      case "cancel_session":
        // Cancel the session
        const { error: cancelError } = await supabase
          .from("attendance_sessions")
          .update({ status: "cancelled" })
          .eq("id", sessionId)

        if (cancelError) {
          return NextResponse.json({ error: "Failed to cancel session" }, { status: 500 })
        }

        result = { success: true, message: "Session cancelled" }
        break

      default:
        return NextResponse.json({ error: "Invalid action" }, { status: 400 })
    }

    // Log the action
    await supabase.from("audit_logs").insert({
      user_id: user.id,
      action: `session_${action}`,
      entity_type: "session",
      entity_id: sessionId,
      new_values: data,
      ip_address: request.headers.get("x-forwarded-for") || "unknown",
      user_agent: request.headers.get("user-agent"),
    })

    return NextResponse.json(result)
  } catch (error) {
    console.error("[v0] Error managing session:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
