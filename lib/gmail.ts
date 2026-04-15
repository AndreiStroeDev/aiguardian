import { Buffer } from 'node:buffer';
import type { gmail_v1 } from 'googleapis';
import { getAuthorizedGmailClient } from '@/lib/google';
import { env } from '@/lib/env';

export type ParsedEmail = {
  id: string;
  threadId: string;
  subject: string;
  from: string;
  replyTo?: string;
  to?: string;
  date?: string;
  snippet?: string;
  plainTextBody: string;
  htmlBody?: string;
  links: string[];
  headers: Record<string, string>;
};

export const LABELS = {
  processed: 'AI_PROCESSED',
  phishing: 'PHISHING_DETECTED',
  suspicious: 'SUSPICIOUS_EMAIL',
};

function decodeBase64Url(input?: string | null) {
  if (!input) return '';
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  return Buffer.from(normalized, 'base64').toString('utf8');
}

function extractHeader(headers: gmail_v1.Schema$MessagePartHeader[] | undefined, name: string) {
  return headers?.find((h) => h.name?.toLowerCase() === name.toLowerCase())?.value;
}

function walkParts(part: gmail_v1.Schema$MessagePart | undefined, out: { text: string[]; html: string[] }) {
  if (!part) return;

  if (part.mimeType === 'text/plain' && part.body?.data) {
    out.text.push(decodeBase64Url(part.body.data));
  }

  if (part.mimeType === 'text/html' && part.body?.data) {
    out.html.push(decodeBase64Url(part.body.data));
  }

  for (const child of part.parts ?? []) {
    walkParts(child, out);
  }
}

function extractLinks(text: string) {
  const regex = /https?:\/\/[^\s<>"]+/gi;
  return Array.from(new Set(text.match(regex) ?? []));
}

export async function ensureLabel(labelName: string) {
  const gmail = getAuthorizedGmailClient();
  const existing = await gmail.users.labels.list({ userId: 'me' });
  const found = existing.data.labels?.find((label) => label.name === labelName);
  if (found?.id) return found.id;

  const created = await gmail.users.labels.create({
    userId: 'me',
    requestBody: {
      name: labelName,
      labelListVisibility: 'labelShow',
      messageListVisibility: 'show',
    },
  });

  if (!created.data.id) {
    throw new Error(`Failed to create label ${labelName}`);
  }

  return created.data.id;
}

export async function ensureSystemLabels() {
  const processedId = await ensureLabel(LABELS.processed);
  const phishingId = await ensureLabel(LABELS.phishing);
  const suspiciousId = await ensureLabel(LABELS.suspicious);
  return { processedId, phishingId, suspiciousId };
}

export async function listCandidateMessages(maxResults = 10) {
  const gmail = getAuthorizedGmailClient();
  const query = env.GMAIL_SCAN_QUERY ?? '-label:AI_PROCESSED -from:me newer_than:2d';
  const res = await gmail.users.messages.list({
    userId: 'me',
    q: query,
    maxResults,
  });
  return res.data.messages ?? [];
}

export async function getMessage(messageId: string): Promise<ParsedEmail> {
  const gmail = getAuthorizedGmailClient();
  const res = await gmail.users.messages.get({
    userId: 'me',
    id: messageId,
    format: 'full',
  });

  const message = res.data;
  const payload = message.payload;
  const headersArray = payload?.headers ?? [];
  const collected = { text: [] as string[], html: [] as string[] };

  if (payload?.body?.data && payload.mimeType === 'text/plain') {
    collected.text.push(decodeBase64Url(payload.body.data));
  }
  if (payload?.body?.data && payload.mimeType === 'text/html') {
    collected.html.push(decodeBase64Url(payload.body.data));
  }
  walkParts(payload, collected);

  const plainTextBody = collected.text.join('\n\n').trim();
  const htmlBody = collected.html.join('\n\n').trim();
  const combinedBody = `${plainTextBody}\n\n${htmlBody}`;
  const headerMap = Object.fromEntries(
    headersArray
      .filter((h): h is Required<Pick<gmail_v1.Schema$MessagePartHeader, 'name' | 'value'>> => Boolean(h.name && h.value))
      .map((h) => [h.name.toLowerCase(), h.value]),
  );

  return {
    id: message.id ?? messageId,
    threadId: message.threadId ?? '',
    subject: extractHeader(headersArray, 'Subject') ?? '(no subject)',
    from: extractHeader(headersArray, 'From') ?? '',
    replyTo: extractHeader(headersArray, 'Reply-To') ?? undefined,
    to: extractHeader(headersArray, 'To') ?? undefined,
    date: extractHeader(headersArray, 'Date') ?? undefined,
    snippet: message.snippet ?? undefined,
    plainTextBody: plainTextBody || stripHtml(htmlBody) || message.snippet || '',
    htmlBody: htmlBody || undefined,
    links: extractLinks(combinedBody),
    headers: headerMap,
  };
}

function stripHtml(input?: string) {
  if (!input) return '';
  return input
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function applyLabels(messageId: string, addLabelIds: string[]) {
  const gmail = getAuthorizedGmailClient();
  await gmail.users.messages.modify({
    userId: 'me',
    id: messageId,
    requestBody: {
      addLabelIds,
    },
  });
}

function base64UrlEncode(input: string) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

export async function sendAlertEmail(args: {
  original: ParsedEmail;
  verdict: string;
  confidence: number;
  reasons: string[];
  indicators: Record<string, boolean>;
}) {
  const gmail = getAuthorizedGmailClient();

  const bodyLines = [
    `Phishing detector result: ${args.verdict.toUpperCase()}`,
    `Confidence: ${args.confidence}`,
    '',
    'Reasons:',
    ...args.reasons.map((reason) => `- ${reason}`),
    '',
    'Indicators:',
    ...Object.entries(args.indicators).map(([key, value]) => `- ${key}: ${value}`),
    '',
    'Original email:',
    `From: ${args.original.from}`,
    `Reply-To: ${args.original.replyTo ?? ''}`,
    `Subject: ${args.original.subject}`,
    `Date: ${args.original.date ?? ''}`,
    `Snippet: ${args.original.snippet ?? ''}`,
    '',
    'Extracted links:',
    ...(args.original.links.length ? args.original.links : ['(none)']),
    '',
    'Body preview:',
    args.original.plainTextBody.slice(0, 4000),
  ];

  const raw = [
    `To: ${env.GMAIL_ALERT_EMAIL}`,
    `Subject: [Phishing Alert] ${args.verdict.toUpperCase()} - ${args.original.subject}`,
    'Content-Type: text/plain; charset="UTF-8"',
    '',
    bodyLines.join('\n'),
  ].join('\n');

  await gmail.users.messages.send({
    userId: 'me',
    requestBody: {
      raw: base64UrlEncode(raw),
    },
  });
}

export async function registerWatch() {
  const gmail = getAuthorizedGmailClient();
  if (!env.GMAIL_PUBSUB_TOPIC_NAME) {
    throw new Error('Missing GMAIL_PUBSUB_TOPIC_NAME');
  }

  const labelIds = env.GMAIL_WATCH_LABEL_IDS
    ? env.GMAIL_WATCH_LABEL_IDS.split(',').map((item) => item.trim()).filter(Boolean)
    : ['INBOX'];

  const res = await gmail.users.watch({
    userId: 'me',
    requestBody: {
      topicName: env.GMAIL_PUBSUB_TOPIC_NAME,
      labelIds,
      labelFilterBehavior: 'INCLUDE',
    },
  });

  return res.data;
}
