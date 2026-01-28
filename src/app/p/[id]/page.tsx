import { headers } from 'next/headers';
import { getPasteContent, getCurrentTime } from '@/lib/db';
import { notFound } from 'next/navigation';

// Display a paste as HTML
// This view doesn't count toward the view limit
export default async function PastePage({ params }: { params: { id: string } }) {
  const headersList = headers();
  const currentTime = getCurrentTime(headersList);
  
  const content = await getPasteContent(params.id, currentTime);

  // Show 404 if paste doesn't exist or is unavailable
  if (!content) {
    notFound();
  }

  return (
    <div style={{
      minHeight: '100vh',
      backgroundColor: '#f5f5f5',
      padding: '2rem'
    }}>
      <div style={{
        maxWidth: '800px',
        margin: '0 auto',
        backgroundColor: 'white',
        borderRadius: '8px',
        boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
        padding: '2rem'
      }}>
        <h1 style={{
          fontSize: '1.5rem',
          fontWeight: 'bold',
          marginBottom: '1.5rem',
          color: '#333'
        }}>
          Paste Content
        </h1>
        <pre style={{
          backgroundColor: '#f8f8f8',
          padding: '1rem',
          borderRadius: '4px',
          border: '1px solid #e0e0e0',
          whiteSpace: 'pre-wrap',
          wordWrap: 'break-word',
          fontFamily: 'monospace',
          fontSize: '0.9rem',
          lineHeight: '1.5',
          overflow: 'auto'
        }}>
          {content}
        </pre>
      </div>
    </div>
  );
}
