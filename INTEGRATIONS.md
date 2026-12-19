# Integrations setup

EMPIRE reads Google Calendar, Gmail, your private GitHub notifications and AI provider costs
through server functions. Tokens and keys stay on the server. Nothing here uses Lovable
connectors, so it works on any host.

## 1. Create the token table (once)

Run `supabase/migrations/20261220000000_integration_tokens.sql` in the Supabase SQL editor.
Row level security is on with no policies, so only the server (service role) can read it.

## 2. Server environment variables

Add these where the app is hosted, then redeploy.

| Variable | Needed for | Notes |
| --- | --- | --- |
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | everything | Already required by the app |
| `APP_URL` | Google | Public origin, for example `https://your-app.vercel.app`, no trailing slash |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Gmail, Calendar | See step 3 |
| `INTEGRATIONS_STATE_SECRET` | Google | Optional random string. Falls back to the service role key |
| `GITHUB_TOKEN` | GitHub inbox | Classic personal access token with the `notifications` scope |
| `OPENAI_ADMIN_KEY` | AI costs | OpenAI Admin key (`sk-admin-...`) |
| `ANTHROPIC_ADMIN_KEY` | AI costs | Anthropic Admin API key (`sk-ant-admin-...`), organization accounts only |

Each integration is independent. Anything left unset shows "not connected" in Settings.

## 3. Google (Gmail and Calendar, read-only)

1. In Google Cloud Console create a project, then enable the Gmail API and Google Calendar API.
2. Configure the OAuth consent screen. Add the scopes `calendar.readonly` and `gmail.readonly`
   and your own Google account as a test user.
3. Create an OAuth client of type Web application. Add this authorized redirect URI:
   `APP_URL/api/google/callback`
4. Put the client ID and secret in `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.
5. Open Settings, then Integrations, and press Connect Google.

While the consent screen is in Testing mode Google expires refresh tokens after 7 days. For
permanent use, publish the consent screen (In production). It stays private to you; Google shows
an "unverified app" warning that you can click through for your own account.

## 4. What shows where

- Home and Updates: upcoming events (next 14 days).
- Updates: conversations waiting for your reply (inbox, last 14 days, excluding promotions,
  social and forums, where the newest message is not from you) and the private GitHub inbox.
- AI Lab, Models and providers: spend for the last 30 days per provider, by day and by model.
