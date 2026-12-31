import { useState } from 'react'
import { activeSessionID } from '../../lib/sessions'
import { initialPSP, type PsionicEdition } from '../../rules/psionicEditions'
import { recordUse, upkeepOf } from '../../rules/psionicMaintenance'
import { emptyPsionics } from '../../rules/psionics'
import { characterPowerScore } from '../../rules/kitPsionics'
import { isoNow } from '../../rules/spellSheets'
import type { PlayerCharacter, PsionicUse } from '../../types/library'
import type { PsionicPower } from '../PowerDetail'
import { MaintainChoice } from '../MaintainedPowers'
import { CheckRoll, CostHelper, paidAfter } from '../PsionicUseBits'
import type { Edit } from '../RecordSheet'
import { InkNumber } from '../SheetBits'

const newID = () => crypto.randomUUID().toUpperCase()

/**
 * Usar um poder pelo celular (2026-12-09): o mesmo "Use a Power" da ficha em
 * papel, no topo da descrição do poder. `pool` diz de onde saem os PSPs: o
 * bloco psiônico (com registro de usos, para o XP) ou o do Wild Talent.
 */
export function MobilePowerUse({
  c,
  power,
  edition,
  pool,
  current,
  defenseMode,
  edit,
  campaignID,
  onDone,
}: {
  c: PlayerCharacter
  power: PsionicPower
  edition: PsionicEdition
  pool: 'psionics' | 'wild'
  current: number
  defenseMode: boolean
  edit: Edit
  campaignID: string | null
  onDone: () => void
}) {
  const upkeep = upkeepOf(power, edition, defenseMode)
  const [psp, setPSP] = useState(initialPSP(power, edition))
  const [roll, setRoll] = useState<number | null>(null)
  const [keep, setKeep] = useState(!!upkeep)
  const [keepPSP, setKeepPSP] = useState(upkeep?.psp ?? upkeep?.suggested ?? 0)
  const [target, setTarget] = useState('')
  const [busy, setBusy] = useState(false)
  const kitScore = characterPowerScore(c, power)
  const score = edition === 'original' ? (kitScore?.value ?? null) : null
  const paid = paidAfter(psp, score, roll, power.description.sections.powerScoreRollResults)
  const worked = paid.check?.result !== 'failure'

  async function use() {
    setBusy(true)
    try {
      const id = newID()
      const kept = worked && keep && upkeep && keepPSP > 0 ? { power: power.title, maintenance: keepPSP, period: upkeep.period, target: target.trim() || null } : null
      if (pool === 'psionics') {
        const sessionID = campaignID ? await activeSessionID(campaignID) : null
        const entry: PsionicUse = { id, date: isoNow(), sessionID, power: power.title, psp: paid.psp }
        edit((x) => {
          const block = { ...emptyPsionics(), ...(x.psionics ?? {}) }
          recordUse(block, current, paid.psp, entry, kept, id)
          x.psionics = block
        })
      } else {
        edit((x) => {
          const block = { ...(x.wildTalent ?? { powers: [], psionicStrengthPoints: 0 }) }
          recordUse(block, current, paid.psp, null, kept, id)
          x.wildTalent = block
        })
      }
      onDone()
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="psi-mobile-use">
      <div className="psi-use">
        <label className="psi-field">
          <span className="rec-cell-label">PSP</span>
          <InkNumber value={psp} min={0} max={999} label="PSPs spent" onChange={setPSP} />
          <span className="rec-soft">of {current}</span>
        </label>
        <CostHelper power={power} edition={edition} psp={psp} onPSP={setPSP} />
        <CheckRoll score={score} cost={psp} roll={roll} onRoll={setRoll} results={power.description.sections.powerScoreRollResults} notes={kitScore?.notes ?? []} />
        <MaintainChoice maintenance={upkeep} keep={keep} psp={keepPSP} onKeep={setKeep} onPSP={setKeepPSP} target={target} onTarget={setTarget} />
        <button className="psi-act psi-act-strong" disabled={busy || paid.psp <= 0 || paid.psp > current} onClick={() => void use()}>
          {paid.check ? `Use (−${paid.psp} PSP)` : 'Use'}
        </button>
        {paid.psp > current && <span className="rec-red psi-check-note">Not enough PSPs.</span>}
      </div>
    </section>
  )
}
