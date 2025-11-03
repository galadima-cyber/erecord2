import { type NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@supabase/ssr"
import { cookies } from "next/headers"

interface NotificationPreferences {
  email_reminders: boolean
  in_app_notifications: boolean
  session_reminders: boolean
  attendance_alerts: boolean
  announcements: boolean
  feedback_responses: boolean
  reminder_minutes_before: number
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

    // Get user preferences from metadata
    const { data: userData } = await supabase.from("users").select("*").eq("id", user.id).single()

    const preferences: NotificationPreferences = userData?.notification_preferences || {
      email_reminders: true,
      in_app_notifications: true,
      session_reminders: true,
      attendance_alerts: true,
      announcements: true,
      feedback_responses: true,
      reminder_minutes_before: 30,
    }

    return NextResponse.json(preferences)
  } catch (error) {
    console.error("[v0] Error fetching preferences:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function PUT(request: NextRequest) {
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

    const preferences = (await request.json()) as NotificationPreferences

    // Update user preferences
    const { error } = await supabase.from("users").update({ notification_preferences: preferences }).eq("id", user.id)

    if (error) {
      console.error("[v0] Error updating preferences:", error)
      return NextResponse.json({ error: "Failed to update preferences" }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      message: "Preferences updated successfully",
    })
  } catch (error) {
    console.error("[v0] Error in preferences PUT:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
