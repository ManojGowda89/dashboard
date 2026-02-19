import { NextResponse } from 'next/server'
import { initDatabase } from '@/lib/db'
import { User, Session, Task, Message, Attendance, Leave, Note } from '@/lib/models'
import { generateToken, createSession, validateSession, logout, logoutAll } from '@/lib/auth'
import { cookies } from 'next/headers'
import { Op } from 'sequelize'

// Initialize database
let dbInitialized = false
async function ensureDBInit() {
  if (!dbInitialized) {
    await initDatabase()
    dbInitialized = true
  }
}

function handleCORS(response) {
  response.headers.set('Access-Control-Allow-Origin', process.env.CORS_ORIGINS || '*')
  response.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, PATCH, OPTIONS')
  response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  response.headers.set('Access-Control-Allow-Credentials', 'true')
  return response
}

export async function OPTIONS() {
  return handleCORS(new NextResponse(null, { status: 200 }))
}

async function getAuthUser(request) {
  const cookieStore = cookies()
  const token = cookieStore.get('auth_token')?.value
  
  if (!token) return null
  
  return await validateSession(token)
}

function requireAuth(user, requiredRole = null) {
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  
  if (!user.is_active) {
    return NextResponse.json({ error: 'Account is deactivated' }, { status: 403 })
  }
  
  if (requiredRole && user.role !== requiredRole) {
    return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 })
  }
  
  return null
}

async function handleRoute(request, { params }) {
  await ensureDBInit()
  
  const { path = [] } = params
  const route = `/${path.join('/')}`
  const method = request.method

  try {
    // ==================== AUTH ROUTES ====================
    
    // POST /api/auth/login
    if (route === '/auth/login' && method === 'POST') {
      const { email, password } = await request.json()
      
      const user = await User.findOne({ where: { email } })
      if (!user || !(await user.comparePassword(password))) {
        return handleCORS(NextResponse.json({ error: 'Invalid credentials' }, { status: 401 }))
      }
      
      if (!user.is_active) {
        return handleCORS(NextResponse.json({ error: 'Account is deactivated' }, { status: 403 }))
      }
      
      const token = generateToken(user)
      const userAgent = request.headers.get('user-agent') || 'Unknown'
      const ip = request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || 'Unknown'
      
      await createSession(user.id, token, userAgent, ip)
      
      // Update user status to online
      await user.update({ status: 'online' })
      
      const response = NextResponse.json({
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          status: user.status
        },
        token
      })
      
      response.cookies.set('auth_token', token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 7 * 24 * 60 * 60
      })
      
      return handleCORS(response)
    }
    
    // POST /api/auth/logout
    if (route === '/auth/logout' && method === 'POST') {
      const cookieStore = cookies()
      const token = cookieStore.get('auth_token')?.value
      
      if (token) {
        await logout(token)
        
        // Update user status to offline
        const session = await Session.findOne({ where: { token } })
        if (session) {
          await User.update({ status: 'offline' }, { where: { id: session.user_id } })
        }
      }
      
      const response = NextResponse.json({ message: 'Logged out successfully' })
      response.cookies.delete('auth_token')
      
      return handleCORS(response)
    }
    
    // POST /api/auth/logout-all
    if (route === '/auth/logout-all' && method === 'POST') {
      const user = await getAuthUser(request)
      const authError = requireAuth(user)
      if (authError) return handleCORS(authError)
      
      await logoutAll(user.id)
      await user.update({ status: 'offline' })
      
      const response = NextResponse.json({ message: 'Logged out from all devices' })
      response.cookies.delete('auth_token')
      
      return handleCORS(response)
    }
    
    // GET /api/auth/me
    if (route === '/auth/me' && method === 'GET') {
      const user = await getAuthUser(request)
      const authError = requireAuth(user)
      if (authError) return handleCORS(authError)
      
      return handleCORS(NextResponse.json({ user }))
    }
    
    // ==================== USER ROUTES ====================
    
    // POST /api/users (Admin only - create user)
    if (route === '/users' && method === 'POST') {
      const user = await getAuthUser(request)
      const authError = requireAuth(user, 'admin')
      if (authError) return handleCORS(authError)
      
      const { name, email, password, role } = await request.json()
      
      const existingUser = await User.findOne({ where: { email } })
      if (existingUser) {
        return handleCORS(NextResponse.json({ error: 'Email already exists' }, { status: 400 }))
      }
      
      const newUser = await User.create({
        name,
        email,
        password_hash: password,
        role: role || 'employee'
      })
      
      return handleCORS(NextResponse.json({
        user: {
          id: newUser.id,
          name: newUser.name,
          email: newUser.email,
          role: newUser.role,
          status: newUser.status,
          is_active: newUser.is_active
        }
      }, { status: 201 }))
    }
    
    // GET /api/users
    if (route === '/users' && method === 'GET') {
      const user = await getAuthUser(request)
      const authError = requireAuth(user)
      if (authError) return handleCORS(authError)
      
      const users = await User.findAll({
        attributes: ['id', 'name', 'email', 'role', 'status', 'is_active', 'created_at'],
        order: [['created_at', 'DESC']]
      })
      
      return handleCORS(NextResponse.json({ users }))
    }
    
    // PATCH /api/users/:id (Admin only - update user)
    if (route.match(/^\/users\/[^/]+$/) && method === 'PATCH') {
      const user = await getAuthUser(request)
      const authError = requireAuth(user, 'admin')
      if (authError) return handleCORS(authError)
      
      const userId = route.split('/')[2]
      const updates = await request.json()
      
      const targetUser = await User.findByPk(userId)
      if (!targetUser) {
        return handleCORS(NextResponse.json({ error: 'User not found' }, { status: 404 }))
      }
      
      await targetUser.update(updates)
      
      return handleCORS(NextResponse.json({ user: targetUser }))
    }
    
    // DELETE /api/users/:id (Admin only - deactivate user)
    if (route.match(/^\/users\/[^/]+$/) && method === 'DELETE') {
      const user = await getAuthUser(request)
      const authError = requireAuth(user, 'admin')
      if (authError) return handleCORS(authError)
      
      const userId = route.split('/')[2]
      
      const targetUser = await User.findByPk(userId)
      if (!targetUser) {
        return handleCORS(NextResponse.json({ error: 'User not found' }, { status: 404 }))
      }
      
      await targetUser.update({ is_active: false })
      await logoutAll(userId)
      
      return handleCORS(NextResponse.json({ message: 'User deactivated' }))
    }
    
    // ==================== TASK ROUTES ====================
    
    // POST /api/tasks
    if (route === '/tasks' && method === 'POST') {
      const user = await getAuthUser(request)
      const authError = requireAuth(user)
      if (authError) return handleCORS(authError)
      
      const { title, description, status, priority, deadline, assigned_to } = await request.json()
      
      const task = await Task.create({
        title,
        description,
        status: status || 'todo',
        priority: priority || 'medium',
        deadline,
        assigned_to,
        created_by: user.id
      })
      
      const taskWithRelations = await Task.findByPk(task.id, {
        include: [
          { model: User, as: 'assignee', attributes: ['id', 'name', 'email'] },
          { model: User, as: 'creator', attributes: ['id', 'name', 'email'] }
        ]
      })
      
      return handleCORS(NextResponse.json({ task: taskWithRelations }, { status: 201 }))
    }
    
    // GET /api/tasks
    if (route === '/tasks' && method === 'GET') {
      const user = await getAuthUser(request)
      const authError = requireAuth(user)
      if (authError) return handleCORS(authError)
      
      const whereClause = user.role === 'employee' ? {
        [Op.or]: [{ assigned_to: user.id }, { created_by: user.id }]
      } : {}
      
      const tasks = await Task.findAll({
        where: whereClause,
        include: [
          { model: User, as: 'assignee', attributes: ['id', 'name', 'email'] },
          { model: User, as: 'creator', attributes: ['id', 'name', 'email'] }
        ],
        order: [['created_at', 'DESC']]
      })
      
      return handleCORS(NextResponse.json({ tasks }))
    }
    
    // PATCH /api/tasks/:id
    if (route.match(/^\/tasks\/[^/]+$/) && method === 'PATCH') {
      const user = await getAuthUser(request)
      const authError = requireAuth(user)
      if (authError) return handleCORS(authError)
      
      const taskId = route.split('/')[2]
      const updates = await request.json()
      
      const task = await Task.findByPk(taskId)
      if (!task) {
        return handleCORS(NextResponse.json({ error: 'Task not found' }, { status: 404 }))
      }
      
      // Check permissions
      if (user.role !== 'admin' && task.assigned_to !== user.id && task.created_by !== user.id) {
        return handleCORS(NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 }))
      }
      
      await task.update(updates)
      
      const updatedTask = await Task.findByPk(taskId, {
        include: [
          { model: User, as: 'assignee', attributes: ['id', 'name', 'email'] },
          { model: User, as: 'creator', attributes: ['id', 'name', 'email'] }
        ]
      })
      
      return handleCORS(NextResponse.json({ task: updatedTask }))
    }
    
    // ==================== MESSAGE ROUTES ====================
    
    // POST /api/messages
    if (route === '/messages' && method === 'POST') {
      const user = await getAuthUser(request)
      const authError = requireAuth(user)
      if (authError) return handleCORS(authError)
      
      const { receiver_id, message } = await request.json()
      
      const newMessage = await Message.create({
        sender_id: user.id,
        receiver_id,
        message
      })
      
      const messageWithRelations = await Message.findByPk(newMessage.id, {
        include: [
          { model: User, as: 'sender', attributes: ['id', 'name', 'email'] },
          { model: User, as: 'receiver', attributes: ['id', 'name', 'email'] }
        ]
      })
      
      return handleCORS(NextResponse.json({ message: messageWithRelations }, { status: 201 }))
    }
    
    // GET /api/messages?user_id=xxx
    if (route === '/messages' && method === 'GET') {
      const user = await getAuthUser(request)
      const authError = requireAuth(user)
      if (authError) return handleCORS(authError)
      
      const { searchParams } = new URL(request.url)
      const otherUserId = searchParams.get('user_id')
      
      if (!otherUserId) {
        return handleCORS(NextResponse.json({ error: 'user_id is required' }, { status: 400 }))
      }
      
      const messages = await Message.findAll({
        where: {
          [Op.or]: [
            { sender_id: user.id, receiver_id: otherUserId },
            { sender_id: otherUserId, receiver_id: user.id }
          ]
        },
        include: [
          { model: User, as: 'sender', attributes: ['id', 'name', 'email'] },
          { model: User, as: 'receiver', attributes: ['id', 'name', 'email'] }
        ],
        order: [['created_at', 'ASC']]
      })
      
      // Mark messages as read
      await Message.update(
        { is_read: true },
        {
          where: {
            sender_id: otherUserId,
            receiver_id: user.id,
            is_read: false
          }
        }
      )
      
      return handleCORS(NextResponse.json({ messages }))
    }
    
    // GET /api/messages/unread-count
    if (route === '/messages/unread-count' && method === 'GET') {
      const user = await getAuthUser(request)
      const authError = requireAuth(user)
      if (authError) return handleCORS(authError)
      
      const count = await Message.count({
        where: {
          receiver_id: user.id,
          is_read: false
        }
      })
      
      return handleCORS(NextResponse.json({ count }))
    }
    
    // ==================== ATTENDANCE ROUTES ====================
    
    // POST /api/attendance/clock-in
    if (route === '/attendance/clock-in' && method === 'POST') {
      const user = await getAuthUser(request)
      const authError = requireAuth(user)
      if (authError) return handleCORS(authError)
      
      const today = new Date().toISOString().split('T')[0]
      
      const existing = await Attendance.findOne({
        where: {
          user_id: user.id,
          date: today,
          clock_out: null
        }
      })
      
      if (existing) {
        return handleCORS(NextResponse.json({ error: 'Already clocked in' }, { status: 400 }))
      }
      
      const attendance = await Attendance.create({
        user_id: user.id,
        clock_in: new Date(),
        date: today
      })
      
      return handleCORS(NextResponse.json({ attendance }, { status: 201 }))
    }
    
    // POST /api/attendance/clock-out
    if (route === '/attendance/clock-out' && method === 'POST') {
      const user = await getAuthUser(request)
      const authError = requireAuth(user)
      if (authError) return handleCORS(authError)
      
      const today = new Date().toISOString().split('T')[0]
      
      const attendance = await Attendance.findOne({
        where: {
          user_id: user.id,
          date: today,
          clock_out: null
        }
      })
      
      if (!attendance) {
        return handleCORS(NextResponse.json({ error: 'No active clock-in found' }, { status: 400 }))
      }
      
      const clockOut = new Date()
      const hours = (clockOut - new Date(attendance.clock_in)) / (1000 * 60 * 60)
      
      await attendance.update({
        clock_out: clockOut,
        total_hours: parseFloat(hours.toFixed(2))
      })
      
      return handleCORS(NextResponse.json({ attendance }))
    }
    
    // GET /api/attendance
    if (route === '/attendance' && method === 'GET') {
      const user = await getAuthUser(request)
      const authError = requireAuth(user)
      if (authError) return handleCORS(authError)
      
      const whereClause = user.role === 'admin' ? {} : { user_id: user.id }
      
      const attendance = await Attendance.findAll({
        where: whereClause,
        include: [{ model: User, as: 'user', attributes: ['id', 'name', 'email'] }],
        order: [['date', 'DESC']],
        limit: 100
      })
      
      return handleCORS(NextResponse.json({ attendance }))
    }
    
    // GET /api/attendance/today
    if (route === '/attendance/today' && method === 'GET') {
      const user = await getAuthUser(request)
      const authError = requireAuth(user)
      if (authError) return handleCORS(authError)
      
      const today = new Date().toISOString().split('T')[0]
      
      const attendance = await Attendance.findOne({
        where: {
          user_id: user.id,
          date: today
        }
      })
      
      return handleCORS(NextResponse.json({ attendance }))
    }
    
    // ==================== LEAVE ROUTES ====================
    
    // POST /api/leaves
    if (route === '/leaves' && method === 'POST') {
      const user = await getAuthUser(request)
      const authError = requireAuth(user)
      if (authError) return handleCORS(authError)
      
      const { from_date, to_date, reason } = await request.json()
      
      const leave = await Leave.create({
        user_id: user.id,
        from_date,
        to_date,
        reason
      })
      
      return handleCORS(NextResponse.json({ leave }, { status: 201 }))
    }
    
    // GET /api/leaves
    if (route === '/leaves' && method === 'GET') {
      const user = await getAuthUser(request)
      const authError = requireAuth(user)
      if (authError) return handleCORS(authError)
      
      const whereClause = user.role === 'admin' ? {} : { user_id: user.id }
      
      const leaves = await Leave.findAll({
        where: whereClause,
        include: [
          { model: User, as: 'user', attributes: ['id', 'name', 'email'] },
          { model: User, as: 'reviewer', attributes: ['id', 'name', 'email'] }
        ],
        order: [['created_at', 'DESC']]
      })
      
      return handleCORS(NextResponse.json({ leaves }))
    }
    
    // PATCH /api/leaves/:id (Admin only - approve/reject)
    if (route.match(/^\/leaves\/[^/]+$/) && method === 'PATCH') {
      const user = await getAuthUser(request)
      const authError = requireAuth(user, 'admin')
      if (authError) return handleCORS(authError)
      
      const leaveId = route.split('/')[2]
      const { status } = await request.json()
      
      const leave = await Leave.findByPk(leaveId)
      if (!leave) {
        return handleCORS(NextResponse.json({ error: 'Leave not found' }, { status: 404 }))
      }
      
      await leave.update({
        status,
        reviewed_by: user.id
      })
      
      const updatedLeave = await Leave.findByPk(leaveId, {
        include: [
          { model: User, as: 'user', attributes: ['id', 'name', 'email'] },
          { model: User, as: 'reviewer', attributes: ['id', 'name', 'email'] }
        ]
      })
      
      return handleCORS(NextResponse.json({ leave: updatedLeave }))
    }
    
    // ==================== NOTE ROUTES ====================
    
    // POST /api/notes
    if (route === '/notes' && method === 'POST') {
      const user = await getAuthUser(request)
      const authError = requireAuth(user)
      if (authError) return handleCORS(authError)
      
      const { title, content, is_shared } = await request.json()
      
      const note = await Note.create({
        user_id: user.id,
        title,
        content,
        is_shared: is_shared || false
      })
      
      return handleCORS(NextResponse.json({ note }, { status: 201 }))
    }
    
    // GET /api/notes
    if (route === '/notes' && method === 'GET') {
      const user = await getAuthUser(request)
      const authError = requireAuth(user)
      if (authError) return handleCORS(authError)
      
      const whereClause = user.role === 'admin' ? 
        {} : 
        { [Op.or]: [{ user_id: user.id }, { is_shared: true }] }
      
      const notes = await Note.findAll({
        where: whereClause,
        include: [{ model: User, as: 'user', attributes: ['id', 'name', 'email'] }],
        order: [['created_at', 'DESC']]
      })
      
      return handleCORS(NextResponse.json({ notes }))
    }
    
    // PATCH /api/notes/:id
    if (route.match(/^\/notes\/[^/]+$/) && method === 'PATCH') {
      const user = await getAuthUser(request)
      const authError = requireAuth(user)
      if (authError) return handleCORS(authError)
      
      const noteId = route.split('/')[2]
      const updates = await request.json()
      
      const note = await Note.findByPk(noteId)
      if (!note) {
        return handleCORS(NextResponse.json({ error: 'Note not found' }, { status: 404 }))
      }
      
      if (note.user_id !== user.id && user.role !== 'admin') {
        return handleCORS(NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 }))
      }
      
      await note.update(updates)
      
      return handleCORS(NextResponse.json({ note }))
    }
    
    // DELETE /api/notes/:id
    if (route.match(/^\/notes\/[^/]+$/) && method === 'DELETE') {
      const user = await getAuthUser(request)
      const authError = requireAuth(user)
      if (authError) return handleCORS(authError)
      
      const noteId = route.split('/')[2]
      
      const note = await Note.findByPk(noteId)
      if (!note) {
        return handleCORS(NextResponse.json({ error: 'Note not found' }, { status: 404 }))
      }
      
      if (note.user_id !== user.id && user.role !== 'admin') {
        return handleCORS(NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 }))
      }
      
      await note.destroy()
      
      return handleCORS(NextResponse.json({ message: 'Note deleted' }))
    }
    
    // ==================== DASHBOARD STATS ====================
    
    // GET /api/stats (Admin dashboard)
    if (route === '/stats' && method === 'GET') {
      const user = await getAuthUser(request)
      const authError = requireAuth(user, 'admin')
      if (authError) return handleCORS(authError)
      
      const totalEmployees = await User.count()
      const activeUsers = await User.count({ where: { status: { [Op.ne]: 'offline' } } })
      const pendingLeaves = await Leave.count({ where: { status: 'pending' } })
      
      const today = new Date().toISOString().split('T')[0]
      const attendanceToday = await Attendance.count({ where: { date: today } })
      
      const activeSessions = await Session.count({ where: { is_active: true } })
      
      return handleCORS(NextResponse.json({
        totalEmployees,
        activeUsers,
        pendingLeaves,
        attendanceToday,
        activeSessions
      }))
    }
    
    // GET /api/stats/employee (Employee dashboard)
    if (route === '/stats/employee' && method === 'GET') {
      const user = await getAuthUser(request)
      const authError = requireAuth(user)
      if (authError) return handleCORS(authError)
      
      const tasksToday = await Task.count({
        where: {
          assigned_to: user.id,
          status: { [Op.ne]: 'done' }
        }
      })
      
      const unreadMessages = await Message.count({
        where: {
          receiver_id: user.id,
          is_read: false
        }
      })
      
      const today = new Date().toISOString().split('T')[0]
      const attendanceToday = await Attendance.findOne({
        where: {
          user_id: user.id,
          date: today
        }
      })
      
      return handleCORS(NextResponse.json({
        tasksToday,
        unreadMessages,
        attendanceStatus: attendanceToday ? (attendanceToday.clock_out ? 'clocked_out' : 'clocked_in') : 'not_clocked_in'
      }))
    }
    
    // Route not found
    return handleCORS(NextResponse.json({ error: `Route ${route} not found` }, { status: 404 }))
    
  } catch (error) {
    console.error('API Error:', error)
    return handleCORS(NextResponse.json({ error: error.message || 'Internal server error' }, { status: 500 }))
  }
}

export const GET = handleRoute
export const POST = handleRoute
export const PUT = handleRoute
export const DELETE = handleRoute
export const PATCH = handleRoute
