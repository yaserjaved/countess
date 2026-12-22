# Countess

**Counts everything. Misses nothing.**

![Countess landing page](docs/landing.png)

Countess is a mobile-first web app (installable to the iPhone home screen) for hospitality
procurement. Staff photograph the invoice and the delivery; Countess identifies and counts every
product, compares the count with the invoice, and drafts the claim email to the supplier.

Live: https://countess.vercel.app

<p align="center"><img src="docs/mobile.png" width="300" alt="Countess on a phone"></p>

## What it does

![A counted delivery: invoiced 6, counted 5, and the missing bottle is already in the claim](docs/count-result.png)

- **Receiving check:** invoice photo → delivery photos → counts matched to invoice lines → short
  and over items with their value → one tap drafts the claim email.
- **Price check:** every invoice line against the agreed (contract) price, or the last price paid;
  anything more than 2% above is flagged and claimed.
- **Damage check:** a second pass finds dented, broken, crushed, leaking, torn, wilted or bruised
  units; they are not accepted and the photos go with the claim.
- **Expiry dates:** label close-ups are read for best-before dates and batch numbers; the home
  screen lists what to use first.
- **Stock-take:** count shelf by shelf, set minimum and par levels, get a suggested order.
- **Stock loss:** expected stock (previous stock-take + deliveries − sales) against the latest
  stock-take, ranked by value.
- Works without signal: photos wait on the phone and send themselves later.

## Screens

A delivery check from start to claim: read the invoice, count the crates, flag the shortfall, draft the email.

![Delivery check in four steps](docs/steps.png)

The app itself: home, the delivery check camera, and settings (where simulated sales are created or a till export is imported).

![Countess app screens](docs/app-screens.png)

Everything a delivery can get wrong, from the landing page:

![Countess features](docs/features.png)

## Sales data is simulated

The demo has no real till. Sales used for stock-loss checks are **simulated**: six months of daily
sales with a realistic weekly pattern (quiet early week, busy weekend) and a December lift, written
as a till-export CSV and imported through the same importer as a real export. They are stored with
`source = 'simulated'` and labelled "Simulated" in the app. Real till exports can be imported from
Settings (CSV with date, item, quantity and optionally net sales columns).

## How it works

- **App** (`app/`): Next.js, TypeScript, Tailwind, shadcn/ui, Motion, Serwist. Deployed on Vercel.
- **API** (`backend/`): FastAPI on Modal. A vision language model identifies products and reads
  invoices and labels into structured outputs. It outlines every crate, case and item it counts,
  and flags anything it isn't sure of for review. The model is set with `COUNT_MODEL`, and every
  request's token cost is logged.
- **Evals** (`backend/evals/`): `run_eval.py` scores counts against a hand-labelled ground truth,
  with time and cost per photo, so a model or prompt change can be compared before it ships.
- **Data** (`supabase/`): Postgres with row-level security on every table, private storage for
  photos and invoices. Every outline correction is kept as training data.

## Run it

```bash
# App
cd app && npm install && npm run dev

# API
cd backend && uv run uvicorn app.main:app --reload

# Database migrations
npx supabase db push --remote --yes
```

Environment variables: `app/.env.local.example` and `backend/.env.example`.
