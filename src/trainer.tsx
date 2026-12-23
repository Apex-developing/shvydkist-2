import { useEffect, useState } from 'react'
import { AppError } from './backend'
import type { Exercise, ItemDraft, Metric, Session } from './types'
import { byDate, diffDays, evaluate, fmt, live, moveWarnings, parseNum, pct, planMove, short, toISO } from './logic'
import { errText, fb, isDone, itemsOf, store, type EP, type P } from './ui'
const uid = () => crypto.randomUUID()
export function Move({ s, st, t, backend, setToast, close }: EP) {
  const [d, setD] = useState(s.date), [all, setAll] = useState(false), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const valid = /^\d{4}-\d\d-\d\d$/.test(d), ch = valid ? planMove(t, s, d, all) : [], w = valid && d !== s.date ? moveWarnings(t, ch) : []
  const save = async () => {
    setBusy(true); setErr('')
    const old = new Map(t.sessions.map(x => [x.id, x.date]))
    try {
      await backend.setDates(ch); await st.reload(); close()
      setToast({ text: ch.length > 1 ? `Перенесено занять: ${ch.length}` : `Перенесено на ${short(d)}`, undo: () => { backend.setDates(ch.map(c => ({ id: c.id, date: old.get(c.id)!, version: c.version + 1 }))).then(() => st.reload()).catch(e => setToast({ text: errText(e) })) } })
    } catch (e) { setErr(errText(e) + (e instanceof AppError && e.code === 'conflict' ? ' Показую нову версію, перевірте дату.' : '')); await st.reload() }
    setBusy(false)
  }
  return <div className="form"><h2>Нова дата</h2><input type="date" aria-label="Нова дата" value={d} onChange={e => setD(e.target.value)} />
    <div className="seg" role="radiogroup" aria-label="Що перенести"><button role="radio" aria-checked={!all} onClick={() => setAll(false)}>Лише це</button><button role="radio" aria-checked={all} onClick={() => setAll(true)}>Це й усі наступні</button></div>
    {w.length > 0 && <div className="note"><b>Зверніть увагу</b><ul>{w.slice(0, 4).map(x => <li key={x}>{x}</li>)}</ul><p>Зберегти все одно можна.</p></div>}
    {err && <p className="err" role="alert">{err}</p>}
    <button className="btn main wide" disabled={busy || !valid || d === s.date} onClick={() => void save()}>{busy ? 'Зберігаю…' : 'Перенести'}</button><button className="btn wide" onClick={close}>Скасувати</button></div>
}
export function Edit({ s, st, t, backend, setToast, close }: EP) {
  const [items, setItems] = useState<ItemDraft[]>(() => itemsOf(t, s.id).map(({ id, exercise_id, dose, hint }) => ({ id, exercise_id, dose, hint })))
  const [focus, setFocus] = useState(s.focus), [skip, setSkip] = useState(s.is_skipped), [ver, setVer] = useState(s.version)
  const [err, setErr] = useState(''), [conflict, setConflict] = useState(false), [busy, setBusy] = useState(false)
  const ex = live(t.exercises).sort((a, b) => a.name.localeCompare(b.name, 'uk'))
  const up = (i: number, r: Partial<ItemDraft>) => setItems(items.map((x, k) => k === i ? { ...x, ...r } : x))
  const swap = (i: number, j: number) => { const n = [...items]; [n[i], n[j]] = [n[j], n[i]]; setItems(n) }
  const save = async (v = ver) => {
    setBusy(true); setErr('')
    try { await backend.saveSession(s.id, v, focus.trim(), skip, items); await st.reload(); close(); setToast({ text: 'Зміни збережено' }) }
    catch (e) { if (e instanceof AppError && e.code === 'conflict') { await st.reload(); setConflict(true) } else setErr(errText(e)) }
    setBusy(false)
  }
  return <div className="form">
    <label className="switch"><input type="checkbox" checked={skip} onChange={e => setSkip(e.target.checked)} /> Пропустити це заняття</label>
    <label>На що звернути увагу<textarea rows={2} value={focus} onChange={e => setFocus(e.target.value)} /></label>
    <h2>Завдання</h2>
    {items.map((i, k) => <fieldset key={i.id}><legend>{k + 1}</legend>
      <label>Вправа<select value={i.exercise_id} onChange={e => up(k, { exercise_id: e.target.value })}>{ex.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</select></label>
      <label>Кількість<input value={i.dose} onChange={e => up(k, { dose: e.target.value })} placeholder="3×5" /></label>
      <label>Підказка<input value={i.hint} onChange={e => up(k, { hint: e.target.value })} placeholder="Необов’язково" /></label>
      <div className="acts"><button className="btn" disabled={!k} aria-label="Вище" onClick={() => swap(k, k - 1)}>↑</button><button className="btn" disabled={k === items.length - 1} aria-label="Нижче" onClick={() => swap(k, k + 1)}>↓</button><button className="btn del" onClick={() => setItems(items.filter((_, z) => z !== k))}>Прибрати</button></div>
    </fieldset>)}
    <button className="btn wide" onClick={() => setItems([...items, { id: uid(), exercise_id: ex[0].id, dose: '', hint: '' }])}>Додати вправу</button>
    <p className="quiet">Нову вправу можна створити в розділі «Вправи».</p>
    {conflict && <div className="note bad" role="alert"><b>Заняття змінили на іншому пристрої</b><p>Там тепер: {itemsOf(t, s.id).map(i => `${t.exercises.find(e => e.id === i.exercise_id)?.name} ${i.dose}`).join(', ') || 'без завдань'}.</p>
      <div className="two"><button className="btn" onClick={close}>Лишити ту версію</button><button className="btn main" onClick={() => { setConflict(false); setVer(s.version); void save(s.version) }}>Зберегти мою</button></div></div>}
    {err && <p className="err" role="alert">{err}</p>}
    {!conflict && <><button className="btn main wide" disabled={busy} onClick={() => void save()}>{busy ? 'Зберігаю…' : 'Зберегти'}</button><button className="btn wide" onClick={close}>Скасувати</button></>}
  </div>
}

export function Tests({ t, st, backend, setToast }: P) {
  const ses = live(t.sessions).filter(s => s.kind === 'test').sort(byDate), today = toISO(new Date())
  const [ix, setIx] = useState(() => Math.max(0, ses.findLastIndex(s => s.date <= today)))
  const ms = live(t.test_metrics).sort((a, b) => a.position - b.position), cur = ses[ix]
  const val = (m: string, k: number) => t.test_results.find(r => r.metric_id === m && r.session_id === ses[k]?.id && !r.deleted_at)?.value ?? null
  const legs = ms.filter(m => m.name.startsWith('Стрибок убік')).map(m => val(m.id, ix))
  const gap = legs.length === 2 && legs[0] != null && legs[1] != null && Math.max(...legs as number[]) > 0 ? Math.abs(legs[0]! - legs[1]!) / Math.max(legs[0]!, legs[1]!) : null
  if (!cur) return <p>Тестів у плані немає.</p>
  return <><h1>Результати тестів</h1><p className="quiet">Бачите лише ви. Орієнтири приблизні, це не норматив.</p>
    <div className="seg" role="radiogroup" aria-label="Дата тесту">{ses.map((s, i) => <button key={s.id} role="radio" aria-checked={i === ix} onClick={() => setIx(i)}>{short(s.date).replace(/^\S+ /, '')}</button>)}</div>
    {ms.map(m => <MetricRow key={m.id + cur.id} m={m} start={val(m.id, 0)} prev={ix ? val(m.id, ix - 1) ?? val(m.id, 0) : null} value={val(m.id, ix)} stage={ix}
      save={async v => { await backend.saveResult({ family_id: m.family_id, metric_id: m.id, session_id: cur.id, value: v }); await st.reload(); setToast({ text: `${m.name}: збережено` }) }} />)}
    <div className="metric"><b>Різниця між ногами</b><p className={gap != null && gap > .1 ? 'warnt' : ''}>{gap == null ? 'Порахується після обох стрибків убік' : `${fmt(gap * 100, 0)}%, орієнтир до 10%`}</p></div>
  </>
}
export function ExForm({ e, back, save }: { e: Exercise; back: () => void; save: (e: Exercise) => Promise<void> }) {
  const [x, setX] = useState(e), [err, setErr] = useState('')
  const F = (k: 'name' | 'how_to' | 'mistake', l: string) => <label>{l}{k === 'name' ? <input required maxLength={120} value={x[k]} onChange={z => setX({ ...x, [k]: z.target.value })} /> : <textarea rows={3} value={x[k]} onChange={z => setX({ ...x, [k]: z.target.value })} />}</label>
  return <form className="form" onSubmit={async z => { z.preventDefault(); if (x.video_url && !x.video_url.startsWith('https://')) { setErr('Посилання має починатися з https://'); return } try { await save({ ...x, name: x.name.trim(), video_url: x.video_url || null }) } catch (q) { setErr(errText(q)) } }}>
    <button type="button" className="back" onClick={back}>‹ Назад</button><h1>{e.name || 'Нова вправа'}</h1><p className="quiet">Зміни побачать усі заняття з цією вправою.</p>
    {F('name', 'Назва')}{F('how_to', 'Як робити')}{F('mistake', 'Типова помилка')}
    <label>Відео<input type="url" value={x.video_url ?? ''} onChange={z => setX({ ...x, video_url: z.target.value })} placeholder="https://" /></label>
    {err && <p className="err" role="alert">{err}</p>}<button className="btn main wide">Зберегти</button></form>
}
function MetricRow({ m, start, prev, value, stage, save }: { m: Metric; start: number | null; prev: number | null; value: number | null; stage: number; save: (v: number | null) => Promise<void> }) {
  const str = (v: number | null) => v == null ? '' : String(v).replace('.', ',')
  const [x, setX] = useState(str(value)), [err, setErr] = useState(''), [ask, setAsk] = useState(false), [busy, setBusy] = useState(false)
  useEffect(() => setX(str(value)), [value])
  const n = parseNum(x), dirty = n !== value, e = evaluate(m, start, stage ? value : null, stage)
  const go = async (sure: boolean) => {
    if (n === undefined) { setErr('Потрібне число, наприклад 1,25'); return }
    if (!sure && n != null && prev && Math.abs(n / prev - 1) > .3) { setAsk(true); return }
    setBusy(true); setErr(''); setAsk(false)
    try { await save(n) } catch (z) { setErr(errText(z)) } setBusy(false)
  }
  return <form className="metric" onSubmit={z => { z.preventDefault(); void go(false) }}>
    <label htmlFor={m.id}><b>{m.name}</b></label>
    <div className="in"><input id={m.id} inputMode="decimal" autoComplete="off" value={x} onChange={z => { setX(z.target.value); setErr(''); setAsk(false) }} /><span>{m.unit}</span><button className="btn main" disabled={!dirty || busy}>Зберегти</button></div>
    {stage > 0 && <p>{start == null ? 'Немає стартового значення' : <>Старт {fmt(start, m.decimals)}{e.target != null && <>, орієнтир {fmt(e.target, m.decimals)}</>}{e.change != null && <>, зміна {pct(e.change)}</>}</>}</p>}
    {e.status && <span className={'tag ' + { reached: 'ok', progress: 'warn', none: '' }[e.status]}>{{ reached: 'Орієнтир досягнуто', progress: 'Є прогрес', none: 'Поки без прогресу' }[e.status]}</span>}
    <p className="quiet">{m.how_to}</p>
    {ask && <div className="note"><b>Значення дуже відрізняється від попереднього ({fmt(prev!, m.decimals)})</b><p>Усе правильно?</p><button type="button" className="btn main" onClick={() => void go(true)}>Так, зберегти</button></div>}
    {err && <p className="err" role="alert">{err}</p>}
  </form>
}

export function Backup({ t, me, backend, st, setToast }: P) {
  const copy = async () => {
    const name = `shvydkist-kopiia-${toISO(new Date())}.json`, file = new File([JSON.stringify({ format: 1, tables: t }, null, 1)], name, { type: 'application/json' })
    try {
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] })
      else { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000) }
      store.set('copy', toISO(new Date())); setToast({ text: 'Копію збережено' })
    } catch (e) { if ((e as Error).name !== 'AbortError') setToast({ text: 'Не вдалося зберегти копію' }) }
  }
  const restore = async (f?: File) => {
    if (!f) return
    try {
      const j = JSON.parse(await f.text())
      if (j.format !== 1 || !Array.isArray(j.tables?.sessions) || j.tables.sessions.some((s: Session) => s.family_id !== me.family_id)) throw new Error('format')
      if (!confirm('Замінити поточні дані даними з копії?')) return
      await backend.restore(j.tables); await st.reload(); setToast({ text: 'Дані відновлено' })
    } catch (e) { setToast({ text: (e as Error).message === 'format' || e instanceof SyntaxError ? 'Цей файл не є копією з цього застосунку' : errText(e) }) }
  }
  return <><h2>Резервна копія</h2><p className="quiet">Містить план, відмітки й результати тестів. Зберігайте її лише в себе.</p><div className="two"><button className="btn" onClick={() => void copy()}>Зберегти копію</button><label className="btn">Відновити з файлу<input type="file" accept="application/json,.json" hidden onChange={e => { void restore(e.target.files?.[0]); e.target.value = '' }} /></label></div></>
}
export function Alerts({ t, demo }: P & { demo?: boolean }) {
  const today = toISO(new Date()), last = store.get('copy')
  return <>{live(t.sessions).filter(s => fb(t, s.id)?.pain === 'stopped' && Math.abs(diffDays(today, s.date)) <= 14).map(s => <div className="note bad" key={s.id}><b>Біль під час заняття {short(s.date)}</b>{fb(t, s.id)?.note && <p>«{fb(t, s.id)!.note}»</p>}<p>Стрибки призупинити. Якщо біль не минає або є кульгавість, покажіть лікарю.</p></div>)}
    {!demo && live(t.sessions).some(s => isDone(t, s.id)) && (!last || diffDays(today, last) >= 7) && <div className="note"><b>Час зберегти копію</b><p>Безкоштовна база не робить резервних копій. Кнопка є в меню «Ще».</p></div>}</>
}
