import { useContext, useState } from 'react'
import { BlankPlay } from '../lib/blankPlay'
import { createPortal } from 'react-dom'
import { loadMonster, loadMonsterIndex, type Monster, type MonsterIndexEntry } from '../data/monsters'
import { blankCompanion, companionFromMonster, defaultOrigin, friendshipLimit, friendshipUsed, hitDiceValue, originLabels, tricksAllowed, type CompanionOrigin } from '../rules/companions'
import type { Companion, PlayerCharacter } from '../types/library'
import { PaperModal } from './DetailBits'
import { CompendiumPicker } from './CompendiumPicker'
import { MonsterDetail } from './MonsterDetail'
import type { Edit } from './RecordSheet'
import { AddLine, Cell, EmptyBlock, InkInput, NumberCell, SectionTitle, SheetBlock, TextBox } from './SheetBits'

// Companheiros animais na ficha em papel (2026-12-04). O animal vem do compêndio
// de monstros (ou é escrito à mão) e tudo o que veio de lá pode ser ajustado.

const newID = () => crypto.randomUUID().toUpperCase()
const number = (text: string) => (/^-?\d+$/.test(text.trim()) ? Number(text.trim()) : null)

type Texts = 'name' | 'species' | 'movement' | 'attacks' | 'damage' | 'specialAttacks' | 'specialDefenses' | 'size' | 'intelligence'

function CompanionCard({ x, set, remove, onAbout }: { x: Companion; set?: (patch: Partial<Companion>) => void; remove?: () => void; onAbout?: () => void }) {
  const blank = useContext(BlankPlay)
  const [removing, setRemoving] = useState(false)
  const field = (label: string, key: Texts) =>
    set ? (
      <Cell label={label} value={x[key] ?? ''} onChange={(v) => set({ [key]: key === 'name' ? v : v || null })} />
    ) : (
      <Cell label={label} value={x[key] || '—'} />
    )
  // AC e THAC0 podem ser negativos: o campo guarda o que se digita até virar número.
  const [drafts, setDrafts] = useState<Partial<Record<'armorClass' | 'thac0', string>>>({})
  const stat = (label: string, key: 'armorClass' | 'thac0') =>
    set ? (
      <Cell
        label={label}
        value={drafts[key] ?? (x[key] == null ? '' : String(x[key]))}
        onChange={(v) => {
          setDrafts((d) => ({ ...d, [key]: v }))
          if (v.trim() === '' || number(v) !== null) set({ [key]: number(v) })
        }}
      />
    ) : (
      <Cell label={label} value={x[key] ?? '—'} />
    )
  const tricks = x.tricks ?? []
  const allowed = tricksAllowed(x.intelligence)
  return (
    <SheetBlock title={x.name || x.species || 'Unnamed companion'} trailing={x.origin ? originLabels[x.origin] : undefined}>
      <div className="rec-lines rec-lines-3">
        {field('Name', 'name')}
        {field('Species', 'species')}
        {set ? (
          <label className="rec-cell">
            <span className="rec-cell-label">Bond</span>
            <select className="ink-input" value={x.origin ?? 'other'} onChange={(e) => set({ origin: e.target.value as CompanionOrigin })}>
              {Object.entries(originLabels).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <Cell label="Bond" value={x.origin ? originLabels[x.origin] : '—'} />
        )}
      </div>
      <div className="rec-lines rec-lines-5">
        {set ? (
          <>
            <NumberCell label="Hit Points" value={x.hitPointsCurrent} min={-99} max={9999} onChange={(v) => set({ hitPointsCurrent: v })} />
            <NumberCell label="Max HP" value={x.hitPointsMax} min={1} max={9999} onChange={(v) => set({ hitPointsMax: v })} />
          </>
        ) : (
          <>
            <Cell label="Hit Points" value={blank ? '' : x.hitPointsCurrent} />
            <Cell label="Max HP" value={x.hitPointsMax} />
          </>
        )}
        {stat('AC', 'armorClass')}
        {stat('THAC0', 'thac0')}
        {set ? (
          <Cell label="Hit Dice" value={x.hitDice ?? ''} onChange={(v) => set({ hitDice: v || null, hitDiceValue: hitDiceValue(v) })} />
        ) : (
          <Cell label="Hit Dice" value={x.hitDice || '—'} />
        )}
      </div>
      <div className="rec-lines rec-lines-5">
        {field('Movement', 'movement')}
        {field('Attacks', 'attacks')}
        {field('Damage', 'damage')}
        {field('Size', 'size')}
        {field('Intelligence', 'intelligence')}
      </div>
      <div className="rec-lines rec-lines-2">
        {field('Special Attacks', 'specialAttacks')}
        {field('Special Defenses', 'specialDefenses')}
      </div>
      {x.origin === 'find' && <p className="rec-soft">Find Companion: typically 3d4 hit points + 1 per priest level, AC 7, Intelligence 4–5; one companion at a time.</p>}

      <p className="rec-cell-label rec-left-label">
        Tricks and tasks{x.origin === 'friendship' && allowed ? ` · Animal Friendship allows ${allowed} (3 per point of Intelligence)` : ''}
      </p>
      <table className="sheet-rows">
        <tbody>
          {tricks.length === 0 && (
            <tr>
              <td className="rec-soft">—</td>
            </tr>
          )}
          {tricks.map((trick, i) => (
            <tr key={i}>
              <td className="rec-value sheet-rows-name">
                {set ? <InkInput value={trick} label={`Trick ${i + 1}`} placeholder="…" onChange={(v) => set({ tricks: tricks.map((old, j) => (j === i ? v : old)) })} /> : trick}
              </td>
              {set && (
                <td className="remove-cell">
                  <button className="remove-btn" aria-label={`Remove trick ${trick || i + 1}`} onClick={() => set({ tricks: tricks.filter((_, j) => j !== i) })}>
                    ×
                  </button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {set && <AddLine label="add trick" onClick={() => set({ tricks: [...tricks, ''] })} />}
      {(set || x.notes) && <TextBox label="Notes" text={x.notes} onChange={set ? (v) => set({ notes: v || null }) : undefined} />}

      <p className="companion-actions">
        {onAbout && (
          <button className="paper-link" onClick={onAbout}>
            About this creature →
          </button>
        )}
        {remove &&
          (removing ? (
            <>
              <button className="paper-link companion-danger" onClick={remove}>
                Yes, remove {x.name || 'this companion'}
              </button>
              <button className="paper-link" onClick={() => setRemoving(false)}>
                Keep
              </button>
            </>
          ) : (
            <button className="paper-link" onClick={() => setRemoving(true)}>
              Remove companion
            </button>
          ))}
      </p>
    </SheetBlock>
  )
}

/** `compact` (página 2): sem nenhum companheiro, só a tarja com o botão. */
export function Companions({ c, edit, compact }: { c: PlayerCharacter; edit?: Edit; compact?: boolean }) {
  const list = c.companions ?? []
  const [picking, setPicking] = useState(false)
  // Monstro com mais de uma variante (Bear: black, brown…): falta escolher qual.
  const [choosing, setChoosing] = useState<Monster | null>(null)
  const [about, setAbout] = useState<MonsterIndexEntry | null>(null)
  const [error, setError] = useState<string | null>(null)
  const add = (companion: Companion) => edit?.((x) => void (x.companions = [...(x.companions ?? []), companion]))
  const take = async (entry: MonsterIndexEntry) => {
    setPicking(false)
    setError(null)
    try {
      const monster = await loadMonster(entry)
      if (monster.variants.length > 1) setChoosing(monster)
      else add(companionFromMonster(newID(), monster, monster.variants[0], defaultOrigin(c)))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
    }
  }
  const open = async (id: string) => {
    const entry = (await loadMonsterIndex()).find((m) => m.id === id)
    if (entry) setAbout(entry)
  }
  const used = friendshipUsed(c)
  const limit = friendshipLimit(c)
  const none = 'No animal companion yet. They come from the Animal Friendship or Find Companion spells, or as a ranger’s followers.'
  const adder = edit && <AddLine label={compact && list.length === 0 ? 'add' : 'add companion'} onClick={() => setPicking(true)} />
  const bar = compact && adder && list.length === 0
  return (
    <section className="rec-section companions">
      {bar ? (
        <EmptyBlock title="Animal Companions" note={none}>
          {adder}
        </EmptyBlock>
      ) : (
        <SectionTitle>Animal Companions</SectionTitle>
      )}
      {list.some((x) => x.origin === 'friendship') && (
        <p className={used > limit ? 'rec-soft companion-over' : 'rec-soft'}>
          Animal Friendship: {used} of {limit} Hit Dice (2 per level){used > limit ? ' — over the limit' : ''}.
        </p>
      )}
      {list.length === 0 && !bar && <p className="rec-soft">{none}</p>}
      {list.map((x) => (
        <CompanionCard
          key={x.id}
          x={x}
          set={edit ? (patch) => edit((s) => void (s.companions = (s.companions ?? []).map((k) => (k.id === x.id ? { ...k, ...patch } : k)))) : undefined}
          remove={edit ? () => edit((s) => void (s.companions = (s.companions ?? []).filter((k) => k.id !== x.id))) : undefined}
          onAbout={x.monsterID ? () => void open(x.monsterID!) : undefined}
        />
      ))}
      {error && <p className="rec-soft companion-over">Could not read the creature: {error}</p>}
      {!bar && adder}
      {picking && (
        <CompendiumPicker<MonsterIndexEntry>
          title="Add an animal companion"
          load={loadMonsterIndex}
          hint={(m) => [m.hitDice && `HD ${m.hitDice}`, m.collection].filter(Boolean).join(' · ')}
          onChoose={(m) => void take(m)}
          onTyped={(name) => {
            add(blankCompanion(newID(), name, defaultOrigin(c)))
            setPicking(false)
          }}
          onClose={() => setPicking(false)}
        />
      )}
      {choosing &&
        createPortal(
          <PaperModal title={choosing.name} subtitle="Which one?" onClose={() => setChoosing(null)}>
            <div className="companion-variants">
              {choosing.variants.map((v, i) => (
                <button
                  key={`${v.name}-${i}`}
                  className="paper-link"
                  onClick={() => {
                    add(companionFromMonster(newID(), choosing, v, defaultOrigin(c)))
                    setChoosing(null)
                  }}
                >
                  {v.name}
                  <span className="rec-soft"> {[v.combat.hitDice?.text && `HD ${v.combat.hitDice.text}`, v.combat.armorClass?.text && `AC ${v.combat.armorClass.text}`].filter(Boolean).join(' · ')}</span>
                </button>
              ))}
            </div>
          </PaperModal>,
          document.body,
        )}
      {about && createPortal(<MonsterDetail entry={about} onClose={() => setAbout(null)} />, document.body)}
    </section>
  )
}
