export const ENTRY_TITLE = 'Long day at work'

export const ENTRY_BODY =
  'Three meetings back to back and I never ate lunch. I keep saying yes to everything and then feel resentful by evening. I don\'t even know what I want to change.'

export const ENTRY_BODY_SAVED =
  'Three meetings back to back and I never ate lunch. I keep saying yes to everything and then feel resentful by evening.'

export const MOODS = ['Calm', 'Happy', 'Okay', 'Low', 'Stressed'] as const

export const BOBA_NOTE_SUGGESTION =
  'I say yes so I don\'t look overwhelmed. I\'d tell a friend they\'re allowed to say no.'

export const CHAT_SCRIPT = {
  bobaOpening:
    'You wrote that you keep saying yes and feel resentful by evening. What did saying yes protect you from today?',
  userReply1: 'Probably from looking like I can\'t handle things.',
  bobaFollowUp:
    'That makes sense. If a friend told you this, what would you say to them?',
  userReply2: 'I\'d tell them they\'re allowed to say no.',
} as const

export const BOBA_LIVE_REPLIES = [
  'What would saying no once this week look like, even in a small way?',
  'If resentment is a signal, what is it asking you to protect?',
  'When you picture tomorrow, what boundary would make the day feel lighter?',
  'What feels hardest to name right now — the workload, or the fear underneath it?',
] as const

/** Thoughtful journal pace (~125–130 wpm). */
export const VOICE_DICTATION_WPM = 128

/** Full script for “Speak instead” — ~46 words ≈ 22s at WPM if you let it run. */
export const VOICE_DICTATION_SCRIPT =
  "Today felt slower in a good way. We slept in and had coffee on the porch. " +
  "I've been thinking about that call with Mom — I should text her before Monday. " +
  "Right now I'm just tired in a calm way. Maybe tonight I'll cook something simple."

export const VOICE_DICTATION_WORDS = VOICE_DICTATION_SCRIPT.trim().split(/\s+/)

export const VOICE_DICTATION_MS_PER_WORD = Math.round(
  60000 / VOICE_DICTATION_WPM,
)

export const DEFAULT_ENTRY_TITLE = ENTRY_TITLE

/** Same “now” for home hero line and status bar clock. */
export const HOME_NOW = {
  date: 'Sat, Dec 05',
  time: '04:00pm',
  statusBar: '4:00',
} as const

export const SEED_EARLIER_ENTRIES = [
  {
    id: 'seed-1',
    title: 'Long day at work',
    preview:
      'A rough Thursday — still figuring out how to say no without guilt.',
    dateLabel: 'Thu · Dec 03',
    bobaRemembers: true,
  },
  {
    id: 'seed-2',
    title: 'Sunday with Mom',
    preview: 'Slow morning, good talk, came back feeling steadier.',
    dateLabel: 'Wed · Dec 02',
    bobaRemembers: false,
  },
] as const