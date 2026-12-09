import type { ButtonHTMLAttributes } from 'react'

export type OnboardingButtonState = 'default' | 'hover' | 'pressed'

type OnboardingButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  state?: OnboardingButtonState
}

const forcedFill: Record<OnboardingButtonState, string> = {
  default: 'bg-surface-raised',
  hover: 'bg-surface',
  pressed: 'bg-surface-panel',
}

export function OnboardingButton({
  state,
  className,
  type = 'button',
  children,
  ...props
}: OnboardingButtonProps) {
  return (
    <button
      type={type}
      className={[
        'inline-flex h-12 w-full max-w-[342px] cursor-pointer items-center justify-center rounded-pill border border-line px-[22px] text-ink type-button',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
        state
          ? forcedFill[state]
          : 'bg-surface-raised hover:bg-surface active:bg-surface-panel',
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
