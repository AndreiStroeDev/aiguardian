import { hasRefreshToken } from '@/lib/env';

export default function HomePage() {
  return (
    <main style={{ maxWidth: 900, margin: '40px auto', padding: '0 20px' }}>
      <h1>Gmail Gemini Phishing Detector</h1>
      <p>This is a Vercel-ready personal backend for scanning Gmail emails with Gemini.</p>

      <h2>Status</h2>
      <ul>
        <li>Gemini key configured: yes, if your env vars are set</li>
        <li>Gmail refresh token present: {hasRefreshToken() ? 'yes' : 'no'}</li>
      </ul>

      <h2>Endpoints</h2>
      <ul>
        <li><code>/api/auth/start</code> — start Google OAuth</li>
        <li><code>/api/auth/callback</code> — OAuth callback</li>
        <li><code>/api/gmail/scan</code> — scan recent candidate emails</li>
        <li><code>/api/gmail/watch</code> — register Gmail watch</li>
        <li><code>/api/gmail/webhook</code> — Pub/Sub push endpoint for Gmail watch</li>
        <li><code>/api/debug/labels</code> — create or verify labels</li>
        <li><code>/api/debug/recent</code> — inspect the recent candidate list without analyzing</li>
      </ul>

      <h2>Important</h2>
      <p>
        Gmail does not let you inject a custom native warning popup through the Gmail API. For a true in-Gmail UI warning,
        you would need a separate Gmail add-on later. This project uses labels plus an alert email instead.
      </p>
    </main>
  );
}
