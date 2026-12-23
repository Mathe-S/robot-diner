import type { PlaceId } from '../../../shared/types.ts'

/** How the chords are played. */
export type Style = 'pads' | 'piano' | 'bass' | 'lullaby'
export type Mood = {
  style?: Style
  chords: number[][]
  /** Seconds per beat. */
  beat: number
  /** Rain outside, or wind. */
  weather: number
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
const PLACES: Record<PlaceId, Mood> = {
  kitchen: MOODS[1]!,
  'dining-room': { ...MOODS[5]!, beat: 0.82, weather: 0.004 },
  office: { ...MOODS[4]!, beat: 1.05, weather: 0.03 },
  town: { ...MOODS[3]!, beat: 0.6, weather: 0.01 },
}

export const moodFor = (place: PlaceId, day?: number): Mood => (day !== undefined ? MOODS[day] : undefined) ?? PLACES[place]
