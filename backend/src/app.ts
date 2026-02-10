import { Hono } from 'hono';
import { cors } from 'hono/cors';

const app = new Hono();

app.use('/*', cors({
  origin: ['http://localhost:5183', 'http://0.0.0.0:5183'],
  allowMethods: ['GET', 'POST', 'OPTIONS'],
  allowHeaders: ['Content-Type'],
}));

app.get('/api/screener', async (c) => {
  const { screenMidCapTech } = await import('./services/screener.js');
  const stocks = await screenMidCapTech();
  return c.json(stocks);
});

app.get('/api/health', (c) => {
  return c.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
  });
});

export default app;
