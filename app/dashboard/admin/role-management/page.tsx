"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { DashboardNav } from "@/components/dashboard-nav"
import { useAuth } from "@/lib/auth-context"
import { getSupabaseClient } from "@/app/lib/superbase/superbase/client"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useToast } from "@/hooks/use-toast"
import { Toaster } from "@/components/ui/toaster"
import { format } from "date-fns"
import { Edit2, Shield, Mail } from "lucide-react"

interface User {
  id: string
  email: string
  full_name: string
  role: string
  department: string
  is_active: boolean
  created_at: string
  last_login: string
}

export default function RoleManagementPage() {
  const router = useRouter()
  const { user, isLoading } = useAuth()
  const { toast } = useToast()
  const [users, setUsers] = useState<User[]>([])
  const [dataLoading, setDataLoading] = useState(true)
  const [editingUser, setEditingUser] = useState<User | null>(null)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [isSaving, setSaving] = useState(false)
  const [searchTerm, setSearchTerm] = useState("")
  const [filterRole, setFilterRole] = useState<string>("all")

  useEffect(() => {
    if (!isLoading && !user) {
      router.push("/")
    }
  }, [user, isLoading, router])

  useEffect(() => {
    if (user) {
      loadUsers()
    }
  }, [user])

  const loadUsers = async () => {
    const supabase = getSupabaseClient()
    setDataLoading(true)

    try {
      const { data, error } = await supabase.from("users").select("*").order("created_at", { ascending: false })

      if (error) {
        console.error("[v0] Error loading users:", error)
      } else {
        setUsers(data || [])
      }
    } catch (error) {
      console.error("[v0] Error in loadUsers:", error)
    } finally {
      setDataLoading(false)
    }
  }

  const handleUpdateRole = async () => {
    if (!editingUser) return

    setSaving(true)

    try {
      const response = await fetch("/api/admin/users/manage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: editingUser.id,
          action: "update_role",
          data: { role: editingUser.role },
        }),
      })

      if (!response.ok) {
        throw new Error("Failed to update role")
      }

      toast({
        title: "Success",
        description: "User role updated successfully",
        variant: "default",
      })

      setIsDialogOpen(false)
      loadUsers()
    } catch (error) {
      console.error("[v0] Error updating role:", error)
      toast({
        title: "Error",
        description: "Failed to update user role",
        variant: "destructive",
      })
    } finally {
      setSaving(false)
    }
  }

  const handleToggleActive = async (userId: string, currentStatus: boolean) => {
    setSaving(true)

    try {
      const response = await fetch("/api/admin/users/manage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId,
          action: "toggle_active",
          data: { is_active: !currentStatus },
        }),
      })

      if (!response.ok) {
        throw new Error("Failed to toggle user status")
      }

      toast({
        title: "Success",
        description: `User ${!currentStatus ? "activated" : "deactivated"}`,
        variant: "default",
      })

      loadUsers()
    } catch (error) {
      console.error("[v0] Error toggling user status:", error)
      toast({
        title: "Error",
        description: "Failed to update user status",
        variant: "destructive",
      })
    } finally {
      setSaving(false)
    }
  }

  const handleResetPassword = async (email: string) => {
    setSaving(true)

    try {
      const response = await fetch("/api/admin/users/manage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: "temp",
          action: "reset_password",
          data: { email },
        }),
      })

      if (!response.ok) {
        throw new Error("Failed to send reset email")
      }

      toast({
        title: "Success",
        description: "Password reset email sent",
        variant: "default",
      })
    } catch (error) {
      console.error("[v0] Error resetting password:", error)
      toast({
        title: "Error",
        description: "Failed to send reset email",
        variant: "destructive",
      })
    } finally {
      setSaving(false)
    }
  }

  const filteredUsers = users.filter((u) => {
    const matchesSearch =
      u.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.full_name.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesRole = filterRole === "all" || u.role === filterRole
    return matchesSearch && matchesRole
  })

  const getRoleBadge = (role: string) => {
    switch (role) {
      case "admin":
        return <Badge className="bg-red-500/10 text-red-700">Admin</Badge>
      case "lecturer":
        return <Badge className="bg-blue-500/10 text-blue-700">Lecturer</Badge>
      case "student":
        return <Badge className="bg-green-500/10 text-green-700">Student</Badge>
      default:
        return <Badge>{role}</Badge>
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
            <h1 className="text-3xl font-bold text-foreground">Role Management</h1>
            <p className="text-muted-foreground mt-2">Manage user roles and permissions</p>
          </div>

          {/* Filters */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="search">Search Users</Label>
              <Input
                id="search"
                placeholder="Search by name or email..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="bg-input border-border"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="role-filter">Filter by Role</Label>
              <Select value={filterRole} onValueChange={setFilterRole}>
                <SelectTrigger className="bg-input border-border">
                  <SelectValue placeholder="All roles" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All roles</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                  <SelectItem value="lecturer">Lecturer</SelectItem>
                  <SelectItem value="student">Student</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Users Table */}
          <Card className="border-border">
            <CardHeader>
              <CardTitle>Users</CardTitle>
              <CardDescription>Total: {filteredUsers.length} users</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>Department</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Last Login</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredUsers.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={7} className="text-center py-8">
                          No users found
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredUsers.map((u) => (
                        <TableRow key={u.id}>
                          <TableCell className="font-medium">{u.full_name}</TableCell>
                          <TableCell className="text-sm">{u.email}</TableCell>
                          <TableCell>{getRoleBadge(u.role)}</TableCell>
                          <TableCell className="text-sm">{u.department || "-"}</TableCell>
                          <TableCell>
                            <Badge
                              className={
                                u.is_active ? "bg-green-500/10 text-green-700" : "bg-gray-500/10 text-gray-700"
                              }
                            >
                              {u.is_active ? "Active" : "Inactive"}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-sm">
                            {u.last_login ? format(new Date(u.last_login), "MMM dd, yyyy") : "Never"}
                          </TableCell>
                          <TableCell>
                            <div className="flex gap-2">
                              <Dialog open={isDialogOpen && editingUser?.id === u.id} onOpenChange={setIsDialogOpen}>
                                <DialogTrigger asChild>
                                  <Button size="sm" variant="ghost" onClick={() => setEditingUser(u)}>
                                    <Edit2 className="w-4 h-4" />
                                  </Button>
                                </DialogTrigger>
                                <DialogContent>
                                  <DialogHeader>
                                    <DialogTitle>Edit User Role</DialogTitle>
                                    <DialogDescription>Change the role for {u.full_name}</DialogDescription>
                                  </DialogHeader>
                                  {editingUser && (
                                    <div className="space-y-4">
                                      <div className="space-y-2">
                                        <Label htmlFor="role-select">Role</Label>
                                        <Select
                                          value={editingUser.role}
                                          onValueChange={(role) => setEditingUser({ ...editingUser, role })}
                                        >
                                          <SelectTrigger className="bg-input border-border">
                                            <SelectValue />
                                          </SelectTrigger>
                                          <SelectContent>
                                            <SelectItem value="admin">Admin</SelectItem>
                                            <SelectItem value="lecturer">Lecturer</SelectItem>
                                            <SelectItem value="student">Student</SelectItem>
                                          </SelectContent>
                                        </Select>
                                      </div>

                                      <Button onClick={handleUpdateRole} disabled={isSaving} className="w-full">
                                        {isSaving ? "Saving..." : "Update Role"}
                                      </Button>
                                    </div>
                                  )}
                                </DialogContent>
                              </Dialog>

                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => handleToggleActive(u.id, u.is_active)}
                                disabled={isSaving}
                              >
                                <Shield className="w-4 h-4" />
                              </Button>

                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => handleResetPassword(u.email)}
                                disabled={isSaving}
                              >
                                <Mail className="w-4 h-4" />
                              </Button>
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
