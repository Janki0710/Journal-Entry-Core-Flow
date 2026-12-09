import type { ButtonHTMLAttributes } from 'react'

export type ButtonStyle = 'primary' | 'secondary' | 'quiet'

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  buttonStyle?: ButtonStyle
}

const styles: Record<ButtonStyle, string> = {
  primary:
    'inline-flex h-12 items-center justify-center rounded-pill bg-action px-[22px] text-on-action type-button',
  secondary:
    'inline-flex h-12 items-center justify-center rounded-pill border-[1.5px] border-ink bg-transparent px-[22px] text-ink type-button',
  quiet:
    'inline-flex h-11 items-center justify-center bg-transparent px-0 font-text text-[15px] leading-5 font-semibold text-ink underline',
}

export function Button({
  buttonStyle = 'primary',
  className,
  type = 'button',
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={[
        styles[buttonStyle],
        'cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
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
