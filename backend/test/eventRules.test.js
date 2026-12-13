import test from 'node:test'
import assert from 'node:assert/strict'
import {
  assertAvailableTickets,
  assertEventIsUpcoming,
  assertUniqueEventCode,
  assertCanCancel,
} from '../src/domain/eventRules.js'

const futureDate = new Date(Date.now() + 60_000)

test('accepts a whole ticket count within available seats', () => {
  assert.doesNotThrow(() => assertAvailableTickets(2, 4))
})

test('rejects invalid ticket counts without changing inventory', () => {
  for (const tickets of [0, -1, 1.5, '2', NaN]) {
    assert.throws(() => assertAvailableTickets(tickets, 4), /whole number of at least 1/)
  }
  assert.throws(() => assertAvailableTickets(5, 4), /Not enough seats available/)
})

test('rejects booking events that have started', () => {
  assert.throws(() => assertEventIsUpcoming(new Date(Date.now() - 1)), /already started/)
  assert.doesNotThrow(() => assertEventIsUpcoming(futureDate))
})

test('rejects a duplicate event code but allows its existing record', () => {
  assert.throws(() => assertUniqueEventCode(true), /already exists/)
  assert.doesNotThrow(() => assertUniqueEventCode(false))
})

test('only confirmed bookings before event start can be cancelled', () => {
  assert.doesNotThrow(() => assertCanCancel('confirmed', futureDate))
  assert.throws(() => assertCanCancel('cancelled', futureDate), /already been cancelled/)
  assert.throws(() => assertCanCancel('confirmed', new Date(Date.now() - 1)), /already started/)
})
