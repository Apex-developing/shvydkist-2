import { useCallback, useEffect, useRef, useState } from 'react'
import { get as g0, set as s0, del as d0 } from 'idb-keyval'
import { AppError, type Backend } from './backend'
import type { Member, QueueOp, Tables } from './types'
// Player і Trainer лежать на одному сайті, тому мають різні ключі сховища.
const K = (k: string) => `${import.meta.env.VITE_APP}:${k}`
const get = <T,>(k: string) => g0<T>(K(k)), set = (k: string, v: unknown) => s0(K(k), v), del = (k: string) => d0(K(k))
export type Sync = 'saved' | 'pending' | 'error' | 'offline'
const opKey = (o: QueueOp) => o.table + (o.table === 'item_checks' ? o.row.item_id : o.row.session_id)
/** Накладає ще не надіслані відмітки поверх даних із сервера. */
export function overlay(t: Tables, q: QueueOp[]): Tables {
  const c = [...t.item_checks], f = [...t.session_feedback]
  for (const o of q) {
    if (o.table === 'item_checks') { const i = c.findIndex(x => x.item_id === o.row.item_id); const b = c[i] ?? { is_done: false, checked_at: null, deleted_at: null }; const n = { ...b, ...o.row } as typeof c[0]; i < 0 ? c.push(n) : (c[i] = n) }
    else { const i = f.findIndex(x => x.session_id === o.row.session_id); const b = f[i] ?? { completed_at: null, pain: null, note: '', deleted_at: null }; const n = { ...b, ...o.row } as typeof f[0]; i < 0 ? f.push(n) : (f[i] = n) }
  }
  return { ...t, item_checks: c, session_feedback: f }
}
export function useStore(b: Backend, persist: boolean) {
  const [member, setMember] = useState<Member | null | 'loading' | 'unlinked'>('loading')
  const [base, setBase] = useState<Tables | null>(null)
  const [queue, setQueue] = useState<QueueOp[]>([])
  const [sync, setSync] = useState<Sync>('saved')
  const q = useRef<QueueOp[]>([]), busy = useRef(false), alive = useRef<Member | null>(null)
  const putQ = (n: QueueOp[]) => { q.current = n; setQueue(n); if (persist) void set('queue', n) }

  const pull = useCallback(async () => {
    try {
      const t = await b.load(); setBase(t); if (persist) void set('tables', t)
      setSync(q.current.length ? 'pending' : 'saved')
    } catch (e) { setSync(e instanceof AppError && e.code === 'network' ? (q.current.length ? 'pending' : 'offline') : 'error') }
  }, [b])

  const flush = useCallback(async () => {
    if (busy.current) return
    busy.current = true
    try {
      while (q.current.length) {
        const op = q.current[0]; await b.push(op)
        // Якщо під час надсилання відмітку змінили ще раз, нова версія лишається в черзі.
        putQ(q.current.filter(x => x !== op))
      }
      await pull()
    } catch (e) { setSync(e instanceof AppError && e.code === 'network' ? 'pending' : 'error') }
    finally { busy.current = false }
  }, [b, pull])

  const enter = useCallback(async () => {
    if (persist && !navigator.onLine) setSync(q.current.length ? 'pending' : 'offline')
    const m = await b.member()
    if (m === "offline") { setSync(q.current.length ? "pending" : "offline"); if (!alive.current) setMember(null); return }
    if (m && m !== 'unlinked') { alive.current = m; if (persist) void set('member', m); setMember(m); await flush() }
    else { alive.current = null; setMember(m) }
  }, [b, flush])

  useEffect(() => {
    let on = true
    ;(async () => {
      if (persist) {
        try {
          const [m, t, o] = await Promise.all([get<Member>('member'), get<Tables>('tables'), get<QueueOp[]>('queue')])
          if (!on) return
          if (o) { q.current = o; setQueue(o) }
          if (t) setBase(t)
          if (m && t) { alive.current = m; setMember(m) }
        } catch { /* сховище недоступне: працюємо лише з мережею */ }
      }
      if (on) await enter().catch(() => setSync('error'))
    })()
    return () => { on = false }
  }, [b])

  const ready = typeof member === 'object' && member !== null
  useEffect(() => {
    if (!ready) return
    let t: ReturnType<typeof setTimeout>
    const soon = () => { clearTimeout(t); t = setTimeout(() => void flush(), 250) }
    const off = b.subscribe(soon)
    const vis = () => { if (document.visibilityState === 'visible') soon() }
    const lost = () => setSync(q.current.length ? 'pending' : 'offline')
    addEventListener('online', soon); addEventListener('offline', lost); document.addEventListener('visibilitychange', vis)
    const timer = setInterval(() => { if (q.current.length) soon() }, 20000)
    return () => { clearTimeout(t); clearInterval(timer); off(); removeEventListener('online', soon); removeEventListener('offline', lost); document.removeEventListener('visibilitychange', vis) }
  }, [ready, b, flush])

  const mark = (op: QueueOp) => {
    const old = q.current.find(x => opKey(x) === opKey(op))
    const merged = { table: op.table, row: { ...(old?.row ?? {}), ...op.row } } as QueueOp
    putQ([...q.current.filter(x => x !== old), merged]); setSync('pending'); void flush()
  }
  return {
    member, tables: base && overlay(base, queue), sync, pending: queue.length, mark, reload: pull, enter,
    async signIn(e: string, p: string) { await b.signIn(e, p); await enter() },
    async signOut() {
      await b.signOut(); alive.current = null; putQ([]); setBase(null); setMember(null)
      if (persist) await Promise.all([del('member'), del('tables'), del('queue')])
    },
  }
}
export type Store = ReturnType<typeof useStore>
