import { useState } from 'react'
import { createPortal } from 'react-dom'
import { editionOf, initialPSP } from '../rules/psionicEditions'
import { emptyPsionics, isUntutored, untaughtKitName } from '../rules/psionics'
import { handChoices, markEnhanced, newWildSession, parseRoll, rollText, hasWildTalent, untutoredLevelPSP, wildChance, wildChoices, wildChoiceText, wildProgress, wildTableName, type WildEvent } from '../rules/wildTalent'
import type { PlayerCharacter } from '../types/library'
import { PaperModal } from './DetailBits'
import { WildTablesChips } from './EditionChips'
import type { PsionicPower } from './PowerDetail'
import type { Edit } from './RecordSheet'
import { TableRef } from './TableRef'
import { InkInput, InkPicker } from './SheetBits'

const d100 = () => 1 + Math.floor(Math.random() * 100)

function Dice({ label, onRoll }: { label: string; onRoll: (roll: number) => void }) {
  const [text, setText] = useState('')
  const typed = parseRoll(text)
  const use = (n: number) => {
    setText('')
    onRoll(n)
  }
  return (
    <div className="psi-use">
      <button className="consequence-apply" onClick={() => use(d100())}>
        Roll d100
      </button>
      <label className="psi-field">
        <span className="rec-cell-label">or your roll</span>
        <InkInput className="ink-short" value={text} label={label} placeholder="01–00" onChange={setText} />
      </label>
      <button className="paper-link" disabled={typed === null} onClick={() => typed !== null && use(typed)}>
        use it
      </button>
    </div>
  )
}

/** O teste de wild talent: a chance, os dados das Tabelas 12 e 13 e as escolhas; no fim grava na ficha. */
export function WildTalentTest({ c, edit, powers, automatic, onClose }: { c: PlayerCharacter; edit: Edit; powers: PsionicPower[]; automatic: boolean; onClose: () => void }) {
  const { chance, parts } = wildChance(c)
  const untutored = isUntutored(c)
  const [session, setSession] = useState(() => newWildSession(untutored ? editionOf(c.psionics) : c.wildTalent?.edition === 'revised' ? 'revised' : 'original'))
  const owned = c.wildTalent?.powers ?? []
  const chosen = untutored ? [...(c.psionics?.powers ?? []).map((p) => p.name), ...(c.psionics?.defenseModes ?? [])] : []
  automatic = automatic || untutored
  const progress = wildProgress(session, { chance, automatic, all: powers, owned, untutored: untutored ? { chosen } : undefined })
  const [determining, setDetermining] = useState(false)
  const stage = automatic && !determining ? 'chance' : progress.stage
  const task = progress.tasks[0]
  const push = (event: WildEvent) => setSession((s) => ({ ...s, events: [...s.events, event] }))

  const rolled = session.attempt === null ? '' : `Rolled ${rollText(session.attempt)}${session.surgeon ? ` − 2 = ${rollText(progress.adjusted ?? session.attempt)}` : ''}`
  const outcome =
    progress.stage === 'failed'
      ? progress.risk
        ? `${rolled}: the attempt goes terribly wrong. ${progress.risk} Apply it on the sheet by hand.`
        : `${rolled}, needed ${chance} or less: no wild talent.`
      : rolled && `${rolled}: you are a wild talent!`

  const hand = session.byHand && task ? handChoices(powers, session.tables ?? 'cpsih', [...owned, ...chosen], progress) : []
  const choices = session.byHand
    ? hand.filter((h) => h.slots <= 3 - progress.powers.length).map((h) => h.power)
    : task
      ? wildChoices(task, powers, [...owned, ...chosen, ...progress.powers])
      : []

  const save = () => {
    edit((x) => {
      // Untutored One: o primeiro talento já traz os +4 dos níveis que o personagem tem.
      const psp = progress.psp + (progress.powers.length > 0 && !hasWildTalent(x.wildTalent) ? untutoredLevelPSP(x) : 0)
      if (untutored) {
        x.psionics = markEnhanced({ ...emptyPsionics(), ...(x.psionics ?? {}) }, progress.enhanced)
        // Os PSPs novos já vêm cheios no poço.
        if (x.psionics.pspCurrent != null) x.psionics.pspCurrent += psp
        if (x.psionics.pspMaxOverride != null) x.psionics.pspMaxOverride += psp
      }
      const t = x.wildTalent ?? { powers: [], psionicStrengthPoints: 0 }
      x.wildTalent = {
        ...t,
        powers: [...t.powers.filter(Boolean), ...progress.powers],
        // Os poderes novos somam os PSPs deles ao que já havia (com os bônus de nível já ganhos).
        psionicStrengthPoints: Math.max(0, t.psionicStrengthPoints) + psp,
        pspCurrent: null,
        edition: session.edition,
      }
    })
    onClose()
  }

  return createPortal(
    <PaperModal title="Wild Talent" subtitle={`${c.name || 'This character'} · ${session.tables === 'watw' ? 'The Will and the Way, Appendix C' : 'CPsiH, Chapter 1'}`} onClose={onClose}>
      {stage !== 'failed' && session.events.length === 0 && (
        <>
          <p className="rec-soft">Power tables</p>
          <WildTablesChips value={session.tables ?? 'cpsih'} onChange={(tables) => setSession({ ...session, tables })} />
        </>
      )}
      {stage === 'chance' &&
        (automatic ? (
          <>
            <p>{untutored ? `The ${untaughtKitName(c)} gains a random wild talent: no chance roll, at most three powers, outside the usual limits.` : 'In a Dark Sun campaign every player character who is not a psionicist is a wild talent: no chance roll.'}</p>
            <button className="consequence-apply" onClick={() => setDetermining(true)}>
              Determine powers
            </button>
            {untutored && (
              <button
                className="paper-link"
                onClick={() => {
                  setSession((s) => ({ ...s, byHand: true, sealed: false, events: [] }))
                  setDetermining(true)
                }}
              >
                Rolled at the table? Pick by hand
              </button>
            )}
          </>
        ) : (
          <>
            <ul className="consequence-list">
              {parts.map((p) => (
                <li key={p.label} className="consequence-head">
                  <span>{p.label}</span>
                  <span className="rec-value">{p.value}</span>
                </li>
              ))}
            </ul>
            <p className="wild-chance">
              Chance: <span className="rec-value">{chance}%</span>
            </p>
            <p className="rec-soft">Roll that number or less. A 97 or higher has dire consequences.</p>
            <label className="psi-field">
              <input type="checkbox" checked={session.surgeon} onChange={(e) => setSession({ ...session, surgeon: e.target.checked })} /> Guided by a psychic surgeon (−2 on the roll)
            </label>
            <Dice label="Wild talent chance roll" onRoll={(n) => setSession({ ...session, attempt: n })} />
          </>
        ))}
      {stage === 'failed' && (
        <>
          <p>{outcome}</p>
          <button className="consequence-apply" onClick={onClose}>
            Close
          </button>
        </>
      )}
      {stage === 'powers' && (
        <>
          {outcome && <p>{outcome}</p>}
          {task?.kind === 'roll' && (
            <>
              <h4 className="psi-tier-title">
                <TableRef book={typeof task.table === 'string' ? 'WatW' : 'CPsiH'} tables={[String(task.table)]} title={wildTableName(task.table)}>
                  {wildTableName(task.table)} — see the table
                </TableRef>
              </h4>
              <Dice label={wildTableName(task.table)} onRoll={(n) => push({ roll: n })} />
            </>
          )}
          {task?.kind === 'choose' && (
            <>
              <h4 className="psi-tier-title">{session.byHand ? 'Mark what your dice gave you' : wildChoiceText(task)}</h4>
              <InkPicker
                value=""
                label="Choose a wild power"
                options={[{ value: '', label: 'choose a power…' }, ...choices.map((p) => ({ value: p.title, label: p.title, hint: `${p.discipline} · ${initialPSP(p, session.edition)} PSP${hand.find((h) => h.power === p)?.yours ? ' · yours: becomes enhanced' : ''}` }))]}
                onChange={(v) => v && push({ pick: v })}
              />
              {session.byHand && (
                <button className="paper-link" disabled={session.events.length === 0} onClick={() => setSession((s) => ({ ...s, sealed: true }))}>
                  Done: that is all
                </button>
              )}
            </>
          )}
          {progress.log.length > 0 && (
            <ul className="wild-log">
              {progress.log.map((line, i) => (
                <li key={i}>
                  {line.roll === null || line.table === undefined ? (
                    line.text
                  ) : (
                    <TableRef book={typeof line.table === 'string' ? 'WatW' : 'CPsiH'} tables={[String(line.table)]} roll={line.roll} title={wildTableName(line.table)}>
                      {rollText(line.roll)} → {line.text}
                    </TableRef>
                  )}
                </li>
              ))}
            </ul>
          )}
          {!task && (
            <>
              <h4 className="psi-tier-title">Wild powers</h4>
              <ul className="wild-log">
                {progress.powers.map((name) => (
                  <li key={name}>
                    {name}
                    {progress.added.includes(name) && <span className="rec-soft"> (prerequisite, free)</span>}
                  </li>
                ))}
                {progress.enhanced.map((name) => (
                  <li key={`e-${name}`}>
                    {name} <span className="rec-soft">(already chosen: enhanced)</span>
                  </li>
                ))}
                {progress.powers.length === 0 && progress.enhanced.length === 0 && <li className="rec-soft">Nothing new: you already knew all of it.</li>}
              </ul>
              <p>
                PSPs gained: <span className="rec-value">{progress.psp}</span> <span className="rec-soft">(each power once, plus four rounds of upkeep)</span>
              </p>
              <button className="consequence-apply" disabled={progress.powers.length === 0 && progress.enhanced.length === 0} onClick={save}>
                Add to the sheet
              </button>
            </>
          )}
        </>
      )}
    </PaperModal>,
    document.body,
  )
}
