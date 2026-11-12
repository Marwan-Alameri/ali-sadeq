<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- The storefront lives in src/components/store/StoreApp.tsx (ported from the client's original single-file app, ts-nocheck); catalog data comes from Lovable Cloud tables `categories`/`products` — why: keep the approved design while moving data server-side phase by phase.
- Orders are created only via the `place_order` DB function (prices, stock and totals computed server-side); status changes go through `submit_payment` (customer) and `set_order_status` (admin) — why: clients cannot tamper with prices or other users' orders.
- Commission tiers use pre-commission goods plus delivery as their base, independently per currency; distribute the surcharge across line prices and keep accounting in admin-only order_financials — why: checkout totals and saved invoices must agree without exposing internal commission records.
- Store product image paths, not expiring signed URLs; private product storage allows direct reads only to merchant admins, while the public catalog server signs only paths from RLS-readable product rows — why: storefront display must not require public storage permissions. Receipt policies remain owner/admin scoped.
- Receipt screening uses an authenticated server function and atomic privileged finalization after owner checks; never treat image screening as bank payment confirmation — why: screenshots can be forged and concurrent submissions must not reuse references.
- Platform privileges live in a separate protected platform_admins table; merchant admin roles never grant financial-report access or credit approval — why: company and store responsibilities must remain independent.
- Credit balances and append-only ledger entries are posted atomically by order triggers and authenticated RPCs with row locks; customer debt is denominated in YER — why: concurrent orders, repayments and cancellations must preserve the credit ceiling.
- Financial exports use stored order_financials, distinguish missing historical accounting, and keep subscription currency separate; Excel/PDF libraries load only on demand — why: reports must not invent historical commissions or exchange rates.
- Public catalog data is loaded during SSR through a session-free publishable client; never substitute demo stock on network errors — why: crawlers and customers must see the same actual inventory.
- Sitemap inclusion is explicit per route and derived from the router; omit generated-time lastmod — why: private workflows must stay out of search and dates must reflect actual content changes.
- Merchant credit-limit proposals are stored separately from the approved ceiling; only platform review changes purchasing capacity — why: an already approved account must not bypass company credit review.
- Limited administrators use a separate protected role and order-only RPC checks; owner-only functions manage invitations — why: hiding menus is not authorization.
- WhatsApp deliveries and jobs are durable, transactionally processed and reconciled by provider ID; ambiguous sends are never retried blindly; bounded recovery runs on subsequent deliveries and order actions — why: callbacks race sends and network timeouts do not prove failure.
- Store-wide operational settings (Haseb point, SAR rate, SAR-driven pricing) live in the single-row `store_settings` table, written only through owner/admin RPCs — why: payment display, receipt screening and bot messages must read one source of truth.
- A product flagged fixed-YER carries no Saudi price: the products trigger stores SAR 0 for it and its piece unit, and `place_order` keeps the whole Saudi side at 0 (fee not converted) when no line is SAR-priced — why: YER-only products must never inherit a derived Saudi price or a phantom Saudi total.
- Keep first-visit purchase guidance in a standalone dialog with browser-local acknowledgement read after hydration — why: onboarding must not change payment rules or block SSR catalog rendering.
