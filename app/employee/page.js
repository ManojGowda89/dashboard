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
import { Loader2, LogOut, LayoutDashboard, ClipboardList, MessageSquare, Calendar, Clock, FileText, Plus, Send } from 'lucide-react'
import { toast } from 'sonner'
import { format } from 'date-fns'

export default function EmployeeDashboard() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [user, setUser] = useState(null)
  const [stats, setStats] = useState(null)
  const [activeTab, setActiveTab] = useState('dashboard')
  
  // Data states
  const [tasks, setTasks] = useState([])
  const [leaves, setLeaves] = useState([])
  const [attendance, setAttendance] = useState([])
  const [todayAttendance, setTodayAttendance] = useState(null)
  const [notes, setNotes] = useState([])
  const [users, setUsers] = useState([])
  const [messages, setMessages] = useState([])
  const [selectedUser, setSelectedUser] = useState(null)
  
  // Dialog states
  const [leaveDialog, setLeaveDialog] = useState(false)
  const [noteDialog, setNoteDialog] = useState(false)

  useEffect(() => {
    checkAuth()
  }, [])

  useEffect(() => {
    if (selectedUser) {
      loadMessages()
    }
  }, [selectedUser])

  const checkAuth = async () => {
    try {
      const res = await fetch('/api/auth/me', { credentials: 'include' })
      
      if (!res.ok) {
        router.push('/')
        return
      }
      
      const data = await res.json()
      
      if (data.user.role !== 'employee') {
        router.push('/admin')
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
      const [statsRes, tasksRes, leavesRes, attendanceRes, todayRes, notesRes, usersRes] = await Promise.all([
        fetch('/api/stats/employee', { credentials: 'include' }),
        fetch('/api/tasks', { credentials: 'include' }),
        fetch('/api/leaves', { credentials: 'include' }),
        fetch('/api/attendance', { credentials: 'include' }),
        fetch('/api/attendance/today', { credentials: 'include' }),
        fetch('/api/notes', { credentials: 'include' }),
        fetch('/api/users', { credentials: 'include' })
      ])

      if (statsRes.ok) {
        const data = await statsRes.json()
        setStats(data)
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

      if (todayRes.ok) {
        const data = await todayRes.json()
        setTodayAttendance(data.attendance)
      }

      if (notesRes.ok) {
        const data = await notesRes.json()
        setNotes(data.notes)
      }

      if (usersRes.ok) {
        const data = await usersRes.json()
        setUsers(data.users.filter(u => u.role === 'employee'))
      }
    } catch (error) {
      console.error('Failed to load dashboard data:', error)
    }
  }

  const loadMessages = async () => {
    if (!selectedUser) return
    
    try {
      const res = await fetch(`/api/messages?user_id=${selectedUser.id}`, {
        credentials: 'include'
      })

      if (res.ok) {
        const data = await res.json()
        setMessages(data.messages)
      }
    } catch (error) {
      console.error('Failed to load messages:', error)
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

  const handleClockIn = async () => {
    try {
      const res = await fetch('/api/attendance/clock-in', {
        method: 'POST',
        credentials: 'include'
      })

      const data = await res.json()

      if (!res.ok) {
        toast.error(data.error || 'Failed to clock in')
        return
      }

      toast.success('Clocked in successfully')
      await loadDashboardData()
    } catch (error) {
      toast.error('Failed to clock in')
    }
  }

  const handleClockOut = async () => {
    try {
      const res = await fetch('/api/attendance/clock-out', {
        method: 'POST',
        credentials: 'include'
      })

      const data = await res.json()

      if (!res.ok) {
        toast.error(data.error || 'Failed to clock out')
        return
      }

      toast.success('Clocked out successfully')
      await loadDashboardData()
    } catch (error) {
      toast.error('Failed to clock out')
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

  const applyLeave = async (e) => {
    e.preventDefault()
    const formData = new FormData(e.target)
    
    try {
      const res = await fetch('/api/leaves', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          from_date: formData.get('from_date'),
          to_date: formData.get('to_date'),
          reason: formData.get('reason')
        })
      })

      if (!res.ok) {
        toast.error('Failed to apply leave')
        return
      }

      toast.success('Leave applied successfully')
      setLeaveDialog(false)
      await loadDashboardData()
      e.target.reset()
    } catch (error) {
      toast.error('Failed to apply leave')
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
          content: formData.get('content')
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

  const sendMessage = async (e) => {
    e.preventDefault()
    const formData = new FormData(e.target)
    const message = formData.get('message')
    
    if (!message || !selectedUser) return
    
    try {
      const res = await fetch('/api/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          receiver_id: selectedUser.id,
          message
        })
      })

      if (!res.ok) {
        toast.error('Failed to send message')
        return
      }

      e.target.reset()
      await loadMessages()
    } catch (error) {
      toast.error('Failed to send message')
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
            <h1 className="text-2xl font-bold text-slate-900">Employee Dashboard</h1>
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
          <TabsList className="grid w-full grid-cols-6">
            <TabsTrigger value="dashboard"><LayoutDashboard className="h-4 w-4 mr-2" />Dashboard</TabsTrigger>
            <TabsTrigger value="tasks"><ClipboardList className="h-4 w-4 mr-2" />My Tasks</TabsTrigger>
            <TabsTrigger value="attendance"><Clock className="h-4 w-4 mr-2" />Attendance</TabsTrigger>
            <TabsTrigger value="leaves"><Calendar className="h-4 w-4 mr-2" />Leaves</TabsTrigger>
            <TabsTrigger value="messages"><MessageSquare className="h-4 w-4 mr-2" />Chat</TabsTrigger>
            <TabsTrigger value="notes"><FileText className="h-4 w-4 mr-2" />Notes</TabsTrigger>
          </TabsList>

          {/* Dashboard Tab */}
          <TabsContent value="dashboard" className="space-y-6">
            <div className="grid gap-4 md:grid-cols-3">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Tasks Pending</CardTitle>
                  <ClipboardList className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{stats?.tasksToday || 0}</div>
                </CardContent>
              </Card>
              
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Unread Messages</CardTitle>
                  <MessageSquare className="h-4 w-4 text-blue-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{stats?.unreadMessages || 0}</div>
                </CardContent>
              </Card>
              
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Attendance Today</CardTitle>
                  <Clock className="h-4 w-4 text-green-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-sm font-medium">
                    {todayAttendance ? (
                      todayAttendance.clock_out ? (
                        <Badge>Clocked Out</Badge>
                      ) : (
                        <Badge variant="default">Clocked In</Badge>
                      )
                    ) : (
                      <Badge variant="outline">Not Clocked In</Badge>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Quick Actions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {!todayAttendance && (
                  <Button onClick={handleClockIn} className="w-full">
                    <Clock className="mr-2 h-4 w-4" />
                    Clock In
                  </Button>
                )}
                {todayAttendance && !todayAttendance.clock_out && (
                  <Button onClick={handleClockOut} variant="outline" className="w-full">
                    <Clock className="mr-2 h-4 w-4" />
                    Clock Out
                  </Button>
                )}
                <Button 
                  variant="outline" 
                  className="w-full"
                  onClick={() => setLeaveDialog(true)}
                >
                  <Calendar className="mr-2 h-4 w-4" />
                  Apply Leave
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>My Recent Tasks</CardTitle>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[300px]">
                  <div className="space-y-3">
                    {tasks.slice(0, 5).map(task => (
                      <div key={task.id} className="flex items-start justify-between border-b pb-2">
                        <div className="flex-1">
                          <p className="font-medium text-sm">{task.title}</p>
                          <p className="text-xs text-muted-foreground">{task.description}</p>
                        </div>
                        <Badge variant={task.status === 'done' ? 'default' : 'secondary'}>
                          {task.status}
                        </Badge>
                      </div>
                    ))}
                    {tasks.length === 0 && (
                      <p className="text-sm text-muted-foreground text-center py-4">No tasks assigned</p>
                    )}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Tasks Tab */}
          <TabsContent value="tasks" className="space-y-4">
            <h2 className="text-2xl font-bold">My Tasks</h2>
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
                          {task.deadline && (
                            <p className="text-sm text-muted-foreground">
                              Due: {format(new Date(task.deadline), 'MMM dd, yyyy')}
                            </p>
                          )}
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

          {/* Attendance Tab */}
          <TabsContent value="attendance" className="space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="text-2xl font-bold">Attendance</h2>
              <div className="flex gap-2">
                {!todayAttendance && (
                  <Button onClick={handleClockIn}>
                    <Clock className="mr-2 h-4 w-4" />
                    Clock In
                  </Button>
                )}
                {todayAttendance && !todayAttendance.clock_out && (
                  <Button onClick={handleClockOut} variant="outline">
                    <Clock className="mr-2 h-4 w-4" />
                    Clock Out
                  </Button>
                )}
              </div>
            </div>

            {todayAttendance && (
              <Card>
                <CardHeader>
                  <CardTitle>Today's Attendance</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <p><strong>Clock In:</strong> {format(new Date(todayAttendance.clock_in), 'hh:mm a')}</p>
                    <p><strong>Clock Out:</strong> {todayAttendance.clock_out ? format(new Date(todayAttendance.clock_out), 'hh:mm a') : 'Not clocked out'}</p>
                    <p><strong>Total Hours:</strong> {todayAttendance.total_hours?.toFixed(2) || '-'} hrs</p>
                  </div>
                </CardContent>
              </Card>
            )}

            <Card>
              <CardHeader>
                <CardTitle>Attendance History</CardTitle>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[400px]">
                  <div className="space-y-2">
                    {attendance.map(record => (
                      <div key={record.id} className="border-b pb-2">
                        <div className="flex justify-between">
                          <span className="font-medium">{format(new Date(record.date), 'MMM dd, yyyy')}</span>
                          <span className="text-muted-foreground">{record.total_hours?.toFixed(2) || '-'} hrs</span>
                        </div>
                        <div className="text-sm text-muted-foreground">
                          {format(new Date(record.clock_in), 'hh:mm a')} - {record.clock_out ? format(new Date(record.clock_out), 'hh:mm a') : 'Active'}
                        </div>
                      </div>
                    ))}
                    {attendance.length === 0 && (
                      <p className="text-sm text-muted-foreground text-center py-4">No attendance records</p>
                    )}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Leaves Tab */}
          <TabsContent value="leaves" className="space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="text-2xl font-bold">Leave Management</h2>
              <Dialog open={leaveDialog} onOpenChange={setLeaveDialog}>
                <DialogTrigger asChild>
                  <Button>
                    <Plus className="mr-2 h-4 w-4" />
                    Apply Leave
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Apply for Leave</DialogTitle>
                  </DialogHeader>
                  <form onSubmit={applyLeave} className="space-y-4">
                    <div>
                      <Label htmlFor="from_date">From Date</Label>
                      <Input id="from_date" name="from_date" type="date" required />
                    </div>
                    <div>
                      <Label htmlFor="to_date">To Date</Label>
                      <Input id="to_date" name="to_date" type="date" required />
                    </div>
                    <div>
                      <Label htmlFor="reason">Reason</Label>
                      <Textarea id="reason" name="reason" required />
                    </div>
                    <Button type="submit" className="w-full">Submit Application</Button>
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
                        <th className="text-left p-4 font-medium">From</th>
                        <th className="text-left p-4 font-medium">To</th>
                        <th className="text-left p-4 font-medium">Reason</th>
                        <th className="text-left p-4 font-medium">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {leaves.map(leave => (
                        <tr key={leave.id} className="border-b">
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
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {leaves.length === 0 && (
                    <p className="text-center text-muted-foreground py-8">No leave applications</p>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Messages Tab */}
          <TabsContent value="messages" className="space-y-4">
            <h2 className="text-2xl font-bold">Team Chat</h2>
            <div className="grid md:grid-cols-4 gap-4">
              <Card className="md:col-span-1">
                <CardHeader>
                  <CardTitle className="text-lg">Colleagues</CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  <ScrollArea className="h-[500px]">
                    {users.map(usr => (
                      <div
                        key={usr.id}
                        className={`p-4 border-b cursor-pointer hover:bg-muted ${selectedUser?.id === usr.id ? 'bg-muted' : ''}`}
                        onClick={() => setSelectedUser(usr)}
                      >
                        <p className="font-medium">{usr.name}</p>
                        <p className="text-xs text-muted-foreground">{usr.email}</p>
                        <Badge variant={usr.status === 'online' ? 'default' : 'outline'} className="mt-1">
                          {usr.status}
                        </Badge>
                      </div>
                    ))}
                  </ScrollArea>
                </CardContent>
              </Card>

              <Card className="md:col-span-3">
                {selectedUser ? (
                  <>
                    <CardHeader>
                      <CardTitle>Chat with {selectedUser.name}</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ScrollArea className="h-[400px] mb-4 border rounded-lg p-4">
                        <div className="space-y-4">
                          {messages.map(msg => (
                            <div
                              key={msg.id}
                              className={`flex ${msg.sender_id === user?.id ? 'justify-end' : 'justify-start'}`}
                            >
                              <div
                                className={`max-w-[70%] rounded-lg p-3 ${
                                  msg.sender_id === user?.id
                                    ? 'bg-primary text-primary-foreground'
                                    : 'bg-muted'
                                }`}
                              >
                                <p className="text-sm">{msg.message}</p>
                                <p className="text-xs opacity-70 mt-1">
                                  {format(new Date(msg.created_at), 'hh:mm a')}
                                </p>
                              </div>
                            </div>
                          ))}
                          {messages.length === 0 && (
                            <p className="text-center text-muted-foreground py-8">No messages yet. Start the conversation!</p>
                          )}
                        </div>
                      </ScrollArea>
                      <form onSubmit={sendMessage} className="flex gap-2">
                        <Input
                          name="message"
                          placeholder="Type a message..."
                          required
                        />
                        <Button type="submit" size="icon">
                          <Send className="h-4 w-4" />
                        </Button>
                      </form>
                    </CardContent>
                  </>
                ) : (
                  <CardContent className="flex items-center justify-center h-[500px]">
                    <p className="text-muted-foreground">Select a colleague to start chatting</p>
                  </CardContent>
                )}
              </Card>
            </div>
          </TabsContent>

          {/* Notes Tab */}
          <TabsContent value="notes" className="space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="text-2xl font-bold">My Notes</h2>
              <Dialog open={noteDialog} onOpenChange={setNoteDialog}>
                <DialogTrigger asChild>
                  <Button>
                    <Plus className="mr-2 h-4 w-4" />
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
