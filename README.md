# Bazaar by Rasim Labs

Stock, vendors and an online store for shops of every size in India. Design follows the parent site (`Rasim Labs/landing-page`, see its `STYLE-GUIDE.md`).

UI only for now: there is no backend or database. Built so far: the landing page, `/login`, `/signup` and the owner app at `/dashboard`.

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
- **Login and signup**: `components/auth`, with form rules in `lib/auth-schema.ts`. `lib/auth-preview.ts` stands in for the server: it sends and saves nothing. Any 6 digits work as the code, and `000000` shows the wrong code message. For now the login button opens the dashboard without any check.
- **Owner app**: screens in `components/app`, words in `data/app-en.ts`. `components/app/store.tsx` keeps a sample business in this browser. "Start again" brings the sample back.
- **Stock rules**: `lib/inventory/model.ts`. Stock is never stored, only added up from its entries. Money is whole paise and quantities are whole thousandths. The backend should follow the same rules.
- **Vendors**: screens in `components/app/vendors`, words in `data/vendors-en.ts`, rules in `lib/inventory/purchases.ts`. What is owed is added up from bills, returns and payments. A saved bill is cancelled, never edited.
- **Online shop**: each shop's public page is `app/[shop]`, with screens in `components/shop`, words in `data/shop-en.ts` and rules in `lib/online`. It shows the same sample business as the owner app, because `lib/inventory/saved.ts` keeps that in the browser. Orders reach the owner app only in the same browser.
- **Forms**: every add and edit form opens in a modal. Pages ask for one with `useOpenForm` and `components/app/forms.tsx` shows it.
- **Customer orders**: `/dashboard/orders`, with rules in `lib/online/orders.ts`, screens in `components/app/orders` and words in `data/orders-en.ts`. An open order keeps goods aside (`freeStock`). Stock goes down and the sale is counted only when it is completed.
- **Between shops**: `/dashboard/stock/transfers`, with rules in `lib/inventory/transfers.ts`, screens in `components/app/transfers` and words in `data/transfers-en.ts`. Goods on the way are in neither shop. What did not arrive is recorded as lost or put back.
- **Reports**: `/dashboard/reports`, with sums in `lib/inventory/reports.ts`, screens in `components/app/reports` and words in `data/reports-en.ts`. Each sale keeps the cost price of that day, so old profit does not change. `lib/csv.ts` makes the Excel file.
- **Analytics**: `/dashboard/analytics`, with sums in `lib/inventory/analytics.ts`, screens in `components/app/analytics` and words in `data/analytics-en.ts`. It compares with the time before, and shows busy hours, goods that finish soon and online orders. `lib/inventory/sample-history.ts` makes two months of sample sales for it.
- **Shop design**: "Change the design" on `/dashboard/online` changes the `look` of one shop (`lib/online/look.ts`): one of four layouts in `components/shop/product-cards.tsx`, any colour (shades are made readable), logo, photo, message, picks and category order. The preview is the real page in a frame.
- **Product details**: photos, description, details, veg mark, label and search words are in `Product.about` and `Product.photos`. Photos are made smaller in the browser and kept there for now.
- **Shop addresses**: `lib/slug.ts`. Add every new top-level route to its reserved list.
- **Early access** opens the visitor's email app. Replace it with a form when there is a backend.

The page describes planned features. Before launch, check that each one really works.
