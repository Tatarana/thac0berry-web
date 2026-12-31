import { useContext, useEffect, useState } from 'react'
import { BlankPlay } from '../lib/blankPlay'
import { createPortal } from 'react-dom'
import { loadData } from '../data/load'
import { editionNames, editionText, initialPSP, pspCostText, type PsionicEdition } from '../rules/psionicEditions'
import { disciplines, isUntutored, untaughtKitName, powerScoreFor, shortRange, hasPsionics } from '../rules/psionics'
import { findWildPower, hasWildTalent, untutoredLevelPSP, untutoredRolled, wildPSP, wildPSPPerLevel } from '../rules/wildTalent'
import type { PlayerCharacter, WildTalent } from '../types/library'
import { EditionChips } from './EditionChips'
import { PowerDetail, type PsionicPower } from './PowerDetail'
import { PowerPicker } from './PowerPicker'
import { MaintainChoice, MaintainedPowers } from './MaintainedPowers'
import { CheckRoll, CostHelper, paidAfter, RecoveryButtons } from './PsionicUseBits'
import { maintenanceOf, type Maintenance } from '../rules/psionicMaintenance'
import type { Edit } from './RecordSheet'
import { AddLine, InkInput, InkNumber, InkPicker, RowRemove, SheetBlock } from './SheetBits'
import { powerOpenTo } from '../rules/psiWarrior'
import { WildTalentTest } from './WildTalentTest'

const empty: WildTalent = { powers: [], psionicStrengthPoints: 0 }

/**
 * Wild Talent na ficha (2026-12-04): o teste, os poderes, os PSPs próprios e o
 * "Use a Power". Regras em src/rules/wildTalent.ts. O psionicista não testa.
 */
export function WildTalentBlock({ c, edit, campaignSettings = null }: { c: PlayerCharacter; edit?: Edit; campaignSettings?: string[] | null }) {
  const [powers, setPowers] = useState<PsionicPower[] | null>(null)
  const [testing, setTesting] = useState(false)
  const [picking, setPicking] = useState(false)
  const [reading, setReading] = useState<PsionicPower | null>(null)
  const blank = useContext(BlankPlay)
  const [used, setUsed] = useState('')
  const [cost, setCost] = useState(0)
  const [maintenance, setMaintenance] = useState<Maintenance | null>(null)
  const [keep, setKeep] = useState(false)
  const [keepPSP, setKeepPSP] = useState(0)
  const [roll, setRoll] = useState<number | null>(null)
  const [target, setTarget] = useState('')
  const talent = c.wildTalent ?? empty
  const has = hasWildTalent(c.wildTalent) || talent.powers.length > 0
  const psionicist = hasPsionics(c)
  // Untutored One: o psionicista que tem wild talent; os PSPs entram no poço psiônico.
  const untutored = isUntutored(c)
  const mayTest = untutored ? !untutoredRolled(c) : !psionicist

  useEffect(() => {
    void loadData<PsionicPower[]>('psionic-powers.json').then((all) => setPowers(all.filter((p) => powerOpenTo(p, false))))
  }, [])

  // Sem talento, só quem edita e pode testar vê o bloco.
  if (!has && (!edit || !mayTest)) return null

  const edition: PsionicEdition = talent.edition === 'revised' ? 'revised' : 'original'
  const max = Math.max(0, talent.psionicStrengthPoints)
  const current = Math.max(0, talent.pspCurrent ?? max)
  const change = (mutate: (t: WildTalent) => WildTalent) => edit?.((x) => void (x.wildTalent = mutate(x.wildTalent ?? empty)))
  const find = (name: string) => (powers ? findWildPower(name, powers) : undefined)
  const fromPowers = powers ? wildPSP(talent.powers, powers, edition) : 0
  // O que os poderes (e, no kit, os níveis) dão; o gravado abaixo disso oferece o acerto.
  const expected = fromPowers + untutoredLevelPSP(c)
  const setExpected = () =>
    edit?.((x) => {
      const t = x.wildTalent ?? empty
      const delta = expected - Math.max(0, t.psionicStrengthPoints)
      x.wildTalent = { ...t, psionicStrengthPoints: expected, pspCurrent: null }
      // No Untutored One o poço é o psiônico: o que se digitou nele acompanha.
      if (untutored && x.psionics) {
        if (x.psionics.pspCurrent != null) x.psionics.pspCurrent += delta
        if (x.psionics.pspMaxOverride != null) x.psionics.pspMaxOverride += delta
      }
    })
  const abilities = c.abilities as unknown as Record<string, number>
  const usedData = used ? find(used) : undefined
  const usedScore = usedData && edition === 'original' ? (powerScoreFor(usedData.powerScore, abilities)?.value ?? null) : null
  const paid = paidAfter(cost, usedScore, roll)

  return (
    <SheetBlock title="Wild Talent" trailing={has ? String(talent.powers.length) : 'CPsiH'}>
      {!has && untutored && <p className="rec-soft">The {untaughtKitName(c)} gains a random wild talent after choosing disciplines and powers: at most three, outside the limits.</p>}
      {!has && !untutored && (
        <p className="rec-soft">Any character may have a latent psionic power. Test only when the rules allow: at creation, on a new highest Wisdom, with a psychic surgeon, or when psionics enters the campaign.</p>
      )}
      {has && (
        <>
          {edit && <EditionChips value={edition} onChange={(v) => change((t) => ({ ...t, edition: v }))} />}
          {!edit && <p className="rec-soft">{editionNames[edition]}</p>}
          <div className="psi-psp">
            <label className="psi-field">
              <span className="rec-cell-label">{untutored ? 'Added to the psionic pool' : 'Maximum PSPs'}</span>
              {edit ? (
                <InkNumber value={max} min={0} max={999} label="Wild talent maximum PSPs" onChange={(v) => change((t) => ({ ...t, psionicStrengthPoints: v }))} />
              ) : (
                <span className="rec-value">{max}</span>
              )}
              <span className="rec-soft">+{wildPSPPerLevel} per new level</span>
              {edit && fromPowers > 0 && max < expected && (
                <button className="paper-link" onClick={setExpected}>
                  set {expected} from the powers{expected > fromPowers ? ' and levels' : ''}
                </button>
              )}
            </label>
            {!untutored && (
            <div className="psi-field">
              <span className="rec-cell-label">Current</span>
              {edit ? (
                <>
                  <span className="counter">
                    <button className="counter-btn" aria-label="One wild PSP less" disabled={current <= 0} onClick={() => change((t) => ({ ...t, pspCurrent: current - 1 }))}>
                      −
                    </button>
                    <InkNumber value={current} min={0} max={999} label="Wild talent current PSPs" onChange={(v) => change((t) => ({ ...t, pspCurrent: v }))} />
                    <button className="counter-btn" aria-label="One wild PSP more" onClick={() => change((t) => ({ ...t, pspCurrent: current + 1 }))}>
                      +
                    </button>
                  </span>
                  <button className="paper-link" onClick={() => change((t) => ({ ...t, pspCurrent: null }))}>
                    rest to full
                  </button>
                </>
              ) : (
                <span className={blank ? 'rec-value play-blank' : 'rec-value'}>{blank ? '' : current}</span>
              )}
            </div>
            )}
          </div>
          {edit && !untutored && talent.powers.length > 0 && (
            <div className="psi-use">
              <InkPicker
                value={used}
                label="Wild power used"
                options={[{ value: '', label: 'choose a power…' }, ...talent.powers.filter(Boolean).map((name) => ({ value: name, label: name }))]}
                onChange={(v) => {
                  setUsed(v)
                  const p = find(v)
                  setCost(p ? initialPSP(p, edition) : 0)
                  const m = p ? maintenanceOf(p, edition) : null
                  setMaintenance(m)
                  setKeep(!!m)
                  setKeepPSP(m?.psp ?? m?.suggested ?? 0)
                  setRoll(null)
                  setTarget('')
                }}
              />
              <label className="psi-field">
                <span className="rec-cell-label">PSP</span>
                <InkNumber value={cost} min={0} max={999} label="Wild PSPs spent" onChange={setCost} />
              </label>
              <CostHelper power={usedData} edition={edition} psp={cost} onPSP={setCost} />
              <CheckRoll score={usedScore} cost={cost} roll={roll} onRoll={setRoll} results={usedData?.description.sections.powerScoreRollResults} />
              <MaintainChoice maintenance={maintenance} keep={keep} psp={keepPSP} onKeep={setKeep} onPSP={setKeepPSP} target={target} onTarget={setTarget} />
              <button
                className="psi-act psi-act-strong"
                disabled={paid.psp <= 0}
                onClick={() => {
                  const worked = paid.check?.result !== 'failure'
                  const kept = worked && keep && maintenance && keepPSP > 0 ? [{ id: crypto.randomUUID().toUpperCase(), power: used, maintenance: keepPSP, period: maintenance.period, ticks: 0, target: target.trim() || null }] : []
                  change((t) => ({ ...t, pspCurrent: Math.max(0, current - paid.psp), active: [...(t.active ?? []), ...kept] }))
                  setKeep(false)
                  setRoll(null)
                }}
              >
                {paid.check ? `Use (−${paid.psp} PSP)` : 'Use'}
              </button>
            </div>
          )}
          {!untutored && edit && (
            <RecoveryButtons current={current} max={max} maintaining={(talent.active ?? []).length > 0} onRecover={(v) => change((t) => ({ ...t, pspCurrent: v }))} />
          )}
          {!untutored && (
            <MaintainedPowers
              active={talent.active ?? []}
              current={current}
              max={max}
              onChange={edit ? (pool) => change((t) => ({ ...t, pspCurrent: pool.current, active: pool.active })) : undefined}
            />
          )}
          <table className="psi-power-table">
            <thead>
              <tr>
                <th className="psi-col-name">Power</th>
                <th className="psi-col-score">{edition === 'original' ? 'Score' : 'MAC'}</th>
                <th className="psi-col-psp" title="PSP cost: initial / maintenance">PSP</th>
                <th className="psi-col-range">Range</th>
                {edit && <th className="psi-col-actions" aria-label="Actions" />}
              </tr>
            </thead>
            <tbody>
              {talent.powers.map((name, index) => {
                const p = find(name)
                const score = p && edition === 'original' ? powerScoreFor(p.powerScore, abilities) : null
                const range = p ? editionText(p.parameters.range, edition) : ''
                return (
                  <tr key={index}>
                    <td className="psi-col-name rec-value">
                      {p ? (
                        <button className="memorized-link" title="Read the power description" onClick={() => setReading(p)}>
                          {name}
                        </button>
                      ) : edit ? (
                        <InkInput value={name} label="Wild talent power" placeholder="power name…" onChange={(v) => change((t) => ({ ...t, powers: t.powers.map((x, i) => (i === index ? v : x)) }))} />
                      ) : (
                        name || <span className="rec-soft">…</span>
                      )}
                    </td>
                    <td className="psi-col-score">{edition === 'revised' ? (p?.tacticalCombat?.mac.replace(/\s*\(.*\)$/, '') ?? '—') : score ? score.value : '—'}</td>
                    <td className="psi-col-psp">{p ? pspCostText(p, edition) : '—'}</td>
                    <td className="psi-col-range" title={range || undefined}>
                      {range ? shortRange(range) : '—'}
                    </td>
                    {edit && (
                      <td className="psi-col-actions">
                        <RowRemove label={`Remove ${name || 'this power'}`} onClick={() => change((t) => ({ ...t, powers: t.powers.filter((_, i) => i !== index) }))} />
                      </td>
                    )}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </>
      )}
      {edit && (!psionicist || untutored) && (
        <div className="psi-power-actions">
          {mayTest && (
            <button className="paper-link" disabled={!powers} onClick={() => setTesting(true)}>
              {untutored ? '✦ roll the wild talent' : '✦ test for wild talent'}
            </button>
          )}
          <AddLine label="power from the list" onClick={() => powers && setPicking(true)} />
          <AddLine label="power by hand" onClick={() => change((t) => ({ ...t, powers: [...t.powers, ''] }))} />
        </div>
      )}
      {testing && edit && powers && <WildTalentTest c={c} edit={edit} powers={powers} automatic={!!campaignSettings?.includes('Dark Sun')} onClose={() => setTesting(false)} />}
      {picking && edit && powers && (
        <PowerPicker
          edition={edition}
          powers={powers}
          owned={[...disciplines]}
          known={new Set(talent.powers.map((name) => find(name)?.id ?? ''))}
          subtitle="Any discipline: the wild talent the DM allows (or the one rolled on the tables)"
          onChoose={(p) => {
            setPicking(false)
            change((t) => ({ ...t, powers: [...t.powers.filter((name) => name.trim() !== ''), p.title] }))
          }}
          onClose={() => setPicking(false)}
        />
      )}
      {reading && createPortal(<PowerDetail power={reading} edition={edition} onClose={() => setReading(null)} />, document.body)}
    </SheetBlock>
  )
}
