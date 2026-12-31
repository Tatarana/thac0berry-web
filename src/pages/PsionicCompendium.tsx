import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { GroupSection } from '../components/GroupSection'
import { EditionChips } from '../components/EditionChips'
import { PowerDetail, type PsionicPower } from '../components/PowerDetail'
import { PsionicMap } from '../components/PsionicMap'
import { loadData } from '../data/load'
import { pspCostText, type PsionicEdition } from '../rules/psionicEditions'
import { normalize } from '../lib/search'
import { useGroupToggle } from '../lib/useGroupToggle'
import { readEdition, rememberEdition } from '../lib/psionicEditionPreference'

// Poderes psiônicos (schemas/psionic-power.schema.json; PsionicPowerCompendiumView
// do iPad): filtro por categoria, busca por nome ou disciplina, grupos por
// disciplina (dentro deles: Devotion, Science, Enhancement, e nome).
const tierOrder = ['Devotion', 'Science', 'Psionic Enhancement']
const disciplineOrder = ['Clairsentience', 'Psychokinesis', 'Psychometabolism', 'Psychoportation', 'Telepathy', 'Metapsionics']
const tierRank = (tier: string) => {
  const index = tierOrder.indexOf(tier)
  return index === -1 ? tierOrder.length : index
}

function ViewChips({ view, onChange, className = 'chip' }: { view: 'list' | 'map'; onChange: (view: 'list' | 'map') => void; className?: 'chip' | 'mm-chip' }) {
  return (
    <div className={className === 'chip' ? 'chip-row' : 'mm-chips'} role="group" aria-label="View">
      {(['list', 'map'] as const).map((v) => (
        <button key={v} type="button" className={view === v ? `${className} ${className}-on` : className} aria-pressed={view === v} onClick={() => onChange(v)}>
          {v === 'list' ? 'List' : 'Map'}
        </button>
      ))}
    </div>
  )
}

export function PsionicCompendium() {
  const [powers, setPowers] = useState<PsionicPower[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [tier, setTier] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<PsionicPower | null>(null)
  const [edition, setEdition] = useState(readEdition)
  const [view, setView] = useState<'list' | 'map'>('list')
  const chooseEdition = (v: PsionicEdition) => {
    setEdition(v)
    rememberEdition(v)
  }

  useEffect(() => {
    loadData<PsionicPower[]>('psionic-powers.json')
      .then(setPowers)
      .catch((reason: unknown) => setError(String(reason)))
  }, [])

  const filtered = useMemo(() => {
    const target = normalize(query)
    return (powers ?? []).filter((power) => {
      if (tier && power.powerTier !== tier) return false
      return target === '' || normalize(power.title).includes(target) || normalize(power.discipline).includes(target)
    })
  }, [powers, tier, query])

  const groups = useMemo(
    () =>
      disciplineOrder
        .map((discipline) => ({
          discipline,
          powers: filtered
            .filter((power) => power.discipline === discipline)
            .sort((a, b) => tierRank(a.powerTier) - tierRank(b.powerTier) || a.title.localeCompare(b.title)),
        }))
        .filter((group) => group.powers.length > 0),
    [filtered],
  )

  const { isExpanded, toggle } = useGroupToggle(query.trim() !== '' || tier !== null)

  if (view === 'map')
    return (
      <div className="mm-page">
        <section className="forge-step forge-hero">
          <div className="mm-window-top">
            <Link to="/compendium" className="mm-chip">‹ Compendium</Link>
            <ViewChips view={view} onChange={setView} className="mm-chip" />
          </div>
          <h1 className="forge-title mm-title">Psionic Powers</h1>
          <p className="forge-sub">The Complete Psionics Handbook, The Will and the Way, Dragon Magazine and the HomeBrew powers of the Psi Warrior, as a map. Psionic Enhancements are in the list only.</p>
          <PsionicMap character={null} edition={edition} onEdition={chooseEdition} />
        </section>
      </div>
    )

  return (
    <div className="paper-page">
      <div className="paper-sheet">
        <div className="paper-top">
          <Link to="/compendium" className="paper-link">‹ Compendium</Link>
        </div>
        <h1 className="paper-title">Psionic Powers</h1>
        <p className="paper-soft">
          {powers
            ? `${filtered.length} of ${powers.length} powers · Complete Psionics Handbook, other books and HomeBrew`
            : error
              ? `Could not load: ${error}`
              : 'Loading powers…'}
        </p>
        <ViewChips view={view} onChange={setView} />
        <EditionChips value={edition} onChange={chooseEdition} />
        <input
          className="paper-search"
          type="search"
          placeholder="power or discipline"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-label="Search psionic powers"
        />
        <div className="chip-row">
          <button className={tier === null ? 'chip chip-on' : 'chip'} onClick={() => setTier(null)}>All</button>
          {tierOrder.map((name) => (
            <button key={name} className={tier === name ? 'chip chip-on' : 'chip'} onClick={() => setTier(name)}>
              {name}
            </button>
          ))}
        </div>
        {powers && groups.length === 0 && <p className="paper-soft">No powers match — try a different search.</p>}
        {groups.map((group) => (
          <GroupSection
            key={group.discipline}
            label={group.discipline}
            count={group.powers.length}
            expanded={isExpanded(group.discipline)}
            onToggle={() => toggle(group.discipline)}
          >
            {group.powers.map((power) => (
              <li key={power.id}>
                <button className="spell-row kit-row" onClick={() => setSelected(power)}>
                  <span className="kit-row-top">
                    <span className="spell-name">{power.title}</span>
                    <span className="spell-meta">
                      {power.exclusiveClasses ? 'HomeBrew · ' : ''}{power.powerTier} · {pspCostText(power, edition)} PSP
                    </span>
                  </span>
                  <span className="kit-summary">{power.description.briefSummary}</span>
                </button>
              </li>
            ))}
          </GroupSection>
        ))}
      </div>
      {selected && <PowerDetail power={selected} edition={edition} onClose={() => setSelected(null)} />}
    </div>
  )
}
