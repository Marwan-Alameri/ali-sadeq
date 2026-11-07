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
