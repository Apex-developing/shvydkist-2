import { useEffect, useState, type ComponentType } from 'react'
import type { Backend } from './backend'
import { useStore } from './store'
import type { Exercise, Pain, Session, Tables } from './types'
import { KIND, KIND_NAME, MINUTES, addDays, byDate, diffDays, live, long, parse, short, toISO } from './logic'
import { Chip, How, Login, Status, fb, isDone, itemsOf, low, type EP, type Mode, type P, type Toast } from './ui'

/** Можливості, які є лише в Trainer. У збірку Player цей код не потрапляє. */
export interface TrainerKit {
  Move: ComponentType<EP>; Edit: ComponentType<EP>; Tests: ComponentType<P>; Backup: ComponentType<P>; Alerts: ComponentType<P & { demo?: boolean }>
  ExForm: ComponentType<{ e: Exercise; back: () => void; save: (e: Exercise) => Promise<void> }>
}
type Tab = 'today' | 'cal' | 'ex' | 'tests' | 'more'
type Q = P & { kit?: TrainerKit; demo?: boolean }

export function App({ backend, persist, demo, kit }: { backend: Backend; persist: boolean; demo?: boolean; kit?: TrainerKit }) {
  const st = useStore(backend, persist), name = kit ? 'Trainer' : 'Player'
  const [tab, setTab] = useState<Tab>('today')
  const [cur, setCur] = useState<{ id: string; mode: Mode } | null>(null)
  const [toast, setToast] = useState<Toast>(null)
  useEffect(() => { if (toast) { const x = setTimeout(() => setToast(null), toast.undo ? 10000 : 3500); return () => clearTimeout(x) } }, [toast])
  const out = <button className="btn" onClick={() => void st.signOut()}>Вийти</button>
  if (st.member === 'loading') return <div className="center">Завантаження…</div>
  if (st.member === 'unlinked') return <div className="center"><h1>Доступ ще не налаштовано</h1><p>Цьому обліковому запису ще не призначено роль.</p>{out}</div>
  if (!st.member) return <Login st={st} name={name} />
  if ((st.member.role === 'trainer') !== !!kit) return <div className="center"><h1>Це застосунок {name}</h1><p>Твій обліковий запис для застосунку {kit ? 'Player' : 'Trainer'}. Відкрий його або увійди іншим записом.</p>{out}</div>
  if (!st.tables) return <div className="center"><p>{st.sync === 'error' || st.sync === 'offline' ? 'Не вдалося завантажити план.' : 'Завантаження плану…'}</p>{st.sync !== 'saved' && <button className="btn" onClick={() => void st.reload()}>Спробувати ще раз</button>}</div>
  const t = st.tables, s = cur && t.sessions.find(x => x.id === cur.id && !x.deleted_at)
  const p: Q = { st, t, me: st.member, backend, setToast, kit, demo, open: (id, mode = 'view') => setCur(id ? { id, mode } : null) }
  const go = (k: Tab) => { setTab(k); scrollTo(0, 0) }
  return <div className="app">
    <header className="top"><b>{name}</b><span><Status st={st} /><button className="dots" aria-label="Ще" aria-current={tab === 'more' ? 'page' : undefined} onClick={() => go('more')}>⋯</button></span></header>
    <main>
      {tab === 'today' && <Today {...p} />}
      {tab === 'cal' && <Schedule {...p} />}
      {tab === 'ex' && <Library {...p} />}
      {tab === 'tests' && kit && <kit.Tests {...p} />}
      {tab === 'more' && <More {...p} />}
    </main>
    <nav aria-label="Розділи">{([['today', 'Сьогодні'], ['cal', 'Графік'], ['ex', 'Вправи'], ...(kit ? [['tests', 'Тести']] : [])] as [Tab, string][]).map(([k, n]) =>
      <button key={k} aria-current={tab === k ? 'page' : undefined} onClick={() => go(k)}>{n}</button>)}</nav>
    {s && <Sheet key={s.id} {...p} s={s} mode={cur!.mode} />}
    {toast && <div className="toast" role="status"><span>{toast.text}</span>{toast.undo && <button onClick={() => { toast.undo!(); setToast(null) }}>Скасувати</button>}<button aria-label="Закрити" onClick={() => setToast(null)}>×</button></div>}
  </div>
}

function Row({ t, s, open, move }: { t: Tables; s: Session; open: P['open']; move?: boolean }) {
  const f = fb(t, s.id), d = isDone(t, s.id)
  return <div className={'row' + (s.is_skipped ? ' skipped' : '')}><button className="rowmain" onClick={() => open(s.id)}>
    <Chip k={s.kind} /><span className="grow"><b>{short(s.date)}</b><small>{s.is_skipped ? 'Пропускаємо' : KIND_NAME[s.kind]}</small></span>
    {f?.pain === 'stopped' ? <span className="tag bad">Біль</span> : f?.pain === 'mild' ? <span className="tag warn">Легкий біль</span> : d ? <span className="tag ok">Зроблено</span> : null}
  </button>{move && !d && <button className="btn" aria-label={`Перенести ${short(s.date)}`} onClick={() => open(s.id, 'move')}>Перенести</button>}</div>
}
function Today(p: Q) {
  const { t, open, kit } = p
  const today = toISO(new Date()), act = live(t.sessions).filter(s => !s.is_skipped).sort(byDate)
  const now = act.filter(s => s.date === today), next = act.find(s => s.date > today && !isDone(t, s.id))
  const missed = act.filter(s => s.date < today && !isDone(t, s.id) && diffDays(today, s.date) <= 7)
  const doneN = act.filter(s => isDone(t, s.id)).length
  return <>
    {kit && <kit.Alerts {...p} />}
    {now.map(s => <Session1 key={s.id} {...p} s={s} mode="view" />)}
    {!now.length && (next ? <section className={'hero k-' + next.kind}>
      <p>Сьогодні вільний день</p><p className="when">Наступне: {long(next.date)}</p><h1>{KIND_NAME[next.kind]}</h1>
      <p>{next.kind === 'test' ? 'Тест' : `Заняття ${KIND[next.kind]}`}, {MINUTES[next.kind]}, тиждень {next.week} з 8</p>
      <button className="btn ball" onClick={() => open(next.id)}>Подивитися вправи</button></section>
      : <section className="hero k-test"><h1>План завершено</h1><p>Зроблено {doneN} з {act.length}.</p></section>)}
    {missed.length > 0 && <><h2>Не відмічено за тиждень</h2>{missed.map(s => <Row key={s.id} t={t} s={s} open={open} move={!!kit} />)}</>}
  </>
}
function Schedule({ t, open, kit }: Q) {
  const all = live(t.sessions).sort(byDate), today = toISO(new Date())
  const first = all[0]?.date ?? today, last = all.at(-1)?.date ?? today
  const init = today < first ? first : today > last ? last : today
  const [m, setM] = useState(init.slice(0, 7))
  const d0 = parse(m + '-01'), start = addDays(m + '-01', -((d0.getDay() + 6) % 7))
  const n = Math.ceil(((d0.getDay() + 6) % 7 + new Date(d0.getFullYear(), d0.getMonth() + 1, 0).getDate()) / 7) * 7
  const shift = (k: number) => setM(toISO(new Date(d0.getFullYear(), d0.getMonth() + k, 1)).slice(0, 7))
  const mine = all.filter(s => s.date.startsWith(m))
  const act = all.filter(s => !s.is_skipped), doneN = act.filter(s => isDone(t, s.id)).length
  return <>
    <div className="monthbar"><button aria-label="Попередній місяць" onClick={() => shift(-1)}>‹</button><h1>{d0.toLocaleDateString('uk-UA', { month: 'long', year: 'numeric' }).replace(' р.', '')}</h1><button aria-label="Наступний місяць" onClick={() => shift(1)}>›</button></div>
    <div className="grid">{['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'].map(x => <span className="dow" key={x}>{x}</span>)}
      {Array.from({ length: n }, (_, i) => addDays(start, i)).map(d => {
        const ss = all.filter(s => s.date === d), out = !d.startsWith(m), num = Number(d.slice(8))
        const cls = 'day' + (out ? ' out' : '') + (d === today ? ' today' : '')
        if (!ss.length || out) return <span key={d} className={cls}>{num}</span>
        return <button key={d} className={cls} aria-label={`${long(d)}: ${ss.map(s => KIND_NAME[s.kind] + (isDone(t, s.id) ? ', зроблено' : '')).join('; ')}`} onClick={() => open(ss[0].id)}>{num}
          <span className="marks">{ss.map(s => <span key={s.id} className={`mark k-${s.kind}${s.is_skipped ? ' skipped' : ''}${fb(t, s.id)?.pain === 'stopped' ? ' pain' : ''}`}>{isDone(t, s.id) ? '✓' : s.kind === 'test' ? 'Т' : KIND[s.kind]}</span>)}</span></button>
      })}</div>
    <p className="legend"><span><Chip k="A" /> вперед і вгору</span><span><Chip k="B" /> убік</span><span><Chip k="V" /> без стрибків</span></p>
    {mine.length ? mine.map(s => <Row key={s.id} t={t} s={s} open={open} move={!!kit} />) : <p className="quiet">Цього місяця занять немає.</p>}
    <div className="meter" role="img" aria-label={`Зроблено ${doneN} з ${act.length}`}><i style={{ width: `${act.length ? doneN / act.length * 100 : 0}%` }} /></div><p className="quiet">Зроблено {doneN} з {act.length}</p>
  </>
}

function Sheet(p: Q & { s: Session; mode: Mode }) {
  useEffect(() => { document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = '' } }, [])
  const close = () => p.open(null)
  return <div className="sheet" role="dialog" aria-modal="true" aria-label={KIND_NAME[p.s.kind]}>
    <header className="top"><button className="back" onClick={close}>‹ Назад</button><Status st={p.st} /></header>
    <div className="body"><Session1 {...p} onDone={close} /></div></div>
}
function Session1({ s, st, t, backend, setToast, kit, mode: m0, onDone }: Q & { s: Session; mode: Mode; onDone?: () => void }) {
  const [mode, setMode] = useState<Mode>(m0)
  const items = itemsOf(t, s.id), f = fb(t, s.id), done = !!f?.completed_at
  const ok = new Set(t.item_checks.filter(c => c.is_done).map(c => c.item_id)), n = items.filter(i => ok.has(i.id)).length
  const feed = (r: object) => st.mark({ table: 'session_feedback', row: { session_id: s.id, family_id: s.family_id, ...r } })
  const [note, setNote] = useState(f?.note ?? '')
  const saveNote = () => { if (note !== (f?.note ?? '')) feed({ note }) }
  return <>
      <div className={'head k-' + s.kind}><p className="when">{long(s.date)}, тиждень {s.week}</p><h1>{KIND_NAME[s.kind]}</h1><p>{s.is_skipped ? 'Це заняття пропускаємо' : MINUTES[s.kind]}</p></div>
      {mode === 'move' && kit && <kit.Move {...{ s, st, t, backend, setToast }} close={() => setMode('view')} />}
      {mode === 'edit' && kit && <kit.Edit {...{ s, st, t, backend, setToast }} close={() => setMode('view')} />}
      {mode === 'view' && <>
        {s.focus && <p className="focus">{s.focus}</p>}
        {kit && (done ? <p className="quiet">Заняття завершене, тому дату й завдання змінити не можна.</p> :
          <div className="two"><button className="btn" onClick={() => setMode('move')}>Перенести</button><button className="btn" onClick={() => setMode('edit')}>Змінити завдання</button></div>)}
        {s.kind === 'test' && <TestList t={t} />}
        {items.length > 0 && <p className="quiet">Виконано {n} з {items.length}</p>}
        <ol className="items">{items.map(i => { const e = t.exercises.find(x => x.id === i.exercise_id); return <Task key={i.id} e={e} dose={i.dose} hint={i.hint} on={ok.has(i.id)}
          toggle={() => st.mark({ table: 'item_checks', row: { item_id: i.id, family_id: s.family_id, is_done: !ok.has(i.id), checked_at: ok.has(i.id) ? null : new Date().toISOString() } })} /> })}</ol>
        <h2>Чи щось болить?</h2>
        <div className="seg" role="radiogroup" aria-label="Біль">{([['none', 'Ні'], ['mild', 'Трохи'], ['stopped', 'Так, зупинились']] as [Pain, string][]).map(([k, l]) => <button key={k} role="radio" aria-checked={f?.pain === k} className={'p-' + k} onClick={() => feed({ pain: k })}>{l}</button>)}</div>
        {f?.pain === 'stopped' && <div className="note bad" role="alert"><b>Припини стрибки й скажи тренеру</b><p>Сьогодні більше не тренуйся. Продовжимо, коли болю не буде.</p></div>}
        {f?.pain === 'mild' && <div className="note"><b>Скажи тренеру, де саме болить</b><p>Якщо біль посилюється, зупинись.</p></div>}
        <label className="notelab">Нотатка<textarea rows={2} maxLength={1000} value={note} onChange={e => setNote(e.target.value)} onBlur={saveNote} placeholder="Що вийшло, що було важко" /></label>
        {done ? <button className="btn wide" onClick={() => feed({ completed_at: null })}>Відкрити заняття знову</button>
          : <button className="btn ball wide" onClick={() => { feed({ completed_at: new Date().toISOString(), note }); setToast({ text: 'Заняття завершено', undo: () => feed({ completed_at: null }) }); onDone?.() }}>Завершити заняття</button>}
      </>}
  </>
}
function Task({ e, dose, hint, on, toggle }: { e?: Exercise; dose: string; hint: string; on: boolean; toggle: () => void }) {
  const [x, setX] = useState(false)
  return <li className={on ? 'on' : ''}>
    <button className="check" role="checkbox" aria-checked={on} aria-label={`Виконано: ${e?.name}`} onClick={toggle}>{on ? '✓' : ''}</button>
    <div className="grow"><button className="name" aria-expanded={x} onClick={() => setX(!x)}><b>{e?.name ?? 'Вправа'}</b><span className="dose">{dose}</span><i aria-hidden="true">{x ? '−' : '+'}</i></button>
      {hint && <p className="hint">{hint}</p>}
      {x && e && <How e={e} />}</div>
  </li>
}
function TestList({ t }: { t: Tables }) {
  return <><h2>Порядок</h2><ol className="tests"><li><b>Розминка</b><p>8 хвилин, як перед заняттям</p></li>{live(t.test_metrics).filter(m => m.on_test_day).sort((a, b) => a.position - b.position).map(m => <li key={m.id}><b>{m.name}</b><p>{m.how_to}</p></li>)}</ol></>
}
function Library({ t, me, backend, st, setToast, kit }: Q) {
  const [ed, setEd] = useState<Exercise | null>(null), [q, setQ] = useState('')
  if (ed && kit) return <kit.ExForm e={ed} back={() => setEd(null)} save={async e => { await backend.saveExercise(e); await st.reload(); setEd(null); setToast({ text: 'Вправу збережено' }) }} />
  const list = live(t.exercises).filter(e => e.name.toLowerCase().includes(q.trim().toLowerCase())).sort((a, b) => a.name.replace(/^«/, '').localeCompare(b.name.replace(/^«/, ''), 'uk'))
  const kinds = (id: string) => (['A', 'B', 'V'] as const).filter(k => live(t.session_items).some(i => i.exercise_id === id && t.sessions.find(s => s.id === i.session_id)?.kind === k))
  return <><h1>Вправи</h1><p className="quiet">Як робити, чого уникати й відео.</p>
    <input type="search" aria-label="Пошук вправи" placeholder="Пошук" value={q} onChange={e => setQ(e.target.value)} />
    {list.map(e => <details className="lib" key={e.id}><summary><b>{e.name}</b><span className="legend">{kinds(e.id).map(k => <Chip key={k} k={k} />)}</span></summary><How e={e} />{kit && <button className="btn" onClick={() => { setEd(e); scrollTo(0, 0) }}>Змінити опис</button>}</details>)}
    {!list.length && <p className="quiet">Нічого не знайдено.</p>}
    {kit && <button className="btn wide" onClick={() => { setEd({ id: crypto.randomUUID(), family_id: me.family_id, name: '', how_to: '', mistake: '', video_url: null, deleted_at: null }); scrollTo(0, 0) }}>Нова вправа</button>}
    <h2>Коли зупинитися</h2><p>Біль у коліні, п’яті чи гомілці або кульгавість: стрибки припинити й показати лікарю.</p></>
}
function More(p: Q) {
  const { t, st, me, kit, demo } = p
  const installed = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone
  return <><h1>Ще</h1>
    {!installed && !demo && <div className="note"><b>Додай на початковий екран</b><p>У Safari натисни «Поділитися», потім «На початковий екран». Далі відкривай застосунок з іконки: так план працює і без інтернету.</p></div>}
    <h2>Етапи плану</h2>{live(t.stages).sort((a, b) => a.position - b.position).map(x => <div className="stage" key={x.id}><b>{x.position}. {x.name}</b><small>{x.week_from === x.week_to ? `Тиждень ${x.week_from}` : `Тижні ${x.week_from}-${x.week_to}`}</small><p>{x.expected}.</p>{kit && <p className="quiet">Можна далі, якщо: {low(x.gate)}.</p>}</div>)}
    {kit && !demo && <kit.Backup {...p} />}
    {!demo && <><h2>Обліковий запис</h2><p>{me.display_name}</p><button className="btn wide" onClick={() => { if (!st.pending || confirm('Є відмітки, які ще не надіслані. Вийти й втратити їх?')) void st.signOut() }}>Вийти</button></>}
  </>
}
