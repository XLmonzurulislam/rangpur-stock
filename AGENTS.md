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
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

- Derive MongoDB password hashes above the Worker Web Crypto PBKDF2 limit with portable `@noble/hashes`; preserve stored iteration counts so existing accounts remain usable without weakening password protection.
- Admin pages share an admin-guarded layout and loader-backed query options; calculate platform totals with unrestricted MongoDB aggregation rather than limited recent-row lists so reports remain complete.
- Persist settings in MongoDB and enforce trading/fund controls on server writes with backward-compatible defaults; use the same commission calculation for previews and settlement, preserving historical executed records.
- VPS deploys go through `setup.sh`, `ssl.sh`, `update.sh` (shared helpers in `scripts/vps-common.sh`), which build with `NITRO_PRESET=node-server` and keep domain/secrets in `/etc/bazarshare/`; never pin the preset in `vite.config.ts` or commit secrets, so Lovable publishing and self-hosting both keep working.
- Closing a share is a permanent admin action settled in one MongoDB transaction via `calcCloseSettlement` (`src/lib/share-close.ts`), writing ordinary sell orders and ledger rows; closed stocks carry `closed_at` and cannot be reactivated, so no owner is left with an untradeable holding.
- Stock visibility has three states: active, halted (`is_active: false`, still listed and labelled, trading rejected on the server) and closed (`closed_at`, hidden from investors); filter lists by `is_closed`, never by `is_active`, so holders can always see what they own.
- Password changes go through `setMongoPassword` (`mongo-auth.server.ts`), which revokes the user's other sessions; there is no email recovery, so admins reset forgotten passwords.
- New MongoDB accounts verify a hashed single-use email token before sessions or sign-in; legacy users with no `email_verified_at` field remain verified. Admin-managed Gmail app passwords use AES-GCM with server-only `EMAIL_SETTINGS_ENCRYPTION_KEY`, and only the non-secret configuration may leave the server.
- Reach MongoDB only through `mongodb.server.ts`: it shares one connection per request (`withMongoConnection` in the auth middleware) and pools on Node hosts; never construct a `MongoClient` elsewhere, because connecting costs far more than any query.
- Route guards read the signed-in user from the `authUserOptions` query cache (`src/lib/auth.ts`) and re-check only a cached signed-out result; access is enforced by server functions, so guards must not call the server on every navigation.
- Admin market edits and deletion run in MongoDB transactions; never reduce finite supply below held shares or delete a stock with investor/payment records, because holdings and financial history must remain intact.
- Shared branding uses BrandLogo and the uploaded asset pointer; keep the favicon derived from the same supplied image so all account and admin screens stay consistent.
- Owner administration lives in admin-owner.functions.ts with server-verified admin access and transactional approval/payout settlement, so pending requests cannot publish or change balances without review.
- Account tools and company pages use user-scoped query keys cleared on sign-out; browser-generated statement PDFs are prepared before download to preserve mobile user activation.
- Appearance and language preferences are shared through PreferencesProvider and restored only after hydration, avoiding server/client markup mismatches.
