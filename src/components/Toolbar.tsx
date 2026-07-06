import { TOOLS, type ToolId } from '../lib/tools'

interface ToolbarProps {
  current: ToolId
  onSelect: (id: ToolId) => void
  onNewImage: () => void
  onReset: () => void
  onSave: () => void
  muted: boolean
  onToggleMute: () => void
  scale: number
  onScaleChange: (value: number) => void
}

export function Toolbar({
  current,
  onSelect,
  onNewImage,
  onReset,
  onSave,
  muted,
  onToggleMute,
  scale,
  onScaleChange,
}: ToolbarProps) {
  return (
    <div className="toolbar">
      <div className="toolbar__tools">
        {TOOLS.map((tool, i) => (
          <button
            key={tool.id}
            type="button"
            className={`tool ${current === tool.id ? 'tool--active' : ''}`}
            onClick={() => onSelect(tool.id)}
            title={`${tool.name} — ${tool.hint} (${i + 1})`}
          >
            <span className="tool__icon" aria-hidden>
              {tool.icon}
            </span>
            <span className="tool__key">{i + 1}</span>
            <span className="tool__name">{tool.name}</span>
          </button>
        ))}
      </div>

      <div className="toolbar__actions">
        <label className="scale" title="Effect size">
          <span className="scale__label" aria-hidden>
            🔎
          </span>
          <input
            type="range"
            min={0.5}
            max={3}
            step={0.1}
            value={scale}
            onChange={(e) => onScaleChange(Number(e.target.value))}
            aria-label="Effect size"
          />
          <span className="scale__value">{scale.toFixed(1)}×</span>
        </label>
        <button type="button" className="action" onClick={onToggleMute} title="Toggle sound">
          {muted ? '🔇' : '🔊'}
        </button>
        <button type="button" className="action" onClick={onReset} title="Restore the image">
          ↺ Reset
        </button>
        <button type="button" className="action" onClick={onSave} title="Download as PNG">
          ⬇ Save
        </button>
        <button
          type="button"
          className="action action--primary"
          onClick={onNewImage}
          title="Choose another image"
        >
          🖼 New
        </button>
      </div>
    </div>
  )
}
