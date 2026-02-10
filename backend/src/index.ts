import { serve } from '@hono/node-server';
import app from './app.js';

const port = 5184;

serve({ fetch: app.fetch, hostname: '0.0.0.0', port }, () => {
  console.log(`Stock Scout API running on http://0.0.0.0:${port}`);
});
