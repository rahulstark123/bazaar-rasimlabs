# Bazaar by Rasim Labs

Stock, vendors and an online store for shops of every size in India. Design follows the parent site (`Rasim Labs/landing-page`, see its `STYLE-GUIDE.md`).

Everything is kept in Postgres (Supabase, through Prisma) and photos in Cloudflare R2. A new business starts empty. Copy `.env.example` to `.env.local` first. `npm run test:db` tests the server rules on the real database, with businesses of its own that it removes.

```bash
npm install
npm run dev        # http://localhost:3000
npm run lint
npm run typecheck
npm test
npm run build
```

- **Words**: `data/en.ts`. For Hindi, add `data/hi.ts` with the same shape and choose it in `data/content.ts`.
- **Address, contact, search title**: `lib/site.ts`
- **Colours**: `app/globals.css`
- **Sections, in order**: `app/page.tsx`
- **Live stock demo**: `components/stock-demo.tsx`, with its rules in `lib/demo-stock.ts`
- **Login and signup**: screens in `components/auth`, form rules in `lib/auth-schema.ts`, server actions in `app/(auth)/actions.ts`. Supabase keeps the password. Signup makes the login and a workspace, then step 2 makes the first shop. `proxy.ts` renews the login and keeps visitors out of `/dashboard`.
- **Workspaces**: every business has an integer `wid`, made at signup. Every table has it (`prisma/schema.prisma`) and every query must filter by it. Get it from `requireMember()` or `getMember()` in `lib/server/member.ts`, never from the browser. Every new table also needs row level security, as in the first migration.
- **Changing tables**: edit the schema, write a migration in `prisma/migrations`, then `npm run db:migrate`.
- **Photos**: `savePhoto` in `lib/photo.ts` makes them small in the browser, `/api/photos` compresses them to WebP with sharp and stores them in R2 under `bazaar/<wid>/`. Sizes are in `lib/photo-kinds.ts`. Supplier bills open only for their own workspace. Photos that are no longer used are not deleted yet.
- **Countries, states, cities**: `public/places`, made by `scripts/make-places.mjs` from the Countries States Cities Database (ODbL, so the credit in the footer must stay).
- **Owner app**: screens in `components/app`, words in `data/app-en.ts`. `components/app/store.tsx` gets the whole business with the page. A change is sent as a command, such as `POST /api/business/sell`, and only what changed comes back. It asks for news every 20 seconds.
- **Saving**: commands and their checks are in `lib/business/commands.ts`. `lib/server/business.ts` locks the workspace, reads what is needed, runs the same rules as `lib/inventory`, and writes the difference in one transaction. Column names are in `lib/server/tables.ts` and must match `prisma/schema.prisma`. Only owners have a login for now.
- **Stock rules**: `lib/inventory/model.ts`. Stock is never stored, only added up from its entries. Money is whole paise and quantities are whole thousandths. The backend should follow the same rules.
- **Vendors**: screens in `components/app/vendors`, words in `data/vendors-en.ts`, rules in `lib/inventory/purchases.ts`. What is owed is added up from bills, returns and payments. A saved bill is cancelled, never edited.
- **Counter**: New sale (`components/app/sale-screen.tsx`, checkout in `components/app/billing`) takes a discount, cash, UPI, both, or pay later. Past bills are at `/dashboard/sale/bills`. A return or cancelled bill is kept as a sale with minus signs (`lib/inventory/sales.ts`), so reports add up by themselves.
- **Customers**: people who pay later, at `/dashboard/customers`, with rules in `lib/inventory/customers.ts`. What they owe is added up from bills, returns and payments. Words for both are in `data/billing-en.ts`.
- **Plans**: Free, Pro and Pro Max. Prices, limits and what a change costs are in `lib/plans.ts`, words in `data/plans-en.ts`. The owner chooses for how many stores and pays 30 days with Razorpay (`lib/server/plan-payments.ts`, `app/api/plan`). Nothing renews by itself; when the days are over it is the Free plan again and nothing is deleted. The server enforces the number of stores, products and staff, and the paid parts listed in `FEATURES` (each command says what it `needs`). Shop tools (calculator, GST, profit, discount, price per kg, cash count, notes) sit on the right of wide screens and under More on a phone: `components/app/tools/`, with the sums in `lib/tools.ts`. Cash counts and notes stay in the browser only. Locked pages show a modal from `components/app/plan-lock.tsx`. AI answers are counted per business per day in `lib/server/ai-uses.ts`.
- **Online shop**: each shop's public page is `app/[code]/[shop]` (found by its 6-character code, see `lib/slug.ts`), with screens in `components/shop`, words in `data/shop-en.ts` and rules in `lib/online`. `lib/online/page.ts` picks what a customer may see: no cost price and no exact stock. Orders go to `app/api/shop/[code]/orders`, and the customer follows them on a secret link.
- **Goods on the page**: "Choose goods" on `/dashboard/online` makes goods active or inactive for one shop (`components/app/goods-form.tsx`, kept as `hidden` in `lib/online/shop.ts`).
- **Shops**: edit and delete on `/dashboard/shops` (`components/app/shop-dialogs.tsx`), with rules in `lib/inventory/shops.ts`. Deleting removes the shop's orders, sales, stock and bills for good. What is owed to vendors stays in their opening balance.
- **Forms**: every add and edit form opens in a modal. Pages ask for one with `useOpenForm` and `components/app/forms.tsx` shows it.
- **Customer orders**: `/dashboard/orders`, with rules in `lib/online/orders.ts`, screens in `components/app/orders` and words in `data/orders-en.ts`. An open order keeps goods aside (`freeStock`). Stock goes down and the sale is counted only when it is completed.
- **Between shops**: `/dashboard/stock/transfers`, with rules in `lib/inventory/transfers.ts`, screens in `components/app/transfers` and words in `data/transfers-en.ts`. Goods on the way are in neither shop. What did not arrive is recorded as lost or put back.
- **Reports**: `/dashboard/reports`, with sums in `lib/inventory/reports.ts`, screens in `components/app/reports` and words in `data/reports-en.ts`. Each sale keeps the cost price of that day, so old profit does not change. `lib/csv.ts` makes the Excel file.
- **Analytics**: `/dashboard/analytics`, with sums in `lib/inventory/analytics.ts`, screens in `components/app/analytics` and words in `data/analytics-en.ts`. It compares with the time before, and shows busy hours, goods that finish soon and online orders. `lib/inventory/sample-history.ts` makes sample sales for the tests.
- **Settings**: `/dashboard/settings`, with rules in `lib/payments.ts` (forms in `lib/payments-schema.ts`), screens in `components/app/settings` and words in `data/settings-en.ts`. The owner saves UPI IDs, QR photos, a payment link and a bank account. `components/pay-qr.tsx` shows the QR on sales, orders, unpaid bills and the customer's order. Payment companies need the backend, and their secret keys must never be kept in the browser.
- **AI**: ask about the shop, ideas on Home and Analytics, a bill from a typed list, product details and lines for the online shop. The browser calls `app/api/ai/route.ts`, which calls Groq with the keys in `.env.local` (see `.env.example`). Tasks are in `lib/ai/tasks.ts`, instructions in `lib/ai/prompts.ts`, the numbers sent in `lib/ai/facts.ts` (no customer, staff or vendor details), screens in `components/app/ai` and words in `data/ai-en.ts`. AI only writes text or fills a form; the owner saves. Only logged-in people can use the route.
- **Shop design**: "Change the design" on `/dashboard/online` changes the `look` of one shop (`lib/online/look.ts`): one of four layouts in `components/shop/product-cards.tsx`, any colour (shades are made readable), logo, photo, message, picks and category order. The preview is the real page in a frame.
- **Product details**: photos, description, details, veg mark, label and search words are in `Product.about` and `Product.photos`.
- **Shop addresses**: `/k7m2qx/sharma-store`. The code is made by `lib/slug.ts`, is the only one in Bazaar and never changes. The name after it can change or repeat.
- **Early access** opens the visitor's email app. Replace it with a form when there is a backend.

The page describes planned features. Before launch, check that each one really works.
