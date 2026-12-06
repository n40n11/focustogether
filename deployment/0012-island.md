# 0012 · The island trial

**Where you are:** the real project has had migrations 0001 to 0021
(`deployment/0001-setup-and-launch.md`, step 2, and the later runbooks, check
which).

**What this update brings:** Namaste Focused, a new look to try beside the
old game. Players switch in **Settings → The island**, or open `/island`, and
switch back at the plinth on the island. Nobody is moved across by this
update. `docs/PLAN.md` says what the trial leaves out.

Nobody's data changes. The old game behaves as before.

---

## 1. Run migration 0022, just before merging

Check it hasn't been run already:

```sql
select to_regprocedure('public.take_seat(integer, integer)') is not null as done;
```

If that says `false`, run `supabase/migrations/0022_island.sql` once, as one
transaction (Claude does this through the Supabase connector, in an
md5-guarded `do` block, as `CLAUDE.md` describes). It adds three columns to
`profiles`, adds `take_seat`, `get_seats` and `private.seat_of`, lets
`may_listen` hear the island's channels, and replaces the policy for speaking
on a channel with one that lists them too.

The app that's already live works the same before and after, so there's no
hurry between this and the merge.

Afterwards the query says `true`. Then run the security advisor.

## 2. Merge, then check

- [ ] The car park opens as before.
- [ ] **Settings → Try the island**: you're on the stormy island. Reload: still
      there.
- [ ] Through the door, onto a ledge, **Focus**. A friend on the island sees
      you sitting there.
- [ ] Give up, out of the right-hand door into the garden: a friend there
      walks about.
- [ ] At the plinth on the arrival island, **Back to the old game**.
