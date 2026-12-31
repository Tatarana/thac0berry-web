import { createPortal } from 'react-dom'
import { editionNames, editionOf, type PsionicEdition } from '../rules/psionicEditions'
import { emptyPsionics, isPsiWarrior } from '../rules/psionics'
import type { PlayerCharacter } from '../types/library'
import { PsionicMap } from './PsionicMap'

/** O mapa de poderes aberto sobre a ficha, em tela cheia. Sem `edit`, só consulta. */
export function PsionicMapWindow({ c, edit, onClose }: { c: PlayerCharacter; edit?: (fn: (x: PlayerCharacter) => void) => void; onClose: () => void }) {
  const psiWarrior = isPsiWarrior(c)
  const edition = psiWarrior ? 'original' : editionOf(c.psionics)
  const setEdition = (next: PsionicEdition) => edit?.((x) => void (x.psionics = { ...emptyPsionics(), ...(x.psionics ?? {}), edition: next }))
  return createPortal(
    <div className="mm-window" role="dialog" aria-modal="true" aria-label="Psionic power map">
      <section className="forge-step forge-hero">
        <div className="mm-window-top">
          <h2 className="forge-title mm-title">{c.name ? `${c.name}'s Mind` : 'Power Map'}</h2>
          <button type="button" className="mm-chip" onClick={onClose}>
            ✕ Close
          </button>
        </div>
        <p className="forge-sub">{edit ? 'Learn or forget powers here; the sheet updates as you go.' : `Read-only · ${psiWarrior ? 'HomeBrew' : editionNames[edition]}`}</p>
        <PsionicMap character={c} mutate={edit} edition={edition} onEdition={setEdition} />
      </section>
    </div>,
    document.body,
  )
}
