import { useEffect, useState } from 'react'
import { ArrowLeft, Check, Eye, EyeOff, KeyRound, Lock, LogOut } from 'lucide-react'
import {
  ADMIN_EMAIL,
  isAuthorizedAdmin,
  isSupabaseConfigured,
  supabase,
} from '../lib/supabaseClient'

export default function AdminAuthGate({ children }) {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(isSupabaseConfigured)
  const [mode, setMode] = useState(() => {
    if (typeof window !== 'undefined' && window.location.hash.includes('type=recovery')) {
      return 'recovery'
    }
    return 'signin'
  }) // 'signin' | 'forgot' | 'recovery'

  // Sign-in state
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  // Forgot password state
  const [resetEmail, setResetEmail] = useState(ADMIN_EMAIL || 'cgsapphire01@gmail.com')
  const [resetMessage, setResetMessage] = useState('')

  // Recovery ("Set New Password") state
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [recoveryDone, setRecoveryDone] = useState(false)

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false)
      return
    }

    let active = true
    supabase.auth.getSession().then(({ data, error: sessionErr }) => {
      if (!active) return
      if (sessionErr) setError(sessionErr.message)
      setSession(data?.session ?? null)
      setLoading(false)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return
      if (event === 'PASSWORD_RECOVERY') {
        setMode('recovery')
        setRecoveryDone(false)
      }
      setSession(nextSession)
      setLoading(false)
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  const handleSignIn = async (e) => {
    e.preventDefault()
    if (!supabase) return
    setError('')
    setSubmitting(true)

    try {
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      })

      if (signInError) {
        setError(signInError.message)
      } else if (data?.user && !isAuthorizedAdmin(data.user)) {
        await supabase.auth.signOut()
        setError('This account is not authorized for Studio Admin access.')
      }
    } catch (err) {
      setError(err?.message || 'Unable to sign in right now.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleSendReset = async (e) => {
    e.preventDefault()
    if (!supabase) return
    setError('')
    setResetMessage('')

    const targetEmail = resetEmail.trim()
    if (!targetEmail) {
      setError('Please enter your administrator email address.')
      return
    }

    setSubmitting(true)
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(targetEmail, {
        redirectTo: `${window.location.origin}/admin`,
      })
      if (resetError) {
        setError(resetError.message)
      } else {
        setResetMessage(
          `Password reset link sent to ${targetEmail}. Check your inbox (and spam folder) to continue.`
        )
      }
    } catch (err) {
      setError(err?.message || 'Unable to send reset email.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleSetNewPassword = async (e) => {
    e.preventDefault()
    if (!supabase) return
    setError('')

    if (newPassword.length < 6) {
      setError('Password must be at least 6 characters.')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    setSubmitting(true)
    try {
      const { error: updateErr } = await supabase.auth.updateUser({
        password: newPassword,
      })
      if (updateErr) {
        setError(updateErr.message)
      } else {
        setRecoveryDone(true)
        if (window.location.hash) {
          window.history.replaceState(null, '', window.location.pathname)
        }
        setMode('signin')
      }
    } catch (err) {
      setError(err?.message || 'Unable to update password.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleSignOut = async () => {
    if (!supabase) return
    await supabase.auth.signOut()
    setSession(null)
    setMode('signin')
  }

  if (!isSupabaseConfigured) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F5F2EB] px-6 py-16 text-[#111114]">
        <div className="w-full max-w-lg rounded-2xl border border-[#111114]/15 bg-[#FFFDF9]/80 p-8 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_8px_24px_rgba(17,17,20,0.04)]">
          <p className="font-mono-label text-[11px] tracking-[0.22em] text-[#785308] uppercase">
            00 // STUDIO VAULT
          </p>
          <h1 className="font-editorial mt-2 text-4xl font-medium text-[#111114]">
            Supabase Setup Required
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#3F3F46]">
            Environment keys are not configured yet. Create a{' '}
            <code className="font-mono-label rounded bg-[#FFF6DD] px-1.5 py-0.5 text-xs">
              .env
            </code>{' '}
            file from{' '}
            <code className="font-mono-label rounded bg-[#FFF6DD] px-1.5 py-0.5 text-xs">
              .env.example
            </code>{' '}
            with:
          </p>
          <ul className="font-mono-label mt-4 space-y-1.5 rounded-xl border border-[#111114]/10 bg-[#FFF6DD] p-4 text-xs text-[#111114]">
            <li>VITE_SUPABASE_URL</li>
            <li>VITE_SUPABASE_ANON_KEY</li>
            <li>VITE_ADMIN_EMAIL (optional)</li>
          </ul>
        </div>
      </main>
    )
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F5F2EB] px-6 py-16 text-[#111114]">
        <p className="font-mono-label text-xs tracking-[0.22em] text-[#785308] uppercase">
          Verifying Studio Session...
        </p>
      </main>
    )
  }

  // Password Recovery ("Set New Password") Screen
  if (mode === 'recovery' && !recoveryDone) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F5F2EB] px-6 py-16 text-[#111114]">
        <div className="w-full max-w-md rounded-2xl border border-[#111114]/15 bg-[#FFFDF9]/80 p-8 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_8px_24px_rgba(17,17,20,0.04)]">
          <div className="flex items-center justify-between">
            <p className="font-mono-label text-[11px] tracking-[0.22em] text-[#785308] uppercase">
              00 // ACCOUNT RECOVERY
            </p>
            <KeyRound className="h-4 w-4 text-[#785308]" strokeWidth={1.6} />
          </div>

          <h1 className="font-editorial mt-2 text-4xl font-medium text-[#111114]">
            Set New Password
          </h1>
          <p className="mt-2 text-sm text-[#52525B]">
            Enter a new password for your administrator account.
          </p>

          <form onSubmit={handleSetNewPassword} className="mt-7 space-y-5">
            <div>
              <label
                htmlFor="recovery-password"
                className="font-mono-label block text-xs tracking-[0.16em] text-[#785308] uppercase"
              >
                New Password
              </label>
              <div className="relative mt-2 flex items-center">
                <input
                  id="recovery-password"
                  type={showNewPassword ? 'text' : 'password'}
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min 6 characters"
                  className="w-full border-b border-[#111114]/20 bg-transparent py-2 pr-9 text-base text-[#111114] placeholder:text-[#111114]/35 focus:border-[#785308] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword((prev) => !prev)}
                  aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-1 cursor-pointer p-1 text-[#52525B] hover:text-[#111114]"
                >
                  {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="recovery-confirm"
                className="font-mono-label block text-xs tracking-[0.16em] text-[#785308] uppercase"
              >
                Confirm Password
              </label>
              <input
                id="recovery-confirm"
                type={showNewPassword ? 'text' : 'password'}
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                className="mt-2 w-full border-b border-[#111114]/20 bg-transparent py-2 text-base text-[#111114] placeholder:text-[#111114]/35 focus:border-[#785308] focus:outline-none"
              />
            </div>

            {error && (
              <p role="alert" className="text-sm font-medium text-[#991B1B]">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full cursor-pointer rounded-full bg-[#FFE7A0] px-6 py-3 text-sm font-medium text-[#111114] shadow-[0_4px_14px_rgba(217,165,58,0.28)] transition-colors hover:bg-[#FFECB5] disabled:opacity-60"
            >
              {submitting ? 'Updating Password...' : 'Update Password & Continue'}
            </button>
          </form>
        </div>
      </main>
    )
  }

  if (session?.user && !isAuthorizedAdmin(session.user)) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F5F2EB] px-6 py-16 text-[#111114]">
        <div className="w-full max-w-md rounded-2xl border border-[#111114]/15 bg-[#FFFDF9]/80 p-8 text-center">
          <p className="font-mono-label text-[11px] tracking-[0.22em] text-[#991B1B] uppercase">
            ACCESS RESTRICTED
          </p>
          <h1 className="font-editorial mt-2 text-3xl font-medium text-[#111114]">
            Unauthorized Account
          </h1>
          <p className="mt-3 text-sm text-[#52525B]">
            Signed in as <span className="font-medium text-[#111114]">{session.user.email}</span>.
            Only <span className="font-medium text-[#111114]">{ADMIN_EMAIL}</span> is permitted.
          </p>
          <button
            type="button"
            onClick={handleSignOut}
            className="mt-6 inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#FFE7A0] px-6 py-2.5 text-sm font-medium text-[#111114] hover:bg-[#FFECB5]"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </main>
    )
  }

  if (!session) {
    if (mode === 'forgot') {
      return (
        <main className="flex min-h-screen items-center justify-center bg-[#F5F2EB] px-6 py-16 text-[#111114]">
          <div className="w-full max-w-md rounded-2xl border border-[#111114]/15 bg-[#FFFDF9]/80 p-8 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_8px_24px_rgba(17,17,20,0.04)]">
            <div className="flex items-center justify-between">
              <p className="font-mono-label text-[11px] tracking-[0.22em] text-[#785308] uppercase">
                00 // PASSWORD RESET
              </p>
              <KeyRound className="h-4 w-4 text-[#785308]" strokeWidth={1.6} />
            </div>

            <h1 className="font-editorial mt-2 text-4xl font-medium text-[#111114]">
              Forgot Password
            </h1>
            <p className="mt-2 text-sm text-[#52525B]">
              We’ll email a secure recovery link to your studio admin address.
            </p>

            <form onSubmit={handleSendReset} className="mt-7 space-y-5">
              <div>
                <label
                  htmlFor="reset-email"
                  className="font-mono-label block text-xs tracking-[0.16em] text-[#785308] uppercase"
                >
                  Admin Email
                </label>
                <input
                  id="reset-email"
                  type="email"
                  required
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  placeholder="cgsapphire01@gmail.com"
                  className="mt-2 w-full border-b border-[#111114]/20 bg-transparent py-2 text-base text-[#111114] placeholder:text-[#111114]/35 focus:border-[#785308] focus:outline-none"
                />
              </div>

              {error && (
                <p role="alert" className="text-sm font-medium text-[#991B1B]">
                  {error}
                </p>
              )}

              {resetMessage && (
                <div className="flex items-start gap-2 rounded-xl border border-[#111114]/12 bg-[#FFF6DD] p-3.5 text-xs leading-relaxed text-[#111114]">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" />
                  <span>{resetMessage}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full cursor-pointer rounded-full bg-[#FFE7A0] px-6 py-3 text-sm font-medium text-[#111114] shadow-[0_4px_14px_rgba(217,165,58,0.28)] transition-colors hover:bg-[#FFECB5] disabled:opacity-60"
              >
                {submitting ? 'Sending Reset Link...' : 'Send Reset Link'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setError('')
                  setResetMessage('')
                  setMode('signin')
                }}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 py-1 text-xs font-medium text-[#52525B] hover:text-[#111114]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back to Sign In</span>
              </button>
            </form>
          </div>
        </main>
      )
    }

    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F5F2EB] px-6 py-16 text-[#111114]">
        <div className="w-full max-w-md rounded-2xl border border-[#111114]/15 bg-[#FFFDF9]/80 p-8 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_8px_24px_rgba(17,17,20,0.04)]">
          <div className="flex items-center justify-between">
            <p className="font-mono-label text-[11px] tracking-[0.22em] text-[#785308] uppercase">
              00 // STUDIO VAULT
            </p>
            <Lock className="h-4 w-4 text-[#785308]" strokeWidth={1.6} />
          </div>

          <h1 className="font-editorial mt-2 text-4xl font-medium text-[#111114]">
            Admin Access
          </h1>
          <p className="mt-2 text-sm text-[#52525B]">
            Sign in with your Supabase administrator credentials.
          </p>

          <form onSubmit={handleSignIn} className="mt-7 space-y-5">
            <div>
              <label
                htmlFor="admin-email"
                className="font-mono-label block text-xs tracking-[0.16em] text-[#785308] uppercase"
              >
                Email
              </label>
              <input
                id="admin-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="cgsapphire01@gmail.com"
                className="mt-2 w-full border-b border-[#111114]/20 bg-transparent py-2 text-base text-[#111114] placeholder:text-[#111114]/35 focus:border-[#785308] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="font-mono-label block text-xs tracking-[0.16em] text-[#785308] uppercase"
              >
                Password
              </label>
              <div className="relative mt-2 flex items-center">
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full border-b border-[#111114]/20 bg-transparent py-2 pr-9 text-base text-[#111114] placeholder:text-[#111114]/35 focus:border-[#785308] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-1 cursor-pointer p-1 text-[#52525B] hover:text-[#111114]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <div className="mt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setError('')
                    if (email.trim()) setResetEmail(email.trim())
                    setMode('forgot')
                  }}
                  className="cursor-pointer text-xs font-medium text-[#785308] underline underline-offset-4 hover:text-[#111114]"
                >
                  Forgot password?
                </button>
              </div>
            </div>

            {error && (
              <p role="alert" className="text-sm font-medium text-[#991B1B]">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full cursor-pointer rounded-full bg-[#FFE7A0] px-6 py-3 text-sm font-medium text-[#111114] shadow-[0_4px_14px_rgba(217,165,58,0.28)] transition-colors hover:bg-[#FFECB5] disabled:opacity-60"
            >
              {submitting ? 'Signing In...' : 'Sign In'}
            </button>
          </form>
        </div>
      </main>
    )
  }

  return children({ user: session.user, onSignOut: handleSignOut })
}
