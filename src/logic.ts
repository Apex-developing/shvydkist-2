import type { DateChange, Metric, Session, Tables } from './types'
export const KIND = { A: 'А', B: 'Б', V: 'В', test: 'Тест' } as const
export const KIND_NAME = { A: 'Вперед і вгору', B: 'Убік і розворот', V: 'Швидкість без стрибків', test: 'День тестів' } as const
export const MINUTES = { A: 'до 40 хв', B: 'до 40 хв', V: '25-30 хв', test: '45-60 хв' } as const
export const toISO = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const parse = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) }
export const addDays = (s: string, n: number) => { const d = parse(s); d.setDate(d.getDate() + n); return toISO(d) }
export const diffDays = (a: string, b: string) => Math.round((Date.UTC(...ymd(a)) - Date.UTC(...ymd(b))) / 864e5)
const ymd = (s: string): [number, number, number] => { const [y, m, d] = s.split('-').map(Number); return [y, m - 1, d] }
export const long = (s: string) => parse(s).toLocaleDateString('uk-UA', { weekday: 'long', day: 'numeric', month: 'long' })
export const short = (s: string) => parse(s).toLocaleDateString('uk-UA', { weekday: 'short', day: 'numeric', month: 'short' })
export const live = <T extends { deleted_at: string | null }>(r: T[]) => r.filter(x => !x.deleted_at)
export const byDate = (a: Session, b: Session) => a.date.localeCompare(b.date)

export function planMove(t: Tables, s: Session, date: string, following: boolean): DateChange[] {
  const delta = diffDays(date, s.date)
  const done = new Set(t.session_feedback.filter(f => f.completed_at).map(f => f.session_id))
  return live(t.sessions).filter(x => x.id === s.id || (following && x.date > s.date && !done.has(x.id)))
    .map(x => ({ id: x.id, date: addDays(x.date, delta), version: x.version }))
}
export function moveWarnings(t: Tables, ch: DateChange[]): string[] {
  const nd = new Map(ch.map(c => [c.id, c.date])), out: string[] = []
  const all = live(t.sessions).filter(s => !s.is_skipped).map(s => ({ ...s, moved: nd.has(s.id), date: nd.get(s.id) ?? s.date })).sort(byDate)
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const a = all[i], b = all[j], gap = diffDays(b.date, a.date)
    if (gap > 1) break
    if (a.moved === b.moved) continue
    if (gap === 0) out.push(`${short(a.date)}: два заняття в один день (${KIND[a.kind]} і ${KIND[b.kind]})`)
    else if (a.kind !== 'V' && b.kind !== 'V') out.push(`Між ${KIND[a.kind]} (${short(a.date)}) і ${KIND[b.kind]} (${short(b.date)}) менше 48 годин`)
  }
  return out
}
export const parseNum = (s: string): number | null | undefined => {
  const v = s.trim().replace(',', '.')
  if (!v) return null
  return /^\d+(\.\d+)?$/.test(v) ? Number(v) : undefined
}
export const fmt = (v: number, d: number) => v.toLocaleString('uk-UA', { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: false })
export const pct = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${fmt(Math.abs(v * 100), 1)}%`
/** stage: 1 = проміжний тест, 2 = фінальний */
export function evaluate(m: Metric, start: number | null, value: number | null, stage: number) {
  const exp = stage === 1 ? m.expected_mid : m.expected_final
  const target = start && exp != null ? start * (1 + exp) : null
  const change = start && value != null ? value / start - 1 : null
  let status: 'reached' | 'progress' | 'none' | null = null
  if (change != null && exp) status = change / exp >= 1 - 1e-9 ? 'reached' : change / exp > 0 ? 'progress' : 'none'
  return { target, change, status }
}
