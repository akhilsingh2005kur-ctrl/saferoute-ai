-- Push delivery for in-app notifications (optional, requires the Expo app).
--
-- Prerequisites:
--   1. supabase functions deploy send-push-notification --no-verify-jwt
--   2. supabase secrets set NOTIFICATION_WEBHOOK_SECRET=<random-secret>
--   3. Replace <project-ref> and <NOTIFICATION_WEBHOOK_SECRET> below, then run
--      this file in the SQL Editor (or psql) as the postgres role.
--
-- Every INSERT on public.notifications is sent asynchronously (pg_net) to the
-- Edge Function, which looks up the recipient's stored Expo push token and
-- calls Expo's Push API. The trigger swallows delivery-enqueue errors so a
-- push failure can never block an in-app notification.

create extension if not exists pg_net with schema extensions;

create or replace function public.notify_push_webhook()
returns trigger language plpgsql security definer set search_path = public, net, extensions as $$
begin
  begin
    perform net.http_post(
      url := 'https://<project-ref>.supabase.co/functions/v1/send-push-notification',
      body := jsonb_build_object(
        'type', 'INSERT',
        'table', 'notifications',
        'schema', 'public',
        'record', to_jsonb(NEW)
      ),
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-webhook-secret', '<NOTIFICATION_WEBHOOK_SECRET>'
      ),
      timeout_milliseconds := 5000
    );
  exception when others then
    raise warning 'push webhook enqueue failed: %', sqlerrm;
  end;
  return NEW;
end $$;

revoke all on function public.notify_push_webhook() from public;

drop trigger if exists trg_notify_push_webhook on public.notifications;
create trigger trg_notify_push_webhook
after insert on public.notifications
for each row execute function public.notify_push_webhook();
