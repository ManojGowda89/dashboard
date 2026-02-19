import { DataTypes } from 'sequelize'
import sequelize from '../db.js'
import { v4 as uuidv4 } from 'uuid'
import User from './User.js'

const Attendance = sequelize.define('Attendance', {
  id: {
    type: DataTypes.UUID,
    defaultValue: () => uuidv4(),
    primaryKey: true
  },
  user_id: {
    type: DataTypes.UUID,
    allowNull: false,
    references: {
      model: User,
      key: 'id'
    }
  },
  clock_in: {
    type: DataTypes.DATE,
    allowNull: false
  },
  clock_out: {
    type: DataTypes.DATE
  },
  total_hours: {
    type: DataTypes.FLOAT,
    defaultValue: 0
  },
  date: {
    type: DataTypes.DATEONLY,
    allowNull: false
  }
}, {
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at'
})

Attendance.belongsTo(User, { foreignKey: 'user_id', as: 'user' })

export default Attendance
