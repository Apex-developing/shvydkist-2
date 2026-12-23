export type Kind = 'A' | 'B' | 'V' | 'test'
export type Role = 'player' | 'trainer'
export type Pain = 'none' | 'mild' | 'stopped'
interface Row { family_id: string; deleted_at: string | null }
export interface Stage extends Row { id: string; position: number; name: string; week_from: number; week_to: number; expected: string; gate: string }
export interface Exercise extends Row { id: string; name: string; how_to: string; mistake: string; video_url: string | null }
export interface Session extends Row { id: string; date: string; week: number; kind: Kind; focus: string; is_skipped: boolean; version: number }
export interface Item extends Row { id: string; session_id: string; exercise_id: string; position: number; dose: string; hint: string }
export interface Check extends Row { item_id: string; is_done: boolean; checked_at: string | null }
export interface Feedback extends Row { session_id: string; completed_at: string | null; pain: Pain | null; note: string }
export interface Metric extends Row { id: string; position: number; name: string; unit: string; decimals: number; better: 'lower' | 'higher' | null; expected_mid: number | null; expected_final: number | null; on_test_day: boolean; how_to: string }
export interface Result extends Row { id: string; metric_id: string; session_id: string; value: number | null }
export interface Tables {
  stages: Stage[]; exercises: Exercise[]; sessions: Session[]; session_items: Item[]
  item_checks: Check[]; session_feedback: Feedback[]; test_metrics: Metric[]; test_results: Result[]
}
export type TableName = keyof Tables
export interface Member { user_id: string; family_id: string; role: Role; display_name: string }
export interface DateChange { id: string; date: string; version: number }
export interface ItemDraft { id: string; exercise_id: string; dose: string; hint: string }
export type QueueOp = { table: 'item_checks'; row: Partial<Check> & { item_id: string; family_id: string } } | { table: 'session_feedback'; row: Partial<Feedback> & { session_id: string; family_id: string } }
export const TABLES: TableName[] = ['stages', 'exercises', 'sessions', 'session_items', 'item_checks', 'session_feedback', 'test_metrics', 'test_results']
