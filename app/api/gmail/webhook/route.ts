import { NextRequest, NextResponse } from 'next/server';
import { decodePubSubPush } from '@/lib/pubsub';
import { scanInbox } from '@/lib/processor';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const payload = decodePubSubPush(body);

    if (!payload) {
      return NextResponse.json({ ok: true, message: 'No Pub/Sub payload data found' });
    }

    const result = await scanInbox(5);

    return NextResponse.json({
      ok: true,
      gmailNotification: payload,
      scanResult: result,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 },
    );
  }
}
