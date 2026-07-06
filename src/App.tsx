import { useState } from 'react'
import { StartScreen } from './components/StartScreen'
import { DestroyerCanvas } from './components/DestroyerCanvas'
import './App.css'

function App() {
  const [image, setImage] = useState<HTMLImageElement | null>(null)

  return (
    <div className="app">
      {image ? (
        <DestroyerCanvas image={image} onNewImage={() => setImage(null)} />
      ) : (
        <StartScreen onImage={setImage} />
      )}
    </div>
  )
}

export default App
