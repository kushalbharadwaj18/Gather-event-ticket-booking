export function normalizeRegistrationInput({ name, email, password } = {}) {
  const normalizedName = typeof name === 'string' ? name.trim() : ''
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : ''
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)

  if (!normalizedName || !validEmail || typeof password !== 'string' || password.length < 8) {
    throw new Error('Name, a valid email, and a password of at least 8 characters are required')
  }

  return { name: normalizedName, email: normalizedEmail, password }
}
