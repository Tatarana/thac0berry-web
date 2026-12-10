import { dropPower, payMaintenance, periodLabel, refundMaintenance, type Maintenance, type Pool } from '../rules/psionicMaintenance'
import type { PsionicActive } from '../types/library'
import { InkInput, InkNumber, TallyBoard, TallyMarks } from './SheetBits'

/**
 * Manutenção de um poder ativo, numa linha só (2026-12-09, pedido do usuário):
 * pauzinhos — tocar na caixa paga uma manutenção, tocar num pauzinho devolve —
 * e "drop" num toque. Sem PSP para pagar, a caixa fica vermelha e não risca:
 * é hora de soltar. `onChange` recebe o poço novo e os PSPs pagos (negativo =
 * devolvidos), para o registro de usos somar a manutenção.
 */
export function MaintainTally({
  entry,
  pool,
  max,
  onChange,
}: {
  entry: PsionicActive
  pool: Pool
  max: number | null
  onChange?: (pool: Pool, paid: number) => void
}) {
  const unit = periodLabel(entry.period)
  const broke = pool.current < entry.maintenance
  if (!onChange) return <TallyMarks count={entry.ticks} exhausted={false} />
  return (
    <span className="psi-maintain-tally" title={broke ? 'Not enough PSPs for the maintenance: drop it' : `${entry.maintenance} PSP each ${unit}: tap to pay one, tap a mark to undo`}>
      <TallyBoard
        count={entry.ticks}
        exhausted={broke}
        max={broke ? entry.ticks : undefined}
        label={`${entry.power} maintenance, ${entry.maintenance} PSP per ${unit}`}
        onChange={(n) => {
          if (n > entry.ticks) {
            const next = payMaintenance(pool, entry.id)
            if (!next.dropped) onChange(next, next.paid)
          } else {
            const next = refundMaintenance(pool, entry.id, max)
            onChange(next, -next.refunded)
          }
        }}
      />
      <span className="rec-soft">
        {entry.maintenance}/{unit}
      </span>
      <button className="psi-act psi-act-quiet" title="Stop maintaining this power" onClick={() => onChange(dropPower(pool, entry.id), 0)}>
        drop
      </button>
    </span>
  )
}

/** Poderes mantidos sem linha no registro (Wild Talent, celular, usos antigos). */
export function MaintainedPowers({
  active,
  current,
  max,
  onChange,
}: {
  active: PsionicActive[]
  current: number
  max: number | null
  /** O poço novo, os PSPs pagos (negativo = devolvidos) e o id do poder. */
  onChange?: (pool: Pool, paid: number, id: string) => void
}) {
  if (active.length === 0) return null
  const pool: Pool = { current, active }
  return (
    <ul className="psi-uses psi-maintained">
      {active.map((a) => (
        <li key={a.id}>
          <span>maintaining</span>
          <span>
            {a.power || 'unnamed power'}
            {a.target && <span className="rec-soft"> → {a.target}</span>}
          </span>
          <MaintainTally entry={a} pool={pool} max={max} onChange={onChange && ((next, paid) => onChange(next, paid, a.id))} />
        </li>
      ))}
    </ul>
  )
}

/**
 * Ao usar um poder que se mantém: "maintain" ligado por padrão; o custo de
 * cada manutenção vem do livro e só é perguntado quando é variável.
 */
export function MaintainChoice({
  maintenance,
  keep,
  psp,
  onKeep,
  onPSP,
  target,
  onTarget,
}: {
  maintenance: Maintenance | null
  keep: boolean
  psp: number
  onKeep: (v: boolean) => void
  onPSP: (v: number) => void
  /** Em quem (contato com o chefe orc…); opcional. */
  target: string
  onTarget: (v: string) => void
}) {
  if (!maintenance) return null
  const unit = periodLabel(maintenance.period)
  return (
    <span className="psi-field psi-maintain-choice">
      <label className="psi-check">
        <input type="checkbox" checked={keep} onChange={(e) => onKeep(e.target.checked)} />
        <span className="rec-cell-label">maintain</span>
      </label>
      {keep &&
        (maintenance.psp === null ? (
          <>
            <InkNumber value={psp} min={1} max={999} label={`Maintenance PSPs per ${unit}`} onChange={onPSP} />
            <span className="rec-soft" title={maintenance.text}>
              /{unit} (book: {maintenance.text})
            </span>
          </>
        ) : (
          <span className="rec-soft">
            {maintenance.psp}/{unit}
          </span>
        ))}
      {keep && <InkInput className="psi-target" value={target} placeholder="on whom (optional)" label="Maintained on whom" onChange={onTarget} />}
    </span>
  )
}
