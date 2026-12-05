import { useState } from 'react'
import type { ServerSheet } from '../lib/useSpellSheets'
import { PaperModal } from './DetailBits'
import type { PrintChoice } from './PrintSheet'

const dayLabel = (s: ServerSheet) => s.title || new Date(s.date).toLocaleDateString('en-US', { dateStyle: 'medium' })

// Janela de impressão: o que vai para o papel. A ficha vem marcada; das folhas
// de magia, o dia aberto (ou o mais recente); psiônicos e grimório só quando o
// personagem tem. Os companheiros do druida e do ranger também vêm marcados.
export function PrintDialog({
  sheets,
  openSheetID,
  hasCompanions,
  hasPsionics,
  hasSpellbook,
  spellbookLabel,
  onPrint,
  onClose,
}: {
  sheets: ServerSheet[]
  openSheetID: string | null
  hasCompanions: boolean
  hasPsionics: boolean
  hasSpellbook: boolean
  spellbookLabel: string
  onPrint: (choice: PrintChoice) => void
  onClose: () => void
}) {
  const [record, setRecord] = useState(true)
  const [days, setDays] = useState<Set<string>>(() => {
    const first = openSheetID ?? sheets[sheets.length - 1]?.id
    return new Set(first ? [first] : [])
  })
  const [companions, setCompanions] = useState(true)
  const [psionics, setPsionics] = useState(false)
  const [spellbook, setSpellbook] = useState(false)
  // Quem imprime costuma querer jogar no papel: vem marcado.
  const [blank, setBlank] = useState(true)

  const toggleDay = (id: string) =>
    setDays((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  const chosenSheets = sheets.filter((s) => days.has(s.id))
  const withCompanions = hasCompanions && companions
  const nothing = !record && !withCompanions && chosenSheets.length === 0 && !psionics && !spellbook

  return (
    <PaperModal title="Print / PDF" subtitle="A4, one part per sheet" onClose={onClose}>
      <ul className="print-options">
        <li>
          <label>
            <input type="checkbox" checked={record} onChange={(e) => setRecord(e.target.checked)} /> Character sheet
          </label>
        </li>
        {hasCompanions && (
          <li>
            <label>
              <input type="checkbox" checked={companions} onChange={(e) => setCompanions(e.target.checked)} /> Animal Companions
            </label>
          </li>
        )}
        {sheets.length > 0 && (
          <li>
            <span className="paper-label">Spell Sheets</span>
            <ul className="print-options print-days">
              {sheets.map((s) => (
                <li key={s.id}>
                  <label>
                    <input type="checkbox" checked={days.has(s.id)} onChange={() => toggleDay(s.id)} /> {dayLabel(s)}
                  </label>
                </li>
              ))}
            </ul>
          </li>
        )}
        {hasPsionics && (
          <li>
            <label>
              <input type="checkbox" checked={psionics} onChange={(e) => setPsionics(e.target.checked)} /> Psionics
            </label>
          </li>
        )}
        {hasSpellbook && (
          <li>
            <label>
              <input type="checkbox" checked={spellbook} onChange={(e) => setSpellbook(e.target.checked)} /> {spellbookLabel}
            </label>
          </li>
        )}
      </ul>
      <label className="print-blank">
        <input type="checkbox" checked={blank} onChange={(e) => setBlank(e.target.checked)} /> Leave play values blank
        <span className="paper-soft">Current HP, wounds, current PSPs, spent spells and coins, to write on paper.</span>
      </label>
      <button className="consequence-apply" disabled={nothing} onClick={() => onPrint({ record, companions: withCompanions, sheets: chosenSheets, psionics, spellbook, blank })}>
        Print
      </button>
    </PaperModal>
  )
}
