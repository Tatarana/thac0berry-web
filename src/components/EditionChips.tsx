import { editionNames, type PsionicEdition } from '../rules/psionicEditions'
import { wildTablesNames, type WildTables } from '../rules/wildTalent'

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

const tableSets: WildTables[] = ['cpsih', 'watw']

/** Escolha das tabelas do wild talent (só antes da primeira rolagem nelas). */
export function WildTablesChips({ value, onChange, className = 'chip' }: { value: WildTables; onChange: (tables: WildTables) => void; className?: 'chip' | 'mm-chip' }) {
  return (
    <div className={className === 'chip' ? 'chip-row' : 'mm-chips'} role="group" aria-label="Wild talent tables">
      {tableSets.map((t) => (
        <button key={t} type="button" className={value === t ? `${className} ${className}-on` : className} aria-pressed={value === t} onClick={() => onChange(t)}>
          {wildTablesNames[t]}
        </button>
      ))}
    </div>
  )
}
