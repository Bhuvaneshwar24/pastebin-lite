import { NextRequest, NextResponse } from 'next/server';
import { createPaste } from '@/lib/db';

// Request body interface
interface CreatePasteRequest {
  content?: string;
  ttl_seconds?: number;
  max_views?: number;
}

// POST /api/pastes - Create a new paste
export async function POST(request: NextRequest) {
  try {
    const body: CreatePasteRequest = await request.json();

    // Validate that content is provided and non-empty
    if (!body.content || typeof body.content !== 'string' || body.content.trim() === '') {
      return NextResponse.json(
        { error: 'Content is required and must be a non-empty string' },
        { status: 400 }
      );
    }

    // Validate ttl_seconds if provided
    if (body.ttl_seconds !== undefined) {
      if (
        typeof body.ttl_seconds !== 'number' ||
        !Number.isInteger(body.ttl_seconds) ||
        body.ttl_seconds < 1
      ) {
        return NextResponse.json(
          { error: 'ttl_seconds must be an integer >= 1' },
          { status: 400 }
        );
      }
    }

    // Validate max_views if provided
    if (body.max_views !== undefined) {
      if (
        typeof body.max_views !== 'number' ||
        !Number.isInteger(body.max_views) ||
        body.max_views < 1
      ) {
        return NextResponse.json(
          { error: 'max_views must be an integer >= 1' },
          { status: 400 }
        );
      }
    }

    // Create the paste
    const result = await createPaste(
      body.content,
      body.ttl_seconds,
      body.max_views
    );

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    console.error('Error creating paste:', error);
    return NextResponse.json(
      { error: 'Failed to create paste' },
      { status: 500 }
    );
  }
}
