import type { PlaceId } from '../../../../shared/types.ts'
import { diningRoom } from './dining-room.ts'
import { kitchen } from './kitchen.ts'
import { office } from './office.ts'
import type { Place } from './place.ts'
import { town } from './town.ts'

/** Every week has its own place. */
export const PLACES: Record<PlaceId, Place> = { kitchen, 'dining-room': diningRoom, office, town }
