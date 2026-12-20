import { useState } from 'react'
import type { AbilityScores, PlayerCharacter } from '../types/library'
import {
  abilityWarnings,
  groupRaces,
  matchRace,
  raceAbilityChoice,
  raceAdjustments,
  raceLabel,
  racesForGender,
  raceSettingWarning,
  applyRace,
  selectableRaces,
  chosenRaceAbility,
  setRaceAbilityChoice,
  type RaceName,
} from '../rules/raceKit'
import { genderOf, raceImages } from '../lib/forgeImages'
import { ForgeCard, ForgeEmbers, ForgeFooter, ForgeHelpButton, ForgeHelpNote } from './ForgeParts'
import { RaceDetail } from './RaceDetail'

// Etapa 4 do The Forge: as raças em cards ilustrados (mesmo ForgeCard do
// gênero). Só as raças do sexo escolhido na etapa 2 (Bariaur tem uma por
// sexo), só as jogáveis dos cenários da mesa (os mesmos da etapa de classe;
// raça de cenário em construção nunca entra), agrupadas por origem (PHB,
// subraças, cada cenário); a
// imagem é a do gênero escolhido. Escolher troca a raça desfazendo a anterior
// (applyRace) e mostra os seis atributos já ajustados. Avisos de faixa de
// atributo e de cenário aparecem, mas nunca bloqueiam (o mestre decide).

const abilityOrder: { key: keyof AbilityScores; abbr: string }[] = [
  { key: 'strength', abbr: 'STR' },
  { key: 'dexterity', abbr: 'DEX' },
  { key: 'constitution', abbr: 'CON' },
  { key: 'intelligence', abbr: 'INT' },
  { key: 'wisdom', abbr: 'WIS' },
  { key: 'charisma', abbr: 'CHA' },
]

const abbrOf = (key: keyof AbilityScores) => abilityOrder.find((a) => a.key === key)?.abbr ?? key

export function ForgeRaceStep({
  draft,
  mutate,
  settings,
  onNext,
  onBack,
}: {
  draft: PlayerCharacter
  mutate: (fn: (c: PlayerCharacter) => void) => void
  settings: string[]
  onNext: () => void
  onBack: () => void
}) {
  const [help, setHelp] = useState(false)
  const [about, setAbout] = useState(false)
  const current = matchRace(draft.race)
  const gender = genderOf(draft.sex)

  // Os atributos da etapa 1, sem os ajustes da raça escolhida agora: é contra
  // eles que cada raça é avaliada (faixa da Tabela 7).
  const baseScores: AbilityScores = { ...draft.abilities }
  if (current) for (const { ability, delta } of raceAdjustments(current, draft.raceAbilityChoice)) (baseScores[ability] as number) -= delta

  const warningsFor = (race: RaceName): string[] => {
    const setting = settings.length ? raceSettingWarning(race, settings) : null // filtro vazio = todos
    return [...abilityWarnings(race, baseScores), ...(setting ? [setting] : [])]
  }

  // A raça já escolhida continua à vista mesmo se o filtro mudar depois.
  const forGender = new Set(racesForGender(gender))
  const groups = groupRaces(selectableRaces(settings, current).filter((race) => forGender.has(race)))
  const chosenWarnings = current ? warningsFor(current) : []
  const chosenDeltas = current ? raceAdjustments(current, draft.raceAbilityChoice) : []
  // Ajuste à escolha da raça escolhida (Stout: +1 DEX ou CON).
  const chosenChoice = current ? raceAbilityChoice(current) : null
  const chosenAbility = current ? chosenRaceAbility(current, draft.raceAbilityChoice) : null

  // Back / Next no topo e no fim da etapa (o mesmo rodapé).
  const nav = { onBack, onNext, nextLabel: 'Next: Alignment →', ready: !!current }

  return (
    <section className="forge-step forge-hero">
      <ForgeEmbers />
      <ForgeFooter {...nav} top />

      <p className="forge-kicker">The Forge · Step 4</p>
      <h2 className="forge-title">
        Choose Your Kindred
        <ForgeHelpButton open={help} onToggle={() => setHelp(!help)} />
      </h2>
      <p className="forge-sub">The kindreds follow the campaign settings you picked at the start. A kindred that strains against your scores only warns you.</p>
      {help && (
        <ForgeHelpNote ruleID="phb_ch02_character_race_tables">
          The race adjusts your ability scores the moment you choose it, and you can change your mind freely — the previous race&rsquo;s adjustments are undone
          first. A &ldquo;!&rdquo; marks a race whose ability ranges your scores don&rsquo;t meet, or one from a setting outside the core rules; you can still
          take it.
        </ForgeHelpNote>
      )}

      <div className="rule" aria-hidden="true">
        <span className="rule-gem" />
      </div>

      {groups.map(({ group, races }) => (
        <div key={group} className="forge-race-group">
          {groups.length > 1 && <p className="forge-panel-label">{group}</p>}
          <div className="forge-card-grid">
            {races.map((race) => {
              const warnings = warningsFor(race)
              // Com ajuste à escolha, o card mostra "+1 DEX/CON" em vez do padrão.
              const choice = raceAbilityChoice(race)
              const choiceKey = choice ? (choice.options[0].toLowerCase() as keyof AbilityScores) : null
              const deltas = raceAdjustments(race).filter((d) => !(choice && d.ability === choiceKey && d.delta === choice.modifier))
              return (
                <ForgeCard
                  key={race}
                  image={raceImages(race, gender)}
                  alt={raceLabel(race)}
                  label={raceLabel(race)}
                  chosen={current === race}
                  dimmed={!!current && current !== race}
                  flag={warnings.length > 0 ? warnings.join(' ') : undefined}
                  onClick={() => mutate((c) => applyRace(c, race))}
                >
                  <span className="adj-pills">
                    {choice && (
                      <span className="adj-pill adj-up">
                        {choice.modifier > 0 ? '+' : '−'}
                        {Math.abs(choice.modifier)} {choice.options.map((o) => o.slice(0, 3).toUpperCase()).join('/')}
                      </span>
                    )}
                    {deltas.length === 0 && !choice ? (
                      <span className="adj-pill">no adjustment</span>
                    ) : (
                      deltas.map(({ ability, delta }) => (
                        <span key={ability} className={delta > 0 ? 'adj-pill adj-up' : 'adj-pill adj-down'}>
                          {delta > 0 ? '+' : '−'}
                          {Math.abs(delta)} {abbrOf(ability)}
                        </span>
                      ))
                    )}
                  </span>
                </ForgeCard>
              )
            })}
          </div>
        </div>
      ))}

      {current && (
        <div className="race-outcome">
          <p className="forge-kicker">{raceLabel(current)} · your ability scores</p>
          <div className="mini-gems">
            {abilityOrder.map(({ key, abbr }) => {
              const delta = chosenDeltas.find((d) => d.ability === key)?.delta ?? 0
              return (
                <div key={key} className={delta > 0 ? 'mini-gem mini-gem-up' : delta < 0 ? 'mini-gem mini-gem-down' : 'mini-gem'}>
                  <svg viewBox="0 0 100 115" preserveAspectRatio="none" aria-hidden="true">
                    <polygon points="50,3 94,28 94,87 50,112 6,87 6,28" />
                  </svg>
                  <span className="mini-gem-abbr">{abbr}</span>
                  <span className="mini-gem-value">{draft.abilities[key] as number}</span>
                  {delta !== 0 && (
                    <span className="mini-gem-delta">
                      {delta > 0 ? '+' : '−'}
                      {Math.abs(delta)}
                    </span>
                  )}
                </div>
              )
            })}
          </div>
          {chosenChoice && (
            <div className="race-choice" role="group" aria-label="Racial ability bonus">
              <span className="forge-panel-label">Racial bonus</span>
              {chosenChoice.options.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  className={chosenAbility === opt ? 'mm-chip mm-chip-on' : 'mm-chip'}
                  aria-pressed={chosenAbility === opt}
                  onClick={() => mutate((c) => setRaceAbilityChoice(c, opt))}
                >
                  {chosenChoice.modifier > 0 ? '+' : '−'}
                  {Math.abs(chosenChoice.modifier)} {opt}
                </button>
              ))}
            </div>
          )}
          <button type="button" className="forge-help-rule" onClick={() => setAbout(true)}>
            About {raceLabel(current)}
          </button>
          {about && <RaceDetail race={current} onClose={() => setAbout(false)} />}
          {chosenWarnings.map((w) => (
            <p key={w} className="forge-warn-line">
              ! {w}
            </p>
          ))}
        </div>
      )}

      <ForgeFooter {...nav} />
    </section>
  )
}
