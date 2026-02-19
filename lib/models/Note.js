import { DataTypes } from 'sequelize'
import sequelize from '../db.js'
import { v4 as uuidv4 } from 'uuid'
import User from './User.js'

const Note = sequelize.define('Note', {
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
  title: {
    type: DataTypes.STRING,
    allowNull: false
  },
  content: {
    type: DataTypes.TEXT
  },
  is_shared: {
    type: DataTypes.BOOLEAN,
    defaultValue: false
  }
}, {
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at'
})

Note.belongsTo(User, { foreignKey: 'user_id', as: 'user' })

export default Note
