import type { IsoMap } from '@/iso/map';
import { HOUSE } from '@/world/houseMap';
import { ARRIVAL, GARDEN } from '@/world/islandMap';

export type Where = 'arrival' | 'house' | 'garden';

export const MAPS: Record<Where, IsoMap> = { arrival: ARRIVAL, house: HOUSE, garden: GARDEN };
