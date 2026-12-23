import type { PlaceId } from '../../../../shared/types.ts'
import { kitchen } from './kitchen.ts'
import type { Place } from './place.ts'

/** The other places are later work. Until then everybody meets in the kitchen. */
export const PLACES: Record<PlaceId, Place> = { kitchen, 'dining-room': kitchen, office: kitchen, town: kitchen }
