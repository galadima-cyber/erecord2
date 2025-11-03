"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { DashboardNav } from "@/components/dashboard-nav"
import { useAuth } from "@/lib/auth-context"
import { getSupabaseClient } from "@/app/lib/superbase/superbase/client"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useToast } from "@/hooks/use-toast"
import { Toaster } from "@/components/ui/toaster"
import { format } from "date-fns"
import { MessageSquare, Star } from "lucide-react"

interface Feedback {
  id: string
  student_id: string
  subject: string
  message: string
  category: string
  rating: number
  status: string
  admin_response: string
  created_at: string
}

export default function FeedbackManagementPage() {
  const router = useRouter()
  const { user, isLoading } = useAuth()
  const { toast } = useToast()
  const [feedbacks, setFeedbacks] = useState<Feedback[]>([])
  const [dataLoading, setDataLoading] = useState(true)
  const [selectedFeedback, setSelectedFeedback] = useState<Feedback | null>(null)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [response, setResponse] = useState("")
  const [isSaving, setSaving] = useState(false)
  const [filterStatus, setFilterStatus] = useState<string>("all")

  useEffect(() => {
    if (!isLoading && !user) {
      router.push("/")
    }
  }, [user, isLoading, router])

  useEffect(() => {
    if (user) {
      loadFeedbacks()
    }
  }, [user])

  const loadFeedbacks = async () => {
    const supabase = getSupabaseClient()
    setDataLoading(true)

    try {
      let query = supabase.from("feedback").select("*").order("created_at", { ascending: false })

      if (filterStatus !== "all") {
        query = query.eq("status", filterStatus)
      }

      const { data, error } = await query

      if (error) {
        console.error("[v0] Error loading feedbacks:", error)
      } else {
        setFeedbacks(data || [])
      }
    } catch (error) {
      console.error("[v0] Error in loadFeedbacks:", error)
    } finally {
      setDataLoading(false)
    }
  }

  const handleRespondToFeedback = async () => {
    if (!selectedFeedback || !response.trim()) {
      toast({
        title: "Error",
        description: "Please enter a response",
        variant: "destructive",
      })
      return
    }

    setSaving(true)

    try {
      const supabase = getSupabaseClient()

      const { error } = await supabase
        .from("feedback")
        .update({
          admin_response: response,
          status: "resolved",
          responded_by: user?.id,
          responded_at: new Date().toISOString(),
        })
        .eq("id", selectedFeedback.id)

      if (error) {
        throw new Error("Failed to respond to feedback")
      }

      // Create notification for student
      await supabase.from("notifications").insert({
        user_id: selectedFeedback.student_id,
        title: "Feedback Response",
        message: `Your feedback has been reviewed. Admin response: ${response.substring(0, 100)}...`,
        type: "info",
        category: "feedback",
      })

      toast({
        title: "Success",
        description: "Response sent to student",
        variant: "default",
      })

      setIsDialogOpen(false)
      setResponse("")
      loadFeedbacks()
    } catch (error) {
      console.error("[v0] Error responding to feedback:", error)
      toast({
        title: "Error",
        description: "Failed to send response",
        variant: "destructive",
      })
    } finally {
      setSaving(false)
    }
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "pending":
        return <Badge className="bg-yellow-500/10 text-yellow-700">Pending</Badge>
      case "reviewed":
        return <Badge className="bg-blue-500/10 text-blue-700">Reviewed</Badge>
      case "resolved":
        return <Badge className="bg-green-500/10 text-green-700">Resolved</Badge>
      case "closed":
        return <Badge className="bg-gray-500/10 text-gray-700">Closed</Badge>
      default:
        return <Badge>{status}</Badge>
    }
  }

  const getCategoryBadge = (category: string) => {
    const colors: Record<string, string> = {
      technical: "bg-red-500/10 text-red-700",
      session: "bg-blue-500/10 text-blue-700",
      lecturer: "bg-purple-500/10 text-purple-700",
      system: "bg-orange-500/10 text-orange-700",
      suggestion: "bg-green-500/10 text-green-700",
      complaint: "bg-red-500/10 text-red-700",
    }
    return <Badge className={colors[category] || ""}>{category}</Badge>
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
      <DashboardNav userRole="admin" />

      <main className="flex-1 overflow-auto">
        <div className="p-8 space-y-8">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Feedback Management</h1>
            <p className="text-muted-foreground mt-2">Review and respond to student feedback</p>
          </div>

          {/* Filter */}
          <div className="flex gap-4">
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="w-40 bg-input border-border">
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Feedback</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="reviewed">Reviewed</SelectItem>
                <SelectItem value="resolved">Resolved</SelectItem>
                <SelectItem value="closed">Closed</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Feedback Table */}
          <Card className="border-border">
            <CardHeader>
              <CardTitle>Student Feedback</CardTitle>
              <CardDescription>Total: {feedbacks.length} feedback items</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Subject</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>Rating</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {feedbacks.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center py-8">
                          No feedback found
                        </TableCell>
                      </TableRow>
                    ) : (
                      feedbacks.map((feedback) => (
                        <TableRow key={feedback.id}>
                          <TableCell className="font-medium">{feedback.subject}</TableCell>
                          <TableCell>{getCategoryBadge(feedback.category)}</TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1">
                              {feedback.rating && (
                                <>
                                  {Array.from({ length: feedback.rating }).map((_, i) => (
                                    <Star key={i} className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                                  ))}
                                </>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>{getStatusBadge(feedback.status)}</TableCell>
                          <TableCell className="text-sm">
                            {format(new Date(feedback.created_at), "MMM dd, yyyy")}
                          </TableCell>
                          <TableCell>
                            <Dialog
                              open={isDialogOpen && selectedFeedback?.id === feedback.id}
                              onOpenChange={setIsDialogOpen}
                            >
                              <DialogTrigger asChild>
                                <Button size="sm" variant="ghost" onClick={() => setSelectedFeedback(feedback)}>
                                  <MessageSquare className="w-4 h-4" />
                                </Button>
                              </DialogTrigger>
                              <DialogContent className="max-w-2xl">
                                <DialogHeader>
                                  <DialogTitle>Feedback Details</DialogTitle>
                                  <DialogDescription>{feedback.subject}</DialogDescription>
                                </DialogHeader>
                                {selectedFeedback && (
                                  <div className="space-y-4">
                                    <div>
                                      <Label className="text-sm font-medium">Student Message</Label>
                                      <p className="text-sm text-muted-foreground mt-2 p-3 bg-muted rounded">
                                        {selectedFeedback.message}
                                      </p>
                                    </div>

                                    {selectedFeedback.admin_response && (
                                      <div>
                                        <Label className="text-sm font-medium">Admin Response</Label>
                                        <p className="text-sm text-muted-foreground mt-2 p-3 bg-muted rounded">
                                          {selectedFeedback.admin_response}
                                        </p>
                                      </div>
                                    )}

                                    {selectedFeedback.status === "pending" && (
                                      <div className="space-y-2">
                                        <Label htmlFor="response">Your Response</Label>
                                        <Textarea
                                          id="response"
                                          placeholder="Enter your response to this feedback..."
                                          value={response}
                                          onChange={(e) => setResponse(e.target.value)}
                                          className="bg-input border-border"
                                          rows={4}
                                        />
                                        <Button
                                          onClick={handleRespondToFeedback}
                                          disabled={isSaving}
                                          className="w-full"
                                        >
                                          {isSaving ? "Sending..." : "Send Response"}
                                        </Button>
                                      </div>
                                    )}
                                  </div>
                                )}
                              </DialogContent>
                            </Dialog>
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
