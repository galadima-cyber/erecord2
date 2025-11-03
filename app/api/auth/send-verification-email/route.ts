import { type NextRequest, NextResponse } from "next/server"
import { sendVerificationEmail } from "@/app/lib/email-service"
import { createServerClient } from "@supabase/ssr"
import { cookies } from "next/headers"

export async function POST(request: NextRequest) {
  try {
    const { email, verificationLink } = await request.json()

    if (!email || !verificationLink) {
      return NextResponse.json({ error: "Email and verification link are required" }, { status: 400 })
    }

    const result = await sendVerificationEmail(email, verificationLink)

    // Best-effort log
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
            setAll() {},
          },
        },
      )
      await supabase.from("notification_logs").insert({
        recipient_email: email,
        type: "verification",
        status: "success",
        context: { verification_link: verificationLink },
      })
    } catch {}

    return NextResponse.json({ success: true, messageId: result.id }, { status: 200 })
  } catch (error) {
    console.error("[v0] Send verification email error:", error)
    // Best-effort log failure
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
            setAll() {},
          },
        },
      )
      const body = await request.clone().json().catch(() => ({}))
      await supabase.from("notification_logs").insert({
        recipient_email: body?.email,
        type: "verification",
        status: "failure",
        error: String(error),
        context: { verification_link: body?.verificationLink },
      })
    } catch {}
    return NextResponse.json({ error: "Failed to send verification email" }, { status: 500 })
  }
}
