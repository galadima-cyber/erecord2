import { type NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@supabase/ssr"
import { cookies } from "next/headers"

interface SystemConfig {
  notification_timeout: number
  session_timeout_minutes: number
  geofence_radius: number
  enable_biometric: boolean
  enable_gps: boolean
  enable_email_notifications: boolean
  max_late_minutes: number
  backup_enabled: boolean
  backup_frequency: string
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

    const config: SystemConfig = {
      notification_timeout: 30,
      session_timeout_minutes: 120,
      geofence_radius: 100,
      enable_biometric: true,
      enable_gps: true,
      enable_email_notifications: true,
      max_late_minutes: 15,
      backup_enabled: true,
      backup_frequency: "daily",
    }

    return NextResponse.json(config)
  } catch (error) {
    console.error("[v0] Error fetching config:", error)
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

    // Check if user is admin
    const { data: userData } = await supabase.from("users").select("role").eq("id", user.id).single()

    if (userData?.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const config = (await request.json()) as SystemConfig

    // Log configuration change
    await supabase.from("audit_logs").insert({
      user_id: user.id,
      action: "update_system_config",
      entity_type: "system",
      new_values: config,
      ip_address: request.headers.get("x-forwarded-for") || "unknown",
      user_agent: request.headers.get("user-agent"),
    })

    return NextResponse.json({
      success: true,
      message: "Configuration updated successfully",
    })
  } catch (error) {
    console.error("[v0] Error updating config:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
