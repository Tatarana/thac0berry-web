import { useContext, useEffect, useMemo, useRef, useState } from 'react'
import { BlankPlay } from '../lib/blankPlay'
import { createPortal } from 'react-dom'
import { loadData } from '../data/load'
import { normalize } from '../lib/search'
import { activeSessionID } from '../lib/sessions'
import { supabase } from '../lib/supabase'
import { abilityEffect, abilityStats } from '../rules/effects'
import { classLevels, dualClassRestriction, isDualClass, isMultiClass, levelOf } from '../rules/multiclass'
import { canonicalClass } from '../rules/rules'
import { defenseModes, disciplines, emptyPsionics, powerCounts, countedPowers, untakenDisciplines, learnContext, powerScoreFor, progression, psionicMaximum, psionicXP, pspMax, shortRange, untutoredBonus } from '../rules/psionics'
import { findWildPower } from '../rules/wildTalent'
import { editionNames, editionOf, editionText, initialPSP, pspCostText, type PsionicEdition } from '../rules/psionicEditions'
import { EditionChips } from './EditionChips'
import { PsionicMapWindow } from './PsionicMapWindow'
import { primeRequisites } from '../rules/sessionReport'
import { isoNow } from '../rules/spellSheets'
import type { PlayerCharacter, Psionics, PsionicPowerEntry, PsionicUse } from '../types/library'
import { PaperModal } from './DetailBits'
import type { Edit } from './RecordSheet'
import { DisciplineIcon } from './DisciplineIcon'
import { PowerDetail, type PsionicPower } from './PowerDetail'
import { InkNumber, InkPicker, SheetBlock } from './SheetBits'
import { TableText } from './TableRef'

// Aba Psionics do Psionicist (Complete Psionics Handbook, cap. 1), feita
// primeiro na web (2026-10-06): PSPs (máximo pela Tabela 5, com ajuste à mão,
// e atuais), "Use power" (registra os PSPs gastos), disciplinas, ciências e
// devoções do compêndio com os limites da Tabela 4, modos de defesa, e o
// relatório da sessão com o XP sugerido (10 XP por PSP, Tabela 3).

type PowerData = PsionicPower

const newID = () => crypto.randomUUID().toUpperCase()
const abilityShort: Record<string, string> = { constitution: 'CON', wisdom: 'WIS' }

type Tier = 'Science' | 'Devotion'
const tierLabels: Record<Tier, string> = { Science: 'Sciences', Devotion: 'Devotions' }

/**
 * Escolher poderes do compêndio, só das disciplinas que o personagem tem.
 * Ciências e devoções em abas (a Tabela 4 conta as duas em separado), cada
 * uma agrupada por disciplina.
 */
function PowerPicker({
  powers,
  owned,
  known,
  left,
  edition,
  onChoose,
  onClose,
}: {
  edition: PsionicEdition
  powers: PowerData[]
  owned: string[]
  known: Set<string>
  /** Vagas que faltam pela Tabela 4 (negativo = passou do limite). */
  left: Record<Tier, { left: number; limit: number }>
  onChoose: (power: PowerData) => void
  onClose: () => void
}) {
  const [query, setQuery] = useState('')
  // Abre na aba que ainda tem vaga; com vaga nas duas (ou em nenhuma), nas devoções, que são a maioria.
  const [tier, setTier] = useState<Tier>(left.Science.left > 0 && left.Devotion.left <= 0 ? 'Science' : 'Devotion')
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
  const room = left[tier]
  // Descrição do poder por cima da lista (como o seletor de kits); fechar volta à mesma aba e busca.
  const [detail, setDetail] = useState<PowerData | null>(null)
  return createPortal(
    // Esc fecha só a descrição quando ela está aberta (as duas janelas ouvem a tecla).
    <PaperModal title="Add a power" subtitle={`From your disciplines: ${owned.join(', ') || 'none yet'}`} onClose={() => !detail && onClose()}>
      <div className="chip-row psi-tier-tabs" role="tablist">
        {(['Science', 'Devotion'] as const).map((t) => (
          <button key={t} role="tab" aria-selected={tier === t} className={tier === t ? 'chip chip-on' : 'chip'} onClick={() => setTier(t)}>
            {tierLabels[t]} ({count(t)})
          </button>
        ))}
      </div>
      <p className={room.left < 0 ? 'rec-soft psi-over' : 'rec-soft'}>
        {tierLabels[tier]}: {Math.max(0, room.left)} of {room.limit} left at this level (<TableText book="CPsiH">Table 4</TableText>)
      </p>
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
  const { psp, xp } = psionicXP(uses)
  // Classe dupla (MC4b): psionicista anterior — o XP vai para a classe atual, com o bônus dela.
  const current = canonicalClass(c.characterClass)
  const formerPsionicist = isDualClass(c) && current !== 'Psionicist'
  const restriction = formerPsionicist ? dualClassRestriction(c) : null
  const prime = (formerPsionicist ? primeRequisites[current] : undefined) ?? primeRequisites.Psionicist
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
              Powers used <span className="paper-soft">({psp} PSP × 10 XP)</span>
            </span>
            <span className="report-charge-count">{xp.toLocaleString('en-US')} XP</span>
          </li>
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

const enhancedRule = 'Enhanced (Untutored One): a successful power check has the Power Score effect, except on a roll of 1 or 2; rolling a 1 brings no ill effect.'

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
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    void loadData<PowerData[]>('psionic-powers.json').then(setPowers)
  }, [])

  const p = c.psionics ?? emptyPsionics()
  const edition = editionOf(p)
  const owned = p.disciplines ?? []
  const known = p.powers ?? []
  // Multiclasse: tudo pelo nível de Psionicist (a principal pode ser outra classe).
  const level = levelOf(c, 'Psionicist') ?? c.level
  const limits = progression(level)
  const context = learnContext(c)
  const wild = context.wild ?? []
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
  const use = (name: string) => {
    setUsePower(name)
    setUsePSP(costOf(name))
    useBlock.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  async function registerUse() {
    if (usePSP <= 0) return
    setBusy(true)
    setError(null)
    try {
      // Na sessão ativa da campanha (a mesma regra das folhas de magia).
      const sessionID = campaignID ? await activeSessionID(campaignID) : null
      const use: PsionicUse = { id: newID(), date: isoNow(), sessionID, power: usePower, psp: usePSP }
      change((x) => {
        x.uses = [...(x.uses ?? []), use]
        x.pspCurrent = Math.max(0, current - usePSP)
      })
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      setBusy(false)
    }
  }

  const recent = [...(p.uses ?? [])].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8)
  const lastSession = recent[0]?.sessionID ?? null
  const over = (n: number, limit: number) => (n > limit ? ' psi-over' : '')

  return (
    <div className="psionics">
      <h2 className="paper-title">Psionics</h2>
      {error && <p className="paper-soft save-error">{error}</p>}

      <SheetBlock title="Rules Version" trailing="costs, scores and descriptions">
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
      </SheetBlock>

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
              options={[{ value: '', label: 'choose a power…' }, ...known.map((k) => ({ value: k.name, label: k.name, hint: k.tier ?? undefined })), ...wild.filter(Boolean).map((name) => ({ value: name, label: name, hint: 'wild talent' }))]}
              onChange={(v) => {
                setUsePower(v)
                setUsePSP(costOf(v))
              }}
            />
            <label className="psi-field">
              <span className="rec-cell-label">PSP</span>
              <InkNumber value={usePSP} min={0} max={999} label="PSPs spent" onChange={setUsePSP} />
            </label>
            <button className="consequence-apply" disabled={busy || usePSP <= 0} onClick={() => void registerUse()}>
              Use
            </button>
            <button className="paper-link" onClick={() => setReportSession(lastSession)}>
              session report
            </button>
          </div>
          {recent.length > 0 && (
            <ul className="psi-uses">
              {recent.map((u) => (
                <li key={u.id}>
                  <span>{new Date(u.date).toLocaleString('en-US', { dateStyle: 'short', timeStyle: 'short' })}</span>
                  <span>{u.power || 'unnamed power'}</span>
                  <span className="report-charge-count">{u.psp} PSP</span>
                  <button className="paper-link" aria-label="Remove this use" onClick={() => change((x) => void (x.uses = (x.uses ?? []).filter((y) => y.id !== u.id)))}>
                    ✕
                  </button>
                </li>
              ))}
            </ul>
          )}
        </SheetBlock>
      )}

      <SheetBlock title="Disciplines" trailing={<TableText book="CPsiH">{`${owned.length} of ${limits.disciplines} at level ${level} (Table 4)`}</TableText>}>
        <div className="chip-row">
          {(edit ? disciplines : owned).map((d) => (
            <span key={d} className="psi-discipline">
              {edit ? (
                <button className={owned.includes(d) ? 'chip chip-on' : 'chip'} aria-pressed={owned.includes(d)} onClick={() => toggleDiscipline(d)}>
                  <DisciplineIcon discipline={d} />
                  {d}
                </button>
              ) : (
                <span className="chip chip-on">
                  <DisciplineIcon discipline={d} />
                  {d}
                  {p.primaryDiscipline === d && ' ★'}
                </span>
              )}
              {edit && owned.includes(d) && (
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
                      const score = data && edition === 'original' ? powerScoreFor(data.powerScore, c.abilities as unknown as Record<string, number>) : null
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
                            {k.enhanced && (
                              <span className="psi-enhanced" title={enhancedRule}>
                                ✦ enhanced
                              </span>
                            )}
                          </td>
                          <td className="psi-col-score" title={score ? `${score.label} (${data?.powerScore.raw})` : (data?.tacticalCombat?.mac ?? undefined)}>
                            {edition === 'revised' ? (data?.tacticalCombat?.mac.replace(/\s*\(.*\)$/, '') ?? '—') : score ? score.value : '—'}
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
        {known.some((k) => k.enhanced) && <p className="rec-soft psi-note">✦ {enhancedRule}</p>}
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
                  const score = data && edition === 'original' ? powerScoreFor(data.powerScore, c.abilities as unknown as Record<string, number>) : null
                  const range = data ? editionText(data.parameters.range, edition) : ''
                  return (
                    <tr key={name}>
                      <td className="psi-col-name">
                        {data ? (
                          <button className="memorized-link rec-value" title="Read the power description" onClick={() => setOpenPower(data)}>
                            {name}
                          </button>
                        ) : (
                          <span className="rec-value">{name}</span>
                        )}
                      </td>
                      <td className="psi-col-score">{edition === 'revised' ? (data?.tacticalCombat?.mac.replace(/\s*\(.*\)$/, '') ?? '—') : score ? score.value : '—'}</td>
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
          <TableText book="CPsiH">{counts.sciences > limits.sciences || counts.devotions > limits.devotions ? 'More powers than Table 4 allows at this level. ' : ''}</TableText>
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

      <SheetBlock title="Defense Modes" trailing={context.untutored ? `${(p.defenseModes ?? []).length} learned · each takes a Telepathy slot (Untutored One)` : `${(p.defenseModes ?? []).length} of ${limits.defenseModes} (do not count as powers)`}>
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
      </SheetBlock>

      {picking && powers && (
        <PowerPicker
          edition={edition}
          powers={powers}
          owned={owned}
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
