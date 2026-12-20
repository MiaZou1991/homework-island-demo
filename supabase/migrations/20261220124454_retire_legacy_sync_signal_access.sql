-- Production uses authenticated kaixin_production_* RPCs, not the legacy signal.
-- Historical rows are retained; rollback: grant select and add the table back to the publication.
revoke select on public.kaixin_sync_signal from anon, authenticated;
alter publication supabase_realtime drop table public.kaixin_sync_signal;
