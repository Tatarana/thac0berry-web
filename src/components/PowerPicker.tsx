import { useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { normalize } from '../lib/search'
import { pspCostText, type PsionicEdition } from '../rules/psionicEditions'
import { PaperModal } from './DetailBits'
import { DisciplineIcon } from './DisciplineIcon'
import { PowerDetail, type PsionicPower } from './PowerDetail'
import { TableText } from './TableRef'

// Seletor de poderes psiônicos do compêndio: o do Psionicist (só das
// disciplinas dele, com as vagas da Tabela 4) e o do Wild Talent (qualquer
// disciplina, sem limite).

type PowerData = PsionicPower

type Tier = 'Science' | 'Devotion'
const tierLabels: Record<Tier, string> = { Science: 'Sciences', Devotion: 'Devotions' }

/**
 * Escolher poderes do compêndio, só das disciplinas que o personagem tem.
 * Ciências e devoções em abas (a Tabela 4 conta as duas em separado), cada
 * uma agrupada por disciplina.
 */
export function PowerPicker({
  powers,
  owned,
  known,
  left,
  edition,
  subtitle,
  limitsFrom,
  onChoose,
  onClose,
}: {
  edition: PsionicEdition
  powers: PowerData[]
  owned: string[]
  known: Set<string>
  /** Vagas que faltam pela Tabela 4 (negativo = passou do limite); ausente = sem limite (wild talent). */
  left?: Record<Tier, { left: number; limit: number }>
  /** Subtítulo da janela; padrão: as disciplinas do personagem. */
  subtitle?: string
  /** De onde vêm as vagas; padrão: a Tabela 4 do CPsiH. */
  limitsFrom?: string
  onChoose: (power: PowerData) => void
  onClose: () => void
}) {
  const [query, setQuery] = useState('')
  // Abre na aba que ainda tem vaga; com vaga nas duas (ou em nenhuma), nas devoções, que são a maioria.
  const [tier, setTier] = useState<Tier>(left && left.Science.left > 0 && left.Devotion.left <= 0 ? 'Science' : 'Devotion')
  const available = useMemo(() => {
    const target = normalize(query)
    return powers.filter((p) => owned.includes(p.discipline) && !known.has(p.id) && (target === '' || normalize(p.title).includes(target)))
  }, [powers, owned, known, query])
  const count = (t: Tier) => available.filter((p) => p.powerTier === t).length
  const groups = owned
    .map((d) => ({
      discipline: d,
      list: available.filter((p) => p.discipline === d && p.powerTier === tier).sort((a, b) => a.title.localeCompare(b.title)),
    }))
    .filter((g) => g.list.length > 0)
  const room = left?.[tier]
  // Descrição do poder por cima da lista (como o seletor de kits); fechar volta à mesma aba e busca.
  const [detail, setDetail] = useState<PowerData | null>(null)
  return createPortal(
    // Esc fecha só a descrição quando ela está aberta (as duas janelas ouvem a tecla).
    <PaperModal title="Add a power" subtitle={subtitle ?? `From your disciplines: ${owned.join(', ') || 'none yet'}`} onClose={() => !detail && onClose()}>
      <div className="chip-row psi-tier-tabs" role="tablist">
        {(['Science', 'Devotion'] as const).map((t) => (
          <button key={t} role="tab" aria-selected={tier === t} className={tier === t ? 'chip chip-on' : 'chip'} onClick={() => setTier(t)}>
            {tierLabels[t]} ({count(t)})
          </button>
        ))}
      </div>
      {room && (
        <p className={room.left < 0 ? 'rec-soft psi-over' : 'rec-soft'}>
          {tierLabels[tier]}: {Math.max(0, room.left)} of {room.limit} left at this level ({limitsFrom ?? <TableText book="CPsiH">Table 4</TableText>})
        </p>
      )}
      <label className="slot-write">
        <span className="rec-cell-label rec-left-label">Search</span>
        <input className="ink-input" value={query} placeholder="power name" autoFocus onChange={(e) => setQuery(e.target.value)} />
      </label>
      <div className="slot-choices">
        {groups.map((g) => (
          <section key={g.discipline} className="psi-choice-group">
            <div className="rec-cell-label psi-group-label">
              <DisciplineIcon discipline={g.discipline} size={18} />
              {g.discipline}
            </div>
            <ul className="psi-choice-list">
              {g.list.map((p) => (
                <li key={p.id} className="kit-choice">
                  <button className="slot-choice" onClick={() => onChoose(p)}>
                    <span className="slot-choice-fav" />
                    <span className="rec-value">{p.title}</span>
                    <span className="rec-soft">{pspCostText(p, edition)}</span>
                  </button>
                  <button className="info-btn" aria-label={`About ${p.title}`} title="Read the power description" onClick={() => setDetail(p)}>
                    ⓘ
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {groups.length === 0 && (
          <p className="paper-soft">{owned.length === 0 ? 'Choose a discipline first.' : `No ${tierLabels[tier].toLowerCase()} match.`}</p>
        )}
      </div>
      {detail && (
        <>
          <PowerDetail power={detail} edition={edition} onClose={() => setDetail(null)} />
          <div className="kit-detail-choose">
            <button
              className="consequence-apply"
              onClick={() => {
                const chosen = detail
                setDetail(null)
                onChoose(chosen)
              }}
            >
              Add {detail.title}
            </button>
          </div>
        </>
      )}
    </PaperModal>,
    document.body,
  )
}
