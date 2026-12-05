// Tabelas revisadas de wild talent do The Will and the Way (apêndice C), que o
// livro dá no lugar das Tabelas 12 e 13 do CPsiH (2026-12-04, opção no teste).
// A Tabela I sorteia a disciplina; II a VI, as devoções; VII, as ciências. No
// máximo três talentos (os pré-requisitos não contam).
//
// O texto minerado tinha erros de leitura, corrigidos aqui: "Ail-Round Vision",
// "Knew Course", "Adrenalin Control", "Recognition" (é Precognition) e, na
// Tabela II, as faixas sobrepostas de Hear Light, Know Course e Know Location
// (37, 38–44, 45–48).

export type WatwTableID = 'I' | 'II' | 'III' | 'IV' | 'V' | 'VI' | 'VII'

/** [até este resultado, o que sai] */
type Row = [number, string]

export const watwDisciplines: [number, WatwTableID][] = [
  [16, 'II'],
  [35, 'III'],
  [61, 'IV'],
  [70, 'V'],
  [94, 'VI'],
  [100, 'VII'],
]

export const watwTitles: Record<WatwTableID, string> = {
  I: 'Wild Disciplines',
  II: 'Clairsentience',
  III: 'Psychokinesis',
  IV: 'Psychometabolism',
  V: 'Psychoportation',
  VI: 'Telepathy',
  VII: 'Sciences',
}

/** Devoções: os poderes vão até 87; acima disso, os resultados especiais (iguais nas cinco). */
export const watwDevotions: Record<'II' | 'III' | 'IV' | 'V' | 'VI', Row[]> = {
  II: [
    [7, 'All-Round Vision'], [11, 'Bone Reading'], [17, 'Combat Mind'], [25, 'Danger Sense'], [28, 'Environment'],
    [34, 'Feel Moisture'], [35, 'Feel Sound'], [36, 'Feel Light'], [37, 'Hear Light'], [44, 'Know Course'],
    [48, 'Know Location'], [56, 'Know Direction'], [60, 'Poison Sense'], [64, 'Radial Navigation'], [65, 'See Magic'],
    [68, 'See Sound'], [70, 'See Ethereal'], [76, 'Sensitivity to Observation'], [78, 'Spirit Sense'],
    [81, "Watcher's Ward"], [87, 'Weather Prediction'],
  ],
  III: [
    [4, 'Animate Object'], [13, 'Animate Shadow'], [18, 'Ballistic Attack'], [21, 'Compact'], [29, 'Concentrate Water'],
    [33, 'Control Body'], [39, 'Control Flames'], [44, 'Control Sound'], [49, 'Control Light'], [52, 'Control Wind'],
    [54, 'Cryokinesis'], [57, 'Deflect'], [66, 'Levitation'], [69, 'Magnetize'], [71, 'Molecular Bonding'],
    [76, 'Molecular Agitation'], [80, 'Return Flight'], [85, 'Soften'], [87, 'Static Discharge'],
  ],
  IV: [
    [5, 'Absorb Disease'], [7, 'Accelerate'], [9, 'Adrenaline Control'], [10, 'Aging'], [14, 'Biofeedback'],
    [16, 'Body Control'], [17, 'Body Weaponry'], [22, 'Body Equilibrium'], [23, 'Carapace'], [28, 'Catfall'],
    [30, 'Cause Decay'], [31, 'Cause Sleep'], [39, 'Cell Adjustment'], [41, 'Chameleon Power'],
    [43, 'Chemical Simulation'], [46, 'Displacement'], [47, 'Double Pain'], [49, 'Ectoplasmic Form'],
    [55, 'Enhanced Strength'], [56, 'Expansion'], [61, 'Flesh Armor'], [65, 'Graft Weapon'], [69, 'Heightened Senses'],
    [70, 'Immovability'], [75, 'Lend Health'], [77, 'Mind Over Body'], [78, 'Pheromone Discharge'],
    [80, 'Photosynthesis'], [81, 'Reduction'], [84, 'Share Strength'], [86, 'Spider Touch'], [87, 'Suspend Animation'],
  ],
  V: [
    [5, 'Astral Projection'], [13, 'Blink'], [18, 'Dimension Blade'], [26, 'Dimension Walk'], [37, 'Dimensional Door'],
    [40, 'Dream Travel'], [44, 'Duo-Dimension'], [49, 'Ethereal Traveler'], [57, 'Phase'], [59, 'Phase Object'],
    [63, 'Pocket Dimension'], [69, 'Shadow Walk'], [71, 'Spatial Distortion'], [73, 'Teleport Lock'],
    [77, 'Teleport Object'], [81, 'Time Shift'], [82, 'Time Duplicate'], [87, 'Time/Space Anchor'],
  ],
  VI: [
    [7, 'Acceptance'], [8, 'Amnesia'], [9, 'Attraction'], [10, 'Aversion'], [11, 'Awe'], [16, 'Conceal Thoughts'],
    [18, 'Daydream'], [24, 'Empathy'], [29, 'ESP'], [30, 'False Sensory Input'], [32, 'Identity Penetration'],
    [33, 'Impossible Task'], [36, 'Incarnation Awareness'], [38, 'Inflict Pain'], [39, 'Invincible Foes'],
    [43, 'Invisibility'], [47, 'Life Detection'], [51, 'Mind Bar'], [59, 'Mind Blank'], [60, 'Phobia Amplification'],
    [61, 'Post-Hypnotic Suggestion'], [64, 'Psychic Messenger'], [65, 'Psychic Impersonation'], [66, 'Repugnance'],
    [70, 'Send Thoughts'], [71, 'Sensory Suppression'], [75, 'Sight Link'], [78, 'Sound Link'], [83, 'Suppress Fear'],
    [84, 'Synaptic Static'], [85, 'Taste Link'], [86, 'Telempathic Projection'], [87, 'Truthear'],
  ],
}

export interface ScienceGroup {
  discipline: string
  /** Faixa do grupo na Tabela VII; o último número é "Choose from above". */
  range: [number, number]
  rows: Row[]
}

export const watwSciences: ScienceGroup[] = [
  {
    discipline: 'Clairsentience',
    range: [1, 20],
    rows: [[2, 'Aura Sight'], [6, 'Clairaudience'], [10, 'Clairvoyance'], [14, 'Detection'], [15, 'Object Reading'], [17, 'Precognition'], [19, 'Sensitivity to Psychic Impressions']],
  },
  {
    discipline: 'Psychokinesis',
    range: [21, 37],
    rows: [[22, 'Detonate'], [24, 'Disintegrate'], [26, 'Kinetic Control'], [27, 'Molecular Rearrangement'], [29, 'Project Force'], [34, 'Telekinesis'], [35, 'Telekinetic Flight'], [36, 'Telekinetic Barrier']],
  },
  {
    discipline: 'Psychometabolism',
    range: [38, 56],
    rows: [[42, 'Animal Affinity'], [44, 'Complete Healing'], [45, 'Death Field'], [46, 'Energy Containment'], [47, 'Life Draining'], [49, 'Metamorphosis'], [50, 'Nerve Manipulation'], [51, 'Poison Simulation'], [52, 'Regenerate'], [55, 'Shadow-form']],
  },
  {
    discipline: 'Psychoportation',
    range: [57, 74],
    rows: [[58, 'Banishment'], [62, 'Probability Travel'], [63, 'Summon Planar Creature'], [69, 'Teleport'], [71, 'Teleport Other'], [72, 'Time Travel'], [73, 'Wormhole']],
  },
  {
    discipline: 'Telepathy',
    range: [75, 97],
    rows: [[77, 'Domination'], [84, 'Ejection'], [85, 'Fate Link'], [86, 'Hallucination'], [87, 'Mass Domination'], [92, 'Mindlink'], [93, 'Mindwipe'], [94, 'Probe'], [95, 'Superior Invisibility'], [96, 'Switch Personality']],
  },
]

export interface WatwRollTask {
  kind: 'roll'
  table: WatwTableID
  /** Resultados a partir deste são ignorados (rola de novo). Na Tabela I, vale para a tabela que ela indicar. */
  below?: number
  /** Tabela VII: só vale um resultado nesta faixa (a ciência de uma disciplina). */
  within?: [number, number]
}

export interface WatwChooseTask {
  kind: 'choose'
  tiers: ('Science' | 'Devotion')[]
  /** Os poderes entre os quais se escolhe. */
  from: string[]
  label: string
}

export type WatwTask = WatwRollTask | WatwChooseTask

export interface WatwResult {
  power: string | null
  tasks: WatwTask[]
  /** O resultado não vale: a mesma rolagem continua pendente. */
  ignored: boolean
}

const found = <T,>(rows: [number, T][], roll: number) => rows.find(([upTo]) => roll <= upTo)![1]

const ignored: WatwResult = { power: null, tasks: [], ignored: true }
const power = (name: string): WatwResult => ({ power: name, tasks: [], ignored: false })
const next = (...tasks: WatwTask[]): WatwResult => ({ power: null, tasks, ignored: false })

export function watwRoll(task: WatwRollTask, roll: number): WatwResult {
  const { table, below, within } = task
  if (table === 'I') {
    const to = found(watwDisciplines, roll)
    // A restrição de uma rolagem repetida passa à tabela indicada (a VII usa a dela, 98).
    return next({ kind: 'roll', table: to, ...(below == null ? {} : { below: to === 'VII' ? 98 : below }) })
  }
  if (below != null && roll >= below) return ignored
  if (within && (roll < within[0] || roll > within[1])) return ignored
  if (table === 'VII') {
    const group = watwSciences.find((g) => roll >= g.range[0] && roll <= g.range[1])
    if (group) {
      if (roll === group.range[1]) {
        return next({ kind: 'choose', tiers: ['Science'], from: group.rows.map(([, name]) => name), label: `Choose any ${group.discipline.toLowerCase()} science` })
      }
      return power(found(group.rows, roll))
    }
    const again: WatwRollTask = { kind: 'roll', table: 'VII', below: 98 }
    // 98–99: um poder desta tabela e depois um talento novo desde a Tabela I. 00: duas vezes nesta.
    return roll === 100 ? next(again, { ...again }) : next(again, { kind: 'roll', table: 'I' })
  }
  if (roll <= 87) return power(found(watwDevotions[table], roll))
  const here: WatwRollTask = { kind: 'roll', table, below: 88 }
  if (roll <= 90) {
    const from = watwDevotions[table].map(([, name]) => name)
    return next({ kind: 'choose', tiers: ['Devotion'], from, label: `Choose any ${watwTitles[table].toLowerCase()} devotion from Table ${table}` })
  }
  if (roll <= 94) return next(here, { ...here })
  if (roll <= 98) return next(here, { kind: 'roll', table: 'I', below: 88 })
  // 99–00: um poder desta tabela e uma ciência da mesma disciplina.
  const group = watwSciences.find((g) => g.discipline === watwTitles[table])!
  return next(here, { kind: 'roll', table: 'VII', within: group.range })
}

/** "Roll twice on this table", "roll on Table VII"...: o que anotar no registro. */
export const watwNote = (tasks: WatwTask[]) => tasks.map((t) => (t.kind === 'roll' ? `roll on Table ${t.table}` : 'your choice')).join(', ')

export const watwTalentLimit = 3
