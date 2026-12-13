import 'dotenv/config'
import bcrypt from 'bcryptjs'
import mongoose from 'mongoose'
import { app } from './app.js'
import { User } from './models.js'

const port = Number(process.env.PORT || 4000)

async function start() {
  if (!process.env.MONGODB_URI || !process.env.JWT_SECRET) {
    throw new Error('MONGODB_URI and JWT_SECRET must be configured')
  }
  await mongoose.connect(process.env.MONGODB_URI)

  if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
    const passwordHash = await bcrypt.hash(process.env.ADMIN_PASSWORD, 12)
    await User.findOneAndUpdate(
      { email: process.env.ADMIN_EMAIL.toLowerCase() },
      { $setOnInsert: { name: 'Event Admin', email: process.env.ADMIN_EMAIL, passwordHash, role: 'admin' } },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    )
  }

  app.listen(port, () => console.log(`Event booking API listening on http://localhost:${port}`))
}

start().catch((error) => {
  console.error('Unable to start API:', error.message)
  process.exitCode = 1
})
