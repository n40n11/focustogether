import { usePathname, useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import { api } from '@/lib/api';
import { pageId } from '@/lib/away';
import { forgetInvite, pendingInvite } from '@/lib/invites';
import { isPayoutSeen, loadSeenPayout, useWorld } from './World';

// What both the old places and the island do as you come in.

/**
 * Came in through an invite link (or joined with a code): you're friends with
 * whoever made it, and if it's to their session, you're studying with them, at
 * `studyAt`. Says which, once.
 */
export function useInviteOnArrival(studyAt: Href) {
  const { setMe } = useWorld();
  const router = useRouter();
  const [note, setNote] = useState<string | null>(null);
  useEffect(() => {
    const code = pendingInvite();
    if (!code) return;
    forgetInvite();
    api.openInvite(code, pageId).then(
      (used) => {
        setMe(used.me);
        if (used.joined) {
          router.replace(studyAt);
          setNote(`You're studying with ${used.from} now, as friends.`);
        } else {
          setNote(`You and ${used.from} are friends now.${used.note ? ` ${used.note}.` : ''}`);
        }
      },
      (e: Error) => setNote(e.message)
    );
  }, [setMe, router, studyAt]);
  const clear = useCallback(() => setNote(null), []);
  return [note, clear] as const;
}

/** Shows the payout once per completed session, even if it ended while you were away. */
export function usePayoutPrompt(payoutAt: '/payout' | '/island/payout') {
  const { me } = useWorld();
  const router = useRouter();
  const pathname = usePathname();
  const sessionId = me.status === 'on_break' ? me.last_completed?.id : undefined;

  useEffect(() => {
    if (sessionId === undefined || pathname === payoutAt) return;
    let cancelled = false;
    loadSeenPayout().then(() => {
      if (!cancelled && !isPayoutSeen(sessionId)) router.replace(payoutAt);
    });
    return () => {
      cancelled = true;
    };
  }, [sessionId, pathname, router, payoutAt]);
}
