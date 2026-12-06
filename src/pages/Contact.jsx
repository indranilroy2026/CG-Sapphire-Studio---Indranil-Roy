import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { ArrowUpRight, Check, Copy, Mail, Send } from 'lucide-react'
import { CONTACT_UPDATED_EVENT, getContactConfig, saveContactConfig } from '../data/contactConfig'
import { useSiteSettings } from '../data/siteSettingsStore'
import { supabase } from '../lib/supabaseClient'
import { validateInquiryPayload } from '../utils/inquiryValidation'

const EASE_OUT = [0.22, 1, 0.36, 1]

const STATUS_DOT = {
  available: 'bg-[#15803D]',
  queued: 'bg-[#B45309]',
  unavailable: 'bg-[#991B1B]',
}

export default function Contact() {
  const [contactConfig, setContactConfig] = useState(() => getContactConfig())
  const { home_content: homeContent } = useSiteSettings()

  const visibleDisciplines = (contactConfig.disciplines || []).filter((item) => {
    const lower = item.toLowerCase()
    if (lower === 'electronics' && homeContent?.showElectronics === false) return false
    if ((lower === 'web dev' || lower === 'web development') && homeContent?.showWebDev === false) {
      return false
    }
    return true
  })

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [selectedDisciplines, setSelectedDisciplines] = useState(() =>
    visibleDisciplines.length > 0 ? [visibleDisciplines[0]] : ['Post Production']
  )

  useEffect(() => {
    setSelectedDisciplines((prev) => {
      const filtered = prev.filter((d) => visibleDisciplines.includes(d))
      if (filtered.length > 0) return filtered
      return visibleDisciplines.length > 0 ? [visibleDisciplines[0]] : []
    })
  }, [homeContent?.showElectronics, homeContent?.showWebDev, contactConfig.disciplines])
  const [timeline, setTimeline] = useState('')
  const [budget, setBudget] = useState('')
  const [message, setMessage] = useState('')
  const [website, setWebsite] = useState('') // honeypot
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitStatus, setSubmitStatus] = useState('') // 'saved' | 'prepared' | ''
  const [submitted, setSubmitted] = useState(false)
  const [copied, setCopied] = useState(false)
  const [copiedWhatsapp, setCopiedWhatsapp] = useState(false)

  useEffect(() => {
    const sync = () => setContactConfig(getContactConfig())
    window.addEventListener(CONTACT_UPDATED_EVENT, sync)
    window.addEventListener('storage', sync)

    if (supabase) {
      supabase
        .from('studio_settings')
        .select('value')
        .eq('key', 'contact_config')
        .maybeSingle()
        .then(({ data }) => {
          if (data?.value) {
            saveContactConfig(data.value)
          }
        })
        .catch(() => {})
    }

    return () => {
      window.removeEventListener(CONTACT_UPDATED_EVENT, sync)
      window.removeEventListener('storage', sync)
    }
  }, [])

  const toggleDiscipline = (item) => {
    setSelectedDisciplines((prev) =>
      prev.includes(item) ? prev.filter((d) => d !== item) : [...prev, item]
    )
  }

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(contactConfig.email)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  const handleCopyWhatsapp = async () => {
    try {
      await navigator.clipboard.writeText(contactConfig.whatsapp.display)
      setCopiedWhatsapp(true)
      setTimeout(() => setCopiedWhatsapp(false), 2000)
    } catch {
      setCopiedWhatsapp(false)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (submitting) return

    const validation = validateInquiryPayload({ name, email, message, website })
    if (validation.isBot) {
      setSubmitted(true)
      setSubmitStatus('saved')
      return
    }
    if (!validation.ok) {
      setError(validation.error)
      return
    }

    try {
      const lastSent = Number(window.localStorage.getItem('cgsapphire_inquiry_last_sent') || 0)
      if (lastSent && Date.now() - lastSent < 30000) {
        const waitSec = Math.ceil((30000 - (Date.now() - lastSent)) / 1000)
        setError(`Please wait ${waitSec}s before sending another inquiry.`)
        return
      }
    } catch {
      // ignore
    }

    setError('')
    setSubmitting(true)

    const inquiryPayload = {
      id: `inq-${Date.now()}`,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      discipline: selectedDisciplines.length > 0 ? selectedDisciplines.join(', ') : 'General',
      timeline: timeline || 'Flexible',
      budget: budget || 'To Be Discussed',
      message: message.trim(),
      is_read: false,
      created_at: new Date().toISOString(),
    }

    try {
      const existing = JSON.parse(
        window.localStorage.getItem('cgsapphire_studio_inquiries') || '[]'
      )
      window.localStorage.setItem(
        'cgsapphire_studio_inquiries',
        JSON.stringify([inquiryPayload, ...(Array.isArray(existing) ? existing : [])].slice(0, 50))
      )
    } catch {
      // ignore localStorage quota errors
    }

    try {
      let handledByApi = false
      try {
        const apiRes = await fetch('/api/inquiry', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: inquiryPayload.name,
            email: inquiryPayload.email,
            disciplines: selectedDisciplines,
            discipline: inquiryPayload.discipline,
            timeline: inquiryPayload.timeline,
            budget: inquiryPayload.budget,
            message: inquiryPayload.message,
            website,
          }),
        })

        if (apiRes.status !== 404) {
          const data = await apiRes.json().catch(() => ({}))
          if (!apiRes.ok) {
            setError(
              data?.error ||
                `Could not send inquiry. Please email ${contactConfig.email} directly.`
            )
            setSubmitting(false)
            return
          }
          handledByApi = true
          if (data?.emailWarning) {
            console.warn('[inquiry]', data.emailWarning)
          }
          try {
            window.localStorage.setItem('cgsapphire_inquiry_last_sent', String(Date.now()))
          } catch {
            // ignore
          }
          setSubmitStatus('saved')
          setSubmitted(true)
        }
      } catch {
        // Fallback to direct Supabase insert when /api/inquiry is unavailable locally
      }

      if (!handledByApi) {
        if (supabase) {
          const { error: dbError } = await supabase
            .from('inquiries')
            .insert(inquiryPayload)

          if (dbError) {
            setError(
              `Could not send inquiry (${dbError.message}). Please try again or email ${contactConfig.email} directly.`
            )
            setSubmitting(false)
            return
          }
          try {
            window.localStorage.setItem('cgsapphire_inquiry_last_sent', String(Date.now()))
          } catch {
            // ignore
          }
          setSubmitStatus('saved')
        } else {
          setSubmitStatus('prepared')
        }
        setSubmitted(true)
      }
    } catch (err) {
      setError(
        err?.message ||
          `Failed to send inquiry. Please email ${contactConfig.email} directly.`
      )
    } finally {
      setSubmitting(false)
    }
  }

  const handleReset = () => {
    setName('')
    setEmail('')
    setSelectedDisciplines(['Post Production'])
    setTimeline('')
    setBudget('')
    setMessage('')
    setError('')
    setSubmitStatus('')
    setSubmitted(false)
  }

  const dotClass =
    STATUS_DOT[contactConfig.availability.status] || STATUS_DOT.available

  return (
    <main className="min-h-screen bg-[#F5F2EB] pt-24 pb-24 text-[#111114] md:pt-28 md:pb-28">
      <div className="mx-auto max-w-6xl px-6 sm:px-10 lg:px-12">
        {/* Header */}
        <motion.header
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: EASE_OUT }}
        >
          <p className="font-mono-label text-[11px] tracking-[0.22em] text-[#8C6218] uppercase md:text-xs">
            {contactConfig.eyebrow}
          </p>
          <h1 className="font-editorial mt-2 text-5xl leading-[1.04] font-medium tracking-tight text-[#111114] md:text-6xl">
            {contactConfig.heading}
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#52525B] md:text-lg">
            {contactConfig.intro}
          </p>
        </motion.header>

        {/* Two-Column Editorial Split */}
        <div className="mt-10 grid grid-cols-1 gap-10 border-t border-[#111114]/15 pt-10 lg:grid-cols-12 lg:items-start lg:gap-14">
          {/* Left Column — Direct Studio Details & Live Availability */}
          <aside className="space-y-8 lg:col-span-5">
            {/* Direct Inquiries */}
            <div>
              <p className="font-mono-label text-xs tracking-[0.18em] text-[#785308] uppercase">
                Direct Inquiries
              </p>
              <a
                href={`mailto:${contactConfig.email}`}
                className="mt-2 inline-flex items-center gap-2.5 text-xl font-medium tracking-tight text-[#111114] underline underline-offset-4 transition-colors hover:text-[#785308] md:text-2xl"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  className="h-[18px] w-[18px] shrink-0 text-[#785308]"
                >
                  <rect width="20" height="16" x="2" y="4" rx="2" />
                  <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                </svg>
                <span>{contactConfig.email}</span>
              </a>

              <div className="mt-3 flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleCopyEmail}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-black/[0.08] bg-[#FFF6DD] px-3.5 py-1.5 text-xs font-medium text-[#111114] transition-colors hover:bg-[#FFECB5]"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#15803D]" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy Email</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* WhatsApp */}
            <div className="border-t border-[#111114]/10 pt-7">
              <p className="font-mono-label text-xs tracking-[0.18em] text-[#785308] uppercase">
                {contactConfig.whatsapp.label}
              </p>
              <a
                href={contactConfig.whatsapp.href}
                target="_blank"
                rel="noreferrer"
                className="group mt-2 inline-flex items-center gap-2.5 text-xl font-medium tracking-tight text-[#111114] underline underline-offset-4 transition-colors hover:text-[#785308] md:text-2xl"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  className="h-[18px] w-[18px] shrink-0 text-[#785308]"
                >
                  <path d="M3 21l1.65-3.8a9 9 0 1 1 3.4 2.9L3 21" />
                  <path d="M9 10a.5.5 0 0 0 1 0V9a.5.5 0 0 0-1 0v1a5 5 0 0 0 5 5h1a.5.5 0 0 0 0-1h-1a.5.5 0 0 0 0 1" />
                </svg>
                <span>{contactConfig.whatsapp.display}</span>
                <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </a>

              <div className="mt-3 flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleCopyWhatsapp}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-black/[0.08] bg-[#FFF6DD] px-3.5 py-1.5 text-xs font-medium text-[#111114] transition-colors hover:bg-[#FFECB5]"
                >
                  {copiedWhatsapp ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#15803D]" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Availability Status */}
            <div className="border-t border-[#111114]/10 pt-7">
              <p className="font-mono-label text-xs tracking-[0.18em] text-[#785308] uppercase">
                Availability Status
              </p>

              <div className="mt-3 inline-flex items-center gap-2.5 rounded-full bg-[#FFECB5] px-4 py-1.5 text-xs font-medium text-[#111114]">
                <span className={`h-2 w-2 rounded-full ${dotClass}`} />
                <span>{contactConfig.availability.label}</span>
              </div>

              <p className="mt-3 text-sm font-medium text-[#111114]">
                {contactConfig.availability.detail}
              </p>
              <p className="mt-1 text-sm text-[#52525B]">{contactConfig.responseTime}</p>
            </div>

            {/* Studio & Reach */}
            <div className="border-t border-[#111114]/10 pt-7">
              <p className="font-mono-label text-xs tracking-[0.18em] text-[#785308] uppercase">
                Studio &amp; Reach
              </p>
              <p className="mt-2 text-base text-[#111114]">{contactConfig.location}</p>
            </div>

            {/* Social */}
            <div className="border-t border-[#111114]/10 pt-7">
              <p className="font-mono-label text-xs tracking-[0.18em] text-[#785308] uppercase">
                Social
              </p>
              <div className="mt-3 flex flex-col gap-2.5">
                {contactConfig.socials.map((social) => {
                  const isLinkedIn =
                    social.id === 'linkedin' ||
                    social.label?.toLowerCase().includes('linkedin')
                  const isCgTrader =
                    social.id === 'cgtrader' ||
                    social.label?.toLowerCase().includes('cgtrader') ||
                    social.url?.toLowerCase().includes('cgtrader')
                  return (
                    <a
                      key={social.id}
                      href={social.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group inline-flex items-center gap-2.5 text-base font-medium text-[#111114] transition-colors hover:text-[#785308]"
                    >
                      {isCgTrader ? (
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.75"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                          className="h-[18px] w-[18px] shrink-0 text-[#785308]"
                        >
                          <path d="M12 2.5L20 7v10l-8 4.5L4 17V7l8-4.5z" />
                          <path d="M12 12l8-5M12 12v9.5M12 12L4 7" />
                        </svg>
                      ) : isLinkedIn ? (
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.75"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                          className="h-[18px] w-[18px] shrink-0 text-[#785308]"
                        >
                          <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
                          <rect width="4" height="12" x="2" y="9" />
                          <circle cx="4" cy="4" r="2" />
                        </svg>
                      ) : (
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.75"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                          className="h-[18px] w-[18px] shrink-0 text-[#785308]"
                        >
                          <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                          <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                          <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
                        </svg>
                      )}
                      <span>
                        {social.label} • {social.handle}
                      </span>
                      <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </a>
                  )
                })}
              </div>
            </div>
          </aside>

          {/* Right Column — Inquiry Form Inside a Beveled Bordered Container */}
          <div className="rounded-2xl border border-[#111114]/15 bg-[#FFFDF9]/75 p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_8px_24px_rgba(17,17,20,0.04)] sm:p-8 lg:col-span-7 lg:p-10">
            {submitted ? (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-xl border border-[#E5C97B]/50 bg-[#FBF3D5] p-6 sm:p-8"
              >
                <p className="font-mono-label text-xs tracking-[0.2em] text-[#785308] uppercase">
                  INQUIRY RECEIVED
                </p>
                <h2 className="font-editorial mt-2 text-3xl font-medium text-[#111114]">
                  Thank you, {name.trim()}.
                </h2>
                <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#3F3F46] md:text-base">
                  {submitStatus === 'saved'
                    ? `Your inquiry has been received by CG Sapphire Studio. ${contactConfig.responseTime || 'Typically replies within 24–48 hrs'}.`
                    : `Your inquiry has been recorded. ${contactConfig.responseTime || 'Typically replies within 24–48 hrs'}.`}
                </p>

                <div className="mt-6 flex justify-center">
                  <button
                    type="button"
                    onClick={handleReset}
                    className="cursor-pointer rounded-full border border-[#111114]/15 bg-white px-6 py-2.5 text-sm font-medium text-[#111114] shadow-xs transition-colors hover:bg-[#FAF8F4]"
                  >
                    Send Another Inquiry
                  </button>
                </div>
              </motion.div>
            ) : (
              <form onSubmit={handleSubmit} noValidate className="space-y-8">
                {/* Honeypot anti-spam field */}
                <input
                  type="text"
                  name="website"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  tabIndex={-1}
                  autoComplete="off"
                  aria-hidden="true"
                  className="hidden"
                />
                {/* Name & Email */}
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="contact-name"
                      className="font-mono-label block text-xs tracking-[0.16em] text-[#785308] uppercase"
                    >
                      Your Name *
                    </label>
                    <input
                      id="contact-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Full Name"
                      className="mt-2 w-full border-b border-[#111114]/20 bg-transparent py-2.5 text-base text-[#111114] placeholder:text-[#111114]/35 focus:border-[#785308] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="contact-email"
                      className="font-mono-label block text-xs tracking-[0.16em] text-[#785308] uppercase"
                    >
                      Your Email *
                    </label>
                    <input
                      id="contact-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="example@gmail.com"
                      className="mt-2 w-full border-b border-[#111114]/20 bg-transparent py-2.5 text-base text-[#111114] placeholder:text-[#111114]/35 focus:border-[#785308] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Discipline / Scope Pills */}
                <div>
                  <span className="font-mono-label block text-xs tracking-[0.16em] text-[#785308] uppercase">
                    Discipline / Scope
                  </span>
                  <div className="mt-3 flex flex-wrap gap-2.5">
                    {visibleDisciplines.map((item) => {
                      const isSelected = selectedDisciplines.includes(item)
                      return (
                        <button
                          key={item}
                          type="button"
                          onClick={() => toggleDiscipline(item)}
                          aria-pressed={isSelected}
                          className={`cursor-pointer rounded-full px-4 py-2 text-sm transition-all duration-200 ${
                            isSelected
                              ? 'bg-[#FFE7A0] font-medium text-[#111114] shadow-[0_4px_14px_rgba(217,165,58,0.28)]'
                              : 'border border-black/[0.06] bg-[#FFF6DD] text-[#27272A] hover:bg-[#FFECB5]'
                          }`}
                        >
                          {item}
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Optional Timeline & Budget */}
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="contact-timeline"
                      className="font-mono-label block text-xs tracking-[0.16em] text-[#785308] uppercase"
                    >
                      Target Timeline (Optional)
                    </label>
                    <select
                      id="contact-timeline"
                      value={timeline}
                      onChange={(e) => setTimeline(e.target.value)}
                      className="mt-2 w-full cursor-pointer border-b border-[#111114]/20 bg-transparent py-2.5 text-base text-[#111114] focus:border-[#785308] focus:outline-none"
                    >
                      <option value="">Select timeline</option>
                      {contactConfig.timelineOptions.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="contact-budget"
                      className="font-mono-label block text-xs tracking-[0.16em] text-[#785308] uppercase"
                    >
                      Estimated Budget (Optional)
                    </label>
                    <select
                      id="contact-budget"
                      value={budget}
                      onChange={(e) => setBudget(e.target.value)}
                      className="mt-2 w-full cursor-pointer border-b border-[#111114]/20 bg-transparent py-2.5 text-base text-[#111114] focus:border-[#785308] focus:outline-none"
                    >
                      <option value="">Select budget range</option>
                      {contactConfig.budgetOptions.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Project Brief */}
                <div>
                  <label
                    htmlFor="contact-message"
                    className="font-mono-label block text-xs tracking-[0.16em] text-[#785308] uppercase"
                  >
                    Project Brief / Message *
                  </label>
                  <textarea
                    id="contact-message"
                    rows={5}
                    required
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Share your scope, deliverables, reference links, or NDA requirements..."
                    className="mt-2 w-full resize-y border-b border-[#111114]/20 bg-transparent py-2.5 text-base leading-relaxed text-[#111114] placeholder:text-[#111114]/35 focus:border-[#785308] focus:outline-none"
                  />
                </div>

                {error && (
                  <p role="alert" className="text-sm font-medium text-[#991B1B]">
                    {error}
                  </p>
                )}

                <div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex cursor-pointer items-center gap-2.5 rounded-full bg-[#FFE7A0] px-7 py-3 text-sm font-medium text-[#111114] shadow-[0_4px_14px_rgba(217,165,58,0.28)] transition-colors duration-200 hover:bg-[#FFECB5] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <Send className="h-4 w-4" />
                    <span>{submitting ? 'Sending Inquiry...' : 'Send Inquiry'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </main>
  )
}

