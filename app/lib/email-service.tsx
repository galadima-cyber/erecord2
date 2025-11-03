import { Resend } from "resend"

// FIX: Lazy initialize Resend to avoid crashing when RESEND_API_KEY is missing
function getResend(): Resend | null {
  const apiKey = process.env.RESEND_API_KEY
  if (!apiKey) return null
  return new Resend(apiKey)
}

interface EmailResponse {
  id: string
}

export async function sendVerificationEmail(email: string, verificationLink: string): Promise<EmailResponse> {
  try {
    const resend = getResend()
    if (!resend) {
      throw new Error("Email service not configured (RESEND_API_KEY missing)")
    }
    const response = await resend.emails.send({
      from: process.env.FROM_EMAIL || "noreply@erecord.timeless",
      to: email,
      subject: "Verify your eRecord Timeless account",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #1e40af;">Welcome to eRecord Timeless</h2>
          <p>Thank you for signing up! Please verify your email address to complete your registration.</p>
          <p>
            <a href="${verificationLink}" style="display: inline-block; padding: 12px 24px; background-color: #1e40af; color: white; text-decoration: none; border-radius: 6px; margin: 20px 0;">
              Verify Email Address
            </a>
          </p>
          <p style="color: #666; font-size: 14px;">
            If you didn't create this account, you can safely ignore this email.
          </p>
          <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
          <p style="color: #999; font-size: 12px;">© 2025 eRecord Timeless. All rights reserved.</p>
        </div>
      `,
    })

    return { id: response.id }
  } catch (error) {
    console.error("[v0] Failed to send verification email:", error)
    const msg = error instanceof Error ? error.message : String(error)
    throw new Error(`Failed to send verification email: ${msg}`)
  }
}

export async function sendInvitationEmail(
  email: string,
  courseName: string,
  lecturerName: string,
  invitationLink: string,
): Promise<EmailResponse> {
  try {
    const resend = getResend()
    if (!resend) {
      throw new Error("Email service not configured (RESEND_API_KEY missing)")
    }
    const response = await resend.emails.send({
      from: process.env.FROM_EMAIL || "noreply@erecord.timeless",
      to: email,
      subject: `You've been invited to ${courseName}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #1e40af;">Course Invitation</h2>
          <p>You have been invited to join <strong>${courseName}</strong> by ${lecturerName}.</p>
          <p>Click the button below to accept the invitation and enroll in the course.</p>
          <p>
            <a href="${invitationLink}" style="display: inline-block; padding: 12px 24px; background-color: #10b981; color: white; text-decoration: none; border-radius: 6px; margin: 20px 0;">
              Accept Invitation
            </a>
          </p>
          <p style="color: #666; font-size: 14px;">
            If you didn't expect this invitation, you can safely ignore this email.
          </p>
          <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
          <p style="color: #999; font-size: 12px;">© 2025 eRecord Timeless. All rights reserved.</p>
        </div>
      `,
    })

    return { id: response.id }
  } catch (error) {
    console.error("[v0] Failed to send invitation email:", error)
    const msg = error instanceof Error ? error.message : String(error)
    throw new Error(`Failed to send invitation email: ${msg}`)
  }
}

export async function sendSessionReminderEmail(
  email: string,
  sessionName: string,
  sessionTime: string,
): Promise<EmailResponse> {
  try {
    const resend = getResend()
    if (!resend) {
      throw new Error("Email service not configured (RESEND_API_KEY missing)")
    }
    const response = await resend.emails.send({
      from: process.env.FROM_EMAIL || "noreply@erecord.timeless",
      to: email,
      subject: `Reminder: ${sessionName} is starting soon`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #1e40af;">Session Reminder</h2>
          <p>This is a reminder that <strong>${sessionName}</strong> is starting at <strong>${sessionTime}</strong>.</p>
          <p>Please make sure you are ready to check in when the session begins.</p>
          <p style="color: #666; font-size: 14px; margin-top: 20px;">
            Log in to eRecord Timeless to check in for this session.
          </p>
          <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
          <p style="color: #999; font-size: 12px;">© 2025 eRecord Timeless. All rights reserved.</p>
        </div>
      `,
    })

    return { id: response.id }
  } catch (error) {
    console.error("[v0] Failed to send session reminder email:", error)
    const msg = error instanceof Error ? error.message : String(error)
    throw new Error(`Failed to send session reminder email: ${msg}`)
  }
}
