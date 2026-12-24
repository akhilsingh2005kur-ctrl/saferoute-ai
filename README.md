# SafeRoute AI

[![Live Demo](https://img.shields.io/badge/Live%20Demo-Open%20SafeRoute%20AI-2563eb?style=for-the-badge)](https://akhilsingh2005kur-ctrl.github.io/saferoute-ai/)

**Clickable live link:** [https://akhilsingh2005kur-ctrl.github.io/saferoute-ai/](https://akhilsingh2005kur-ctrl.github.io/saferoute-ai/)

SafeRoute AI is a live-first school transportation safety platform. The admin web dashboard and the parent/driver Expo app authenticate against the same Supabase project. When credentials are missing, clients display setup instructions; they do not sign in with sample identities or simulate trips.

## Architecture

- **Admin web:** React 18, TypeScript, Vite, Tailwind, Recharts, Leaflet/OpenStreetMap, optional Google Maps.
- **Parent and driver mobile:** Expo, React Native, TypeScript, native maps, foreground GPS, secure session storage and Expo Notifications.
- **Backend:** Supabase Auth, PostgreSQL, role-based Row Level Security, Realtime, Postgres RPCs and Edge Functions.
- **Incident intelligence:** authenticated `classify-incident` Edge Function; rule-based classification is explicitly identified when the LLM is not available.
- **Push:** Expo device-token registration and a server-side delivery function. Configure the Supabase Database Webhook described below to deliver alerts.

## Project structure

```text
backend/
  supabase/
    schema.sql
    seed.sql                       Optional QA-only sample records
    functions/
      classify-incident/index.ts
      send-push-notification/index.ts
frontend/
  src/
    apps/                          Authenticated parent/driver web views
    components/                    Admin navigation, maps, login and shared UI
    lib/                           Supabase, route/ETA and incident helpers
    pages/                         Admin operations and management
    services/api.ts                Supabase data service
    store/AppContext.tsx           Auth, data, Realtime and web trip actions
mobile/
  App.tsx                          Authenticated parent/driver Expo app
  src/lib/supabase.ts              SecureStore-backed Supabase client
  app.config.ts                    Native permissions and map/push config
```

## Supabase setup

1. Create a Supabase project and run `backend/supabase/schema.sql` in its SQL Editor.
2. Create the first administrator in Supabase Auth. Promote that account from the SQL Editor using its Auth user UUID:

   ```sql
   update public.profiles set role = 'admin' where id = '<auth-user-uuid>';
   ```

3. Parent accounts can sign up in the web or mobile app; the database assigns the parent role. Create driver accounts through Auth, then use the admin **Drivers** page to assign their driver role and licence. Never grant roles from client-provided values.
4. Use the admin dashboard to add buses, routes/stops and students. Routes must have at least two stops for useful route tracking. Parents only see their own students; assigned drivers only see students on their scheduled route.
5. Schedule each trip in **Trip Management** by selecting a route, bus, driver and departure time. Drivers can start only trips assigned to their authenticated account; trip start/end and role checks are enforced by Postgres RPCs, not client-provided IDs or role values.
6. `backend/supabase/seed.sql` is optional and for QA only. It requires Auth users named `admin@example.com`, `driver@example.com`, and `parent@example.com`. Do not load its sample records into a production school.

The schema installs RLS, server-owned role checks, driver trip permissions, parent trip visibility, pickup/drop notifications, GPS deduplication, ETA updates, route-deviation incidents and push-token registration. Re-run the current schema before deploying the clients.

## Run the web dashboard

Requirements: Node.js 18+.

```powershell
cd frontend
npm install
Copy-Item .env.example .env
```

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `frontend/.env`, then run `npm run dev`. Optional `VITE_GOOGLE_MAPS_API_KEY` selects Google Maps; OpenStreetMap is used otherwise. Only the Supabase public anon key belongs in client configuration—never use a service-role key in either app.

Parents and drivers see only their authenticated app view. The admin web account can manage routes, vehicles, people, trips, incidents and notifications.

## Run the Expo app

```powershell
cd mobile
Copy-Item .env.example .env
npm install
```

Set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`, then run `npm start`. The app uses `expo-secure-store` for persisted auth and reads the account role from `profiles`. Parents can register; drivers must be provisioned by an administrator.

For native maps on Android, set `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY` to a restricted Maps SDK key before building. iOS uses the native map provider. Set `EXPO_PUBLIC_EAS_PROJECT_ID` after configuring the app with EAS to enable Expo push-token registration. Driver GPS is shared only during an active trip and uses foreground location permission.

Use `npm run typecheck` to validate mobile TypeScript. For store builds, configure EAS credentials and run `npx eas-cli build --platform android --profile production` (or `--platform ios` on macOS/EAS).

## Incident AI and push delivery

Deploy the classifier and configure the LLM secret on the server:

```powershell
supabase functions deploy classify-incident --project-ref <project-ref>
supabase secrets set GEMINI_API_KEY=<server-side-key> --project-ref <project-ref>
```

The classifier prefers `GEMINI_API_KEY` (Google Gemini), falls back to `OPENAI_API_KEY` if that is set instead, and otherwise uses a transparent rule-based classifier.

To deliver database notifications to Expo devices:

1. Set a strong shared secret and deploy the webhook-only function:

   ```powershell
   supabase secrets set NOTIFICATION_WEBHOOK_SECRET=<random-secret> --project-ref <project-ref>
   supabase functions deploy send-push-notification --no-verify-jwt --project-ref <project-ref>
   ```

2. Wire notification inserts to the function using either Supabase **Database → Webhooks** (an `INSERT` webhook on `public.notifications` targeting `send-push-notification` with the `x-webhook-secret` header set to the same secret) or the self-contained `backend/supabase/push_webhook.sql` file, which installs `pg_net` and a trigger that posts each new notification to the function while keeping `x-webhook-secret` server-side. The function checks this secret, reads the recipient's server-stored Expo token, and sends through Expo's Push API. In-app Realtime notifications still work if neither is configured.

Incident summaries and push delivery require their respective server configuration. Without the LLM key, incidents are saved with a clearly marked rule-based classification. Without the notification webhook, in-app Realtime notifications still work but remote push is not delivered.

## Build and deploy

- Web validation/build: `cd frontend; npm run build`
- Mobile type check: `cd mobile; npm run typecheck`
- Deploy the web app as a static site with `frontend` as root, `npm run build` as build command and `dist` as output directory. Set the Vite environment variables in the host.
- Deploy database changes and Edge Functions to your own Supabase project. This workspace does not contain school credentials or production API keys, and the SQL has not been applied to an external project.
