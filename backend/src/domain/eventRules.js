export function assertAvailableTickets(tickets, seatsAvailable) {
  if (!Number.isInteger(tickets) || tickets < 1) {
    throw new Error('Tickets must be a whole number of at least 1')
  }
  if (tickets > seatsAvailable) {
    throw new Error('Not enough seats available')
  }
}

export function assertEventIsUpcoming(eventDate, now = new Date()) {
  if (new Date(eventDate) <= now) {
    throw new Error('This event has already started')
  }
}

export function assertUniqueEventCode(isDuplicate) {
  if (isDuplicate) {
    throw new Error('An event with this event code already exists')
  }
}

export function assertCanCancel(status, eventDate, now = new Date()) {
  if (status !== 'confirmed') {
    throw new Error('This booking has already been cancelled')
  }
  assertEventIsUpcoming(eventDate, now)
}
