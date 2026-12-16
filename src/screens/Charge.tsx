import { useEffect, useRef, useState, type FormEvent } from 'react'
import { api, ApiError, type AppCharger, type ChargingRequest, type Session } from '../api'
import type { Go } from '../App'
import { clock, dateTime, duration, errorText, isDone, kWh, requestFailText } from '../messages'
import { usePoll } from '../usePoll'

const DEMO_CHARGER = import.meta.env.VITE_DEMO_CHARGER_ID as string | undefined
const canScan = 'BarcodeDetector' in window
const pickable = (status: string) => status === 'Available' || status === 'Preparing'

export function FindCharger({ go, error }: { go: Go; error?: string }) {
  const [id, setId] = useState('')
  const [scanning, setScanning] = useState(false)
  const open = (identity: string) => identity.trim() && go({ name: 'charger', identity: identity.trim() })
  const submit = (e: FormEvent) => { e.preventDefault(); open(id) }

  if (scanning) return <Scanner onCode={open} onClose={() => setScanning(false)} />
  return (
    <form onSubmit={submit} style={{ display: 'contents' }}>
      <h1>Find a charger</h1>
      <p className="muted">Scan the QR code on the charger or type its ID.</p>
      {canScan && <button type="button" onClick={() => setScanning(true)}>Scan QR code</button>}
      {DEMO_CHARGER && <button type="button" className="secondary" onClick={() => open(DEMO_CHARGER)}>Demo charger</button>}
      <label htmlFor="cid">Charger ID</label>
      <input id="cid" value={id} onChange={(e) => setId(e.target.value)} placeholder="e.g. CP-001" />
      {error && <p className="error">{error}</p>}
      <button className="secondary" disabled={!id.trim()}>Look up</button>
    </form>
  )
}

function Scanner({ onCode, onClose }: { onCode: (id: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const [error, setError] = useState('')
  const found = useRef(onCode)
  found.current = onCode
  useEffect(() => {
    let stream: MediaStream | undefined
    let timer: number | undefined
    let off = false
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const detector = new (window as any).BarcodeDetector({ formats: ['qr_code'] })
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }).then((s) => {
      stream = s
      if (off || !video.current) return s.getTracks().forEach((t) => t.stop())
      video.current.srcObject = s
      video.current.play()
      timer = window.setInterval(async () => {
        const [code] = await detector.detect(video.current).catch(() => [])
        if (code?.rawValue) found.current(code.rawValue)
      }, 300)
    }, () => setError("Can't use the camera. Type the charger ID instead."))
    return () => { off = true; clearInterval(timer); stream?.getTracks().forEach((t) => t.stop()) }
  }, [])
  return (
    <>
      <h1>Scan QR code</h1>
      {error ? <p className="error">{error}</p> : <video ref={video} muted playsInline />}
      <button className="secondary" onClick={onClose}>Cancel</button>
    </>
  )
}

export function Charger({ identity, error, go }: { identity: string; error?: string; go: Go }) {
  const [charger, setCharger] = useState<AppCharger>()
  const [picked, setPicked] = useState<number>()
  const [busy, setBusy] = useState(false)
  const [startError, setStartError] = useState(error ?? '')

  // Refresh every 10 s so connector status follows the plug (Available → Preparing).
  usePoll(() => api<AppCharger>('GET', `/app/chargers/${encodeURIComponent(identity)}`).then((c) => {
    setCharger(c)
    setPicked((p) => p ?? c.connectors.find((x) => pickable(x.status))?.connector_id)
  }, (e) => {
    if (e instanceof ApiError && e.status === 404) go({ name: 'find', error: errorText(e) })
    else setStartError(errorText(e))
  }), 10_000)

  async function start() {
    setBusy(true)
    setStartError('')
    try {
      const r = await api<ChargingRequest>('POST', '/app/charging/start', { charger_identity: identity, connector_id: picked })
      go({ name: 'starting', identity, requestId: r.id })
    } catch (e) {
      if (e instanceof ApiError && e.code === 'driver_has_active_session') return go({ name: 'live' })
      setStartError(errorText(e))
      setBusy(false)
    }
  }

  if (!charger) return <div className="center">{startError ? <p className="error">{startError}</p> : <div className="spinner" />}</div>
  return (
    <>
      <button className="link" style={{ alignSelf: 'start' }} onClick={() => go({ name: 'find' })}>‹ Back</button>
      <div className="row">
        <h1>{charger.site.name}</h1>
        <span className={`badge ${charger.online ? 'ok' : 'err'}`}>{charger.online ? 'Online' : 'Offline'}</span>
      </div>
      <p className="muted">{charger.site.address} · {charger.identity}</p>
      {!charger.online && <p className="error">This charger is offline. You can't start charging right now.</p>}
      <h2>Choose a connector</h2>
      {charger.connectors.map((c) => (
        <button key={c.connector_id} className={`connector ${picked === c.connector_id ? 'picked' : ''}`}
          disabled={!pickable(c.status)} onClick={() => setPicked(c.connector_id)}>
          <span>Connector {c.connector_id}</span>
          <span className={`badge ${pickable(c.status) ? 'ok' : c.status === 'Charging' ? 'live' : 'warn'}`}>{c.status}</span>
        </button>
      ))}
      {startError && <p className="error">{startError}</p>}
      <button disabled={busy || !charger.online || picked === undefined} onClick={start}>
        {busy ? 'Starting…' : startError ? 'Try again' : 'Start charging'}
      </button>
    </>
  )
}

export function Starting({ identity, requestId, go }: { identity: string; requestId: string; go: Go }) {
  const [status, setStatus] = useState('pending')
  usePoll(() => api<ChargingRequest>('GET', `/app/charging/requests/${requestId}`).then((r) => {
    if (r.session_id) return go({ name: 'live' })
    if (isDone(r)) return go({ name: 'charger', identity, error: requestFailText(r) })
    setStatus(r.status)
  }), 2000)
  return (
    <div className="center">
      <div className="spinner" />
      <h2>Starting…</h2>
      <p className="muted">{status === 'accepted' ? 'Charger accepted. Waiting for charging to begin.' : 'Sending the start request to the charger.'}</p>
    </div>
  )
}

export function Live({ error, go }: { error?: string; go: Go }) {
  const [session, setSession] = useState<Session>()
  const [stopError, setStopError] = useState(error ?? '')
  const [busy, setBusy] = useState(false)
  const [, tick] = useState(0)
  const last = useRef<string>(undefined)

  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 1000)
    return () => clearInterval(t)
  }, [])

  usePoll(() => api<{ session: Session | null }>('GET', '/app/charging/sessions/active').then((r) => {
    if (r.session) return (last.current = r.session.id, setSession(r.session))
    go(last.current ? { name: 'complete', sessionId: last.current } : { name: 'find' })
  }), 10_000)

  async function stop() {
    if (!session) return
    setBusy(true)
    setStopError('')
    try {
      const r = await api<ChargingRequest>('POST', '/app/charging/stop', { session_id: session.id })
      go({ name: 'stopping', requestId: r.id, sessionId: session.id })
    } catch (e) {
      if (e instanceof ApiError && e.code === 'session_not_active') return go({ name: 'complete', sessionId: session.id })
      setStopError(errorText(e))
      setBusy(false)
    }
  }

  if (!session) return <div className="center"><div className="spinner" /></div>
  return (
    <>
      <div className="row">
        <h1>Charging</h1>
        <span className="badge live">Live</span>
      </div>
      <p className="muted">{session.charger_identity} · connector {session.connector_id}</p>
      <div className="big">{kWh(session.energy_wh_live)}</div>
      <p className="muted" style={{ textAlign: 'center' }}>
        {session.last_meter_at ? `Updated ${clock(session.last_meter_at)}` : 'Waiting for the first meter reading…'}
      </p>
      <div className="stats">
        <div className="card"><div className="muted">Elapsed</div><h2>{duration(session.started_at)}</h2></div>
        <div className="card"><div className="muted">Started</div><h2>{clock(session.started_at)}</h2></div>
      </div>
      {stopError && <p className="error">{stopError}</p>}
      <button disabled={busy} onClick={stop} style={{ marginTop: 'auto' }}>{busy ? 'Stopping…' : 'Stop charging'}</button>
    </>
  )
}

export function Stopping({ requestId, sessionId, go }: { requestId: string; sessionId: string; go: Go }) {
  usePoll(() => Promise.all([
    api<ChargingRequest>('GET', `/app/charging/requests/${requestId}`),
    api<Session>('GET', `/app/charging/sessions/${sessionId}`),
  ]).then(([r, s]) => {
    if (s.stopped_at) go({ name: 'complete', sessionId })
    else if (isDone(r)) go({ name: 'live', error: requestFailText(r) })
  }), 2000)
  return (
    <div className="center">
      <div className="spinner" />
      <h2>Stopping…</h2>
      <p className="muted">Waiting for the charger to end the session.</p>
    </div>
  )
}

export function Complete({ sessionId, go }: { sessionId: string; go: Go }) {
  const [s, setS] = useState<Session>()
  const [error, setError] = useState('')
  useEffect(() => {
    api<Session>('GET', `/app/charging/sessions/${sessionId}`).then(setS, (e) => setError(errorText(e)))
  }, [sessionId])

  if (error) return <p className="error">{error}</p>
  if (!s) return <div className="center"><div className="spinner" /></div>
  return (
    <>
      <h1>Session complete</h1>
      <p className="muted">{s.charger_identity} · connector {s.connector_id}</p>
      <div className="big">{kWh(s.energy_wh)}</div>
      <div className="card">
        <div className="row"><span className="muted">Duration</span><b>{duration(s.started_at, s.stopped_at)}</b></div>
        <div className="row"><span className="muted">Started</span><b>{dateTime(s.started_at)}</b></div>
        <div className="row"><span className="muted">Ended</span><b>{s.stopped_at ? dateTime(s.stopped_at) : '—'}</b></div>
      </div>
      <button onClick={() => go({ name: 'history' })} style={{ marginTop: 'auto' }}>Done</button>
    </>
  )
}
