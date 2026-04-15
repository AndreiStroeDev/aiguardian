import { Buffer } from 'node:buffer';

export function decodePubSubPush(body: unknown) {
  const payload = body as {
    message?: {
      data?: string;
      messageId?: string;
      publishTime?: string;
    };
    subscription?: string;
  };

  if (!payload?.message?.data) {
    return null;
  }

  const decoded = Buffer.from(payload.message.data, 'base64').toString('utf8');
  return JSON.parse(decoded) as {
    emailAddress: string;
    historyId: string;
  };
}
