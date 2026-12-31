import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { loadData } from '../../data/load'
import { damageText, shortCastingTime, type SpellIndexEntry } from '../../data/spells'
import { useSheetSpells } from '../../lib/useSheetSpells'
import { casterLevel, hasSpellSheetAny } from '../../rules/multiclass'
import { editionOf, pspCostText } from '../../rules/psionicEditions'
import { emptyPsionics, isUntutored, psionicMaximum, pspMax, shortRange, hasPsionics, isPsiWarrior, psionicLevel } from '../../rules/psionics'
import { characterPowerScore, isCrystalFocus } from '../../rules/kitPsionics'
import { gypsyKnownSpellsOnly } from '../../rules/ravenloft'
import { preparedSpells } from '../../rules/sharedCharacter'
import { findWildPower, hasWildTalent } from '../../rules/wildTalent'
import type { PlayerCharacter, SpellSheet } from '../../types/library'
import { PowerDetail, type PsionicPower } from '../PowerDetail'
import { MaintainedPowers } from '../MaintainedPowers'
import { RecoveryButtons } from '../PsionicUseBits'
import type { Edit } from '../RecordSheet'
import { MobilePowerUse } from './PsionicUse'
import { chargeUse, type Pool } from '../../rules/psionicMaintenance'
import { SpellDetail } from '../SpellDetail'
import { Block, Row } from './parts'

// A aba Magic da consulta no celular: o que está memorizado no dia, o grimório
// ou as esferas e os psiônicos. Tocar num nome abre a descrição; com `edit`
// (a ficha é de quem está vendo), os psiônicos também se usam daqui:
// o poder abre com o "Use" no topo, e os mantidos têm os pauzinhos.

const dayLabel = (s: SpellSheet) => s.title || new Date(s.date).toLocaleDateString('en-US', { dateStyle: 'medium' })

export function MagicTab({ character: c, sheets, edit, campaignID = null }: { character: PlayerCharacter; sheets: SpellSheet[]; edit?: Edit; campaignID?: string | null }) {
  // O dia aberto; sem escolha, o mais recente (o último da lista).
  const [dayID, setDayID] = useState<string | null>(null)
  const sheet = sheets.find((s) => s.id === dayID) ?? sheets[sheets.length - 1]
  const [openSpell, setOpenSpell] = useState<SpellIndexEntry | null>(null)
  const [openPower, setOpenPower] = useState<{ power: PsionicPower; pool: 'psionics' | 'wild'; defense: boolean } | null>(null)
  const [powers, setPowers] = useState<PsionicPower[]>([])
  const psionicist = hasPsionics(c)
  const wild = hasWildTalent(c.wildTalent) ? c.wildTalent : null

  useEffect(() => {
    if (psionicist || wild) void loadData<PsionicPower[]>('psionic-powers.json').then(setPowers)
  }, [psionicist, wild])

  const book = [...(c.wizardSpellbook ?? [])].sort((a, b) => (a.level ?? -1) - (b.level ?? -1) || a.name.localeCompare(b.name))
  const ids = [
    ...(sheet?.slotBoard.slots ?? []).map((s) => s.preparedSpellID),
    ...(sheet?.entries ?? []).map((e) => e.matchedSpellID),
    ...(sheet?.magicItems ?? []).flatMap((i) => i.spells.map((s) => s.matchedSpellID)),
    ...book.map((s) => s.matchedSpellID),
  ].filter((id): id is string => !!id)
  const spells = useSheetSpells([...new Set(ids)].sort())
  const open = (id: string | null | undefined) => {
    const found = id ? spells.get(id) : undefined
    return found ? () => setOpenSpell(found.entry) : undefined
  }

  const circles = preparedSpells(sheet, (id) => spells.get(id)?.entry.name)
  const slots = sheet?.slotBoard.slots ?? []
  const both = new Set(slots.map((s) => s.caster)).size > 1
  const itemSpells = (sheet?.magicItems ?? []).filter((i) => i.spells.length > 0)
  const logged = sheet?.entries ?? []
  const spheres = Object.entries(c.sphereAccess ?? {})
  const levels = [...new Set(book.map((s) => s.level ?? 0))]

  const edition = isPsiWarrior(c) ? 'original' : editionOf(c.psionics)
  const total = psionicist ? pspMax(c.psionics, psionicMaximum(c, psionicLevel(c))) : null
  const known = c.psionics?.powers ?? []
  const modes = isPsiWarrior(c) ? [] : (c.psionics?.defenseModes ?? [])
  const psiCurrent = Math.max(0, c.psionics?.pspCurrent ?? total ?? 0)
  const wildMax = Math.max(0, wild?.psionicStrengthPoints ?? 0)
  const wildCurrent = Math.max(0, wild?.pspCurrent ?? wildMax)
  // Untutored One: os poderes do wild talent gastam do poço psiônico.
  const wildPool: 'psionics' | 'wild' = isUntutored(c) ? 'psionics' : 'wild'
  const onPsiPool = (next: Pool, paid: number, id: string) =>
    edit?.((x) => {
      const block = { ...emptyPsionics(), ...(x.psionics ?? {}) }
      block.pspCurrent = next.current
      block.active = next.active
      block.uses = chargeUse(block.uses, id, paid)
      x.psionics = block
    })
  const onWildPool = (next: Pool) =>
    edit?.((x) => void (x.wildTalent = { ...(x.wildTalent ?? { powers: [], psionicStrengthPoints: 0 }), pspCurrent: next.current, active: next.active }))
  const powerRow = (key: string, name: string, extra?: string, pool: 'psionics' | 'wild' = 'psionics', defense = false) => {
    const found = findWildPower(name, powers)
    // Na aba do psiônico o kit vale; no wild talent de quem não é Psionicist, não (kitPowerScore confere).
    const score = found && edition === 'original' ? characterPowerScore(c, found) : null
    const detail = [extra, found && `PSP ${pspCostText(found, edition) || '—'}`, found && `range ${shortRange(found.parameters.range)}`, isCrystalFocus(c, name) && '◆ crystal focus'].filter(Boolean).join(' · ')
    return <Row key={key} name={name} detail={detail || undefined} side={score ? `score ${score.value}${score.kit ? '*' : ''}` : undefined} onOpen={found ? () => setOpenPower({ power: found, pool, defense }) : undefined} />
  }

  return (
    <>
      {!sheet && hasSpellSheetAny(c) && <p className="qv-hint">No spell sheet yet.</p>}
      {sheets.length > 1 && (
        <div className="qv-days" role="group" aria-label="Game day">
          {[...sheets].reverse().map((s) => (
            <button key={s.id} type="button" className={s.id === sheet?.id ? 'qv-day qv-day-on' : 'qv-day'} aria-pressed={s.id === sheet?.id} onClick={() => setDayID(s.id)}>
              {dayLabel(s)}
            </button>
          ))}
        </div>
      )}

      {sheet &&
        circles.map((circle) => {
          const inCircle = slots.filter((s) => s.level === circle.level && String(s.caster) === circle.caster)
          const ready = circle.spells.reduce((sum, s) => sum + s.total - s.spent, 0)
          const empty = inCircle.length - circle.spells.reduce((sum, s) => sum + s.total, 0)
          const level = casterLevel(c, circle.caster === 'arcane' ? 'arcane' : 'divine')
          return (
            <Block
              key={`${circle.caster}-${circle.level}`}
              title={`${both ? (circle.caster === 'arcane' ? 'Wizard ' : 'Priest ') : ''}Level ${circle.level}`}
              note={`${ready} of ${inCircle.length} ready`}
            >
              <ul className="qv-rows">
                {circle.spells.map((s) => {
                  const spell = s.id ? spells.get(s.id)?.spell : undefined
                  const damage = spell?.damageDice ? damageText(spell.damageDice, level) : null
                  const detail = [spell && `casting ${shortCastingTime(spell.castingTime)}`, damage, s.spent > 0 && (s.spent === s.total ? 'cast' : `${s.spent} of ${s.total} cast`)].filter(Boolean).join(' · ')
                  return <Row key={s.id ?? s.name} name={s.name} detail={detail || undefined} side={s.total > 1 ? `×${s.total}` : undefined} spent={s.spent === s.total} onOpen={open(s.id)} />
                })}
              </ul>
              {empty > 0 && <p className="qv-hint">{empty === 1 ? '1 empty slot' : `${empty} empty slots`}</p>}
            </Block>
          )
        })}
      {sheet && circles.length === 0 && (
        <Block title="Memorized" note={dayLabel(sheet)}>
          <p className="qv-hint">Nothing memorized on this day.</p>
        </Block>
      )}
      {sheet && sheet.turnUndeadUsed > 0 && <p className="qv-hint">Turn Undead attempts this day: {sheet.turnUndeadUsed}</p>}

      {itemSpells.length > 0 && (
        <Block title="Item spells">
          {itemSpells.map((item) => (
            <div key={item.id}>
              <p className="sh-label">{item.name || 'Unnamed item'}</p>
              <ul className="qv-rows">
                {item.spells.map((s) => (
                  <Row key={s.id} name={s.spellName || '—'} detail={s.damageNote || undefined} side={`${Math.max(0, s.maxUses - s.usedCount)}/${s.maxUses}`} onOpen={open(s.matchedSpellID)} />
                ))}
              </ul>
            </div>
          ))}
        </Block>
      )}

      {logged.length > 0 && (
        <Block title="Additional spells">
          <ul className="qv-rows">
            {logged.map((e) => (
              <Row key={e.id} name={e.displayName} detail={e.spellLevel != null ? `level ${e.spellLevel}` : undefined} side={`×${e.castCount}`} onOpen={open(e.matchedSpellID)} />
            ))}
          </ul>
        </Block>
      )}

      {spheres.length > 0 && (
        <Block title="Spheres">
          <ul className="qv-rows">
            {spheres.sort(([a], [b]) => a.localeCompare(b)).map(([name, access]) => (
              <Row key={name} name={name} side={String(access)} />
            ))}
          </ul>
        </Block>
      )}

      {book.length > 0 && (
        <Block title={gypsyKnownSpellsOnly(c) ? 'Known spells' : 'Spellbook'} note={`${book.length}`}>
          {levels.map((level) => (
            <details key={level} className="qv-level">
              <summary>
                {level > 0 ? `Level ${level}` : level === 0 ? 'Cantrips' : 'Other'} <span>{book.filter((s) => (s.level ?? -1) === level).length}</span>
              </summary>
              <ul className="qv-rows">
                {book
                  .filter((s) => (s.level ?? -1) === level)
                  .map((s) => (
                    <Row key={s.id} name={s.name} onOpen={open(s.matchedSpellID)} />
                  ))}
              </ul>
            </details>
          ))}
        </Block>
      )}

      {psionicist && (
        <Block title="Psionics" note={total !== null ? `${Math.max(0, c.psionics?.pspCurrent ?? total)} of ${total} PSPs` : undefined}>
          {(c.psionics?.disciplines ?? []).length > 0 && <p className="qv-hint">{c.psionics!.disciplines!.join(' · ')}</p>}
          <MaintainedPowers active={c.psionics?.active ?? []} current={psiCurrent} max={total} onChange={edit ? onPsiPool : undefined} />
          {edit && <RecoveryButtons current={psiCurrent} max={total} maintaining={(c.psionics?.active ?? []).length > 0} compact onRecover={(v) => edit((x) => void (x.psionics = { ...emptyPsionics(), ...(x.psionics ?? {}), pspCurrent: v }))} />}
          <ul className="qv-rows">{known.map((k) => powerRow(k.id, k.name, [k.discipline, k.tier, k.enhanced && '✦ enhanced'].filter(Boolean).join(' · ')))}</ul>
          {modes.length > 0 && (
            <>
              <p className="sh-label">Defense modes</p>
              <ul className="qv-rows">{modes.map((m) => powerRow(m, m, undefined, 'psionics', true))}</ul>
            </>
          )}
        </Block>
      )}

      {wild && (
        <Block title="Wild talent" note={`${Math.max(0, wild.pspCurrent ?? wild.psionicStrengthPoints)} of ${wild.psionicStrengthPoints} PSPs`}>
          {wildPool === 'wild' && <MaintainedPowers active={wild.active ?? []} current={wildCurrent} max={wildMax} onChange={edit ? onWildPool : undefined} />}
          {edit && wildPool === 'wild' && <RecoveryButtons current={wildCurrent} max={wildMax} maintaining={(wild.active ?? []).length > 0} compact onRecover={(v) => edit((x) => void (x.wildTalent = { ...(x.wildTalent ?? { powers: [], psionicStrengthPoints: 0 }), pspCurrent: v }))} />}
          <ul className="qv-rows">{wild.powers.filter(Boolean).map((name) => powerRow(name, name, undefined, wildPool))}</ul>
        </Block>
      )}

      {openSpell && createPortal(<SpellDetail entry={openSpell} onClose={() => setOpenSpell(null)} />, document.body)}
      {openPower &&
        createPortal(
          <PowerDetail
            power={openPower.power}
            edition={openPower.pool === 'wild' && wild?.edition === 'revised' ? 'revised' : openPower.pool === 'wild' ? 'original' : edition}
            onClose={() => setOpenPower(null)}
            action={
              edit ? (
                <MobilePowerUse
                  c={c}
                  power={openPower.power}
                  edition={openPower.pool === 'wild' && wild?.edition === 'revised' ? 'revised' : openPower.pool === 'wild' ? 'original' : edition}
                  pool={openPower.pool}
                  current={openPower.pool === 'wild' ? wildCurrent : psiCurrent}
                  defenseMode={openPower.defense}
                  edit={edit}
                  campaignID={campaignID}
                  onDone={() => setOpenPower(null)}
                />
              ) : undefined
            }
          />,
          document.body,
        )}
    </>
  )
}
