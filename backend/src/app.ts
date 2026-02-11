import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { createRoutes } from './routes.js';

const app = new Hono();

app.use('/*', cors({
  origin: ['http://localhost:5183', 'http://0.0.0.0:5183'],
  allowMethods: ['GET', 'POST', 'OPTIONS'],
  allowHeaders: ['Content-Type'],
}));

app.get('/api/health', (c) => {
  return c.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
  });
});

// Mount API routes
const routes = createRoutes();
app.route('/', routes);

export default app;
