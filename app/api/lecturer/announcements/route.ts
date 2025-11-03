import { type NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@supabase/ssr"
import { cookies } from "next/headers"

interface StudentRecord {
  id: string
}

interface EnrollmentRecord {
  student_id: string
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
      title,
      message,
      courseId,
      sessionId,
      type = "general",
      targetAudience = "all",
    } = (await request.json()) as {
      title: string
      message: string
      courseId?: string
      sessionId?: string
      type?: string
      targetAudience?: string
    }

    if (!title || !message) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 })
    }

    // Create announcement
    const { data: announcement, error: insertError } = await supabase
      .from("announcements")
      .insert({
        lecturer_id: user.id,
        course_id: courseId,
        session_id: sessionId,
        title,
        message,
        type,
        target_audience: targetAudience,
        is_published: true,
      })
      .select()
      .single()

    if (insertError) {
      console.error("[v0] Error creating announcement:", insertError)
      return NextResponse.json({ error: "Failed to create announcement" }, { status: 500 })
    }

    // Send notifications to target audience
    let studentIds: string[] = []

    if (targetAudience === "all") {
      // Get all students
      const { data: students } = await supabase.from("users").select("id").eq("role", "student")
      studentIds = (students as StudentRecord[] | null)?.map((s) => s.id) || []
    } else if (targetAudience === "course" && courseId) {
      // Get students enrolled in course
      const { data: enrollments } = await supabase
        .from("course_enrollments")
        .select("student_id")
        .eq("course_id", courseId)
      studentIds = (enrollments as EnrollmentRecord[] | null)?.map((e) => e.student_id) || []
    } else if (targetAudience === "session" && sessionId) {
      // Get students enrolled in session
      const { data: enrollments } = await supabase
        .from("course_enrollments")
        .select("student_id")
        .eq("session_id", sessionId)
      studentIds = (enrollments as EnrollmentRecord[] | null)?.map((e) => e.student_id) || []
    }

    // Create notifications for each student
    if (studentIds.length > 0) {
      const notifications = studentIds.map((studentId: string) => ({
        user_id: studentId,
        title: `Announcement: ${title}`,
        message,
        type: "announcement",
        category: "announcement",
        related_session_id: sessionId,
        priority: type === "urgent" ? "high" : "normal",
      }))

      await supabase.from("notifications").insert(notifications)
    }

    return NextResponse.json({
      success: true,
      message: "Announcement created and sent",
      announcement,
      notificationsSent: studentIds.length,
    })
  } catch (error) {
    console.error("[v0] Error in announcements:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function GET(request: NextRequest) {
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

    const { searchParams } = new URL(request.url)
    const courseId = searchParams.get("courseId")
    const sessionId = searchParams.get("sessionId")

    let query = supabase.from("announcements").select("*").eq("lecturer_id", user.id)

    if (courseId) {
      query = query.eq("course_id", courseId)
    }
    if (sessionId) {
      query = query.eq("session_id", sessionId)
    }

    const { data, error } = await query.order("created_at", { ascending: false })

    if (error) {
      return NextResponse.json({ error: "Failed to fetch announcements" }, { status: 500 })
    }

    return NextResponse.json(data)
  } catch (error) {
    console.error("[v0] Error fetching announcements:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
