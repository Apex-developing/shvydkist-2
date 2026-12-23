import type { Backend } from './backend'
import { useState } from 'react'
import { AppError } from './backend'
import type { Store } from './store'
import type { Exercise, Member, Session, Tables } from './types'
import { KIND, live } from './logic'
export type Toast = { text: string; undo?: () => void } | null
export type P = { st: Store; t: Tables; me: Member; backend: Backend; setToast: (t: Toast) => void; open: (id: string | null, mode?: Mode) => void }
export type Mode = 'view' | 'move' | 'edit'
export type EP = { s: Session; st: Store; t: Tables; backend: Backend; setToast: (t: Toast) => void; close: () => void }
export const itemsOf = (t: Tables, id: string) => live(t.session_items).filter(i => i.session_id === id).sort((a, b) => a.position - b.position)
export const fb = (t: Tables, id: string) => t.session_feedback.find(f => f.session_id === id && !f.deleted_at)
export const isDone = (t: Tables, id: string) => !!fb(t, id)?.completed_at
export const low = (x: string) => x.charAt(0).toLowerCase() + x.slice(1)
export const errText = (e: unknown) => {
  const c = e instanceof AppError ? e.code : 'other'
  return { network: 'Немає мережі. Зміна не збережена, спробуй ще раз, коли з’явиться інтернет.', conflict: 'Заняття вже змінили на іншому пристрої.', completed: 'Заняття завершене, тому закрите від змін.', login: 'Пошта або пароль не збігаються.', other: 'Не вдалося зберегти. Спробуй ще раз.' }[c]
}
export const store = { get: (k: string) => { try { return localStorage.getItem(k) } catch { return null } }, set: (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* немає сховища */ } } }
export function Status({ st }: { st: Store }) {
  const x = { saved: 'Збережено', pending: 'Чекає на мережу', offline: 'Без мережі', error: 'Помилка' }[st.sync]
  return <button className={'status ' + st.sync} onClick={() => void st.enter()} title="Оновити">{x}</button>
}
export const Chip = ({ k }: { k: Session['kind'] }) => <span className={'chip k-' + k}>{KIND[k]}</span>

export function Login({ st, name }: { st: Store; name: string }) {
  const [e, setE] = useState(''), [p, setP] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  return <form className="login" onSubmit={async ev => { ev.preventDefault(); setBusy(true); setErr(''); try { await st.signIn(e.trim(), p) } catch (x) { setErr(errText(x).replace('Зміна не збережена, спробуй', 'Спробуй')) } setBusy(false) }}>
    <p className="quiet">Швидкість на корті</p><h1>{name}</h1><p>Увійди один раз, далі застосунок пам’ятатиме тебе.</p>
    <label>Пошта<input type="email" autoComplete="username" required value={e} onChange={x => setE(x.target.value)} /></label>
    <label>Пароль<input type="password" autoComplete="current-password" required value={p} onChange={x => setP(x.target.value)} /></label>
    {err && <p className="err" role="alert">{err}</p>}
    <button className="btn main" disabled={busy}>{busy ? 'Входжу…' : 'Увійти'}</button>
  </form>
}
export function How({ e }: { e: Exercise }) {
  return <div className="how"><p>{e.how_to}.</p>{e.mistake && <p><b>Уникай:</b> {low(e.mistake)}.</p>}{e.video_url && <a className="btn" href={e.video_url} target="_blank" rel="noopener noreferrer">Дивитися відео</a>}</div>
}
