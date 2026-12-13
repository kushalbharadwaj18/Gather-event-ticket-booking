import express from 'express'
import cors from 'cors'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'
import { Booking, Event, User } from './models.js'
import { normalizeRegistrationInput } from './domain/authRules.js'
import { assertAvailableTickets, assertCanCancel, assertEventIsUpcoming, assertUniqueEventCode } from './domain/eventRules.js'
import { requireAdmin, requireAuth } from './middleware.js'

export const app = express()
app.use(cors({ origin: process.env.CLIENT_ORIGIN?.split(',') ?? true }))
app.use(express.json())

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }))

app.post('/api/auth/register', async (req, res, next) => {
  try {
    let registration
    try {
      registration = normalizeRegistrationInput(req.body)
    } catch (error) {
      return res.status(400).json({ message: error.message })
    }
    const passwordHash = await bcrypt.hash(registration.password, 12)
    const user = await User.create({
      name: registration.name,
      email: registration.email,
      passwordHash,
    })
    const token = signToken(user)
    res.status(201).json({ token, user: publicUser(user) })
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: 'An account with this email already exists' })
    next(error)
  }
})

app.post('/api/auth/login', async (req, res, next) => {
  try {
    const { email, password } = req.body
    const user = await User.findOne({ email: email?.toLowerCase().trim() }).select('+passwordHash')
    if (!user || typeof password !== 'string' || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ message: 'Email or password is incorrect' })
    }
    res.json({ token: signToken(user), user: publicUser(user) })
  } catch (error) {
    next(error)
  }
})

app.get('/api/events', requireAuth, listEvents)
app.get('/api/events/search', requireAuth, listEvents)
app.post('/api/events', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const event = await Event.create(normalizeEvent(req.body))
    res.status(201).json({ event })
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: 'An event with this event code already exists' })
    next(error)
  }
})
app.put('/api/events/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const event = await Event.findByIdAndUpdate(req.params.id, normalizeEvent(req.body), { new: true, runValidators: true })
    if (!event) return res.status(404).json({ message: 'Event not found' })
    res.json({ event })
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: 'An event with this event code already exists' })
    next(error)
  }
})
app.delete('/api/events/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const event = await Event.findByIdAndDelete(req.params.id)
    if (!event) return res.status(404).json({ message: 'Event not found' })
    res.status(204).end()
  } catch (error) {
    next(error)
  }
})
app.post('/api/events/:id/add-seats', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const { seats } = req.body
    if (!Number.isInteger(seats) || seats < 1) return res.status(400).json({ message: 'Seats must be a whole number of at least 1' })
    const event = await Event.findByIdAndUpdate(req.params.id, { $inc: { seatsAvailable: seats } }, { new: true })
    if (!event) return res.status(404).json({ message: 'Event not found' })
    res.json({ event })
  } catch (error) {
    next(error)
  }
})
app.post('/api/events/:id/book', requireAuth, async (req, res, next) => {
  try {
    const event = await Event.findById(req.params.id)
    if (!event) return res.status(404).json({ message: 'Event not found' })
    assertAvailableTickets(req.body.tickets, event.seatsAvailable)
    assertEventIsUpcoming(event.eventDate)

    const reserved = await Event.findOneAndUpdate(
      { _id: event._id, eventDate: { $gt: new Date() }, seatsAvailable: { $gte: req.body.tickets } },
      { $inc: { seatsAvailable: -req.body.tickets } },
      { new: true },
    )
    if (!reserved) {
      const current = await Event.findById(event._id)
      if (!current) return res.status(404).json({ message: 'Event not found' })
      assertEventIsUpcoming(current.eventDate)
      throw new Error('Not enough seats available')
    }

    try {
      const booking = await Booking.create({
        user: req.auth.sub,
        event: event._id,
        tickets: req.body.tickets,
        totalPrice: event.ticketPrice * req.body.tickets,
      })
      res.status(201).json({ booking })
    } catch (error) {
      await Event.updateOne({ _id: event._id }, { $inc: { seatsAvailable: req.body.tickets } })
      throw error
    }
  } catch (error) {
    next(error)
  }
})

app.get('/api/bookings/me', requireAuth, async (req, res, next) => {
  try {
    const bookings = await Booking.find({ user: req.auth.sub }).populate('event').sort({ createdAt: -1 })
    res.json({ bookings })
  } catch (error) {
    next(error)
  }
})
app.post('/api/bookings/:id/cancel', requireAuth, async (req, res, next) => {
  try {
    const booking = await Booking.findOne({ _id: req.params.id, user: req.auth.sub }).populate('event')
    if (!booking) return res.status(404).json({ message: 'Booking not found' })
    if (!booking.event) return res.status(409).json({ message: 'The event for this booking no longer exists' })
    assertCanCancel(booking.status, booking.event.eventDate)

    const cancelled = await Booking.findOneAndUpdate(
      { _id: booking._id, user: req.auth.sub, status: 'confirmed' },
      { $set: { status: 'cancelled' } },
      { new: true },
    )
    if (!cancelled) return res.status(409).json({ message: 'This booking has already been cancelled' })
    try {
      await Event.updateOne({ _id: booking.event._id }, { $inc: { seatsAvailable: booking.tickets } })
    } catch (error) {
      await Booking.updateOne({ _id: booking._id, status: 'cancelled' }, { $set: { status: 'confirmed' } })
      throw error
    }
    res.json({ booking: cancelled })
  } catch (error) {
    next(error)
  }
})

app.use((error, _req, res, _next) => {
  if (error instanceof mongoose.Error.ValidationError || error instanceof mongoose.Error.CastError) {
    return res.status(400).json({ message: error.message })
  }
  const status = error.statusCode ?? 400
  res.status(status).json({ message: error.message || 'An unexpected error occurred' })
})

function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role, name: user.name }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  })
}

function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email, role: user.role }
}

function normalizeEvent(body) {
  return {
    eventCode: body.eventCode,
    name: body.name,
    venue: body.venue,
    category: body.category,
    eventDate: body.eventDate,
    ticketPrice: body.ticketPrice,
    seatsAvailable: body.seatsAvailable,
    description: body.description,
    imageUrl: body.imageUrl,
  }
}

async function listEvents(req, res, next) {
  try {
    const filters = { eventDate: { $gt: new Date() } }
    const phrase = req.query.q?.trim()
    if (phrase) {
      const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      filters.$or = ['name', 'venue', 'eventCode'].map((field) => ({ [field]: { $regex: escaped, $options: 'i' } }))
    }
    if (req.query.category) filters.category = req.query.category
    if (req.query.from || req.query.to) {
      filters.eventDate = { ...filters.eventDate }
      if (req.query.from) filters.eventDate.$gte = new Date(req.query.from)
      if (req.query.to) filters.eventDate.$lte = new Date(req.query.to)
    }
    if (req.query.minPrice || req.query.maxPrice) {
      filters.ticketPrice = {}
      if (req.query.minPrice) filters.ticketPrice.$gte = Number(req.query.minPrice)
      if (req.query.maxPrice) filters.ticketPrice.$lte = Number(req.query.maxPrice)
    }
    const events = await Event.find(filters).sort({ eventDate: 1 })
    res.json({ events })
  } catch (error) {
    next(error)
  }
}
