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

    // Check if user is admin
    const { data: userData } = await supabase.from("users").select("role").eq("id", user.id).single()

    if (userData?.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { userId, action, data } = await request.json()

    if (!userId || !action) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 })
    }

    let result

    switch (action) {
      case "update_role":
        // Update user role
        const { error: updateError } = await supabase.from("users").update({ role: data.role }).eq("id", userId)

        if (updateError) {
          return NextResponse.json({ error: "Failed to update role" }, { status: 500 })
        }

        result = { success: true, message: "User role updated" }
        break

      case "toggle_active":
        // Toggle user active status
        const { error: toggleError } = await supabase
          .from("users")
          .update({ is_active: data.is_active })
          .eq("id", userId)

        if (toggleError) {
          return NextResponse.json({ error: "Failed to toggle user status" }, { status: 500 })
        }

        result = { success: true, message: "User status updated" }
        break

      case "update_profile":
        // Update user profile
        const { error: profileError } = await supabase
          .from("users")
          .update({
            full_name: data.full_name,
            department: data.department,
            phone: data.phone,
          })
          .eq("id", userId)

        if (profileError) {
          return NextResponse.json({ error: "Failed to update profile" }, { status: 500 })
        }

        result = { success: true, message: "User profile updated" }
        break

      case "reset_password":
        // Trigger password reset email
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(data.email)

        if (resetError) {
          return NextResponse.json({ error: "Failed to send reset email" }, { status: 500 })
        }

        result = { success: true, message: "Password reset email sent" }
        break

      default:
        return NextResponse.json({ error: "Invalid action" }, { status: 400 })
    }

    // Log the action
    await supabase.from("audit_logs").insert({
      user_id: user.id,
      action: `user_${action}`,
      entity_type: "user",
      entity_id: userId,
      new_values: data,
      ip_address: request.headers.get("x-forwarded-for") || "unknown",
      user_agent: request.headers.get("user-agent"),
    })

    return NextResponse.json(result)
  } catch (error) {
    console.error("[v0] Error managing user:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
