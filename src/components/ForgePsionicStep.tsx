import { useEffect, useState } from 'react'
import { editionOf, type PsionicEdition } from '../rules/psionicEditions'
import { psiWarriorRuleID } from '../rules/psiWarrior'
import { emptyPsionics, freeDefenseOf, isPsiWarrior } from '../rules/psionics'
import type { PlayerCharacter } from '../types/library'
import { ForgeEmbers, ForgeFooter, ForgeHelpButton, ForgeHelpNote } from './ForgeParts'
import { PsionicMap } from './PsionicMap'

// Etapa 8 do The Forge, só para psionicistas: a escolha de poderes no mapa
// mental (PsionicMap), gravando no mesmo bloco `psionics` que a aba Psionics
// da ficha usa.

const forgeBooks = { CPH: true, WatW: true, Dragon: false, HomeBrew: false }

export function ForgePsionicStep({
  draft,
  mutate,
  onBack,
  onFinish,
  creating,
  finishLabel = 'Create character',
  stepNumber,
}: {
  draft: PlayerCharacter
  mutate: (fn: (c: PlayerCharacter) => void) => void
  onBack: () => void
  onFinish: () => void
  creating: boolean
  /** Quem tem mais etapas depois desta (magias) avança em vez de criar. */
  finishLabel?: string
  stepNumber: number
}) {
  const [help, setHelp] = useState(false)
  const psiWarrior = isPsiWarrior(draft)
  const nav = { onBack, onNext: onFinish, nextLabel: creating ? 'Creating…' : finishLabel, ready: !creating }
  // Tribal Psionicist: começa com Mind Blank, fora das vagas.
  const free = freeDefenseOf(draft)
  const missing = !!free && !(draft.psionics?.defenseModes ?? []).includes(free)
  useEffect(() => {
    if (missing && free) mutate((c) => void (c.psionics = { ...emptyPsionics(), ...(c.psionics ?? {}), defenseModes: [...(c.psionics?.defenseModes ?? []), free] }))
  }, [missing, free, mutate])
  const setEdition = (edition: PsionicEdition) => mutate((c) => void (c.psionics = { ...emptyPsionics(), ...(c.psionics ?? {}), edition }))

  return (
    <section className="forge-step forge-hero">
      <ForgeEmbers />
      <ForgeFooter {...nav} top />

      <p className="forge-kicker">The Forge · Step {stepNumber}</p>
      <h2 className="forge-title mm-title">
        Awaken Your Mind
        <ForgeHelpButton open={help} onToggle={() => setHelp(!help)} />
      </h2>
      <p className="forge-sub">
        {psiWarrior
          ? 'Discipline has opened your mind. Choose the few powers that sharpen your senses, your body and your blows.'
          : 'Your mind is a map. Choose your primary discipline, then the sciences and devotions you have mastered — each new power grows out of the ones before it.'}
      </p>
      {help && psiWarrior && (
        <ForgeHelpNote ruleID={psiWarriorRuleID}>
          The psi warrior is a HomeBrew class with its own list of powers, in four disciplines that are all open from the start. Your level gives how
          many devotions and sciences you hold; there is no primary discipline and no power needs another one first.
        </ForgeHelpNote>
      )}
      {help && !psiWarrior && (
        <ForgeHelpNote ruleID="cpsih_ch01_advancement">
          Your level gives how many disciplines, sciences, devotions and defense modes you hold (CPsiH Table 4). Your first discipline is your primary:
          no other may ever hold as many sciences — or devotions — as it does. In every discipline you need twice as many devotions as sciences. Some
          powers need another power (or a level) first.
        </ForgeHelpNote>
      )}

      <PsionicMap character={draft} mutate={mutate} edition={psiWarrior ? 'original' : editionOf(draft.psionics)} onEdition={setEdition} startBooks={forgeBooks} forgetWithBook />

      <ForgeFooter {...nav} />
    </section>
  )
}
