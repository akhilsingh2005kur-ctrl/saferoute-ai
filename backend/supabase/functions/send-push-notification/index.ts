import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'npm:@supabase/supabase-js@2';

type NotificationRow = {
  id: string;
  user_id: string;
  title: string;
  message: string;
  kind: string;
};

serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 });
  }

  const secret = Deno.env.get('NOTIFICATION_WEBHOOK_SECRET');
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!secret || !supabaseUrl || !serviceKey || req.headers.get('x-webhook-secret') !== secret) {
    return new Response('Unauthorized', { status: 401 });
  }

  try {
    const payload = await req.json();
    const row = payload?.record as NotificationRow | undefined;
    if (payload?.type !== 'INSERT' || !row?.id || !row.user_id || !row.title || !row.message) {
      return new Response('Invalid notification webhook payload', { status: 400 });
    }

    const db = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const [parentResult, driverResult] = await Promise.all([
      db.from('parents').select('push_token').eq('id', row.user_id).maybeSingle(),
      db.from('drivers').select('push_token').eq('id', row.user_id).maybeSingle(),
    ]);
    if (parentResult.error) throw parentResult.error;
    if (driverResult.error) throw driverResult.error;
    const token = parentResult.data?.push_token ?? driverResult.data?.push_token;
    if (!token) return Response.json({ delivered: false, reason: 'No registered device' });

    const expoResponse = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        to: token,
        title: row.title,
        body: row.message,
        sound: 'default',
        priority: row.kind === 'sos' || row.kind === 'anomaly' ? 'high' : 'default',
        data: { notificationId: row.id, kind: row.kind },
      }),
    });
    if (!expoResponse.ok) {
      return new Response(`Expo Push API returned ${expoResponse.status}`, { status: 502 });
    }
    const ticket = (await expoResponse.json()).data?.[0];
    if (ticket?.status !== 'ok') {
      console.error('Expo rejected the push notification', ticket?.details ?? ticket?.message);
      return new Response('Expo rejected the push notification', { status: 502 });
    }
    return Response.json({ delivered: true });
  } catch (error) {
    console.error('Push notification delivery failed', error);
    return new Response('Push notification delivery failed', { status: 500 });
  }
});
