# Gmail Gemini Phishing Detector

A personal-use Next.js + Vercel backend that:
- reads candidate Gmail emails
- analyzes them with Gemini
- labels them in Gmail
- sends you an alert email if they look suspicious or phishing-related

This version is intentionally database-free.

## What it does

- `AI_PROCESSED` label: added after an email is scanned
- `PHISHING_DETECTED` label: added when Gemini says `phishing`
- `SUSPICIOUS_EMAIL` label: added when Gemini says `suspicious`
- sends a plain-text alert email to `GMAIL_ALERT_EMAIL`

## Important limitation

This project **does not create a native Gmail popup**. Gmail's own built-in warning banners are not something you can inject through the Gmail API. The practical alternatives are labels, alert emails, or building a separate Gmail add-on later.

## 1. Create the Google Cloud project

1. Go to Google Cloud Console
2. Create a project
3. Enable **Gmail API**
4. Configure the **OAuth consent screen**
5. Create an **OAuth Client ID** for a web app
6. Add redirect URIs:
   - `http://localhost:3000/api/auth/callback`
   - `https://YOUR-VERCEL-DOMAIN/api/auth/callback`

The Gmail API uses OAuth scopes for mailbox access, and message modification / sending require scopes like `gmail.modify` and `gmail.send`. citeturn738190search3turn741538search22

## 2. Local setup

```bash
npm install
cp .env.example .env.local
npm run dev
```

Fill in `.env.local`.

## 3. Get the Gmail refresh token

1. Visit `http://localhost:3000/api/auth/start`
2. Sign in to the Gmail account you want to scan
3. Approve access
4. You will land on `/api/auth/callback` with token JSON
5. Copy `refresh_token` into `GMAIL_REFRESH_TOKEN`

Google's web-server OAuth flow returns tokens that you can store and later use to refresh access tokens server-side. citeturn738190search14turn738190search18

## 4. Test the basics

### Create labels

Open:

```bash
http://localhost:3000/api/debug/labels
```

### See candidate emails

Open:

```bash
http://localhost:3000/api/debug/recent
```

### Scan and classify

Open:

```bash
http://localhost:3000/api/gmail/scan
```

The project searches Gmail with `GMAIL_SCAN_QUERY`. By default:

```text
-label:AI_PROCESSED -from:me newer_than:2d
```

That prevents re-processing older messages and helps avoid alert loops on your own sent mail.

## 5. Deploy to Vercel

1. Push this repo to GitHub
2. Import the repo into Vercel
3. Add the same environment variables in Vercel project settings
4. Change:
   - `APP_BASE_URL`
   - `GOOGLE_REDIRECT_URI`
5. Redeploy

Next.js route handlers live under `app/api/.../route.ts`, and environment variables are supported through `.env*` locally and project env settings in deployment. citeturn738190search6turn738190search2turn738190search17

## 6. Optional: real-time Gmail notifications

For automatic scanning when Gmail changes, you can use Gmail `users.watch`, which publishes mailbox-change notifications through Cloud Pub/Sub. citeturn738190search4turn738190search0

### Set up Pub/Sub

1. Create a Pub/Sub topic, for example `gmail-push`
2. Create a push subscription pointing to:
   - `https://YOUR-VERCEL-DOMAIN/api/gmail/webhook`
3. Put the full topic path into `GMAIL_PUBSUB_TOPIC_NAME`, for example:
   - `projects/my-project/topics/gmail-push`
4. Call:
   - `/api/gmail/watch`

Pub/Sub push endpoints can be authenticated, and Google recommends validating push auth if you enable it. This starter keeps the webhook simple, so add request authentication before using it in a more exposed environment. citeturn741538search2turn741538search5turn741538search8

### Why no database?

This project deliberately avoids storing a processing state in a DB. Instead, it uses Gmail labels as state:
- already scanned = `AI_PROCESSED`
- suspicious = `SUSPICIOUS_EMAIL`
- phishing = `PHISHING_DETECTED`

That keeps the app simpler for a one-account personal deployment.

## 7. Gmail popup warning

This project does **not** create a native Gmail popup.

If you want a visual warning inside Gmail later, build a **Google Workspace Gmail add-on** with a contextual trigger. Gmail add-ons can show a contextual UI card when a user opens a message. citeturn741538search0turn741538search3turn741538search6

## 8. File-by-file summary

- `lib/env.ts` — validates environment variables
- `lib/google.ts` — OAuth client and Gmail auth
- `lib/gmail.ts` — Gmail helpers, label creation, message parsing, watch registration, sending alert emails
- `lib/gemini.ts` — Gemini structured phishing classification
- `lib/processor.ts` — orchestrates scan -> analyze -> label -> alert
- `lib/pubsub.ts` — decodes Pub/Sub push payloads
- `app/api/auth/start/route.ts` — starts Google OAuth
- `app/api/auth/callback/route.ts` — receives tokens after OAuth
- `app/api/gmail/scan/route.ts` — manual scan trigger
- `app/api/gmail/watch/route.ts` — registers Gmail watch
- `app/api/gmail/webhook/route.ts` — Pub/Sub push endpoint
- `app/api/debug/labels/route.ts` — creates/verifies labels
- `app/api/debug/recent/route.ts` — inspects candidate messages without analysis

## 9. Suggested first run order

1. Local dev
2. `/api/auth/start`
3. copy refresh token into env
4. restart app
5. `/api/debug/labels`
6. `/api/debug/recent`
7. `/api/gmail/scan`
8. deploy to Vercel
9. test again on Vercel
10. add Pub/Sub + `/api/gmail/watch`

## 10. Notes

- Keep the Gemini call server-side only
- Start with labeling and alert email, not auto-archiving
- The Gmail API has quota limits at both the project and user levels, so avoid excessive scans or very tight polling loops. citeturn741538search13
