import { TOOLS, type ToolId } from '../lib/tools'

interface ToolbarProps {
  current: ToolId
  onSelect: (id: ToolId) => void
  onNewImage: () => void
  onReset: () => void
  onSave: () => void
  muted: boolean
  onToggleMute: () => void
}

export function Toolbar({
  current,
  onSelect,
  onNewImage,
  onReset,
  onSave,
  muted,
  onToggleMute,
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
