import { useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Link, useParams, useSearchParams } from 'react-router'
import { ForgeImage } from '../components/ForgeParts'
import { QuickView } from '../components/mobile/QuickView'
import { MonsterDetail } from '../components/MonsterDetail'
import { PowerDetail, type PsionicPower } from '../components/PowerDetail'
import { ProficiencyDetail } from '../components/ProficiencyDetail'
import { SharedFullSheet } from '../components/SharedFullSheet'
import { SpellDetail } from '../components/SpellDetail'
import { loadData } from '../data/load'
import { currentPsionics } from '../lib/currentPsionics'
import type { Proficiency } from '../data/proficiencies'
import { loadMonsterIndex, type MonsterIndexEntry } from '../data/monsters'
import { findSpellEntry, type SpellIndexEntry } from '../data/spells'
import { fetchShared } from '../lib/characterShare'
import { genderOf, heroImages } from '../lib/forgeImages'
import { useNarrow } from '../lib/useNarrow'
import { movementWithItems } from '../rules/movement'
import { friendshipLimit, friendshipUsed, originLabels } from '../rules/companions'
import { temporaryHitPoints } from '../rules/effects'
import { blankCharacter } from '../lib/roster'
import { formatStrength } from '../rules/exceptionalStrength'
import { classLabel, levelLabel } from '../rules/multiclass'
import { proficiencyInCompendium } from '../rules/proficiencyLookup'
import { editionOf, pspCostText } from '../rules/psionicEditions'
import { psionicMaximum, pspMax, hasPsionics, isPsiWarrior, psionicLevel } from '../rules/psionics'
import { matchRace } from '../rules/raceKit'
import { canonicalClass, finalArmorClass } from '../rules/rules'
import { preparedSpells, sharedCharacter, type SharedPayload } from '../rules/sharedCharacter'
import { weaponAdjustText } from '../rules/weaponAdjust'
import { findWildPower, hasWildTalent } from '../rules/wildTalent'
import type { PlayerCharacter } from '../types/library'
import { attacksPerRound } from '../rules/attacksPerRound'
import { styleLines } from '../rules/fightingStyles'
import { useWeaponBook } from '../lib/useWeaponBook'

// A ficha compartilhada por link (#/s/<código>), sem login (2026-12-04), só
// leitura. Abre na vista "Hero": o herói em destaque e, abaixo, o que ele sabe e
// carrega; magias, poderes e proficiências abrem a descrição. "Full sheet"
// (?view=sheet) mostra a ficha oficial em páginas, com Imprimir / PDF. No
// celular, a vista Hero é a consulta em abas (a mesma do dono, sem o que é dele).

type Loaded = { character: PlayerCharacter; shared: SharedPayload & { portraitURL: string | null } }
type State = { token: string; loaded: Loaded | null; error: string | null; done: boolean }

const abilityKeys = [
  ['STR', 'strength'],
  ['DEX', 'dexterity'],
  ['CON', 'constitution'],
  ['INT', 'intelligence'],
  ['WIS', 'wisdom'],
  ['CHA', 'charisma'],
] as const

// [rótulo, campo, id do modificador na ficha]: o total é o valor menos o modificador.
const saveKeys = [
  ['Paralyzation, Poison, Death', 'paralyzationPoisonDeath', 'ppd'],
  ['Rod, Staff, Wand', 'rodStaffWand', 'rsw'],
  ['Petrification, Polymorph', 'petrificationPolymorph', 'pp'],
  ['Breath Weapon', 'breathWeapon', 'bw'],
  ['Spell', 'spell', 'sp'],
] as const

function Panel({ title, note, wide = false, children }: { title: string; note?: string; wide?: boolean; children: ReactNode }) {
  return (
    <section className={wide ? 'sh-panel sh-panel-wide' : 'sh-panel'}>
      <h3>
        {title}
        {note && <span>{note}</span>}
      </h3>
      {children}
    </section>
  )
}

/** Um nome que abre a descrição; sem correspondência na base, só o nome. */
function Chip({ label, hint, onOpen, spent = false }: { label: string; hint?: string; onOpen?: () => void; spent?: boolean }) {
  const inside = (
    <>
      <b>{label}</b>
      {hint && <span>{hint}</span>}
    </>
  )
  const cls = spent ? 'sh-chip sh-chip-spent' : 'sh-chip'
  return onOpen ? (
    <button type="button" className={cls} onClick={onOpen}>
      {inside}
    </button>
  ) : (
    <span className={cls}>{inside}</span>
  )
}

function Hero({ loaded }: { loaded: Loaded }) {
  const { character: c, shared } = loaded
  const [proficiencies, setProficiencies] = useState<Proficiency[]>([])
  const [powers, setPowers] = useState<PsionicPower[]>([])
  const [spells, setSpells] = useState(() => new Map<string, SpellIndexEntry>())
  const [proficiency, setProficiency] = useState<Proficiency | null>(null)
  const [power, setPower] = useState<PsionicPower | null>(null)
  const [spell, setSpell] = useState<SpellIndexEntry | null>(null)
  const [creature, setCreature] = useState<MonsterIndexEntry | null>(null)
  const companions = c.companions ?? []
  const openCreature = async (id: string) => setCreature((await loadMonsterIndex()).find((m) => m.id === id) ?? null)

  const sheet = c.spellSheets[0]
  const psionicist = hasPsionics(c)
  const wild = hasWildTalent(c.wildTalent) ? c.wildTalent : null

  useEffect(() => {
    void loadData<Proficiency[]>('proficiencies.json').then(setProficiencies)
    if (psionicist || wild) void loadData<PsionicPower[]>('psionic-powers.json').then(setPowers)
  }, [psionicist, wild])

  useEffect(() => {
    const ids = [...(c.wizardSpellbook ?? []).map((s) => s.matchedSpellID), ...(sheet?.slotBoard.slots ?? []).map((s) => s.preparedSpellID)].filter((id): id is string => !!id)
    void Promise.all([...new Set(ids)].map(async (id) => [id, await findSpellEntry(id)] as const)).then((found) =>
      setSpells(new Map(found.filter((f): f is readonly [string, SpellIndexEntry] => !!f[1]))),
    )
  }, [c, sheet])

  const openSpell = (id: string | null | undefined) => {
    const entry = id ? spells.get(id) : undefined
    return entry ? () => setSpell(entry) : undefined
  }

  const race = matchRace(c.race)
  const art = heroImages(race, canonicalClass(c.characterClass), genderOf(c.sex))
  const portrait = shared.portraitURL ? [shared.portraitURL, ...art] : art
  const stamps = [c.race, classLabel(c), `Level ${levelLabel(c)}`, c.alignment, c.kit, c.deity].filter((t): t is string => !!t)
  const weapons = (c.weapons ?? []).filter((w) => w.name)
  const bookRate = useWeaponBook()
  const skills = (c.proficiencies ?? []).filter((p) => p.name)
  const thieving = (c.thievingSkills ?? []).filter((s) => s.skill)
  const prepared = preparedSpells(sheet, (id) => spells.get(id)?.name)
  const book = [...(c.wizardSpellbook ?? [])].sort((a, b) => (a.level ?? 0) - (b.level ?? 0) || a.name.localeCompare(b.name))
  const spheres = Object.entries(c.sphereAccess ?? {})
  const edition = isPsiWarrior(c) ? 'original' : editionOf(c.psionics)
  const psiLevel = psionicLevel(c)
  const pspTotal = psionicist ? pspMax(c.psionics, psionicMaximum(c, psiLevel)) : null
  const known = c.psionics?.powers ?? []
  const modes = isPsiWarrior(c) ? [] : (c.psionics?.defenseModes ?? [])
  const powerOpen = (name: string, set: PsionicPower[] = powers) => {
    const found = findWildPower(name, set)
    return found ? () => setPower(found) : undefined
  }
  // `recorded`: a disciplina gravada na ficha vale sobre a da base (as duas podem divergir).
  const powerHint = (name: string, recorded?: string | null) => {
    const found = findWildPower(name, powers)
    return found ? `${recorded || found.discipline} · ${pspCostText(found, edition) || '—'} PSP` : undefined
  }
  const magicItems = (c.page2MagicItems ?? []).filter((i) => i.name)
  const gear = [...(c.page2Equipment ?? []).map((e) => e.item), ...(c.equipment ?? []).map((e) => e.name)].filter(Boolean)
  const coins = (['platinum', 'gold', 'electrum', 'silver', 'copper'] as const).filter((k) => c.treasure[k]).map((k) => `${c.treasure[k]} ${k[0]}p`)
  const looks = [
    ['Gender', c.sex],
    ['Age', c.age],
    ['Height', c.height],
    ['Weight', c.weight],
    ['Hair', c.hair],
    ['Eyes', c.eyes],
    ['Languages', (c.languages ?? []).filter(Boolean).join(', ')],
    ['Homeland', c.placeOfOrigin ?? ''],
    ['Allies', (c.allies ?? []).filter(Boolean).join(', ')],
  ].filter((x) => x[1])
  const stories = [
    ['Background', c.backgroundHistory],
    ['Personality', c.personality],
  ].filter((x): x is [string, string] => !!x[1])
  const tempHP = temporaryHitPoints(c)
  const nonzero = (v: string | null | undefined) => (v?.trim() ? v : '—')

  return (
    <>
      <div className="sh-top">
        <div className="rv-hero">
          <div className="rv-portrait">
            {/* Sem retrato nem arte (ficha sem gênero, por exemplo): só a silhueta; "Art coming" pareceria defeito a quem recebe o link. */}
            <ForgeImage images={portrait} alt={`Portrait of ${c.name || 'this hero'}`} compact />
          </div>
          <h1 className="rv-banner sh-name">{c.name || 'A nameless hero'}</h1>
          <div className="rv-who">
            {stamps.map((t) => (
              <span key={t}>{t}</span>
            ))}
            {c.status === 'dead' && <span className="sh-dead">Fallen{c.diedOn ? ` · ${new Date(c.diedOn).toLocaleDateString('en-US')}` : ''}</span>}
          </div>
        </div>
        <div className="sh-numbers">
          <div className="rv-stats">
            {(
              [
                [`${c.hitPointsCurrent}/${c.hitPointsMax}`, tempHP > 0 ? `Hit points (+${tempHP} temp)` : 'Hit points'],
                [finalArmorClass(c), 'Armor class'],
                [c.thac0, 'THAC0'],
                [movementWithItems(c).value, 'Movement'],
              ] as const
            ).map(([v, k]) => (
              <div key={k} className="rv-stat">
                <b>{v}</b>
                <span>{k}</span>
              </div>
            ))}
          </div>
          <div className="rv-coins">
            {abilityKeys.map(([label, key]) => (
              <div key={key} className="rv-coin">
                <b>{key === 'strength' ? formatStrength(c.abilities) : c.abilities[key]}</b>
                <span>{label}</span>
              </div>
            ))}
          </div>
          <div className="sh-saves" aria-label="Saving throws">
            {saveKeys.map(([label, key, id]) => (
              <div key={key}>
                <b>{c.saves[key] - (c.saves.modifiers?.[id] ?? 0)}</b>
                <span>{label}</span>
              </div>
            ))}
          </div>
          <p className="sh-xp">{c.experience.toLocaleString('en-US')} XP</p>
        </div>
      </div>

      <div className="sh-grid">
        {weapons.length > 0 && (
          <Panel title="Weapons" wide>
            <table className="sh-table">
              <thead>
                <tr>
                  <th>Weapon</th>
                  <th>#AT</th>
                  <th>Hit adj</th>
                  <th>Dmg adj</th>
                  <th>Damage S-M / L</th>
                  <th>Range</th>
                  <th>Speed</th>
                </tr>
              </thead>
              <tbody>
                {weapons.map((w) => (
                  <tr key={w.id}>
                    <td>
                      {w.name}
                      {w.isSpecialized && <span className="sh-mark"> ★ specialized</span>}
                    </td>
                    <td title={attacksPerRound(c, w, bookRate(w)?.attacksPerRound).why}>{attacksPerRound(c, w, bookRate(w)?.attacksPerRound).text}</td>
                    <td>
                      {weaponAdjustText(c, w).hit}
                      {weaponAdjustText(c, w).extra && <span className="weapon-extra">{weaponAdjustText(c, w).extra}</span>}
                    </td>
                    <td>{weaponAdjustText(c, w).dmg}</td>
                    <td>
                      {nonzero(w.damageSmall)} / {nonzero(w.damageLarge)}
                    </td>
                    <td>{nonzero(w.range)}</td>
                    <td>{nonzero(w.speed)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {styleLines(c).map((line) => (
              <p key={line} className="sh-text">
                {line}
              </p>
            ))}
          </Panel>
        )}

        {companions.length > 0 && (
          <Panel title="Animal companions" note={companions.some((x) => x.origin === 'friendship') ? `Animal Friendship ${friendshipUsed(c)} of ${friendshipLimit(c)} HD` : undefined} wide>
            <table className="sh-table">
              <thead>
                <tr>
                  <th>Companion</th>
                  <th>HP</th>
                  <th>AC</th>
                  <th>THAC0</th>
                  <th>#AT</th>
                  <th>Damage</th>
                  <th>Movement</th>
                </tr>
              </thead>
              <tbody>
                {companions.map((x) => {
                  const name = x.name || x.species || 'Unnamed companion'
                  const about = [x.name && x.species, x.origin && originLabels[x.origin]].filter(Boolean).join(' · ')
                  const tricks = (x.tricks ?? []).filter(Boolean).join(', ')
                  return (
                    <tr key={x.id}>
                      <td>
                        {x.monsterID ? (
                          <button type="button" className="sh-creature" onClick={() => void openCreature(x.monsterID!)}>
                            {name}
                          </button>
                        ) : (
                          name
                        )}
                        {about && <small className="sh-sub">{about}</small>}
                        {tricks && <small className="sh-sub">Tricks: {tricks}</small>}
                      </td>
                      <td>
                        {x.hitPointsCurrent}/{x.hitPointsMax}
                      </td>
                      <td>{x.armorClass ?? '—'}</td>
                      <td>{x.thac0 ?? '—'}</td>
                      <td>{nonzero(x.attacks)}</td>
                      <td>{nonzero(x.damage)}</td>
                      <td>{nonzero(x.movement)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </Panel>
        )}

        {skills.length > 0 && (
          <Panel title="Proficiencies" note="tap to read">
            <div className="sh-chips">
              {skills.map((p, i) => {
                const found = proficiencyInCompendium(p, proficiencies)
                return <Chip key={p.id ?? i} label={p.name!} hint={p.target || undefined} onOpen={found ? () => setProficiency(found) : undefined} />
              })}
            </div>
          </Panel>
        )}

        {thieving.length > 0 && (
          <Panel title="Thieving skills">
            <div className="sh-chips">
              {thieving.map((s) => (
                <Chip key={s.id} label={s.skill} hint={s.value} />
              ))}
            </div>
          </Panel>
        )}

        {prepared.length > 0 && (
          <Panel title="Prepared spells" note={sheet?.title || undefined}>
            {prepared.map((g) => (
              <div key={`${g.caster}-${g.level}`}>
                <p className="sh-label">
                  {g.caster} · level {g.level}
                </p>
                <div className="sh-chips">
                  {g.spells.map((s) => (
                    <Chip
                      key={s.id ?? s.name}
                      label={s.name}
                      hint={[s.total > 1 ? `×${s.total}` : '', s.spent > 0 ? `${s.spent} cast` : ''].filter(Boolean).join(' · ') || undefined}
                      spent={s.spent === s.total}
                      onOpen={openSpell(s.id)}
                    />
                  ))}
                </div>
              </div>
            ))}
          </Panel>
        )}

        {(book.length > 0 || spheres.length > 0) && (
          <Panel title={book.length > 0 ? 'Spellbook' : 'Spheres'}>
            {spheres.length > 0 && (
              <div className="sh-chips">
                {spheres.map(([name, access]) => (
                  <Chip key={name} label={name} hint={String(access)} />
                ))}
              </div>
            )}
            {book.length > 0 && (
              <div className="sh-chips">
                {book.map((s) => (
                  <Chip key={s.id} label={s.name} hint={s.level ? `level ${s.level}` : undefined} onOpen={openSpell(s.matchedSpellID)} />
                ))}
              </div>
            )}
          </Panel>
        )}

        {(psionicist || wild) && (
          <Panel title={psionicist ? 'Psionics' : 'Wild talent'} note={psionicist && pspTotal !== null ? `${Math.max(0, c.psionics?.pspCurrent ?? pspTotal)} of ${pspTotal} PSPs` : wild ? `${Math.max(0, wild.pspCurrent ?? wild.psionicStrengthPoints)} of ${wild.psionicStrengthPoints} PSPs` : undefined}>
            {(c.psionics?.disciplines ?? []).length > 0 && <p className="sh-label">{c.psionics!.disciplines!.join(' · ')}</p>}
            <div className="sh-chips">
              {known.map((k) => (
                <Chip key={k.id} label={k.name} hint={k.enhanced ? '✦ enhanced' : powerHint(k.name, k.discipline)} onOpen={powerOpen(k.name)} />
              ))}
              {modes.map((m) => (
                <Chip key={m} label={m} hint="defense mode" onOpen={powerOpen(m)} />
              ))}
            </div>
            {psionicist && wild && <p className="sh-label">Wild talent</p>}
            {wild && (
              <div className="sh-chips">
                {wild.powers.filter(Boolean).map((name) => (
                  <Chip key={name} label={name} hint={powerHint(name)} onOpen={powerOpen(name)} />
                ))}
              </div>
            )}
          </Panel>
        )}

        {shared.showEquipment && (magicItems.length > 0 || gear.length > 0 || coins.length > 0) && (
          <Panel title="Carried" note={coins.join(' · ') || undefined}>
            {magicItems.length > 0 && (
              <>
                <p className="sh-label">Magic items</p>
                <div className="sh-chips">
                  {magicItems.map((i) => (
                    <Chip key={i.id} label={i.name} hint={i.quantity > 1 ? `×${i.quantity}` : undefined} />
                  ))}
                </div>
              </>
            )}
            {gear.length > 0 && <p className="sh-text">{gear.join(', ')}</p>}
          </Panel>
        )}

        {(looks.length > 0 || stories.length > 0) && (
          <Panel title="Story" wide>
            {looks.length > 0 && (
              <dl className="sh-facts">
                {looks.map(([k, v]) => (
                  <div key={k}>
                    <dt>{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
            )}
            {stories.map(([k, v]) => (
              <div key={k}>
                <p className="sh-label">{k}</p>
                <p className="sh-text">{v}</p>
              </div>
            ))}
          </Panel>
        )}
      </div>

      {proficiency && createPortal(<ProficiencyDetail proficiency={proficiency} onClose={() => setProficiency(null)} />, document.body)}
      {power && createPortal(<PowerDetail power={power} edition={edition} onClose={() => setPower(null)} />, document.body)}
      {spell && createPortal(<SpellDetail entry={spell} onClose={() => setSpell(null)} />, document.body)}
      {creature && createPortal(<MonsterDetail entry={creature} onClose={() => setCreature(null)} />, document.body)}
    </>
  )
}

function SharedFooter({ updatedAt }: { updatedAt?: string }) {
  return (
    <footer className="sh-footer">
      {updatedAt && <p>As of {new Date(updatedAt).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}</p>}
      <Link className="rv-open sh-cta" to="/characters/forge">
        Forge your own hero →
      </Link>
    </footer>
  )
}

export function SharedSheet() {
  const { token = '' } = useParams()
  const [state, setState] = useState<State>({ token, loaded: null, error: null, done: false })
  const [attempt, setAttempt] = useState(0)
  const [params, setParams] = useSearchParams()
  const full = params.get('view') === 'sheet'
  const narrow = useNarrow()

  useEffect(() => {
    let cancelled = false
    void fetchShared(token)
      .then(async (shared) => shared && { shared, character: await currentPsionics(sharedCharacter(shared, blankCharacter(null))) })
      .then(
        (loaded) => {
          if (!cancelled) setState({ token, loaded, error: null, done: true })
        },
        (reason: unknown) => {
          if (!cancelled) setState({ token, loaded: null, error: reason instanceof Error ? reason.message : String(reason), done: true })
        },
      )
    return () => {
      cancelled = true
    }
  }, [token, attempt])

  const current = state.token === token && state.done ? state : null
  const name = current?.loaded?.character.name

  // Ficha por link não é para buscador; o nome do herói vai na aba.
  useEffect(() => {
    const meta = document.createElement('meta')
    meta.name = 'robots'
    meta.content = 'noindex, nofollow'
    document.head.appendChild(meta)
    const title = document.title
    if (name) document.title = `${name} · THAC0berry`
    return () => {
      meta.remove()
      document.title = title
    }
  }, [name])

  if (narrow && !full && current?.loaded) {
    const { character, shared } = current.loaded
    return (
      <QuickView
        character={character}
        sheets={character.spellSheets}
        portraitURL={shared.portraitURL}
        kicker="A hero shared with you"
        paper={{
          label: 'Full sheet',
          open: () => {
            setParams({ view: 'sheet' }, { replace: true })
            window.scrollTo(0, 0)
          },
        }}
        bag={shared.showEquipment}
        footer={<SharedFooter updatedAt={shared.updatedAt} />}
      />
    )
  }

  return (
    <div className="page page-wide">
      <main className="forge-hero sh">
        <div className="rv-bg" aria-hidden="true" />
        <p className="forge-kicker sh-kicker">THAC0berry · A hero shared with you</p>
        {!current && <p className="sh-message">Summoning the hero…</p>}
        {current?.error && (
          <p className="sh-message">
            Could not open this sheet: {current.error}{' '}
            <button
              type="button"
              className="mm-chip"
              onClick={() => {
                setState({ token, loaded: null, error: null, done: false })
                setAttempt((n) => n + 1)
              }}
            >
              Try again
            </button>
          </p>
        )}
        {current && !current.error && !current.loaded && <p className="sh-message">This link is no longer shared, or never was. Ask whoever sent it for a new one.</p>}
        {current?.loaded && (
          <>
            <div className="sh-views" role="group" aria-label="View">
              <button type="button" className={full ? 'sh-view' : 'sh-view sh-view-on'} aria-pressed={!full} onClick={() => setParams({}, { replace: true })}>
                Hero
              </button>
              <button type="button" className={full ? 'sh-view sh-view-on' : 'sh-view'} aria-pressed={full} onClick={() => setParams({ view: 'sheet' }, { replace: true })}>
                Full sheet
              </button>
            </div>
            {full ? (
              <SharedFullSheet character={current.loaded.character} portraitURL={current.loaded.shared.portraitURL} showEquipment={current.loaded.shared.showEquipment} showStory={current.loaded.shared.showStory} />
            ) : (
              <Hero loaded={current.loaded} />
            )}
          </>
        )}
        <SharedFooter updatedAt={current?.loaded?.shared.updatedAt} />
      </main>
    </div>
  )
}
