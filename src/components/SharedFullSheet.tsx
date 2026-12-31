import { hasPsionics } from '../rules/psionics'
import { useState } from 'react'
import type { ServerSheet } from '../lib/useSpellSheets'
import { allClasses, isArcaneCasterAny, recordSheetPages } from '../rules/multiclass'
import { gypsyKnownSpellsOnly } from '../rules/ravenloft'
import { separateCompanions } from '../rules/companions'
import { Companions } from './Companions'
import type { PlayerCharacter } from '../types/library'
import { PrintDialog } from './PrintDialog'
import { PrintSheet, type PrintChoice } from './PrintSheet'
import { PsionicsPanel } from './PsionicsPanel'
import { RecordPageFour } from './RecordPageFour'
import { RecordPageThree } from './RecordPageThree'
import { RecordPageTwo } from './RecordPageTwo'
import { recordPages } from './recordPages'
import { RecordSheet } from './RecordSheet'
import { PageBeads } from './SheetBits'
import { SpellSheetPage } from './SpellSheetPage'
import { WizardSpellbook } from './WizardSpellbook'
import { TableHeroContext } from '../lib/tableHero'

type Part = 'record' | 'companions' | 'spells' | 'psionics' | 'spellbook'

/**
 * A ficha oficial em páginas, para quem abriu o link: as mesmas telas do dono,
 * sem `edit` (nada se muda), e o mesmo Imprimir / PDF.
 */
export function SharedFullSheet({
  character: c,
  portraitURL,
  showEquipment,
  showStory,
}: {
  character: PlayerCharacter
  portraitURL: string | null
  showEquipment: boolean
  showStory: boolean
}) {
  const [part, setPart] = useState<Part>('record')
  const [page, setPage] = useState(1)
  const [printDialogOpen, setPrintDialogOpen] = useState(false)
  const [printChoice, setPrintChoice] = useState<PrintChoice | null>(null)

  const sheet = c.spellSheets[0] as ServerSheet | undefined
  const pages = recordPages.slice(0, recordSheetPages(c))
  const bookLabel = gypsyKnownSpellsOnly(c) ? 'Known Spells' : 'Spellbook'
  const parts: [Part, string][] = [['record', 'Character sheet']]
  if (separateCompanions(c)) parts.push(['companions', 'Companions'])
  if (sheet) parts.push(['spells', 'Spell sheet'])
  if (hasPsionics(c)) parts.push(['psionics', 'Psionics'])
  if (isArcaneCasterAny(c)) parts.push(['spellbook', bookLabel])
  const hidden = [!showEquipment && page === 2 && 'Equipment and money', !showStory && page === 3 && 'Background and personality'].filter(Boolean)[0]

  return (
    <TableHeroContext value={c}>
      <div className="paper-sheet sh-paper">
        <nav className="sh-parts" aria-label="Parts of the sheet">
          {parts.map(([id, label]) => (
            <button key={id} type="button" className={part === id ? 'sh-part sh-part-on' : 'sh-part'} aria-pressed={part === id} onClick={() => setPart(id)}>
              {label}
            </button>
          ))}
          <button type="button" className="sh-part sh-print" aria-haspopup="dialog" disabled={printChoice !== null} onClick={() => setPrintDialogOpen(true)}>
            Print / PDF
          </button>
        </nav>

        {part === 'record' && (
          <>
            <PageBeads titles={pages.map((p) => p.label)} current={page} onSelect={setPage} />
            {hidden && <p className="paper-soft">{hidden} are not shared on this link.</p>}
            {page === 1 && <RecordSheet character={c} campaignName={null} campaignSettings={null} />}
            {page === 2 && <RecordPageTwo character={c} />}
            {page === 3 && <RecordPageThree character={c} portraitURL={portraitURL} />}
            {page === 4 && <RecordPageFour character={c} />}
          </>
        )}
        {part === 'companions' && <Companions c={c} />}
        {part === 'spells' && sheet && <SpellSheetPage sheet={sheet} characterName={c.name} classes={allClasses(c)} character={c} />}
        {part === 'psionics' && <PsionicsPanel c={c} campaignID={null} />}
        {part === 'spellbook' && <WizardSpellbook c={c} />}

        {printDialogOpen && (
          <PrintDialog
            sheets={sheet ? [sheet] : []}
            openSheetID={sheet?.id ?? null}
            hasCompanions={separateCompanions(c)}
            hasPsionics={hasPsionics(c)}
            hasSpellbook={isArcaneCasterAny(c)}
            spellbookLabel={bookLabel}
            onPrint={(choice) => {
              setPrintDialogOpen(false)
              setPrintChoice(choice)
            }}
            onClose={() => setPrintDialogOpen(false)}
          />
        )}
        {printChoice && (
          <PrintSheet character={c} campaignName={null} campaignSettings={null} portraitURL={portraitURL} pageCount={pages.length} choice={printChoice} onDone={() => setPrintChoice(null)} />
        )}
      </div>
    </TableHeroContext>
  )
}
