"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { DashboardNav } from "@/components/dashboard-nav"
import { useAuth } from "@/lib/auth-context"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { useToast } from "@/hooks/use-toast"
import { Toaster } from "@/components/ui/toaster"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { format } from "date-fns"
import { Download, Database, AlertCircle, CheckCircle } from "lucide-react"

interface BackupRecord {
  id: string
  created_at: string
  new_values: Record<string, any>
}

export default function DataManagementPage() {
  const router = useRouter()
  const { user, isLoading } = useAuth()
  const { toast } = useToast()
  const [backups, setBackups] = useState<BackupRecord[]>([])
  const [dataLoading, setDataLoading] = useState(true)
  const [isCreatingBackup, setIsCreatingBackup] = useState(false)
  const [isExporting, setIsExporting] = useState(false)

  useEffect(() => {
    if (!isLoading && !user) {
      router.push("/")
    }
  }, [user, isLoading, router])

  useEffect(() => {
    if (user) {
      loadBackupHistory()
    }
  }, [user])

  const loadBackupHistory = async () => {
    setDataLoading(true)

    try {
      const response = await fetch("/api/admin/backup", {
        method: "GET",
      })

      if (!response.ok) {
        throw new Error("Failed to load backup history")
      }

      const result = await response.json()
      setBackups(result.backups || [])
    } catch (error) {
      console.error("[v0] Error loading backup history:", error)
      toast({
        title: "Error",
        description: "Failed to load backup history",
        variant: "destructive",
      })
    } finally {
      setDataLoading(false)
    }
  }

  const handleCreateBackup = async () => {
    setIsCreatingBackup(true)

    try {
      const response = await fetch("/api/admin/backup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ backupType: "full" }),
      })

      if (!response.ok) {
        throw new Error("Failed to create backup")
      }

      const result = await response.json()

      // Download backup file
      const blob = new Blob([JSON.stringify(result.backup, null, 2)], { type: "application/json" })
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = `backup-${Date.now()}.json`
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)

      toast({
        title: "Success",
        description: "Backup created and downloaded successfully",
        variant: "default",
      })

      loadBackupHistory()
    } catch (error) {
      console.error("[v0] Error creating backup:", error)
      toast({
        title: "Error",
        description: "Failed to create backup",
        variant: "destructive",
      })
    } finally {
      setIsCreatingBackup(false)
    }
  }

  const handleExportData = async (exportType: string) => {
    setIsExporting(true)

    try {
      const response = await fetch("/api/admin/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ exportType }),
      })

      if (!response.ok) {
        throw new Error("Failed to export data")
      }

      const result = await response.json()

      // Download export file
      const blob = new Blob([JSON.stringify(result.data, null, 2)], { type: "application/json" })
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = `export-${exportType}-${Date.now()}.json`
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)

      toast({
        title: "Success",
        description: `${exportType} data exported successfully`,
        variant: "default",
      })
    } catch (error) {
      console.error("[v0] Error exporting data:", error)
      toast({
        title: "Error",
        description: "Failed to export data",
        variant: "destructive",
      })
    } finally {
      setIsExporting(false)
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
            <h1 className="text-3xl font-bold text-foreground">Data Management</h1>
            <p className="text-muted-foreground mt-2">Backup, restore, and export system data</p>
          </div>

          <Alert className="border-blue-500/20 bg-blue-500/5">
            <AlertCircle className="h-4 w-4 text-blue-600" />
            <AlertDescription className="text-blue-600">
              Regular backups are recommended for data protection. Backups are stored as JSON files and can be used for
              recovery or migration.
            </AlertDescription>
          </Alert>

          <Tabs defaultValue="backup" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="backup" className="flex items-center gap-2">
                <Database className="w-4 h-4" />
                Backup & Restore
              </TabsTrigger>
              <TabsTrigger value="export" className="flex items-center gap-2">
                <Download className="w-4 h-4" />
                Export Data
              </TabsTrigger>
            </TabsList>

            {/* Backup Tab */}
            <TabsContent value="backup" className="space-y-4">
              <Card className="border-border">
                <CardHeader>
                  <CardTitle>Create Backup</CardTitle>
                  <CardDescription>Create a full system backup for disaster recovery</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Button
                    onClick={handleCreateBackup}
                    disabled={isCreatingBackup}
                    className="bg-primary hover:bg-primary/90"
                  >
                    <Database className="w-4 h-4 mr-2" />
                    {isCreatingBackup ? "Creating Backup..." : "Create Full Backup"}
                  </Button>

                  <p className="text-sm text-muted-foreground">
                    This will create a complete backup of all system data including users, sessions, attendance records,
                    and more.
                  </p>
                </CardContent>
              </Card>

              {/* Backup History */}
              <Card className="border-border">
                <CardHeader>
                  <CardTitle>Backup History</CardTitle>
                  <CardDescription>Recent backups created</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Date</TableHead>
                          <TableHead>Type</TableHead>
                          <TableHead>Status</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {backups.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={3} className="text-center py-8">
                              No backups yet
                            </TableCell>
                          </TableRow>
                        ) : (
                          backups.map((backup) => (
                            <TableRow key={backup.id}>
                              <TableCell className="text-sm">
                                {format(new Date(backup.created_at), "MMM dd, yyyy HH:mm:ss")}
                              </TableCell>
                              <TableCell>
                                <Badge className="bg-blue-500/10 text-blue-700">
                                  {backup.new_values?.backupType || "full"}
                                </Badge>
                              </TableCell>
                              <TableCell>
                                <Badge className="bg-green-500/10 text-green-700 flex items-center gap-1 w-fit">
                                  <CheckCircle className="w-3 h-3" />
                                  Completed
                                </Badge>
                              </TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Export Tab */}
            <TabsContent value="export" className="space-y-4">
              <Card className="border-border">
                <CardHeader>
                  <CardTitle>Export Data</CardTitle>
                  <CardDescription>Export specific data sets for analysis or migration</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <Button
                      onClick={() => handleExportData("all")}
                      disabled={isExporting}
                      variant="outline"
                      className="border-border"
                    >
                      <Download className="w-4 h-4 mr-2" />
                      Export All Data
                    </Button>

                    <Button
                      onClick={() => handleExportData("attendance")}
                      disabled={isExporting}
                      variant="outline"
                      className="border-border"
                    >
                      <Download className="w-4 h-4 mr-2" />
                      Export Attendance
                    </Button>

                    <Button
                      onClick={() => handleExportData("users")}
                      disabled={isExporting}
                      variant="outline"
                      className="border-border"
                    >
                      <Download className="w-4 h-4 mr-2" />
                      Export Users
                    </Button>
                  </div>

                  <p className="text-sm text-muted-foreground">
                    Select the data you want to export. Files will be downloaded as JSON format for easy integration
                    with other systems.
                  </p>
                </CardContent>
              </Card>

              <Alert className="border-yellow-500/20 bg-yellow-500/5">
                <AlertCircle className="h-4 w-4 text-yellow-600" />
                <AlertDescription className="text-yellow-600">
                  Exported data contains sensitive information. Store securely and handle according to your data
                  protection policies.
                </AlertDescription>
              </Alert>
            </TabsContent>
          </Tabs>
        </div>
      </main>
      <Toaster />
    </div>
  )
}
