import { env } from '@/lib/env';
import { z } from 'zod';
import type { ParsedEmail } from '@/lib/gmail';

const phishingResultSchema = z.object({
  verdict: z.enum(['safe', 'suspicious', 'phishing']),
  confidence: z.number().min(0).max(1),
  reasons: z.array(z.string()).max(10),
  indicators: z.object({
    spoofed_domain: z.boolean(),
    credential_request: z.boolean(),
    urgent_language: z.boolean(),
    suspicious_link: z.boolean(),
    reply_to_mismatch: z.boolean(),
    impersonation_branding: z.boolean(),
  }),
  summary: z.string().max(500),
});

export type PhishingResult = z.infer<typeof phishingResultSchema>;

function buildPrompt(email: ParsedEmail) {
  return `You are an email phishing detection system.
Return only valid JSON matching the requested schema.
Be conservative. Mark an email as phishing only when multiple strong signals are present.

Evaluate the email below.

From: ${email.from}
Reply-To: ${email.replyTo ?? ''}
To: ${email.to ?? ''}
Subject: ${email.subject}
Date: ${email.date ?? ''}

Headers:
${JSON.stringify(email.headers, null, 2)}

Links:
${email.links.join('\n') || '(none)'}

Body:
${email.plainTextBody.slice(0, 12000)}

Rules:
- Use verdict = phishing only for high-confidence malicious behavior.
- Use verdict = suspicious if there are warning signs but not enough evidence.
- Use verdict = safe if normal.
- confidence must be between 0 and 1.
- reasons should be short.
- summary should be one short paragraph.
- indicators must all be booleans.`;
}

export async function analyzeEmailWithGemini(email: ParsedEmail): Promise<PhishingResult> {
  const model = env.GEMINI_MODEL || 'gemini-2.5-flash';
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${env.GEMINI_API_KEY}`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [{ text: buildPrompt(email) }],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: 'application/json',
          responseSchema: {
            type: 'OBJECT',
            properties: {
              verdict: { type: 'STRING', enum: ['safe', 'suspicious', 'phishing'] },
              confidence: { type: 'NUMBER' },
              reasons: { type: 'ARRAY', items: { type: 'STRING' } },
              indicators: {
                type: 'OBJECT',
                properties: {
                  spoofed_domain: { type: 'BOOLEAN' },
                  credential_request: { type: 'BOOLEAN' },
                  urgent_language: { type: 'BOOLEAN' },
                  suspicious_link: { type: 'BOOLEAN' },
                  reply_to_mismatch: { type: 'BOOLEAN' },
                  impersonation_branding: { type: 'BOOLEAN' },
                },
                required: [
                  'spoofed_domain',
                  'credential_request',
                  'urgent_language',
                  'suspicious_link',
                  'reply_to_mismatch',
                  'impersonation_branding',
                ],
              },
              reasons_summary: { type: 'STRING' },
              summary: { type: 'STRING' },
            },
            required: ['verdict', 'confidence', 'reasons', 'indicators', 'summary'],
          },
        },
      }),
    },
  );

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Gemini request failed: ${response.status} ${errorText}`);
  }

  const data = await response.json();
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error('Gemini returned no text output');
  }

  const parsedJson = JSON.parse(text);
  return phishingResultSchema.parse(parsedJson);
}
