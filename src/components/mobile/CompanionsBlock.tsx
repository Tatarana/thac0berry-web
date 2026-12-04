import { useState } from 'react'
import { createPortal } from 'react-dom'
import { loadMonsterIndex, type MonsterIndexEntry } from '../../data/monsters'
import { friendshipLimit, friendshipUsed, originLabels } from '../../rules/companions'
import type { Companion, PlayerCharacter } from '../../types/library'
import { MonsterDetail } from '../MonsterDetail'
import { Block, Pairs } from './parts'

// Os companheiros na consulta do celular: os números de combate à vista; o resto
// ao tocar no nome. Só leitura.

const filled = (v: string | number | null | undefined) => (v === null || v === undefined || v === '' ? '—' : v)

function Card({ x, onAbout }: { x: Companion; onAbout?: () => void }) {
  const [open, setOpen] = useState(false)
  const extras = (
    [
      ['Hit dice', x.hitDice],
      ['Size', x.size],
      ['Intelligence', x.intelligence],
      ['Special attacks', x.specialAttacks],
      ['Special defenses', x.specialDefenses],
      ['Tricks', (x.tricks ?? []).filter(Boolean).join(', ')],
      ['Notes', x.notes],
    ] as [string, string | null | undefined][]
  ).filter((e): e is [string, string] => !!e[1])
  return (
    <article className="qv-weapon qv-companion">
      <button type="button" className="qv-companion-name" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span>
          {x.name || x.species || 'Unnamed companion'}
          <small>{[x.name && x.species, x.origin && originLabels[x.origin]].filter(Boolean).join(' · ')}</small>
        </span>
        <em>
          {x.hitPointsCurrent}
          <i>/{x.hitPointsMax} HP</i>
        </em>
      </button>
      <Pairs
        rows={[
          ['AC · THAC0', `${filled(x.armorClass)} · ${filled(x.thac0)}`],
          ['Movement', filled(x.movement)],
          ['Attacks', filled(x.attacks)],
          ['Damage', filled(x.damage)],
        ]}
      />
      {open && (
        <>
          {extras.length > 0 && <Pairs rows={extras} />}
          {onAbout && (
            <button type="button" className="qv-companion-about" onClick={onAbout}>
              About this creature ›
            </button>
          )}
        </>
      )}
    </article>
  )
}

export function CompanionsBlock({ character: c }: { character: PlayerCharacter }) {
  const list = c.companions ?? []
  const [about, setAbout] = useState<MonsterIndexEntry | null>(null)
  const open = async (id: string) => {
    const entry = (await loadMonsterIndex()).find((m) => m.id === id)
    if (entry) setAbout(entry)
  }
  const friends = list.some((x) => x.origin === 'friendship')
  return (
    <Block title="Animal companions" note={friends ? `${friendshipUsed(c)} of ${friendshipLimit(c)} HD` : undefined}>
      {list.length === 0 && <p className="qv-hint">No animal companion yet. Add one on the paper sheet.</p>}
      {list.map((x) => (
        <Card key={x.id} x={x} onAbout={x.monsterID ? () => void open(x.monsterID!) : undefined} />
      ))}
      {about && createPortal(<MonsterDetail entry={about} onClose={() => setAbout(null)} />, document.body)}
    </Block>
  )
}
