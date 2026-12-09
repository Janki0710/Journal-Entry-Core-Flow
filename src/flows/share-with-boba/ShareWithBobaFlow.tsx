import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type ChangeEvent,
  type ReactNode,
  type RefObject,
} from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import iconCheck from '../../assets/icon-check.svg'
import iconLock from '../../assets/icon-lock.svg'
import iconMic from '../../assets/icon-mic.svg'
import iconSend from '../../assets/icon-send.svg'
import {
  Boba,
  type BobaState,
  Button,
  MoodChip,
  Switch,
} from '../../components'
import {
  BOBA_LIVE_REPLIES,
  BOBA_NOTE_SUGGESTION,
  CHAT_SCRIPT,
  HOME_NOW,
  MOODS,
  SEED_EARLIER_ENTRIES,
  VOICE_DICTATION_MS_PER_WORD,
  VOICE_DICTATION_WORDS,
} from './constants'

function dictationDelayAfterWord(word: string) {
  const base = VOICE_DICTATION_MS_PER_WORD
  if (/[.!?]["']?$/.test(word)) return Math.round(base * 1.4)
  if (/[,;]["']?$/.test(word)) return Math.round(base * 1.12)
  if (word.includes('—')) return Math.round(base * 1.2)
  return base
}

type WritingFieldHandle = {
  focus: (options?: { atEnd?: boolean }) => void
}

type Step = 'home' | 'write' | 'saved' | 'chat' | 'wrapUp'

type EarlierEntry = {
  id: string
  title: string
  body: string
  preview: string
  dateLabel: string
  bobaRemembers: boolean
  note?: string
}

type NoteDecision = 'idle' | 'added' | 'skipped'

type ChatMessage =
  | { id: string; kind: 'boba'; text: string }
  | { id: string; kind: 'user'; text: string }
  | { id: string; kind: 'thinking' }

const STEP_INDEX: Record<Step, number> = {
  home: 0,
  write: 1,
  saved: 2,
  chat: 3,
  wrapUp: 4,
}

const SCREEN_SPRING = { type: 'spring' as const, stiffness: 420, damping: 38 }
const SHEET_SPRING = { type: 'spring' as const, stiffness: 380, damping: 32 }
const BUBBLE_SPRING = { type: 'spring' as const, stiffness: 520, damping: 34 }

function TapPress({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  const reduceMotion = useReducedMotion()

  return (
    <motion.div
      className={className}
      whileTap={reduceMotion ? undefined : { scale: 0.97 }}
    >
      {children}
    </motion.div>
  )
}

function formatPreview(body: string) {
  const trimmed = body.trim()
  if (trimmed.length <= 140) return trimmed
  return `${trimmed.slice(0, 137)}…`
}

function deriveTitleFromBody(body: string) {
  const line = body.trim().split('\n')[0]?.trim() ?? ''
  if (!line) return 'Untitled entry'

  const words = line.split(/\s+/).slice(0, 8).join(' ')
  if (words.length <= 48) return words
  return `${words.slice(0, 45)}…`
}

function currentDateLabel() {
  return HOME_NOW.date.replace(', ', ' · ')
}

function prependEarlierEntry(
  entries: EarlierEntry[],
  entry: EarlierEntry,
): EarlierEntry[] {
  return [entry, ...entries.filter((item) => item.id !== entry.id)]
}

function StatusSignalIcon() {
  return (
    <svg
      width="18"
      height="12"
      viewBox="0 0 18 12"
      fill="currentColor"
      aria-hidden
      className="opacity-90"
    >
      <rect x="0" y="7" width="3" height="5" rx="0.5" />
      <rect x="5" y="5" width="3" height="7" rx="0.5" />
      <rect x="10" y="2.5" width="3" height="9.5" rx="0.5" />
      <rect x="15" y="0" width="3" height="12" rx="0.5" />
    </svg>
  )
}

function StatusWifiIcon() {
  return (
    <svg
      width="17"
      height="12"
      viewBox="0 0 17 12"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.35"
      strokeLinecap="round"
      aria-hidden
      className="opacity-90"
    >
      <path d="M1.5 4.2c4-3.6 10-3.6 14 0" />
      <path d="M4.2 7.1c2.4-2.2 6.2-2.2 8.6 0" />
      <path d="M7.1 9.9c1.1-1 2.7-1 3.8 0" />
      <circle cx="8.5" cy="11" r="0.9" fill="currentColor" stroke="none" />
    </svg>
  )
}

function StatusBatteryIcon() {
  return (
    <svg width="27" height="13" viewBox="0 0 27 13" fill="none" aria-hidden>
      <rect
        x="0.75"
        y="1.25"
        width="22"
        height="10.5"
        rx="2.2"
        stroke="currentColor"
        strokeWidth="1.2"
        className="opacity-90"
      />
      <path
        d="M24.5 4.6v3.8c.8-.3 1.3-1 1.3-1.9s-.5-1.6-1.3-1.9Z"
        fill="currentColor"
        className="opacity-90"
      />
      <rect
        x="2.25"
        y="3.25"
        width="17"
        height="6.5"
        rx="1.2"
        fill="currentColor"
        className="opacity-90"
      />
    </svg>
  )
}

function PhoneChrome() {
  return (
    <>
      <div
        className="pointer-events-none absolute inset-x-0 top-0 z-20"
        aria-hidden
      >
        <div className="absolute left-1/2 top-[10px] h-[34px] w-[126px] -translate-x-1/2 rounded-pill bg-neutral-900" />

        <div className="flex items-center justify-between px-7 pt-[16px] text-[15px] font-semibold leading-none tracking-[-0.2px] text-ink">
          <span className="w-[54px]">{HOME_NOW.statusBar}</span>
          <span className="w-[126px]" />
          <div className="flex w-[54px] items-center justify-end gap-[5px] text-ink">
            <StatusSignalIcon />
            <StatusWifiIcon />
            <StatusBatteryIcon />
          </div>
        </div>
      </div>

      <div
        className="pointer-events-none absolute bottom-2 left-1/2 z-20 h-[5px] w-[134px] -translate-x-1/2 rounded-full bg-ink/25"
        aria-hidden
      />
    </>
  )
}

function PhoneFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-svh items-center justify-center overflow-y-auto bg-surface-panel p-4">
      <div className="origin-center shrink-0 sm:scale-95 lg:scale-100">
        <div className="rounded-[52px] border-[12px] border-neutral-900 bg-neutral-900 ring-1 ring-neutral-500/45">
          <div className="relative flex h-[844px] w-[390px] flex-col overflow-hidden rounded-[40px] bg-surface">
            <div className="relative min-h-0 flex-1 overflow-hidden">
              {children}
            </div>
            <PhoneChrome />
          </div>
        </div>
      </div>
    </div>
  )
}

function QuietLink({
  children,
  className,
  ...props
}: React.ComponentProps<typeof Button>) {
  return (
    <TapPress className="inline-flex shrink-0">
      <Button
        buttonStyle="quiet"
        className={['h-11 shrink-0 text-sm', className].filter(Boolean).join(' ')}
        {...props}
      >
        {children}
      </Button>
    </TapPress>
  )
}

function SectionEyebrow({ children }: { children: React.ReactNode }) {
  return (
    <p className="m-0 text-xs font-semibold leading-4 tracking-[0.12px] text-ink-muted">
      {children}
    </p>
  )
}

function AnimatedBoba({
  state,
  className,
}: {
  state: BobaState
  className?: string
}) {
  const reduceMotion = useReducedMotion()

  return (
    <motion.span
      className="inline-flex origin-center"
      animate={
        reduceMotion
          ? undefined
          : state === 'thinking'
            ? { y: [0, -2, 0], rotate: [0, -2, 2, 0] }
            : state === 'listening'
              ? { scale: [1, 1.06, 1] }
              : { y: [0, -5, 0] }
      }
      transition={
        reduceMotion
          ? undefined
          : state === 'thinking'
            ? { duration: 1.3, repeat: Infinity, ease: 'easeInOut' }
            : state === 'listening'
              ? { duration: 1.05, repeat: Infinity, ease: 'easeInOut' }
              : { duration: 3.4, repeat: Infinity, ease: 'easeInOut' }
      }
    >
      <Boba state={state} className={className} />
    </motion.span>
  )
}

function ThinkingDots() {
  const reduceMotion = useReducedMotion()

  return (
    <span className="inline-flex items-center gap-1" aria-label="Boba is thinking">
      {[0, 1, 2].map((index) => (
        <motion.span
          key={index}
          className="size-1.5 rounded-pill bg-ink-muted"
          animate={reduceMotion ? undefined : { opacity: [0.25, 1, 0.25], y: [0, -2, 0] }}
          transition={
            reduceMotion
              ? undefined
              : {
                  duration: 0.9,
                  repeat: Infinity,
                  delay: index * 0.14,
                  ease: 'easeInOut',
                }
          }
        />
      ))}
    </span>
  )
}

const VOICE_BAR_HEIGHTS = [10, 14, 12, 16, 11]

function VoiceBars({ active }: { active: boolean }) {
  const reduceMotion = useReducedMotion()

  return (
    <AnimatePresence>
      {active && (
        <motion.span
          key="voice-bars"
          className="flex h-5 items-end gap-1"
          aria-label="Listening on this phone"
          role="status"
          initial={{ opacity: 0, width: 0 }}
          animate={{ opacity: 1, width: 'auto' }}
          exit={{ opacity: 0, width: 0 }}
          transition={{ duration: 0.18 }}
        >
          {VOICE_BAR_HEIGHTS.map((height, index) => (
            <motion.span
              key={index}
              className="block w-1 origin-bottom rounded-pill bg-ink-muted"
              animate={
                reduceMotion
                  ? { height }
                  : {
                      height: [height, height + 8, height + 2, height + 10, height],
                    }
              }
              transition={
                reduceMotion
                  ? undefined
                  : {
                      duration: 0.85,
                      repeat: Infinity,
                      delay: index * 0.08,
                      ease: 'easeInOut',
                    }
              }
            />
          ))}
        </motion.span>
      )}
    </AnimatePresence>
  )
}

function HomeScreen({
  earlierEntries,
  onStartWriting,
}: {
  earlierEntries: EarlierEntry[]
  onStartWriting: () => void
}) {
  return (
    <>
      <div
        className="relative h-[388px] shrink-0 px-6 pt-[72px] text-ink"
        style={{
          backgroundImage: `linear-gradient(180deg, var(--sky-sunset-top) 0%, var(--sky-sunset-mid) 70%, var(--sky-sunset-horizon) 100%)`,
        }}
      >
        <p className="m-0 type-overline">
          <span className="tracking-[1.5px]">{HOME_NOW.date}</span>
          <span className="mx-1.5 tracking-normal" aria-hidden>
            ·
          </span>
          <span className="tracking-[1.5px]">{HOME_NOW.time}</span>
        </p>
        <h1 className="type-greeting m-0 mt-0.5">Good evening</h1>
      </div>

      <div className="flex flex-1 flex-col gap-2.5 overflow-y-auto bg-surface-panel px-6 py-5">
        <div className="flex items-center justify-between pl-3">
          <SectionEyebrow>Evening Check-In</SectionEyebrow>
          <QuietLink className="w-[120px]">Get help</QuietLink>
        </div>

        <article className="flex gap-3 rounded-[18px] border border-line bg-surface-raised py-4 pl-3 pr-4">
          <AnimatedBoba state="resting" className="h-[37px] w-10 shrink-0" />
          <div className="flex min-w-0 flex-col gap-2.5">
            <p className="m-0 type-body-strong">How did today go?</p>
            <p className="m-0 type-caption text-ink-muted">
              You planned: ask for Friday off.
            </p>
            <TapPress className="inline-flex w-fit">
              <Button className="w-fit" onClick={onStartWriting}>
                Start writing
              </Button>
            </TapPress>
            <QuietLink>Add one thing for tomorrow</QuietLink>
          </div>
        </article>

        <SectionEyebrow>Earlier</SectionEyebrow>

        {earlierEntries.map((entry, index) => (
          <motion.article
            key={entry.id}
            layout
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              ...BUBBLE_SPRING,
              delay: Math.min(index, 6) * 0.05,
            }}
            className={[
              'rounded-[14px] border border-line bg-surface-raised p-4',
              entry.bobaRemembers ? 'flex flex-col gap-1' : '',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            <div className="flex items-center justify-between gap-3">
              <p className="m-0 type-entry text-ink">{entry.title}</p>
              <p className="m-0 shrink-0 type-caption text-ink-muted">
                {entry.dateLabel}
              </p>
            </div>
            {entry.bobaRemembers && (
              <span className="inline-flex w-fit rounded-pill bg-boba-surface px-2.5 py-0.5 type-label text-boba-label">
                Boba remembers this
              </span>
            )}
          </motion.article>
        ))}
      </div>
    </>
  )
}

const WritingField = forwardRef<
  WritingFieldHandle,
  {
    multiline?: boolean
    value: string
    onChange: (value: string) => void
    showBlinkDot: boolean
    followCaretToEnd?: boolean
    className: string
    mirrorClassName: string
    containerClassName?: string
    autoFocus?: boolean
    ariaLabel: string
    placeholder?: string
  }
>(function WritingField(
  {
    multiline = false,
    value,
    onChange,
    showBlinkDot,
    followCaretToEnd = false,
    className,
    mirrorClassName,
    containerClassName,
    autoFocus,
    ariaLabel,
    placeholder,
  },
  ref,
) {
  const fieldRef = useRef<HTMLTextAreaElement | HTMLInputElement>(null)
  const markerRef = useRef<HTMLSpanElement>(null)
  const mirrorRef = useRef<HTMLDivElement>(null)
  const anchorRef = useRef<HTMLDivElement>(null)
  const [caretIndex, setCaretIndex] = useState(0)
  const [dotPos, setDotPos] = useState({ top: 0, left: 0 })
  const [fieldFocused, setFieldFocused] = useState(false)

  const readCaretIndex = useCallback(() => {
    const field = fieldRef.current
    if (!field) return value.length
    if (followCaretToEnd) return value.length
    return field.selectionStart ?? value.length
  }, [followCaretToEnd, value.length])

  const syncCaret = useCallback(() => {
    setCaretIndex(readCaretIndex())
  }, [readCaretIndex])

  useImperativeHandle(
    ref,
    () => ({
      focus: ({ atEnd = false } = {}) => {
        const field = fieldRef.current
        if (!field) return
        field.focus()
        const index = atEnd ? value.length : 0
        field.setSelectionRange(index, index)
        setCaretIndex(index)
      },
    }),
    [value],
  )

  useLayoutEffect(() => {
    syncCaret()
  }, [showBlinkDot, syncCaret, value])

  useLayoutEffect(() => {
    if (followCaretToEnd) {
      setCaretIndex(value.length)
      const field = fieldRef.current
      if (field && document.activeElement === field) {
        field.setSelectionRange(value.length, value.length)
      }
      if (multiline && field) {
        const textarea = field as HTMLTextAreaElement
        textarea.scrollTop = textarea.scrollHeight
      }
    }
  }, [followCaretToEnd, multiline, value])

  const dotVisible =
    showBlinkDot &&
    (fieldFocused || value.length === 0 || followCaretToEnd)

  useLayoutEffect(() => {
    if (!dotVisible) return

    const field = fieldRef.current
    const marker = markerRef.current
    const mirror = mirrorRef.current
    const anchor = anchorRef.current
    if (!field || !marker || !mirror || !anchor) return

    if (multiline) {
      const textarea = field as HTMLTextAreaElement
      mirror.scrollTop = textarea.scrollTop
      mirror.scrollLeft = textarea.scrollLeft
    }

    const markerRect = marker.getBoundingClientRect()
    const anchorRect = anchor.getBoundingClientRect()

    setDotPos({
      top: markerRect.top - anchorRect.top,
      left: markerRect.left - anchorRect.left,
    })
  }, [caretIndex, dotVisible, multiline, value])

  const sharedHandlers = {
    value,
    onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      onChange(event.target.value)
      requestAnimationFrame(syncCaret)
    },
    onFocus: () => {
      setFieldFocused(true)
      requestAnimationFrame(syncCaret)
    },
    onBlur: () => {
      setFieldFocused(false)
      if (!followCaretToEnd) {
        setCaretIndex(0)
      }
    },
    onKeyUp: syncCaret,
    onClick: syncCaret,
    onSelect: syncCaret,
    placeholder,
    className: [
      className,
      'caret-transparent motion-reduce:caret-auto',
    ].join(' '),
  }

  return (
    <div ref={anchorRef} className={containerClassName ?? 'relative w-full'}>
      <div className="grid w-full [&>*]:col-start-1 [&>*]:row-start-1">
        <div
          ref={mirrorRef}
          aria-hidden
          className={[
            mirrorClassName,
            multiline
              ? 'max-h-full min-h-full overflow-hidden whitespace-pre-wrap break-words'
              : 'whitespace-pre',
            'pointer-events-none invisible min-w-0',
          ].join(' ')}
        >
          {value.slice(0, caretIndex)}
          <span ref={markerRef}>{'\u200b'}</span>
        </div>

        {multiline ? (
          <textarea
            ref={fieldRef as RefObject<HTMLTextAreaElement>}
            autoFocus={autoFocus}
            aria-label={ariaLabel}
            onScroll={syncCaret}
            {...sharedHandlers}
          />
        ) : (
          <input
            ref={fieldRef as RefObject<HTMLInputElement>}
            type="text"
            autoFocus={autoFocus}
            aria-label={ariaLabel}
            {...sharedHandlers}
          />
        )}
      </div>

      {dotVisible && (
        <span
          aria-hidden
          className={[
            mirrorClassName,
            'flow-writing-dot pointer-events-none absolute z-20 font-bold text-ink motion-reduce:opacity-100',
          ].join(' ')}
          style={{ top: dotPos.top, left: dotPos.left }}
        >
          .
        </span>
      )}
    </div>
  )
})

function WriteScreen({
  title,
  body,
  isListening,
  titleFieldRef,
  bodyFieldRef,
  onTitleChange,
  onBodyChange,
  onToggleListen,
  onCancel,
  onSave,
}: {
  title: string
  body: string
  isListening: boolean
  titleFieldRef: RefObject<WritingFieldHandle | null>
  bodyFieldRef: RefObject<WritingFieldHandle | null>
  onTitleChange: (value: string) => void
  onBodyChange: (value: string) => void
  onToggleListen: () => void
  onCancel: () => void
  onSave: () => void
}) {
  const canSave = body.trim().length > 0

  return (
    <>
      <header className="flex shrink-0 items-center justify-between px-6 pt-14">
        <QuietLink
          className="text-[15px] text-ink-muted underline"
          onClick={onCancel}
        >
          Cancel
        </QuietLink>
        <TapPress className="inline-flex">
          <Button
            className="h-10 px-[22px] disabled:pointer-events-none disabled:opacity-40"
            onClick={onSave}
            disabled={!canSave}
          >
            Save
          </Button>
        </TapPress>
      </header>

      <main className="flex flex-1 flex-col gap-3 overflow-y-auto p-6">
        <p className="m-0 type-caption text-ink-muted">
          <span>{HOME_NOW.date}</span>
          <span className="mx-1">·</span>
          <span>{HOME_NOW.time}</span>
        </p>
        <WritingField
          ref={titleFieldRef}
          value={title}
          onChange={onTitleChange}
          showBlinkDot={false}
          ariaLabel="Entry title"
          placeholder="Title"
          className="type-title-1 m-0 w-full border-0 bg-transparent p-0 text-ink outline-none placeholder:text-ink-muted"
          mirrorClassName="type-title-1"
        />
        <WritingField
          ref={bodyFieldRef}
          multiline
          value={body}
          onChange={onBodyChange}
          showBlinkDot={body.length === 0 && !isListening}
          followCaretToEnd={isListening}
          autoFocus={body.length === 0}
          ariaLabel="Entry body"
          className="type-writing m-0 min-h-[180px] w-full resize-none border-0 bg-transparent p-0 text-ink outline-none"
          mirrorClassName="type-writing"
          containerClassName="relative min-h-[180px] w-full"
        />
      </main>

      <footer className="shrink-0 border-t border-line px-6 pb-9 pt-4">
        <div className="mb-2.5 flex items-center justify-between gap-3">
          <QuietLink>Need an idea?</QuietLink>
          <label className="flex items-center gap-1.5 type-caption text-ink-muted">
            <img src={iconLock} width={20} height={20} alt="" className="block size-5" />
            Only you can see this
          </label>
        </div>
        <TapPress className="mb-2.5 w-full">
          <Button
            buttonStyle="secondary"
            className="w-full gap-2"
            type="button"
            aria-pressed={isListening}
            onClick={onToggleListen}
          >
          <img src={iconMic} width={20} height={20} alt="" className="block size-5" />
          {isListening ? 'Listening…' : 'Speak instead'}
            <VoiceBars active={isListening} />
          </Button>
        </TapPress>
        <p className="m-0 type-caption text-ink-muted">
          {isListening
            ? 'Transcribing on this phone. No audio leaves it.'
            : 'Transcribed on this phone. No audio leaves it.'}
        </p>
      </footer>
    </>
  )
}

function EntrySavedScreen({
  title,
  body,
  mood,
  onMoodChange,
  onAskBoba,
  onDone,
}: {
  title: string
  body: string
  mood: string | null
  onMoodChange: (mood: string | null) => void
  onAskBoba: () => void
  onDone: () => void
}) {
  return (
    <div className="flex flex-1 flex-col gap-[18px] overflow-y-auto px-6 pb-6 pt-[60px]">
      <p className="m-0 flex items-center gap-1.5 type-caption text-ink-muted">
        <img src={iconCheck} width={20} height={20} alt="" className="block size-5" />
        Saved. Only you can see this entry.
      </p>

      <article className="flex flex-col gap-2 rounded-[14px] border border-line bg-surface-raised p-4">
        <p className="m-0 type-entry">{title}</p>
        <p className="m-0 type-body">{body}</p>
      </article>

      <div className="flex flex-col gap-2.5">
        <p className="m-0 type-label">
          How do you feel?{' '}
          <span className="font-normal text-ink-muted">
            Optional, stays on this phone
          </span>
        </p>
        <div className="flex flex-wrap gap-2">
          {MOODS.map((name) => (
            <TapPress key={name} className="inline-flex">
              <MoodChip
                selected={mood === name}
                onClick={() => onMoodChange(mood === name ? null : name)}
              >
                {name}
              </MoodChip>
            </TapPress>
          ))}
        </div>
      </div>

      <article className="flex gap-3 rounded-[18px] border border-line bg-surface-raised p-4">
        <AnimatedBoba state="resting" className="h-[37px] w-10 shrink-0" />
        <div className="flex min-w-0 flex-col gap-2">
          <p className="m-0 type-body-strong">Want help reflecting?</p>
          <p className="m-0 text-sm leading-5 text-ink-muted">
            Boba, your AI companion, can ask a few questions about this entry.
            Nothing leaves this phone unless you choose.
          </p>
          <TapPress className="inline-flex w-fit">
            <Button
              buttonStyle="secondary"
              className="h-11 w-fit"
              onClick={onAskBoba}
            >
              Ask Boba about this entry
            </Button>
          </TapPress>
        </div>
      </article>

      <div className="flex-1" />
      <TapPress className="w-full">
        <Button className="w-full" onClick={onDone}>
          Done
        </Button>
      </TapPress>
    </div>
  )
}

function ConsentSheet({
  title,
  onAllow,
  onDismiss,
}: {
  title: string
  onAllow: () => void
  onDismiss: () => void
}) {
  const reduceMotion = useReducedMotion()

  return (
    <motion.div
      className="absolute inset-0 z-10 flex flex-col"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduceMotion ? 0 : 0.22 }}
    >
      <motion.button
        type="button"
        aria-label="Dismiss"
        className="min-h-0 flex-1 cursor-pointer bg-scrim"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: reduceMotion ? 0 : 0.25 }}
        onClick={onDismiss}
      />
      <motion.section
        className="flex max-h-[min(618px,85%)] flex-col gap-3.5 overflow-y-auto rounded-t-[18px] bg-surface-raised px-6 pb-9 pt-7"
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={reduceMotion ? { duration: 0 } : SHEET_SPRING}
      >
        <h2 className="type-title-2 m-0">Let Boba read this entry?</h2>

        <div>
          <SectionEyebrow>Boba Will See</SectionEyebrow>
          <p className="m-0 mt-1 type-body-strong">{title}</p>
        </div>

        <div>
          <SectionEyebrow>Boba Will Not See</SectionEyebrow>
          <p className="m-0 mt-1 type-body">Your other entries · Your location</p>
        </div>

        <div className="rounded-[14px] border border-line p-3.5">
          <SectionEyebrow>Where It Goes</SectionEyebrow>
          <p className="m-0 mt-1.5 text-[15px] leading-[22px] text-ink">
            Boba reads this entry right here on your phone to write a reply. It is
            never sent to a server.
          </p>
        </div>

        <p className="m-0 type-caption text-ink-muted">
          You choose what Boba keeps when you finish. Nothing is kept by default.
        </p>

        <TapPress className="w-full">
          <Button className="w-full" onClick={onAllow}>
            Let Boba read this entry
          </Button>
        </TapPress>
        <TapPress className="w-full">
          <Button buttonStyle="secondary" className="w-full" onClick={onDismiss}>
            Not now
          </Button>
        </TapPress>
        <div className="flex justify-center">
          <QuietLink className="max-w-[280px] whitespace-normal text-center">
            Boba is not a therapist. Need to talk to someone?
          </QuietLink>
        </div>
      </motion.section>
    </motion.div>
  )
}

function ChatBubble({
  index,
  children,
  className,
}: {
  index: number
  children: ReactNode
  className?: string
}) {
  const reduceMotion = useReducedMotion()

  return (
    <motion.div
      layout
      className={className}
      initial={reduceMotion ? false : { opacity: 0, y: 14, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{
        ...(reduceMotion ? { duration: 0 } : BUBBLE_SPRING),
        delay: reduceMotion ? 0 : Math.min(index, 10) * 0.05,
      }}
    >
      {children}
    </motion.div>
  )
}

function ChatScreen({
  entryTitle,
  messages,
  draft,
  isThinking,
  onDraftChange,
  onSend,
  onFinish,
  onStop,
}: {
  entryTitle: string
  messages: ChatMessage[]
  draft: string
  isThinking: boolean
  onDraftChange: (value: string) => void
  onSend: () => void
  onFinish: () => void
  onStop: () => void
}) {
  const listRef = useRef<HTMLDivElement>(null)
  const inputId = useId()

  useEffect(() => {
    const node = listRef.current
    if (!node) return
    node.scrollTo({ top: node.scrollHeight, behavior: 'smooth' })
  }, [messages, isThinking])

  return (
    <>
      <header className="flex shrink-0 items-center justify-between px-4 pb-3 pt-[52px]">
        <QuietLink onClick={onFinish}>Finish</QuietLink>
        <div className="text-center">
          <p className="m-0 text-[15px] font-medium leading-[18px] text-ink">Boba</p>
          <p className="m-0 text-xs leading-[18px] text-ink-muted">AI companion</p>
        </div>
        <QuietLink className="w-[120px]">Get help</QuietLink>
      </header>

      <p className="shrink-0 bg-surface-panel px-4 py-2 type-caption text-ink-muted">
        Boba can see 1 entry: {entryTitle}
      </p>

      <main
        ref={listRef}
        className="flex flex-1 flex-col gap-3 overflow-y-auto p-4"
      >
        {messages.map((message, index) => {
          if (message.kind === 'thinking') {
            return (
              <ChatBubble
                key={message.id}
                index={index}
                className="flex items-center gap-2.5"
              >
                <AnimatedBoba state="thinking" className="h-[26px] w-7 shrink-0" />
                <ThinkingDots />
              </ChatBubble>
            )
          }

          if (message.kind === 'user') {
            return (
              <ChatBubble key={message.id} index={index} className="flex justify-end">
                <p className="m-0 max-w-[294px] rounded-tl-[14px] rounded-tr-[4px] rounded-b-[14px] border border-line bg-surface-raised px-3.5 py-3 type-body">
                  {message.text}
                </p>
              </ChatBubble>
            )
          }

          return (
            <ChatBubble
              key={message.id}
              index={index}
              className="flex gap-2.5 rounded-tl-[4px] rounded-tr-[14px] rounded-b-[14px] border border-boba-ring bg-boba-surface p-3.5"
            >
              <AnimatedBoba state="listening" className="h-[26px] w-7 shrink-0" />
              <div>
                <p className="m-0 type-label text-boba-label">Boba · AI companion</p>
                <p className="m-0 type-body">{message.text}</p>
              </div>
            </ChatBubble>
          )
        })}
      </main>

      <footer className="shrink-0 border-t border-line px-4 pb-8 pt-3">
        <div className="mb-2 flex items-center gap-3">
          <label htmlFor={inputId} className="sr-only">
            Write to Boba
          </label>
          <input
            id={inputId}
            value={draft}
            onChange={(event) => onDraftChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault()
                onSend()
              }
            }}
            placeholder="Write to Boba"
            className="flex-1 rounded-[10px] border border-line-input bg-surface-raised px-3 py-3 type-body text-ink outline-none placeholder:text-ink-muted"
          />
          <motion.button
            type="button"
            aria-label="Send message"
            whileTap={{ scale: 0.97 }}
            className="inline-flex size-12 shrink-0 cursor-pointer items-center justify-center rounded-pill bg-action focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:opacity-40"
            onClick={onSend}
            disabled={isThinking || draft.trim().length === 0}
          >
            <img src={iconSend} width={20} height={20} alt="" className="block size-5" />
          </motion.button>
        </div>
        <p className="m-0 type-caption text-ink-muted">
          Boba forgets this chat when you finish, unless you choose to keep it.
        </p>
        <QuietLink className="mx-auto mt-1 w-full text-center" onClick={onStop}>
          Stop and forget this chat
        </QuietLink>
      </footer>
    </>
  )
}

function WrapUpScreen({
  noteText,
  noteDecision,
  rememberEntry,
  rememberChat,
  onNoteChange,
  onAddNote,
  onSkipNote,
  onRememberEntryChange,
  onRememberChatChange,
  onFinish,
  onKeepTalking,
}: {
  noteText: string
  noteDecision: NoteDecision
  rememberEntry: boolean
  rememberChat: boolean
  onNoteChange: (value: string) => void
  onAddNote: () => void
  onSkipNote: () => void
  onRememberEntryChange: (value: boolean) => void
  onRememberChatChange: (value: boolean) => void
  onFinish: () => void
  onKeepTalking: () => void
}) {
  const noteDisabled = noteDecision === 'skipped'
  const noteAttached = noteDecision === 'added'

  return (
    <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-6 pb-8 pt-[60px]">
      <h2 className="type-title-2 m-0">Before you go</h2>

      <article
        className={[
          'flex flex-col gap-4 rounded-[14px] border bg-surface-raised p-4',
          noteAttached ? 'border-boba-ring' : 'border-line',
        ].join(' ')}
      >
        <div>
          <p className="m-0 type-label">Add a note to your entry?</p>
          <p className="m-0 type-caption text-ink-muted">
            Boba suggested this. Edit it, or skip it.
          </p>
        </div>
        <textarea
          value={noteText}
          onChange={(event) => onNoteChange(event.target.value)}
          disabled={noteDisabled}
          aria-label="Suggested note"
          className={[
            'm-0 min-h-[88px] w-full resize-none rounded-[10px] border border-line-input bg-transparent px-3 py-2.5 text-[15px] leading-[22px] text-ink outline-none',
            noteDisabled ? 'opacity-50' : '',
            noteAttached ? 'bg-surface-panel' : '',
          ]
            .filter(Boolean)
            .join(' ')}
        />
        {noteAttached && (
          <p className="m-0 type-label text-boba-label">Note attached to your entry</p>
        )}
        {noteDecision === 'skipped' && (
          <p className="m-0 type-caption text-ink-muted">You chose to skip this note.</p>
        )}
        <div className="flex items-center justify-between gap-3">
          <TapPress className="inline-flex w-40 shrink-0">
            <Button
              buttonStyle={noteAttached ? 'primary' : 'secondary'}
              className="h-11 w-40"
              onClick={onAddNote}
              disabled={noteDisabled || noteAttached || noteText.trim().length === 0}
            >
              {noteAttached ? 'Note added' : 'Add note'}
            </Button>
          </TapPress>
          <TapPress className="flex min-w-0 flex-1">
            <Button
              buttonStyle="quiet"
              className={[
                'flex-1',
                noteDecision === 'skipped' ? 'font-bold' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              onClick={onSkipNote}
              disabled={noteAttached}
              aria-pressed={noteDecision === 'skipped'}
            >
              Skip
            </Button>
          </TapPress>
        </div>
      </article>

      <SectionEyebrow>What Boba Keeps</SectionEyebrow>

      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="m-0 type-body-strong">Remember this entry</p>
          <p className="m-0 type-caption text-ink-muted">
            So Boba can notice patterns later
          </p>
        </div>
        <Switch
          checked={rememberEntry}
          onCheckedChange={onRememberEntryChange}
          aria-label="Remember this entry"
        />
      </div>

      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="m-0 type-body-strong">Remember this chat</p>
          <p className="m-0 type-caption text-ink-muted">
            Off means Boba forgets it when you finish
          </p>
        </div>
        <Switch
          checked={rememberChat}
          onCheckedChange={onRememberChatChange}
          aria-label="Remember this chat"
        />
      </div>

      <div className="flex-1" />
      <TapPress className="w-full">
        <Button className="w-full" onClick={onFinish}>
          Finish
        </Button>
      </TapPress>
      <div className="flex justify-center">
        <QuietLink onClick={onKeepTalking}>Keep talking</QuietLink>
      </div>
    </div>
  )
}

function buildInitialChat(): ChatMessage[] {
  return [
    { id: 'boba-1', kind: 'boba', text: CHAT_SCRIPT.bobaOpening },
    { id: 'user-1', kind: 'user', text: CHAT_SCRIPT.userReply1 },
    { id: 'boba-2', kind: 'boba', text: CHAT_SCRIPT.bobaFollowUp },
    { id: 'user-2', kind: 'user', text: CHAT_SCRIPT.userReply2 },
  ]
}

function FlowStepContent({
  step,
  ...props
}: {
  step: Step
  earlierEntries: EarlierEntry[]
  entryTitle: string
  entryBody: string
  isListening: boolean
  titleFieldRef: RefObject<WritingFieldHandle | null>
  bodyFieldRef: RefObject<WritingFieldHandle | null>
  showConsent: boolean
  mood: string | null
  chatMessages: ChatMessage[]
  chatDraft: string
  chatThinking: boolean
  noteText: string
  noteDecision: NoteDecision
  rememberEntry: boolean
  rememberChat: boolean
  onStartWriting: () => void
  onTitleChange: (value: string) => void
  onBodyChange: (value: string) => void
  onToggleListen: () => void
  onExitWrite: () => void
  onSaveEntry: () => void
  onMoodChange: (mood: string | null) => void
  onAskBoba: () => void
  onDoneSaved: () => void
  onConsentAllow: () => void
  onConsentDismiss: () => void
  onChatDraftChange: (value: string) => void
  onSendChat: () => void
  onChatFinish: () => void
  onChatStop: () => void
  onNoteChange: (value: string) => void
  onAddNote: () => void
  onSkipNote: () => void
  onRememberEntryChange: (value: boolean) => void
  onRememberChatChange: (value: boolean) => void
  onWrapUpFinish: () => void
  onKeepTalking: () => void
}) {
  switch (step) {
    case 'home':
      return (
        <HomeScreen
          earlierEntries={props.earlierEntries}
          onStartWriting={props.onStartWriting}
        />
      )
    case 'write':
      return (
        <WriteScreen
          title={props.entryTitle}
          body={props.entryBody}
          isListening={props.isListening}
          titleFieldRef={props.titleFieldRef}
          bodyFieldRef={props.bodyFieldRef}
          onTitleChange={props.onTitleChange}
          onBodyChange={props.onBodyChange}
          onToggleListen={props.onToggleListen}
          onCancel={props.onExitWrite}
          onSave={props.onSaveEntry}
        />
      )
    case 'saved':
      return (
        <div className="relative flex min-h-0 flex-1 flex-col">
          <div
            className={[
              'relative flex min-h-0 flex-1 flex-col',
              props.showConsent ? 'pointer-events-none opacity-25' : '',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            <EntrySavedScreen
              title={props.entryTitle}
              body={props.entryBody}
              mood={props.mood}
              onMoodChange={props.onMoodChange}
              onAskBoba={props.onAskBoba}
              onDone={props.onDoneSaved}
            />
          </div>
          <AnimatePresence>
            {props.showConsent && (
              <ConsentSheet
                key="consent-sheet"
                title={props.entryTitle}
                onAllow={props.onConsentAllow}
                onDismiss={props.onConsentDismiss}
              />
            )}
          </AnimatePresence>
        </div>
      )
    case 'chat':
      return (
        <ChatScreen
          entryTitle={props.entryTitle}
          messages={props.chatMessages}
          draft={props.chatDraft}
          isThinking={props.chatThinking}
          onDraftChange={props.onChatDraftChange}
          onSend={props.onSendChat}
          onFinish={props.onChatFinish}
          onStop={props.onChatStop}
        />
      )
    case 'wrapUp':
      return (
        <WrapUpScreen
          noteText={props.noteText}
          noteDecision={props.noteDecision}
          rememberEntry={props.rememberEntry}
          rememberChat={props.rememberChat}
          onNoteChange={props.onNoteChange}
          onAddNote={props.onAddNote}
          onSkipNote={props.onSkipNote}
          onRememberEntryChange={props.onRememberEntryChange}
          onRememberChatChange={props.onRememberChatChange}
          onFinish={props.onWrapUpFinish}
          onKeepTalking={props.onKeepTalking}
        />
      )
    default:
      return null
  }
}

export default function ShareWithBobaFlow() {
  const reduceMotion = useReducedMotion()
  const [step, setStep] = useState<Step>('home')
  const [showConsent, setShowConsent] = useState(false)
  const previousStepRef = useRef<Step>('home')
  const [screenDirection, setScreenDirection] = useState(1)

  const [earlierEntries, setEarlierEntries] = useState<EarlierEntry[]>(() =>
    SEED_EARLIER_ENTRIES.map((entry) => ({
      id: entry.id,
      title: entry.title,
      preview: entry.preview,
      body: entry.preview,
      dateLabel: entry.dateLabel,
      bobaRemembers: entry.bobaRemembers,
    })),
  )

  const [entryTitle, setEntryTitle] = useState('')
  const [entryBody, setEntryBody] = useState('')
  const [isListening, setIsListening] = useState(false)

  const titleFieldRef = useRef<WritingFieldHandle>(null)
  const bodyFieldRef = useRef<WritingFieldHandle>(null)

  const [mood, setMood] = useState<string | null>('Stressed')
  const [rememberEntry, setRememberEntry] = useState(false)
  const [rememberChat, setRememberChat] = useState(false)

  const [noteText, setNoteText] = useState(BOBA_NOTE_SUGGESTION)
  const [noteDecision, setNoteDecision] = useState<NoteDecision>('idle')

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(buildInitialChat)
  const [chatDraft, setChatDraft] = useState('')
  const [chatThinking, setChatThinking] = useState(false)
  const replyCounter = useRef(0)
  const dictationTimer = useRef<number | null>(null)
  const dictationWordIndex = useRef(0)
  const listeningActive = useRef(false)
  const entryBodyRef = useRef(entryBody)
  const activeEntryId = useRef<string | null>(null)

  useEffect(() => {
    entryBodyRef.current = entryBody
  }, [entryBody])

  const clearDictationTimer = useCallback(() => {
    if (dictationTimer.current !== null) {
      window.clearTimeout(dictationTimer.current)
      dictationTimer.current = null
    }
  }, [])

  useEffect(
    () => () => {
      listeningActive.current = false
      clearDictationTimer()
    },
    [clearDictationTimer],
  )

  const resetDraft = useCallback(() => {
    listeningActive.current = false
    clearDictationTimer()
    setEntryTitle('')
    setEntryBody('')
    setIsListening(false)
    setMood('Stressed')
    setRememberEntry(false)
    setRememberChat(false)
    setNoteText(BOBA_NOTE_SUGGESTION)
    setNoteDecision('idle')
    setChatMessages(buildInitialChat())
    setChatDraft('')
    setChatThinking(false)
    replyCounter.current = 0
    dictationWordIndex.current = 0
    activeEntryId.current = null
  }, [clearDictationTimer])

  const scheduleDictationWord = useCallback(() => {
    if (!listeningActive.current) return

    const index = dictationWordIndex.current
    if (index >= VOICE_DICTATION_WORDS.length) {
      listeningActive.current = false
      setIsListening(false)
      clearDictationTimer()
      return
    }

    const word = VOICE_DICTATION_WORDS[index]
    dictationWordIndex.current = index + 1

    setEntryBody((current) => {
      const needsSpace =
        current.length > 0 && !/\s$/.test(current) && !/^\s/.test(word)
      const nextBody = `${current}${needsSpace ? ' ' : ''}${word}`
      entryBodyRef.current = nextBody
      return nextBody
    })

    dictationTimer.current = window.setTimeout(() => {
      scheduleDictationWord()
    }, dictationDelayAfterWord(word))
  }, [clearDictationTimer])

  const stopDictation = useCallback(() => {
    listeningActive.current = false
    clearDictationTimer()
    setIsListening(false)
  }, [clearDictationTimer])

  const startDictation = useCallback(() => {
    if (dictationWordIndex.current >= VOICE_DICTATION_WORDS.length) {
      dictationWordIndex.current = 0
    }

    clearDictationTimer()
    listeningActive.current = true
    setIsListening(true)
    bodyFieldRef.current?.focus({ atEnd: true })

    dictationTimer.current = window.setTimeout(() => {
      scheduleDictationWord()
    }, 320)
  }, [clearDictationTimer, scheduleDictationWord])

  const toggleListening = useCallback(() => {
    if (isListening) {
      stopDictation()
      return
    }

    startDictation()
  }, [isListening, startDictation, stopDictation])

  useEffect(() => {
    const previous = previousStepRef.current
    if (previous !== step) {
      setScreenDirection(STEP_INDEX[step] >= STEP_INDEX[previous] ? 1 : -1)
      previousStepRef.current = step
    }
  }, [step])

  const startWriting = () => {
    resetDraft()
    setStep('write')
  }

  const saveEntry = useCallback(() => {
    const trimmedBody = entryBody.trim()
    if (!trimmedBody) return

    stopDictation()

    const resolvedTitle =
      entryTitle.trim().length > 0
        ? entryTitle.trim()
        : deriveTitleFromBody(trimmedBody)
    setEntryTitle(resolvedTitle)

    if (!activeEntryId.current) {
      activeEntryId.current = `entry-${Date.now()}`
    }

    const entryId = activeEntryId.current
    setEarlierEntries((current) => {
      const existing = current.find((item) => item.id === entryId)
      return prependEarlierEntry(current, {
        id: entryId,
        title: resolvedTitle,
        body: trimmedBody,
        preview: formatPreview(trimmedBody),
        dateLabel: existing?.dateLabel ?? currentDateLabel(),
        bobaRemembers: existing?.bobaRemembers ?? false,
        note: existing?.note,
      })
    })

    setStep('saved')
  }, [entryBody, entryTitle, stopDictation])

  const exitToHomeWithoutSaving = () => {
    stopDictation()
    setShowConsent(false)
    setStep('home')
  }

  const sendChatMessage = useCallback(() => {
    const trimmed = chatDraft.trim()
    if (!trimmed || chatThinking) return

    const thinkingId = `thinking-${Date.now()}`
    setChatMessages((current) => [
      ...current,
      { id: `user-${Date.now()}`, kind: 'user', text: trimmed },
      { id: thinkingId, kind: 'thinking' },
    ])
    setChatDraft('')
    setChatThinking(true)

    window.setTimeout(() => {
      const reply =
        BOBA_LIVE_REPLIES[replyCounter.current % BOBA_LIVE_REPLIES.length]
      replyCounter.current += 1

      setChatMessages((current) => [
        ...current.filter((message) => message.id !== thinkingId),
        { id: `boba-${Date.now()}`, kind: 'boba', text: reply },
      ])
      setChatThinking(false)
    }, 900)
  }, [chatDraft, chatThinking])

  const commitFinishedEntry = () => {
    const trimmedTitle = entryTitle.trim() || 'Untitled entry'
    const trimmedBody = entryBody.trim()
    const attachedNote =
      noteDecision === 'added' && noteText.trim().length > 0
        ? noteText.trim()
        : undefined

    if (!activeEntryId.current) {
      activeEntryId.current = `entry-${Date.now()}`
    }

    const entryId = activeEntryId.current
    setEarlierEntries((current) => {
      const existing = current.find((item) => item.id === entryId)
      return prependEarlierEntry(current, {
        id: entryId,
        title: trimmedTitle,
        body: trimmedBody,
        preview: attachedNote ?? formatPreview(trimmedBody),
        dateLabel: existing?.dateLabel ?? currentDateLabel(),
        bobaRemembers: rememberEntry,
        note: attachedNote,
      })
    })

    activeEntryId.current = null
    resetDraft()
    setShowConsent(false)
    setStep('home')
  }

  const screenShift = reduceMotion ? 0 : 26

  return (
    <PhoneFrame>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={step}
          className="absolute inset-0 flex min-h-0 flex-col"
          initial={
            reduceMotion
              ? { opacity: 1, x: 0 }
              : { opacity: 0, x: screenDirection * screenShift }
          }
          animate={{ opacity: 1, x: 0 }}
          exit={
            reduceMotion
              ? { opacity: 1, x: 0 }
              : { opacity: 0, x: screenDirection * -screenShift }
          }
          transition={reduceMotion ? { duration: 0 } : SCREEN_SPRING}
        >
          <FlowStepContent
            step={step}
            earlierEntries={earlierEntries}
            entryTitle={entryTitle}
            entryBody={entryBody}
            isListening={isListening}
            titleFieldRef={titleFieldRef}
            bodyFieldRef={bodyFieldRef}
            showConsent={showConsent}
            mood={mood}
            chatMessages={chatMessages}
            chatDraft={chatDraft}
            chatThinking={chatThinking}
            noteText={noteText}
            noteDecision={noteDecision}
            rememberEntry={rememberEntry}
            rememberChat={rememberChat}
            onStartWriting={startWriting}
            onTitleChange={setEntryTitle}
            onBodyChange={setEntryBody}
            onToggleListen={toggleListening}
            onExitWrite={exitToHomeWithoutSaving}
            onSaveEntry={saveEntry}
            onMoodChange={setMood}
            onAskBoba={() => setShowConsent(true)}
            onDoneSaved={exitToHomeWithoutSaving}
            onConsentAllow={() => {
              setShowConsent(false)
              setStep('chat')
            }}
            onConsentDismiss={() => setShowConsent(false)}
            onChatDraftChange={setChatDraft}
            onSendChat={sendChatMessage}
            onChatFinish={() => setStep('wrapUp')}
            onChatStop={() => {
              resetDraft()
              exitToHomeWithoutSaving()
            }}
            onNoteChange={(value) => {
              setNoteText(value)
              if (noteDecision === 'added') setNoteDecision('idle')
            }}
            onAddNote={() => setNoteDecision('added')}
            onSkipNote={() => setNoteDecision('skipped')}
            onRememberEntryChange={setRememberEntry}
            onRememberChatChange={setRememberChat}
            onWrapUpFinish={commitFinishedEntry}
            onKeepTalking={() => setStep('chat')}
          />
        </motion.div>
      </AnimatePresence>
    </PhoneFrame>
  )
}