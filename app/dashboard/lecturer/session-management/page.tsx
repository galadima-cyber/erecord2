"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { DashboardNav } from "@/components/dashboard-nav"
import { useAuth } from "@/lib/auth-context"
import { getSupabaseClient } from "@/app/lib/superbase/superbase/client"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { useToast } from "@/hooks/use-toast"
import { Toaster } from "@/components/ui/toaster"
import { format } from "date-fns"
import { Clock, MapPin, Edit2, StopCircle } from "lucide-react"

interface Session {
  id: string
  course_name: string
  course_code: string
  session_date: string
  start_time: string
  end_time: string
  venue_name: string
  status: string
  geofence_radius: number
  allow_late_checkin: boolean
  late_threshold_minutes: number
}

export default function SessionManagementPage() {
  const router = useRouter()
  const { user, isLoading } = useAuth()
  const { toast } = useToast()
  const [sessions, setSessions] = useState<Session[]>([])
  const [dataLoading, setDataLoading] = useState(true)
  const [editingSession, setEditingSession] = useState<Session | null>(null)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [isSaving, setSaving] = useState(false)

  useEffect(() => {
    if (!isLoading && !user) {
      router.push("/")
    }
  }, [user, isLoading, router])

  useEffect(() => {
    if (user) {
      loadSessions()
    }
  }, [user])

  const loadSessions = async () => {
    const supabase = getSupabaseClient()
    setDataLoading(true)

    try {
      const { data, error } = await supabase
        .from("attendance_sessions")
        .select("*")
        .eq("lecturer_id", user?.id)
        .order("session_date", { ascending: false })

      if (error) {
        console.error("[v0] Error loading sessions:", error)
      } else {
        setSessions(data || [])
      }
    } catch (error) {
      console.error("[v0] Error in loadSessions:", error)
    } finally {
      setDataLoading(false)
    }
  }

  const handleEndSession = async (sessionId: string) => {
    if (!confirm("Are you sure you want to end this session? Unrecorded students will be marked absent.")) {
      return
    }

    setSaving(true)

    try {
      const response = await fetch("/api/lecturer/sessions/manage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId,
          action: "end_session",
        }),
      })

      if (!response.ok) {
        throw new Error("Failed to end session")
      }

      toast({
        title: "Success",
        description: "Session ended successfully",
        variant: "default",
      })

      loadSessions()
    } catch (error) {
      console.error("[v0] Error ending session:", error)
      toast({
        title: "Error",
        description: "Failed to end session",
        variant: "destructive",
      })
    } finally {
      setSaving(false)
    }
  }

  const handleUpdateRules = async () => {
    if (!editingSession) return

    setSaving(true)

    try {
      const response = await fetch("/api/lecturer/sessions/manage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: editingSession.id,
          action: "update_rules",
          data: {
            allow_late_checkin: editingSession.allow_late_checkin,
            late_threshold_minutes: editingSession.late_threshold_minutes,
            geofence_radius: editingSession.geofence_radius,
          },
        }),
      })

      if (!response.ok) {
        throw new Error("Failed to update rules")
      }

      toast({
        title: "Success",
        description: "Attendance rules updated",
        variant: "default",
      })

      setIsDialogOpen(false)
      loadSessions()
    } catch (error) {
      console.error("[v0] Error updating rules:", error)
      toast({
        title: "Error",
        description: "Failed to update rules",
        variant: "destructive",
      })
    } finally {
      setSaving(false)
    }
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "active":
        return <Badge className="bg-green-500/10 text-green-700">Active</Badge>
      case "scheduled":
        return <Badge className="bg-blue-500/10 text-blue-700">Scheduled</Badge>
      case "completed":
        return <Badge className="bg-gray-500/10 text-gray-700">Completed</Badge>
      case "cancelled":
        return <Badge className="bg-red-500/10 text-red-700">Cancelled</Badge>
      default:
        return <Badge>{status}</Badge>
    }
  }

  if (isLoading || dataLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p className="text-muted-foreground">Loading...</p>
      </div>
    )
  }

  return (
    <div className="flex h-screen bg-background">
      <DashboardNav userRole="lecturer" />

      <main className="flex-1 overflow-auto">
        <div className="p-8 space-y-8">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Session Management</h1>
            <p className="text-muted-foreground mt-2">Manage your attendance sessions and rules</p>
          </div>

          <Card className="border-border">
            <CardHeader>
              <CardTitle>Your Sessions</CardTitle>
              <CardDescription>View and manage all your attendance sessions</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Course</TableHead>
                      <TableHead>Date & Time</TableHead>
                      <TableHead>Venue</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Geofence</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sessions.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center py-8">
                          No sessions found
                        </TableCell>
                      </TableRow>
                    ) : (
                      sessions.map((session) => (
                        <TableRow key={session.id}>
                          <TableCell>
                            <div>
                              <p className="font-medium">{session.course_code}</p>
                              <p className="text-sm text-muted-foreground">{session.course_name}</p>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <Clock className="w-4 h-4 text-muted-foreground" />
                              <div>
                                <p className="text-sm">{format(new Date(session.session_date), "MMM dd, yyyy")}</p>
                                <p className="text-xs text-muted-foreground">
                                  {session.start_time} - {session.end_time}
                                </p>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <MapPin className="w-4 h-4 text-muted-foreground" />
                              <span className="text-sm">{session.venue_name}</span>
                            </div>
                          </TableCell>
                          <TableCell>{getStatusBadge(session.status)}</TableCell>
                          <TableCell>
                            <span className="text-sm">{session.geofence_radius}m</span>
                          </TableCell>
                          <TableCell>
                            <div className="flex gap-2">
                              <Dialog
                                open={isDialogOpen && editingSession?.id === session.id}
                                onOpenChange={setIsDialogOpen}
                              >
                                <DialogTrigger asChild>
                                  <Button size="sm" variant="ghost" onClick={() => setEditingSession(session)}>
                                    <Edit2 className="w-4 h-4" />
                                  </Button>
                                </DialogTrigger>
                                <DialogContent>
                                  <DialogHeader>
                                    <DialogTitle>Edit Attendance Rules</DialogTitle>
                                    <DialogDescription>
                                      Configure attendance verification rules for this session
                                    </DialogDescription>
                                  </DialogHeader>
                                  {editingSession && (
                                    <div className="space-y-4">
                                      <div className="space-y-2">
                                        <Label htmlFor="geofence">Geofence Radius (meters)</Label>
                                        <Input
                                          id="geofence"
                                          type="number"
                                          value={editingSession.geofence_radius}
                                          onChange={(e) =>
                                            setEditingSession({
                                              ...editingSession,
                                              geofence_radius: Number.parseInt(e.target.value),
                                            })
                                          }
                                          className="bg-input border-border"
                                        />
                                      </div>

                                      <div className="flex items-center justify-between">
                                        <Label htmlFor="late-checkin">Allow Late Check-in</Label>
                                        <Switch
                                          id="late-checkin"
                                          checked={editingSession.allow_late_checkin}
                                          onCheckedChange={(checked) =>
                                            setEditingSession({
                                              ...editingSession,
                                              allow_late_checkin: checked,
                                            })
                                          }
                                        />
                                      </div>

                                      {editingSession.allow_late_checkin && (
                                        <div className="space-y-2">
                                          <Label htmlFor="late-threshold">Late Threshold (minutes)</Label>
                                          <Input
                                            id="late-threshold"
                                            type="number"
                                            value={editingSession.late_threshold_minutes}
                                            onChange={(e) =>
                                              setEditingSession({
                                                ...editingSession,
                                                late_threshold_minutes: Number.parseInt(e.target.value),
                                              })
                                            }
                                            className="bg-input border-border"
                                          />
                                        </div>
                                      )}

                                      <Button onClick={handleUpdateRules} disabled={isSaving} className="w-full">
                                        {isSaving ? "Saving..." : "Save Rules"}
                                      </Button>
                                    </div>
                                  )}
                                </DialogContent>
                              </Dialog>

                              {session.status === "active" && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="text-destructive hover:bg-destructive/10"
                                  onClick={() => handleEndSession(session.id)}
                                  disabled={isSaving}
                                >
                                  <StopCircle className="w-4 h-4" />
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
      <Toaster />
    </div>
  )
}
