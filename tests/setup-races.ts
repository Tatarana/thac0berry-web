// Carrega as raças (thac0berry-data/data/races.json) antes de cada arquivo de teste
// (`--import` no script `test`): as regras de raça são síncronas e leem do registro de
// raceKit.ts, que no app é preenchido por `loadRaces()` antes do primeiro render.

import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { type MovementItem, setMovementItems } from '../src/rules/movement.ts'
import { setRaceData } from '../src/rules/raceKit.ts'

const source = resolve(process.env.DATA_DIR ?? join(import.meta.dirname, '..', '..', 'thac0berry-data', 'data'))
setRaceData(JSON.parse(readFileSync(join(source, 'races.json'), 'utf8')))

// Os itens mágicos que mudam o movimento, como scripts/build-data.mjs os separa.
type Row = { id: string; name: string; movement?: Omit<MovementItem, 'id' | 'name'> }
setMovementItems(
  readdirSync(source)
    .filter((f) => f.startsWith('magic_'))
    .flatMap((f) => (JSON.parse(readFileSync(join(source, f), 'utf8')) as Row[]).flatMap((i) => (i.movement ? [{ id: i.id, name: i.name, ...i.movement }] : []))),
)
