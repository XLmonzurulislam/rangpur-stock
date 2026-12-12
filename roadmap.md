# Task roadmap

## Market capital and administration
- [x] Owner clarified: add profit to the current market amount; subtract loss, without dividing by share count.
- [ ] Add capital/profit/loss inputs with price recalculation using the confirmed formula.
- [ ] Add admin market edit and safe delete, preserving investor holdings and history.
- [ ] Test the rules and verify admin save/read-back and deletion in the browser.

- [x] Wire new signups to create an investor profile, wallet, and role in the existing backend.
- [x] Connect the app to MongoDB Atlas; the driver builds successfully and a direct Atlas ping passed against the empty `bazar_share` database.
- [x] Replace the existing Postgres/Auth data flows with MongoDB-backed equivalents, then verify the main flows end to end. Verified in the browser: sign up, sign in, deposit request, admin approval, buy, sell, portfolio and ledger.
- [x] Remove the last Postgres fallback in the market data function so no screen can read the old database.
- [x] Grant the requested existing investor account its admin role.
- [ ] Social sign-in and password-recovery email need separate provider configuration; do not retain Postgres fallbacks for them.
- [ ] Leave existing Postgres data untouched unless the user explicitly requests deletion; no data migration was requested.

## Admin control center
- [x] Replace the tab-only admin screen with dedicated overview, investor, market, funds, reports, and settings pages.
- [x] Show complete platform totals, stock and sector investment, executed orders, and fee revenue from MongoDB.
- [x] Add settings with enforced trading and withdrawal controls, keeping current values unchanged.
- [x] Confirm fee on both buying and selling; admin controls the percentage in settings.
- [x] Verify admin navigation, reports, settings save/read-back, and financial rules with tests. Browser checked all six pages, settings save/read-back, buy and sell fee settlement, CSV export, signed-out denial, and desktop/mobile layout; removed all temporary test data.

## VPS hosting
- [x] Make `bash setup.sh`, `bash ssl.sh` and `bash update.sh` enough to run, secure and update the site on a VPS.
- [x] Let the owner set or change the domain, SSL email, admin email and MongoDB address by running `bash setup.sh` (asks each, Enter keeps the saved value).

## Closing a share
- [x] Admin can close a share; every owner's shares are sold automatically at the current price and paid into their balance.
- [x] Owner confirmed: the normal platform fee applies when a share is closed.

## Site review (owner asked to find and fix problems)
- [x] Halted shares stay visible (market board, trade page, portfolio) with a Halted label; only trading is blocked.
- [x] Closed shares cannot be re-priced or handed out by admin.
- [x] Investor order history with profit/loss; investor can change password; admin can set a new password for an investor.
- [ ] Waiting on the owner's list of other problems they saw.

## Email verification
- [ ] Add admin-managed Gmail address and encrypted app-password settings, with a test-email action.
- [ ] Require new accounts to verify a single-use email link before signing in; preserve existing accounts.
- [ ] Add resend and verification screens, then test the rules, build and browser flow.
- [ ] Real Gmail delivery remains to be checked after the owner enters a Gmail address and app password.

## Completing the site
- [x] Top bar reads "Rangpur Stock Market: Open/Closed" (owner chose this wording).
- [x] Market board shows top gainers, top losers and most traded shares.
- [x] News page with all announcements, How it works page, and a footer linking to them.

## Owner stocks, payouts and investor tools (owner approved the master plan)
- [x] Rules and server logic: one-time create/edit permission requests, owner Sell Balance credited on each purchase (fee charged to both investor and owner), supply limit, owner payout request, notifications, watchlist, payout setup, statement data.
- [ ] Admin server actions: grant permissions, approve/reject stock requests, pay/reject payouts, NID verified, market details data.
- [ ] Screens: My Company page, admin market details page, admin permission and request controls, payout rows in admin funds.
- [ ] Bell notifications, watchlist star and sorting on the market board, PDF statements, payout setup and avatar in profile, light/dark and Bangla/English switch.
- [ ] Browser check of all of the above. Paused: workspace credits ran out.

## Current completion request
- [ ] Install the uploaded logo in shared site branding and favicon.
- [ ] Complete owner company, permissions/approvals, payouts and admin market details.
- [ ] Complete notifications, watchlist/sorting, PDF statements, profile payout/avatar/NID and preferences.
- [ ] Verify completed market adjustments and remove earlier temporary test records.
- [ ] Run tests and signed-in browser checks; record any external blockers.
