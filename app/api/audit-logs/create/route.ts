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

    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { action, entity_type, entity_id, old_values, new_values, metadata } = await request.json()

    // Get client IP
    const ip = request.headers.get("x-forwarded-for") || request.headers.get("x-real-ip") || "unknown"

    const { error } = await supabase.from("audit_logs").insert({
      user_id: user.id,
      action,
      entity_type,
      entity_id,
      old_values,
      new_values,
      ip_address: ip,
      user_agent: request.headers.get("user-agent"),
      metadata,
    })

    if (error) {
      console.error("[v0] Error creating audit log:", error)
      return NextResponse.json({ error: "Failed to create audit log" }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      message: "Audit log created",
    })
  } catch (error) {
    console.error("[v0] Error in audit-logs:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
