# Deploy Holy Scrap backend + custom domain

## 1. Backend (Node.js + Express + SQLite)

The backend lives in `backend/`. It handles:
- Sequential invoice numbers (`HS-YYMMDD-0001`)
- Booking form submission
- SMS to `210-748-9759` via Twilio
- Email confirmation via SMTP
- Stripe checkout + webhook (marks invoices paid)

### Render (recommended, free tier)
1. Create a new **Web Service** on Render, connect this repo, set root directory to `backend`.
2. Build command: `npm install`
3. Start command: `npm start`
4. Add environment variables (copy `backend/.env.example`):
   - `PORT=10000` (Render assigns port; use `process.env.PORT`)
   - `FRONTEND_ORIGIN=https://yourdomain.com`
   - `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER`
   - `BUSINESS_PHONE=2107489759`
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`
   - `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_DEFAULT_AMOUNT_CENTS`
5. Note your Render URL (e.g. `https://holyscrap-api.onrender.com`).

### Update frontend
Edit `book.html` and `pay.html`, replace:
```
const API_BASE = 'https://your-backend.onrender.com';
```
with your actual Render URL.

## 2. Stripe
1. Stripe Dashboard → Developers → API keys: get `STRIPE_SECRET_KEY`.
2. Developers → Webhooks: add endpoint `https://your-backend.onrender.com/api/stripe/webhook`, listen to `checkout.session.completed`, copy signing secret to `STRIPE_WEBHOOK_SECRET`.
3. Set `STRIPE_DEFAULT_AMOUNT_CENTS` (e.g. `5000` = $50.00) or pass amount per request.

## 3. Twilio (SMS)
1. Twilio Console → get `Account SID`, `Auth Token`, and a `From` phone number.
2. Set `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER`, `BUSINESS_PHONE`.

## 4. Custom domain on GitHub Pages
1. Buy your domain (e.g. `holyscrapsa.com`).
2. In repo Settings → Pages, add custom domain.
3. Add CNAME record at your DNS provider pointing to `xcrispygodx.github.io`.
4. GitHub Pages will issue SSL automatically.

## Local dev
```
cd backend
cp .env.example .env   # fill in real values
npm install
npm start
# backend on :3001
```

## Notes
- SQLite file `holyscrap.sqlite` is created in `backend/` on first run. On Render, use persistent disk or a managed DB for production durability.
- Twilio/SMTP are optional — if not configured, SMS/email are skipped and booking still succeeds.
