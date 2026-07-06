import { useRef } from 'react'
import { useDestroyer } from '../hooks/useDestroyer'
import { TOOL_CURSORS, TOOLS_BY_ID } from '../lib/tools'
import { Toolbar } from './Toolbar'

interface DestroyerCanvasProps {
  image: HTMLImageElement
  onNewImage: () => void
}

export function DestroyerCanvas({ image, onNewImage }: DestroyerCanvasProps) {
  const baseRef = useRef<HTMLCanvasElement>(null)
  const damageRef = useRef<HTMLCanvasElement>(null)
  const fxRef = useRef<HTMLCanvasElement>(null)
  const d = useDestroyer(image, { baseRef, damageRef, fxRef })

  return (
    <div className="destroyer">
      <Toolbar
        current={d.tool}
        onSelect={d.setTool}
        onNewImage={onNewImage}
        onReset={d.reset}
        onSave={d.save}
        muted={d.muted}
        onToggleMute={d.toggleMute}
        scale={d.scale}
        onScaleChange={d.setScale}
      />

      <div className="stage">
        <div className="canvas-stack" data-tool={d.tool} title={TOOLS_BY_ID[d.tool].hint}>
          <canvas ref={baseRef} className="layer" />
          <canvas ref={damageRef} className="layer" />
          <canvas
            ref={fxRef}
            className="layer layer--fx"
            style={{ cursor: TOOL_CURSORS[d.tool] }}
            onPointerDown={d.onPointerDown}
            onPointerMove={d.onPointerMove}
            onPointerUp={d.onPointerUp}
            onPointerCancel={d.onPointerCancel}
            onPointerLeave={d.onPointerLeave}
          />
        </div>
      </div>
    </div>
  )
}
