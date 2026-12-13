import test from 'node:test'
import assert from 'node:assert/strict'
import { normalizeRegistrationInput } from '../src/domain/authRules.js'

test('normalizes valid registration identity fields', () => {
  assert.deepEqual(normalizeRegistrationInput({
    name: '  Ada Lovelace ',
    email: '  ADA@example.com ',
    password: 'correct horse battery staple',
  }), {
    name: 'Ada Lovelace',
    email: 'ada@example.com',
    password: 'correct horse battery staple',
  })
})

test('rejects missing registration fields and malformed email addresses', () => {
  for (const input of [
    { name: '', email: 'ada@example.com', password: 'password123' },
    { name: 'Ada', email: 'not-an-email', password: 'password123' },
    { name: 'Ada', email: 'ada@example.com', password: 'short' },
  ]) {
    assert.throws(() => normalizeRegistrationInput(input), /Name, a valid email, and a password of at least 8 characters are required/)
  }
})
