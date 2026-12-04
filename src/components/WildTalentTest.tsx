import { useState } from 'react'
import { createPortal } from 'react-dom'
import { initialPSP } from '../rules/psionicEditions'
import { powerKey, psionicBook } from '../rules/psionics'
import { findWildPower, wildChance, wildPSP, wildRoll, wildTableName, wildTest, withPrerequisites, type WildTask } from '../rules/wildTalent'
import type { PlayerCharacter } from '../types/library'
import { PaperModal } from './DetailBits'
import type { PsionicPower } from './PowerDetail'
import type { Edit } from './RecordSheet'
import { InkInput, InkPicker } from './SheetBits'

const d100 = () => 1 + Math.floor(Math.random() * 100)
/** "00" é 100; fora de 1–100 não vale. */
const parseRoll = (text: string) => {
  if (!/^\d{1,3}$/.test(text.trim())) return null
  const n = text.trim() === '00' ? 100 : Number(text)
  return n >= 1 && n <= 100 ? n : null
}
const shown = (n: number) => (n === 100 ? '00' : String(n).padStart(2, '0'))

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
  const [stage, setStage] = useState<'chance' | 'failed' | 'powers'>('chance')
  const [surgeon, setSurgeon] = useState(false)
  const [outcome, setOutcome] = useState('')
  const [tasks, setTasks] = useState<WildTask[]>([{ kind: 'roll', table: 12 }])
  const [gained, setGained] = useState<string[]>([])
  const [log, setLog] = useState<string[]>([])

  const owned = c.wildTalent?.powers ?? []
  const edition = c.wildTalent?.edition === 'revised' ? 'revised' : 'original'
  const all = withPrerequisites(gained, powers, owned)
  const total = wildPSP(all.powers, powers, edition)
  const task = tasks[0]

  const test = (roll: number) => {
    const result = wildTest(roll, chance, surgeon)
    if (result.success) {
      setOutcome(`Rolled ${shown(roll)}${surgeon ? ` − 2 = ${shown(result.adjusted)}` : ''}: you are a wild talent!`)
      setStage('powers')
    } else {
      setOutcome(
        result.risk
          ? `Rolled ${shown(result.adjusted)}: the attempt goes terribly wrong. ${result.risk} Apply it on the sheet by hand.`
          : `Rolled ${shown(result.adjusted)}, needed ${chance} or less: no wild talent.`,
      )
      setStage('failed')
    }
  }

  const roll = (n: number) => {
    if (task?.kind !== 'roll') return
    const result = wildRoll(task.table, n)
    const rest = tasks.slice(1)
    setTasks([...result.tasks, ...rest])
    if (result.power) setGained((g) => [...g, result.power!])
    const repeated = result.power && [...owned, ...all.powers].some((x) => powerKey(x) === powerKey(findWildPower(result.power!, powers)?.title ?? result.power!))
    setLog((l) => [...l, `${shown(n)} → ${result.power ? `${result.power}${repeated ? ' (already known)' : ''}` : result.tasks.map((t) => (t.kind === 'roll' ? `roll on Table ${t.table}` : 'your choice')).join(', ')}`])
  }

  const choices =
    task?.kind === 'choose'
      ? powers
          .filter(
            (p) =>
              psionicBook(p.sources) === 'CPH' &&
              (task.tiers as string[]).includes(p.powerTier) &&
              (!task.discipline || p.discipline === task.discipline) &&
              ![...owned, ...all.powers].some((x) => powerKey(x) === powerKey(p.title)),
          )
          .sort((a, b) => a.discipline.localeCompare(b.discipline) || a.title.localeCompare(b.title))
      : []

  const save = () => {
    edit((x) => {
      const t = x.wildTalent ?? { powers: [], psionicStrengthPoints: 0 }
      x.wildTalent = {
        ...t,
        powers: [...t.powers.filter(Boolean), ...all.powers],
        // Os poderes novos somam os PSPs deles ao que já havia (com os bônus de nível já ganhos).
        psionicStrengthPoints: Math.max(0, t.psionicStrengthPoints) + total,
        pspCurrent: null,
        edition,
      }
    })
    onClose()
  }

  return createPortal(
    <PaperModal title="Wild Talent" subtitle={`${c.name || 'This character'} · CPsiH, Chapter 1`} onClose={onClose}>
      {stage === 'chance' &&
        (automatic ? (
          <>
            <p>In a Dark Sun campaign every player character who is not a psionicist is a wild talent: no chance roll.</p>
            <button className="consequence-apply" onClick={() => setStage('powers')}>
              Determine powers
            </button>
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
              <input type="checkbox" checked={surgeon} onChange={(e) => setSurgeon(e.target.checked)} /> Guided by a psychic surgeon (−2 on the roll)
            </label>
            <Dice label="Wild talent chance roll" onRoll={test} />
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
              <h4 className="psi-tier-title">{wildTableName(task.table)}</h4>
              <Dice label={wildTableName(task.table)} onRoll={roll} />
            </>
          )}
          {task?.kind === 'choose' && (
            <>
              <h4 className="psi-tier-title">
                Choose any {task.discipline ? `${task.discipline.toLowerCase()} ` : ''}
                {task.tiers.map((t) => t.toLowerCase()).join(' or ')}
              </h4>
              <InkPicker
                value=""
                label="Choose a wild power"
                options={[{ value: '', label: 'choose a power…' }, ...choices.map((p) => ({ value: p.title, label: p.title, hint: `${p.discipline} · ${initialPSP(p, edition)} PSP` }))]}
                onChange={(v) => {
                  if (!v) return
                  setGained((g) => [...g, v])
                  setLog((l) => [...l, `chose ${v}`])
                  setTasks(tasks.slice(1))
                }}
              />
            </>
          )}
          {log.length > 0 && (
            <ul className="wild-log">
              {log.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          )}
          {!task && (
            <>
              <h4 className="psi-tier-title">Wild powers</h4>
              <ul className="wild-log">
                {all.powers.map((name) => (
                  <li key={name}>
                    {name}
                    {all.added.includes(name) && <span className="rec-soft"> (prerequisite, free)</span>}
                  </li>
                ))}
                {all.powers.length === 0 && <li className="rec-soft">Nothing new: you already knew all of it.</li>}
              </ul>
              <p>
                PSPs gained: <span className="rec-value">{total}</span> <span className="rec-soft">(each power once, plus four rounds of upkeep)</span>
              </p>
              <button className="consequence-apply" disabled={all.powers.length === 0} onClick={save}>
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
