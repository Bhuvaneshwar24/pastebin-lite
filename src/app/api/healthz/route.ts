import { NextResponse } from 'next/server';
import { checkHealth } from '@/lib/db';

export async function GET() {
  try {
    const isHealthy = await checkHealth();
    
    return NextResponse.json(
      { ok: isHealthy },
      { status: 200 }
    );
  } catch (error) {
    return NextResponse.json(
      { ok: false },
      { status: 200 }
    );
  }
}
