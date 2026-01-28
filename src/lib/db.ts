import { kv } from '@vercel/kv';

// Main paste data structure
export interface Paste {
  id: string;
  content: string;
  ttl_seconds?: number;
  max_views?: number;
  created_at: number;
  views: number;
}

// Response format for API
interface PasteResponse {
  content: string;
  remaining_views: number | null;
  expires_at: string | null;
}

// Get current time - handles test mode for deterministic testing
// If TEST_MODE=1 env var is set, we can use x-test-now-ms header for testing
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

// Check if paste has expired based on TTL
function isPasteExpired(paste: Paste, currentTime: number): boolean {
  if (paste.ttl_seconds) {
    const expiresAt = paste.created_at + (paste.ttl_seconds * 1000);
    return currentTime >= expiresAt;
  }
  return false;
}

// Check if max views constraint has been reached
function isPasteViewExceeded(paste: Paste): boolean {
  if (paste.max_views !== undefined && paste.max_views !== null) {
    return paste.views >= paste.max_views;
  }
  return false;
}

// Create a new paste with optional TTL and max_views constraints
export async function createPaste(
  content: string,
  ttl_seconds?: number,
  max_views?: number
): Promise<{ id: string; url: string }> {
  const id = generateId();
  const created_at = Date.now();
  
  // Build paste object with optional fields
  const paste: Paste = {
    id,
    content,
    created_at,
    views: 0,
    ...(ttl_seconds !== undefined && { ttl_seconds }),
    ...(max_views !== undefined && { max_views }),
  };

  // Store paste in KV store
  await kv.set(`paste:${id}`, JSON.stringify(paste));
  
  // Set TTL in Redis if specified - this auto-deletes the key after expiry
  if (ttl_seconds) {
    await kv.expire(`paste:${id}`, ttl_seconds);
  }

  // Generate the shareable URL
  let baseUrl: string;
  
  if (process.env.NEXT_PUBLIC_BASE_URL) {
    baseUrl = process.env.NEXT_PUBLIC_BASE_URL;
  } else if (process.env.VERCEL_URL) {
    baseUrl = `https://${process.env.VERCEL_URL}`;
  } else {
    baseUrl = '';
  }
  
  return {
    id,
    url: `${baseUrl}/p/${id}`,
  };
}

// Fetch paste and increment view count
// Each successful fetch counts as one view
export async function fetchPaste(
  id: string,
  currentTime: number
): Promise<PasteResponse | null> {
  const data = await kv.get<string>(`paste:${id}`);
  
  if (!data) {
    return null;
  }

  const paste: Paste = JSON.parse(data);

  // Check expiration
  if (isPasteExpired(paste, currentTime)) {
    await kv.del(`paste:${id}`);
    return null;
  }

  // Check if view limit already exceeded
  if (isPasteViewExceeded(paste)) {
    await kv.del(`paste:${id}`);
    return null;
  }

  // Increment view count
  paste.views += 1;

  // Check if this view triggers the limit
  const nowExceeded = isPasteViewExceeded(paste);

  // Update or delete based on constraint
  if (nowExceeded) {
    await kv.del(`paste:${id}`);
  } else {
    await kv.set(`paste:${id}`, JSON.stringify(paste));
    // Make sure TTL is preserved if it exists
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

  // Calculate expiration time
  const expires_at = paste.ttl_seconds
    ? new Date(paste.created_at + (paste.ttl_seconds * 1000)).toISOString()
    : null;

  return {
    content: paste.content,
    remaining_views,
    expires_at,
  };
}

// Fetch paste content without counting as a view
// Used for HTML page viewing - user can refresh without consuming views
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

  // Check view limit
  if (isPasteViewExceeded(paste)) {
    await kv.del(`paste:${id}`);
    return null;
  }

  return paste.content;
}

// Generate random paste ID (8 characters alphanumeric)
function generateId(): string {
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let result = '';
  for (let i = 0; i < 8; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

// Health check - test KV connection
export async function checkHealth(): Promise<boolean> {
  try {
    // Try to ping KV store
    await kv.ping();
    return true;
  } catch (error) {
    console.error('Health check failed:', error);
    return false;
  }
}
