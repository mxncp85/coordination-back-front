interface ChipProps {
  label: string
  count?: number
  on: boolean
  onClick: () => void
  className?: string
}

function Chip({ label, count, on, onClick, className = '' }: ChipProps) {
  return (
    <button
      type="button"
      className={`chip ${className}`.trim()}
      aria-pressed={on}
      onClick={onClick}
    >
      {label}
      {count !== undefined && <span className="chip-count"> {count}</span>}
    </button>
  )
}

export default Chip
