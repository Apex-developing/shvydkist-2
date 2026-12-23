import type { DateChange, Exercise, ItemDraft, Member, QueueOp, Result, TableName, Tables } from './types'
export interface Backend {
  /** null: вхід потрібен; 'offline': перевірити неможливо, діє збережений стан */
  member(): Promise<Member | null | 'offline' | 'unlinked'>
  signIn(email: string, password: string): Promise<void>
  signOut(): Promise<void>
  load(): Promise<Tables>
  push(op: QueueOp): Promise<void>
  setDates(c: DateChange[]): Promise<void>
  saveSession(id: string, version: number, focus: string, skipped: boolean, items: ItemDraft[]): Promise<void>
  saveExercise(e: Exercise): Promise<void>
  saveResult(r: Pick<Result, 'family_id' | 'metric_id' | 'session_id' | 'value'>): Promise<void>
  restore(t: Tables): Promise<void>
  subscribe(cb: () => void): () => void
}
export class AppError extends Error { constructor(public code: 'network' | 'conflict' | 'completed' | 'login' | 'other', msg: string) { super(msg) } }
export const RESTORE_ORDER: TableName[] = ['stages', 'exercises', 'sessions', 'session_items', 'item_checks', 'session_feedback', 'test_metrics', 'test_results']
