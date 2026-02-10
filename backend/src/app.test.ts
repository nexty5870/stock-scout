import { describe, it, expect } from 'vitest';
import app from './app.js';

describe('GET /api/health', () => {
  it('returns status ok and timestamp', async () => {
    const res = await app.request('/api/health');
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body.status).toBe('ok');
    expect(body.timestamp).toBeDefined();
    expect(new Date(body.timestamp).toISOString()).toBe(body.timestamp);
  });

  it('returns JSON content type', async () => {
    const res = await app.request('/api/health');
    expect(res.headers.get('content-type')).toContain('application/json');
  });

  it('includes CORS headers for allowed origin', async () => {
    const res = await app.request('/api/health', {
      headers: { Origin: 'http://localhost:5183' },
    });
    expect(res.headers.get('access-control-allow-origin')).toBe('http://localhost:5183');
  });

  it('handles OPTIONS preflight', async () => {
    const res = await app.request('/api/health', {
      method: 'OPTIONS',
      headers: {
        Origin: 'http://localhost:5183',
        'Access-Control-Request-Method': 'GET',
      },
    });
    expect(res.status).toBe(204);
    expect(res.headers.get('access-control-allow-origin')).toBe('http://localhost:5183');
  });
});
