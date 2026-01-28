import { kv } from '@vercel/kv';

export interface Paste {
  id: string;
  content: string;
  ttl_seconds?: number;
  max_views?: number;
  created_at: number;
  views: number;
}

interface PasteResponse {
  content: string;
  remaining_views: number | null;
  expires_at: string | null;
}

// Helper to get current time (supports TEST_MODE)
export function getCurrentTime(headers?: Headers): number {
  const testMode = process.env.TEST_MODE === '1';
  
  if (testMode && headers) {
    const testNowMs = headers.get('x-test-now-ms');
    if (testNowMs) {
      const parsed = parseInt(testNowMs, 10);
      if (!isNaN(parsed)) {
        return parsed;
      }
    }
  }
  
  return Date.now();
}

// Helper to check if paste is expired
function isPasteExpired(paste: Paste, currentTime: number): boolean {
  if (paste.ttl_seconds) {
    const expiresAt = paste.created_at + (paste.ttl_seconds * 1000);
    return currentTime >= expiresAt;
  }
  return false;
}

// Helper to check if paste has exceeded view limit
function isPasteViewExceeded(paste: Paste): boolean {
  if (paste.max_views !== undefined && paste.max_views !== null) {
    return paste.views >= paste.max_views;
  }
  return false;
}

// Create a new paste
export async function createPaste(
  content: string,
  ttl_seconds?: number,
  max_views?: number
): Promise<{ id: string; url: string }> {
  const id = generateId();
  const created_at = Date.now();
  
  const paste: Paste = {
    id,
    content,
    created_at,
    views: 0,
    ...(ttl_seconds !== undefined && { ttl_seconds }),
    ...(max_views !== undefined && { max_views }),
  };

  // Store in KV
  await kv.set(`paste:${id}`, JSON.stringify(paste));
  
  // Set TTL in Redis if specified
  if (ttl_seconds) {
    await kv.expire(`paste:${id}`, ttl_seconds);
  }

  // Generate base URL for the paste
  let baseUrl: string;
  
  if (process.env.NEXT_PUBLIC_BASE_URL) {
    baseUrl = process.env.NEXT_PUBLIC_BASE_URL;
  } else if (process.env.VERCEL_URL) {
    baseUrl = `https://${process.env.VERCEL_URL}`;
  } else {
    // For local development - will be overridden by NEXT_PUBLIC_BASE_URL in .env.local
    baseUrl = '';
  }
  
  return {
    id,
    url: `${baseUrl}/p/${id}`,
  };
}

// Fetch a paste and increment view count
export async function fetchPaste(
  id: string,
  currentTime: number
): Promise<PasteResponse | null> {
  const data = await kv.get<string>(`paste:${id}`);
  
  if (!data) {
    return null;
  }

  const paste: Paste = JSON.parse(data);

  // Check if expired
  if (isPasteExpired(paste, currentTime)) {
    await kv.del(`paste:${id}`);
    return null;
  }

  // Check if view limit exceeded (before incrementing)
  if (isPasteViewExceeded(paste)) {
    await kv.del(`paste:${id}`);
    return null;
  }

  // Increment view count
  paste.views += 1;

  // Check if this view triggers the limit
  const nowExceeded = isPasteViewExceeded(paste);

  // Save updated paste (or delete if limit reached)
  if (nowExceeded) {
    await kv.del(`paste:${id}`);
  } else {
    await kv.set(`paste:${id}`, JSON.stringify(paste));
    // Preserve TTL if it exists
    if (paste.ttl_seconds) {
      const remaining = Math.ceil((paste.created_at + (paste.ttl_seconds * 1000) - currentTime) / 1000);
      if (remaining > 0) {
        await kv.expire(`paste:${id}`, remaining);
      }
    }
  }

  // Calculate remaining views
  const remaining_views = paste.max_views !== undefined && paste.max_views !== null
    ? Math.max(0, paste.max_views - paste.views)
    : null;

  // Calculate expires_at
  const expires_at = paste.ttl_seconds
    ? new Date(paste.created_at + (paste.ttl_seconds * 1000)).toISOString()
    : null;

  return {
    content: paste.content,
    remaining_views,
    expires_at,
  };
}

// Fetch paste without incrementing view (for HTML view)
export async function getPasteContent(
  id: string,
  currentTime: number
): Promise<string | null> {
  const data = await kv.get<string>(`paste:${id}`);
  
  if (!data) {
    return null;
  }

  const paste: Paste = JSON.parse(data);

  // Check if expired
  if (isPasteExpired(paste, currentTime)) {
    await kv.del(`paste:${id}`);
    return null;
  }

  // Check if view limit exceeded
  if (isPasteViewExceeded(paste)) {
    await kv.del(`paste:${id}`);
    return null;
  }

  return paste.content;
}

// Generate random ID
function generateId(): string {
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let result = '';
  for (let i = 0; i < 8; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

// Health check
export async function checkHealth(): Promise<boolean> {
  try {
    // Try to ping KV
    await kv.ping();
    return true;
  } catch (error) {
    console.error('Health check failed:', error);
    return false;
  }
}
