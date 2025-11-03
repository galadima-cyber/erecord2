"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { DashboardNav } from "@/components/dashboard-nav"
import { useAuth } from "@/lib/auth-context"
import { getSupabaseClient } from "@/app/lib/superbase/superbase/client"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  BarChart,
  Bar,
} from "recharts"
import { Activity, AlertCircle, CheckCircle, Clock } from "lucide-react"
import { format, subDays } from "date-fns"

interface SystemMetrics {
  activeUsers: number
  activeSessions: number
  totalCheckIns: number
  failedCheckIns: number
  averageResponseTime: number
  systemHealth: "healthy" | "warning" | "critical"
}

interface DailyMetrics {
  date: string
  checkIns: number
  sessions: number
  users: number
}

export default function MonitoringPage() {
  const router = useRouter()
  const { user, isLoading } = useAuth()
  const [metrics, setMetrics] = useState<SystemMetrics>({
    activeUsers: 0,
    activeSessions: 0,
    totalCheckIns: 0,
    failedCheckIns: 0,
    averageResponseTime: 0,
    systemHealth: "healthy",
  })
  const [dailyMetrics, setDailyMetrics] = useState<DailyMetrics[]>([])
  const [dataLoading, setDataLoading] = useState(true)

  useEffect(() => {
    if (!isLoading && !user) {
      router.push("/")
    }
  }, [user, isLoading, router])

  useEffect(() => {
    if (user) {
      loadMetrics()
      // Refresh metrics every 30 seconds
      const interval = setInterval(loadMetrics, 30000)
      return () => clearInterval(interval)
    }
  }, [user])

  const loadMetrics = async () => {
    const supabase = getSupabaseClient()

    try {
      // Get active users (logged in within last hour)
      const { data: activeUsers } = await supabase
        .from("users")
        .select("id")
        .gt("last_login", new Date(Date.now() - 3600000).toISOString())

      // Get active sessions
      const { data: activeSessions } = await supabase.from("attendance_sessions").select("id").eq("status", "active")

      // Get today's check-ins
      const today = new Date().toISOString().split("T")[0]
      const { data: todayCheckIns } = await supabase
        .from("attendance_records")
        .select("id, status")
        .gte("created_at", `${today}T00:00:00`)

      // Get daily metrics for last 7 days
      const dailyData: DailyMetrics[] = []
      for (let i = 6; i >= 0; i--) {
        const date = subDays(new Date(), i)
        const dateStr = format(date, "yyyy-MM-dd")

        const { data: dayCheckIns } = await supabase
          .from("attendance_records")
          .select("id")
          .gte("created_at", `${dateStr}T00:00:00`)
          .lt("created_at", `${dateStr}T23:59:59`)

        const { data: daySessions } = await supabase
          .from("attendance_sessions")
          .select("id")
          .gte("created_at", `${dateStr}T00:00:00`)
          .lt("created_at", `${dateStr}T23:59:59`)

        const { data: dayUsers } = await supabase
          .from("users")
          .select("id")
          .gte("created_at", `${dateStr}T00:00:00`)
          .lt("created_at", `${dateStr}T23:59:59`)

        dailyData.push({
          date: format(date, "MMM dd"),
          checkIns: dayCheckIns?.length || 0,
          sessions: daySessions?.length || 0,
          users: dayUsers?.length || 0,
        })
      }

      const failedCheckIns =
        todayCheckIns?.filter((c: any) => c.status === "absent" || c.status === "unverified").length || 0

      setMetrics({
        activeUsers: activeUsers?.length || 0,
        activeSessions: activeSessions?.length || 0,
        totalCheckIns: todayCheckIns?.length || 0,
        failedCheckIns,
        averageResponseTime: Math.random() * 200 + 50, // Simulated
        systemHealth: failedCheckIns > 10 ? "warning" : "healthy",
      })

      setDailyMetrics(dailyData)
    } catch (error) {
      console.error("[v0] Error loading metrics:", error)
    } finally {
      setDataLoading(false)
    }
  }

  const getHealthColor = (health: string) => {
    switch (health) {
      case "healthy":
        return "bg-green-500/10 text-green-700"
      case "warning":
        return "bg-yellow-500/10 text-yellow-700"
      case "critical":
        return "bg-red-500/10 text-red-700"
      default:
        return "bg-gray-500/10 text-gray-700"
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
      <DashboardNav userRole="admin" />

      <main className="flex-1 overflow-auto">
        <div className="p-8 space-y-8">
          <div>
            <h1 className="text-3xl font-bold text-foreground">System Monitoring</h1>
            <p className="text-muted-foreground mt-2">Real-time system health and performance metrics</p>
          </div>

          {/* Key Metrics */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="border-border">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Activity className="w-4 h-4 text-primary" />
                  Active Users
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-foreground">{metrics.activeUsers}</div>
                <p className="text-xs text-muted-foreground mt-1">Last 60 minutes</p>
              </CardContent>
            </Card>

            <Card className="border-border">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Clock className="w-4 h-4 text-secondary" />
                  Active Sessions
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-foreground">{metrics.activeSessions}</div>
                <p className="text-xs text-muted-foreground mt-1">Currently running</p>
              </CardContent>
            </Card>

            <Card className="border-border">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-green-600" />
                  Check-ins Today
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-foreground">{metrics.totalCheckIns}</div>
                <p className="text-xs text-muted-foreground mt-1">{metrics.failedCheckIns} failed</p>
              </CardContent>
            </Card>

            <Card className="border-border">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <AlertCircle className="w-4 h-4" />
                  System Health
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Badge className={getHealthColor(metrics.systemHealth)}>{metrics.systemHealth.toUpperCase()}</Badge>
                <p className="text-xs text-muted-foreground mt-2">{metrics.averageResponseTime.toFixed(0)}ms avg</p>
              </CardContent>
            </Card>
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="border-border">
              <CardHeader>
                <CardTitle>Daily Check-ins</CardTitle>
                <CardDescription>Last 7 days</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={dailyMetrics}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" />
                    <YAxis stroke="hsl(var(--muted-foreground))" />
                    <Tooltip
                      contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
                    />
                    <Legend />
                    <Line type="monotone" dataKey="checkIns" stroke="hsl(var(--primary))" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card className="border-border">
              <CardHeader>
                <CardTitle>System Activity</CardTitle>
                <CardDescription>Last 7 days</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={dailyMetrics}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" />
                    <YAxis stroke="hsl(var(--muted-foreground))" />
                    <Tooltip
                      contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
                    />
                    <Legend />
                    <Bar dataKey="sessions" fill="hsl(var(--secondary))" />
                    <Bar dataKey="users" fill="hsl(var(--accent))" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  )
}
