import { Redirect } from 'expo-router';

import { TESTING } from '@/lib/testing';
import Studio from '@/studio/Studio';

/** The asset studio: for your own machine (EXPO_PUBLIC_TESTING), never for players. */
export default function StudioScreen() {
  if (!TESTING) return <Redirect href="/" />;
  return <Studio />;
}
