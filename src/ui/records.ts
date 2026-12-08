// Records: structured notes stored as encrypted `items` rows of kind 'note' (no new table, synced and E2EE
// like everything else). `rec` says what they are (contact, zone, card, session…). Notes never appear in the agenda.
import { useApp, useRows } from './core'
import type { Row } from '../lib/tables'

export function useRecs(rec: string, filter?: (r: Row) => boolean, deps: any[] = []) {
  return useRows('items', i => i.kind === 'note' && i.rec === rec && (!filter || filter(i)), [rec, ...deps])
}
export function useSaveRec() {
  const { store } = useApp()
  return (rec: string, row: Record<string, any>) => store.save('items', { kind: 'note', domain: row.domain || 'general', title: row.title || rec, ...row, rec })
}
