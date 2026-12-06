import { iso } from './fake-supabase';
import { button, expect, pathOf, test } from './test';

// The island trial (src/app/island). The things in the picture have named
// places to press (see Spot in src/iso/IsoView).

test('in through the door, onto a ledge, and focus', async ({ page, fake }) => {
  await fake.open('/island');
  await expect(page.getByText('Namaste Focused', { exact: false })).toBeVisible();
  // Looking at the island doesn't put you at work.
  expect(fake.called('set_place')).toHaveLength(0);

  await button(page, 'The door into the house').click();
  await expect(page).toHaveURL(/\/island\/house/);
  expect(fake.called('set_place')).toContainEqual({ p_place: 'office' });
  // You come in on a ledge; sit somewhere else instead.
  await button(page, 'Ledge 6, 0').click();
  await button(page, 'Focus 25 min').click();
  await expect(page.getByText('Studying · 25 min', { exact: true })).toBeVisible();
  expect(fake.called('take_seat')).toEqual([{ p_col: 6, p_row: 0 }]);
  expect(fake.called('start_session')[0].p_minutes).toBe(25);
  // The ways out are gone while you study.
  await expect(button(page, 'The door to the garden')).toHaveCount(0);
});

test('while you study, the house is the only place', async ({ page, fake }) => {
  fake.studying(50);
  await fake.open('/island/garden');
  await expect(page.getByText('Studying · 50 min')).toBeVisible();
  expect(pathOf(page)).toBe('/island/house');
});

test("a friend's ledge can't be sat on", async ({ page, fake }) => {
  Object.assign(fake.friends[0], { status: 'focused', place: 'office', ends_at: iso(20) });
  fake.seats = [{ username: 'bob', col: 6, row: 0 }];
  fake.atDesk();
  await fake.open('/island/house');
  await expect(page.getByText('Bob', { exact: true }).first()).toBeVisible();

  // Tapping Bob's ledge goes nowhere, so you focus on the one you're on.
  await button(page, 'Ledge 6, 0').click();
  await page.clock.runFor(3000);
  await button(page, 'Focus 25 min').click();
  await expect(page.getByText('Studying · 25 min', { exact: true })).toBeVisible();
  expect(fake.called('take_seat')).toEqual([{ p_col: 4, p_row: 0 }]);
});

test('the noticeboard is friends, and a friend walking is seen', async ({ page, fake }) => {
  Object.assign(fake.friends[0], { status: 'idle', place: 'office' });
  await fake.open('/island');
  await expect.poll(() => fake.joined.has('island:bob')).toBe(true);
  // Nothing says Bob's outside until his walk arrives.
  await expect(page.getByText('Bob', { exact: true })).toHaveCount(0);
  fake.broadcastOn('island:bob', 'go', { m: 'arrival', f: [4, 5], p: [[5, 5]], t: 0 });
  await expect(page.getByText('Bob', { exact: true }).first()).toBeVisible();

  await button(page, 'The noticeboard (friends)').click();
  await expect(button(page, 'Make an invite')).toBeVisible();
  await expect(page.getByText('@bob')).toBeVisible();
});

test('a finished session pays, and the break is in the garden', async ({ page, fake }) => {
  fake.onBreak();
  fake.payoutSeen = null;
  await fake.open('/island');
  await expect(page.getByText('+27 chips')).toBeVisible();
  expect(pathOf(page)).toBe('/island/payout');

  await button(page, 'Take a break').click();
  await expect(page.getByText('of break left')).toBeVisible();
  await button(page, 'The pavilion (the shed)').click();
  await expect(page.getByText('The shed', { exact: true })).toBeVisible();
  await button(page, 'Close').first().click();
  await button(page, 'The door into the house').click();
  await expect(page).toHaveURL(/\/island\/house/);
});

test('you can swap to the island and back, and it is remembered', async ({ page, fake }) => {
  await fake.open('/');
  await button(page, 'Settings').click();
  await button(page, 'Try the island').click();
  await expect(page).toHaveURL(/\/island$/);

  await page.goto('/');
  await expect(page).toHaveURL(/\/island$/);

  await button(page, 'The plinth (settings)').click();
  await button(page, 'Back to the old game').click();
  await expect(button(page, 'Walk in')).toBeVisible();
  expect(pathOf(page)).toBe('/');
});
