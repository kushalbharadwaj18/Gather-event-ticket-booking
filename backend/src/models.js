import mongoose from 'mongoose'

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ['user', 'admin'], default: 'user' },
}, { timestamps: true })

const eventSchema = new mongoose.Schema({
  eventCode: { type: String, required: true, unique: true, uppercase: true, trim: true },
  name: { type: String, required: true, trim: true },
  venue: { type: String, required: true, trim: true },
  category: { type: String, required: true, enum: ['concert', 'conference', 'sports', 'theatre', 'festival', 'other'] },
  eventDate: { type: Date, required: true },
  ticketPrice: { type: Number, required: true, min: 0 },
  seatsAvailable: { type: Number, required: true, min: 0, validate: Number.isInteger },
  description: { type: String, default: '' },
  imageUrl: { type: String, default: '' },
}, { timestamps: true })

eventSchema.index({ eventDate: 1, category: 1 })

const bookingSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true },
  tickets: { type: Number, required: true, min: 1, validate: Number.isInteger },
  totalPrice: { type: Number, required: true, min: 0 },
  status: { type: String, enum: ['confirmed', 'cancelled'], default: 'confirmed' },
}, { timestamps: true })

export const User = mongoose.model('User', userSchema)
export const Event = mongoose.model('Event', eventSchema)
export const Booking = mongoose.model('Booking', bookingSchema)
