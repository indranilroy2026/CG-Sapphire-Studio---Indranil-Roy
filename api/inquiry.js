import { createClient } from '@supabase/supabase-js'
import { validateInquiryPayload } from '../src/utils/inquiryValidation.js'

const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000
const RATE_LIMIT_MAX = 5
const ipSubmissions = new Map()

function getClientIp(req) {
  const fwd = req.headers['x-forwarded-for']
  if (typeof fwd === 'string' && fwd.length > 0) {
    return fwd.split(',')[0].trim()
  }
  return req.socket?.remoteAddress || 'unknown'
}

function isRateLimited(ip) {
  const now = Date.now()
  const history = (ipSubmissions.get(ip) || []).filter(
    (ts) => now - ts < RATE_LIMIT_WINDOW_MS
  )
  if (history.length >= RATE_LIMIT_MAX) {
    ipSubmissions.set(ip, history)
    return true
  }
  history.push(now)
  ipSubmissions.set(ip, history)
  return false
}

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

async function sendResendEmail({ apiKey, from, to, replyTo, subject, html, text }) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: Array.isArray(to) ? to : [to],
      reply_to: replyTo || undefined,
      subject,
      html,
      text,
    }),
  })

  if (!res.ok) {
    const body = await res.text().catch(() => '')
    throw new Error(`Email service error (${res.status}): ${body || res.statusText}`)
  }
  return res.json().catch(() => ({}))
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const clientIp = getClientIp(req)
  if (isRateLimited(clientIp)) {
    return res.status(429).json({
      error: 'Too many inquiries sent recently. Please wait a few minutes and try again.',
    })
  }

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {}
  const validation = validateInquiryPayload({
    name: body.name,
    email: body.email,
    message: body.message,
    website: body.website,
  })

  if (validation.isBot) {
    return res.status(200).json({ ok: true, ignored: true })
  }

  if (!validation.ok) {
    return res.status(400).json({ error: validation.error })
  }

  const inquiryRecord = {
    id: `inq-${Date.now()}`,
    name: String(body.name).trim(),
    email: String(body.email).trim().toLowerCase(),
    discipline: Array.isArray(body.disciplines)
      ? body.disciplines.join(', ')
      : String(body.discipline || 'General'),
    timeline: String(body.timeline || 'Flexible').trim(),
    budget: String(body.budget || 'To Be Discussed').trim(),
    message: String(body.message).trim(),
    is_read: false,
    created_at: new Date().toISOString(),
  }

  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
  const supabaseKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY

  let savedToDb = false
  if (supabaseUrl && supabaseKey) {
    const supabase = createClient(supabaseUrl, supabaseKey, {
      auth: { persistSession: false },
    })
    const { error: dbError } = await supabase
      .from('inquiries')
      .insert(inquiryRecord)

    if (dbError) {
      return res.status(500).json({
        error: `Database error: ${dbError.message}`,
      })
    }
    savedToDb = true
  }

  const resendApiKey = process.env.RESEND_API_KEY
  const companyFromEmail =
    process.env.COMPANY_FROM_EMAIL || 'CG Sapphire Studio <onboarding@resend.dev>'
  const notifyEmail =
    process.env.INQUIRY_TO_EMAIL ||
    process.env.INQUIRY_NOTIFY_EMAIL ||
    'cgsapphire01@gmail.com'

  let emailSent = false
  let emailWarning = ''

  if (!resendApiKey) {
    emailWarning =
      'Saved to studio database, but email notification is not configured yet (RESEND_API_KEY missing on server).'
    console.warn('[api/inquiry]', emailWarning)
  } else {
    try {
      const textBody = [
        `New Project Inquiry — CG Sapphire Studio`,
        ``,
        `Name: ${inquiryRecord.name}`,
        `Email: ${inquiryRecord.email}`,
        `Discipline: ${inquiryRecord.discipline}`,
        `Timeline: ${inquiryRecord.timeline}`,
        `Budget: ${inquiryRecord.budget}`,
        ``,
        `Brief:`,
        inquiryRecord.message,
      ].join('\n')

      const htmlBody = `
        <div style="font-family:Inter,Arial,sans-serif;color:#111114;line-height:1.6;max-width:600px;">
          <p style="font-size:11px;letter-spacing:0.18em;color:#785308;text-transform:uppercase;">CG SAPPHIRE STUDIO // NEW INQUIRY</p>
          <h2 style="margin:6px 0 16px;">New inquiry from ${escapeHtml(inquiryRecord.name)}</h2>
          <p><strong>Email:</strong> <a href="mailto:${escapeHtml(inquiryRecord.email)}">${escapeHtml(inquiryRecord.email)}</a></p>
          <p><strong>Discipline:</strong> ${escapeHtml(inquiryRecord.discipline)}</p>
          <p><strong>Timeline:</strong> ${escapeHtml(inquiryRecord.timeline)}</p>
          <p><strong>Budget:</strong> ${escapeHtml(inquiryRecord.budget)}</p>
          <hr style="border:none;border-top:1px solid #e4e4e7;margin:16px 0;" />
          <p style="white-space:pre-line;">${escapeHtml(inquiryRecord.message)}</p>
        </div>
      `

      await sendResendEmail({
        apiKey: resendApiKey,
        from: companyFromEmail,
        to: notifyEmail,
        replyTo: inquiryRecord.email,
        subject: `New Inquiry: ${inquiryRecord.name} (${inquiryRecord.discipline})`,
        html: htmlBody,
        text: textBody,
      })

      // Optional auto-reply confirmation to the sender
      await sendResendEmail({
        apiKey: resendApiKey,
        from: companyFromEmail,
        to: inquiryRecord.email,
        replyTo: notifyEmail,
        subject: 'Inquiry Received — CG Sapphire Studio',
        text: `Hi ${inquiryRecord.name},\n\nThank you for reaching out to CG Sapphire Studio. We received your inquiry regarding ${inquiryRecord.discipline} and will respond within 24–48 hrs.\n\nBest regards,\nIndranil Roy\nCG Sapphire Studio`,
        html: `<div style="font-family:Inter,Arial,sans-serif;color:#111114;line-height:1.6;max-width:560px;"><p>Hi ${escapeHtml(inquiryRecord.name)},</p><p>Thank you for reaching out to <strong>CG Sapphire Studio</strong>. We received your inquiry regarding <strong>${escapeHtml(inquiryRecord.discipline)}</strong> and will get back to you within 24–48 hrs.</p><p>Best regards,<br/>Indranil Roy<br/>CG Sapphire Studio</p></div>`,
      }).catch((autoReplyErr) => {
        console.warn('[api/inquiry] Auto-reply skipped:', autoReplyErr?.message || autoReplyErr)
      })

      emailSent = true
    } catch (err) {
      emailWarning = err?.message || 'Email delivery failed.'
      console.error('[api/inquiry] Resend error:', emailWarning)
    }
  }

  return res.status(200).json({
    ok: true,
    id: inquiryRecord.id,
    savedToDb,
    emailSent,
    emailWarning,
  })
}

