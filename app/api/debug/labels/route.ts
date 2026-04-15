import { NextResponse } from 'next/server';
import { ensureSystemLabels } from '@/lib/gmail';

export async function GET() {
  try {
    const labels = await ensureSystemLabels();
    return NextResponse.json({ labels });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 },
    );
  }
}
