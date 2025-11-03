import { type NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@supabase/ssr"
import { cookies } from "next/headers"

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

    const { sessionId, studentIds, reminderMinutes = 30 } = await request.json()

    if (!sessionId || !studentIds || studentIds.length === 0) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 })
    }

    // Get session details
    const { data: session, error: sessionError } = await supabase
      .from("attendance_sessions")
      .select("*")
      .eq("id", sessionId)
      .single()

    if (sessionError || !session) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 })
    }

    // Create notifications for each student
    const notifications = studentIds.map((studentId: string) => ({
      user_id: studentId,
      title: `Upcoming Session: ${session.course_name}`,
      message: `Your class ${session.course_name} starts in ${reminderMinutes} minutes at ${session.venue_name || session.location}`,
      type: "reminder",
      category: "session",
      related_session_id: sessionId,
      priority: "high",
      action_url: `/dashboard/student/check-in?session=${sessionId}`,
      action_label: "Check In Now",
    }))

    const { error: insertError } = await supabase.from("notifications").insert(notifications)

    if (insertError) {
      console.error("[v0] Error inserting notifications:", insertError)
      return NextResponse.json({ error: "Failed to send reminders" }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      message: `Reminders sent to ${studentIds.length} students`,
      count: studentIds.length,
    })
  } catch (error) {
    console.error("[v0] Error in send-reminder:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
