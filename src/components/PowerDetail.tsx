import type { ReactNode } from 'react'
import { editionEffect, editionNames, editionPrerequisites, editionText, pspCostText, type PsionicEdition } from '../rules/psionicEditions'
import { Field, PaperModal, TextBlock } from './DetailBits'
import { ContentBlocks } from './RuleDetail'

// Um poder psiônico (schemas/psionic-power.schema.json; data/psionic-powers.json)
// e a ficha dele, usada no compêndio, no "Add a power" e na lista de poderes da ficha.

export interface PsionicPower {
  id: string
  title: string
  discipline: string
  powerTier: string
  /** Só estas classes aprendem o poder (HomeBrew: Psi Warrior); ausente = a regra do Psionicist. */
  exclusiveClasses?: string[]
  powerScore: { raw: string; baseAbility: string; modifier: number }
  pspCost: { initial: string; maintenance?: string | null; summary: string }
  tacticalCombat?: { mac: string } | null
  parameters: { range: string; preparationTime: string; areaOfEffect: string; prerequisites: string[] }
  description: {
    briefSummary: string
    fullText: string
    sections: { effect: string; powerScoreRollResults?: { powerScoreSuccess: string; criticalFailure20: string } | null }
  }
  sources: { book: string; page?: number | null }[]
}

export function PowerDetail({ power, edition: chosen = 'original', onClose, action }: { power: PsionicPower; edition?: PsionicEdition; onClose: () => void; /** Bloco para usar o poder (celular), acima da descrição. */ action?: ReactNode }) {
  // Poder HomeBrew tem uma versão só.
  const homeBrew = !!power.exclusiveClasses?.length
  const edition: PsionicEdition = homeBrew ? 'original' : chosen
  const full = power.description.sections.effect
  const effect = full && editionEffect(full, edition)
  // Os resultados do power score são do CPsiH: na versão revisada só aparecem quando o poder não tem texto revisado.
  const rolls = edition === 'original' || effect === full ? power.description.sections.powerScoreRollResults : null
  const { range, areaOfEffect, prerequisites } = power.parameters
  return (
    <PaperModal readable title={power.title} subtitle={`${power.discipline} · ${power.powerTier} · ${homeBrew ? `HomeBrew · ${power.exclusiveClasses!.join(', ')} only` : editionNames[edition]}`} onClose={onClose}>
      {action}
      <div className="detail-grid">
        {edition === 'original' ? <Field label="Power Score" value={power.powerScore.raw} /> : <Field label="MAC" value={power.tacticalCombat?.mac ?? '—'} />}
        <Field label="PSP Cost (initial/maint.)" value={pspCostText(power, edition)} />
        <Field label="Range" value={editionText(range, edition)} />
        <Field label="Preparation Time" value={power.parameters.preparationTime} />
        <Field label="Area of Effect" value={editionText(areaOfEffect, edition)} />
        <Field label="Prerequisites" value={editionPrerequisites(prerequisites, edition).join(', ')} />
        <Field label="Source" value={power.sources.map((source) => source.book).join(', ')} />
      </div>
      {/* O efeito traz títulos por livro e tabelas em markdown: mesmo leitor das regras. */}
      {effect && (
        <div className="detail-field">
          <span className="paper-label">Effect</span>
          <ContentBlocks content={effect} />
        </div>
      )}
      {rolls && (
        <>
          <TextBlock label="Power Score (exceptional success)" text={rolls.powerScoreSuccess} />
          <TextBlock label="Roll of 20 (critical failure)" text={rolls.criticalFailure20} />
        </>
      )}
    </PaperModal>
  )
}
