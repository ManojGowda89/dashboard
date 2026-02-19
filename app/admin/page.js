'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Textarea } from '@/components/ui/textarea'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Loader2, LogOut, Users, LayoutDashboard, ClipboardList, MessageSquare, Calendar, Clock, FileText, UserPlus, CheckCircle, XCircle, AlertCircle } from 'lucide-react'
import { toast } from 'sonner'
import { format } from 'date-fns'

export default function AdminDashboard() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [user, setUser] = useState(null)
  const [stats, setStats] = useState(null)
  const [activeTab, setActiveTab] = useState('dashboard')
  
  // Data states
  const [users, setUsers] = useState([])
  const [tasks, setTasks] = useState([])
  const [leaves, setLeaves] = useState([])
  const [attendance, setAttendance] = useState([])
  const [notes, setNotes] = useState([])
  
  // Dialog states
  const [userDialog, setUserDialog] = useState(false)
  const [taskDialog, setTaskDialog] = useState(false)
  const [noteDialog, setNoteDialog] = useState(false)

  useEffect(() => {
    checkAuth()
  }, [])

  const checkAuth = async () => {
    try {
      const res = await fetch('/api/auth/me', { credentials: 'include' })
      
      if (!res.ok) {
        router.push('/')
        return
      }
      
      const data = await res.json()
      
      if (data.user.role !== 'admin') {
        router.push('/employee')
        return
      }
      
      setUser(data.user)
      await loadDashboardData()
    } catch (error) {
      console.error('Auth check failed:', error)
      router.push('/')
    } finally {
      setLoading(false)
    }
  }

  const loadDashboardData = async () => {
    try {
      const [statsRes, usersRes, tasksRes, leavesRes, attendanceRes, notesRes] = await Promise.all([
        fetch('/api/stats', { credentials: 'include' }),
        fetch('/api/users', { credentials: 'include' }),
        fetch('/api/tasks', { credentials: 'include' }),
        fetch('/api/leaves', { credentials: 'include' }),
        fetch('/api/attendance', { credentials: 'include' }),
        fetch('/api/notes', { credentials: 'include' })
      ])

      if (statsRes.ok) {
        const data = await statsRes.json()
        setStats(data)
      }

      if (usersRes.ok) {
        const data = await usersRes.json()
        setUsers(data.users)
      }

      if (tasksRes.ok) {
        const data = await tasksRes.json()
        setTasks(data.tasks)
      }

      if (leavesRes.ok) {
        const data = await leavesRes.json()
        setLeaves(data.leaves)
      }

      if (attendanceRes.ok) {
        const data = await attendanceRes.json()
        setAttendance(data.attendance)
      }

      if (notesRes.ok) {
        const data = await notesRes.json()
        setNotes(data.notes)
      }
    } catch (error) {
      console.error('Failed to load dashboard data:', error)
    }
  }

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include'
      })
      router.push('/')
    } catch (error) {
      console.error('Logout failed:', error)
    }
  }

  const createUser = async (e) => {
    e.preventDefault()
    const formData = new FormData(e.target)
    
    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          name: formData.get('name'),
          email: formData.get('email'),
          password: formData.get('password'),
          role: formData.get('role')
        })
      })

      const data = await res.json()

      if (!res.ok) {
        toast.error(data.error || 'Failed to create user')
        return
      }

      toast.success('User created successfully')
      setUserDialog(false)
      await loadDashboardData()
      e.target.reset()
    } catch (error) {
      toast.error('Failed to create user')
    }
  }

  const toggleUserStatus = async (userId, currentStatus) => {
    try {
      const res = await fetch(`/api/users/${userId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ is_active: !currentStatus })
      })

      if (!res.ok) {
        toast.error('Failed to update user status')
        return
      }

      toast.success('User status updated')
      await loadDashboardData()
    } catch (error) {
      toast.error('Failed to update user status')
    }
  }

  const createTask = async (e) => {
    e.preventDefault()
    const formData = new FormData(e.target)
    
    try {
      const res = await fetch('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          title: formData.get('title'),
          description: formData.get('description'),
          status: formData.get('status'),
          priority: formData.get('priority'),
          assigned_to: formData.get('assigned_to'),
          deadline: formData.get('deadline') || null
        })
      })

      const data = await res.json()

      if (!res.ok) {
        toast.error(data.error || 'Failed to create task')
        return
      }

      toast.success('Task created successfully')
      setTaskDialog(false)
      await loadDashboardData()
      e.target.reset()
    } catch (error) {
      toast.error('Failed to create task')
    }
  }

  const updateTaskStatus = async (taskId, newStatus) => {
    try {
      const res = await fetch(`/api/tasks/${taskId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ status: newStatus })
      })

      if (!res.ok) {
        toast.error('Failed to update task')
        return
      }

      toast.success('Task updated')
      await loadDashboardData()
    } catch (error) {
      toast.error('Failed to update task')
    }
  }

  const updateLeaveStatus = async (leaveId, status) => {
    try {
      const res = await fetch(`/api/leaves/${leaveId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ status })
      })

      if (!res.ok) {
        toast.error('Failed to update leave')
        return
      }

      toast.success(`Leave ${status}`)
      await loadDashboardData()
    } catch (error) {
      toast.error('Failed to update leave')
    }
  }

  const createNote = async (e) => {
    e.preventDefault()
    const formData = new FormData(e.target)
    
    try {
      const res = await fetch('/api/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          title: formData.get('title'),
          content: formData.get('content'),
          is_shared: formData.get('is_shared') === 'true'
        })
      })

      if (!res.ok) {
        toast.error('Failed to create note')
        return
      }

      toast.success('Note created successfully')
      setNoteDialog(false)
      await loadDashboardData()
      e.target.reset()
    } catch (error) {
      toast.error('Failed to create note')
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="bg-white border-b">
        <div className="container mx-auto px-4 py-4 flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Admin Dashboard</h1>
            <p className="text-sm text-slate-600">Welcome back, {user?.name}</p>
          </div>
          <Button variant="outline" onClick={handleLogout}>
            <LogOut className="mr-2 h-4 w-4" />
            Logout
          </Button>
        </div>
      </header>

      <div className="container mx-auto px-4 py-6">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full grid-cols-7">
            <TabsTrigger value="dashboard"><LayoutDashboard className="h-4 w-4 mr-2" />Dashboard</TabsTrigger>
            <TabsTrigger value="users"><Users className="h-4 w-4 mr-2" />Employees</TabsTrigger>
            <TabsTrigger value="tasks"><ClipboardList className="h-4 w-4 mr-2" />Tasks</TabsTrigger>
            <TabsTrigger value="leaves"><Calendar className="h-4 w-4 mr-2" />Leaves</TabsTrigger>
            <TabsTrigger value="attendance"><Clock className="h-4 w-4 mr-2" />Attendance</TabsTrigger>
            <TabsTrigger value="messages"><MessageSquare className="h-4 w-4 mr-2" />Messages</TabsTrigger>
            <TabsTrigger value="notes"><FileText className="h-4 w-4 mr-2" />Notes</TabsTrigger>
          </TabsList>

          {/* Dashboard Tab */}
          <TabsContent value="dashboard" className="space-y-6">
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Total Employees</CardTitle>
                  <Users className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{stats?.totalEmployees || 0}</div>
                </CardContent>
              </Card>
              
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Active Users</CardTitle>
                  <Users className="h-4 w-4 text-green-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{stats?.activeUsers || 0}</div>
                </CardContent>
              </Card>
              
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Pending Leaves</CardTitle>
                  <AlertCircle className="h-4 w-4 text-yellow-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{stats?.pendingLeaves || 0}</div>
                </CardContent>
              </Card>
              
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Attendance Today</CardTitle>
                  <Clock className="h-4 w-4 text-blue-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{stats?.attendanceToday || 0}</div>
                </CardContent>
              </Card>
              
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Active Sessions</CardTitle>
                  <Users className="h-4 w-4 text-purple-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{stats?.activeSessions || 0}</div>
                </CardContent>
              </Card>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>Recent Tasks</CardTitle>
                </CardHeader>
                <CardContent>
                  <ScrollArea className="h-[300px]">
                    <div className="space-y-3">
                      {tasks.slice(0, 5).map(task => (
                        <div key={task.id} className="flex items-start justify-between border-b pb-2">
                          <div className="flex-1">
                            <p className="font-medium text-sm">{task.title}</p>
                            <p className="text-xs text-muted-foreground">
                              {task.assignee?.name || 'Unassigned'}
                            </p>
                          </div>
                          <Badge variant={task.status === 'done' ? 'default' : 'secondary'}>
                            {task.status}
                          </Badge>
                        </div>
                      ))}
                      {tasks.length === 0 && (
                        <p className="text-sm text-muted-foreground text-center py-4">No tasks yet</p>
                      )}
                    </div>
                  </ScrollArea>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Pending Leave Requests</CardTitle>
                </CardHeader>
                <CardContent>
                  <ScrollArea className="h-[300px]">
                    <div className="space-y-3">
                      {leaves.filter(l => l.status === 'pending').slice(0, 5).map(leave => (
                        <div key={leave.id} className="border-b pb-2">
                          <div className="flex items-start justify-between mb-2">
                            <div className="flex-1">
                              <p className="font-medium text-sm">{leave.user?.name}</p>
                              <p className="text-xs text-muted-foreground">
                                {format(new Date(leave.from_date), 'MMM dd')} - {format(new Date(leave.to_date), 'MMM dd, yyyy')}
                              </p>
                            </div>
                            <Badge variant="secondary">{leave.status}</Badge>
                          </div>
                          <p className="text-xs text-muted-foreground mb-2">{leave.reason}</p>
                          <div className="flex gap-2">
                            <Button 
                              size="sm" 
                              variant="outline" 
                              className="h-7 text-xs"
                              onClick={() => updateLeaveStatus(leave.id, 'approved')}
                            >
                              <CheckCircle className="h-3 w-3 mr-1" />
                              Approve
                            </Button>
                            <Button 
                              size="sm" 
                              variant="outline" 
                              className="h-7 text-xs text-red-600"
                              onClick={() => updateLeaveStatus(leave.id, 'rejected')}
                            >
                              <XCircle className="h-3 w-3 mr-1" />
                              Reject
                            </Button>
                          </div>
                        </div>
                      ))}
                      {leaves.filter(l => l.status === 'pending').length === 0 && (
                        <p className="text-sm text-muted-foreground text-center py-4">No pending requests</p>
                      )}
                    </div>
                  </ScrollArea>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Users Tab */}
          <TabsContent value="users" className="space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="text-2xl font-bold">Employee Management</h2>
              <Dialog open={userDialog} onOpenChange={setUserDialog}>
                <DialogTrigger asChild>
                  <Button>
                    <UserPlus className="mr-2 h-4 w-4" />
                    Add Employee
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Create New Employee</DialogTitle>
                    <DialogDescription>Add a new employee to the system</DialogDescription>
                  </DialogHeader>
                  <form onSubmit={createUser} className="space-y-4">
                    <div>
                      <Label htmlFor="name">Name</Label>
                      <Input id="name" name="name" required />
                    </div>
                    <div>
                      <Label htmlFor="email">Email</Label>
                      <Input id="email" name="email" type="email" required />
                    </div>
                    <div>
                      <Label htmlFor="password">Password</Label>
                      <Input id="password" name="password" type="password" required />
                    </div>
                    <div>
                      <Label htmlFor="role">Role</Label>
                      <Select name="role" defaultValue="employee">
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="employee">Employee</SelectItem>
                          <SelectItem value="admin">Admin</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <Button type="submit" className="w-full">Create Employee</Button>
                  </form>
                </DialogContent>
              </Dialog>
            </div>

            <Card>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-muted">
                      <tr>
                        <th className="text-left p-4 font-medium">Name</th>
                        <th className="text-left p-4 font-medium">Email</th>
                        <th className="text-left p-4 font-medium">Role</th>
                        <th className="text-left p-4 font-medium">Status</th>
                        <th className="text-left p-4 font-medium">Active</th>
                        <th className="text-left p-4 font-medium">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {users.map(usr => (
                        <tr key={usr.id} className="border-b">
                          <td className="p-4">{usr.name}</td>
                          <td className="p-4">{usr.email}</td>
                          <td className="p-4">
                            <Badge variant={usr.role === 'admin' ? 'default' : 'secondary'}>
                              {usr.role}
                            </Badge>
                          </td>
                          <td className="p-4">
                            <Badge variant={usr.status === 'online' ? 'default' : 'outline'}>
                              {usr.status}
                            </Badge>
                          </td>
                          <td className="p-4">
                            <Badge variant={usr.is_active ? 'default' : 'destructive'}>
                              {usr.is_active ? 'Active' : 'Inactive'}
                            </Badge>
                          </td>
                          <td className="p-4">
                            {usr.id !== user?.id && (
                              <Button 
                                size="sm" 
                                variant="outline"
                                onClick={() => toggleUserStatus(usr.id, usr.is_active)}
                              >
                                {usr.is_active ? 'Deactivate' : 'Activate'}
                              </Button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {users.length === 0 && (
                    <p className="text-center text-muted-foreground py-8">No employees found</p>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Tasks Tab */}
          <TabsContent value="tasks" className="space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="text-2xl font-bold">Task Management</h2>
              <Dialog open={taskDialog} onOpenChange={setTaskDialog}>
                <DialogTrigger asChild>
                  <Button>
                    <ClipboardList className="mr-2 h-4 w-4" />
                    Create Task
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Create New Task</DialogTitle>
                    <DialogDescription>Assign a task to an employee</DialogDescription>
                  </DialogHeader>
                  <form onSubmit={createTask} className="space-y-4">
                    <div>
                      <Label htmlFor="title">Title</Label>
                      <Input id="title" name="title" required />
                    </div>
                    <div>
                      <Label htmlFor="description">Description</Label>
                      <Textarea id="description" name="description" />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="status">Status</Label>
                        <Select name="status" defaultValue="todo">
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="todo">To Do</SelectItem>
                            <SelectItem value="progress">In Progress</SelectItem>
                            <SelectItem value="testing">Testing</SelectItem>
                            <SelectItem value="done">Done</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label htmlFor="priority">Priority</Label>
                        <Select name="priority" defaultValue="medium">
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="low">Low</SelectItem>
                            <SelectItem value="medium">Medium</SelectItem>
                            <SelectItem value="high">High</SelectItem>
                            <SelectItem value="urgent">Urgent</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <div>
                      <Label htmlFor="assigned_to">Assign To</Label>
                      <Select name="assigned_to">
                        <SelectTrigger>
                          <SelectValue placeholder="Select employee" />
                        </SelectTrigger>
                        <SelectContent>
                          {users.filter(u => u.role === 'employee').map(u => (
                            <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label htmlFor="deadline">Deadline (Optional)</Label>
                      <Input id="deadline" name="deadline" type="date" />
                    </div>
                    <Button type="submit" className="w-full">Create Task</Button>
                  </form>
                </DialogContent>
              </Dialog>
            </div>

            <div className="grid gap-4">
              {['todo', 'progress', 'testing', 'done'].map(status => (
                <Card key={status}>
                  <CardHeader>
                    <CardTitle className="capitalize">{status}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {tasks.filter(t => t.status === status).map(task => (
                        <div key={task.id} className="border rounded-lg p-4 space-y-2">
                          <div className="flex justify-between items-start">
                            <div className="flex-1">
                              <h4 className="font-medium">{task.title}</h4>
                              <p className="text-sm text-muted-foreground">{task.description}</p>
                            </div>
                            <Badge variant={
                              task.priority === 'urgent' ? 'destructive' :
                              task.priority === 'high' ? 'default' : 'secondary'
                            }>
                              {task.priority}
                            </Badge>
                          </div>
                          <div className="flex justify-between items-center text-sm">
                            <span className="text-muted-foreground">
                              Assigned: {task.assignee?.name || 'Unassigned'}
                            </span>
                            {task.deadline && (
                              <span className="text-muted-foreground">
                                Due: {format(new Date(task.deadline), 'MMM dd, yyyy')}
                              </span>
                            )}
                          </div>
                          <div className="flex gap-2">
                            {status !== 'todo' && (
                              <Button 
                                size="sm" 
                                variant="outline"
                                onClick={() => updateTaskStatus(task.id, 
                                  status === 'progress' ? 'todo' :
                                  status === 'testing' ? 'progress' : 'testing'
                                )}
                              >
                                Move Back
                              </Button>
                            )}
                            {status !== 'done' && (
                              <Button 
                                size="sm"
                                onClick={() => updateTaskStatus(task.id,
                                  status === 'todo' ? 'progress' :
                                  status === 'progress' ? 'testing' : 'done'
                                )}
                              >
                                Move Forward
                              </Button>
                            )}
                          </div>
                        </div>
                      ))}
                      {tasks.filter(t => t.status === status).length === 0 && (
                        <p className="text-sm text-muted-foreground text-center py-4">No tasks</p>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* Leaves Tab */}
          <TabsContent value="leaves" className="space-y-4">
            <h2 className="text-2xl font-bold">Leave Management</h2>
            <Card>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-muted">
                      <tr>
                        <th className="text-left p-4 font-medium">Employee</th>
                        <th className="text-left p-4 font-medium">From</th>
                        <th className="text-left p-4 font-medium">To</th>
                        <th className="text-left p-4 font-medium">Reason</th>
                        <th className="text-left p-4 font-medium">Status</th>
                        <th className="text-left p-4 font-medium">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {leaves.map(leave => (
                        <tr key={leave.id} className="border-b">
                          <td className="p-4">{leave.user?.name}</td>
                          <td className="p-4">{format(new Date(leave.from_date), 'MMM dd, yyyy')}</td>
                          <td className="p-4">{format(new Date(leave.to_date), 'MMM dd, yyyy')}</td>
                          <td className="p-4">{leave.reason}</td>
                          <td className="p-4">
                            <Badge variant={
                              leave.status === 'approved' ? 'default' :
                              leave.status === 'rejected' ? 'destructive' : 'secondary'
                            }>
                              {leave.status}
                            </Badge>
                          </td>
                          <td className="p-4">
                            {leave.status === 'pending' && (
                              <div className="flex gap-2">
                                <Button 
                                  size="sm" 
                                  variant="outline"
                                  onClick={() => updateLeaveStatus(leave.id, 'approved')}
                                >
                                  Approve
                                </Button>
                                <Button 
                                  size="sm" 
                                  variant="outline"
                                  className="text-red-600"
                                  onClick={() => updateLeaveStatus(leave.id, 'rejected')}
                                >
                                  Reject
                                </Button>
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {leaves.length === 0 && (
                    <p className="text-center text-muted-foreground py-8">No leave requests</p>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Attendance Tab */}
          <TabsContent value="attendance" className="space-y-4">
            <h2 className="text-2xl font-bold">Attendance Records</h2>
            <Card>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-muted">
                      <tr>
                        <th className="text-left p-4 font-medium">Employee</th>
                        <th className="text-left p-4 font-medium">Date</th>
                        <th className="text-left p-4 font-medium">Clock In</th>
                        <th className="text-left p-4 font-medium">Clock Out</th>
                        <th className="text-left p-4 font-medium">Total Hours</th>
                      </tr>
                    </thead>
                    <tbody>
                      {attendance.map(record => (
                        <tr key={record.id} className="border-b">
                          <td className="p-4">{record.user?.name}</td>
                          <td className="p-4">{format(new Date(record.date), 'MMM dd, yyyy')}</td>
                          <td className="p-4">{format(new Date(record.clock_in), 'hh:mm a')}</td>
                          <td className="p-4">
                            {record.clock_out ? format(new Date(record.clock_out), 'hh:mm a') : '-'}
                          </td>
                          <td className="p-4">{record.total_hours?.toFixed(2) || '-'} hrs</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {attendance.length === 0 && (
                    <p className="text-center text-muted-foreground py-8">No attendance records</p>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Messages Tab */}
          <TabsContent value="messages" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Internal Messaging</CardTitle>
                <CardDescription>Chat system will be available in the employee dashboard</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">
                  Employees can communicate through the messaging feature in their dashboard.
                  Admin can monitor communication patterns.
                </p>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Notes Tab */}
          <TabsContent value="notes" className="space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="text-2xl font-bold">Documentation & Notes</h2>
              <Dialog open={noteDialog} onOpenChange={setNoteDialog}>
                <DialogTrigger asChild>
                  <Button>
                    <FileText className="mr-2 h-4 w-4" />
                    Create Note
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Create New Note</DialogTitle>
                  </DialogHeader>
                  <form onSubmit={createNote} className="space-y-4">
                    <div>
                      <Label htmlFor="note-title">Title</Label>
                      <Input id="note-title" name="title" required />
                    </div>
                    <div>
                      <Label htmlFor="note-content">Content</Label>
                      <Textarea id="note-content" name="content" rows={6} />
                    </div>
                    <div className="flex items-center space-x-2">
                      <input type="checkbox" id="is_shared" name="is_shared" value="true" />
                      <Label htmlFor="is_shared">Share with all employees</Label>
                    </div>
                    <Button type="submit" className="w-full">Create Note</Button>
                  </form>
                </DialogContent>
              </Dialog>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {notes.map(note => (
                <Card key={note.id}>
                  <CardHeader>
                    <div className="flex justify-between items-start">
                      <CardTitle className="text-lg">{note.title}</CardTitle>
                      {note.is_shared && (
                        <Badge variant="secondary">Shared</Badge>
                      )}
                    </div>
                    <CardDescription>
                      By {note.user?.name} • {format(new Date(note.created_at), 'MMM dd, yyyy')}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground whitespace-pre-wrap">{note.content}</p>
                  </CardContent>
                </Card>
              ))}
              {notes.length === 0 && (
                <Card className="md:col-span-2">
                  <CardContent className="py-8">
                    <p className="text-center text-muted-foreground">No notes yet</p>
                  </CardContent>
                </Card>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}
