import type { ButtonHTMLAttributes } from 'react'
import switchOff from '../assets/switch-off.svg'
import switchOn from '../assets/switch-on.svg'

type SwitchProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onChange'> & {
  checked?: boolean
  onCheckedChange?: (checked: boolean) => void
}

export function Switch({
  checked = false,
  onCheckedChange,
  className,
  onClick,
  ...props
}: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      className={[
        'inline-flex cursor-pointer border-0 bg-transparent p-0',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      onClick={(event) => {
        onClick?.(event)
        if (!event.defaultPrevented) onCheckedChange?.(!checked)
      }}
      {...props}
    >
      <img
        src={checked ? switchOn : switchOff}
        width={51}
        height={31}
        alt=""
        className="block h-[31px] w-[51px] max-w-none"
      />
    </button>
  )
}
