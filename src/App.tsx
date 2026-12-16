import { useCallback, useEffect, useState } from 'react'
import { api, setSignedOutHandler, type Session } from './api'
import { errorText } from './messages'
import { CodeEntry, PhoneEntry } from './screens/Auth'
import { Charger, Complete, FindCharger, Live, Starting, Stopping } from './screens/Charge'
import { Account, History } from './screens/Me'

export type Screen =
  | { name: 'boot'; error?: string }
  | { name: 'phone' }
  | { name: 'code'; phone: string; challengeId: string; resendAfter: number }
  | { name: 'find'; error?: string }
  | { name: 'charger'; identity: string; error?: string }
  | { name: 'starting'; identity: string; requestId: string }
  | { name: 'live'; error?: string }
  | { name: 'stopping'; requestId: string; sessionId: string }
  | { name: 'complete'; sessionId: string }
  | { name: 'history' }
  | { name: 'account' }
export type Go = (s: Screen) => void

export default function App() {
  const [screen, go] = useState<Screen>({ name: 'boot' })

  // Signed in: open the live session if there is one, else Find a charger. Auth failures go to sign-in.
  const resume = useCallback(() => {
    api<{ session: Session | null }>('GET', '/app/charging/sessions/active')
      .then((r) => go(r.session ? { name: 'live' } : { name: 'find' }))
      .catch((e) => { if (e.status !== 401) go({ name: 'boot', error: errorText(e) }) })
  }, [])

  useEffect(() => {
    setSignedOutHandler(() => go({ name: 'phone' }))
    resume()
  }, [resume])

  const s = screen
  const page = (() => {
    switch (s.name) {
      case 'boot': return (
        <div className="center">
          {s.error ? <><p className="error">{s.error}</p><button onClick={resume}>Retry</button></> : <p>Loading…</p>}
        </div>
      )
      case 'phone': return <PhoneEntry go={go} />
      case 'code': return <CodeEntry {...s} go={go} onSignedIn={resume} />
      case 'find': return <FindCharger {...s} go={go} />
      case 'charger': return <Charger {...s} go={go} />
      case 'starting': return <Starting {...s} go={go} />
      case 'live': return <Live {...s} go={go} />
      case 'stopping': return <Stopping {...s} go={go} />
      case 'complete': return <Complete {...s} go={go} />
      case 'history': return <History go={go} />
      case 'account': return <Account />
    }
  })()

  const signedIn = !['boot', 'phone', 'code'].includes(s.name)
  const tab = s.name === 'history' || s.name === 'account' ? s.name : 'charge'
  return (
    <div className="phone">
      <main>{page}</main>
      {signedIn && (
        <nav className="tabs">
          <button className={tab === 'charge' ? 'on' : ''} onClick={resume}>Charge</button>
          <button className={tab === 'history' ? 'on' : ''} onClick={() => go({ name: 'history' })}>History</button>
          <button className={tab === 'account' ? 'on' : ''} onClick={() => go({ name: 'account' })}>Account</button>
        </nav>
      )}
    </div>
  )
}
