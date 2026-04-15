import { NextResponse } from 'next/server';
import { registerWatch } from '@/lib/gmail';

export async function GET() {
  try {
    const result = await registerWatch();
    return NextResponse.json({ message: 'Watch registered', result });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 },
    );
  }
}
