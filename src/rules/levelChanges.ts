// "Level Changes" curto (2026-12-12): em vez de um item por nível, o ritmo
// ("every 2 (3–17)"). Só para a tela: o que se grava na ficha continua sendo o
// texto longo de levelChanges (rules.ts), igual ao do iPad.

import type { LevelChangesTable } from '../types/library.ts'
import { proficiencyRow, resolveRule, type RuleContext } from './rules.ts'

type Row = LevelChangesTable['thac0']
export type ShortRow = Row & { detail?: string }

/** Slots do kit que mudam o ritmo (só valem em classe única). */
export interface KitPaces {
  weapon?: { initial?: number | null; additional?: number | null } | null
  nonweapon?: { initial?: number | null; bonus?: number | null; perLevels?: number | null } | null
}

/** Passo regular vira ritmo; irregular, a lista de níveis. */
export function rhythm(levels: number[], range = true): string {
  const step = levels.length > 1 ? levels[1] - levels[0] : 0
  if (step < 1 || levels.some((l, i) => i > 0 && l - levels[i - 1] !== step)) return levels.join(', ')
  const every = step === 1 ? 'every level' : `every ${step}`
  return range ? `${every} (${levels[0]}–${levels[levels.length - 1]})` : every
}

const signed = (n: number) => (n > 0 ? `+${n}` : `−${Math.abs(n)}`)

/** Os níveis (2–20) em que a regra muda, com o valor novo. */
function changes(key: 'thac0' | 'savingThrows', ctx: Omit<RuleContext, 'level'>) {
  const points: { level: number; value: unknown; delta: number | null }[] = []
  let previous: unknown = null
  for (let level = 1; level <= 20; level++) {
    const value: unknown = resolveRule(key, { ...ctx, level })
    if (value === null) continue
    if (previous !== null && JSON.stringify(previous) !== JSON.stringify(value)) {
      points.push({ level, value, delta: typeof previous === 'number' && typeof value === 'number' ? value - previous : null })
    }
    previous = value
  }
  return points
}

const join = (parts: string[]) => parts.filter(Boolean).join(' / ')

/**
 * A tabela curta. `classes`: as do multiclasse (THAC0 e saves mostram um ritmo
 * por classe; as proficiências, o mais rápido, como na contagem de slots).
 */
export function shortLevelChanges(classes: string[], abilities: RuleContext['abilities'], kit: KitPaces = {}): Record<keyof LevelChangesTable, ShortRow> {
  const multi = classes.length > 1
  const rowsOf = (key: 'thac0' | 'savingThrows') => classes.map((characterClass) => changes(key, { characterClass: characterClass as RuleContext['characterClass'], abilities })).filter((p) => p.length > 0)
  const thac0 = rowsOf('thac0')
  const saves = rowsOf('savingThrows')
  const by = (points: ReturnType<typeof changes>) => {
    const all = points.map((p) => (p.delta === null ? '?' : signed(p.delta)))
    return all.every((d) => d === all[0]) ? all[0] : all.join(', ')
  }

  const paces = (kind: 'weapon' | 'nonweapon'): ShortRow => {
    const every = classes.map((characterClass) => {
      const row = proficiencyRow(characterClass)
      let pace = Number((kind === 'weapon' ? row?.levelsWeapon : row?.levelsNonweapon) ?? 0)
      if (!multi && kind === 'weapon' && kit.weapon?.initial != null) pace = kit.weapon.additional ?? 0
      if (!multi && kind === 'nonweapon' && kit.nonweapon?.perLevels != null) pace = kit.nonweapon.perLevels
      return pace
    })
    const fastest = Math.min(...every.filter((n) => n > 0))
    if (!Number.isFinite(fastest)) return { by: '', atLevels: '' }
    const levels = Array.from({ length: Math.floor(20 / fastest) }, (_, i) => (i + 1) * fastest)
    return { by: '+1', atLevels: rhythm(levels), detail: `A new slot at levels ${levels.join(', ')}` }
  }

  return {
    thac0: {
      by: join(thac0.map(by)),
      atLevels: join(thac0.map((p) => rhythm(p.map((x) => x.level), !multi))),
      detail: join(thac0.map((p) => p.map((x) => `${x.level} → ${x.value}`).join(', '))),
    },
    savingThrows: {
      by: '',
      atLevels: join(saves.map((p) => rhythm(p.map((x) => x.level), !multi))),
      detail: join(saves.map((p) => `Improve at levels ${p.map((x) => x.level).join(', ')}`)),
    },
    weaponProficiencies: paces('weapon'),
    nonWeaponProficiencies: paces('nonweapon'),
  }
}
