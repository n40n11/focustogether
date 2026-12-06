-- The island: a second way to play, beside the old office, garden and car park.
--
-- Everything here is added; no older function changes, so the old game keeps
-- working as it did. The island reuses the old places ('outside' for the
-- arrival tiles, 'office' for the house, 'garden' for the garden), so presence
-- and set_place are untouched.
--
--  * Seats. In the house you sit where you stand, on a ledge, one person to a
--    tile. take_seat(col, row) says where; start_session follows as usual.
--    The seat belongs to the session that starts soon after it, and is held
--    for as long as that session runs.
--  * get_seats(): who is sitting where, among you and your circle.
--  * Realtime channels "island:<username>" (where you're going, for friends
--    and their friends) and "island-chat:<username>" (what you say, for
--    friends only).

alter table public.profiles
  add column seat_col smallint check (seat_col between 0 and 15),
  add column seat_row smallint check (seat_row between 0 and 15),
  add column seat_at  timestamptz;

-- The seat someone is focusing in: their last seat, if the session now
-- running started within five minutes of their taking it.
create or replace function private.seat_of(p_user_id uuid)
returns table (seat_col integer, seat_row integer)
language sql
stable
security definer
set search_path = ''
as $$
  select p.seat_col::integer, p.seat_row::integer
  from public.profiles p
  join public.sessions s on s.user_id = p.id and s.status = 'active'
  where p.id = p_user_id
    and p.seat_at is not null
    and s.started_at + make_interval(mins => s.duration_min) > now()
    and s.started_at >= p.seat_at
    and s.started_at < p.seat_at + interval '5 minutes';
$$;

-- Takes the seat at (col, row), or says it's taken. A seat is taken while
-- someone in your circle is focusing in it, or took it in the last minute and
-- hasn't started a session since. Taking it again, or another, is fine.
create or replace function public.take_seat(p_col integer, p_row integer)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
begin
  if p_col is null or p_row is null
     or p_col not between 0 and 15 or p_row not between 0 and 15 then
    raise exception 'There''s no seat there';
  end if;

  -- One at a time, so two people can't both take the last free seat.
  perform pg_advisory_xact_lock(hashtext('take_seat'));

  if exists (
    select 1
    from public.profiles p
    where p.id = any (private.circle_of(v_uid))
      and p.id <> v_uid
      and p.seat_col = p_col and p.seat_row = p_row
      and (
        exists (select 1 from private.seat_of(p.id))
        or (
          p.seat_at > now() - interval '1 minute'
          and not exists (
            select 1 from public.sessions s
            where s.user_id = p.id and s.started_at >= p.seat_at
          )
        )
      )
  ) then
    raise exception 'That seat is taken';
  end if;

  update public.profiles
     set seat_col = p_col, seat_row = p_row, seat_at = now()
   where id = v_uid;

  return json_build_object('col', p_col, 'row', p_row);
end;
$$;

-- Who is sitting where, among you and your circle (friends and their friends).
create or replace function public.get_seats()
returns json
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
begin
  return (
    select coalesce(json_agg(json_build_object(
             'username', p.username, 'col', s.seat_col, 'row', s.seat_row
           ) order by p.username), '[]'::json)
    from public.profiles p
    cross join lateral private.seat_of(p.id) s
    where p.id = v_uid or p.id = any (private.circle_of(v_uid))
  );
end;
$$;

-- As in 0017, plus the island's channels: "island:<username>", where you're
-- going, for friends and their friends; "island-chat:<username>", what you
-- say, for friends only.
create or replace function public.may_listen(p_topic text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p_topic in ('garden:' || p.username, 'garden-chat:' || p.username,
                      'carpark:' || p.username, 'carpark-chat:' || p.username,
                      'island:' || p.username, 'island-chat:' || p.username)
      and (
        p.id = auth.uid()
        or exists (
          select 1 from public.friendships f
          where f.user_id = auth.uid() and f.friend_id = p.id
        )
        or (p_topic in ('garden:' || p.username, 'carpark:' || p.username,
                        'island:' || p.username)
            and p.id = any (private.friends_of_friends(auth.uid())))
      )
  );
$$;

-- Speaking lists the topics, so its policy is replaced.
drop policy "garden and car park: speak only on your own channels" on realtime.messages;
create policy "garden, car park and island: speak only on your own channels" on realtime.messages
  for insert to authenticated
  with check (
    realtime.messages.extension = 'broadcast'
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and (select realtime.topic()) in ('garden:' || p.username, 'garden-chat:' || p.username,
                                          'carpark:' || p.username, 'carpark-chat:' || p.username,
                                          'island:' || p.username, 'island-chat:' || p.username)
    )
  );

revoke execute on function public.take_seat(integer, integer) from public, anon;
grant execute on function public.take_seat(integer, integer) to authenticated;
revoke execute on function public.get_seats() from public, anon;
grant execute on function public.get_seats() to authenticated;
