import { NextResponse } from 'next/server';
import { checkHealth } from '@/lib/db';

// GET /api/healthz - Health check endpoint
// Returns ok: true if the app can access the KV store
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
