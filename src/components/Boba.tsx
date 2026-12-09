import bobaListening from '../assets/boba-listening.svg'
import bobaResting from '../assets/boba-resting.svg'
import bobaSteady from '../assets/boba-steady.svg'
import bobaThinking from '../assets/boba-thinking.svg'

export type BobaState = 'resting' | 'listening' | 'thinking' | 'steady'

const art: Record<BobaState, string> = {
  resting: bobaResting,
  listening: bobaListening,
  thinking: bobaThinking,
  steady: bobaSteady,
}

type BobaProps = {
  state?: BobaState
  className?: string
}

export function Boba({ state = 'resting', className }: BobaProps) {
  return (
    <img
      src={art[state]}
      width={96}
      height={88}
      alt=""
      className={['block h-[88px] w-[96px] max-w-none', className]
        .filter(Boolean)
        .join(' ')}
    />
  )
}
