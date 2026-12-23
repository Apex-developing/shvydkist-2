import { createClient } from '@supabase/supabase-js'
import { AppError, RESTORE_ORDER, type Backend } from './backend'
import { TABLES, type Member, type Tables } from './types'
const url = import.meta.env.VITE_SUPABASE_URL as string, key = import.meta.env.VITE_SUPABASE_KEY as string
const PK: Record<string, string> = { item_checks: 'item_id', session_feedback: 'session_id' }

function fail(e: { message?: string; status?: number; code?: string } | null, status?: number): never {
  const m = e?.message ?? ''
  if (m.includes('version_conflict')) throw new AppError('conflict', m)
  if (m.includes('session_completed')) throw new AppError('completed', m)
  if (!navigator.onLine || status === 0 || /fetch|network|load failed|timeout/i.test(m)) throw new AppError('network', m)
  throw new AppError('other', m)
}
export function supabaseBackend(app: string): Backend {
  const db = createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: `court-${app}` } })
  return {
    async member() {
      const { data, error } = await db.auth.getSession()
      if (error) return /refresh token|invalid/i.test(error.message) && navigator.onLine ? null : 'offline'
      if (!data.session) return null
      const r = await db.from('members').select('user_id,family_id,role,display_name').eq('user_id', data.session.user.id).maybeSingle()
      if (r.error) { if (r.status === 401) return null; return 'offline' }
      return (r.data as Member | null) ?? 'unlinked'
    },
    async signIn(email, password) {
      const { error } = await db.auth.signInWithPassword({ email, password })
      if (error) { if (error.status === 400) throw new AppError('login', error.message); fail(error) }
    },
    async signOut() { await db.auth.signOut({ scope: 'local' }) },
    async load() {
      const res = await Promise.all(TABLES.map(t => db.from(t).select('*').limit(5000)))
      const out: Record<string, unknown> = {}
      res.forEach((r, i) => { if (r.error) fail(r.error, r.status); out[TABLES[i]] = r.data })
      return out as unknown as Tables
    },
    async push(op) {
      const r = await db.from(op.table).upsert(op.row as never, { onConflict: PK[op.table] })
      if (r.error) fail(r.error, r.status)
    },
    async setDates(c) { const r = await db.rpc('set_dates', { p_changes: c }); if (r.error) fail(r.error, r.status) },
    async saveSession(id, version, focus, skipped, items) {
      const r = await db.rpc('save_session', { p_id: id, p_version: version, p_focus: focus, p_skipped: skipped, p_items: items })
      if (r.error) fail(r.error, r.status)
    },
    async saveExercise(e) {
      const { id, family_id, name, how_to, mistake, video_url, deleted_at } = e
      const r = await db.from('exercises').upsert({ id, family_id, name, how_to, mistake, video_url, deleted_at }); if (r.error) fail(r.error, r.status)
    },
    async saveResult(x) { const r = await db.from('test_results').upsert(x, { onConflict: 'metric_id,session_id' }); if (r.error) fail(r.error, r.status) },
    async restore(t) {
      const now = await this.load(), gone = new Date().toISOString()
      for (const n of RESTORE_ORDER) {
        const pk = PK[n] ?? 'id', rows = t[n] as unknown as Record<string, unknown>[]
        const keep = new Set(rows.map(r => r[pk]))
        const extra = (now[n] as unknown as Record<string, unknown>[]).filter(r => !keep.has(r[pk]) && !r.deleted_at).map(r => ({ ...r, deleted_at: gone, ...(n === 'test_results' ? { value: null } : {}) }))
        const all = [...rows, ...extra]
        if (!all.length) continue
        const r = await db.from(n).upsert(all as never, { onConflict: n === 'test_results' ? 'metric_id,session_id' : pk })
        if (r.error) fail(r.error, r.status)
      }
    },
    subscribe(cb) {
      const ch = db.channel('plan')
      TABLES.forEach(t => ch.on('postgres_changes', { event: '*', schema: 'public', table: t }, cb))
      ch.subscribe(s => { if (s === 'SUBSCRIBED') cb() })
      return () => { void db.removeChannel(ch) }
    },
  }
}
