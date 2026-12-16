import { useEffect, useState } from 'react'
import { api, signOut, type AppUser, type Session } from '../api'
import type { Go } from '../App'
import { dateTime, duration, errorText, kWh } from '../messages'

type Page = { sessions: Session[]; next_cursor: string | null }

export function History({ go }: { go: Go }) {
  const [sessions, setSessions] = useState<Session[]>()
  const [cursor, setCursor] = useState<string | null>(null)
  const [error, setError] = useState('')

  const load = (after: string | null) =>
    api<Page>('GET', `/app/charging/sessions?limit=20${after ? `&cursor=${encodeURIComponent(after)}` : ''}`).then((p) => {
      setSessions((prev) => (after ? [...(prev ?? []), ...p.sessions] : p.sessions))
      setCursor(p.next_cursor)
    }, (e) => setError(errorText(e)))

  useEffect(() => { load(null) }, [])

  return (
    <>
      <h1>History</h1>
      {error && <p className="error">{error}</p>}
      {sessions?.length === 0 && <p className="muted">No charging sessions yet. Your charges will show up here.</p>}
      {sessions?.map((s) => (
        <button key={s.id} className="connector" onClick={() => go({ name: 'complete', sessionId: s.id })}>
          <span style={{ textAlign: 'left' }}>
            {dateTime(s.started_at)}
            <br /><span className="muted">{s.charger_identity} · {s.stopped_at ? duration(s.started_at, s.stopped_at) : 'In progress'}</span>
          </span>
          <b>{kWh(s.energy_wh)}</b>
        </button>
      ))}
      {cursor && <button className="secondary" onClick={() => load(cursor)}>Load more</button>}
    </>
  )
}

export function Account() {
  const [me, setMe] = useState<AppUser>()
  const [error, setError] = useState('')
  useEffect(() => { api<AppUser>('GET', '/app/me').then(setMe, (e) => setError(errorText(e))) }, [])

  return (
    <>
      <h1>Account</h1>
      {error && <p className="error">{error}</p>}
      {me && (
        <div className="card">
          <div className="row"><span className="muted">Phone</span><b>{me.phone}</b></div>
          <div className="row"><span className="muted">Member since</span><b>{new Date(me.created_at).toLocaleDateString()}</b></div>
        </div>
      )}
      <button className="secondary" onClick={signOut} style={{ marginTop: 'auto' }}>Sign out</button>
    </>
  )
}
