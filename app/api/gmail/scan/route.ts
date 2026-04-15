import { NextResponse } from 'next/server';
import { scanInbox } from '@/lib/processor';

export async function GET() {
  try {
    const result = await scanInbox(5);
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 },
    );
  }
}

export const POST = GET;
