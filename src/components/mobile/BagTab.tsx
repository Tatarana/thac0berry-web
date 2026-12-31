import { useEncumbrance, useLoad } from '../../lib/campaignRules'
import { loadLabel, movementPaces } from '../../rules/encumbrance'
import { lineMovement } from '../../rules/movement'
import { MovementHelp } from '../MovementHelp'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { loadMagicIndex, matchMagicItem, type MagicItemIndexEntry } from '../../data/magicItems'
import { acItemKind, bracersAC, isConcealed, lineACBonus } from '../../rules/armorClass'
import type { PlayerCharacter, QuantifiedItem } from '../../types/library'
import { CustomItemDetail } from '../CustomItemDetail'
import { MagicItemDetail } from '../MagicItemDetail'
import { Block, Pairs, Row } from './parts'

// A aba Bag da consulta no celular: moedas, itens mágicos, posses, equipamento
// e carga. Só leitura; tocar num item mágico abre a descrição.

const coins = [
  ['PP', 'platinum'],
  ['GP', 'gold'],
  ['EP', 'electrum'],
  ['SP', 'silver'],
  ['CP', 'copper'],
] as const

const filled = (v: string | null | undefined) => (v?.trim() ? v : '—')

/** "AC +2" (ou a CA dos braceletes) e se o item está guardado. */
function acText(item: QuantifiedItem) {
  const bracers = acItemKind(item.name) === 'bracers'
  const value = bracers ? bracersAC(item) : lineACBonus(item)
  if (!value) return item.worn === false && lineMovement(item) ? 'stored' : null
  const text = bracers ? `AC ${value}` : `AC ${value > 0 ? `+${value}` : `−${-value}`}`
  return item.worn === false ? `${text} (stored)` : text
}

export function BagTab({ character: c }: { character: PlayerCharacter }) {
  const magic = (c.page2MagicItems ?? []).filter((i) => i.name.trim() && !isConcealed(i))
  const possessions = (c.page2TreasureItems ?? []).filter((i) => i.name.trim())
  const equipment = (c.page2Equipment ?? []).filter((e) => e.item.trim())
  const other = (c.equipment ?? []).filter((e) => e.name.trim())
  const [index, setIndex] = useState<MagicItemIndexEntry[]>([])
  const [detail, setDetail] = useState<MagicItemIndexEntry | null>(null)
  const [custom, setCustom] = useState<QuantifiedItem | null>(null)
  const hasMagicItems = magic.length > 0

  useEffect(() => {
    if (!hasMagicItems) return
    let cancelled = false
    void loadMagicIndex().then((list) => {
      if (!cancelled) setIndex(list)
    })
    return () => {
      cancelled = true
    }
  }, [hasMagicItems])

  const open = (item: QuantifiedItem) => {
    if (item.customItem) return () => setCustom(item)
    const entry = matchMagicItem(index, item)
    return entry ? () => setDetail(entry) : undefined
  }
  // "usados de N" só diz algo quando há mais de um, ou quando já se gastou.
  const count = (item: QuantifiedItem) => {
    const used = item.usedCount ?? 0
    if (used > 0) return `${Math.max(0, item.quantity - used)}/${item.quantity}`
    return item.quantity > 1 ? `×${item.quantity}` : undefined
  }
  const spent = (item: QuantifiedItem) => item.quantity > 0 && (item.usedCount ?? 0) >= item.quantity
  const carried = useLoad(c)
  const weighs = useEncumbrance()
  const load = !weighs ? [] : [
    ['Total weight', c.page2TotalWeight || (carried && `${carried.total} lb of ${carried.max} lb`)],
    ['Encumbrance', c.page2EquipmentEncumbrance || (carried && loadLabel[carried.category])],
    ['Movement rate', c.page2MovementRate || (carried && String(carried.move))],
  ]
  const written = c.page2Movement
  const { items, changed, computed } = movementPaces(c, carried)
  const pace = (key: keyof typeof computed) => (key === 'base' && changed ? '' : written?.[key]?.trim()) || computed[key]
  const paces = ([
    ['Base', pace('base')],
    ['Jog (x2)', pace('jog')],
    ['Run (x3)', pace('runX3')],
    ['Run (x4)', pace('runX4')],
    ['Run (x5)', pace('runX5')],
    ['Day', pace('day')],
  ] as const).filter(([, v]) => v)
  const table = c.page2EncumbranceTable
  const levels = table
    ? (['light', 'moderate', 'heavy', 'severe'] as const).filter((k) => Object.values(table[k] ?? {}).some((v) => String(v ?? '').trim()))
    : []

  return (
    <>
      <Block title="Coins">
        <dl className="qv-purse">
          {coins.map(([label, key]) => (
            <div key={key}>
              <dd>{(c.treasure[key] ?? 0).toLocaleString('en-US')}</dd>
              <dt>{label}</dt>
            </div>
          ))}
        </dl>
      </Block>

      {magic.length > 0 && (
        <Block title="Magic items" note={`${magic.length}`}>
          <ul className="qv-rows">
            {magic.map((i) => (
              <Row key={i.id} name={i.name} detail={[acText(i), i.customItem && 'homebrew'].filter(Boolean).join(' · ') || undefined} side={count(i)} spent={spent(i)} onOpen={open(i)} />
            ))}
          </ul>
        </Block>
      )}

      {possessions.length > 0 && (
        <Block title="Treasure and possessions">
          <ul className="qv-rows">
            {possessions.map((i) => (
              <Row key={i.id} name={i.name} side={count(i)} spent={spent(i)} />
            ))}
          </ul>
        </Block>
      )}

      <Block title="Equipment">
        {equipment.length + other.length === 0 && <p className="qv-hint">Nothing listed on the sheet.</p>}
        <ul className="qv-rows">
          {equipment.map((e) => (
            <Row key={e.id} name={e.item} detail={e.location.trim() || undefined} side={e.weight.trim() || undefined} />
          ))}
          {other.map((e) => (
            <Row key={e.id} name={e.name} detail={e.note.trim() || undefined} />
          ))}
        </ul>
      </Block>

      <Block title="Carrying">
        <Pairs rows={[['Movement', items.value], ...load.map(([k, v]): [string, string] => [String(k), filled(v || null)])]} />
        {paces.length > 0 && (
          <>
            <p className="sh-label">Travel and exploration (1-minute rounds) <MovementHelp c={c} /></p>
            <Pairs rows={paces.map(([k, v]) => [k, v])} />
          </>
        )}
        {weighs && table && levels.length > 0 && (
          <>
            <p className="sh-label">Encumbrance table</p>
            <table className="qv-table">
              <thead>
                <tr>
                  <th />
                  <th>Weight</th>
                  <th>Move</th>
                  <th>Atk</th>
                  <th>AC</th>
                </tr>
              </thead>
              <tbody>
                {levels.map((k) => (
                  <tr key={k}>
                    <th>{k}</th>
                    <td>{filled(table[k].weightCarried)}</td>
                    <td>{filled(table[k].moveRate)}</td>
                    <td>{filled(table[k].attackPenalty)}</td>
                    <td>{filled(table[k].acPenalty)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </Block>

      {detail && createPortal(<MagicItemDetail entry={detail} onClose={() => setDetail(null)} />, document.body)}
      {custom?.customItem && <CustomItemDetail data={custom.customItem.data} onClose={() => setCustom(null)} />}
    </>
  )
}
