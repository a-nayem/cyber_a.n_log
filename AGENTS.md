<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## EMPIRE architecture

- Data access: pages read and write Lovable Cloud tables from the browser through `useRows`/`useDb` in `src/lib/empire/db.ts`, protected by per-owner RLS. Why: one generic path for every table keeps pages small.
- Business rules (progress, weekly metrics, recurrence, funnel, search) are pure functions in `src/lib/empire/metrics.ts`, tested in `src/test/metrics.test.ts`. Why: rules stay testable without a database.
- Charts and weekly actuals read `activity_log`, `outreach_leads` and `checklist_completions`, never current task status. Why: history must survive edits and deletions.
- Starting data lives only in `src/lib/empire/seed.ts` and is created once when an account has no `user_settings` row.
- Record forms and tables are config-driven (`fields.ts`, `RecordDialog`, `CrudSection`); add a field config instead of a bespoke form.
- GitHub data is public, unauthenticated, fetched in the browser via `useGithub`; always tag it as from GitHub.
- All signed-in pages live under `src/routes/_authenticated/`, render client-side after mount, and use `useQuery` with a session check, not loaders.
