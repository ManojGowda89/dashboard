import jwt from 'jsonwebtoken'
import { Session, User } from './models/index.js'
import { cookies } from 'next/headers'

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key'

export function generateToken(user) {
  return jwt.sign(
    { 
      id: user.id, 
      email: user.email, 
      role: user.role 
    },
    JWT_SECRET,
    { expiresIn: '7d' }
  )
}

export function verifyToken(token) {
  try {
    return jwt.verify(token, JWT_SECRET)
  } catch (error) {
    return null
  }
}

export async function createSession(userId, token, deviceInfo, ipAddress) {
  const expiresAt = new Date()
  expiresAt.setDate(expiresAt.getDate() + 7)

  const session = await Session.create({
    user_id: userId,
    token,
    device_info: deviceInfo,
    ip_address: ipAddress,
    expires_at: expiresAt
  })

  return session
}

export async function validateSession(token) {
  const decoded = verifyToken(token)
  if (!decoded) return null

  const session = await Session.findOne({
    where: {
      token,
      is_active: true
    },
    include: [{
      model: User,
      as: 'user',
      attributes: ['id', 'name', 'email', 'role', 'status', 'is_active']
    }]
  })

  if (!session) return null
  if (new Date() > new Date(session.expires_at)) {
    await session.update({ is_active: false })
    return null
  }

  await session.update({ last_activity: new Date() })

  return session.user
}

export async function getCurrentUser(request) {
  try {
    const cookieStore = cookies()
    const token = cookieStore.get('auth_token')?.value

    if (!token) return null

    const user = await validateSession(token)
    return user
  } catch (error) {
    console.error('Get current user error:', error)
    return null
  }
}

export async function logout(token) {
  await Session.update(
    { is_active: false },
    { where: { token } }
  )
}

export async function logoutAll(userId) {
  await Session.update(
    { is_active: false },
    { where: { user_id: userId } }
  )
}
