import { editionNames, type PsionicEdition } from '../rules/psionicEditions'

const editions: PsionicEdition[] = ['original', 'revised']

/** Escolha da versão dos poderes psiônicos (ficha, Forge e compêndio). */
export function EditionChips({ value, onChange, className = 'chip' }: { value: PsionicEdition; onChange: (edition: PsionicEdition) => void; className?: 'chip' | 'mm-chip' }) {
  return (
    <div className={className === 'chip' ? 'chip-row' : 'mm-chips'} role="group" aria-label="Psionic rules version">
      {editions.map((e) => (
        <button key={e} type="button" className={value === e ? `${className} ${className}-on` : className} aria-pressed={value === e} onClick={() => onChange(e)}>
          {editionNames[e]}
        </button>
      ))}
    </div>
  )
}
