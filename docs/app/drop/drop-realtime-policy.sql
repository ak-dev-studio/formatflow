-- Run once in Supabase (SQL editor), then set privateChannel: true in config.js.
-- Each signed-in user can only read and write their own channel "drop:<their user id>".
alter table realtime.messages enable row level security;

drop policy if exists "drop channel read" on realtime.messages;
create policy "drop channel read" on realtime.messages for select to authenticated
  using ( realtime.topic() = 'drop:' || auth.uid()::text );

drop policy if exists "drop channel write" on realtime.messages;
create policy "drop channel write" on realtime.messages for insert to authenticated
  with check ( realtime.topic() = 'drop:' || auth.uid()::text );
