import { DataTypes } from 'sequelize'
import sequelize from '../db.js'
import { v4 as uuidv4 } from 'uuid'
import User from './User.js'

const Task = sequelize.define('Task', {
  id: {
    type: DataTypes.UUID,
    defaultValue: () => uuidv4(),
    primaryKey: true
  },
  title: {
    type: DataTypes.STRING,
    allowNull: false
  },
  description: {
    type: DataTypes.TEXT
  },
  status: {
    type: DataTypes.ENUM('todo', 'progress', 'testing', 'done'),
    defaultValue: 'todo'
  },
  priority: {
    type: DataTypes.ENUM('low', 'medium', 'high', 'urgent'),
    defaultValue: 'medium'
  },
  deadline: {
    type: DataTypes.DATE
  },
  assigned_to: {
    type: DataTypes.UUID,
    references: {
      model: User,
      key: 'id'
    }
  },
  created_by: {
    type: DataTypes.UUID,
    allowNull: false,
    references: {
      model: User,
      key: 'id'
    }
  }
}, {
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at'
})

Task.belongsTo(User, { foreignKey: 'assigned_to', as: 'assignee' })
Task.belongsTo(User, { foreignKey: 'created_by', as: 'creator' })

export default Task
