import type { PlaceId } from '../../../shared/types.ts'

/** How the chords are played. */
export type Style = 'pads' | 'piano' | 'bass' | 'lullaby' | 'waltz' | 'clues' | 'fair'
export type Mood = {
  style?: Style
  chords: number[][]
  /** Seconds per beat. */
  beat: number
  /** Rain outside, wind, or the voices of a square. How loud, and how high it sounds. */
  weather: number
  /** Rain is 900. Lower is wind, higher is drizzle on glass. */
  tone?: number
  /** The bass moves, for busy days. */
  walking?: boolean
}

export const MOODS: Record<number, Mood> = {
  1: { beat: 0.78, weather: 0.05, chords: [[57, 60, 64, 67], [53, 57, 60, 64], [48, 55, 59, 64], [55, 59, 62, 65]] },
  2: { beat: 0.9, weather: 0.02, chords: [[50, 57, 60, 65], [46, 53, 57, 62], [53, 57, 60, 64], [48, 55, 58, 64]] },
  3: { beat: 0.5, weather: 0.018, walking: true, chords: [[52, 59, 62, 67], [57, 60, 64, 71], [50, 57, 60, 66], [55, 59, 62, 69]] },
  4: { beat: 0.95, weather: 0.012, chords: [[53, 60, 64, 69], [52, 55, 59, 62], [50, 57, 60, 65], [48, 52, 55, 59]] },
  5: { beat: 0.7, weather: 0.006, chords: [[48, 55, 59, 64], [57, 60, 64, 67], [53, 57, 60, 64], [55, 62, 65, 71]] },
}
/** From the shop. They take the place of the day's tune, the weather stays. */
export const SONGS: Record<string, Pick<Mood, 'chords' | 'beat' | 'style'>> = {
  'song-rain': { style: 'piano', beat: 0.46, chords: [[57, 64, 67, 71], [53, 60, 64, 69], [50, 57, 60, 65], [52, 59, 62, 67], [57, 64, 67, 72], [48, 55, 59, 64], [53, 57, 60, 64], [52, 56, 62, 64]] },
  'song-rush': { style: 'bass', beat: 0.34, chords: [[48, 52, 55, 58], [48, 52, 55, 58], [53, 57, 60, 63], [48, 52, 55, 58], [55, 59, 62, 65], [53, 57, 60, 63], [48, 52, 55, 58], [55, 59, 62, 65]] },
  'song-stars': { style: 'lullaby', beat: 0.62, chords: [[53, 60, 64, 67], [52, 59, 62, 67], [50, 57, 60, 65], [55, 59, 62, 65], [57, 60, 64, 67], [50, 57, 60, 65], [55, 60, 62, 65], [48, 55, 60, 64]] },
}
/** Each place has a tune of its own, and each day plays it a little differently. */
const PLACES: Record<PlaceId, Mood> = {
  kitchen: MOODS[1]!,
  // A slow waltz for a golden afternoon: bright chords, played as single notes, and almost no wind.
  'dining-room': { style: 'waltz', beat: 0.56, weather: 0.004, tone: 420, chords: [[48, 52, 55, 59], [57, 60, 64, 67], [50, 53, 57, 60], [55, 59, 62, 65], [52, 55, 59, 62], [57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 65]] },
  // A walking bass and few notes, for people who look for clues while it drizzles.
  office: { style: 'clues', beat: 0.62, weather: 0.02, tone: 2600, chords: [[50, 53, 57, 60], [50, 53, 57, 59], [46, 50, 53, 57], [57, 61, 64, 67], [50, 53, 57, 60], [43, 46, 50, 53], [52, 55, 58, 62], [57, 61, 64, 67]] },
  // A fair in the evening: quick, with an off beat.
  town: { style: 'fair', beat: 0.4, weather: 0.008, tone: 480, chords: [[53, 57, 60, 65], [50, 53, 57, 62], [46, 50, 53, 58], [48, 52, 55, 60], [53, 57, 60, 65], [57, 60, 64, 69], [46, 50, 53, 58], [48, 52, 55, 58]] },
}
/** Days in the same place differ in key and pace. The last one, the boss, is quicker and higher. */
const TURNS = [{ up: 0, pace: 1 }, { up: -2, pace: 1.1 }, { up: 3, pace: 0.96 }, { up: -4, pace: 1.04 }, { up: 2, pace: 0.86 }] as const

export function moodFor(place: PlaceId, day?: number): Mood {
  const own = day === undefined ? undefined : MOODS[day]
  if (own) return own
  const mood = PLACES[place]
  if (day === undefined || day < 6) return mood
  const { up, pace } = TURNS[(day - 1) % 5]!
  return { ...mood, beat: mood.beat * pace, chords: mood.chords.map((chord) => chord.map((note) => note + up)) }
}
