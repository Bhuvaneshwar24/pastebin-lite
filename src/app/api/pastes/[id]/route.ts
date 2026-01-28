import { NextRequest, NextResponse } from 'next/server';
import { fetchPaste, getCurrentTime } from '@/lib/db';

// GET /api/pastes/:id - Fetch a specific paste
// Each fetch counts as a view and decrements remaining views
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;
    const currentTime = getCurrentTime(request.headers);

    const paste = await fetchPaste(id, currentTime);

    if (!paste) {
      // Paste not found, expired, or views exceeded
      return NextResponse.json(
        { error: 'Paste not found' },
        { status: 404 }
      );
    }

    return NextResponse.json(paste, { status: 200 });
  } catch (error) {
    console.error('Error fetching paste:', error);
    return NextResponse.json(
      { error: 'Failed to fetch paste' },
      { status: 500 }
    );
  }
}
