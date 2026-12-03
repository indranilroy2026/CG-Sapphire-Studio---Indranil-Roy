const DISPOSABLE_EMAIL_DOMAINS = new Set([
  '10minutemail.com',
  '10minutemail.net',
  '10minutemail.org',
  '20minutemail.com',
  'burnermail.io',
  'discard.email',
  'dispostable.com',
  'emailondeck.com',
  'fakeinbox.com',
  'getairmail.com',
  'getnada.com',
  'grr.la',
  'guerrillamail.biz',
  'guerrillamail.com',
  'guerrillamail.de',
  'guerrillamail.info',
  'guerrillamail.net',
  'guerrillamail.org',
  'harakirimail.com',
  'incognitomail.org',
  'jetable.org',
  'mailcatch.com',
  'maildrop.cc',
  'mailinator.com',
  'mailinator.net',
  'mailinator.org',
  'mailnesia.com',
  'mintemail.com',
  'mohmal.com',
  'mytemp.email',
  'sharklasers.com',
  'spam4.me',
  'spamgourmet.com',
  'temp-mail.io',
  'temp-mail.org',
  'tempail.com',
  'tempmail.com',
  'tempmail.net',
  'tempmailo.com',
  'tempr.email',
  'throwawaymail.com',
  'trashmail.com',
  'trashmail.de',
  'trashmail.net',
  'yopmail.com',
  'yopmail.fr',
  'yopmail.net',
])

const DISPOSABLE_DOMAIN_PATTERN =
  /^(?:temp|trash|throwaway|disposable|burner|fake|spam|10min|guerrilla|mailinator|yopmail)/i

export const STANDARD_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export function isDisposableEmail(email = '') {
  const clean = String(email || '').trim().toLowerCase()
  const atIdx = clean.lastIndexOf('@')
  if (atIdx === -1) return false
  const domain = clean.slice(atIdx + 1)
  if (!domain) return false

  if (DISPOSABLE_EMAIL_DOMAINS.has(domain)) return true

  const parts = domain.split('.')
  for (let i = 0; i < parts.length - 1; i += 1) {
    const candidate = parts.slice(i).join('.')
    if (DISPOSABLE_EMAIL_DOMAINS.has(candidate)) return true
  }

  return DISPOSABLE_DOMAIN_PATTERN.test(domain)
}

export function validateInquiryPayload({ name = '', email = '', message = '', website = '' } = {}) {
  if (String(website || '').trim().length > 0) {
    return { ok: false, isBot: true, error: '' }
  }

  const cleanName = String(name || '').trim()
  const cleanEmail = String(email || '').trim().toLowerCase()
  const cleanMessage = String(message || '').trim()

  if (!cleanName || cleanName.length < 2) {
    return {
      ok: false,
      isBot: false,
      error: 'Please enter your name (at least 2 characters).',
    }
  }

  if (!cleanEmail || !STANDARD_EMAIL_REGEX.test(cleanEmail)) {
    return {
      ok: false,
      isBot: false,
      error: 'Please enter a valid email address.',
    }
  }

  if (isDisposableEmail(cleanEmail)) {
    return {
      ok: false,
      isBot: false,
      error:
        'Please use a permanent personal or work email address (temporary/disposable email domains are not accepted).',
    }
  }

  if (!cleanMessage || cleanMessage.length < 10) {
    return {
      ok: false,
      isBot: false,
      error: 'Please share a brief project description (at least 10 characters).',
    }
  }

  return { ok: true, isBot: false, error: '' }
}

