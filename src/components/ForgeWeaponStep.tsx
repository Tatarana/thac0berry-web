import { useEffect, useRef, useState } from 'react'
import { formattedRange, type Weapon } from '../data/gear'
import { loadAllKits, type Kit } from '../data/kits'
import { loadData } from '../data/load'
import { forgeImage } from '../lib/forgeImages'
import { classGear, fitsFirst, isSpecialtyKit, outsideRuleLine } from '../rules/classGear'
import { weaponProficiencySlots } from '../rules/multiclass'
import { kitWeaponPicks, kitWeaponWarnings } from '../rules/kitRequirements'
import { kitWeaponHints } from '../rules/proficiencyCost'
import { weaponsForSettings } from '../rules/campaignFilter'
import { weaponProficiencyKey, weaponSlotsSpent } from '../rules/rules'
import { cycleStyle, fightingStyles, knownStyles, styleSlots, styleSlotsSpent, styleWarnings } from '../rules/fightingStyles'
import { canSpecializeWeapon, kitSpecialization, kitSpecializationWarning, multiClassSpecializationNote, specializationRule } from '../rules/specialization'
import { toggleSpecialization, weaponFromCompendium } from '../rules/sheetEdits'
import type { PlayerCharacter } from '../types/library'
import { ForgeCarousel, ForgeEmbers, ForgeFooter, ForgeHelpButton, ForgeHelpNote, ForgeSlotSockets } from './ForgeParts'

// Etapa 8 do The Forge: proficiências de arma. Slots pela classe e nível
// (Tabela 34; multiclasse e classe dupla como na ficha; o kit pode trocar a
// tabela). Uma arma é uma proficiência só, qualquer que seja a munição
// (weaponSlotsSpent). Gastar além dos slots só avisa — o mestre decide. A arma
// vai para a ficha do mesmo jeito que pelo seletor dela (weaponFromCompendium).

/** Uma proficiência de arma: as linhas do compêndio da mesma arma (munição, empunhadura) juntas. */
interface WeaponGroup {
  key: string
  label: string
  variants: Weapon[]
  type: string | null
  /** Arma de disparo (arco, besta, funda…): fica na seção de projéteis. */
  missile: boolean
  /** Tem alcance: de disparo ou de arremesso (adaga, lança, machadinha…). */
  ranged: boolean
}

// Os dados não separam "de disparo" de "corpo a corpo que também se arremessa";
// o nome resolve. As de arremesso ficam na seção do seu tipo de dano, com o alcance.
const launcher = /\b(bow|crossbow|sling|blowgun|arquebus)\b/i

/** Seções da etapa (um carrossel cada): armas de disparo primeiro, depois as demais pelo tipo de dano. */
const weaponSections: { id: string; title: string; art: string; test: (g: WeaponGroup) => boolean }[] = [
  { id: 'missile', title: 'Missile weapons · bows, crossbows & slings', art: 'weapons-missile', test: (g) => g.missile },
  { id: 'S', title: 'Slashing', art: 'weapons-slashing', test: (g) => !g.missile && g.type === 'S' },
  { id: 'P', title: 'Piercing', art: 'weapons-piercing', test: (g) => !g.missile && g.type === 'P' },
  { id: 'B', title: 'Bludgeoning', art: 'weapons-bludgeoning', test: (g) => !g.missile && g.type === 'B' },
  { id: 'P/S', title: 'Piercing or slashing', art: 'weapons-piercing-slashing', test: (g) => !g.missile && g.type === 'P/S' },
  { id: 'P/B', title: 'Piercing or bludgeoning', art: 'weapons-piercing-bludgeoning', test: (g) => !g.missile && g.type === 'P/B' },
  { id: 'other', title: 'Other', art: 'weapons-other', test: (g) => !g.missile && !['S', 'P', 'B', 'P/S', 'P/B'].includes(g.type ?? '') },
]

const variantLabel = (w: Weapon) => /\(([^)]*)\)\s*$/.exec(w.name)?.[1] ?? ''

function groupWeapons(weapons: Weapon[]): WeaponGroup[] {
  const map = new Map<string, WeaponGroup>()
  for (const w of weapons) {
    const key = weaponProficiencyKey(w.name)
    const group = map.get(key) ?? { key, label: w.name.replace(/\s*\([^)]*\)\s*$/, ''), variants: [], type: null, missile: false, ranged: false }
    group.variants.push(w)
    // Variante sem tipo impresso (null) não apaga o tipo das outras.
    group.type ??= w.type ?? null
    group.ranged ||= !!w.range
    group.missile ||= !!w.range && launcher.test(w.name)
    map.set(key, group)
  }
  return [...map.values()].sort((a, b) => a.label.localeCompare(b.label))
}

export function ForgeWeaponStep({
  draft,
  mutate,
  settings,
  onBack,
  onNext,
}: {
  draft: PlayerCharacter
  mutate: (fn: (c: PlayerCharacter) => void) => void
  /** Cenários da mesa: armas de cenário (Dark Sun…) só aparecem se o cenário valer. */
  settings?: string[] | null
  onBack: () => void
  onNext: () => void
}) {
  const [help, setHelp] = useState(false)
  const [search, setSearch] = useState('')
  /** Só as armas escolhidas, só as que o kit indica, ou todas. */
  const [only, setOnly] = useState<'chosen' | 'kit' | null>(null)
  const [weapons, setWeapons] = useState<Weapon[] | null>(null)
  const [kit, setKit] = useState<Kit | null>(null)
  // As armas exigidas pelo kit entram uma vez só por kit; se o jogador tirar, não brigamos com ele.
  const seededFor = useRef<string | null>(null)

  useEffect(() => {
    let cancelled = false
    void Promise.all([loadData<Weapon[]>('weapons.json'), loadAllKits()]).then(([arms, kits]) => {
      if (cancelled) return
      setWeapons(arms)
      const chosen = kits.find((k) => k.name === draft.kit) ?? null
      setKit(chosen)
      if (!chosen || seededFor.current === chosen.name) return
      seededFor.current = chosen.name
      const groups = groupWeapons(arms)
      const required = kitWeaponHints(chosen.features.weaponProficiencies, groups.map((g) => g.key), chosen.mechanics.weapons).required
      // Só ao entrar na etapa com a lista de armas ainda vazia.
      mutate((c) => {
        if (c.weapons.length > 0 || required.size === 0) return
        c.weapons = groups.filter((g) => required.has(g.key)).flatMap((g) => g.variants.map((w) => weaponFromCompendium({ ...w, formattedRange: formattedRange(w) })))
      })
    })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft.kit])

  // Slots do kit, quando ele muda a Tabela 34 (classe única).
  const weaponTotal = weaponProficiencySlots(draft, kit?.mechanics.weaponSlots)
  const weaponUsed = weaponSlotsSpent(draft.weapons) + styleSlotsSpent(draft)
  const knownStyleSet = knownStyles(draft)
  const query = search.trim().toLowerCase()

  // Especialização (regra única, a mesma da ficha): src/rules/specialization.ts.
  const canSpecialize = (name: string) => canSpecializeWeapon(draft, name)
  const multiClassNote = specializationRule(draft).multiClassNote
  const multipleSpec = !!specializationRule(draft).multiple
  const specializations = new Set(draft.weapons.filter((w) => w.isSpecialized).map((w) => weaponProficiencyKey(w.name))).size

  // Arma de cenário fora dos cenários da mesa some, menos a que já está na ficha.
  const pickedKeys = new Set(draft.weapons.map((w) => weaponProficiencyKey(w.name)))
  const weaponGroups = groupWeapons(weaponsForSettings(weapons ?? [], settings, (w) => pickedKeys.has(weaponProficiencyKey(w.name))))
  const hints = kitWeaponHints(kit?.features.weaponProficiencies, weaponGroups.map((g) => g.key), kit?.mechanics.weapons)
  // O que o texto do kit diz sobre especializar: marca a arma e avisa (nunca bloqueia).
  const kitSpec = kitSpecialization([kit?.features.weaponProficiencies, kit?.mechanics.weapons?.notes], weaponGroups.map((g) => g.key), kit?.mechanics.weapons?.specialization)
  const specializedKeys = [...new Set(draft.weapons.filter((w) => w.isSpecialized).map((w) => weaponProficiencyKey(w.name)))]
  const kitSpecWarning = kitSpecializationWarning(draft.kit, kitSpec, specializedKeys, (k) => weaponGroups.find((g) => g.key === k)?.label ?? k)
  // A regra da classe não proíbe: o que foge dela vem depois, apagado e com selo.
  const gear = classGear(draft, {
    specialtyPriest: isSpecialtyKit(kit?.classEligibility.allowedClasses),
    kitWeapons: new Set([...hints.required, ...hints.recommended, ...hints.choices.flatMap((g) => [...g])]),
  })
  const fits = (g: WeaponGroup) => gear.weaponFits({ name: g.label, type: g.type })
  const groupIDs = (g: WeaponGroup) => new Set(g.variants.map((v) => v.id))
  const linesOf = (g: WeaponGroup) => draft.weapons.filter((x) => x.matchedWeaponID && groupIDs(g).has(x.matchedWeaponID))

  // Escolher a arma põe na ficha uma linha por variação (cada munição tem o seu dano), custando um slot só.
  const toggleWeapon = (g: WeaponGroup) =>
    mutate((c) => {
      const ids = groupIDs(g)
      const has = c.weapons.some((x) => x.matchedWeaponID && ids.has(x.matchedWeaponID))
      c.weapons = has
        ? c.weapons.filter((x) => !(x.matchedWeaponID && ids.has(x.matchedWeaponID)))
        : [...c.weapons, ...g.variants.map((w) => weaponFromCompendium({ ...w, formattedRange: formattedRange(w) }))]
    })

  const toggleSpec = (g: WeaponGroup) =>
    mutate((c) => {
      const ids = groupIDs(g)
      const on = !c.weapons.some((x) => x.matchedWeaponID && ids.has(x.matchedWeaponID) && x.isSpecialized)
      c.weapons = c.weapons.map((x) => {
        if (!(x.matchedWeaponID && ids.has(x.matchedWeaponID)) || !!x.isSpecialized === on) return x
        const copy = { ...x }
        toggleSpecialization(copy)
        return copy
      })
    })

  const chosen = new Set(draft.weapons.map((w) => weaponProficiencyKey(w.name)).filter((k) => k !== ''))
  const chosenCount = weaponGroups.filter((g) => chosen.has(g.key)).length
  const outside = weaponGroups.filter((g) => chosen.has(g.key) && !fits(g)).map((g) => g.label)
  const picks = kitWeaponPicks(hints, kitSpec.weapons)
  const kitCount = weaponGroups.filter((g) => picks.has(g.key)).length
  const listed = only === 'chosen' ? chosen : only === 'kit' ? picks : null
  const shownWeapons = weaponGroups.filter((g) => (!listed || listed.has(g.key)) && (query === '' || g.label.toLowerCase().includes(query)))
  const filterPill = (id: 'chosen' | 'kit', label: string) => (
    <button type="button" className={only === id ? 'method-pill method-active' : 'method-pill'} aria-pressed={only === id} onClick={() => setOnly(only === id ? null : id)}>
      {label}
    </button>
  )
  // Com a classe restrita, abre com a seção que mais serve a ela; sem restrição, a ordem de sempre.
  const fitCount = (section: (typeof weaponSections)[number]) => weaponGroups.filter((g) => section.test(g) && fits(g)).length
  const sections = weaponGroups.every(fits) ? weaponSections : [...weaponSections].sort((a, b) => fitCount(b) - fitCount(a))

  const kitWarnings = kitWeaponWarnings(
    draft.kit,
    kit?.mechanics.weapons,
    [...chosen],
    weaponGroups.map((g) => g.key),
  )
  const kitChoiceKeys = new Set(hints.choices.flatMap((g) => [...g]))

  // Back / Next no topo e no fim da etapa (o mesmo rodapé).
  const nav = { onBack, onNext, nextLabel: 'Next: Nonweapon Proficiencies →', ready: true }

  return (
    <section className="forge-step forge-hero">
      <ForgeEmbers />
      <ForgeFooter {...nav} top />

      <p className="forge-kicker">The Forge · Step 8</p>
      <h2 className="forge-title">
        Arm Yourself
        <ForgeHelpButton open={help} onToggle={() => setHelp(!help)} />
      </h2>
      <p className="forge-sub">Choose the weapons you trained with. A bow is one proficiency, whatever the arrow.</p>
      {help && (
        <ForgeHelpNote ruleID="phb_ch05_proficiencies">
          Your class and level give the weapon slots (PHB Table 34); some kits change them. One slot buys one weapon — a bow with every kind of
          arrow, a sling with stones and bullets. Fighters may specialize in a weapon for an extra slot (two for a bow); multi-class fighters only if the DM or the kit allows it. Going over
          your slots only warns you.
        </ForgeHelpNote>
      )}

      <div className="rule" aria-hidden="true">
        <span className="rule-gem" />
      </div>

      <div className="slot-pools">
        <ForgeSlotSockets label="Weapon slots" used={weaponUsed} total={weaponTotal} />
      </div>
      {weaponUsed > weaponTotal && <p className="forge-warn-line">! {weaponUsed - weaponTotal} weapon slot(s) over what your class and level give.</p>}
      {specializations > 1 && !multipleSpec && <p className="forge-warn-line">! Only one weapon specialization is allowed at character creation (PHB, Chapter 5).</p>}
      {multiClassNote && <p className="forge-warn-line">! {multiClassSpecializationNote}</p>}
      {kitSpecWarning && <p className="forge-warn-line">! {kitSpecWarning}</p>}
      {kitWarnings.map((line) => (
        <p key={line} className="forge-warn-line">
          ! {line}
        </p>
      ))}
      {outside.length > 0 && <p className="forge-warn-line">{outsideRuleLine(gear, outside)}</p>}
      {gear.weaponNotes.map((note) => (
        <p key={note} className="forge-class-law">
          {note}
        </p>
      ))}
      {kit?.features.weaponProficiencies && (
        <details className="forge-kit-law">
          <summary>What your kit says about weapons</summary>
          <p>{kit.features.weaponProficiencies}</p>
        </details>
      )}
      {hints.required.size > 0 && (
        <p className="forge-panel-note">
          Your kit requires: {weaponGroups.filter((g) => hints.required.has(g.key)).map((g) => g.label).join(', ')}.
        </p>
      )}

      <div className="forge-search">
        <input aria-label="Search weapons" placeholder="Search the armory…" value={search} onChange={(e) => setSearch(e.target.value)} />
        {kitCount > 0 && filterPill('kit', `From your kit (${kitCount})`)}
        {filterPill('chosen', `Chosen (${chosenCount})`)}
      </div>

      {weapons === null && <p className="forge-panel-note">Opening the armory…</p>}
      {weapons !== null && shownWeapons.length === 0 && <p className="forge-panel-note">{only === 'chosen' && query === '' ? 'No weapon chosen yet.' : 'No weapon matches.'}</p>}

      {sections.map((section) => {
        const list = fitsFirst(shownWeapons.filter(section.test), fits)
        if (list.length === 0) return null
        const mine = list.filter((g) => chosen.has(g.key)).length
        return (
          <ForgeCarousel key={section.id} title={section.title} note={mine > 0 ? `${mine} chosen` : `${list.length}`} art={forgeImage(section.art)}>
            {list.map((g) => {
              const lines = linesOf(g)
              const picked = lines.length > 0
              const specialized = lines.some((x) => x.isSpecialized)
              const first = g.variants[0]
              const range = g.ranged ? formattedRange(first) : null
              const off = !fits(g)
              return (
                <div key={g.key} className={`kit-tile${picked ? ' kit-tile-chosen' : ''}${off ? ' kit-tile-outside' : ''}`}>
                  <button type="button" className="kit-tile-hit" aria-pressed={picked} onClick={() => toggleWeapon(g)}>
                    <span className="kit-tile-name">
                      {g.label}
                      {first.source && <span className="weapon-source" title={`Source: ${first.source}`}>{first.source}</span>}
                    </span>
                    <span className="weapon-variants">
                      {g.variants.map((v) => (
                        <span key={v.id} className="adj-pills adj-pills-left">
                          {variantLabel(v) && <span className="weapon-variant-name">{variantLabel(v)}</span>}
                          <span className="adj-pill">
                            S {v.damageSmall ?? '—'} · L {v.damageLarge ?? '—'}
                          </span>
                        </span>
                      ))}
                    </span>
                    <span className="adj-pills adj-pills-left">
                      <span className="adj-pill">speed {first.speedFactor}</span>
                      {range && <span className="adj-pill">{g.missile ? 'range' : 'thrown'} {range}</span>}
                      {g.missile && g.type && <span className="adj-pill">{g.type}</span>}
                      {off && <span className="adj-pill adj-down">Not for {gear.who}</span>}
                      {kitSpec.weapons.has(g.key) && canSpecialize(g.label) && <span className="adj-pill adj-up">kit: specialize</span>}
                      {(hints.required.has(g.key) || kitChoiceKeys.has(g.key)) && <span className="adj-pill adj-down">kit requires</span>}
                      {(hints.forbidden.has(g.key) || (picked && hints.allowed !== null && !hints.allowed.has(g.key))) && <span className="adj-pill adj-down">kit forbids</span>}
                      {hints.recommended.has(g.key) && <span className="adj-pill adj-up">kit suggests</span>}
                    </span>
                  </button>
                  {picked && canSpecialize(g.label) && (
                    <button type="button" className={specialized ? 'kit-tile-about spec-chip spec-chip-on' : 'kit-tile-about spec-chip'} onClick={() => toggleSpec(g)}>
                      {specialized ? '★ specialized' : '☆ specialize'}
                    </button>
                  )}
                </div>
              )
            })}
          </ForgeCarousel>
        )
      })}

      {/* Style Specialization (CFH cap. 4): um slot de arma por estrela; o que foge da classe só avisa. */}
      <p className="forge-panel-label">Fighting Styles · Complete Fighter’s Handbook</p>
      <p className="forge-panel-note">Every class already knows some styles. Spend a weapon slot to specialize in one — tap again for a second star where the style allows it.</p>
      <div className="kit-grid">
        {fightingStyles.map((s) => {
          const slots = styleSlots(draft, s.style)
          const known = knownStyleSet.has(s.style)
          return (
            <div key={s.style} className={`kit-tile${slots > 0 ? ' kit-tile-chosen' : ''}${known ? '' : ' kit-tile-outside'}`}>
              <button type="button" className="kit-tile-hit" aria-pressed={slots > 0} onClick={() => mutate((c) => void (c.styleSpecializations = cycleStyle(c.styleSpecializations, s.style)))}>
                <span className="kit-tile-name">
                  {s.name} Style <span className="style-stars">{'★'.repeat(slots) + '☆'.repeat(s.maxSlots - slots)}</span>
                </span>
                <span className="kit-tile-sub">{s.effect[Math.max(0, slots - 1)]}</span>
                <span className="adj-pills adj-pills-left">
                  <span className="adj-pill">{s.maxSlots > 1 ? '1–2 slots' : '1 slot'}</span>
                  {!known && <span className="adj-pill adj-down">Not for {gear.who}</span>}
                </span>
              </button>
            </div>
          )
        })}
      </div>
      {styleWarnings(draft).map((line) => (
        <p key={line} className="forge-warn-line">
          ! {line}
        </p>
      ))}

      {weaponUsed < weaponTotal && (
        <p className="forge-panel-note">
          {weaponTotal - weaponUsed} weapon slot{weaponTotal - weaponUsed > 1 ? 's' : ''} still open — spend {weaponTotal - weaponUsed > 1 ? 'them' : 'it'} now or save for
          later, if your DM allows.
        </p>
      )}

      <ForgeFooter {...nav} />
    </section>
  )
}
