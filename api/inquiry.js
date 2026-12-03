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
      const disciplinePills = inquiryRecord.discipline
        .split(',')
        .map((d) => d.trim())
        .filter(Boolean)
        .map(
          (d) =>
            `<span style="display:inline-block;margin:0 6px 6px 0;padding:5px 12px;border-radius:9999px;background-color:#F6D983;color:#111114;font-size:12px;font-weight:600;letter-spacing:0.03em;">${escapeHtml(d)}</span>`
        )
        .join('')

      const replySubject = encodeURIComponent('Re: CG Sapphire Studio Inquiry')
      const replyHref = `mailto:${encodeURIComponent(inquiryRecord.email)}?subject=${replySubject}`

      const textBody = [
        `CG SAPPHIRE STUDIO // NEW CLIENT INQUIRY`,
        `New inquiry from ${inquiryRecord.name}`,
        ``,
        `Client Name: ${inquiryRecord.name}`,
        `Client Email: ${inquiryRecord.email}`,
        `Discipline / Scope: ${inquiryRecord.discipline}`,
        `Target Timeline: ${inquiryRecord.timeline}`,
        `Estimated Budget: ${inquiryRecord.budget}`,
        ``,
        `PROJECT BRIEF / MESSAGE`,
        `-----------------------`,
        inquiryRecord.message,
        ``,
        `Reply directly to: ${inquiryRecord.email}`,
      ].join('\n')

      const htmlBody = `
        <!DOCTYPE html>
        <html>
          <body style="margin:0;padding:0;background-color:#F5F2EB;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#111114;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#F5F2EB;padding:32px 16px;">
              <tr>
                <td align="center">
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:620px;background-color:#FFFFFF;border:1px solid #E4DFD3;border-radius:16px;overflow:hidden;">
                    <tr>
                      <td style="padding:28px 32px 22px;border-bottom:1px solid #ECE7DC;">
                        <p style="margin:0 0 8px;font-family:'JetBrains Mono',Consolas,monospace;font-size:11px;font-weight:600;letter-spacing:0.18em;color:#785308;text-transform:uppercase;">
                          CG SAPPHIRE STUDIO // NEW CLIENT INQUIRY
                        </p>
                        <h1 style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:28px;line-height:1.2;font-weight:500;color:#111114;">
                          New inquiry from ${escapeHtml(inquiryRecord.name)}
                        </h1>
                        ${
                          disciplinePills
                            ? `<div style="margin-top:16px;">${disciplinePills}</div>`
                            : ''
                        }
                      </td>
                    </tr>

                    <tr>
                      <td style="padding:24px 32px 12px;">
                        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
                          <tr>
                            <td width="50%" valign="top" style="padding:0 12px 16px 0;">
                              <p style="margin:0 0 4px;font-family:'JetBrains Mono',Consolas,monospace;font-size:10px;letter-spacing:0.14em;color:#785308;text-transform:uppercase;">
                                Client Name
                              </p>
                              <p style="margin:0;font-size:14px;font-weight:600;color:#111114;">
                                ${escapeHtml(inquiryRecord.name)}
                              </p>
                            </td>
                            <td width="50%" valign="top" style="padding:0 0 16px 12px;">
                              <p style="margin:0 0 4px;font-family:'JetBrains Mono',Consolas,monospace;font-size:10px;letter-spacing:0.14em;color:#785308;text-transform:uppercase;">
                                Client Email
                              </p>
                              <p style="margin:0;font-size:14px;font-weight:600;">
                                <a href="mailto:${escapeHtml(inquiryRecord.email)}" style="color:#785308;text-decoration:underline;">
                                  ${escapeHtml(inquiryRecord.email)}
                                </a>
                              </p>
                            </td>
                          </tr>
                          <tr>
                            <td width="50%" valign="top" style="padding:0 12px 8px 0;">
                              <p style="margin:0 0 4px;font-family:'JetBrains Mono',Consolas,monospace;font-size:10px;letter-spacing:0.14em;color:#785308;text-transform:uppercase;">
                                Target Timeline
                              </p>
                              <p style="margin:0;font-size:14px;color:#111114;">
                                ${escapeHtml(inquiryRecord.timeline)}
                              </p>
                            </td>
                            <td width="50%" valign="top" style="padding:0 0 8px 12px;">
                              <p style="margin:0 0 4px;font-family:'JetBrains Mono',Consolas,monospace;font-size:10px;letter-spacing:0.14em;color:#785308;text-transform:uppercase;">
                                Estimated Budget
                              </p>
                              <p style="margin:0;font-size:14px;color:#111114;">
                                ${escapeHtml(inquiryRecord.budget)}
                              </p>
                            </td>
                          </tr>
                        </table>
                      </td>
                    </tr>

                    <tr>
                      <td style="padding:8px 32px 24px;">
                        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#FAF8F3;border:1px solid #E8E2D5;border-radius:12px;">
                          <tr>
                            <td style="padding:18px 20px;">
                              <p style="margin:0 0 8px;font-family:'JetBrains Mono',Consolas,monospace;font-size:10px;letter-spacing:0.16em;color:#785308;text-transform:uppercase;">
                                PROJECT BRIEF / MESSAGE
                              </p>
                              <p style="margin:0;font-size:14px;line-height:1.65;color:#27272A;white-space:pre-wrap;">${escapeHtml(inquiryRecord.message)}</p>
                            </td>
                          </tr>
                        </table>
                      </td>
                    </tr>

                    <tr>
                      <td style="padding:0 32px 30px;">
                        <a href="${replyHref}" style="display:inline-block;padding:12px 24px;border-radius:9999px;background-color:#F6D983;color:#111114;font-size:13px;font-weight:600;text-decoration:none;">
                          Reply to ${escapeHtml(inquiryRecord.name)}
                        </a>
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>
            </table>
          </body>
        </html>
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

