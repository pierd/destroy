import { useRef, useState } from 'react'

interface StartScreenProps {
  onImage: (image: HTMLImageElement) => void
}

const canScreenshot =
  typeof navigator !== 'undefined' &&
  !!navigator.mediaDevices &&
  typeof navigator.mediaDevices.getDisplayMedia === 'function'

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })
}

export function StartScreen({ onImage }: StartScreenProps) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleFile = async (file: File | undefined) => {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setError('That file is not an image.')
      return
    }
    setError(null)
    const url = URL.createObjectURL(file)
    try {
      const img = await loadImage(url)
      onImage(img)
    } catch {
      setError('Could not load that image.')
    }
  }

  const takeScreenshot = async () => {
    setError(null)
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false,
      })
      const track = stream.getVideoTracks()[0]
      const video = document.createElement('video')
      video.srcObject = stream
      video.muted = true
      await video.play()
      // give the frame a moment to paint
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))

      const canvas = document.createElement('canvas')
      canvas.width = video.videoWidth
      canvas.height = video.videoHeight
      canvas.getContext('2d')?.drawImage(video, 0, 0)
      track.stop()

      const img = await loadImage(canvas.toDataURL('image/png'))
      onImage(img)
    } catch (err) {
      if (err instanceof DOMException && err.name === 'NotAllowedError') return // user cancelled
      setError('Screen capture failed or was blocked.')
    }
  }

  return (
    <div className="start">
      <header className="start__header">
        <h1 className="start__title">
          <span aria-hidden>💥</span> Desktop Destroyer
        </h1>
        <p className="start__subtitle">
          Load a picture, then wreck it with the nine classic tools.
        </p>
      </header>

      <div
        className={`dropzone ${dragging ? 'dropzone--active' : ''}`}
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragging(false)
          void handleFile(e.dataTransfer.files[0])
        }}
        onClick={() => fileRef.current?.click()}
      >
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => void handleFile(e.target.files?.[0])}
        />
        <span className="dropzone__icon" aria-hidden>
          🖼
        </span>
        <span className="dropzone__text">
          <strong>Upload an image</strong>
          <span>Click to browse or drop a file here</span>
        </span>
      </div>

      {canScreenshot && (
        <>
          <div className="start__or">or</div>
          <button type="button" className="screenshot-btn" onClick={() => void takeScreenshot()}>
            <span aria-hidden>🖥</span> Take a screenshot
            <small>Shares your screen to grab a single frame</small>
          </button>
        </>
      )}

      {error && <p className="start__error">{error}</p>}

      <footer className="start__footer">
        A tribute remake · lessismore.studio
      </footer>
    </div>
  )
}
