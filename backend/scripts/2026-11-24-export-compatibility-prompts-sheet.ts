// Export the compatibility prompts to an .xlsx a contributor can review in Google Sheets
// (File → Import → Upload), one option per column. Read-only: nothing is written to the database.
//
// Run from backend/scripts (dev database unless ENVIRONMENT=PROD):
//   npx tsx 2026-11-24-export-compatibility-prompts-sheet.ts
//   export ENVIRONMENT=PROD && npx tsx 2026-11-24-export-compatibility-prompts-sheet.ts
//
// Options (env vars):
//   OUT=path/to/file.xlsx   where to write (default: martin/compatibility_prompts/prompts_review.xlsx)
//
// Columns: id | category | question | option_1 … option_N | comments
//
// What a script reading the edited sheet back can rely on:
//   - `id` is compatibility_prompts.id. It is the only key, so the contributor must not touch it;
//     a row with an empty id is a newly suggested prompt.
//   - `option_k` is the label stored at index k-1 in multiple_choice_options ({label: index}).
//     Answers reference the index, so a label edited in place keeps its answers, while options
//     moved to another column would silently re-point them.
//   - Cells are written as text, so Sheets does not turn a label like "1-2" into a date.

import {debug} from 'common/logger'
import {max, range} from 'lodash'
import path from 'path'
import writeExcelFile from 'write-excel-file/node'

import {runScript} from './run-script'

const OUT =
  process.env.OUT ?? path.join(__dirname, '../../martin/compatibility_prompts/prompts_review.xlsx')

type Row = {
  id: number
  category: string | null
  question: string
  multiple_choice_options: Record<string, number> | null
}

/** Labels placed at their stored index, so the column a label sits in is the index answers use. */
const optionsByIndex = ({id, multiple_choice_options}: Row) => {
  const labels: string[] = []
  for (const [label, index] of Object.entries(multiple_choice_options ?? {})) {
    if (!Number.isInteger(index) || index < 0 || labels[index] !== undefined) {
      throw new Error(`Prompt ${id}: unexpected option index ${index} for "${label}"`)
    }
    labels[index] = label
  }
  return labels
}

runScript(async ({pg}) => {
  // Serving order (see get-compatibility-questions), so the sheet reads the way members meet them.
  const rows = await pg.manyOrNone<Row>(`
    select id, category, question, multiple_choice_options
    from compatibility_prompts
    where answer_type = 'compatibility_multiple_choice'
    order by importance_score desc, id
  `)
  debug(`Found ${rows.length} prompts`)

  const options = rows.map(optionsByIndex)
  const optionCount = max(options.map((o) => o.length)) ?? 0

  const header = [
    'id',
    'category',
    'question',
    ...range(optionCount).map((i) => `option_${i + 1}`),
    'comments',
  ].map((value) => ({value, fontWeight: 'bold' as const}))

  const text = (value: string | null | undefined) =>
    value ? {value, type: String, wrap: true, alignVertical: 'top' as const} : null

  const data = rows.map((row, i) => [
    {value: row.id, type: Number, alignVertical: 'top' as const},
    text(row.category),
    text(row.question),
    ...range(optionCount).map((k) => text(options[i][k])),
    null,
  ])

  await writeExcelFile([header, ...data], {
    sheet: 'prompts',
    columns: [
      {width: 7},
      {width: 20},
      {width: 60},
      ...range(optionCount).map(() => ({width: 28})),
      {width: 50},
    ],
    stickyRowsCount: 1,
    stickyColumnsCount: 3,
  }).toFile(OUT)

  debug(`Wrote ${rows.length} prompts with up to ${optionCount} options to ${OUT}`)
})
