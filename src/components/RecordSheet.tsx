import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { acNoticeDone, markACNoticeDone } from '../lib/acNotice'
import { BlankPlay } from '../lib/blankPlay'
import { adjustNumber, inWeaponAdjust, signedAdjust, weaponAdjust } from '../rules/weaponAdjust'
import { createPortal } from 'react-dom'
import type { CharacterClass, EquipmentItem, PlayerCharacter, ProficiencyGrant, SavingThrows } from '../types/library'
import { loadSpellIndex } from '../data/spells'
import { dash } from '../lib/format'
import { normalize } from '../lib/search'
import {
  applyAutomatic,
  changeClass,
  displaySummary,
  dualClassSwitch,
  hasPendingConsequences,
  markConsequencesReviewed,
  pendingConsequences,
  setAbility,
  setExceptionalStrength,
  setLevel,
  setMultiClassLevel,
  setFormerClasses,
  setMultiClasses,
  undoDualClass,
} from '../rules/consequences'
import { backstabMultiplier, canonicalClass, dexDefenseAdjustment, finalArmorClass, hitDieType, rearArmorClass, shieldlessArmorClass, thievingSkillsShown, weaponProficiencyKey, weaponSlotsSpent } from '../rules/rules'
import { loadAllKits } from '../data/kits'
import { weaponsForSettings } from '../rules/campaignFilter'
import { loadModifiers } from '../rules/encumbrance'
import { FEET_PER_SQUARE } from '../rules/combatMovement'
import { useCombatMovement, useLoad } from '../lib/campaignRules'
import { armorBoxFromPieces, itemACBonus, itemACParts, parsedRating, type ItemACPart } from '../rules/armorClass'
import { abilityRows, saveRows } from './sheetRows'
import { RuleLink } from './RuleLink'
import { exceptionalDigits, isExceptionalValue, parseExceptionalStrength, qualifiesForExceptionalStrength, rollExceptionalStrength } from '../rules/exceptionalStrength'
import { classLabel, classLevels, dualClassRestriction, dualProficiencyNote, formerLabel, hitPointsRule, isDualClass, isMultiClass, levelLabel, multiClassRestrictions, multiClassThiefArmorRule, classWarnings, nonweaponProficiencySlots, nonweaponSlotsUsed, proficiencySlotCount, rogueClass, weaponProficiencySlots, type ClassChoice, type KitNonweaponSlots, type KitWeaponSlots } from '../rules/multiclass'
import { MultiClassWindow } from './MultiClass'
import { KitSpellcastingWindow } from './KitSpellcasting'
import { armorOptimizationBonus, darkSunClasses, darkSunWarnings, gladiatorFollowersLevel, isGladiator, unarmedCombatBonus } from '../rules/darkSun'
import { HOMEBREW, homeBrewClasses, isPsiWarriorClass, psiWarriorRuleID, psiWarriorWarnings } from '../rules/psiWarrior'
import { syncClassProficiencies } from '../rules/proficiencyCost'
import { gypsyLore, ravenloftClasses, ravenloftWarnings, scareChecks } from '../rules/ravenloft'
import { kitBonusProficiencies, setKitBonusChoice, unresolvedKitBonusChoices } from '../rules/proficiencyCost'
import { kitProficiencyWarnings, kitWeaponWarnings } from '../rules/kitRequirements'
import type { Kit } from '../data/kits'
import { canSpecializeWeapon, kitSpecialization, kitSpecializationWarning, multiClassSpecializationNote, specializationRule } from '../rules/specialization'
import { loadData } from '../data/load'
import { formattedRange, type Weapon } from '../data/gear'
import type { Proficiency } from '../data/proficiencies'
import { proficiencyInCompendium } from '../rules/proficiencyLookup'
import { ProficiencyDetail } from './ProficiencyDetail'
import { abilityEffect, temporaryHitPoints } from '../rules/effects'
import { clearWounds, proficiencyFromCompendium, recordWound, resetHitPoints, toggleSpecialization, weaponFromCompendium, emptyWeapon } from '../rules/sheetEdits'
import {
  applyRace,
  grantProficiencies,
  matchRace,
  chosenRaceAbility,
  raceAbilityChoice,
  setRaceAbilityChoice,
  raceBonusProficiencies,
  racialCombatModifiers,
  revokeProficiencies,
  usedGrantedProficiencies,
  type RaceCombatModifier,
} from '../rules/raceKit'
import { useConfirm } from '../lib/useConfirm'
import { matchVistaniTribe } from '../rules/vistani'
import { CompendiumPicker } from './CompendiumPicker'
import { KitPicker, RacePicker, VistaniTribePicker } from './RaceKitPickers'
import { PaperModal } from './DetailBits'
import { Cell, HeaderLine, InkInput, InkNumber, InkPicker, SectionTitle } from './SheetBits'
import { SphereRow } from './SphereIcons'
import { TableText } from './TableRef'
import { attacksPerRound } from '../rules/attacksPerRound'
import { useWeaponBook } from '../lib/useWeaponBook'
import { cycleStyle, fightingStyles, knownStyles, singleWeaponAC, styleSlots, styleSlotsSpent, styleWarnings, twoHanderBonus } from '../rules/fightingStyles'

/** Aplica uma mudança na ficha (a página grava sozinha). Ausente = só leitura. */
export type Edit = (mutate: (c: PlayerCharacter) => void) => void

// Página 1 da ficha oficial (OfficialRecordSheet do iPad, a partir do PDF
// MI_ADDCharSheet46): cabeçalho, atributos, jogadas de proteção, combate,
// tabela "Target's AC", modificadores, armas, proficiências e perícias de
// ladrão. Mostra o que está gravado na ficha; as contas de exibição são as
// mesmas do iPad: total do save (base − mod) e a tabela "Target's AC"
// (THAC0 − CA, ou o valor ajustado à mão).
//
// Com `edit`, os campos viram editáveis (W2.5a). Nível, classe e atributos
// passam pelo motor de consequências (W2.5b, src/rules/consequences.ts): o
// dragão do canto vira o sinal verde e abre a lista "What Changes".
// W2.5d1: incluir/remover linhas (armas e proficiências pelo compêndio),
// ferimentos e especialização de arma. Ainda só leitura: kit e raça.

// --- Cabeçalho -------------------------------------------------------------

// As 9 opções do PHB, com a sigla clássica (AlignmentOption do iPad). O campo
// não é texto livre: só uma dessas. Ficha antiga com texto diferente continua
// mostrando o que tem até alguém escolher outra opção.
const alignmentOptions: [string, string][] = [
  ['LG', 'Lawful Good'],
  ['NG', 'Neutral Good'],
  ['CG', 'Chaotic Good'],
  ['LN', 'Lawful Neutral'],
  ['TN', 'True Neutral'],
  ['CN', 'Chaotic Neutral'],
  ['LE', 'Lawful Evil'],
  ['NE', 'Neutral Evil'],
  ['CE', 'Chaotic Evil'],
]

// Decisão do usuário (2026-10-17): as classes de outro livro (Ninja, Psionicist) e as de
// cenário (Anchorite, Gypsy — Domains of Dread) sempre aparecem; não bater com a campanha
// só vira aviso (ravenloftWarnings), nunca some da lista.
const classOptions: CharacterClass[] = ['Fighter', 'Paladin', 'Ranger', 'Mage', 'Cleric', 'Druid', 'Thief', 'Bard', 'Ninja', 'Psionicist', ...ravenloftClasses, ...darkSunClasses, ...homeBrewClasses]

/** "Read Magic" do compêndio (1º círculo arcano), para o grimório do mago novo. */
async function findReadMagic(): Promise<{ id: string; name: string } | null> {
  const index = await loadSpellIndex()
  const entry = index.arcane.find((s) => s.level === 1 && normalize(s.name) === 'read magic')
  return entry ? { id: entry.id, name: entry.name } : null
}

function ClassSelect({
  value,
  onChange,
}: {
  value: CharacterClass
  onChange: (cls: CharacterClass, readMagic: { id: string; name: string } | null) => void
}) {
  const options = classOptions.map((cls) => ({ value: cls, label: cls, ...(isPsiWarriorClass(cls) ? { hint: HOMEBREW } : {}) }))
  if (!classOptions.includes(value)) options.unshift({ value, label: value })
  return (
    <InkPicker
      value={value}
      options={options}
      label="Class"
      onChange={(next) => {
        const cls = next as CharacterClass
        if (cls === value) return
        // O mago novo ganha "Read Magic"; o id vem do compêndio (carregado sob demanda).
        if (cls === 'Mage') void findReadMagic().then((readMagic) => onChange(cls, readMagic))
        else onChange(cls, null)
      }}
    />
  )
}

function AlignmentSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const options = alignmentOptions.map(([abbreviation, name]) => ({ value: name, label: name, hint: abbreviation }))
  if (!alignmentOptions.some(([, name]) => name === value)) options.unshift({ value, label: value || '—', hint: '' })
  return <InkPicker value={value} options={options} label="Alignment" onChange={onChange} />
}

// --- Destaque das consequências -----------------------------------------------------
// Com consequência pendente, os campos que mudariam ganham o destaque verde do
// iPad (PendingConsequenceHighlight); depois de aplicar, os que mudaram piscam
// (changeFlash). A chave é a da regra: 'thac0', 'savingThrows', 'strengthHit'...

const MarkContext = createContext<(key: string) => string>(() => '')

/** Classe CSS de destaque para a regra `key` ('' quando nada a destacar). */
function useMark(key: string) {
  return useContext(MarkContext)(key)
}

function RecordHeader({
  c,
  campaignName,
  campaignSettings,
  edit,
  onClassChanged,
  onApplied,
}: {
  c: PlayerCharacter
  campaignName: string | null
  campaignSettings: string[] | null
  edit?: Edit
  onClassChanged?: (classes: ClassChoice) => void
  onApplied?: (keys: string[]) => void
}) {
  const [pickingRace, setPickingRace] = useState(false)
  const [pickingTribe, setPickingTribe] = useState(false)
  const raceForChoice = matchRace(c.race)
  const raceChoice = raceForChoice ? raceAbilityChoice(raceForChoice) : null
  const raceChoiceAbility = raceForChoice ? chosenRaceAbility(raceForChoice, c.raceAbilityChoice) : null
  const [pickingKit, setPickingKit] = useState(false)
  const { confirm, dialog } = useConfirm()

  /**
   * Proficiências bônus ao trocar kit, raça ou tribo: tira as da origem antiga
   * (perguntando antes pelas já usadas: marcadas ou com notas) e põe as da
   * nova, junto com a mudança, numa gravação só.
   */
  async function regrant(old: ProficiencyGrant | null, next: ProficiencyGrant | null, names: string[] | ((compendium: Proficiency[]) => string[]), change: (x: PlayerCharacter, compendium: Proficiency[]) => void) {
    if (!edit) return
    const compendium = await loadData<Proficiency[]>('proficiencies.json')
    let keep = new Set<string>()
    const used = old ? usedGrantedProficiencies(c, old) : []
    if (old && used.length > 0) {
      const many = used.length > 1
      const remove = await confirm(
        `${used.map((p) => p.name).join(', ')} came from the ${old.name} ${old.kind} and ${many ? 'are' : 'is'} already in use (Chk filled in). Remove ${many ? 'them' : 'it'}? If kept, ${many ? 'they become' : 'it becomes'} a regular proficiency that costs slots.`,
        'Remove',
        'Keep',
      )
      if (!remove) keep = new Set(used.flatMap((p) => (p.id ? [p.id] : [])))
    }
    edit((x) => {
      if (old) revokeProficiencies(x, old, keep, compendium)
      change(x, compendium)
      if (next) grantProficiencies(x, next, typeof names === 'function' ? names(compendium) : names, compendium)
    })
  }
  const kitGrant = (name: string | null | undefined): ProficiencyGrant | null => (name ? { kind: 'kit', name } : null)
  const [kitSpellsOpen, setKitSpellsOpen] = useState(false)
  // true = a aba padrão; 'dual' = abre direto na classe dupla.
  const [multiOpen, setMultiOpen] = useState<boolean | 'dual'>(false)
  const dualRestriction = dualClassRestriction(c)
  const extraClasses = c.multiClasses ?? []
  // Multiclasse e demi-bardo (MC5): todos os avisos de classe e kit.
  // Ravenloft (docs/ravenloft.md): requisitos da classe e campanha sem o cenário.
  const multiWarnings = [...classWarnings(c), ...ravenloftWarnings(c, campaignSettings), ...darkSunWarnings(c, campaignSettings), ...psiWarriorWarnings(c)]
  return (
    <header className="rec-header">
      {dialog}
      <div className="rec-header-fields">
        <HeaderLine
          label="Character"
          edit={edit && { value: c.name, onChange: (v) => edit((x) => void (x.name = v)), className: 'rec-name' }}
        >
          <span className="rec-name">{c.name || 'Unnamed Character'}</span>
        </HeaderLine>
        <div className="rec-header-row">
          {edit ? (
            <div className="rec-header-line">
              <span className="rec-header-inline">
                <ClassSelect
                  value={c.characterClass}
                  onChange={(cls, readMagic) => {
                    // A troca de classe tira o kit (changeClass); as bônus dele saem junto.
                    void regrant(kitGrant(c.kit), null, [], (x, compendium) => {
                      changeClass(x, cls, readMagic)
                      // O Psi Warrior ganha Psionic Detection de graça; ao sair da classe, ela sai.
                      syncClassProficiencies(x, cls, compendium)
                    }).then(() =>
                      onClassChanged?.({ characterClass: cls, level: c.level, multiClasses: c.multiClasses, formerClasses: c.formerClasses }),
                    )
                  }}
                />
                {/* Classe dupla (MC4): as anteriores; o clique abre a janela na aba Dual-class. */}
                {isDualClass(c) && (
                  <button className="mc-former" title="Dual-class" onClick={() => setMultiOpen('dual')}>
                    · {formerLabel(c)}
                  </button>
                )}
                {/* Multiclasse: as outras classes; o "+" abre a janela (MC2). */}
                {extraClasses.map((k) => (
                  <span key={k.characterClass} className="rec-value mc-extra">
                    /{canonicalClass(k.characterClass)}
                  </span>
                ))}
                <button
                  className={extraClasses.length || isDualClass(c) ? 'mc-add mc-add-on' : 'mc-add'}
                  title="Multi-class / Dual-class"
                  aria-label="Multi-class / Dual-class"
                  onClick={() => setMultiOpen(true)}
                >
                  {extraClasses.length || isDualClass(c) ? '✎' : '+'}
                </button>
                <span className="rec-soft"> / </span>
                <button className="ink-picker-button" aria-label="Kit" onClick={() => setPickingKit(true)}>
                  <span className="rec-value">{c.kit || 'None'}</span>
                  <span className="ink-picker-caret" aria-hidden="true">▾</span>
                </button>
                {/* Conjuração vinda de um kit (ajuste 6): grimório e folhas sem ser mago/sacerdote. */}
                <button
                  className={c.kitSpellcasting ? 'mc-add mc-add-on kit-spells' : 'mc-add kit-spells'}
                  title="Spellcasting from a kit"
                  aria-label="Spellcasting from a kit"
                  onClick={() => setKitSpellsOpen(true)}
                >
                  ✦
                </button>
              </span>
              <span className="rec-cell-label">Class / Kit</span>
            </div>
          ) : (
            <HeaderLine label="Class / Kit">
              {isMultiClass(c) ? classLabel(c) : c.characterClass}
              {isDualClass(c) ? ` · ${formerLabel(c)}` : ''}
              {c.kit ? ` / ${c.kit}` : ''}
            </HeaderLine>
          )}
          {edit ? (
            <div className="rec-header-line">
              <span className={extraClasses.length ? 'rec-header-inline mc-levels' : 'rec-header-inline'}>
                <InkNumber value={c.level} min={0} max={30} label="Level" onChange={(v) => edit((x) => setLevel(x, v))} />
                {extraClasses.map((k, index) => (
                  <span key={k.characterClass} className="mc-level">
                    <span className="rec-soft">/</span>
                    <InkNumber
                      value={k.level}
                      min={1}
                      max={30}
                      label={`${canonicalClass(k.characterClass)} level`}
                      onChange={(v) => edit((x) => setMultiClassLevel(x, index, v))}
                    />
                  </span>
                ))}
              </span>
              <span className="rec-cell-label">Level</span>
            </div>
          ) : (
            <HeaderLine label="Level">{isMultiClass(c) ? levelLabel(c) : c.level}</HeaderLine>
          )}
        </div>
        {multiWarnings.length > 0 && (
          <p className="mc-warning-line" title={multiWarnings.join('\n')}>
            ⚠ <TableText>{multiWarnings[0]}</TableText>
            {multiWarnings.length > 1 ? ` (+${multiWarnings.length - 1} more)` : ''}
          </p>
        )}
        {dualRestriction && (
          <p className="mc-dual-line">
            Former class abilities restricted until {dualRestriction.characterClass} {dualRestriction.untilLevel} (PHB, Chapter 3)
          </p>
        )}
        {multiOpen && edit && (
          <MultiClassWindow
            c={c}
            initialTab={multiOpen === 'dual' ? 'dual' : undefined}
            onChange={(list) => {
              edit((x) => setMultiClasses(x, list))
              onClassChanged?.({ characterClass: c.characterClass, level: c.level, multiClasses: list, formerClasses: c.formerClasses })
            }}
            onDrain={(index, former) =>
              edit((x) => {
                // Classe dupla (MC4b): a classe anterior perde o nível na lista dela.
                if (former) setFormerClasses(x, (x.formerClasses ?? []).map((k, i) => (i === index ? { ...k, level: k.level - 1 } : k)))
                else if (index < 0) setLevel(x, x.level - 1)
                else setMultiClassLevel(x, index, (x.multiClasses ?? [])[index].level - 1)
              })
            }
            onDualSwitch={(next) => {
              const former = [...(c.formerClasses ?? []), { characterClass: c.characterClass, level: c.level }]
              const run = (readMagic: { id: string; name: string } | null) => {
                edit((x) => dualClassSwitch(x, next, readMagic))
                onClassChanged?.({ characterClass: next, level: 1, multiClasses: c.multiClasses, formerClasses: former })
              }
              if (next === 'Mage') void findReadMagic().then(run)
              else run(null)
            }}
            onUndoDual={() => edit((x) => undoDualClass(x))}
            onFormerChange={(list) => {
              edit((x) => setFormerClasses(x, list))
              onClassChanged?.({ characterClass: c.characterClass, level: c.level, multiClasses: c.multiClasses, formerClasses: list })
            }}
            onClose={() => setMultiOpen(false)}
          />
        )}
        {Object.keys(c.sphereAccess ?? {}).length > 0 && (
          <HeaderLine label="Spheres">
            <SphereRow access={c.sphereAccess ?? {}} />
          </HeaderLine>
        )}
        <div className="rec-header-row">
          {edit ? (
            <div className="rec-header-line">
              <span className="rec-header-inline">
                <button className="ink-picker-button" aria-label="Race" onClick={() => setPickingRace(true)}>
                  <span className="rec-value">{c.race || '—'}</span>
                  <span className="ink-picker-caret" aria-hidden="true">▾</span>
                </button>
                {/* Ajuste à escolha da raça (Stout Halfling: +1 DEX ou CON): troca na hora. */}
                {raceChoice && (
                  <span className="rec-race-choice" role="group" aria-label="Racial ability bonus">
                    <span className="rec-soft">
                      {' '}
                      / {raceChoice.modifier > 0 ? '+' : '−'}
                      {Math.abs(raceChoice.modifier)}
                    </span>
                    {raceChoice.options.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        className={raceChoiceAbility === opt ? 'rec-race-choice-option rec-race-choice-on' : 'rec-race-choice-option'}
                        aria-pressed={raceChoiceAbility === opt}
                        title={`Racial bonus to ${opt}`}
                        onClick={() => edit((x) => setRaceAbilityChoice(x, opt))}
                      >
                        {opt.slice(0, 3).toUpperCase()}
                      </button>
                    ))}
                  </span>
                )}
                {/* Tribo de Vistani (Domains of Dread, Tabela 68): só faz sentido com Half-Vistani. */}
                {c.race === 'Half-Vistani' && (
                  <>
                    <span className="rec-soft"> / </span>
                    <button className="ink-picker-button" aria-label="Vistani tribe" onClick={() => setPickingTribe(true)}>
                      <span className="rec-value">{matchVistaniTribe(c.vistaniTribe)?.name ?? 'Tribe'}</span>
                      <span className="ink-picker-caret" aria-hidden="true">▾</span>
                    </button>
                  </>
                )}
              </span>
              <span className="rec-cell-label">Race</span>
            </div>
          ) : (
            <HeaderLine label="Race">
              {dash(c.race)}
              {raceChoice && raceChoiceAbility && ` · ${raceChoice.modifier > 0 ? '+' : '−'}${Math.abs(raceChoice.modifier)} ${raceChoiceAbility.slice(0, 3).toUpperCase()}`}
              {c.race === 'Half-Vistani' && matchVistaniTribe(c.vistaniTribe) && ` · ${matchVistaniTribe(c.vistaniTribe)!.name}`}
            </HeaderLine>
          )}
          {pickingRace && edit && (
            <RacePicker
              character={c}
              campaignSettings={campaignSettings}
              onChoose={(race) => {
                setPickingRace(false)
                // Bônus da raça (ex.: Endurance do anão): saem as da raça anterior, entram as da nova.
                void regrant(c.race ? { kind: 'race', name: c.race } : null, { kind: 'race', name: race }, raceBonusProficiencies(race), (x) => applyRace(x, race))
              }}
              onClose={() => setPickingRace(false)}
            />
          )}
          {pickingTribe && edit && (
            <VistaniTribePicker
              character={c}
              onChoose={(tribe) => {
                setPickingTribe(false)
                void regrant(c.vistaniTribe ? { kind: 'tribe', name: c.vistaniTribe } : null, { kind: 'tribe', name: tribe.id }, tribe.freeProficiencies, (x) => {
                  x.vistaniTribe = tribe.id
                  // Como ao trocar de raça (raceKit.ts): não desfaz o texto da tribo anterior, só acrescenta.
                  if (!x.racialAbilities?.includes(tribe.text)) x.racialAbilities = `${x.racialAbilities ? `${x.racialAbilities} ` : ''}${tribe.text}`
                })
              }}
              onClose={() => setPickingTribe(false)}
            />
          )}
          {kitSpellsOpen && edit && (
            <KitSpellcastingWindow
              c={c}
              onChange={(next) => {
                edit((x) => void (x.kitSpellcasting = next))
                onClassChanged?.({ characterClass: c.characterClass, level: c.level, multiClasses: c.multiClasses, formerClasses: c.formerClasses, kitSpellcasting: next })
              }}
              onClose={() => setKitSpellsOpen(false)}
            />
          )}
          {pickingKit && edit && (
            <KitPicker
              character={c}
              campaignSettings={campaignSettings}
              onChoose={(kit) => {
                setPickingKit(false)
                // Mesmo kit de novo: nada muda (regravar tiraria as escolhas grátis já feitas).
                if ((kit?.name ?? null) === (c.kit ?? null)) return
                // A1: as bônus do kit anterior saem e as do novo entram (casadas com o compêndio, 0 slots).
                void regrant(kitGrant(c.kit), kitGrant(kit?.name), kitBonusProficiencies(kit), (x) => void (x.kit = kit?.name ?? null))
              }}
              onClose={() => setPickingKit(false)}
            />
          )}
          {edit ? (
            <div className="rec-header-line">
              <AlignmentSelect value={c.alignment} onChange={(v) => edit((x) => void (x.alignment = v))} />
              <span className="rec-cell-label">Alignment</span>
            </div>
          ) : (
            <HeaderLine label="Alignment">{dash(c.alignment)}</HeaderLine>
          )}
        </div>
        <div className="rec-header-row">
          <HeaderLine label="Patron Deity / Religion" edit={edit && { value: c.deity, onChange: (v) => edit((x) => void (x.deity = v)) }}>
            {dash(c.deity)}
          </HeaderLine>
          <HeaderLine
            label="Place of Origin"
            edit={edit && { value: c.placeOfOrigin, onChange: (v) => edit((x) => void (x.placeOfOrigin = v === '' ? null : v)) }}
          >
            {dash(c.placeOfOrigin)}
          </HeaderLine>
        </div>
      </div>
      <div className="rec-header-brand">
        <span>Advanced Dungeons &amp; Dragons</span>
        <span>2nd Edition</span>
        <span className="rec-brand-big">Player Character Record</span>
        <span className="rec-brand-meta">
          {c.playerName ? `Player: ${c.playerName}` : ''}
          {campaignName ? `${c.playerName ? ' · ' : ''}${campaignName}` : ''}
        </span>
        {c.status !== 'alive' && <span className="rec-status">{c.status === 'dead' ? 'Dead' : 'Archived'}</span>}
        {/* O dragão do canto (record_badge do iPad); com consequência pendente,
            dá lugar ao sinal verde, no mesmo lugar e tamanho. */}
        {edit && hasPendingConsequences(c) ? (
          <ConsequenceSignal c={c} edit={edit} onApplied={onApplied ?? (() => {})} />
        ) : (
          <img className="rec-badge" src={`${import.meta.env.BASE_URL}images/record_badge.png`} alt="" />
        )}
      </div>
    </header>
  )
}

// --- Consequências (ConsequenceSignalBadge / ConsequencePreviewSheet do iPad) ---

function ConsequenceSignal({ c, edit, onApplied }: { c: PlayerCharacter; edit: Edit; onApplied: (keys: string[]) => void }) {
  const [open, setOpen] = useState(false)
  const items = pendingConsequences(c)
  const hasAuto = items.some((i) => i.kind === 'autoApplicable')
  // Fechar sem nada a aplicar dá a revisão por feita; com algo a aplicar, o sinal continua.
  const close = () => {
    if (!hasAuto) edit((x) => markConsequencesReviewed(x))
    setOpen(false)
  }
  return (
    <>
      <button className="consequence-signal" title="Pending consequences — review" aria-label="Pending consequences — review" onClick={() => setOpen(true)}>
        <img src={`${import.meta.env.BASE_URL}images/icon_consequence_signal.png`} alt="" />
      </button>
      {/* No body, fora do cabeçalho da ficha (que é todo em caixa alta). */}
      {open &&
        createPortal(
        <PaperModal
          title="What Changes"
          subtitle={`${c.name || 'This character'} — level ${isMultiClass(c) ? levelLabel(c) : c.level}, ${isMultiClass(c) ? classLabel(c) : c.characterClass}`}
          onClose={close}
        >
          {items.length === 0 ? (
            <p className="paper-soft">No tracked rule changed value for this edit.</p>
          ) : (
            <ul className="consequence-list">
              {items.map((item) => (
                <li key={item.id}>
                  <div className="consequence-head">
                    <span>
                      <TableText book="PHB">{item.label}</TableText>
                    </span>
                    {item.kind === 'alreadyAutomatic' && <span className="consequence-auto">auto-updates</span>}
                  </div>
                  <div className="consequence-values">
                    <span className="rec-value">{displaySummary(item.oldValue)}</span>
                    <span aria-label="becomes">→</span>
                    <span className="rec-value consequence-new">{displaySummary(item.newValue)}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <div className="btn-row consequence-actions">
            {hasAuto && (
              <button
                className="consequence-apply"
                onClick={() => {
                  onApplied(items.filter((i) => i.kind === 'autoApplicable').map((i) => i.id))
                  edit((x) => {
                    applyAutomatic(pendingConsequences(x), x)
                    markConsequencesReviewed(x)
                  })
                  setOpen(false)
                }}
              >
                Apply automatic changes
              </button>
            )}
          </div>
        </PaperModal>,
          document.body,
        )}
    </>
  )
}

// --- Atributos -------------------------------------------------------------

/** Célula de detalhe de atributo com o destaque da regra correspondente. */
function MarkedCell({ rule, ...props }: { rule: string; label: string; value: string; onChange?: (text: string) => void }) {
  return <Cell {...props} className={useMark(rule)} />
}

/**
 * "/xx" da Força excepcional, ao lado do 18: os dois dígitos do d100 ("00" =
 * 100), com um botão que rola. O texto só vira valor ao sair do campo; vazio apaga.
 */
function ExceptionalStrengthField({ value, onChange }: { value: number | null; onChange: (value: number | null) => void }) {
  const [text, setText] = useState<string | null>(null)
  const commit = () => {
    if (text === null) return
    const trimmed = text.trim()
    if (trimmed === '') onChange(null)
    else {
      const parsed = parseExceptionalStrength(trimmed)
      // Fora da faixa: volta ao que estava.
      if (parsed !== null) onChange(parsed)
    }
    setText(null)
  }
  return (
    <span className="rec-ability-exc" title="Exceptional Strength: percentile roll (00 = 100)">
      <span aria-hidden="true">/</span>
      <input
        className="ink-input ink-number"
        inputMode="numeric"
        maxLength={3}
        placeholder="xx"
        aria-label="Exceptional Strength percentile"
        value={text ?? (value === null ? '' : exceptionalDigits(value))}
        onFocus={(event) => event.currentTarget.select()}
        onChange={(event) => setText(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
      />
      <button type="button" className="rec-exc-roll" aria-label="Roll d100 for Exceptional Strength" title="Roll d100" onClick={() => onChange(rollExceptionalStrength())}>
        d%
      </button>
    </span>
  )
}

function AbilityScores({ c, edit }: { c: PlayerCharacter; edit?: Edit }) {
  const d = c.details as unknown as Record<string, string | null | undefined>
  const rows = abilityRows(c)
  return (
    <section className="rec-section rec-abilities">
      <SectionTitle>Ability Scores</SectionTitle>
      <div className="rec-box">
        {rows.map(([name, score, cells, ability]) => {
          // Mudado por efeito ativo: verde se subiu, vermelho se desceu, enquanto durar.
          const changed = abilityEffect(c, ability)
          const tone = changed ? ` effect-${changed.tone}` : ''
          const hint = changed ? `${changed.tone === 'up' ? 'Raised' : 'Lowered'} by ${changed.effect} (normally ${changed.normal})` : undefined
          return (
          <div key={name} className="rec-ability-row">
            <span className="rec-ability-name">{name}</span>
            {edit ? (
              <span className={`rec-ability-score${tone}`} title={hint}>
                <InkNumber value={c.abilities[ability]} min={1} max={25} label={name} onChange={(v) => edit((x) => setAbility(x, ability, v))} />
              </span>
            ) : (
              <span className={`rec-ability-score rec-value${tone}${String(score).includes('/') ? ' rec-ability-score-wide' : ''}`} title={hint}>{score}</span>
            )}
            {edit && ability === 'strength' && (qualifiesForExceptionalStrength(c) || isExceptionalValue(c.abilities.exceptionalStrength)) && c.abilities.strength === 18 && (
              <ExceptionalStrengthField value={c.abilities.exceptionalStrength ?? null} onChange={(v) => edit((x) => setExceptionalStrength(x, v))} />
            )}
            <div className="rec-ability-cells">
              {cells.map(([label, key]) =>
                edit ? (
                  <MarkedCell
                    key={label}
                    rule={key}
                    label={label}
                    value={d[key] ?? ''}
                    onChange={(v) => edit((x) => void ((x.details as unknown as Record<string, string>)[key] = v))}
                  />
                ) : (
                  <MarkedCell key={label} rule={key} label={label} value={dash(d[key])} />
                ),
              )}
            </div>
          </div>
          )
        })}
      </div>
    </section>
  )
}

// --- Jogadas de proteção ---------------------------------------------------

/** SavingThrows.setModifier do iPad: 0 apaga a entrada; sem entradas, `modifiers` some. */
function setSaveModifier(saves: SavingThrows, id: string, value: number) {
  const next = { ...(saves.modifiers ?? {}) }
  if (value === 0) delete next[id]
  else next[id] = value
  saves.modifiers = Object.keys(next).length === 0 ? null : next
}

function SavingThrowsBlock({ c, edit }: { c: PlayerCharacter; edit?: Edit }) {
  const mark = useMark('savingThrows')
  return (
    <section className={`rec-section rec-saves ${mark}`}>
      <SectionTitle>Saving Throws</SectionTitle>
      <table className="rec-table">
        <thead>
          <tr>
            <th />
            <th>Start</th>
            <th>Mod</th>
            <th>Total</th>
          </tr>
        </thead>
        <tbody>
          {saveRows.map(([id, label, key]) => {
            const base = c.saves[key] as number
            const mod = c.saves.modifiers?.[id] ?? 0
            return (
              <tr key={id}>
                <td className="rec-row-label">{label}</td>
                <td className="rec-value">
                  {edit ? (
                    <InkNumber value={base} min={1} max={20} label={`${label} start`} onChange={(v) => edit((x) => void ((x.saves as unknown as Record<string, number>)[key] = v))} />
                  ) : (
                    base
                  )}
                </td>
                <td className="rec-value">
                  {edit ? (
                    <InkNumber
                      value={mod}
                      min={-20}
                      max={20}
                      label={`${label} modifier`}
                      onChange={(v) => edit((x) => setSaveModifier(x.saves, id, v))}
                    />
                  ) : mod === 0 ? (
                    '0'
                  ) : (
                    mod
                  )}
                </td>
                <td className="rec-value rec-strong">{base - mod}</td>
              </tr>
            )
          })}
          <tr>
            <td className="rec-row-label">Spell Resistance</td>
            <td className="rec-value" colSpan={3}>
              {edit ? (
                <InkInput
                  value={c.saves.spellResistance}
                  label="Spell Resistance"
                  onChange={(v) => edit((x) => void (x.saves.spellResistance = v === '' ? null : v))}
                />
              ) : (
                dash(c.saves.spellResistance)
              )}
            </td>
          </tr>
        </tbody>
      </table>
      <ScareChecksTable c={c} />
      <GladiatorTable c={c} />
      <PsiWarriorTable c={c} />
    </section>
  )
}

/** Habilidades do Gladiator (Dark Sun: DSC e Complete Gladiator's Handbook), pelo nível. */
function GladiatorTable({ c }: { c: PlayerCharacter }) {
  if (!isGladiator(c)) return null
  const optimization = armorOptimizationBonus(c.level)
  return (
    <table className="rec-table rec-scare">
      <thead>
        <tr>
          <th className="rec-row-label">
            Gladiator abilities <RuleLink ruleID="dsc_ch02_gladiator" />
          </th>
          <th>Level {c.level}</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td className="rec-row-label" title="+1 AC for every five levels, only while wearing armor (not armor spells or rings of protection)">
            Armor optimization
          </td>
          <td className="rec-value rec-strong">{optimization > 0 ? `+${optimization} AC (armored)` : 'from 5th level'}</td>
        </tr>
        <tr>
          <td className="rec-row-label" title="Plus or minus on punching and wrestling attack rolls; the player decides after rolling">
            Unarmed combat
          </td>
          <td className="rec-value rec-strong">±{unarmedCombatBonus}</td>
        </tr>
        <tr>
          <td className="rec-row-label" title="Automatically proficient in every weapon; may specialize in any number of them">
            Weapons
          </td>
          <td className="rec-value rec-strong">all proficient</td>
        </tr>
        <tr>
          <td className="rec-row-label">Followers</td>
          <td className="rec-value rec-strong">{c.level >= gladiatorFollowersLevel ? 'gladiators arrive' : `from level ${gladiatorFollowersLevel}`}</td>
        </tr>
      </tbody>
    </table>
  )
}

/** Benefícios e limites do Psi Warrior (HomeBrew). */
function PsiWarriorTable({ c }: { c: PlayerCharacter }) {
  if (!isPsiWarriorClass(c.characterClass)) return null
  const rows: [string, string, string][] = [
    ['Mental resistance', '+1 on saves', 'On saving throws against mental and psionic attacks and charm effects; not added to the table above'],
    ['Armor', 'up to studded leather', 'Shields allowed, hide armor not. In heavier armor: no access to PSPs for that day'],
    ['Hit points', c.level >= 10 ? '+3 per level' : 'd8 up to 9th level', 'From the 10th level on, 3 hit points per level with no die and no Constitution bonus'],
  ]
  return (
    <table className="rec-table rec-scare">
      <thead>
        <tr>
          <th className="rec-row-label">
            Psi warrior (HomeBrew) <RuleLink ruleID={psiWarriorRuleID} />
          </th>
          <th>Level {c.level}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(([label, value, title]) => (
          <tr key={label}>
            <td className="rec-row-label" title={title}>
              {label}
            </td>
            <td className="rec-value rec-strong">{value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** Fear, Horror and Madness Checks das classes de Ravenloft (Domains of Dread), pelo nível. */
function ScareChecksTable({ c }: { c: PlayerCharacter }) {
  const checks = scareChecks(c.characterClass, c.level)
  if (!checks) return null
  return (
    <table className="rec-table rec-scare">
      <thead>
        <tr>
          <th className="rec-row-label">
            Ravenloft checks <RuleLink ruleID="dod_ch00_fear_horror_and_madness_checks" />
          </th>
          <th>Fear</th>
          <th>Horror</th>
          <th>Madness</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td className="rec-row-label">Level {c.level}</td>
          <td className="rec-value rec-strong">{checks.fear}</td>
          <td className="rec-value rec-strong">{checks.horror}</td>
          <td className="rec-value rec-strong">{checks.madness}</td>
        </tr>
        {canonicalClass(c.characterClass) === 'Gypsy' && (
          <tr>
            <td className="rec-row-label" title="Chance to know a little about a domain, person, place or object (Domains of Dread)">
              Gypsy Lore
            </td>
            <td className="rec-value rec-strong" colSpan={3}>
              {gypsyLore(c.level)}%
            </td>
          </tr>
        )}
      </tbody>
    </table>
  )
}

// --- Combate ---------------------------------------------------------------

const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0')

/**
 * Ajuste 7 (2026-10-10): a caixa ARMOR passou a ser só a CA da armadura, e a
 * ficha soma a DEX. Ficha que já tinha a DEX somada contaria duas vezes: o
 * aviso aparece uma vez por personagem (neste aparelho) até o jogador responder.
 * Personagem criado aqui já nasce com o aviso respondido (lib/acNotice).
 */
function ArmorClassNotice({ c, dexAC, edit }: { c: PlayerCharacter; dexAC: number; edit: Edit }) {
  const [done, setDone] = useState(() => acNoticeDone(c.id))
  if (done) return null
  const dismiss = () => {
    markACNoticeDone(c.id)
    setDone(true)
  }
  const armorOnly = c.armorClass - dexAC
  return (
    <div className="ac-notice" role="note">
      <p>
        Armor Class now adds your Dexterity ({signed(dexAC)}): the box under the shield is your armor only. If the number you had
        typed already included Dexterity, it would count twice.
      </p>
      <div className="slot-actions ac-notice-actions">
        <button
          className="paper-link"
          onClick={() => {
            edit((x) => void (x.armorClass = armorOnly))
            dismiss()
          }}
        >
          It already included Dexterity — set Armor to {armorOnly}
        </button>
        <button className="paper-link" onClick={dismiss}>
          It was armor only — keep {c.armorClass}
        </button>
      </div>
    </div>
  )
}

/** O racional da CA (o "?" do escudo): armadura, DEX e cada item mágico, com o que não conta e por quê. */
function ACRationale({ c, dexAC, parts }: { c: PlayerCharacter; dexAC: number; parts: ItemACPart[] }) {
  const pieces = armorBoxFromPieces(c)
  const armorRating = parsedRating(c.armorRating)
  const shieldRating = parsedRating(c.shieldRating)
  return (
    <>
      {c.combat?.typeWorn && <p className="rec-soft">Worn: {c.combat.typeWorn}</p>}
      <p>In AD&amp;D 2e a lower Armor Class is better. The sheet starts from your armor and subtracts the bonuses:</p>
      <table className="rec-table ac-rationale">
        <tbody>
          {pieces == null ? (
            <tr>
              <td className="rec-left">Armor (the box under the shield: armor, shield, effects)</td>
              <td className="rec-value">{c.armorClass}</td>
            </tr>
          ) : (
            <>
              <tr>
                <td className="rec-left">
                  Armor <span className="rec-soft">({armorRating == null ? 'none: base AC 10' : 'page 2'})</span>
                </td>
                <td className="rec-value">{armorRating ?? 10}</td>
              </tr>
              {shieldRating != null && (
                <tr>
                  <td className="rec-left">
                    Shield <span className="rec-soft">(page 2)</span>
                  </td>
                  <td className="rec-value">{signed(shieldRating)}</td>
                </tr>
              )}
              {c.armorClass !== pieces && (
                <tr>
                  <td className="rec-left">Typed over the Armor box (effects, house rules)</td>
                  <td className="rec-value">{signed(c.armorClass - pieces)}</td>
                </tr>
              )}
            </>
          )}
          <tr>
            <td className="rec-left">Dexterity defensive adjustment</td>
            <td className="rec-value">{signed(dexAC)}</td>
          </tr>
          {parts.map((p) => (
            <tr key={p.id}>
              <td className="rec-left">
                {p.name || 'Magic item'}{' '}
                <span className="rec-soft">
                  ({p.bracersAC != null ? `bracers: base AC ${p.bracersAC} instead of ${p.bracersAC + p.bonus}` : `${signed(p.bonus)} AC bonus`}
                  {p.ignored ? `; doesn’t count: ${p.ignored}` : ''})
                </span>
              </td>
              <td className="rec-value">{p.ignored ? '—' : signed(-p.bonus)}</td>
            </tr>
          ))}
          <tr>
            <td className="rec-left">
              <strong>Armor Class</strong>
            </td>
            <td className="rec-value">{finalArmorClass(c)}</td>
          </tr>
        </tbody>
      </table>
      <p className="rec-soft">
        Armor and shield come from the Armor block on page 2 (any shield improves AC by 1); changing them recalculates the Armor box.
        Shieldless AC drops the shield; Rear AC also drops the Dexterity bonus. Magic items count while marked “worn” in Magic Items (page 2). Their bonus comes from the item (homebrew) or the “+N” in the name of
        armor, shields and items of protection; you can correct it there. Rings of protection don’t improve AC with magical armor and don’t
        combine with each other; a cloak of protection doesn’t work with magical armor, any shield, or non-leather armor. Bracers of defense replace your base AC with
        theirs (from “AC N” in the name, or typed in Magic Items) while you wear no armor; they combine with a shield and items of protection.
      </p>
    </>
  )
}

/**
 * 2026-10-24: a CA final passou a tirar os bônus dos itens mágicos em uso. Se a
 * caixa ARMOR já os contava, contariam duas vezes: o aviso aparece uma vez por
 * personagem (neste aparelho) até o jogador responder, como o da DEX.
 */
function ItemsACNotice({ c, itemsAC, edit }: { c: PlayerCharacter; itemsAC: number; edit: Edit }) {
  const key = `thac0berry.acItemsReviewed.${c.id.toUpperCase()}`
  const [done, setDone] = useState(() => {
    try {
      return localStorage.getItem(key) === '1'
    } catch {
      return false
    }
  })
  if (done) return null
  const dismiss = () => {
    try {
      localStorage.setItem(key, '1')
    } catch {
      // sem armazenamento: some só nesta visita
    }
    setDone(true)
  }
  const without = c.armorClass + itemsAC
  return (
    <div className="ac-notice" role="note">
      <p>
        Armor Class now counts your magic items in use ({signed(-itemsAC)}, see Magic Items on page 2). If the Armor box already included them,
        they would count twice.
      </p>
      <div className="slot-actions ac-notice-actions">
        <button
          className="paper-link"
          onClick={() => {
            edit((x) => void (x.armorClass = without))
            dismiss()
          }}
        >
          It already included them — set Armor to {without}
        </button>
        <button className="paper-link" onClick={dismiss}>
          It didn’t — keep {c.armorClass}
        </button>
      </div>
    </div>
  )
}

function Combat({ c, edit }: { c: PlayerCharacter; edit?: Edit }) {
  const blank = useContext(BlankPlay)
  const k = c.combat ?? {}
  type CombatKey = Exclude<keyof NonNullable<PlayerCharacter['combat']>, 'wounds' | 'hitDiceType'>
  // Linha de combate: texto livre; vazio volta a nil, como os opcionais do iPad.
  const line = (label: string, key: CombatKey) =>
    edit ? (
      <Cell label={label} value={k[key] ?? ''} onChange={(v) => edit((x) => void (x.combat = { ...(x.combat ?? {}), [key]: v === '' ? null : v }))} />
    ) : (
      <Cell label={label} value={dash(k[key])} />
    )
  const wounds = (k.wounds ?? '').split('\n').filter((w) => w.trim() !== '')
  // Shieldless e Rear AC (2026-10-24): calculados da CA final; o que o jogador
  // digitar vale por cima (vazio volta ao calculado).
  const autoLine = (label: string, key: CombatKey, computed: number) =>
    edit ? (
      <div className="rec-cell">
        <span className="rec-cell-label">{label}</span>
        <InkInput
          value={k[key] ?? ''}
          placeholder={`${computed} (auto)`}
          label={label}
          onChange={(v) => edit((x) => void (x.combat = { ...(x.combat ?? {}), [key]: v === '' ? null : v }))}
        />
      </div>
    ) : (
      <Cell label={label} value={k[key] || String(computed)} />
    )
  const dexAC = dexDefenseAdjustment(c)
  const acParts = itemACParts(c.page2MagicItems, c)
  const itemsAC = itemACBonus(c.page2MagicItems, c)
  // O aviso de "contaria duas vezes" não vale para braceletes: eles trocam a base, a caixa não os conta.
  const noticeAC = acParts.filter((p) => p.kind !== 'bracers' && !p.ignored).reduce((sum, p) => sum + p.bonus, 0)
  return (
    <section className="rec-section">
      <SectionTitle>Combat</SectionTitle>
      {edit && dexAC !== 0 && <ArmorClassNotice c={c} dexAC={dexAC} edit={edit} />}
      {edit && noticeAC !== 0 && <ItemsACNotice c={c} itemsAC={noticeAC} edit={edit} />}
      <div className="rec-combat">
        <div className="rec-shield">
          <span>ARMOR</span>
          {/* CA final = a da armadura (digitada) + o ajuste defensivo da DEX (ajuste 7) − os itens mágicos em uso. */}
          <span className="rec-shield-shape" title={`Armor ${c.armorClass} ${signed(dexAC)} Dexterity${itemsAC ? ` ${signed(-itemsAC)} magic items` : ''}`}>
            <span className="rec-value">{finalArmorClass(c)}</span>
          </span>
          <span>CLASS</span>
          <span className="rec-ac-parts">
            Armor{' '}
            {edit ? (
              <InkNumber value={c.armorClass} min={-10} max={10} label="Armor Class (armor only)" onChange={(v) => edit((x) => void (x.armorClass = v))} />
            ) : (
              <span className="rec-value">{c.armorClass}</span>
            )}{' '}
            · DEX {signed(dexAC)}
            {itemsAC !== 0 && <> · Items {signed(-itemsAC)}</>}
            <RuleLink ruleID="phb_ch06_armor" title="How Armor Class is figured">
              <ACRationale c={c} dexAC={dexAC} parts={acParts} />
            </RuleLink>
          </span>
        </div>
        <div className="rec-lines">
          {line('Surprised AC', 'surprisedAC')}
          {autoLine('Shieldless AC', 'shieldlessAC', shieldlessArmorClass(c))}
          {autoLine('Rear AC', 'rearAC', rearArmorClass(c))}
          {line('Type Worn', 'typeWorn')}
          {line('Dex Checks', 'dexChecks')}
          {line('Vision Checks', 'visionChecks')}
          {line('Hearing Checks', 'hearingChecks')}
        </div>
        <div className="rec-hp">
          <span className="rec-cell-label mc-hp-label">
            Hit Points
            {/* Multiclasse: a regra de HP fica atrás do "?" (o jogador calcula). */}
            {isMultiClass(c) && (
              <RuleLink ruleID="phb_ch03_multi_class_and_dual_class_characters" title="Multi-class hit points">
                <p>{hitPointsRule(classLevels(c))}</p>
              </RuleLink>
            )}
            {/* Discreto, no título (ao lado dos números quebrava a linha): só com PV abaixo do máximo; sem confirmação. */}
            {edit && c.hitPointsCurrent < c.hitPointsMax + temporaryHitPoints(c) && (
              <button className="hp-reset" title="Reset hit points to the maximum" aria-label="Reset hit points to the maximum" onClick={() => edit((x) => resetHitPoints(x))}>
                ↺
              </button>
            )}
          </span>
          <span className="rec-hp-numbers">
            {edit ? (
              <>
                <InkNumber
                  className="rec-hp-current"
                  value={c.hitPointsCurrent}
                  min={-99}
                  max={999}
                  label="Current hit points"
                  onChange={(v) => edit((x) => void (x.hitPointsCurrent = v))}
                />
                <span className="rec-soft">/</span>
                <InkNumber value={c.hitPointsMax} min={1} max={999} label="Maximum hit points" onChange={(v) => edit((x) => void (x.hitPointsMax = v))} />
              </>
            ) : (
              <>
                <span className={blank ? 'rec-value rec-hp-current play-blank' : 'rec-value rec-hp-current'}>{blank ? '' : c.hitPointsCurrent}</span>
                <span className="rec-soft">/</span>
                <span className="rec-value">{c.hitPointsMax}</span>
              </>
            )}
            {/* PV temporários (já somados aos atuais; podem passar do máximo). */}
            {!blank && temporaryHitPoints(c) > 0 && (
              <span className="rec-hp-temp" title="Temporary hit points from an active effect, already counted in the current HP">
                +{temporaryHitPoints(c)} temp
              </span>
            )}
          </span>
          {edit ? (
            <label className="rec-cell-label rec-inline-edit">
              Hit Dice:
              <InkInput
                value={k.hitDiceType || hitDieType(c.characterClass)}
                label="Hit dice"
                onChange={(v) => edit((x) => void (x.combat = { ...(x.combat ?? {}), hitDiceType: v === '' ? null : v }))}
              />
            </label>
          ) : (
            <span className="rec-cell-label">Hit Dice: {k.hitDiceType || hitDieType(c.characterClass)}</span>
          )}
        </div>
        <div className="rec-lines">
          {line('Numbed #', 'numbedNumber')}
          {line('Useless #', 'uselessNumber')}
          {line('Max Deaths', 'maxDeaths')}
          {line('Deaths to Date', 'deathsToDate')}
        </div>
        <div className="rec-wounds">
          <span className="rec-cell-label">Wounds</span>
          <div className="rec-wounds-row">
            <div className="rec-wounds-box">
              {blank ? null : wounds.length === 0 ? <span className="rec-soft">—</span> : wounds.map((w, i) => <span key={i} className="rec-value">− {w}</span>)}
            </div>
            {edit && <WoundControls hasWounds={wounds.length > 0} edit={edit} />}
          </div>
        </div>
      </div>
    </section>
  )
}

/**
 * Botões dos ferimentos (WoundsBlock do iPad): "+" abre a caixinha do dano;
 * Enter registra (desconta dos PV); a lixeira apaga a lista, sem mexer nos PV.
 */
function WoundControls({ hasWounds, edit }: { hasWounds: boolean; edit: Edit }) {
  const [adding, setAdding] = useState(false)
  const [draft, setDraft] = useState('')
  const commit = () => {
    const amount = Number(draft.trim())
    if (/^-?\d+$/.test(draft.trim()) && amount !== 0) edit((x) => recordWound(x, amount))
    setDraft('')
    setAdding(false)
  }
  return (
    <div className="wound-controls">
      {adding ? (
        <input
          className="ink-input wound-input"
          value={draft}
          placeholder="dmg"
          inputMode="numeric"
          autoFocus
          aria-label="Damage taken"
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commit()
            if (e.key === 'Escape') {
              setDraft('')
              setAdding(false)
            }
          }}
        />
      ) : (
        <button className="counter-btn" aria-label="Add a wound" title="Add a wound" onClick={() => setAdding(true)}>
          +
        </button>
      )}
      {hasWounds && (
        <button
          className="counter-btn"
          aria-label="Clear the wound list"
          title="Clear the wound list (hit points stay as they are)"
          // Sem confirmação (pedido do usuário: clicar errado não é problema).
          onClick={() => edit((x) => clearWounds(x))}
        >
          🗑
        </button>
      )}
    </div>
  )
}

const targetACs = Array.from({ length: 21 }, (_, i) => 10 - i)

/** PlayerCharacter.setThac0Override: vazio ou igual ao automático apaga o ajuste. */
function setThac0Override(x: PlayerCharacter, ac: number, text: string) {
  const trimmed = text.trim()
  if (trimmed === '' || trimmed === String(x.thac0 - ac)) {
    if (x.thac0TargetOverrides) delete x.thac0TargetOverrides[String(ac)]
  } else {
    x.thac0TargetOverrides = { ...(x.thac0TargetOverrides ?? {}), [String(ac)]: trimmed }
  }
}

function Thac0Table({ c, edit }: { c: PlayerCharacter; edit?: Edit }) {
  const mark = useMark('thac0')
  return (
    <section className="rec-section">
      <div className={`rec-thac0-head ${mark}`}>
        <span className="rec-title-inline">THAC0</span>
        {edit ? (
          <InkNumber className="ink-short rec-strong" value={c.thac0} min={-10} max={30} label="THAC0" onChange={(v) => edit((x) => void (x.thac0 = v))} />
        ) : (
          <span className="rec-value rec-strong">{c.thac0}</span>
        )}
      </div>
      <div className="rec-scroll">
        <table className="rec-table rec-thac0">
          <tbody>
            <tr>
              <th className="rec-row-label">Target's AC</th>
              {targetACs.map((ac) => (
                <th key={ac}>{ac}</th>
              ))}
            </tr>
            <tr>
              <th className="rec-row-label">To Hit #</th>
              {targetACs.map((ac) => {
                const override = c.thac0TargetOverrides?.[String(ac)]
                return (
                  <td key={ac} className={override ? 'rec-value rec-override' : 'rec-value'}>
                    {edit ? (
                      <InkInput value={override || String(c.thac0 - ac)} label={`To hit AC ${ac}`} onChange={(v) => edit((x) => setThac0Override(x, ac, v))} />
                    ) : (
                      override || c.thac0 - ac
                    )}
                  </td>
                )
              })}
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  )
}

type ModifierKey = 'toHitModifiers' | 'damageModifiers' | 'acModifiers'

/** Linha automática de modificador: da raça (padrão) ou de um item mágico. */
type AutoModifier = RaceCombatModifier & { tag?: string; title?: string }

/** Os itens mágicos em uso com bônus de AC, como linhas de AC Modifiers. */
const itemACModifiers = (c: PlayerCharacter): AutoModifier[] =>
  itemACParts(c.page2MagicItems, c).map((p) => ({
    label: p.ignored ? `${p.name} (${p.ignored})` : p.name,
    value: p.ignored ? '—' : signed(-p.bonus),
    tag: 'item',
    title: 'From Magic Items (page 2): items in use with an AC bonus',
  }))

/** Single-Weapon Style especializado, como linha de AC Modifiers (só vale numa mão, com a outra livre). */
const styleACModifiers = (c: PlayerCharacter): AutoModifier[] =>
  singleWeaponAC(c) > 0
    ? [{ label: 'Single-Weapon Style: one-handed weapon, off hand empty', value: signed(-singleWeaponAC(c)), tag: 'style', title: 'From Style Specialization (Weapon Combat): Complete Fighter’s Handbook, Chapter 4' }]
    : []

function ModifierList({
  title,
  items,
  field,
  edit,
  auto = [],
}: {
  title: string
  items: EquipmentItem[] | null | undefined
  field: ModifierKey
  edit?: Edit
  /** Linhas automáticas (da raça, dos itens): no topo, só leitura, não gravadas. */
  auto?: AutoModifier[]
}) {
  // Editando, mostra todas as linhas (o iPad grava 3 vazias); só leitura, só as preenchidas.
  const filled = (items ?? []).filter((item) => edit || item.name.trim() !== '' || item.note.trim() !== '')
  const set = (id: string, patch: Partial<EquipmentItem>) =>
    edit?.((x) => void (x[field] = (x[field] ?? []).map((m) => (m.id === id ? { ...m, ...patch } : m))))
  return (
    <div className="rec-modifiers">
      <table className="rec-table">
        <thead>
          <tr>
            <th className="rec-row-label">{title}</th>
            <th>+/-</th>
          </tr>
        </thead>
        <tbody>
          {auto.map((m) => (
            <tr key={m.label} className="rec-auto-mod" title={m.title ?? "From the character's race (PHB, Chapter 2); updates when the race changes"}>
              <td className="rec-left">
                {m.label} <span className="rec-auto-tag">{m.tag ?? 'race'}</span>
              </td>
              <td>{m.value}</td>
              {edit && <td />}
            </tr>
          ))}
          {filled.length === 0 && auto.length === 0 && (
            <tr>
              <td className="rec-soft">—</td>
              <td />
            </tr>
          )}
          {filled.map((item) => (
            <tr key={item.id}>
              <td className="rec-value rec-left">
                {edit ? <InkInput value={item.name} label={`${title}: name`} placeholder="…" onChange={(v) => set(item.id, { name: v })} /> : dash(item.name)}
              </td>
              <td className="rec-value">
                {edit ? <InkInput value={item.note} label={`${title}: value`} onChange={(v) => set(item.id, { note: v })} /> : dash(item.note)}
              </td>
              {edit && (
                <td className="remove-cell">
                  <RowRemove label={`Remove ${item.name || 'this line'}`} onClick={() => edit((x) => void (x[field] = (x[field] ?? []).filter((m) => m.id !== item.id)))} />
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {edit && (
        <button
          className="paper-link add-line"
          onClick={() => edit((x) => void (x[field] = [...(x[field] ?? []), { id: crypto.randomUUID().toUpperCase(), name: '', note: '' }]))}
        >
          + add
        </button>
      )}
    </div>
  )
}

/** Indicador da página 1: a campanha usa o movimento de combate do Player's Option. */
function CombatMovementFlag({ c }: { c: PlayerCharacter }) {
  const m = useCombatMovement(c)
  if (!m) return null
  return (
    <p className="rec-rule-on">
      <b>Player’s Option movement</b> {m.move} {m.move === 1 ? 'square' : 'squares'} ({m.move * FEET_PER_SQUARE} ft) per combat round · details on page 2 <RuleLink ruleID="poct_ch01_movement" />
    </p>
  )
}

function CombatModifiers({ c, edit }: { c: PlayerCharacter; edit?: Edit }) {
  const load = loadModifiers(useLoad(c))
  const loadLine = (m: { label: string; value: string }): AutoModifier => ({ ...m, tag: 'encumbrance', title: 'From the weight carried (page 2, Encumbrance); not included in the THAC0 or Armor Class above' })
  const racial = racialCombatModifiers(matchRace(c.race))
  return (
    <section className="rec-section">
      <CombatMovementFlag c={c} />
      <div className="rec-modifier-grid">
        <ModifierList title="To Hit Modifiers" items={c.toHitModifiers} field="toHitModifiers" edit={edit} auto={[...racial.toHit.map((m) => (inWeaponAdjust(m.label) ? { ...m, tag: 'race · in weapons', title: 'Already counted in the Hit Adj of those weapons below: do not add it again' } : m)), ...load.toHit.map(loadLine)]} />
        <ModifierList title="Damage Modifiers" items={c.damageModifiers} field="damageModifiers" edit={edit} />
        <ModifierList title="AC Modifiers" items={c.acModifiers} field="acModifiers" edit={edit} auto={[...itemACModifiers(c), ...styleACModifiers(c), ...racial.ac, ...load.ac.map(loadLine)]} />
      </div>
    </section>
  )
}

// --- Armas -----------------------------------------------------------------

// Cada arma listada já é uma proficiência (as variações da mesma arma, como
// munição ou empunhadura, contam uma vez); especializar custa mais (CFH cap. 4).
// O bônus de Inteligência vai para os slots nonweapon (PHB cap. 5), não para estes.
function WeaponSlotsLine({ c }: { c: PlayerCharacter }) {
  const [kitSlots, setKitSlots] = useState<KitWeaponSlots | null>(null)
  useEffect(() => {
    let cancelled = false
    if (!c.kit) return
    void loadAllKits().then((kits) => {
      if (!cancelled) setKitSlots(kits.find((k) => k.name === c.kit)?.mechanics.weaponSlots ?? null)
    })
    return () => {
      cancelled = true
    }
  }, [c.kit])
  const spent = weaponSlotsSpent(c.weapons) + styleSlotsSpent(c)
  // Multiclasse: maior número inicial e ritmo mais rápido (PHB cap. 3).
  // Classe dupla (MC4d, decisão 17): iniciais e slots por nível de cada classe (Tabela 34).
  // Classe única: a Tabela 34, ou os slots do kit quando ele os define.
  const dual = isDualClass(c) && !isMultiClass(c)
  const total = weaponProficiencySlots(c, c.kit ? kitSlots : null)
  return (
    <>
      {/* Multiclasse (MC3c): restrições de armadura do mago e de armas do sacerdote. */}
      {multiClassRestrictions(c).map((rule) => (
        <p key={rule} className="rec-soft mc-restriction">
          {rule}
        </p>
      ))}
    <p className={spent > total ? 'rec-soft rec-red' : 'rec-soft'}>
      Weapon Proficiency Slots: {spent}/{total} used
    </p>
      {dual && (
        <p className="rec-soft mc-restriction">
          <TableText book="PHB">{dualProficiencyNote(c)}</TableText>
        </p>
      )}
    </>
  )
}

type WeaponKey = 'name' | 'attacks' | 'size' | 'weaponType' | 'speed' | 'damageSmall' | 'damageLarge' | 'range'
// Opcionais no iPad: vazio volta a nil.
const optionalWeaponKeys = new Set<WeaponKey>(['size', 'weaponType', 'speed'])

// Armas do compêndio para o seletor (carregadas uma vez).
const loadWeapons = () => loadData<Weapon[]>('weapons.json')
const loadProficiencies = () => loadData<Proficiency[]>('proficiencies.json')

/** Hit/Dmg Adj: o campo vazio mostra o calculado (weaponAdjust.ts); o que se escreve prevalece. */
/** Fighting Styles (CFH cap. 4): os quatro carimbos; um clique especializa (custa slot de arma). */
function FightingStyles({ c, edit }: { c: PlayerCharacter; edit?: Edit }) {
  const known = knownStyles(c)
  const chosen = fightingStyles.filter((s) => styleSlots(c, s.style) > 0)
  if (!edit && chosen.length === 0) return null
  const warnings = styleWarnings(c)
  return (
    <div className="style-line">
      <span className="style-label">
        Fighting Styles <RuleLink ruleID="cfh_ch04_fighting_styles" title="Fighting Styles (Complete Fighter’s Handbook)" />
      </span>
      <span className="style-stamps">
        {(edit ? fightingStyles : chosen).map((s) => {
          const slots = styleSlots(c, s.style)
          const stars = s.maxSlots > 1 || slots > 0 ? '★'.repeat(slots) + '☆'.repeat(Math.max(0, s.maxSlots - slots)) : '☆'
          const how = slots > 0 ? s.effect[slots - 1] : known.has(s.style) ? `Known style. Click to specialize: ${s.effect[0]} (1 weapon proficiency slot)` : 'Your class does not know this style (CFH)'
          const cls = ['psi-act', 'style-stamp', slots > 0 ? 'psi-act-strong' : '', known.has(s.style) ? '' : 'style-unknown'].filter(Boolean).join(' ')
          return edit ? (
            <button key={s.style} type="button" className={cls} title={how} aria-label={`${s.name} Style: ${slots} of ${s.maxSlots} slots`} onClick={() => edit((x) => void (x.styleSpecializations = cycleStyle(x.styleSpecializations, s.style)))}>
              {s.name} <span className="style-stars">{stars}</span>
            </button>
          ) : (
            <span key={s.style} className={cls} title={how}>
              {s.name} <span className="style-stars">{'★'.repeat(slots)}</span>
            </span>
          )
        })}
      </span>
      {chosen.map((s) => (
        <p key={s.style} className="rec-soft style-effect">
          {s.name}: {s.effect[styleSlots(c, s.style) - 1]}
        </p>
      ))}
      {warnings.map((line) => (
        <p key={line} className="rec-soft rec-red">
          {line}
        </p>
      ))}
    </div>
  )
}

/**
 * Speed: com Two-Hander Style, a arma sempre de duas mãos mostra o −3 na
 * própria coluna (o número do livro fica gravado, como no iPad; o escrito à
 * mão prevalece); a de uma mão que vai às duas ganha uma segunda linha.
 */
function SpeedCell({ c, w, edit, book, plain }: { c: PlayerCharacter; w: PlayerCharacter['weapons'][number]; edit?: Edit; book?: number; plain: ReactNode }) {
  const stored = (w.speed ?? '').trim()
  const fromBook = book !== undefined && (stored === '' || stored === String(book))
  const bonus = twoHanderBonus(c, w, fromBook ? book : null)
  if (!bonus || bonus.speed === null) return <>{plain}</>
  const why = `Two-Hander Style Specialization (CFH, Chapter 4): Speed Factor −3 wielded two-handed${bonus.damage ? ', and +1 damage with this one-handed weapon' : ''}`
  if (!bonus.always || !fromBook)
    return (
      <>
        {plain}
        <span className="weapon-extra weapon-extra-tight" title={why}>
          2H {bonus.speed}
        </span>
      </>
    )
  const name = w.name || 'Weapon'
  return (
    <span title={`${why}. Book: ${book}.`}>
      {edit ? (
        <InkInput className="ink-auto" value="" placeholder={String(bonus.speed)} label={`${name} speed`} onChange={(v) => edit((x) => void (x.weapons = x.weapons.map((y) => (y.id === w.id ? { ...y, speed: v === '' ? String(book) : v } : y))))} />
      ) : (
        bonus.speed
      )}
      <span className="weapon-extra weapon-extra-tight">2H style</span>
    </span>
  )
}

/** #AT: o calculado (Tabelas 15 e 35) como sugestão; o escrito prevalece. */
function AttacksCell({ c, w, edit, book }: { c: PlayerCharacter; w: PlayerCharacter['weapons'][number]; edit?: Edit; book?: string }) {
  const a = attacksPerRound(c, w, book)
  const name = w.name || 'Weapon'
  return (
    <span title={a.why}>
      {edit ? (
        <InkInput className="ink-auto" value={a.typed} placeholder={a.auto} label={`${name} attacks per round`} onChange={(v) => edit((x) => void (x.weapons = x.weapons.map((y) => (y.id === w.id ? { ...y, attacks: v === '' ? (book ?? '') : v } : y))))} />
      ) : (
        a.typed || a.auto
      )}
      {!a.typed && a.thrown && <span className="weapon-extra">{a.thrown}</span>}
    </span>
  )
}

function AdjustCell({ c, w, edit }: { c: PlayerCharacter; w: PlayerCharacter['weapons'][number]; edit?: Edit }) {
  const a = weaponAdjust(c, w)
  // Two-Hander Style: a arma de uma mão usada com as duas ganha +1 de dano.
  const twoHands = twoHanderBonus(c, w)?.damage ?? 0
  const set = (patch: { thac0?: string; dmgAdj?: string | null }) => edit?.((x) => void (x.weapons = x.weapons.map((y) => (y.id === w.id ? { ...y, ...patch } : y))))
  const name = w.name || 'Weapon'
  return (
    <>
      {edit ? (
        <>
          <InkInput className="ink-auto" value={a.typedHit} placeholder={a.autoHit} label={`${name} hit adjustment`} onChange={(v) => set({ thac0: v })} /> /{' '}
          <InkInput className="ink-auto" value={a.typedDmg} placeholder={a.autoDmg} label={`${name} damage adjustment`} onChange={(v) => set({ dmgAdj: v === '' ? null : v })} />
        </>
      ) : (
        `${a.typedHit || a.autoHit} / ${a.typedDmg || a.autoDmg}`
      )}
      {a.extra && <span className="weapon-extra">{a.extra}</span>}
      {twoHands && (
        <span className="weapon-extra" title="Two-Hander Style Specialization (CFH, Chapter 4): +1 damage with this one-handed weapon wielded two-handed">
          2H {a.typedHit || a.autoHit} / {signedAdjust(adjustNumber(a.typedDmg || a.autoDmg) + twoHands)}
        </span>
      )}
    </>
  )
}

/** "×" de remover linha (RemoveRowButton do iPad). */
function RowRemove({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button className="remove-btn" aria-label={label} title={label} onClick={onClick}>
      ×
    </button>
  )
}

function Weapons({ c, edit, campaignSettings }: { c: PlayerCharacter; edit?: Edit; campaignSettings?: string[] | null }) {
  const [picking, setPicking] = useState(false)
  const bookOf = useWeaponBook()
  // Seletor: armas de cenário só se a campanha as permite (sem campanha, todas); as que já estão na ficha ficam.
  const loadPickable = useCallback(async () => {
    const owned = new Set(c.weapons.flatMap((w) => (w.matchedWeaponID ? [w.matchedWeaponID] : [])))
    return weaponsForSettings(await loadWeapons(), campaignSettings, (w) => owned.has(w.id))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [campaignSettings])
  // Especialização: regra única em src/rules/specialization.ts (a mesma da Forja).
  const rule = specializationRule(c)
  const canSpecialize = (name: string) => canSpecializeWeapon(c, name)
  const anySpecialized = c.weapons.some((w) => w.isSpecialized)
  // Texto do kit sobre especializar: só avisa, nunca bloqueia.
  const [kitSpecWarning, setKitSpecWarning] = useState<string | null>(null)
  // Exigências do kit (armas exigidas, proibidas, únicas permitidas): só avisos.
  const [kitLines, setKitLines] = useState<string[]>([])
  useEffect(() => {
    let cancelled = false
    if (!c.kit) return
    void Promise.all([loadAllKits(), loadWeapons()]).then(([kits, arms]) => {
      if (cancelled) return
      const rules = kits.find((k) => k.name === c.kit)?.mechanics.weapons
      const owned = [...new Set(c.weapons.map((w) => weaponProficiencyKey(w.name)).filter((k) => k !== ''))]
      setKitLines(kitWeaponWarnings(c.kit, rules, owned, arms.map((w) => weaponProficiencyKey(w.name))))
    })
    return () => {
      cancelled = true
    }
  }, [c.kit, c.weapons])
  useEffect(() => {
    let cancelled = false
    const specialized = [...new Set(c.weapons.filter((w) => w.isSpecialized).map((w) => weaponProficiencyKey(w.name)))]
    if (!c.kit || specialized.length === 0) return
    void Promise.all([loadAllKits(), loadWeapons()]).then(([kits, arms]) => {
      if (cancelled) return
      const kit = kits.find((k) => k.name === c.kit)
      const labels = new Map(arms.map((w) => [weaponProficiencyKey(w.name), w.name.replace(/\s*\([^)]*\)\s*$/, '')]))
      const spec = kitSpecialization([kit?.features.weaponProficiencies, kit?.mechanics.weapons?.notes], [...labels.keys()], kit?.mechanics.weapons?.specialization)
      setKitSpecWarning(kitSpecializationWarning(c.kit, spec, specialized, (k) => labels.get(k) ?? k))
    })
    return () => {
      cancelled = true
    }
  }, [c.kit, c.weapons])
  const field = (w: PlayerCharacter['weapons'][number], key: WeaponKey, label: string) =>
    edit ? (
      <InkInput
        value={w[key] ?? ''}
        label={`${w.name || 'Weapon'} ${label}`}
        onChange={(v) =>
          edit((x) => void (x.weapons = x.weapons.map((y) => (y.id === w.id ? { ...y, [key]: optionalWeaponKeys.has(key) && v === '' ? null : v, ...(key === 'name' ? { matchedWeaponID: null } : {}) } : y))))
        }
      />
    ) : (
      dash(w[key])
    )
  return (
    <section className="rec-section">
      <SectionTitle>Weapon Combat</SectionTitle>
      <div className="rec-scroll">
        <table className="rec-table rec-weapons">
          <thead>
            <tr>
              <th className="rec-row-label weapon-col-name">Weapon</th>
              <th className="weapon-col-spec" title={rule.knifeOnly ? 'Weapon specialization (gypsy: knife only)' : 'Weapon specialization (Fighter only)'}>★</th>
              <th>#AT</th>
              <th>Size</th>
              <th>Type</th>
              <th>Speed</th>
              <th>Hit/Dmg Adj</th>
              <th>Damage</th>
              <th>Range/Special</th>
              {edit && <th aria-label="Remove" />}
            </tr>
          </thead>
          <tbody>
            {c.weapons.length === 0 && (
              <tr>
                <td className="rec-soft" colSpan={9}>No weapons.</td>
              </tr>
            )}
            {c.weapons.map((w) => (
              <tr key={w.id}>
                <td className="rec-value rec-left">
                  {edit ? field(w, 'name', 'name') : w.name || '…'}
                </td>
                <td className="weapon-col-spec">
                  {edit && canSpecialize(w.name) ? (
                    // Só o Fighter especializa (CFH cap. 4); ligar preenche os ajustes do livro.
                    <button
                      className={w.isSpecialized ? 'spec-toggle spec-on' : 'spec-toggle'}
                      title={w.isSpecialized ? 'specialized — click to undo' : 'specialize (costs extra slots)'}
                      onClick={() => edit((x) => void (x.weapons = x.weapons.map((y) => (y.id === w.id ? (toggleSpecialization(y), y) : y))))}
                    >
                      {w.isSpecialized ? '★' : '☆'}
                    </button>
                  ) : (
                    w.isSpecialized && <span className="rec-spec" title="specialized">★</span>
                  )}
                </td>
                <td className="rec-value rec-attacks">
                  <AttacksCell c={c} w={w} edit={edit} book={bookOf(w)?.attacksPerRound} />
                </td>
                <td className="rec-value">{field(w, 'size', 'size')}</td>
                <td className="rec-value">{field(w, 'weaponType', 'type')}</td>
                <td className="rec-value">
                  <SpeedCell c={c} w={w} edit={edit} book={bookOf(w)?.speedFactor} plain={field(w, 'speed', 'speed')} />
                </td>
                <td className="rec-value rec-pair">
                  <AdjustCell c={c} w={w} edit={edit} />
                </td>
                <td className="rec-value rec-pair">
                  {field(w, 'damageSmall', 'damage S/M')} / {field(w, 'damageLarge', 'damage L')}
                </td>
                <td className="rec-value">{field(w, 'range', 'range')}</td>
                {edit && (
                  <td className="remove-cell">
                    <RowRemove label={`Remove ${w.name || 'this weapon'}`} onClick={() => edit((x) => void (x.weapons = x.weapons.filter((y) => y.id !== w.id)))} />
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rule.multiClassNote && (edit || anySpecialized) && <p className="rec-soft mc-restriction">{multiClassSpecializationNote}</p>}
      {c.kit && kitLines.map((line) => (
        <p key={line} className="rec-soft rec-red">
          {line}
        </p>
      ))}
      {anySpecialized && kitSpecWarning && <p className="rec-soft rec-red">{kitSpecWarning}</p>}
      {edit && (
        <button className="paper-link add-line" onClick={() => setPicking(true)}>
          + add weapon
        </button>
      )}
      {picking && edit && (
        <CompendiumPicker<Weapon>
          title="Add a weapon"
          load={loadPickable}
          hint={(w) => [w.source, w.type, w.damageSmall && `${w.damageSmall}/${w.damageLarge ?? '—'}`].filter(Boolean).join(' · ')}
          onChoose={(w) => {
            edit((x) => void (x.weapons = [...x.weapons, weaponFromCompendium({ ...w, formattedRange: formattedRange(w) })]))
            setPicking(false)
          }}
          onTyped={(name) => {
            edit((x) => void (x.weapons = [...x.weapons, emptyWeapon(name)]))
            setPicking(false)
          }}
          onClose={() => setPicking(false)}
        />
      )}
      <FightingStyles c={c} edit={edit} />
      <WeaponSlotsLine c={c} />
      {c.nonProficiencyPenalty && <p className="rec-soft">Non-proficiency penalty: {c.nonProficiencyPenalty}</p>}
    </section>
  )
}

// --- Proficiências e perícias de ladrão -----------------------------------

const proficiencySlots = proficiencySlotCount

/** "Nonweapon Proficiency Slots: 3/4 used (1 left)", como a linha dos slots de arma; vermelha se passou. */
function NonweaponSlotsLine({ c }: { c: PlayerCharacter }) {
  const [kitSlots, setKitSlots] = useState<KitNonweaponSlots | null>(null)
  useEffect(() => {
    let cancelled = false
    if (!c.kit) return
    void loadAllKits().then((kits) => {
      if (!cancelled) setKitSlots(kits.find((k) => k.name === c.kit)?.mechanics.nonweaponSlots ?? null)
    })
    return () => {
      cancelled = true
    }
  }, [c.kit])
  const used = nonweaponSlotsUsed(c)
  const total = nonweaponProficiencySlots(c, c.kit ? kitSlots : null)
  const left = total - used
  return (
    <p className={left < 0 ? 'rec-soft rec-red' : 'rec-soft'}>
      Nonweapon Proficiency Slots: {used}/{total} used ({left < 0 ? `${-left} over` : `${left} left`})
      {c.kit && kitSlots?.notes && <span className="weapon-source" title={kitSlots.notes}> · kit: {kitSlots.notes}</span>}
    </p>
  )
}

function Proficiencies({ c, edit }: { c: PlayerCharacter; edit?: Edit }) {
  const [picking, setPicking] = useState(false)
  // O kit: avisos (exigidas, proibidas) e as escolhas grátis ainda sem resposta.
  const [kit, setKit] = useState<Kit | null>(null)
  useEffect(() => {
    let cancelled = false
    if (!c.kit) return
    void loadAllKits().then((kits) => {
      if (!cancelled) setKit(kits.find((k) => k.name === c.kit) ?? null)
    })
    return () => {
      cancelled = true
    }
  }, [c.kit])
  const kitLines = c.kit ? kitProficiencyWarnings(c.kit, kit?.name === c.kit ? kit.mechanics.proficiencies : null, (c.proficiencies ?? []).map((p) => p.name ?? '')) : []
  const openChoices = c.kit && kit && c.kit === kit.name ? unresolvedKitBonusChoices(c, kit) : []
  // O nome abre a descrição do compêndio; sem correspondência, fica texto.
  const [compendium, setCompendium] = useState<Proficiency[]>([])
  const [openProficiency, setOpenProficiency] = useState<Proficiency | null>(null)
  useEffect(() => {
    let cancelled = false
    void loadProficiencies().then((list) => {
      if (!cancelled) setCompendium(list)
    })
    return () => {
      cancelled = true
    }
  }, [])
  const chooseBonus = (group: string[], name: string) =>
    void loadProficiencies().then((compendium) => kit && edit?.((x) => setKitBonusChoice(x, kit, group, name, compendium)))
  // Pela posição na lista gravada: no schema, o id da proficiência é opcional.
  const set = (index: number, patch: { slots?: number; target?: string | null }) =>
    edit?.((x) => void (x.proficiencies = (x.proficiencies ?? []).map((p, i) => (i === index ? { ...p, ...patch } : p))))
  // Como no iPad: o item i vai para a coluna i % 3 (pela posição na lista gravada).
  const all = (c.proficiencies ?? []).map((p, index) => ({ ...p, index }))
  const columns = [0, 1, 2].map((column) => all.filter((p) => p.index % 3 === column && (p.name ?? '').trim() !== ''))
  return (
    <section className="rec-section">
      <SectionTitle>Proficiencies</SectionTitle>
      <p className="rec-soft">Nonweapon only — Weapon Proficiencies are the weapons listed above, in Weapon Combat.</p>
      <div className="rec-prof-columns">
        {columns.map((items, column) => (
          <table key={column} className="rec-table rec-prof-table">
            <thead>
              <tr>
                <th className="rec-row-label">Proficiency</th>
                <th>Slots</th>
                <th>Chk</th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 && (
                <tr>
                  <td className="rec-soft" colSpan={3}>—</td>
                </tr>
              )}
              {items.map((p) => {
                const data = proficiencyInCompendium(p, compendium)
                return (
                  <tr key={p.id ?? p.index}>
                    <td className="rec-value rec-left">
                      {data ? (
                        <button className="memorized-link" title="Read the proficiency description" onClick={() => setOpenProficiency(data)}>
                          {p.name}
                        </button>
                      ) : (
                        p.name
                      )}
                      {/* Proficiência bônus: de onde veio (sai junto com o kit/raça/tribo). */}
                      {p.grantedBy && (
                        <span className="rec-auto-tag" title={`Bonus proficiency from the ${p.grantedBy.name} ${p.grantedBy.kind} (no slots)`}>
                          {p.grantedBy.kind}
                        </span>
                      )}
                    </td>
                    <td className="rec-value">
                      {edit ? (
                        <InkNumber value={proficiencySlots(p.slots)} min={0} max={9} label={`${p.name} slots`} onChange={(v) => set(p.index, { slots: v })} />
                      ) : (
                        proficiencySlots(p.slots)
                      )}
                    </td>
                    <td className="rec-value">
                      {edit ? (
                        <InkInput value={p.target} label={`${p.name} check`} onChange={(v) => set(p.index, { target: v === '' ? null : v })} />
                      ) : (
                        dash(p.target)
                      )}
                    </td>
                    {edit && (
                      <td className="remove-cell">
                        <RowRemove
                          label={`Remove ${p.name}`}
                          onClick={() => edit((x) => void (x.proficiencies = (x.proficiencies ?? []).filter((_, i) => i !== p.index)))}
                        />
                      </td>
                    )}
                  </tr>
                )
              })}
            </tbody>
          </table>
        ))}
      </div>
      {edit && (
        <button className="paper-link add-line" onClick={() => setPicking(true)}>
          + add proficiency
        </button>
      )}
      <NonweaponSlotsLine c={c} />
      {kitLines.map((line) => (
        <p key={line} className="rec-soft rec-red">
          {line}
        </p>
      ))}
      {edit &&
        openChoices.map((group) => (
          <p key={group.join('|')} className="rec-soft">
            Kit bonus — choose one (free):{' '}
            {group.map((name, i) => (
              <span key={name}>
                {i > 0 && ' / '}
                <button className="paper-link" onClick={() => chooseBonus(group, name)}>
                  {name}
                </button>
              </span>
            ))}
          </p>
        ))}
      {picking && edit && (
        <CompendiumPicker<Proficiency>
          title="Add a proficiency"
          load={loadProficiencies}
          hint={(p) => `${p.primaryGroup} · ${p.mechanics.slotsRequired} slot(s) · ${p.mechanics.relevantAbility}`}
          onChoose={(p) => {
            edit((x) => void (x.proficiencies = [...(x.proficiencies ?? []), proficiencyFromCompendium(p, x.abilities)]))
            setPicking(false)
          }}
          onTyped={(name) => {
            edit((x) => void (x.proficiencies = [...(x.proficiencies ?? []), { id: crypto.randomUUID().toUpperCase(), name, slots: 1, checked: false }]))
            setPicking(false)
          }}
          onClose={() => setPicking(false)}
        />
      )}
      {openProficiency && createPortal(<ProficiencyDetail proficiency={openProficiency} onClose={() => setOpenProficiency(null)} />, document.body)}
    </section>
  )
}

function ThievingSkills({ c, edit }: { c: PlayerCharacter; edit?: Edit }) {
  // Multiclasse: a classe ladina pode não ser a principal; base e backstab vêm dela.
  const rogue = rogueClass(c)
  if (!rogue) return null
  const cls = rogue.characterClass
  // Como o iPad mostra: valor gravado ou, sem ele, o inicial (base + raça + Destreza).
  const skills = thievingSkillsShown({ ...c, characterClass: cls }, c.thievingSkills)
  return (
    <section className="rec-section">
      <SectionTitle>Thieving Skills</SectionTitle>
      <div className="rec-prof-grid">
        {skills.map((s) => (
          <div key={s.skill} className="rec-prof-row">
            <span className="rec-row-label">{s.skill}</span>
            {edit ? (
              <InkInput
                value={s.value}
                label={s.skill}
                onChange={(v) =>
                  edit((x) => {
                    // Grava a lista inteira como o iPad a mostra (valores iniciais incluídos).
                    x.thievingSkills = thievingSkillsShown({ ...x, characterClass: cls }, x.thievingSkills).map((entry) => ({
                      id: x.thievingSkills?.find((t) => t.skill === entry.skill)?.id ?? crypto.randomUUID().toUpperCase(),
                      skill: entry.skill,
                      value: entry.skill === s.skill ? v : entry.value,
                    }))
                  })
                }
              />
            ) : (
              <span className="rec-value">{dash(s.value)}</span>
            )}
          </div>
        ))}
      </div>
      {(cls === 'Thief' || cls === 'Ninja') && (
        <p className="rec-soft">
          Backstab at level {rogue.level}: {backstabMultiplier(rogue.level)} damage
        </p>
      )}
      {isMultiClass(c) && <p className="rec-soft">{multiClassThiefArmorRule}</p>}
    </section>
  )
}

// --- Efeitos ativos ----------------------------------------------------------

function ActiveEffects({ c }: { c: PlayerCharacter }) {
  const effects = c.activeEffects ?? []
  if (effects.length === 0) return null
  return (
    <section className="rec-section">
      <SectionTitle>Active Effects</SectionTitle>
      <ul className="rec-effects">
        {effects.map((e) => (
          <li key={e.id}>
            <span className="rec-value">{e.name || 'Unnamed effect'}</span>
            {e.durationLabel && <span className="rec-soft"> · {e.durationLabel}</span>}
            {e.notes && <span className="rec-soft"> · {e.notes}</span>}
          </li>
        ))}
      </ul>
      <p className="rec-soft">Already applied to the numbers above, as saved on the iPad.</p>
    </section>
  )
}

export function RecordSheet({
  character,
  campaignName,
  campaignSettings = null,
  edit,
  onClassChanged,
}: {
  character: PlayerCharacter
  campaignName: string | null
  /** `enabled_settings` da campanha do personagem (null = nenhum ou sem campanha). */
  campaignSettings?: string[] | null
  edit?: Edit
  /** Depois de trocar a classe (a página cria a primeira folha de magia, se for o caso). */
  onClassChanged?: (classes: ClassChoice) => void
}) {
  // Destaque: pendentes (verde) e recém-aplicadas (piscam por 2,5 s).
  const [flashed, setFlashed] = useState<Set<string>>(new Set())
  useEffect(() => {
    if (flashed.size === 0) return
    const timer = window.setTimeout(() => setFlashed(new Set()), 2500)
    return () => window.clearTimeout(timer)
  }, [flashed])
  const pending = useMemo(
    () => new Set(edit && hasPendingConsequences(character) ? pendingConsequences(character).map((i) => i.id as string) : []),
    [character, edit],
  )
  const mark = (key: string) => (pending.has(key) ? 'pending-mark' : flashed.has(key) ? 'flash-mark' : '')
  return (
    <MarkContext.Provider value={mark}>
    <div className="rec-sheet">
      <RecordHeader
        c={character}
        campaignName={campaignName}
        campaignSettings={campaignSettings}
        edit={edit}
        onClassChanged={onClassChanged}
        onApplied={(keys) => setFlashed(new Set(keys))}
      />
      <div className="rec-two">
        <AbilityScores c={character} edit={edit} />
        <SavingThrowsBlock c={character} edit={edit} />
      </div>
      <Combat c={character} edit={edit} />
      <Thac0Table c={character} edit={edit} />
      <CombatModifiers c={character} edit={edit} />
      <Weapons c={character} edit={edit} campaignSettings={campaignSettings} />
      <Proficiencies c={character} edit={edit} />
      <ThievingSkills c={character} edit={edit} />
      <ActiveEffects c={character} />
    </div>
    </MarkContext.Provider>
  )
}
