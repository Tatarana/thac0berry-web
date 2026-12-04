import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { loadData } from '../../data/load'
import type { Proficiency } from '../../data/proficiencies'
import { classProgress, isMultiClass } from '../../rules/multiclass'
import { proficiencyInCompendium } from '../../rules/proficiencyLookup'
import type { PlayerCharacter } from '../../types/library'
import { ProficiencyDetail } from '../ProficiencyDetail'
import { nextLevelText } from '../sheetRows'
import { Block, Pairs, Row } from './parts'

// A aba More da consulta no celular: proficiências, quem é o personagem,
// história, experiência e companhia. Só leitura.

export function MoreTab({ character: c, onNotebook, onPaper }: { character: PlayerCharacter; onNotebook?: () => void; onPaper: { label: string; open: () => void } }) {
  const skills = (c.proficiencies ?? []).filter((p) => p.name)
  const [proficiencies, setProficiencies] = useState<Proficiency[]>([])
  const [proficiency, setProficiency] = useState<Proficiency | null>(null)
  const hasSkills = skills.length > 0

  useEffect(() => {
    if (!hasSkills) return
    let cancelled = false
    void loadData<Proficiency[]>('proficiencies.json').then((list) => {
      if (!cancelled) setProficiencies(list)
    })
    return () => {
      cancelled = true
    }
  }, [hasSkills])

  const facts = (
    [
      ['Player', c.playerName],
      ['Gender', c.sex],
      ['Age', c.age],
      ['Birth date', c.birthDate],
      ['Birth rank', c.birthRank],
      ['Height', c.height],
      ['Weight', c.weight],
      ['Hair', c.hair],
      ['Eyes', c.eyes],
      ['Skin', c.skin],
      ['Vision', c.vision],
      ['Handedness', c.handedness],
      ['Nationality', c.nationality],
      ['Homeland', c.placeOfOrigin],
      ['Deity', c.deity],
    ] as [string, string | null | undefined][]
  ).filter((x): x is [string, string] => !!x[1]?.trim())
  const texts = (
    [
      ['Racial abilities', c.racialAbilities],
      ['Personality', c.personality],
      ['Background', c.backgroundHistory],
    ] as const
  ).filter((x): x is [(typeof x)[0], string] => !!x[1]?.trim())
  const company = (c.allies ?? []).filter((a) => a.trim())
  const languages = (c.languages ?? []).filter((l) => l.trim())
  const experience = (
    [
      ['Total', c.experience.toLocaleString('en-US')],
      isMultiClass(c) ? null : ['Next level', nextLevelText(c)],
      ['Kit modifier', c.xpKitModifier],
      ['Ability bonus', c.xpAbilityBonus],
      ['Subrace modifier', c.xpSubraceModifier],
      ['Level limit', c.xpLevelLimit],
      ['Hit points by level', c.hitPointsByLevel],
    ] as ([string, string | null | undefined] | null)[]
  ).filter((x): x is [string, string] => !!x?.[1]?.trim())

  return (
    <>
      <Block title="Proficiencies">
        {skills.length === 0 && <p className="qv-hint">No proficiencies on the sheet.</p>}
        <ul className="qv-rows">
          {skills.map((p, i) => {
            const found = proficiencyInCompendium(p, proficiencies)
            return (
              <Row
                key={p.id ?? i}
                name={p.name!}
                detail={p.grantedBy ? `from ${p.grantedBy.name}` : undefined}
                side={p.target?.trim() || undefined}
                onOpen={found ? () => setProficiency(found) : undefined}
              />
            )
          })}
        </ul>
      </Block>

      {(languages.length > 0 || company.length > 0) && (
        <Block title="Company">
          {languages.length > 0 && <Pairs rows={[['Languages', languages.join(', ')]]} />}
          {company.length > 0 && <Pairs rows={[['Allies and henchmen', company.join(', ')]]} />}
        </Block>
      )}

      {facts.length > 0 && (
        <Block title="Description">
          <Pairs rows={facts} />
        </Block>
      )}

      {texts.map(([title, text]) => (
        <Block key={title} title={title}>
          <p className="qv-text">{text}</p>
        </Block>
      ))}

      <Block title="Experience">
        <Pairs rows={experience} />
        {isMultiClass(c) && (
          <Pairs rows={classProgress(c).map((p) => [p.characterClass, `${p.xp.toLocaleString('en-US')}${p.next !== null ? ` of ${p.next.toLocaleString('en-US')}` : ''}${p.ready ? ' ✓' : ''}`])} />
        )}
      </Block>

      <div className="qv-more">
        {onNotebook && (
          <button type="button" onClick={onNotebook}>
            Notebook ›
          </button>
        )}
        <button type="button" onClick={onPaper.open}>
          {onPaper.label} ›
        </button>
      </div>

      {proficiency && createPortal(<ProficiencyDetail proficiency={proficiency} onClose={() => setProficiency(null)} />, document.body)}
    </>
  )
}
