import { useEffect, useState } from 'react'
import {
  ArrowDownRight,
  ArrowRight,
  CalendarDays,
  Check,
  ChevronDown,
  CircleUserRound,
  Clock3,
  Compass,
  LogOut,
  MapPin,
  Minus,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  Ticket,
  X,
} from 'lucide-react'
import './App.css'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000'
const categories = ['All events', 'Concert', 'Festival', 'Sports', 'Theatre', 'Conference']
const categoryImages = {
  concert: 'https://images.unsplash.com/photo-1501386761578-eac5c94b800a?auto=format&fit=crop&w=1200&q=85',
  festival: 'https://images.unsplash.com/photo-1459749411175-04bf5292ceea?auto=format&fit=crop&w=1200&q=85',
  sports: 'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?auto=format&fit=crop&w=1200&q=85',
  theatre: 'https://images.unsplash.com/photo-1503095396549-807759245b35?auto=format&fit=crop&w=1200&q=85',
  conference: 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1200&q=85',
  other: 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=1200&q=85',
}

async function apiRequest(path, token, options = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  })
  const payload = response.status === 204 ? null : await response.json()
  if (!response.ok) throw new Error(payload?.message || 'Something went wrong')
  return payload
}

function readStoredUser() {
  try {
    return JSON.parse(localStorage.getItem('ticket-user') || 'null')
  } catch {
    return null
  }
}

function App() {
  const [token, setToken] = useState(() => localStorage.getItem('ticket-token'))
  const [user, setUser] = useState(readStoredUser)
  const [tab, setTab] = useState('events')
  const [category, setCategory] = useState('All events')
  const [searchText, setSearchText] = useState('')
  const [filters, setFilters] = useState({ q: '', category: '', from: '', to: '', minPrice: '', maxPrice: '' })
  const [events, setEvents] = useState([])
  const [bookings, setBookings] = useState([])
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem('ticket-token')))
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [authOpen, setAuthOpen] = useState(false)
  const [authMode, setAuthMode] = useState('login')
  const [bookingEvent, setBookingEvent] = useState(null)
  const [eventEditor, setEventEditor] = useState(null)
  const [tickets, setTickets] = useState(1)

  useEffect(() => {
    if (!token || tab !== 'events') return
    let active = true
    const params = new URLSearchParams()
    Object.entries(filters).forEach(([key, value]) => value && params.set(key, value))
    apiRequest(`/api/events?${params}`, token)
      .then(({ events: results }) => { if (active) setEvents(results) })
      .catch((requestError) => { if (active) setError(requestError.message) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [token, tab, filters])

  useEffect(() => {
    if (!token || tab !== 'bookings') return
    let active = true
    apiRequest('/api/bookings/me', token)
      .then(({ bookings: results }) => { if (active) setBookings(results) })
      .catch((requestError) => { if (active) setError(requestError.message) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [token, tab])

  function updateFilters(update) {
    setLoading(true)
    setError('')
    setFilters(update)
  }

  function changeTab(nextTab) {
    setLoading(true)
    setError('')
    setTab(nextTab)
  }

  function applySearch(event) {
    event.preventDefault()
    updateFilters((current) => ({ ...current, q: searchText, category: category === 'All events' ? '' : category.toLowerCase() }))
  }

  function updateSession(session) {
    localStorage.setItem('ticket-token', session.token)
    localStorage.setItem('ticket-user', JSON.stringify(session.user))
    setToken(session.token)
    setUser(session.user)
    setLoading(true)
    setAuthOpen(false)
    setNotice(`Welcome${session.user.name ? `, ${session.user.name.split(' ')[0]}` : ''}`)
  }

  function signOut() {
    localStorage.removeItem('ticket-token')
    localStorage.removeItem('ticket-user')
    setToken(null)
    setUser(null)
    setBookings([])
    setEvents([])
    setTab('events')
    setLoading(false)
    setNotice('You have signed out')
  }

  async function submitBooking(event) {
    event.preventDefault()
    try {
      await apiRequest(`/api/events/${bookingEvent._id}/book`, token, {
        method: 'POST', body: JSON.stringify({ tickets }),
      })
      setBookingEvent(null)
      setNotice(`${tickets} ${tickets === 1 ? 'ticket' : 'tickets'} booked`)
      updateFilters((current) => ({ ...current }))
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  async function cancelBooking(bookingId) {
    try {
      await apiRequest(`/api/bookings/${bookingId}/cancel`, token, { method: 'POST' })
      setBookings((current) => current.map((booking) => booking._id === bookingId ? { ...booking, status: 'cancelled' } : booking))
      setNotice('Booking cancelled and seats returned')
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  async function saveEvent(eventData) {
    const isEditing = Boolean(eventEditor?._id)
    try {
      await apiRequest(isEditing ? `/api/events/${eventEditor._id}` : '/api/events', token, {
        method: isEditing ? 'PUT' : 'POST', body: JSON.stringify(eventData),
      })
      setEventEditor(null)
      setNotice(isEditing ? 'Event updated' : 'Event added')
      updateFilters((current) => ({ ...current }))
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  async function deleteEvent(eventId) {
    if (!window.confirm('Delete this event? Existing booking records will remain.')) return
    try {
      await apiRequest(`/api/events/${eventId}`, token, { method: 'DELETE' })
      setEvents((current) => current.filter((event) => event._id !== eventId))
      setNotice('Event deleted')
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  async function addSeats(eventId) {
    const input = window.prompt('How many seats would you like to add?', '25')
    if (input === null) return
    const seats = Number(input)
    if (!Number.isInteger(seats) || seats < 1) {
      setError('Seats must be a whole number of at least 1')
      return
    }
    try {
      const { event } = await apiRequest(`/api/events/${eventId}/add-seats`, token, {
        method: 'POST', body: JSON.stringify({ seats }),
      })
      setEvents((current) => current.map((item) => item._id === eventId ? event : item))
      setNotice(`${seats} seats added`)
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  const isLoggedIn = Boolean(token && user)

  return (
    <div className="app-shell min-h-screen">
      <header className="topbar">
        <a className="brand" href="#home" onClick={() => changeTab('events')} aria-label="Gather home">
          <span className="brand-mark"><Ticket size={17} strokeWidth={2.5} /></span>
          <span>gather<span className="brand-period">.</span></span>
        </a>
        <nav className="main-nav" aria-label="Main navigation">
          <button className={tab === 'events' ? 'nav-link active' : 'nav-link'} onClick={() => changeTab('events')}>Discover</button>
          <button className={tab === 'bookings' ? 'nav-link active' : 'nav-link'} onClick={() => { if (isLoggedIn) changeTab('bookings'); else setAuthOpen(true) }}>My tickets</button>
        </nav>
        <div className="account-actions">
          {user?.role === 'admin' && <button className="admin-add" onClick={() => setEventEditor({})}><Plus size={16} /> Add event</button>}
          {isLoggedIn ? (
            <div className="signed-in">
              <span className="avatar">{user.name?.slice(0, 1).toUpperCase() || <CircleUserRound size={17} />}</span>
              <span className="signed-name">{user.name?.split(' ')[0]}</span>
              <button className="icon-button" title="Sign out" aria-label="Sign out" onClick={signOut}><LogOut size={17} /></button>
            </div>
          ) : <button className="sign-in" onClick={() => { setAuthMode('login'); setAuthOpen(true) }}>Sign in <ArrowRight size={15} /></button>}
        </div>
      </header>

      <main id="home">
        {tab === 'events' ? (
          <>
            <section className="hero-band">
              <div className="hero-copy">
                <div className="eyebrow"><span className="live-dot" /> THE CITY IS YOURS</div>
                <h1>Make room<br />for <em>something</em><br />unforgettable.</h1>
                <p>Good nights start somewhere. Find the live moments worth showing up for.</p>
                <a className="hero-link" href="#events" onClick={() => document.getElementById('events')?.scrollIntoView({ behavior: 'smooth' })}>Find your next thing <ArrowDownRight size={17} /></a>
              </div>
              <div className="hero-art" role="img" aria-label="Crowd enjoying a live music event">
                <div className="hero-image-credit">FRIDAY NIGHT, SOMEWHERE</div>
                <div className="hero-stamp"><Sparkles size={18} /><span>LIVE<br />IN THE<br />MOMENT</span></div>
              </div>
              <div className="hero-index"><span>01</span><span className="index-line" /><span>DISCOVER</span></div>
            </section>

            <section id="events" className="events-section">
              <div className="section-heading">
                <div><p className="section-kicker">A GOOD TIME, AHEAD</p><h2>Find your crowd<span>.</span></h2></div>
                <div className="section-aside"><Compass size={17} /><span>Made for going out</span></div>
              </div>

              <form className="search-panel" onSubmit={applySearch}>
                <label className="search-field"><Search size={19} /><input value={searchText} onChange={(event) => setSearchText(event.target.value)} placeholder="Artist, venue, or event" aria-label="Search events" /></label>
                <label className="filter-field"><CalendarDays size={17} /><input type="date" aria-label="From date" onChange={(event) => updateFilters((current) => ({ ...current, from: event.target.value }))} /></label>
                <label className="filter-field price-field"><span className="currency-sign">$</span><input type="number" min="0" placeholder="Max price" aria-label="Maximum ticket price" onChange={(event) => updateFilters((current) => ({ ...current, maxPrice: event.target.value }))} /></label>
                <button className="search-button" type="submit"><SlidersHorizontal size={17} /><span>Find events</span></button>
              </form>

              <div className="category-strip" role="tablist" aria-label="Event categories">
                {categories.map((item) => <button key={item} role="tab" aria-selected={category === item} className={category === item ? 'category-tab selected' : 'category-tab'} onClick={() => { setCategory(item); updateFilters((current) => ({ ...current, category: item === 'All events' ? '' : item.toLowerCase() })) }}>{item}</button>)}
                <button className="more-filter" title="Show all filters" aria-label="Show all filters" onClick={() => document.getElementById('advanced-filters')?.classList.toggle('open')}><ChevronDown size={17} /></button>
              </div>
              <div id="advanced-filters" className="advanced-filters">
                <label>Event ends before<input type="date" onChange={(event) => updateFilters((current) => ({ ...current, to: event.target.value }))} /></label>
                <label>Minimum price<input type="number" min="0" placeholder="$0" onChange={(event) => updateFilters((current) => ({ ...current, minPrice: event.target.value }))} /></label>
              </div>

              {error && <div className="notice error-notice" role="alert">{error}<button onClick={() => setError('')} aria-label="Dismiss"><X size={15} /></button></div>}
              {!isLoggedIn ? (
                <div className="sign-in-callout"><div className="callout-icon"><Ticket size={22} /></div><div><h3>Your next night out starts here.</h3><p>Sign in to explore events and book your seats.</p></div><button onClick={() => { setAuthMode('login'); setAuthOpen(true) }}>Sign in <ArrowRight size={16} /></button></div>
              ) : loading ? <div className="loading-state">Finding the good stuff<span className="loading-dots">...</span></div> : events.length ? (
                <div className="event-grid">
                  {events.map((event, index) => <EventCard key={event._id} event={event} index={index} isAdmin={user?.role === 'admin'} onBook={() => { setBookingEvent(event); setTickets(1) }} onEdit={() => setEventEditor(event)} onDelete={() => deleteEvent(event._id)} onAddSeats={() => addSeats(event._id)} />)}
                </div>
              ) : <div className="empty-state"><span className="empty-icon"><Search size={23} /></span><h3>No events found. Yet.</h3><p>Try another search or check back soon for something good.</p></div>}
            </section>
          </>
        ) : (
          <section className="bookings-section">
            <p className="section-kicker">YOUR PLANS, SORTED</p><h1 className="bookings-title">My tickets<span>.</span></h1>
            <p className="bookings-intro">All your upcoming moments, in one place.</p>
            {error && <div className="notice error-notice" role="alert">{error}<button onClick={() => setError('')} aria-label="Dismiss"><X size={15} /></button></div>}
            {loading ? <div className="loading-state">Loading your tickets<span className="loading-dots">...</span></div> : bookings.length ? <div className="booking-list">{bookings.map((booking) => <BookingRow key={booking._id} booking={booking} onCancel={() => cancelBooking(booking._id)} />)}</div> : <div className="empty-state bookings-empty"><span className="empty-icon"><Ticket size={23} /></span><h3>Your calendar's wide open.</h3><p>When you book something, you'll find it here.</p><button className="text-link" onClick={() => changeTab('events')}>Explore events <ArrowRight size={16} /></button></div>}
          </section>
        )}
      </main>

      <footer className="footer"><a className="brand footer-brand" href="#home"><span className="brand-mark"><Ticket size={15} /></span>gather<span className="brand-period">.</span></a><span>Go where the good stuff happens.</span><span className="footer-year">© 2026 GATHER</span></footer>

      {notice && <div className="toast" role="status"><Check size={16} />{notice}<button onClick={() => setNotice('')} aria-label="Dismiss"><X size={15} /></button></div>}
      {authOpen && <AuthModal mode={authMode} setMode={setAuthMode} onClose={() => setAuthOpen(false)} onSuccess={updateSession} />}
      {bookingEvent && <BookingModal event={bookingEvent} tickets={tickets} setTickets={setTickets} onClose={() => setBookingEvent(null)} onSubmit={submitBooking} />}
      {eventEditor && <EventModal event={eventEditor} onClose={() => setEventEditor(null)} onSubmit={saveEvent} />}
    </div>
  )
}

function EventCard({ event, index, isAdmin, onBook, onEdit, onDelete, onAddSeats }) {
  const start = new Date(event.eventDate)
  const isPast = start <= new Date()
  const image = event.imageUrl || categoryImages[event.category] || categoryImages.other
  return (
    <article className="event-card" style={{ '--card-delay': `${index * 70}ms` }}>
      <div className="event-image-wrap"><img className="event-image" src={image} alt={event.name} loading="lazy" /><span className="event-category">{event.category}</span><span className="event-code">{event.eventCode}</span></div>
      <div className="event-card-content">
        <div className="event-date"><span>{start.toLocaleDateString('en-US', { month: 'short' }).toUpperCase()}</span><strong>{start.toLocaleDateString('en-US', { day: '2-digit' })}</strong></div>
        <div className="event-details"><h3>{event.name}</h3><p className="event-place"><MapPin size={14} />{event.venue}</p><p className="event-time"><Clock3 size={14} />{start.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}</p></div>
      </div>
      {event.description && <p className="event-description">{event.description}</p>}
      <div className="event-card-bottom"><div><strong>${Number(event.ticketPrice).toFixed(2)}</strong><span> / ticket</span><small>{event.seatsAvailable} seats left</small></div><button className="book-button" disabled={isPast || event.seatsAvailable < 1} onClick={onBook}>{isPast ? 'Started' : event.seatsAvailable < 1 ? 'Sold out' : 'Book'}<ArrowRight size={15} /></button></div>
      {isAdmin && <div className="admin-tools"><button onClick={onEdit} aria-label={`Edit ${event.name}`}>Edit</button><button onClick={onAddSeats} aria-label="Add 25 seats">+25 seats</button><button onClick={onDelete} aria-label={`Delete ${event.name}`}>Delete</button></div>}
    </article>
  )
}

function AuthModal({ mode, setMode, onClose, onSuccess }) {
  const [values, setValues] = useState({ name: '', email: '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const isRegister = mode === 'register'
  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const result = await apiRequest(`/api/auth/${mode}`, null, { method: 'POST', body: JSON.stringify(values) })
      onSuccess(result)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }
  return <ModalFrame onClose={onClose} label={isRegister ? 'Create account' : 'Sign in'}><div className="modal-kicker">GOOD TO SEE YOU</div><h2>{isRegister ? 'Get in the mix.' : 'Welcome back.'}</h2><p className="modal-subtitle">{isRegister ? 'One account. A whole city of plans.' : 'Your next great night is one sign-in away.'}</p><form className="modal-form" onSubmit={submit}>{isRegister && <label>Your name<input autoComplete="name" required value={values.name} onChange={(event) => setValues({ ...values, name: event.target.value })} /></label>}<label>Email address<input type="email" autoComplete="email" required value={values.email} onChange={(event) => setValues({ ...values, email: event.target.value })} /></label><label>Password<input type="password" autoComplete={isRegister ? 'new-password' : 'current-password'} minLength={isRegister ? 8 : undefined} required value={values.password} onChange={(event) => setValues({ ...values, password: event.target.value })} /></label>{error && <p className="form-error">{error}</p>}<button className="primary-button" disabled={busy}>{busy ? 'One moment...' : isRegister ? 'Create account' : 'Sign in'}<ArrowRight size={16} /></button></form><p className="modal-switch">{isRegister ? 'Already have an account?' : 'New around here?'} <button onClick={() => { setMode(isRegister ? 'login' : 'register'); setError('') }}>{isRegister ? 'Sign in' : 'Create account'}</button></p></ModalFrame>
}

function BookingModal({ event, tickets, setTickets, onClose, onSubmit }) {
  return <ModalFrame onClose={onClose} label="Book tickets"><div className="modal-kicker">MAKE IT A DATE</div><h2>{event.name}</h2><p className="modal-subtitle">{new Date(event.eventDate).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })} · {event.venue}</p><form className="booking-form" onSubmit={onSubmit}><label className="ticket-count">Tickets<span className="stepper"><button type="button" aria-label="Remove one ticket" disabled={tickets <= 1} onClick={() => setTickets((count) => count - 1)}><Minus size={16} /></button><strong>{tickets}</strong><button type="button" aria-label="Add one ticket" disabled={tickets >= event.seatsAvailable} onClick={() => setTickets((count) => count + 1)}><Plus size={16} /></button></span></label><div className="total-line"><span>Total</span><strong>${(Number(event.ticketPrice) * tickets).toFixed(2)}</strong></div><button className="primary-button">Confirm booking<ArrowRight size={16} /></button></form></ModalFrame>
}

function EventModal({ event, onClose, onSubmit }) {
  const [values, setValues] = useState({
    eventCode: event.eventCode || '', name: event.name || '', venue: event.venue || '',
    category: event.category || 'concert', eventDate: event.eventDate ? new Date(event.eventDate).toISOString().slice(0, 16) : '',
    ticketPrice: event.ticketPrice ?? '', seatsAvailable: event.seatsAvailable ?? '',
    description: event.description || '', imageUrl: event.imageUrl || '',
  })
  function change(field, value) { setValues((current) => ({ ...current, [field]: value })) }
  function submit(eventObject) {
    eventObject.preventDefault()
    onSubmit({ ...values, eventCode: values.eventCode.trim().toUpperCase(), ticketPrice: Number(values.ticketPrice), seatsAvailable: Number(values.seatsAvailable) })
  }
  return <ModalFrame onClose={onClose} label={event._id ? 'Edit event' : 'Add event'} wide><div className="modal-kicker">THE LINEUP</div><h2>{event._id ? 'Update the details.' : 'Put it on the calendar.'}</h2><form className="modal-form event-form" onSubmit={submit}><label>Event code<input required value={values.eventCode} onChange={(e) => change('eventCode', e.target.value)} /></label><label>Event name<input required value={values.name} onChange={(e) => change('name', e.target.value)} /></label><label>Venue<input required value={values.venue} onChange={(e) => change('venue', e.target.value)} /></label><label>Category<select value={values.category} onChange={(e) => change('category', e.target.value)}>{['concert', 'festival', 'sports', 'theatre', 'conference', 'other'].map((value) => <option key={value}>{value}</option>)}</select></label><label>Date and time<input type="datetime-local" required value={values.eventDate} onChange={(e) => change('eventDate', e.target.value)} /></label><label>Ticket price<input type="number" min="0" step="0.01" required value={values.ticketPrice} onChange={(e) => change('ticketPrice', e.target.value)} /></label><label>Seats available<input type="number" min="0" step="1" required value={values.seatsAvailable} onChange={(e) => change('seatsAvailable', e.target.value)} /></label><label>Image URL<input type="url" value={values.imageUrl} onChange={(e) => change('imageUrl', e.target.value)} /></label><label className="full-field">Description<textarea rows="3" value={values.description} onChange={(e) => change('description', e.target.value)} /></label><button className="primary-button full-field">{event._id ? 'Save changes' : 'Add event'}<ArrowRight size={16} /></button></form></ModalFrame>
}

function BookingRow({ booking, onCancel }) {
  const event = booking.event
  const canCancel = booking.status === 'confirmed' && event && new Date(event.eventDate) > new Date()
  return <article className="booking-row"><div className="booking-date"><span>{event ? new Date(event.eventDate).toLocaleDateString('en-US', { month: 'short' }).toUpperCase() : 'EVENT'}</span><strong>{event ? new Date(event.eventDate).toLocaleDateString('en-US', { day: '2-digit' }) : '--'}</strong></div><div className="booking-info"><h3>{event?.name || 'Event removed'}</h3><p><MapPin size={14} />{event?.venue || 'Venue unavailable'}</p><p><Ticket size={14} />{booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'} · ${Number(booking.totalPrice).toFixed(2)}</p></div><div className="booking-status"><span className={booking.status === 'confirmed' ? 'status-pill confirmed' : 'status-pill cancelled'}>{booking.status}</span>{canCancel && <button onClick={onCancel}>Cancel booking <X size={14} /></button>}</div></article>
}

function ModalFrame({ children, onClose, label, wide = false }) {
  useEffect(() => {
    function handleKey(event) { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [onClose])
  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}><section className={wide ? 'modal-card wide-modal' : 'modal-card'} role="dialog" aria-modal="true" aria-label={label}><button className="modal-close icon-button" onClick={onClose} aria-label="Close"><X size={19} /></button>{children}</section></div>
}

export default App
