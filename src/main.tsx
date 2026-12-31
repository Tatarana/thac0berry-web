import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { loadMovementItems } from './data/magicItems.ts'
import { loadRaces } from './data/races.ts'
import { preloadSiteImages } from './lib/siteImages.ts'

const root = createRoot(document.getElementById('root')!)

// As regras de raça são síncronas e leem do registro de raceKit.ts: as raças
// (races.json) são carregadas antes do primeiro render. O mesmo vale para os itens
// mágicos que mudam o movimento (magic-movement.json).
// A lista de imagens do site começa a carregar já, em paralelo, sem travar o render.
preloadSiteImages()
Promise.all([loadRaces(), loadMovementItems()])
  .then(() => {
    root.render(
      <StrictMode>
        <App />
      </StrictMode>,
    )
  })
  .catch((error: unknown) => {
    console.error(error)
    root.render(<p style={{ padding: '2rem' }}>Could not load the game data. Check your connection and reload the page.</p>)
  })
