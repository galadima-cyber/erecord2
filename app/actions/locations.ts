"use server"

import { createServerClient } from "@supabase/ssr"
import { cookies } from "next/headers"
import { revalidateTag } from "next/cache"

export async function saveLocation(
  lecturerId: string,
  name: string,
  latitude: number,
  longitude: number,
  radius: number,
) {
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

    const { data, error } = await supabase
      .from("locations")
      .insert({
        lecturer_id: lecturerId,
        name: name.trim(),
        latitude,
        longitude,
        radius,
      })
      .select()
      .single()

    if (error) {
      console.error("[v0] Error saving location:", error)
      return { success: false, error: error.message }
    }

    // Revalidate the locations cache
    revalidateTag("locations")

    return { success: true, data }
  } catch (err) {
    console.error("[v0] Unexpected error saving location:", err)
    return { success: false, error: "Failed to save location" }
  }
}

export async function deleteLocation(locationId: string) {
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
              // Ignored
            }
          },
        },
      },
    )

    const { error } = await supabase.from("locations").delete().eq("id", locationId)

    if (error) {
      console.error("[v0] Error deleting location:", error)
      return { success: false, error: error.message }
    }

    revalidateTag("locations")
    return { success: true }
  } catch (err) {
    console.error("[v0] Unexpected error deleting location:", err)
    return { success: false, error: "Failed to delete location" }
  }
}
