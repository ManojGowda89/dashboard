import 'dotenv/config'
import sequelize, { initDatabase } from './lib/db.js'
import { User } from './lib/models/index.js'

async function setup() {
  try {
    console.log('🚀 Initializing database...')
    await initDatabase()
    
    console.log('👤 Creating demo users...')
    
    // Check if admin exists
    const adminExists = await User.findOne({ where: { email: 'admin@company.com' } })
    
    if (!adminExists) {
      await User.create({
        name: 'Admin User',
        email: 'admin@company.com',
        password_hash: 'admin123',
        role: 'admin'
      })
      console.log('✅ Admin user created: admin@company.com / admin123')
    } else {
      console.log('ℹ️  Admin user already exists')
    }
    
    // Check if employee exists
    const employeeExists = await User.findOne({ where: { email: 'john@company.com' } })
    
    if (!employeeExists) {
      await User.create({
        name: 'John Doe',
        email: 'john@company.com',
        password_hash: 'john123',
        role: 'employee'
      })
      console.log('✅ Employee user created: john@company.com / john123')
    } else {
      console.log('ℹ️  Employee user already exists')
    }
    
    console.log('\n✨ Setup complete! You can now login with:')
    console.log('   Admin: admin@company.com / admin123')
    console.log('   Employee: john@company.com / john123')
    
    await sequelize.close()
    process.exit(0)
  } catch (error) {
    console.error('❌ Setup failed:', error)
    process.exit(1)
  }
}

setup()
