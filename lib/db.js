import { Sequelize } from 'sequelize'

const sequelize = new Sequelize(process.env.DATABASE_URL, {
  dialect: 'postgres',
  logging: false,
  pool: {
    max: 10,
    min: 0,
    acquire: 30000,
    idle: 10000
  }
})

export default sequelize

export async function initDatabase() {
  try {
    await sequelize.authenticate()
    console.log('✅ Database connected successfully')
    
    await sequelize.sync({ alter: true })
    console.log('✅ Database models synced')
  } catch (error) {
    console.error('❌ Unable to connect to database:', error)
    throw error
  }
}
