"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { DashboardNav } from "@/components/dashboard-nav"
import { useAuth } from "@/lib/auth-context"
import { getSupabaseClient } from "@/app/lib/superbase/superbase/client"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useToast } from "@/hooks/use-toast"
import { Toaster } from "@/components/ui/toaster"
import { Settings, Bell, Lock, Database } from "lucide-react"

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

export default function SystemConfigPage() {
  const router = useRouter()
  const { user, isLoading } = useAuth()
  const { toast } = useToast()
  const [config, setConfig] = useState<SystemConfig>({
    notification_timeout: 30,
    session_timeout_minutes: 120,
    geofence_radius: 100,
    enable_biometric: true,
    enable_gps: true,
    enable_email_notifications: true,
    max_late_minutes: 15,
    backup_enabled: true,
    backup_frequency: "daily",
  })
  const [saving, setSaving] = useState(false)
  const [dataLoading, setDataLoading] = useState(true)

  useEffect(() => {
    if (!isLoading && !user) {
      router.push("/")
    }
  }, [user, isLoading, router])

  useEffect(() => {
    if (user) {
      loadConfig()
    }
  }, [user])

  const loadConfig = async () => {
    const supabase = getSupabaseClient()

    try {
      // Load from edge config or database
      const { data } = await supabase.from("system_config").select("*").single()

      if (data) {
        setConfig(data)
      }
    } catch (error) {
      console.error("[v0] Error loading config:", error)
    } finally {
      setDataLoading(false)
    }
  }

  const handleSaveConfig = async () => {
    setSaving(true)

    try {
      const response = await fetch("/api/system/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(config),
      })

      if (!response.ok) {
        throw new Error("Failed to save configuration")
      }

      toast({
        title: "Success",
        description: "System configuration updated successfully",
        variant: "default",
      })
    } catch (error) {
      console.error("[v0] Error saving config:", error)
      toast({
        title: "Error",
        description: "Failed to save configuration",
        variant: "destructive",
      })
    } finally {
      setSaving(false)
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
            <h1 className="text-3xl font-bold text-foreground">System Configuration</h1>
            <p className="text-muted-foreground mt-2">Manage system-wide settings and features</p>
          </div>

          <Tabs defaultValue="general" className="w-full">
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="general" className="flex items-center gap-2">
                <Settings className="w-4 h-4" />
                General
              </TabsTrigger>
              <TabsTrigger value="notifications" className="flex items-center gap-2">
                <Bell className="w-4 h-4" />
                Notifications
              </TabsTrigger>
              <TabsTrigger value="security" className="flex items-center gap-2">
                <Lock className="w-4 h-4" />
                Security
              </TabsTrigger>
              <TabsTrigger value="backup" className="flex items-center gap-2">
                <Database className="w-4 h-4" />
                Backup
              </TabsTrigger>
            </TabsList>

            {/* General Settings */}
            <TabsContent value="general" className="space-y-4">
              <Card className="border-border">
                <CardHeader>
                  <CardTitle>General Settings</CardTitle>
                  <CardDescription>Basic system configuration</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="space-y-2">
                    <Label htmlFor="session-timeout">Session Timeout (minutes)</Label>
                    <Input
                      id="session-timeout"
                      type="number"
                      value={config.session_timeout_minutes}
                      onChange={(e) =>
                        setConfig({ ...config, session_timeout_minutes: Number.parseInt(e.target.value) })
                      }
                      className="bg-input border-border"
                    />
                    <p className="text-xs text-muted-foreground">How long before inactive sessions expire</p>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="max-late">Maximum Late Minutes</Label>
                    <Input
                      id="max-late"
                      type="number"
                      value={config.max_late_minutes}
                      onChange={(e) => setConfig({ ...config, max_late_minutes: Number.parseInt(e.target.value) })}
                      className="bg-input border-border"
                    />
                    <p className="text-xs text-muted-foreground">Grace period for late check-ins</p>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Notification Settings */}
            <TabsContent value="notifications" className="space-y-4">
              <Card className="border-border">
                <CardHeader>
                  <CardTitle>Notification Settings</CardTitle>
                  <CardDescription>Configure notification delivery</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label htmlFor="email-notifications">Email Notifications</Label>
                      <p className="text-sm text-muted-foreground">Send notifications via email</p>
                    </div>
                    <Switch
                      id="email-notifications"
                      checked={config.enable_email_notifications}
                      onCheckedChange={(checked) => setConfig({ ...config, enable_email_notifications: checked })}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="notification-timeout">Notification Timeout (seconds)</Label>
                    <Input
                      id="notification-timeout"
                      type="number"
                      value={config.notification_timeout}
                      onChange={(e) => setConfig({ ...config, notification_timeout: Number.parseInt(e.target.value) })}
                      className="bg-input border-border"
                    />
                    <p className="text-xs text-muted-foreground">How long notifications remain visible</p>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Security Settings */}
            <TabsContent value="security" className="space-y-4">
              <Card className="border-border">
                <CardHeader>
                  <CardTitle>Security Settings</CardTitle>
                  <CardDescription>Configure verification methods</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label htmlFor="gps-verification">GPS Verification</Label>
                      <p className="text-sm text-muted-foreground">Require GPS location verification</p>
                    </div>
                    <Switch
                      id="gps-verification"
                      checked={config.enable_gps}
                      onCheckedChange={(checked) => setConfig({ ...config, enable_gps: checked })}
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <Label htmlFor="biometric-verification">Biometric Verification</Label>
                      <p className="text-sm text-muted-foreground">Require biometric verification</p>
                    </div>
                    <Switch
                      id="biometric-verification"
                      checked={config.enable_biometric}
                      onCheckedChange={(checked) => setConfig({ ...config, enable_biometric: checked })}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="geofence-radius">Geofence Radius (meters)</Label>
                    <Input
                      id="geofence-radius"
                      type="number"
                      value={config.geofence_radius}
                      onChange={(e) => setConfig({ ...config, geofence_radius: Number.parseInt(e.target.value) })}
                      className="bg-input border-border"
                    />
                    <p className="text-xs text-muted-foreground">Default radius for location verification</p>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Backup Settings */}
            <TabsContent value="backup" className="space-y-4">
              <Card className="border-border">
                <CardHeader>
                  <CardTitle>Backup Settings</CardTitle>
                  <CardDescription>Configure automatic backups</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label htmlFor="backup-enabled">Enable Automatic Backups</Label>
                      <p className="text-sm text-muted-foreground">Automatically backup database</p>
                    </div>
                    <Switch
                      id="backup-enabled"
                      checked={config.backup_enabled}
                      onCheckedChange={(checked) => setConfig({ ...config, backup_enabled: checked })}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="backup-frequency">Backup Frequency</Label>
                    <select
                      id="backup-frequency"
                      value={config.backup_frequency}
                      onChange={(e) => setConfig({ ...config, backup_frequency: e.target.value })}
                      className="w-full px-3 py-2 rounded-md bg-input border border-border text-foreground"
                    >
                      <option value="hourly">Hourly</option>
                      <option value="daily">Daily</option>
                      <option value="weekly">Weekly</option>
                    </select>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>

          <Button onClick={handleSaveConfig} disabled={saving} className="bg-primary hover:bg-primary/90">
            {saving ? "Saving..." : "Save Configuration"}
          </Button>
        </div>
      </main>
      <Toaster />
    </div>
  )
}
