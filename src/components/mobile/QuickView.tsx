import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { genderOf, heroImages } from '../../lib/forgeImages'
import { itemACParts } from '../../rules/armorClass'
import { abilityEffect, componentSummary, temporaryHitPoints } from '../../rules/effects'
import { classLabel, hasClass, isMultiClass, levelLabel, multiClassThiefArmorRule, rogueClass } from '../../rules/multiclass'
import { matchRace, racialCombatModifiers } from '../../rules/raceKit'
import { hasWildTalent } from '../../rules/wildTalent'
import { backstabMultiplier, canonicalClass, finalArmorClass, rearArmorClass, shieldlessArmorClass, thievingSkillsShown } from '../../rules/rules'
import { scareChecks } from '../../rules/ravenloft'
import type { PlayerCharacter, SpellSheet } from '../../types/library'
import { ForgeImage } from '../ForgeParts'
import { abilityRows, saveRows } from '../sheetRows'
import { MagicTab } from './MagicTab'

// A ficha no celular (2026-12-04): feita para consulta, não para a mesa. Só
// leitura; o que se muda fica na ficha em papel ("Paper"). Vitais sempre no
// topo e as abas embaixo, ao alcance do polegar.

type Tab = 'hero' | 'fight' | 'magic'

const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0')
const filled = (v: string | null | undefined) => (v?.trim() ? v : '—')

/** Há o que mostrar na aba Magic? */
const hasMagic = (c: PlayerCharacter, sheets: SpellSheet[]) =>
  sheets.length > 0 || (c.wizardSpellbook ?? []).length > 0 || Object.keys(c.sphereAccess ?? {}).length > 0 || hasClass(c, 'Psionicist') || hasWildTalent(c.wildTalent)

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="qv-block">
      <h2>{title}</h2>
      {children}
    </section>
  )
}

function Pairs({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="qv-pairs">
      {rows.map(([k, v], i) => (
        <div key={`${k}-${i}`}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  )
}

function HeroTab({ c, portraits }: { c: PlayerCharacter; portraits: string[] }) {
  const [open, setOpen] = useState<string | null>(null)
  const rows = abilityRows(c)
  const details = c.details as unknown as Record<string, string | null | undefined>
  const chosen = rows.find(([name]) => name === open)
  const stamps = [c.race, classLabel(c), `Level ${levelLabel(c)}`, c.alignment, c.kit, c.deity].filter((t): t is string => !!t)
  const scare = scareChecks(c.characterClass, c.level)
  const rogue = rogueClass(c)
  const effects = c.activeEffects ?? []
  return (
    <>
      <div className="rv-hero qv-hero">
        <div className="rv-portrait">
          <ForgeImage images={portraits} alt={`Portrait of ${c.name || 'this hero'}`} compact />
        </div>
        <div className="rv-who">
          {stamps.map((t) => (
            <span key={t}>{t}</span>
          ))}
          {c.status === 'dead' && <span className="sh-dead">Fallen</span>}
        </div>
      </div>

      <Block title="Ability scores">
        <div className="qv-coins">
          {rows.map(([name, score, , ability]) => {
            const changed = abilityEffect(c, ability)
            return (
              <button key={name} type="button" className={`rv-coin qv-coin${open === name ? ' qv-coin-on' : ''}${changed ? ` qv-coin-${changed.tone}` : ''}`} aria-expanded={open === name} onClick={() => setOpen(open === name ? null : name)}>
                <b>{score}</b>
                <span>{name}</span>
              </button>
            )
          })}
        </div>
        {chosen ? <Pairs rows={chosen[2].map(([label, key]) => [label, filled(details[key])])} /> : <p className="qv-hint">Tap a score to see what it gives.</p>}
      </Block>

      <Block title="Saving throws">
        <ul className="qv-list">
          {saveRows.map(([id, label, key]) => {
            const modifier = c.saves.modifiers?.[id] ?? 0
            return (
              <li key={id}>
                <span>
                  {label}
                  {modifier !== 0 && <small>modifier {signed(modifier)}</small>}
                </span>
                <b>{(c.saves[key] as number) - modifier}</b>
              </li>
            )
          })}
          {c.saves.spellResistance && (
            <li>
              <span>Spell resistance</span>
              <b>{c.saves.spellResistance}</b>
            </li>
          )}
        </ul>
        {scare && <Pairs rows={[['Fear', scare.fear], ['Horror', scare.horror], ['Madness', scare.madness]]} />}
      </Block>

      {effects.length > 0 && (
        <Block title="Active effects">
          <ul className="qv-list">
            {effects.map((e) => (
              <li key={e.id}>
                <span>
                  {e.name || 'Unnamed effect'}
                  <small>{[...e.components.map(componentSummary), e.durationLabel].filter(Boolean).join(' · ')}</small>
                </span>
              </li>
            ))}
          </ul>
        </Block>
      )}

      {rogue && (
        <Block title="Thieving skills">
          <Pairs rows={thievingSkillsShown({ ...c, characterClass: rogue.characterClass }, c.thievingSkills).map((s) => [s.skill, filled(s.value)])} />
          {(rogue.characterClass === 'Thief' || rogue.characterClass === 'Ninja') && (
            <p className="qv-hint">
              Backstab at level {rogue.level}: {backstabMultiplier(rogue.level)} damage
            </p>
          )}
          {isMultiClass(c) && <p className="qv-hint">{multiClassThiefArmorRule}</p>}
        </Block>
      )}

      <Block title="Journey">
        <Pairs
          rows={[
            ['Movement', c.movement],
            ['Experience', c.experience.toLocaleString('en-US')],
            ['Next level', filled(c.xpNeededNextLevel)],
            ['Languages', filled((c.languages ?? []).filter(Boolean).join(', '))],
          ]}
        />
      </Block>
    </>
  )
}

function FightTab({ c }: { c: PlayerCharacter }) {
  const [target, setTarget] = useState(10)
  const need = c.thac0TargetOverrides?.[String(target)] || c.thac0 - target
  const weapons = (c.weapons ?? []).filter((w) => w.name)
  const racial = racialCombatModifiers(matchRace(c.race))
  const items = itemACParts(c.page2MagicItems, c).map((p) => ({ label: p.ignored ? `${p.name} (${p.ignored})` : p.name, value: p.ignored ? '—' : signed(-p.bonus) }))
  const typed = (list: PlayerCharacter['toHitModifiers']) => (list ?? []).filter((m) => m.name.trim() || m.note.trim()).map((m) => ({ label: m.name || '—', value: m.note || '—' }))
  const modifiers = [
    ['To hit', [...racial.toHit, ...typed(c.toHitModifiers)]],
    ['Damage', typed(c.damageModifiers)],
    ['Armor Class', [...items, ...racial.ac, ...typed(c.acModifiers)]],
  ] as const
  const step = (by: number) => setTarget((t) => Math.min(10, Math.max(-10, t + by)))
  return (
    <>
      <Block title="To hit">
        <div className="qv-hit">
          <div className="qv-target">
            <span>Target AC</span>
            <div>
              <button type="button" aria-label="Better Armor Class (lower)" disabled={target <= -10} onClick={() => step(-1)}>
                −
              </button>
              <b>{target}</b>
              <button type="button" aria-label="Worse Armor Class (higher)" disabled={target >= 10} onClick={() => step(1)}>
                +
              </button>
            </div>
          </div>
          <div className="qv-need">
            <span>You need</span>
            <b>{need}</b>
          </div>
        </div>
        <p className="qv-hint">Before weapon and situation adjustments. THAC0 {c.thac0}.</p>
      </Block>

      <Block title="Weapons">
        {weapons.length === 0 && <p className="qv-hint">No weapons on the sheet.</p>}
        {weapons.map((w) => (
          <article key={w.id} className="qv-weapon">
            <h3>
              {w.name}
              {w.isSpecialized && <span className="sh-mark"> ★ specialized</span>}
            </h3>
            <Pairs
              rows={[
                ['Attacks', filled(w.attacks)],
                ['Hit / Dmg adj', `${filled(w.thac0)} / ${filled(w.dmgAdj)}`],
                ['Damage S-M / L', `${filled(w.damageSmall)} / ${filled(w.damageLarge)}`],
                ['Speed', filled(w.speed)],
                ['Range', filled(w.range)],
                ['Size · Type', `${filled(w.size)} · ${filled(w.weaponType)}`],
              ]}
            />
          </article>
        ))}
      </Block>

      <Block title="Defense">
        <Pairs
          rows={[
            ['Armor Class', finalArmorClass(c)],
            ['Shieldless', c.combat?.shieldlessAC || shieldlessArmorClass(c)],
            ['Rear', c.combat?.rearAC || rearArmorClass(c)],
            ['Surprised', filled(c.combat?.surprisedAC)],
            ['Worn', filled(c.combat?.typeWorn)],
          ]}
        />
      </Block>

      {modifiers.some(([, list]) => list.length > 0) && (
        <Block title="Modifiers">
          {modifiers.map(
            ([title, list]) =>
              list.length > 0 && (
                <div key={title}>
                  <p className="sh-label">{title}</p>
                  <ul className="qv-list">
                    {list.map((m, i) => (
                      <li key={`${m.label}-${i}`}>
                        <span>{m.label}</span>
                        <b>{m.value}</b>
                      </li>
                    ))}
                  </ul>
                </div>
              ),
          )}
        </Block>
      )}
    </>
  )
}

export function QuickView({
  character: c,
  sheets,
  portraitURL,
  back,
  onPaper,
  onShare,
}: {
  character: PlayerCharacter
  /** As folhas de magia (dias), na ordem das bolinhas. */
  sheets: SpellSheet[]
  portraitURL: string | null
  back: { to: string; label: string }
  /** Abre a ficha em papel (tudo o que esta consulta ainda não mostra, e a edição). */
  onPaper: () => void
  /** Só para o dono. */
  onShare?: () => void
}) {
  const [tab, setTab] = useState<Tab>('hero')
  const art = heroImages(matchRace(c.race), canonicalClass(c.characterClass), genderOf(c.sex))
  const portraits = portraitURL ? [portraitURL, ...art] : art
  const temp = temporaryHitPoints(c)
  const show = (next: Tab) => {
    setTab(next)
    window.scrollTo(0, 0)
  }
  return (
    <main className="qv">
      <header className="qv-top">
        <div className="qv-bar">
          <Link to={back.to}>‹ {back.label}</Link>
          {onShare && (
            <button type="button" onClick={onShare}>
              Share
            </button>
          )}
        </div>
        <h1>{c.name || 'A nameless hero'}</h1>
        <p className="qv-sub">
          {c.race} · {classLabel(c)} {levelLabel(c)}
        </p>
        <div className="qv-vitals">
          <div className="qv-hp">
            <b>
              {c.hitPointsCurrent}
              <i>/{c.hitPointsMax}</i>
            </b>
            <span>Hit points{temp > 0 ? ` (+${temp} temp)` : ''}</span>
          </div>
          <div>
            <b>{finalArmorClass(c)}</b>
            <span>AC</span>
          </div>
          <div>
            <b>{c.thac0}</b>
            <span>THAC0</span>
          </div>
        </div>
      </header>

      <div className="qv-body">
        {tab === 'hero' && <HeroTab c={c} portraits={portraits} />}
        {tab === 'fight' && <FightTab c={c} />}
        {tab === 'magic' && <MagicTab character={c} sheets={sheets} />}
      </div>

      <nav className="qv-tabs" aria-label="Quick view">
        <button type="button" className={tab === 'hero' ? 'qv-tab qv-tab-on' : 'qv-tab'} aria-current={tab === 'hero' ? 'page' : undefined} onClick={() => show('hero')}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="8" r="4" />
            <path d="M4 21c0-4.5 3.6-7.5 8-7.5s8 3 8 7.5" />
          </svg>
          Hero
        </button>
        <button type="button" className={tab === 'fight' ? 'qv-tab qv-tab-on' : 'qv-tab'} aria-current={tab === 'fight' ? 'page' : undefined} onClick={() => show('fight')}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 4l11 11M20 4L9 15M13 17l4-4M7 13l4 4M5 19l3-3M19 19l-3-3" />
          </svg>
          Fight
        </button>
        {hasMagic(c, sheets) && (
          <button type="button" className={tab === 'magic' ? 'qv-tab qv-tab-on' : 'qv-tab'} aria-current={tab === 'magic' ? 'page' : undefined} onClick={() => show('magic')}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM18 16l.8 2.2L21 19l-2.2.8L18 22l-.8-2.2L15 19l2.2-.8z" />
            </svg>
            Magic
          </button>
        )}
        <button type="button" className="qv-tab" onClick={onPaper}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h7" />
          </svg>
          Paper sheet
        </button>
      </nav>
    </main>
  )
}
