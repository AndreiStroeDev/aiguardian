import { NextRequest, NextResponse } from 'next/server';
import { exchangeCodeForTokens } from '@/lib/google';

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get('code');
  if (!code) {
    return NextResponse.json({ error: 'Missing code' }, { status: 400 });
  }

  const tokens = await exchangeCodeForTokens(code);

  return NextResponse.json({
    message: 'Copy the refresh_token into Vercel as GMAIL_REFRESH_TOKEN. If refresh_token is missing, revoke app access and try again with prompt=consent.',
    tokens,
  });
}
