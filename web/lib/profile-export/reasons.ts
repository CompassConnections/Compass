import {ExportAudience} from './model'

/**
 * Why someone is exporting, and what we steer them to for each answer.
 *
 * A copy of a profile goes out of date the day it is made; a link to it never does. So the export
 * starts by asking what it is for. Where the share link does the job better (sending the profile to
 * someone, posting it somewhere), the share link is what we offer first, with the export still one
 * click away. Where a copy is the point (leaving, a backup, another platform), there is no pushback
 * at all. The flow never blocks: every path still ends with a file. See docs/profile-export.md.
 */

export const EXPORT_REASONS = [
  'leaving',
  'backup',
  'send_to_someone',
  'post_elsewhere',
  'other_platform',
  'print',
  'feedback',
  'other',
] as const
export type ExportReason = (typeof EXPORT_REASONS)[number]

export const EXPORT_FORMATS = ['pdf', 'docx', 'md', 'txt', 'json', 'copy'] as const
export type ExportFormat = (typeof EXPORT_FORMATS)[number]

export type ReasonPlan = {
  /** Offer the share link first, and the export as the secondary choice. */
  preferShare: boolean
  format: ExportFormat
  audience: ExportAudience
  /** A short note shown above the export options, for the reasons that have one. */
  note?: 'backup' | 'other_platform' | 'feedback' | 'print'
}

export const REASON_PLANS: Record<ExportReason, ReasonPlan> = {
  // Their data, on their way out: everything, no pitch.
  leaving: {preferShare: false, format: 'pdf', audience: 'everything'},
  backup: {preferShare: false, format: 'pdf', audience: 'everything', note: 'backup'},
  send_to_someone: {preferShare: true, format: 'pdf', audience: 'public'},
  post_elsewhere: {preferShare: true, format: 'md', audience: 'public'},
  other_platform: {preferShare: false, format: 'json', audience: 'public', note: 'other_platform'},
  print: {preferShare: false, format: 'pdf', audience: 'public', note: 'print'},
  feedback: {preferShare: false, format: 'md', audience: 'everything', note: 'feedback'},
  other: {preferShare: false, format: 'pdf', audience: 'public'},
}

export const FORMAT_EXTENSIONS: Record<Exclude<ExportFormat, 'copy'>, string> = {
  pdf: 'pdf',
  docx: 'docx',
  md: 'md',
  txt: 'txt',
  json: 'json',
}

export const FORMAT_MIME: Record<Exclude<ExportFormat, 'copy'>, string> = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  md: 'text/markdown',
  txt: 'text/plain',
  json: 'application/json',
}
