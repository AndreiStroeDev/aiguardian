import { z } from 'zod';

const envSchema = z.object({
  APP_BASE_URL: z.string().url(),
  GEMINI_API_KEY: z.string().min(1),
  GOOGLE_CLIENT_ID: z.string().min(1),
  GOOGLE_CLIENT_SECRET: z.string().min(1),
  GOOGLE_REDIRECT_URI: z.string().url(),
  GMAIL_TARGET_EMAIL: z.string().email(),
  GMAIL_ALERT_EMAIL: z.string().email(),
  GMAIL_REFRESH_TOKEN: z.string().optional(),
  GMAIL_SCAN_QUERY: z.string().optional(),
  GMAIL_PUBSUB_TOPIC_NAME: z.string().optional(),
  GMAIL_WATCH_LABEL_IDS: z.string().optional(),
  GEMINI_MODEL: z.string().optional(),
});

export const env = envSchema.parse({
  APP_BASE_URL: process.env.APP_BASE_URL,
  GEMINI_API_KEY: process.env.GEMINI_API_KEY,
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
  GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
  GOOGLE_REDIRECT_URI: process.env.GOOGLE_REDIRECT_URI,
  GMAIL_TARGET_EMAIL: process.env.GMAIL_TARGET_EMAIL,
  GMAIL_ALERT_EMAIL: process.env.GMAIL_ALERT_EMAIL,
  GMAIL_REFRESH_TOKEN: process.env.GMAIL_REFRESH_TOKEN,
  GMAIL_SCAN_QUERY: process.env.GMAIL_SCAN_QUERY,
  GMAIL_PUBSUB_TOPIC_NAME: process.env.GMAIL_PUBSUB_TOPIC_NAME,
  GMAIL_WATCH_LABEL_IDS: process.env.GMAIL_WATCH_LABEL_IDS,
  GEMINI_MODEL: process.env.GEMINI_MODEL,
});

export function hasRefreshToken() {
  return Boolean(env.GMAIL_REFRESH_TOKEN);
}
