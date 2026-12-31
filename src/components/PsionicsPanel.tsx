import { useContext, useEffect, useRef, useState } from 'react'
import { BlankPlay } from '../lib/blankPlay'
import { createPortal } from 'react-dom'
import { loadData } from '../data/load'
import { activeSessionID } from '../lib/sessions'
import { supabase } from '../lib/supabase'
import { abilityEffect, abilityStats } from '../rules/effects'
import { classLevels, dualClassRestriction, isDualClass, isMultiClass } from '../rules/multiclass'
import { canonicalClass } from '../rules/rules'
import { powerKey, defenseModes, disciplines, emptyPsionics, powerCounts, countedPowers, untakenDisciplines, learnContext, openDisciplines, progression, psionicClassOf, psionicLevel, psionicMaximum, psionicXP, pspMax, shortRange, untutoredBonus } from '../rules/psionics'
import { characterPowerScore, hasCrystalFocus, isCrystalFocus } from '../rules/kitPsionics'
import { powerOpenTo, psiWarriorRuleID } from '../rules/psiWarrior'
import { findWildPower } from '../rules/wildTalent'
import { editionNames, editionOf, editionText, initialPSP, pspCostText } from '../rules/psionicEditions'
import { EditionChips } from './EditionChips'
import { PsionicMapWindow } from './PsionicMapWindow'
import { primeRequisites } from '../rules/sessionReport'
import { isoNow } from '../rules/spellSheets'
import type { PlayerCharacter, Psionics, PsionicPowerEntry, PsionicUse } from '../types/library'
import { PaperModal } from './DetailBits'
import type { Edit } from './RecordSheet'
import { DisciplineIcon } from './DisciplineIcon'
import { PowerDetail, type PsionicPower } from './PowerDetail'
import { PowerPicker } from './PowerPicker'
import { MaintainChoice, MaintainedPowers, MaintainTally } from './MaintainedPowers'
import { CheckRoll, CostHelper, paidAfter, RecoveryButtons, TelepathicCombat } from './PsionicUseBits'
import { isAttackMode } from '../rules/psionicCheck'
import { chargeUse, upkeepOf, type Maintenance } from '../rules/psionicMaintenance'
import { InkNumber, InkPicker, SheetBlock } from './SheetBits'
import { TableText } from './TableRef'
import { RuleLink } from './RuleLink'

// Aba Psionics do Psionicist (Complete Psionics Handbook, cap. 1), feita
// primeiro na web (2026-10-06): PSPs (máximo pela Tabela 5, com ajuste à mão,
// e atuais), "Use power" (registra os PSPs gastos), disciplinas, ciências e
// devoções do compêndio com os limites da Tabela 4, modos de defesa, e o
// relatório da sessão com o XP sugerido (10 XP por PSP, Tabela 3).

type PowerData = PsionicPower

const newID = () => crypto.randomUUID().toUpperCase()
const abilityShort: Record<string, string> = { constitution: 'CON', wisdom: 'WIS', strength: 'STR' }

/** Relatório da sessão do psionicista: PSPs gastos e o XP sugerido. */
function PsionicReport({ c, sessionID, onClose }: { c: PlayerCharacter; sessionID: string | null; onClose: () => void }) {
  const [session, setSession] = useState<{ title: string; date: string } | null>(null)
  useEffect(() => {
    if (!sessionID) return
    let cancelled = false
    void supabase
      .from('session')
      .select('title, date')
      .eq('id', sessionID)
      .maybeSingle()
      .then(({ data }) => {
        if (!cancelled) setSession(data as { title: string; date: string } | null)
      })
    return () => {
      cancelled = true
    }
  }, [sessionID])
  const same = (id: string | null | undefined) => (id ?? null)?.toUpperCase() === (sessionID ?? null)?.toUpperCase()
  const uses = (c.psionics?.uses ?? []).filter((u) => same(u.sessionID))
  const byPower = new Map<string, number>()
  for (const u of uses) byPower.set(u.power || 'unnamed power', (byPower.get(u.power || 'unnamed power') ?? 0) + u.psp)
  const { psp, avoided, xp } = psionicXP(uses)
  // Classe dupla (MC4b): psionicista anterior — o XP vai para a classe atual, com o bônus dela.
  const current = canonicalClass(c.characterClass)
  const psionicClass = psionicClassOf(c)?.characterClass ?? 'Psionicist'
  const formerPsionicist = isDualClass(c) && current !== psionicClass
  const restriction = formerPsionicist ? dualClassRestriction(c) : null
  const prime = (formerPsionicist ? primeRequisites[current] : undefined) ?? primeRequisites[psionicClass]
  const base = Object.fromEntries(abilityStats.map((a) => [a, abilityEffect(c, a)?.normal ?? c.abilities[a]])) as Record<string, number>
  const applies = prime.every((a) => base[a] >= 16)
  const bonus = applies ? Math.floor(xp / 10) : 0
  const date = session ? new Date(session.date).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' }) : null
  const name = sessionID ? (session ? (session.title ? `${session.title} · ${date}` : date) : '…') : 'Uses without a session'
  return createPortal(
    <PaperModal title="Session Report" subtitle={`${c.name || 'Unnamed character'} · ${name}`} onClose={onClose}>
      <section className="report-character">
        <div className="rec-cell-label">Psionic Strength Points spent</div>
        {byPower.size === 0 ? (
          <p className="paper-soft">No psionic power used in this session yet.</p>
        ) : (
          <ul className="report-charges">
            {[...byPower.entries()].sort(([, a], [, b]) => b - a).map(([power, spent]) => (
              <li key={power}>
                <span>{power}</span>
                <span className="report-charge-count">{spent} PSP</span>
              </li>
            ))}
          </ul>
        )}
        <div className="rec-cell-label">Experience (suggested)</div>
        <ul className="report-charges report-xp">
          <li>
            <span>
              Powers used <span className="paper-soft">({psp - avoided} PSP × 10 XP)</span>
            </span>
            <span className="report-charge-count">{((psp - avoided) * 10).toLocaleString('en-US')} XP</span>
          </li>
          {avoided > 0 && (
            <li>
              <span>
                Combat avoided <span className="paper-soft">({avoided} PSP × 15 XP)</span>
              </span>
              <span className="report-charge-count">{(avoided * 15).toLocaleString('en-US')} XP</span>
            </li>
          )}
          <li>
            <span>
              Prime requisite bonus{' '}
              <span className="paper-soft">
                ({prime.map((a) => `${abilityShort[a]} ${base[a]}`).join(', ')}; +10% needs 16+{applies ? '' : ', not met'})
              </span>
            </span>
            <span className="report-charge-count">{bonus.toLocaleString('en-US')} XP</span>
          </li>
          <li className="report-xp-total">
            <span>Total</span>
            <span className="report-charge-count">{(xp + bonus).toLocaleString('en-US')} XP</span>
          </li>
          {isMultiClass(c) && (
            // Multiclasse (MC3c): o XP é dividido igualmente entre as classes (PHB).
            <li>
              <span>
                Each class <span className="paper-soft">(divided equally between {classLevels(c).length})</span>
              </span>
              <span className="report-charge-count">{Math.floor((xp + bonus) / classLevels(c).length).toLocaleString('en-US')} XP</span>
            </li>
          )}
        </ul>
        {formerPsionicist && (
          <p className={restriction ? 'mc-dual-status report-xp-note' : 'paper-soft report-xp-note'}>
            {restriction
              ? `⚠ Psionicist is a former class: while the restriction lasts (until ${restriction.characterClass} ${restriction.untilLevel}), using its powers earns no XP for the encounter and only half for the adventure (PHB, Chapter 3). The total above is what the table would give.`
              : `Psionicist is a former class: the XP goes to the ${current}, with the ${current} prime requisite bonus.`}
          </p>
        )}
        <p className="paper-soft report-xp-note">
          <TableText>CPsiH Table 3</TableText>, optional and up to the DM: 10 XP per PSP for a power used to overcome a foe or problem (the rate used here), 15 XP per
          PSP to avoid combat, nothing for trivial uses. Defeating a psionic opponent (100 XP per level) and creating psionic items are not
          tracked. Add the XP to the sheet yourself.
        </p>
      </section>
    </PaperModal>,
    document.body,
  )
}

const enhancedRules: Record<string, string> = {
  'Untutored One': 'Enhanced (Untutored One): a successful power check has the Power Score effect, except on a roll of 1 or 2; rolling a 1 brings no ill effect.',
  'Tribal Psionicist': 'Enhanced (Tribal Psionicist): +4 to the power score; a roll above the old score up to the new one has the Power Score effect; rolling a 1 brings no ill effect.',
}

// Sem `edit` (impressão): só leitura — valores, as disciplinas e modos escolhidos, sem botões.
export function PsionicsPanel({ c, edit, campaignID }: { c: PlayerCharacter; edit?: Edit; campaignID: string | null }) {
  const blank = useContext(BlankPlay)
  const [powers, setPowers] = useState<PowerData[] | null>(null)
  const [picking, setPicking] = useState(false)
  const [reportSession, setReportSession] = useState<string | null | undefined>(undefined)
  // O ⚡ de um poder da lista preenche o "Use a Power" e rola até ele.
  const useBlock = useRef<HTMLDivElement>(null)
  // Descrição de um poder da lista (o nome é link, como a magia memorizada na Spell Sheet).
  const [openPower, setOpenPower] = useState<PowerData | null>(null)
  const [mapOpen, setMapOpen] = useState(false)
  const [usePower, setUsePower] = useState('')
  const [usePSP, setUsePSP] = useState(0)
  // Manutenção do poder escolhido no "Use a Power": liga por padrão; o custo variável é perguntado aqui.
  const [maintenance, setMaintenance] = useState<Maintenance | null>(null)
  const [keep, setKeep] = useState(false)
  const [keepPSP, setKeepPSP] = useState(0)
  const [roll, setRoll] = useState<number | null>(null)
  const [target, setTarget] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    void loadData<PowerData[]>('psionic-powers.json').then(setPowers)
  }, [])

  const p = c.psionics ?? emptyPsionics()
  const context = learnContext(c)
  // Psi Warrior (HomeBrew): lista própria, 4 disciplinas abertas, sem modos de defesa nem versão revisada.
  const psiWarrior = !!context.psiWarrior
  const edition = psiWarrior ? 'original' : editionOf(p)
  const owned = openDisciplines(p, context)
  const modes = psiWarrior ? [] : (p.defenseModes ?? [])
  const known = p.powers ?? []
  // Multiclasse: tudo pelo nível de Psionicist (a principal pode ser outra classe).
  const level = psionicLevel(c)
  const limits = progression(level, context)
  const wild = context.wild ?? []
  const enhancedRule = enhancedRules[context.kitName ?? ''] ?? enhancedRules['Untutored One']
  // Aprimorado: marcado pelo teste, ou escolhido que o wild talent repetiu (mesmo se o poder entrou na ficha depois).
  const wildKeys = new Set(wild.filter(Boolean).map(powerKey))
  const isEnhanced = (k: { name: string; enhanced?: boolean | null }) => !!k.enhanced || (!!context.untutored && wildKeys.has(powerKey(k.name)))
  const bonus = untutoredBonus(c)
  const counts = powerCounts(countedPowers(p, context))
  const untaken = untakenDisciplines(p, context)
  const calculated = psionicMaximum(c, level)
  const stored = pspMax(p, calculated)
  const max = stored === null ? null : Math.max(0, stored)
  const current = Math.max(0, p.pspCurrent ?? max ?? 0)

  /** Muda o bloco psiônico (criando-o se ainda não existe). */
  const change = (mutate: (x: Psionics) => void) =>
    edit?.((x) => {
      const next = { ...emptyPsionics(), ...(x.psionics ?? {}) }
      mutate(next)
      x.psionics = next
    })

  const toggleDiscipline = (d: string) =>
    change((x) => {
      const set = new Set(x.disciplines ?? [])
      if (set.has(d)) {
        set.delete(d)
        if (x.primaryDiscipline === d) x.primaryDiscipline = null
      } else {
        set.add(d)
        x.primaryDiscipline ??= d
      }
      x.disciplines = disciplines.filter((k) => set.has(k))
    })

  const toggleMode = (m: string) =>
    change((x) => {
      const set = new Set(x.defenseModes ?? [])
      if (set.has(m)) set.delete(m)
      else set.add(m)
      x.defenseModes = defenseModes.filter((k) => set.has(k))
    })

  const addPower = (power: PowerData) => {
    setPicking(false)
    const entry: PsionicPowerEntry = { id: newID(), powerID: power.id, name: power.title, discipline: power.discipline, tier: power.powerTier }
    change((x) => void (x.powers = [...(x.powers ?? []), entry]))
  }

  const dataOf = (name: string) => {
    const entry = known.find((k) => k.name === name)
    return powers?.find((d) => d.id === entry?.powerID) ?? (powers ? findWildPower(name, powers) : undefined)
  }
  const costOf = (name: string) => {
    const data = dataOf(name)
    return data ? initialPSP(data, edition) : 0
  }
  const choose = (name: string) => {
    setUsePower(name)
    setUsePSP(costOf(name))
    const data = dataOf(name)
    // Modo de defesa: paga de novo a cada rodada ligada (os pauzinhos contam as rodadas).
    const m = data ? upkeepOf(data, edition, modes.includes(name)) : null
    setMaintenance(m)
    setTarget('')
    setKeep(!!m)
    setKeepPSP(m?.psp ?? m?.suggested ?? 0)
    setRoll(null)
  }
  // Crystal Focus: um poder de cada vez; clicar no marcado tira o foco.
  const crystal = hasCrystalFocus(c)
  const focusMark = (name: string) => {
    if (!crystal) return null
    const on = isCrystalFocus(c, name)
    if (!edit) return on ? <span className="psi-focus psi-focus-on" role="img" aria-label="Crystal focus" title="Crystal Focus: +1 on this power check">◆<span className="psi-focus-text"> crystal focus</span></span> : null
    return (
      <button
        className={on ? 'paper-link psi-focus psi-focus-on' : 'paper-link psi-focus'}
        aria-pressed={on}
        aria-label={`Crystal focus on ${name}`}
        title={on ? 'Crystal Focus: +1 on this power check (click to remove)' : 'Put the crystal focus on this power'}
        onClick={() => change((x) => void (x.crystalFocus = on ? null : name))}
      >
        {on ? <>◆<span className="psi-focus-text"> crystal focus</span></> : '◇'}
      </button>
    )
  }
  const scoreOf = (name: string) => {
    const data = dataOf(name)
    return data && edition === 'original' ? (characterPowerScore(c, data)?.value ?? null) : null
  }
  const kitTouched = (name: string) => {
    const s = dataOf(name) ? characterPowerScore(c, dataOf(name)!) : null
    return !!s && (s.kit || s.notes.length > 0)
  }
  const notesOf = (name: string) => {
    const data = dataOf(name)
    return data ? (characterPowerScore(c, data)?.notes ?? []) : []
  }
  const paid = paidAfter(usePSP, usePower ? scoreOf(usePower) : null, roll, usePower ? dataOf(usePower)?.description.sections.powerScoreRollResults : null)
  const attacks = known.map((k) => k.name).filter(isAttackMode)
  const use = (name: string) => {
    choose(name)
    useBlock.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  async function registerUse() {
    if (paid.psp <= 0) return
    setBusy(true)
    setError(null)
    try {
      // Na sessão ativa da campanha (a mesma regra das folhas de magia).
      const sessionID = campaignID ? await activeSessionID(campaignID) : null
      const use: PsionicUse = { id: newID(), date: isoNow(), sessionID, power: usePower, psp: paid.psp }
      const worked = paid.check?.result !== 'failure'
      change((x) => {
        x.uses = [...(x.uses ?? []), use]
        x.pspCurrent = Math.max(0, current - paid.psp)
        if (worked && keep && maintenance && keepPSP > 0) x.active = [...(x.active ?? []), { id: use.id, power: usePower, maintenance: keepPSP, period: maintenance.period, ticks: 0, target: target.trim() || null }]
      })
      setKeep(false)
      setRoll(null)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      setBusy(false)
    }
  }

  const recent = [...(p.uses ?? [])].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8)
  // Manutenção: o poder ativo tem o mesmo id do uso que o ligou; os pauzinhos ficam na linha do uso.
  const active = p.active ?? []
  const pool = { current, active }
  const orphans = active.filter((a) => !recent.some((u) => u.id === a.id))
  const onPool = (next: { current: number; active: typeof active }, paid: number, useID?: string) =>
    change((x) => {
      x.pspCurrent = next.current
      x.active = next.active
      if (useID) x.uses = chargeUse(x.uses, useID, paid)
    })
  const lastSession = recent[0]?.sessionID ?? null
  const over = (n: number, limit: number) => (n > limit ? ' psi-over' : '')

  return (
    <div className="psionics">
      <h2 className="paper-title">Psionics</h2>
      {error && <p className="paper-soft save-error">{error}</p>}

      {psiWarrior && (
        <SheetBlock title="Psi Warrior" trailing={<>HomeBrew <RuleLink ruleID={psiWarriorRuleID} /></>}>
          <p className="rec-soft psi-note">
            In one round: one normal power, plus one with a preparation time of 0. In armor heavier than studded leather, no access to PSPs for that day.
          </p>
        </SheetBlock>
      )}

      {!psiWarrior && <SheetBlock title="Rules Version" trailing="costs, scores and descriptions">
        {edit ? (
          <EditionChips
            value={edition}
            onChange={(v) => {
              change((x) => void (x.edition = v))
              // O custo já escolhido no "Use a Power" era da outra versão.
              setUsePower('')
              setUsePSP(0)
            }}
          />
        ) : (
          <p className="rec-value">{editionNames[edition]}</p>
        )}
      </SheetBlock>}

      <SheetBlock title="Psionic Strength Points" trailing={<TableText>CPsiH Tables 5 & 6</TableText>}>
        <div className="psi-psp">
          <label className="psi-field">
            <span className="rec-cell-label">Maximum</span>
            {edit ? (
              <InkNumber
                value={max ?? 0}
                min={0}
                max={999}
                label="Maximum PSPs"
                onChange={(v) => change((x) => void (x.pspMaxOverride = v === calculated ? null : v))}
              />
            ) : (
              <span className="rec-value">{max ?? 0}</span>
            )}
            <span className="rec-soft">
              <TableText book="CPsiH">
                {calculated === null
                  ? 'Table 5 covers ability scores 15–18 only: write the maximum by hand.'
                  : p.pspMaxOverride != null
                    ? `by hand (Table 5 gives ${calculated})`
                    : bonus > 0
                      ? `from Table 5, plus ${bonus} from the wild talent`
                      : psiWarrior
                        ? 'from Table 5, then 8 + the Wisdom modifier per level'
                        : 'from Table 5'}
              </TableText>
            </span>
            {edit && calculated !== null && p.pspMaxOverride != null && (
              <button className="paper-link" onClick={() => change((x) => void (x.pspMaxOverride = null))}>
                use Table 5
              </button>
            )}
          </label>
          <div className="psi-field">
            <span className="rec-cell-label">Current</span>
            {edit ? (
              <>
                <span className="counter">
                  <button className="counter-btn" aria-label="One PSP less" disabled={current <= 0} onClick={() => change((x) => void (x.pspCurrent = Math.max(0, current - 1)))}>
                    −
                  </button>
                  <InkNumber value={current} min={0} max={999} label="Current PSPs" onChange={(v) => change((x) => void (x.pspCurrent = v))} />
                  <button className="counter-btn" aria-label="One PSP more" onClick={() => change((x) => void (x.pspCurrent = current + 1))}>
                    +
                  </button>
                </span>
                <button className="paper-link" onClick={() => change((x) => void (x.pspCurrent = null))}>
                  rest to full
                </button>
              </>
            ) : (
              <span className={blank ? 'rec-value play-blank' : 'rec-value'}>{blank ? '' : current}</span>
            )}
          </div>
        </div>
        {!edit && <MaintainedPowers active={active} current={current} max={max} />}
        {edit && <RecoveryButtons current={current} max={max} maintaining={(p.active ?? []).length > 0} onRecover={(v) => change((x) => void (x.pspCurrent = v))} />}
        <p className="rec-soft psi-note">
          Recovery per hour without spending PSPs: hard exertion none · walking or riding 3 · sitting or reading 6 · sleeping or Rejuvenation 12.
        </p>
      </SheetBlock>

      {edit && (
        <SheetBlock title="Use a Power" trailing="records the PSPs spent">
          <div className="psi-use" ref={useBlock}>
            <InkPicker
              value={usePower}
              label="Power used"
              options={[{ value: '', label: 'choose a power…' }, ...known.map((k) => ({ value: k.name, label: k.name, hint: k.tier ?? undefined })), ...wild.filter(Boolean).map((name) => ({ value: name, label: name, hint: 'wild talent' })), ...modes.map((m) => ({ value: m, label: m, hint: 'defense mode' }))]}
              onChange={choose}
            />
            <label className="psi-field">
              <span className="rec-cell-label">PSP</span>
              <InkNumber value={usePSP} min={0} max={999} label="PSPs spent" onChange={setUsePSP} />
            </label>
            <CostHelper power={usePower ? dataOf(usePower) : undefined} edition={edition} psp={usePSP} onPSP={setUsePSP} />
            <CheckRoll score={usePower ? scoreOf(usePower) : null} cost={usePSP} roll={roll} onRoll={setRoll} results={usePower ? dataOf(usePower)?.description.sections.powerScoreRollResults : null} notes={usePower ? notesOf(usePower) : []} />
            <MaintainChoice maintenance={maintenance} keep={keep} psp={keepPSP} onKeep={setKeep} onPSP={setKeepPSP} target={target} onTarget={setTarget} />
            <button className="psi-act psi-act-strong" disabled={busy || paid.psp <= 0} onClick={() => void registerUse()}>
              {paid.check ? `Use (−${paid.psp} PSP)` : 'Use'}
            </button>
            <button className="paper-link" onClick={() => setReportSession(lastSession)}>
              session report
            </button>
          </div>
          {recent.length > 0 && (
            <ul className="psi-uses">
              {recent.map((u) => {
                const kept = active.find((a) => a.id === u.id)
                return (
                  <li key={u.id}>
                    <span>{new Date(u.date).toLocaleString('en-US', { dateStyle: 'short', timeStyle: 'short' })}</span>
                    <span>
                      {u.power || 'unnamed power'}
                      {kept?.target && <span className="rec-soft"> → {kept.target}</span>}
                    </span>
                    <button
                      className={u.avoidedCombat ? 'psi-act psi-avoided' : 'paper-link psi-avoided-off'}
                      aria-pressed={!!u.avoidedCombat}
                      title="This use avoided a fight: 15 XP per PSP instead of 10 (CPsiH Table 3)"
                      onClick={() => change((x) => void (x.uses = (x.uses ?? []).map((y) => (y.id === u.id ? { ...y, avoidedCombat: !y.avoidedCombat || null } : y))))}
                    >
                      no fight
                    </button>
                    {kept && <MaintainTally entry={kept} pool={pool} max={max} onChange={(next, paid) => onPool(next, paid, u.id)} />}
                    <span className="report-charge-count">{u.psp} PSP</span>
                    <button
                      className="paper-link"
                      aria-label="Remove this use"
                      onClick={() =>
                        change((x) => {
                          x.uses = (x.uses ?? []).filter((y) => y.id !== u.id)
                          x.active = (x.active ?? []).filter((a) => a.id !== u.id)
                        })
                      }
                    >
                      ✕
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
          <MaintainedPowers active={orphans} current={current} max={max} onChange={(next, paid, id) => onPool(next, paid, id)} />
        </SheetBlock>
      )}

      {attacks.length > 0 && edition === 'original' && (
        <SheetBlock title="Telepathic Combat" trailing={<TableText book="CPsiH">Table 14: attack vs. defense</TableText>}>
          <TelepathicCombat known={attacks} scoreOf={scoreOf} />
        </SheetBlock>
      )}

      <SheetBlock title="Disciplines" trailing={<TableText book="CPsiH">{psiWarrior ? 'all four open from 1st level' : `${owned.length} of ${limits.disciplines} at level ${level} (Table 4)`}</TableText>}>
        <div className="chip-row">
          {(edit && !psiWarrior ? disciplines : owned).map((d) => (
            <span key={d} className="psi-discipline">
              {edit && !psiWarrior ? (
                <button className={owned.includes(d) ? 'chip chip-on' : 'chip'} aria-pressed={owned.includes(d)} onClick={() => toggleDiscipline(d)}>
                  <DisciplineIcon discipline={d} />
                  {d}
                </button>
              ) : (
                <span className="chip chip-on">
                  <DisciplineIcon discipline={d} />
                  {d}
                  {!psiWarrior && p.primaryDiscipline === d && ' ★'}
                </span>
              )}
              {edit && !psiWarrior && owned.includes(d) && (
                <button
                  className={p.primaryDiscipline === d ? 'psi-primary psi-primary-on' : 'psi-primary'}
                  title="Primary discipline"
                  aria-label={`Make ${d} the primary discipline`}
                  onClick={() => change((x) => void (x.primaryDiscipline = d))}
                >
                  ★
                </button>
              )}
            </span>
          ))}
        </div>
        {owned.length > limits.disciplines && <p className="paper-soft psi-over"><TableText book="CPsiH">More disciplines than Table 4 allows at this level.</TableText></p>}
        {edit && untaken.length > 0 && (
          <p className="paper-soft psi-over">
            You know powers from {untaken.join(' and ')}, not among your disciplines. Take {untaken.length > 1 ? 'them' : 'it'} up or remove those powers.
          </p>
        )}
      </SheetBlock>

      <SheetBlock
        title="Powers"
        trailing={`sciences ${counts.sciences}/${limits.sciences} · devotions ${counts.devotions}/${limits.devotions}`}
      >
        {/* Ciências e devoções em seções separadas (a Tabela 4 conta cada uma), cada uma por disciplina. */}
        {(
          [
            { label: 'Sciences', isTier: (t: string | null | undefined) => t === 'Science', count: counts.sciences, limit: limits.sciences },
            { label: 'Devotions', isTier: (t: string | null | undefined) => t !== 'Science', count: counts.devotions, limit: limits.devotions },
          ] as const
        ).map((section) => {
          // Na ordem das disciplinas do personagem; o que é de outra (ou sem disciplina) vem depois, sem sumir.
          const place = (d: string | null | undefined) => (owned.includes(d ?? '') ? owned.indexOf(d ?? '') : owned.length)
          const inSection = known.filter((k) => section.isTier(k.tier)).sort((a, b) => place(a.discipline) - place(b.discipline))
          return (
            <section key={section.label} className="psi-tier-section">
              <h4 className={section.count > section.limit ? 'psi-tier-title psi-over' : 'psi-tier-title'}>
                {section.label}
                <span className="psi-tier-count">
                  {section.count} of {section.limit}
                </span>
              </h4>
              {inSection.length === 0 && <p className="rec-soft">{edit ? `No ${section.label.toLowerCase()} yet.` : '—'}</p>}
              {/* Como as magias memorizadas: o que se consulta na hora de usar (score já calculado, custo, alcance). */}
              {inSection.length > 0 && (
                <table className="psi-power-table">
                  <thead>
                    <tr>
                      <th className="psi-col-name">Power</th>
                      {edition === 'original' ? (
                        <th className="psi-col-score" title="Power score: roll this or less on 1d20">Score</th>
                      ) : (
                        <th className="psi-col-score" title="Mental Armor Class (Skills & Powers)">MAC</th>
                      )}
                      <th className="psi-col-psp" title="PSP cost: initial / maintenance">PSP</th>
                      <th className="psi-col-range">Range</th>
                      {edit && <th className="psi-col-actions" aria-label="Actions" />}
                    </tr>
                  </thead>
                  <tbody>
                    {inSection.map((k) => {
                      const data = powers?.find((x) => x.id === k.powerID)
                      const score = data && edition === 'original' ? characterPowerScore(c, data) : null
                      const range = data ? editionText(data.parameters.range, edition) : ''
                      return (
                        <tr key={k.id}>
                          <td className="psi-col-name">
                            <span className="rec-value psi-power-name">
                              {/* A disciplina pelo ícone (o nome no tooltip e para leitor de tela). */}
                              <span role="img" aria-label={k.discipline ?? ''} title={k.discipline ?? ''}>
                                <DisciplineIcon discipline={k.discipline ?? ''} size={15} />
                              </span>
                              {data ? (
                                <button className="memorized-link" title="Read the power description" onClick={() => setOpenPower(data)}>
                                  {k.name}
                                </button>
                              ) : (
                                k.name
                              )}
                            </span>
                            {/* A seção já diz o tipo; só o que não é ciência nem devoção (ex.: Psionic Enhancement) aparece. */}
                            {k.tier && k.tier !== 'Science' && k.tier !== 'Devotion' && <span className="rec-soft"> {k.tier}</span>}
                            {focusMark(k.name)}
                            {isEnhanced(k) && (
                              <span className="psi-enhanced" title={enhancedRule}>
                                ✦ enhanced
                              </span>
                            )}
                          </td>
                          <td className="psi-col-score" title={score ? [`${score.label} (book: ${data?.powerScore.raw})`, ...score.notes].join('\n') : (data?.tacticalCombat?.mac ?? undefined)}>
                            {edition === 'revised' ? (data?.tacticalCombat?.mac.replace(/\s*\(.*\)$/, '') ?? '—') : score ? <>{score.value}{(score.kit || score.notes.length > 0) && <span className="psi-kit-mark" aria-label="changed by the kit">*</span>}</> : '—'}
                          </td>
                          <td className="psi-col-psp">{data ? pspCostText(data, edition) : '—'}</td>
                          <td className="psi-col-range" title={range || undefined}>
                            {data ? shortRange(range) : '—'}
                          </td>
                          {edit && (
                            <td className="psi-col-actions">
                              <button
                                className="paper-link"
                                title="Use this power (fills in Use a Power)"
                                aria-label={`Use ${k.name}`}
                                onClick={() => use(k.name)}
                              >
                                ⚡
                              </button>
                              <button className="paper-link" aria-label={`Remove ${k.name}`} onClick={() => change((x) => void (x.powers = (x.powers ?? []).filter((y) => y.id !== k.id)))}>
                                ✕
                              </button>
                            </td>
                          )}
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              )}
            </section>
          )
        })}
        {known.some(isEnhanced) && <p className="rec-soft psi-note">✦ {enhancedRule}</p>}
        {edition === 'original' && known.some((k) => kitTouched(k.name)) && <p className="rec-soft psi-note">* {c.kit} kit: the score has a kit adjustment or a situational note (hover it).</p>}
        {wild.filter(Boolean).length > 0 && (
          <section className="psi-tier-section">
            <h4 className="psi-tier-title">
              Wild Talent
              <span className="psi-tier-count">outside the limits</span>
            </h4>
            <table className="psi-power-table">
              <tbody>
                {wild.filter(Boolean).map((name) => {
                  const data = dataOf(name)
                  const score = data && edition === 'original' ? characterPowerScore(c, data) : null
                  const range = data ? editionText(data.parameters.range, edition) : ''
                  return (
                    <tr key={name}>
                      <td className="psi-col-name">
                        <span className="rec-value psi-power-name">
                          {data && (
                            <span role="img" aria-label={data.discipline} title={data.discipline}>
                              <DisciplineIcon discipline={data.discipline} size={15} />
                            </span>
                          )}
                          {data ? (
                            <button className="memorized-link" title="Read the power description" onClick={() => setOpenPower(data)}>
                              {name}
                            </button>
                          ) : (
                            name
                          )}
                        </span>
                        {focusMark(name)}
                        {known.some((k) => powerKey(k.name) === powerKey(name) && isEnhanced(k)) && (
                          <span className="psi-enhanced" title={enhancedRule}>
                            ✦ enhanced
                          </span>
                        )}
                      </td>
                      <td className="psi-col-score">{edition === 'revised' ? (data?.tacticalCombat?.mac.replace(/\s*\(.*\)$/, '') ?? '—') : score ? <>{score.value}{(score.kit || score.notes.length > 0) && <span className="psi-kit-mark" aria-label="changed by the kit">*</span>}</> : '—'}</td>
                      <td className="psi-col-psp">{data ? pspCostText(data, edition) : '—'}</td>
                      <td className="psi-col-range" title={range || undefined}>
                        {range ? shortRange(range) : '—'}
                      </td>
                      {edit && (
                        <td className="psi-col-actions">
                          <button className="paper-link" title="Use this power (fills in Use a Power)" aria-label={`Use ${name}`} onClick={() => use(name)}>
                            ⚡
                          </button>
                        </td>
                      )}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </section>
        )}
        <p className={`rec-soft${over(counts.sciences, limits.sciences)}${over(counts.devotions, limits.devotions)}`}>
          <TableText book="CPsiH">{counts.sciences > limits.sciences || counts.devotions > limits.devotions ? psiWarrior ? 'More powers than the class allows at this level. ' : 'More powers than Table 4 allows at this level. ' : ''}</TableText>
        </p>
        <div className="psi-power-actions">
          {edit && (
            <button className="paper-link" disabled={!powers} onClick={() => setPicking(true)}>
              + add power
            </button>
          )}
          <button className="paper-link" onClick={() => setMapOpen(true)}>
            ✦ power map
          </button>
        </div>
      </SheetBlock>

      {!psiWarrior && <SheetBlock title="Defense Modes" trailing={context.untutored ? `${(p.defenseModes ?? []).length} learned · ${context.freeDefense ? `${context.freeDefense} free, any other` : 'each'} takes a Telepathy slot (${context.kitName})` : `${(p.defenseModes ?? []).length} of ${limits.defenseModes} (do not count as powers)`}>
        <div className="chip-row">
          {edit
            ? defenseModes.map((m) => (
                <button key={m} className={(p.defenseModes ?? []).includes(m) ? 'chip chip-on' : 'chip'} aria-pressed={(p.defenseModes ?? []).includes(m)} onClick={() => toggleMode(m)}>
                  {m}
                </button>
              ))
            : (p.defenseModes ?? []).map((m) => (
                <span key={m} className="chip chip-on">
                  {m}
                </span>
              ))}
          {!edit && (p.defenseModes ?? []).length === 0 && <span className="rec-soft">—</span>}
        </div>
        {!context.untutored && (p.defenseModes ?? []).length > limits.defenseModes && <p className="paper-soft psi-over"><TableText book="CPsiH">More defense modes than Table 4 allows at this level.</TableText></p>}
      </SheetBlock>}

      {picking && powers && (
        <PowerPicker
          edition={edition}
          powers={powers.filter((x) => powerOpenTo(x, psiWarrior))}
          owned={owned}
          limitsFrom={psiWarrior ? 'the class table' : undefined}
          known={new Set(known.map((k) => k.powerID ?? ''))}
          left={{
            Science: { left: limits.sciences - counts.sciences, limit: limits.sciences },
            Devotion: { left: limits.devotions - counts.devotions, limit: limits.devotions },
          }}
          onChoose={addPower}
          onClose={() => setPicking(false)}
        />
      )}
      {reportSession !== undefined && <PsionicReport c={c} sessionID={reportSession} onClose={() => setReportSession(undefined)} />}
      {mapOpen && <PsionicMapWindow c={c} edit={edit} onClose={() => setMapOpen(false)} />}
      {openPower && createPortal(<PowerDetail power={openPower} edition={edition} onClose={() => setOpenPower(null)} />, document.body)}
    </div>
  )
}
