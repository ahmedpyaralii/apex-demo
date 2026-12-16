import { useEffect, useState, type FormEvent } from 'react'
import { publicApi, saveTokens, type Tokens } from '../api'
import type { Go } from '../App'
import { errorText } from '../messages'

type Challenge = { challenge_id: string; resend_after: number }
const sendCode = (phone: string) => publicApi<Challenge>('POST', '/app/auth/otp', { phone })

export function PhoneEntry({ go }: { go: Go }) {
  const [phone, setPhone] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    const p = phone.replace(/[\s()-]/g, '')
    if (!/^\+[1-9][0-9]{7,14}$/.test(p)) return setError('Enter the number in international format, e.g. +14155550100.')
    setBusy(true)
    setError('')
    try {
      const c = await sendCode(p)
      go({ name: 'code', phone: p, challengeId: c.challenge_id, resendAfter: c.resend_after })
    } catch (err) {
      setError(errorText(err))
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} style={{ display: 'contents' }}>
      <h1>Charge with Apex</h1>
      <p className="muted">Sign in or create an account with your phone number.</p>
      <label htmlFor="phone">Phone number</label>
      <input id="phone" type="tel" autoComplete="tel" placeholder="+14155550100" value={phone}
        onChange={(e) => setPhone(e.target.value)} autoFocus />
      {error && <p className="error">{error}</p>}
      <button disabled={busy || !phone}>{busy ? 'Sending…' : 'Send code'}</button>
    </form>
  )
}

type CodeProps = { phone: string; challengeId: string; resendAfter: number; go: Go; onSignedIn: () => void }

export function CodeEntry({ phone, challengeId, resendAfter, go, onSignedIn }: CodeProps) {
  const [challenge, setChallenge] = useState(challengeId)
  const [wait, setWait] = useState(resendAfter)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (wait <= 0) return
    const t = setTimeout(() => setWait(wait - 1), 1000)
    return () => clearTimeout(t)
  }, [wait])

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      saveTokens(await publicApi<Tokens>('POST', '/app/auth/verify', { challenge_id: challenge, code }))
      onSignedIn()
    } catch (err) {
      setError(errorText(err))
      setBusy(false)
    }
  }

  async function resend() {
    setError('')
    try {
      const c = await sendCode(phone)
      setChallenge(c.challenge_id)
      setWait(c.resend_after)
    } catch (err) {
      setError(errorText(err))
    }
  }

  return (
    <form onSubmit={submit} style={{ display: 'contents' }}>
      <h1>Enter the code</h1>
      <p className="muted">We sent a 6-digit code to {phone}.</p>
      <label htmlFor="code">Code</label>
      <input id="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code}
        onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} autoFocus />
      {error && <p className="error">{error}</p>}
      <button disabled={busy || code.length !== 6}>{busy ? 'Checking…' : 'Sign in'}</button>
      <div className="row">
        <button type="button" className="link" onClick={() => go({ name: 'phone' })}>Change number</button>
        <button type="button" className="link" disabled={wait > 0} onClick={resend}>
          {wait > 0 ? `Resend in ${wait} s` : 'Resend code'}
        </button>
      </div>
    </form>
  )
}
