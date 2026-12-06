import { expect, test } from './test';

// The asset studio (src/studio) only opens on your own machine, in a build made
// with EXPO_PUBLIC_TESTING=true. These tests run without it, as on the real site.
test('the asset studio is closed to players', async ({ page, fake }) => {
  await fake.open('/studio');
  await expect(page).not.toHaveURL(/\/studio/);
  await expect(page.getByText('Asset studio')).toHaveCount(0);
});
