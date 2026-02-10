import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { scan } from './services/scanner.js';
import { calculateScoutScore } from './services/scout-score.js';
import { FMPClient } from './lib/fmp-client.js';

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

app.get('/api/scan', async (c) => {
  try {
    const results = await scan();
    return c.json(results);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return c.json({ error: message }, 500);
  }
});

app.get('/api/stock/:symbol', async (c) => {
  try {
    const symbol = c.req.param('symbol').toUpperCase();
    const fmp = new FMPClient();

    const [quoteData, profileData, scoreResult] = await Promise.all([
      fmp.getQuote(symbol),
      fmp.getCompanyProfile(symbol),
      calculateScoutScore(symbol),
    ]);

    const quote = (quoteData as Record<string, unknown>[])[0] ?? {};
    const profile = (profileData as Record<string, unknown>[])[0] ?? {};

    return c.json({
      symbol,
      quote,
      profile,
      signals: scoreResult.signals,
      scoutScore: scoreResult.scoutScore,
      breakdown: scoreResult.breakdown,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return c.json({ error: message }, 500);
  }
});

app.get('/api/signals/:symbol', async (c) => {
  try {
    const symbol = c.req.param('symbol').toUpperCase();
    const result = await calculateScoutScore(symbol);
    return c.json({
      symbol,
      signals: result.signals,
      scoutScore: result.scoutScore,
      breakdown: result.breakdown,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return c.json({ error: message }, 500);
  }
});

export default app;
