import { useState } from 'react'
import { attackModes, attackModifier, combatDefenses, contactCost, initialCostOf, losesAllOn20, powerCheck, psychicContest, recover, recoveryRates, type AttackMode, type DefenseMode, type PowerCheck } from '../rules/psionicCheck'
import type { EditionSource, PsionicEdition } from '../rules/psionicEditions'
import { InkNumber, TallyBoard } from './SheetBits'

// Peças do "Use a Power" (2026-12-09): o montador do custo variável, o teste
// de power score, a recuperação e o combate telepático. Regras em psionicCheck.ts.

const d20 = () => Math.floor(Math.random() * 20) + 1

/**
 * Custo inicial quando ele não é um número só: opções ("65/130"), quantidade
 * ("10/person"), mínimo ("30+") ou o Contact pelo nível/HD do alvo. Muda o
 * PSP do "Use a Power" por `onPSP`; o campo PSP continua editável.
 */
export function CostHelper({ power, edition, psp, onPSP }: { power: (EditionSource & { id?: string }) | undefined; edition: PsionicEdition; psp: number; onPSP: (v: number) => void }) {
  const [qty, setQty] = useState(1)
  const [level, setLevel] = useState(1)
  if (!power) return null
  const cost = initialCostOf(power, edition)
  const isContact = power.id === 'contact'
  if (isContact || cost.kind === 'contact') {
    const c = contactCost(level)
    const extra = cost.kind === 'contact' ? cost.extra : 0
    return (
      <span className="psi-cost-helper">
        <span className="rec-soft">{isContact ? 'Target level/HD' : 'Needs contact first · target level/HD'}</span>
        <InkNumber value={level} min={1} max={99} label="Target level or hit dice" onChange={setLevel} />
        <button className="chip" onClick={() => onPSP(isContact ? c.psp : c.psp + extra)}>
          {isContact ? `contact ${c.psp}` : `contact ${c.psp}${extra ? ` + ${extra}` : ''} = ${c.psp + extra}`}
        </button>
        {!isContact && extra > 0 && (
          <button className="chip" title="Contact already established" onClick={() => onPSP(extra)}>
            already in contact: {extra}
          </button>
        )}
        {c.beyond && <span className="rec-soft">beyond the table (20 HD)</span>}
      </span>
    )
  }
  if (cost.kind === 'options')
    return (
      <span className="psi-cost-helper">
        {cost.options.map((o) => (
          <button key={o} className={psp === o ? 'chip chip-on' : 'chip'} onClick={() => onPSP(o)}>
            {o}
          </button>
        ))}
        <span className="rec-soft">see the power for which</span>
      </span>
    )
  if (cost.kind === 'per')
    return (
      <span className="psi-cost-helper">
        <InkNumber
          value={qty}
          min={1}
          max={999}
          label={`How many (${cost.label})`}
          onChange={(v) => {
            setQty(v)
            onPSP(v * cost.unit)
          }}
        />
        <span className="rec-soft">
          × {cost.unit} per {cost.label}
          {cost.plusContact ? ' (plus contact)' : ''}
        </span>
      </span>
    )
  if (cost.kind === 'min') return <span className="rec-soft psi-cost-helper">at least {cost.min}{psp < cost.min ? ' (raise the PSP)' : ''}</span>
  if (cost.kind === 'free') return <span className="rec-soft psi-cost-helper">cost: {cost.text} (see the power)</span>
  return null
}

/** O d20 do power check: rolar ou escrever o resultado. Sem score (versão revisada), não aparece. */
export function CheckRoll({
  score,
  cost,
  roll,
  onRoll,
  results,
  notes = [],
}: {
  score: number | null
  cost: number
  roll: number | null
  onRoll: (v: number | null) => void
  /** O que o livro diz do score exato e do 20 (73 poderes têm). */
  results?: { powerScoreSuccess: string; criticalFailure20: string } | null
  /** Situações do kit que mudam o score (o jogador aplica). */
  notes?: string[]
}) {
  if (score === null) return null
  const check = roll === null ? null : powerCheck(roll, score, cost, losesAllOn20(results))
  return (
    <span className="psi-check-roll">
      <span className="rec-cell-label">d20 ≤ {score}</span>
      <InkNumber value={roll ?? 0} min={0} max={20} label="Power check roll" onChange={(v) => onRoll(v >= 1 ? v : null)} />
      <button className="psi-act psi-act-quiet" title="Roll 1d20" onClick={() => onRoll(d20())}>
        roll
      </button>
      {check && <span className={check.result === 'failure' ? 'rec-red psi-check-note' : 'psi-check-note'}>{check.note}</span>}
      {check?.result === 'special' && results?.powerScoreSuccess && <span className="psi-check-book">{results.powerScoreSuccess}</span>}
      {roll === 20 && results?.criticalFailure20 && <span className="psi-check-book rec-red">{results.criticalFailure20}</span>}
      {notes.map((n) => (
        <span key={n} className="psi-check-book rec-soft">
          {n}
        </span>
      ))}
    </span>
  )
}

/** PSPs a pagar depois do teste (ou o custo, sem teste). */
export const paidAfter = (cost: number, score: number | null, roll: number | null, results?: { criticalFailure20: string } | null): { psp: number; check: PowerCheck | null } => {
  if (score === null || roll === null) return { psp: cost, check: null }
  const check = powerCheck(roll, score, cost, losesAllOn20(results))
  return { psp: check.psp, check }
}

/** Tabela 6: uma hora sem gastar PSPs. Mantendo poder, não recupera. */
export function RecoveryButtons({
  current,
  max,
  maintaining,
  onRecover,
  compact = false,
}: {
  current: number
  max: number | null
  maintaining: boolean
  onRecover: (v: number) => void
  /** Celular: "walk +3 · rest +6 · sleep +12". */
  compact?: boolean
}) {
  if (max === null || max <= 0) return null
  return (
    <div className="psi-recovery">
      <span className="rec-cell-label">One hour of</span>
      {recoveryRates.map((r) => (
        <button
          key={r.perHour}
          className="chip"
          disabled={maintaining || current >= max}
          title={maintaining ? 'No recovery while maintaining a power' : `${r.activity}: +${r.perHour} PSPs (Table 6)`}
          onClick={() => onRecover(recover(current, max, r.perHour, 1))}
        >
          {compact ? r.short : r.activity} +{r.perHour}
        </button>
      ))}
      {maintaining && <span className="rec-soft">no recovery while maintaining a power</span>}
    </div>
  )
}

/**
 * Combate telepático (CPsiH cap. 2): o ataque escolhido contra a defesa do
 * oponente (Tabela 14), a disputa e as tangentes (três = contato). Nada disso
 * é gravado: é uma calculadora de mesa.
 */
export function TelepathicCombat({ known, scoreOf }: { known: AttackMode[]; scoreOf: (mode: AttackMode) => number | null }) {
  const [attack, setAttack] = useState<AttackMode>(known[0])
  const [defense, setDefense] = useState<DefenseMode | null>(null)
  const [mine, setMine] = useState<number | null>(null)
  const [theirs, setTheirs] = useState<number | null>(null)
  const [theirScore, setTheirScore] = useState(12)
  const [tangents, setTangents] = useState(0)
  const base = scoreOf(attack)
  const modifier = attackModifier(attack, defense)
  const score = base === null ? null : base + modifier
  // Com defesa escolhida, o veredito espera as duas rolagens.
  const winner = score === null || mine === null || (defense && theirs === null) ? null : psychicContest({ roll: mine, score }, defense && theirs !== null ? { roll: theirs, score: theirScore } : null)
  return (
    <div className="psi-combat">
      <div className="chip-row">
        {attackModes
          .filter((m) => known.includes(m))
          .map((m) => (
            <button key={m} className={attack === m ? 'chip chip-on' : 'chip'} onClick={() => setAttack(m)}>
              {m}
            </button>
          ))}
      </div>
      <div className="chip-row">
        <span className="rec-cell-label">vs</span>
        {[null, ...combatDefenses].map((d) => (
          <button key={d ?? 'none'} className={defense === d ? 'chip chip-on' : 'chip'} onClick={() => setDefense(d)}>
            {d ?? 'no defense'}
          </button>
        ))}
      </div>
      <p className="psi-combat-line">
        {base === null ? (
          <span className="rec-soft">Score unknown for {attack}.</span>
        ) : (
          <>
            {attack} {base}
            {modifier !== 0 && ` ${modifier > 0 ? '+' : '−'} ${Math.abs(modifier)}`} = <strong>{score}</strong>
            <span className="rec-soft"> · Table 14 · two attacks a round (one-two punch)</span>
          </>
        )}
      </p>
      <div className="psi-psp">
        <label className="psi-field">
          <span className="rec-cell-label">my d20</span>
          <InkNumber value={mine ?? 0} min={0} max={20} label="Attack roll" onChange={(v) => setMine(v >= 1 ? v : null)} />
          <button className="psi-act psi-act-quiet" onClick={() => setMine(d20())}>
            roll
          </button>
        </label>
        {defense && (
          <>
            <label className="psi-field">
              <span className="rec-cell-label">their d20</span>
              <InkNumber value={theirs ?? 0} min={0} max={20} label="Defense roll" onChange={(v) => setTheirs(v >= 1 ? v : null)} />
            </label>
            <label className="psi-field">
              <span className="rec-cell-label">their score</span>
              <InkNumber value={theirScore} min={1} max={30} label="Defense power score" onChange={setTheirScore} />
            </label>
          </>
        )}
        {winner && (
          <span className={winner === 'attacker' ? 'psi-check-note' : 'rec-red psi-check-note'}>
            {winner === 'attacker' ? 'Breaks through: one tangent.' : 'The defense holds (ties go to the defender).'}
          </span>
        )}
      </div>
      <div className="psi-field">
        <span className="rec-cell-label">Tangents</span>
        <TallyBoard count={tangents} exhausted={tangents >= 3} max={3} label="Tangents" onChange={setTangents} />
        <span className="rec-soft">{tangents >= 3 ? 'contact established' : 'three tangents = contact · 1 PSP/round to keep them'}</span>
      </div>
    </div>
  )
}
