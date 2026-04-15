import { NextResponse } from 'next/server';
import { listCandidateMessages } from '@/lib/gmail';

export async function GET() {
  try {
    const messages = await listCandidateMessages(10);
    return NextResponse.json({ count: messages.length, messages });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 },
    );
  }
}
