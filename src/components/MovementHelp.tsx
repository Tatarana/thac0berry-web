import type { PlayerCharacter } from '../types/library'
import { useCombatMovement, useLoad } from '../lib/campaignRules'
import { combatMovementText } from '../rules/combatMovement'
import { loadLabel, movementPaces } from '../rules/encumbrance'
import { ownMovementSource } from '../rules/movement'
import { RuleLink } from './RuleLink'

/** O "?" do Movement: de onde sai cada número (raça, itens mágicos, carga) e o que ele mede. */
export function MovementHelp({ c }: { c: PlayerCharacter }) {
  const load = useLoad(c)
  const combat = useCombatMovement(c)
  const { items, move, computed } = movementPaces(c, load)
  const counted = items.parts.filter((p) => !p.ignored)
  const others = items.parts.filter((p) => p.ignored)
  return (
    <RuleLink ruleID="phb_ch14_movement" title="Your movement">
      <table className="ac-rationale movement-help">
        <tbody>
          <tr>
            <td>{ownMovementSource(c)}</td>
            <td>{items.own}</td>
          </tr>
          {counted.map((p) => (
            <tr key={p.id}>
              <td>
                {p.name}
                {p.note && <small>{p.note}</small>}
              </td>
              <td>{p.effect}</td>
            </tr>
          ))}
          <tr>
            <td>
              <b>Base movement</b>
            </td>
            <td>
              <b>{items.value}</b>
            </td>
          </tr>
          {load && (
            <tr>
              <td>
                {loadLabel[load.category]}
                {load.category !== 'unencumbered' && ' load'}
                <small>
                  {load.total} lb carried.{' '}
                  {items.ownWeightRule ? `${items.baseItem} has its own weight rule, already counted.` : move === items.value ? `No effect up to ${load.freeUpTo} lb.` : 'Slows you down.'}
                </small>
              </td>
              <td>{move}</td>
            </tr>
          )}
          <tr>
            <td>Jog, twice that</td>
            <td>{computed.jog}</td>
          </tr>
          <tr>
            <td>Run, 3 to 5 times that</td>
            <td>
              {computed.runX3} / {computed.runX4} / {computed.runX5}
            </td>
          </tr>
        </tbody>
      </table>
      <p>
        {move} means {move * 10} yards per minute outdoors, or {move * 10} feet per minute in a dungeon.
      </p>
      {others.length > 0 && (
        <>
          <p>Not counted now:</p>
          <ul>
            {others.map((p) => (
              <li key={p.id}>
                {p.name} ({p.effect}): {p.ignored}.
              </li>
            ))}
          </ul>
        </>
      )}
      {!load && <p>The weight you carry is not counted: the campaign does not use the Encumbrance rule.</p>}
      {combat && (
        <>
          <p>
            <b>Combat</b> uses another scale: 5-foot squares in a 10–15 second round. It starts from the same base and adds the Strength and Dexterity adjustments:{' '}
            {combatMovementText(combat)}.
          </p>
          <table className="ac-rationale movement-help">
            <tbody>
              {combat.moves.map((x) => (
                <tr key={x.kind}>
                  <td>
                    {x.label}
                    <small>{x.note}</small>
                  </td>
                  <td>
                    {x.squares} ({x.feet} ft)
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="movement-help-rule">
            The rule, in Combat &amp; Tactics: <RuleLink ruleID="poct_ch01_movement" />
          </p>
        </>
      )}
      <p>What you write by hand in Jog, Run or Movement Rate takes the place of the calculated number.</p>
    </RuleLink>
  )
}
