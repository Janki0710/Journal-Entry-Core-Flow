import type { ButtonHTMLAttributes } from 'react'

type MoodChipProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  selected?: boolean
}

export function MoodChip({
  selected = false,
  className,
  type = 'button',
  children,
  ...props
}: MoodChipProps) {
  return (
    <button
      type={type}
      aria-pressed={selected}
      className={[
        'inline-flex h-11 items-center justify-center rounded-pill border-[1.5px] px-4',
        'cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
        selected
          ? 'border-action bg-action font-bold text-[13px] leading-[18px] text-on-action'
          : 'border-line-input bg-transparent type-label text-ink',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...props}
    >
      {children}
    </button>
  )
}
