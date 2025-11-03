"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { getSupabaseClient } from "@/app/lib/superbase/superbase/client"
import { format } from "date-fns"

interface AuditLog {
  id: string
  user_id: string
  action: string
  entity_type: string
  entity_id: string
  old_values: Record<string, any>
  new_values: Record<string, any>
  ip_address: string
  user_agent: string
  created_at: string
}

export function AuditLogsViewer() {
  const [logs, setLogs] = useState<AuditLog[]>([])
  const [loading, setLoading] = useState(true)
  const [filterAction, setFilterAction] = useState<string>("")
  const [filterEntity, setFilterEntity] = useState<string>("all")
  const [filterUser, setFilterUser] = useState<string>("")

  useEffect(() => {
    loadAuditLogs()
  }, [filterAction, filterEntity, filterUser])

  const loadAuditLogs = async () => {
    const supabase = getSupabaseClient()
    setLoading(true)

    try {
      let query = supabase.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(100)

      if (filterAction) {
        query = query.eq("action", filterAction)
      }
      if (filterEntity !== "all") {
        query = query.eq("entity_type", filterEntity)
      }
      if (filterUser) {
        query = query.eq("user_id", filterUser)
      }

      const { data, error } = await query

      if (error) {
        console.error("[v0] Error loading audit logs:", error)
      } else {
        setLogs(data || [])
      }
    } catch (error) {
      console.error("[v0] Error in loadAuditLogs:", error)
    } finally {
      setLoading(false)
    }
  }

  const getActionBadgeColor = (action: string) => {
    if (action.includes("create") || action.includes("insert")) return "bg-green-500/10 text-green-700"
    if (action.includes("update")) return "bg-blue-500/10 text-blue-700"
    if (action.includes("delete")) return "bg-red-500/10 text-red-700"
    return "bg-gray-500/10 text-gray-700"
  }

  return (
    <Card className="border-border">
      <CardHeader>
        <CardTitle>Audit Logs</CardTitle>
        <CardDescription>Track all system activities and changes</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Filters */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-2">
            <Label htmlFor="filter-action">Action</Label>
            <Input
              id="filter-action"
              placeholder="Filter by action..."
              value={filterAction}
              onChange={(e) => setFilterAction(e.target.value)}
              className="bg-input border-border"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="filter-entity">Entity Type</Label>
            <Select value={filterEntity} onValueChange={setFilterEntity}>
              <SelectTrigger className="bg-input border-border">
                <SelectValue placeholder="All entities" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All entities</SelectItem>
                <SelectItem value="user">User</SelectItem>
                <SelectItem value="session">Session</SelectItem>
                <SelectItem value="attendance">Attendance</SelectItem>
                <SelectItem value="course">Course</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="filter-user">User ID</Label>
            <Input
              id="filter-user"
              placeholder="Filter by user..."
              value={filterUser}
              onChange={(e) => setFilterUser(e.target.value)}
              className="bg-input border-border"
            />
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Timestamp</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Entity</TableHead>
                <TableHead>User</TableHead>
                <TableHead>IP Address</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8">
                    Loading audit logs...
                  </TableCell>
                </TableRow>
              ) : logs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8">
                    No audit logs found
                  </TableCell>
                </TableRow>
              ) : (
                logs.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell className="text-sm">
                      {format(new Date(log.created_at), "MMM dd, yyyy HH:mm:ss")}
                    </TableCell>
                    <TableCell>
                      <Badge className={getActionBadgeColor(log.action)}>{log.action}</Badge>
                    </TableCell>
                    <TableCell className="text-sm">{log.entity_type}</TableCell>
                    <TableCell className="text-sm font-mono text-xs">{log.user_id?.slice(0, 8)}...</TableCell>
                    <TableCell className="text-sm">{log.ip_address}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  )
}
