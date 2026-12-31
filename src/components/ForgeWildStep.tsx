import { powerOpenTo } from '../rules/psiWarrior'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { loadData } from '../data/load'
import { genderOf, heroImages } from '../lib/forgeImages'
import { rememberEdition } from '../lib/psionicEditionPreference'
import { editionOf, initialPSP } from '../rules/psionicEditions'
import { emptyPsionics, isUntutored, untaughtKitName } from '../rules/psionics'
import { matchRace } from '../rules/raceKit'
import { canonicalClass } from '../rules/rules'
import {
  clearEnhanced,
  findWildPower,
  handChoices,
  untutoredLimit,
  markEnhanced,
  untutoredLevelPSP,
  wildFinished,
  newWildSession,
  parseRoll,
  rollText,
  wildChance,
  wildChoices,
  wildChoiceText,
  wildGrant,
  wildPSPPerLevel,
  wildProgress,
  wildTableName,
  wildTablesNames,
  type WildSession,
} from '../rules/wildTalent'
import type { PlayerCharacter } from '../types/library'
import { EditionChips, WildTablesChips } from './EditionChips'
import { ForgeDice } from './ForgeDice'
import { ForgeEmbers, ForgeFooter, ForgeHelpButton, ForgeHelpNote, ForgeImage } from './ForgeParts'
import { PowerDetail, type PsionicPower } from './PowerDetail'
import { TableRef } from './TableRef'

// Etapa opcional "The Latent Mind" do The Forge (Wild Talent, 2026-12-04), para
// quem não é Psionicist: o herói no centro de uma aura, o d100 na mesa e, se a
// mente desperta, os poderes que ela revela (Tabelas 12 e 13 do CPsiH). Seguir
// adiante sem tentar é permitido. Regras em src/rules/wildTalent.ts; o que saiu
// nos dados vive no CharacterForge, para voltar à etapa sem rolar de novo.

const d100 = () => 1 + Math.floor(Math.random() * 100)

type Pending = { roll: number; kind: 'attempt' | 'table' }

export function ForgeWildStep({
  draft,
  mutate,
  settings,
  session,
  onSession,
  stepNumber,
  nextLabel,
  onBack,
  onNext,
}: {
  draft: PlayerCharacter
  mutate: (fn: (c: PlayerCharacter) => void) => void
  settings: string[]
  session: WildSession
  onSession: (next: WildSession) => void
  stepNumber: number
  nextLabel: string
  onBack: () => void
  onNext: () => void
}) {
  const [powers, setPowers] = useState<PsionicPower[] | null>(null)
  const [help, setHelp] = useState(false)
  const [reading, setReading] = useState<PsionicPower | null>(null)
  const [typed, setTyped] = useState('')
  const [pending, setPending] = useState<Pending | null>(null)
  const [dice, setDice] = useState<number | null>(null)
  const [rollKey, setRollKey] = useState(0)
  const [search, setSearch] = useState('')

  useEffect(() => {
    void loadData<PsionicPower[]>('psionic-powers.json').then((all) => setPowers(all.filter((p) => powerOpenTo(p, false))))
  }, [])

  // Untutored One: o talento vem sempre, até três poderes, e aprimora o que repetir.
  const untutored = isUntutored(draft)
  const automatic = untutored || settings.includes('Dark Sun')
  const chosen = untutored ? [...(draft.psionics?.powers ?? []).map((p) => p.name), ...(draft.psionics?.defenseModes ?? [])] : []
  const edition = untutored ? editionOf(draft.psionics) : session.edition
  const { chance, parts } = wildChance(draft)
  const progress = wildProgress({ ...session, edition }, { chance, automatic, all: powers ?? [], untutored: untutored ? { chosen } : undefined })
  // Dark Sun não pede teste, mas a etapa continua opcional até o primeiro dado.
  const byHand = untutored && !!session.byHand
  const stage = automatic && session.events.length === 0 && !byHand ? 'chance' : progress.stage
  const task = stage === 'powers' ? progress.tasks[0] : undefined
  const started = session.attempt !== null || session.events.length > 0 || byHand
  const finished = stage === 'powers' && wildFinished(progress)
  // Do kit não se passa sem rolar.
  const unfinished = !!pending || (stage === 'powers' && !finished && started) || (untutored && !finished)

  // O personagem acompanha o resultado (também quando o herói muda e o mesmo dado passa a valer outra coisa).
  const grant = wildGrant({ ...session, edition }, { ...progress, stage }, untutoredLevelPSP(draft))
  const granted = powers ? JSON.stringify({ talent: grant, enhanced: finished ? progress.enhanced : [] }) : null
  useEffect(() => {
    if (granted === null) return
    const { talent, enhanced } = JSON.parse(granted)
    mutate((c) => {
      c.wildTalent = talent
      if (c.psionics) c.psionics = markEnhanced(clearEnhanced(c.psionics), enhanced)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [granted])

  const throwDice = (roll: number, kind: Pending['kind']) => {
    setTyped('')
    setPending({ roll, kind })
    setDice(roll)
    setRollKey((k) => k + 1)
  }
  const settle = () => {
    if (!pending) return
    setPending(null)
    if (pending.kind === 'attempt') onSession({ ...session, attempt: pending.roll })
    else onSession({ ...session, events: [...session.events, { roll: pending.roll }] })
  }
  const startOver = () => {
    setPending(null)
    setDice(null)
    setRollKey(0)
    onSession({ ...newWildSession(session.edition), tables: session.tables, surgeon: session.surgeon })
  }

  // Na Dark Sun o primeiro dado já é o da Tabela 12.
  const rolling: Pending['kind'] | null = !powers ? null : stage === 'chance' ? (automatic ? 'table' : 'attempt') : task?.kind === 'roll' ? 'table' : null
  const call = parseRoll(typed)

  const mood = progress.risk && stage === 'failed' ? 'backlash' : stage === 'failed' ? 'silent' : stage === 'powers' ? 'awake' : 'dormant'
  const hand = byHand && task && powers ? handChoices(powers, session.tables ?? 'cpsih', chosen, progress) : []
  const choices = byHand ? hand.map((h) => h.power).filter((p) => p.title.toLowerCase().includes(search.trim().toLowerCase())) : task && powers ? wildChoices(task, powers, [...chosen, ...progress.powers]) : []
  const free = untutoredLimit - progress.powers.length
  const disciplines = [...new Set(choices.map((p) => p.discipline))]
  const portrait = heroImages(matchRace(draft.race), canonicalClass(draft.characterClass), genderOf(draft.sex))
  const nav = { onBack, onNext, nextLabel, ready: !unfinished }

  const headline = pending
    ? 'The dice tumble…'
    : stage === 'failed'
      ? progress.risk
        ? 'Something breaks.'
        : 'Silence. The mind stays closed.'
      : finished
        ? progress.powers.length + progress.enhanced.length > 0
          ? 'The mind is awake.'
          : 'Nothing new stirs.'
        : stage === 'powers'
          ? byHand
            ? 'Mark what your dice gave you.'
            : task?.kind === 'choose'
            ? wildChoiceText(task)
            : 'Something stirs. Discover what.'
          : untutored
            ? 'No master ever taught you this.'
            : automatic
              ? 'Under the dark sun, every mind wakes.'
            : 'Is there something sleeping in there?'

  return (
    <section className="forge-step forge-hero">
      <ForgeEmbers />
      <ForgeFooter {...nav} top />

      <p className="forge-kicker">
        The Forge · Step {stepNumber} · {untutored ? untaughtKitName(draft) : 'Optional'}
      </p>
      <h2 className="forge-title">
        {untutored ? 'The Wild Gift' : 'The Latent Mind'}
        <ForgeHelpButton open={help} onToggle={() => setHelp(!help)} />
      </h2>
      <p className="forge-sub">
        {untutored
          ? 'Untaught, your mind grew on its own. Beyond what you chose, it holds something more — roll to find out what.'
          : 'Some who never studied the Way carry a spark of it anyway. Reach inward and find out — or walk on, and leave it sleeping.'}
      </p>
      {help && (
        <ForgeHelpNote ruleID="cpsih_ch01_wild_talents">
          One roll of d100 against your chance: 1%, plus bonuses for Wisdom, Constitution, Intelligence and level, halved for spellcasters and nonhumans. A 97 or higher goes terribly wrong.
          A wild talent rolls on CPsiH Table 12 (and perhaps CPsiH Table 13) — or, with The Will and the Way, on WatW Table I for the discipline and then on its table, at most three talents. It gets any prerequisite powers free, and has a small pool of PSPs of its own that grows {wildPSPPerLevel} per level. In a Dark Sun campaign no chance roll is needed.
        </ForgeHelpNote>
      )}

      <div className="th-layout">
        <div className="th-col">
          <div className={`wm-stage wm-${mood}${pending ? ' wm-rolling' : ''}`}>
            <div className="wm-mind">
              <i />
              <i />
              <i />
              <span className="wm-portrait">
                <ForgeImage images={portrait} alt="" compact />
              </span>
            </div>

            <p className="wm-headline" aria-live="polite">
              {headline}
            </p>

            {stage === 'chance' && !automatic && (
              <>
                <p className="wm-chance">
                  <b>{chance}%</b>
                  <span>roll this or less</span>
                </p>
                <div className="wm-runes">
                  {parts.map((p) => (
                    <span key={p.label} className="wm-rune">
                      <b>{p.value}</b> {p.label}
                    </span>
                  ))}
                </div>
              </>
            )}
            {stage === 'failed' && (
              <p className="wm-detail">
                Rolled {rollText(session.attempt!)}
                {session.surgeon && ` − 2 = ${rollText(progress.adjusted!)}`}
                {progress.risk ? `. ${progress.risk} Settle it with your DM and apply it on the sheet.` : ` against ${chance}%. You keep your own thoughts, and nothing more.`}
              </p>
            )}

            {dice !== null && (
              <ForgeDice
                dice={[
                  { kind: 'd10x10', value: Math.floor((dice % 100) / 10) },
                  { kind: 'd10', value: dice % 10 },
                ]}
                rollKey={rollKey}
                onSettled={settle}
              />
            )}

            {rolling && (
              <div className="wm-cast">
                {(task?.kind === 'roll' || (stage === 'chance' && automatic)) &&
                  (() => {
                    const table = task?.kind === 'roll' ? task.table : session.tables === 'watw' ? ('I' as const) : (12 as const)
                    return (
                      <TableRef book={typeof table === 'string' ? 'WatW' : 'CPsiH'} tables={[String(table)]} title={wildTableName(table)} className="cite-ref wm-table">
                        {wildTableName(table)} — see the table
                      </TableRef>
                    )
                  })()}
                <button type="button" className="wm-reach" disabled={!!pending} onClick={() => throwDice(d100(), rolling)}>
                  {stage === 'chance' ? (automatic ? 'Wake the mind' : 'Reach inward') : 'Roll the d100'}
                </button>
                <span className="wm-call">
                  <input aria-label="Your own d100 roll" placeholder="01–00" inputMode="numeric" maxLength={3} value={typed} disabled={!!pending} onChange={(e) => setTyped(e.target.value)} />
                  <button type="button" className="mm-chip" disabled={call === null || !!pending} onClick={() => call !== null && throwDice(call, rolling)}>
                    Call your roll
                  </button>
                </span>
                {stage === 'chance' && !automatic && (
                  <button
                    type="button"
                    className={session.surgeon ? 'mm-chip mm-chip-on' : 'mm-chip'}
                    aria-pressed={session.surgeon}
                    onClick={() => onSession({ ...session, surgeon: !session.surgeon })}
                  >
                    A psychic surgeon guides me (−2)
                  </button>
                )}
                {untutored && session.events.length === 0 && (
                  <button type="button" className="mm-chip" disabled={!!pending} onClick={() => onSession({ ...session, byHand: true, sealed: false, events: [] })}>
                    Rolled at the table? Pick by hand
                  </button>
                )}
              </div>
            )}

            {task?.kind === 'choose' && !pending && (
              <div className="wm-choose">
                {byHand && (
                  <div className="wm-hand">
                    <input className="wm-hand-search" aria-label="Search a power" placeholder="search a power…" value={search} onChange={(e) => setSearch(e.target.value)} />
                    <span>
                      {free} of {untutoredLimit} free
                    </span>
                    <button type="button" className="mm-chip" disabled={session.events.length === 0} onClick={() => onSession({ ...session, sealed: true })}>
                      Done: that is all
                    </button>
                  </div>
                )}
                {disciplines.map((d) => (
                  <div key={d}>
                    <p className="mm-card-label">{d}</p>
                    <div className="wm-motes">
                      {choices
                        .filter((p) => p.discipline === d)
                        .map((p) => {
                          const mine = hand.find((h) => h.power.id === p.id)
                          const tooBig = !!mine && mine.slots > free
                          return (
                          <span key={p.id} className="wm-mote">
                            <button type="button" className="wm-mote-main" disabled={tooBig} onClick={() => onSession({ ...session, events: [...session.events, { pick: p.title }] })}>
                              <b>{p.title}</b>
                              <span>
                                {p.powerTier} · {initialPSP(p, edition)} PSP
                                {mine?.yours && ' · yours: becomes enhanced'}
                                {mine && !mine.yours && mine.slots > 1 && ` · takes ${mine.slots} with prerequisites`}
                              </span>
                            </button>
                            <button type="button" className="wm-mote-read" aria-label={`Read ${p.title}`} onClick={() => setReading(p)}>
                              ?
                            </button>
                          </span>
                          )
                        })}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {stage === 'powers' && progress.powers.length + progress.enhanced.length > 0 && (
              <div className="wm-revealed">
                {progress.powers.map((name) => {
                  const p = powers && findWildPower(name, powers)
                  return (
                    <button key={name} type="button" className="wm-gift" disabled={!p} onClick={() => p && setReading(p)}>
                      <b>{name}</b>
                      <span>
                        {p ? `${p.discipline} · ${p.powerTier}` : ''}
                        {progress.added.includes(name) && ' · free prerequisite'}
                      </span>
                    </button>
                  )
                })}
                {progress.enhanced.map((name) => {
                  const p = powers && findWildPower(name, powers)
                  return (
                    <button key={`e-${name}`} type="button" className="wm-gift wm-gift-enhanced" disabled={!p} onClick={() => p && setReading(p)}>
                      <b>{name}</b>
                      <span>✦ already yours: enhanced</span>
                    </button>
                  )
                })}
              </div>
            )}

            {started && !pending && (
              <button type="button" className="wm-forget" onClick={startOver}>
                Forget this attempt
              </button>
            )}
          </div>
        </div>

        <aside className="th-panel" aria-label="Your mind">
          <div className="mm-card">
            <div className="mm-who">
              <span className="mm-who-portrait">
                <ForgeImage images={portrait} alt="" compact />
              </span>
              <div>
                <b>
                  {draft.characterClass}, level {draft.level}
                </b>
                <span>{draft.race || 'No race'}</span>
              </div>
            </div>
          </div>

          {stage === 'powers' && progress.powers.length > 0 && (
            <div className="mm-card">
              <p className="mm-card-label">{untutored ? 'Added to your pool' : 'Wild strength'}</p>
              <p className="wm-psp">
                <b>{progress.psp}</b> PSPs
              </p>
              <p className="th-hint">Each power once, plus four rounds of upkeep; {wildPSPPerLevel} more with every level to come.</p>
            </div>
          )}

          <div className="mm-card">
            <p className="mm-card-label">Power tables</p>
            {session.events.length === 0 ? (
              <WildTablesChips className="mm-chip" value={session.tables ?? 'cpsih'} onChange={(tables) => onSession({ ...session, tables })} />
            ) : (
              <p>{wildTablesNames[session.tables ?? 'cpsih']}</p>
            )}
          </div>

          <div className="mm-card">
            <p className="mm-card-label">Rules version</p>
            <EditionChips
              className="mm-chip"
              value={edition}
              onChange={(next) => {
                rememberEdition(next)
                if (untutored) mutate((c) => void (c.psionics = { ...emptyPsionics(), ...(c.psionics ?? {}), edition: next }))
                else onSession({ ...session, edition: next })
              }}
            />
          </div>

          {progress.log.length > 0 && (
            <div className="mm-card">
              <p className="mm-card-label">What the dice said</p>
              <ul className="sp-rules">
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
            </div>
          )}

          <div className="mm-card">
            <p className="mm-card-label">Laws of the spark</p>
            <ul className="sp-rules">
              {(untutored
                ? ['Outside your usual limits, in any discipline.', 'One wild talent roll. Lucky rolls grant more, never more than three powers.', 'Rolled with real dice? Call your roll, or pick the powers by hand.', 'A power you already chose becomes enhanced instead.', 'Its PSPs go straight into your psionic pool.']
                : automatic
                ? ['Dark Sun: every character who is not a psionicist is a wild talent.', 'Prerequisite powers come free.', 'You may still walk on and settle it later on the sheet.']
                : ['One attempt now; the sheet allows another only when the rules do.', 'A 97 or higher has dire consequences.', 'Walking on without trying costs nothing.']
              ).map((law) => (
                <li key={law}>{law}</li>
              ))}
            </ul>
          </div>
        </aside>
      </div>

      <ForgeFooter {...nav} />
      {reading && createPortal(<PowerDetail power={reading} edition={edition} onClose={() => setReading(null)} />, document.body)}
    </section>
  )
}
