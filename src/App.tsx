import { HashRouter, Route, Routes } from 'react-router'
import { AuthProvider } from './auth/AuthProvider'
import { ActiveCampaignSync } from './lib/activeCampaign'
import { DmChangesInbox } from './lib/combatMessages'
import { CampaignDetail } from './pages/CampaignDetail'
import { LiveCombat } from './pages/LiveCombat'
import { Campaigns } from './pages/Campaigns'
import { Characters } from './pages/Characters'
import { CharacterForge } from './pages/CharacterForge'
import { CharacterSheet } from './pages/CharacterSheet'
import { CompendiumHub } from './pages/CompendiumHub'
import { DeityCompendium } from './pages/DeityCompendium'
import { DmShield } from './pages/DmShield'
import { DmTools } from './pages/DmTools'
import { ComingSoon } from './pages/ComingSoon'
import { Diagnostics } from './pages/Diagnostics'
import { ArmorCompendium, EquipmentCompendium, WeaponCompendium } from './pages/GearCompendiums'
import { Grimoire } from './pages/Grimoire'
import { Home } from './pages/Home'
import { IllustrationBook } from './pages/IllustrationBook'
import { ImportBackup } from './pages/ImportBackup'
import { ModePage } from './pages/ModePage'
import { ProficiencyCompendium } from './pages/ProficiencyCompendium'
import { KitCompendium } from './pages/KitCompendium'
import { MagicItemCompendium } from './pages/MagicItemCompendium'
import { MonsterCompendium } from './pages/MonsterCompendium'
import { TableGrimoire } from './pages/TableGrimoire'
import { CombatTracker } from './pages/CombatTracker'
import { PsionicCompendium } from './pages/PsionicCompendium'
import { RulesCompendium } from './pages/RulesCompendium'
import { Settings } from './pages/Settings'
import { SharedSheet } from './pages/SharedSheet'

// HashRouter: o GitHub Pages só serve arquivos estáticos; com rotas em "#/…"
// qualquer recarga de página continua funcionando.
export default function App() {
  return (
    <AuthProvider>
      {/* Campanha ativa do modo DM na conta (com login). */}
      <ActiveCampaignSync />
      <DmChangesInbox />
      <HashRouter>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/mode" element={<ModePage />} />
          <Route path="/diagnostics" element={<Diagnostics />} />
          <Route path="/compendium" element={<CompendiumHub />} />
          <Route path="/compendium/priest" element={<Grimoire key="divine" caster="divine" />} />
          <Route path="/compendium/mage" element={<Grimoire key="arcane" caster="arcane" />} />
          <Route path="/compendium/kits/priest" element={<KitCompendium key="Priest" group="Priest" />} />
          <Route path="/compendium/kits/wizard" element={<KitCompendium key="Wizard" group="Wizard" />} />
          <Route path="/compendium/kits/warrior" element={<KitCompendium key="Warrior" group="Warrior" />} />
          <Route path="/compendium/kits/rogue" element={<KitCompendium key="Rogue" group="Rogue" />} />
          <Route path="/compendium/kits/psionicist" element={<KitCompendium key="Psionicist" group="Psionicist" />} />
          <Route path="/compendium/kits/demihuman" element={<KitCompendium key="Demihuman" group="Demihuman" />} />
          <Route path="/compendium/deities" element={<DeityCompendium />} />
          <Route path="/compendium/proficiencies" element={<ProficiencyCompendium />} />
          <Route path="/compendium/rules" element={<RulesCompendium />} />
          <Route path="/compendium/magic-items" element={<MagicItemCompendium />} />
          <Route path="/compendium/psionics" element={<PsionicCompendium />} />
          <Route path="/compendium/weapons" element={<WeaponCompendium />} />
          <Route path="/compendium/armor" element={<ArmorCompendium />} />
          <Route path="/compendium/equipment" element={<EquipmentCompendium />} />
          <Route path="/compendium/illustrations" element={<IllustrationBook />} />
          <Route path="/compendium/illustrations/:chapter" element={<IllustrationBook />} />
          <Route path="/dm" element={<DmTools />} />
          <Route path="/dm/shield" element={<DmShield />} />
          <Route path="/dm/monsters" element={<MonsterCompendium />} />
          <Route path="/dm/tables" element={<TableGrimoire />} />
          <Route path="/dm/combat" element={<CombatTracker />} />
          <Route path="/characters" element={<Characters />} />
          <Route path="/characters/forge" element={<CharacterForge />} />
          <Route path="/characters/:id" element={<CharacterSheet />} />
          {/* A ficha compartilhada por link, sem login. */}
          <Route path="/s/:token" element={<SharedSheet />} />
          <Route path="/import" element={<ImportBackup />} />
          <Route path="/campaigns" element={<Campaigns />} />
          <Route path="/campaigns/:id" element={<CampaignDetail />} />
          <Route path="/campaigns/:id/combat" element={<LiveCombat />} />
          <Route path="*" element={<ComingSoon title="Not found" note="This page does not exist." />} />
        </Routes>
      </HashRouter>
    </AuthProvider>
  )
}
