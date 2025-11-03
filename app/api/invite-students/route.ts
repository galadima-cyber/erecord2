import { type NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@supabase/ssr"
import { cookies } from "next/headers"
import { sendInvitationEmail } from "@/app/lib/email-service"

interface InvitationResult {
  email: string
  status: "enrolled" | "invited" | "error"
  message: string
  userId?: string
}

interface Student {
  email: string
  full_name: string
  student_id?: string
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
            try {
              cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options))
            } catch {
              // The `setAll` method was called from a Server Component.
              // This can be ignored if you have middleware refreshing
              // user sessions.
            }
          },
        },
      },
    )

    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession()

    if (sessionError || !session?.user) {
      console.error("[v0] Auth error: Auth session missing!")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { courseId, students } = (await request.json()) as { courseId: string; students: Student[] }

    if (!courseId || !students || !Array.isArray(students)) {
      return NextResponse.json({ error: "Invalid request data" }, { status: 400 })
    }

    const results: InvitationResult[] = []

    // Fetch course name and lecturer info upfront
    const { data: courseData } = await supabase
      .from("courses")
      .select("id, name")
      .eq("id", courseId)
      .single()

    const { data: lecturerData } = await supabase
      .from("users")
      .select("id, full_name")
      .eq("id", session.user.id)
      .single()

    for (const student of students) {
      try {
        // Check if user already exists
        const { data: existingUser } = await supabase
          .from("users")
          .select("id, email")
          .eq("email", student.email)
          .single()

        if (existingUser) {
          // User exists, link them to the course (persistent membership)
          const { error: enrollError } = await supabase.from("course_students").insert({
            student_id: existingUser.id,
            course_id: courseId,
            added_at: new Date().toISOString(),
          })

          if (enrollError) {
            results.push({
              email: student.email,
              status: "error",
              message: "Failed to enroll user",
            })
          } else {
            results.push({
              email: student.email,
              status: "enrolled",
              message: "User already exists and has been enrolled",
              userId: existingUser.id,
            })
          }
        } else {
          // User doesn't exist, send invitation email
          const appUrl = process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin
          const inviteLink = `${appUrl}/invite/${encodeURIComponent(courseId)}?email=${encodeURIComponent(student.email)}`

          try {
            // FIX: Correct parameter order and include lecturer & course details
            await sendInvitationEmail(
              student.email,
              courseData?.name || "Course Enrollment",
              lecturerData?.full_name || "Lecturer",
              inviteLink
            )

            // Store invitation in database
            const { error: inviteError } = await supabase.from("invitations").insert({
              email: student.email,
              course_id: courseId,
              invited_by: session.user.id,
              invited_at: new Date().toISOString(),
              expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
            })

            if (inviteError) {
              results.push({
                email: student.email,
                status: "error",
                message: "Failed to store invitation",
              })
            } else {
              // Log success in notification_logs (if table exists)
              try {
                await supabase.from("notification_logs").insert({
                  recipient_email: student.email,
                  type: "invitation",
                  status: "success",
                  context: { course_id: courseId, course_name: courseData?.name, invited_by: session.user.id },
                })
              } catch {
                // ignore if table missing
              }
              results.push({
                email: student.email,
                status: "invited",
                message: "Invitation email sent successfully",
              })
            }
          } catch (emailError) {
            console.error("[v0] Email sending error:", emailError)
            // Log failure in notification_logs (best-effort)
            try {
              await supabase.from("notification_logs").insert({
                recipient_email: student.email,
                type: "invitation",
                status: "failure",
                error: String(emailError),
                context: { course_id: courseId, course_name: courseData?.name, invited_by: session.user.id },
              })
            } catch {}
            results.push({
              email: student.email,
              status: "error",
              message: `Failed to send invitation email: ${emailError instanceof Error ? emailError.message : String(emailError)}`,
            })
          }
        }
      } catch (error) {
        console.error("[v0] Student processing error:", error)
        results.push({
          email: student.email,
          status: "error",
          message: "An error occurred while processing this student",
        })
      }
    }

    // Calculate summary
    const summary = {
      total: results.length,
      enrolled: results.filter((r) => r.status === "enrolled").length,
      invited: results.filter((r) => r.status === "invited").length,
      errors: results.filter((r) => r.status === "error").length,
    }

    return NextResponse.json({ results, summary }, { status: 200 })
  } catch (error) {
    console.error("[v0] Invite students error:", error)
    return NextResponse.json({ error: "Failed to process invitations" }, { status: 500 })
  }
}
