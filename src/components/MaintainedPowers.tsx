import { useState } from 'react'
import { dropPower, payMaintenance, periodLabel, refundMaintenance, type Maintenance, type Pool } from '../rules/psionicMaintenance'
import type { PsionicActive } from '../types/library'
import { InkNumber, TallyBoard, TallyMarks } from './SheetBits'

/**
 * Poderes mantidos (2026-12-09): cada um com os pauzinhos da manutenção — tocar
 * na caixa paga uma, tocar num pauzinho devolve. Sem botão de "próxima rodada"
 * (decisão do usuário): o jogador marca no próprio poder. "drop" pergunta
 * quanto durou, para quem esqueceu de riscar. Regras em psionicMaintenance.ts.
 */
export function MaintainedPowers({
  active,
  current,
  max,
  onChange,
}: {
  active: PsionicActive[]
  current: number
  max: number | null
  /** Sem onChange, só mostra. */
  onChange?: (pool: Pool) => void
}) {
  const [dropping, setDropping] = useState<{ id: string; lasted: number } | null>(null)
  const [fallen, setFallen] = useState<string | null>(null)
  if (active.length === 0 && !fallen) return null
  const pool: Pool = { current, active }
  return (
    <div className="psi-maintained">
      <span className="rec-cell-label">Maintained</span>
      <ul className="psi-uses">
        {active.map((a) => {
          const unit = periodLabel(a.period)
          const isDropping = dropping?.id === a.id
          const extra = isDropping ? Math.max(0, dropping.lasted - a.ticks) * a.maintenance : 0
          return (
            <li key={a.id} className="psi-maintained-row">
              <span className="psi-maintained-name">
                {a.power || 'unnamed power'}
                <span className="rec-soft">
                  {' '}
                  {a.maintenance} PSP/{unit}
                  {a.target ? ` · ${a.target}` : ''}
                </span>
              </span>
              {onChange ? (
                <TallyBoard
                  count={a.ticks}
                  exhausted={current < a.maintenance}
                  label={`${a.power} maintenance (each mark is one ${unit})`}
                  onChange={(n) => {
                    if (n > a.ticks) {
                      const next = payMaintenance(pool, a.id)
                      setFallen(next.dropped ? a.power : null)
                      onChange(next)
                    } else onChange(refundMaintenance(pool, a.id, max))
                  }}
                />
              ) : (
                <TallyMarks count={a.ticks} exhausted={false} />
              )}
              <span className="report-charge-count">{a.ticks * a.maintenance} PSP</span>
              {onChange && !isDropping && (
                <button className="psi-act psi-act-quiet" title="Stop maintaining this power" onClick={() => setDropping({ id: a.id, lasted: a.ticks })}>
                  drop
                </button>
              )}
              {onChange && isDropping && (
                <span className="psi-drop">
                  <span className="rec-soft">lasted</span>
                  <InkNumber value={dropping.lasted} min={0} max={9999} label={`${a.power}: how many ${unit}s it lasted`} onChange={(v) => setDropping({ id: a.id, lasted: v })} />
                  <span className="rec-soft">{unit}s</span>
                  <button
                    className="psi-act psi-act-red"
                    onClick={() => {
                      setDropping(null)
                      onChange(dropPower(pool, a.id, dropping.lasted))
                    }}
                  >
                    drop{extra > 0 ? ` −${Math.min(extra, current)}` : ''}
                  </button>
                  <button className="psi-act psi-act-quiet" onClick={() => setDropping(null)}>
                    keep
                  </button>
                </span>
              )}
            </li>
          )
        })}
      </ul>
      {fallen && (
        <p className="psi-note rec-red">
          {fallen} dropped: not enough PSPs for the maintenance.{' '}
          <button className="psi-act psi-act-quiet" onClick={() => setFallen(null)}>
            ok
          </button>
        </p>
      )}
    </div>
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
}: {
  maintenance: Maintenance | null
  keep: boolean
  psp: number
  onKeep: (v: boolean) => void
  onPSP: (v: number) => void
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
    </span>
  )
}
