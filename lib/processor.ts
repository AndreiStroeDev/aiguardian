import { analyzeEmailWithGemini } from '@/lib/gemini';
import {
  applyLabels,
  ensureSystemLabels,
  getMessage,
  listCandidateMessages,
  sendAlertEmail,
} from '@/lib/gmail';

export async function scanInbox(maxResults = 5) {
  const labels = await ensureSystemLabels();
  const candidates = await listCandidateMessages(maxResults);

  const results = [] as Array<Record<string, unknown>>;

  for (const candidate of candidates) {
    if (!candidate.id) continue;

    const email = await getMessage(candidate.id);
    const analysis = await analyzeEmailWithGemini(email);

    const labelIds = [labels.processedId];
    if (analysis.verdict === 'phishing') labelIds.push(labels.phishingId);
    if (analysis.verdict === 'suspicious') labelIds.push(labels.suspiciousId);

    await applyLabels(email.id, labelIds);

    if (analysis.verdict !== 'safe') {
      await sendAlertEmail({
        original: email,
        verdict: analysis.verdict,
        confidence: analysis.confidence,
        reasons: analysis.reasons,
        indicators: analysis.indicators,
      });
    }

    results.push({
      messageId: email.id,
      subject: email.subject,
      from: email.from,
      verdict: analysis.verdict,
      confidence: analysis.confidence,
      reasons: analysis.reasons,
    });
  }

  return {
    processed: results.length,
    results,
  };
}
