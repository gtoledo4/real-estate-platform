
import express, { Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { Pool } from 'pg';
import { timingSafeEqual } from 'node:crypto';
import { ingestionQueue } from './ingestion/queue';
import { ingestionWorker } from './ingestion/worker';

const app = express();
const port = process.env.PORT || 5000;

// HTTP security headers
app.use(helmet());

// Strict CORS policy
const allowedOrigin =
  process.env.FRONTEND_URL || 'http://localhost:3000';

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || origin === allowedOrigin) {
      callback(null, true);
    } else {
      callback(Object.assign(
        new Error('Not allowed by CORS'),
        { status: 403 }
      ));
    }
  },
  methods: ['GET', 'POST'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// Public API rate limiting
const publicLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many requests. Please try again later.'
  }
});

app.use('/api/', publicLimiter);

// Limit JSON request body size
app.use(express.json({ limit: '10kb' }));

// Database connection
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

// Health check
app.get('/health', async (_req: Request, res: Response) => {
  try {
    await pool.query('SELECT 1');

    res.json({
      status: 'healthy',
      database: 'connected'
    });
  } catch (err) {
    console.error(err);

    res.status(500).json({
      status: 'unhealthy',
      error: 'Database unavailable'
    });
  }
});

// Property API with input validation
app.get('/api/properties', async (req: Request, res: Response) => {
  const { minPrice, propertyType } = req.query;

  // Validate minimum price
  if (minPrice !== undefined) {
    if (
      typeof minPrice !== 'string' ||
      !/^\d+$/.test(minPrice) ||
      !Number.isSafeInteger(Number(minPrice)) ||
      Number(minPrice) < 0 ||
      Number(minPrice) > 100000000
    ) {
      return res.status(400).json({
        error: 'minPrice must be an integer between 0 and 100000000'
      });
    }
  }

  // Validate property type
  const allowedTypes = [
    'all',
    'single-family',
    'condo',
    'townhouse'
  ];

  if (
    propertyType !== undefined &&
    (
      typeof propertyType !== 'string' ||
      !allowedTypes.includes(propertyType)
    )
  ) {
    return res.status(400).json({
      error: 'Invalid property type'
    });
  }

  // Parameterized SQL query
  let query = 'SELECT * FROM properties WHERE 1=1';
  const values: (string | number)[] = [];

  if (minPrice !== undefined) {
    values.push(Number(minPrice));
    query += ` AND price >= $${values.length}`;
  }

  if (
    typeof propertyType === 'string' &&
    propertyType !== 'all'
  ) {
    values.push(propertyType);
    query += ` AND property_type = $${values.length}`;
  }

  // Maximum 50 property records per request
  query += ' ORDER BY id LIMIT 50';

  try {
    const result = await pool.query(query, values);

    const properties = result.rows.map(row => ({
      id: row.id,
      title: row.title,
      price: row.price,
      bedrooms: row.bedrooms,
      bathrooms: parseFloat(row.bathrooms),
      squareFeet: row.square_feet,
      imageUrl: row.image_url,
      imageAlt: row.image_alt,
      propertyType: row.property_type,
      address: {
        street: row.street,
        city: row.city,
        state: row.state,
        zipCode: row.zip_code
      }
    }));

    res.json(properties);
  } catch (err) {
    console.error(err);

    res.status(500).json({
      error: 'Internal server error'
    });
  }
});

// Sponsor API
app.get('/api/sponsors', async (_req: Request, res: Response) => {
  try {
    const result = await pool.query(
      'SELECT * FROM sponsors LIMIT 1'
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: 'No sponsor available'
      });
    }

    const row = result.rows[0];

    res.json({
      id: row.id,
      businessName: row.business_name,
      headline: row.headline,
      ctaText: row.cta_text,
      targetUrl: row.target_url,
      logoUrl: row.logo_url,
      logoAlt: row.logo_alt
    });
  } catch (err) {
    console.error(err);

    res.status(500).json({
      error: 'Internal server error'
    });
  }
});

// Protected admin ingestion endpoint
app.post('/api/admin/trigger-sync', async (
  req: Request,
  res: Response
) => {
  const expectedKey = process.env.ADMIN_API_KEY;
  const providedKey = req.get('x-admin-api-key');

  // Fail safely if the admin key is not configured
  if (!expectedKey) {
    console.error('[Admin] ADMIN_API_KEY is not configured');

    return res.status(503).json({
      error: 'Admin service unavailable'
    });
  }

  // Reject requests without an API key
  if (!providedKey) {
    return res.status(401).json({
      error: 'Unauthorized'
    });
  }

  const expectedBuffer = Buffer.from(expectedKey);
  const providedBuffer = Buffer.from(providedKey);

  // Secure API key comparison
  if (
    expectedBuffer.length !== providedBuffer.length ||
    !timingSafeEqual(expectedBuffer, providedBuffer)
  ) {
    return res.status(401).json({
      error: 'Unauthorized'
    });
  }

  try {
    const job = await ingestionQueue.add('sync-properties', {
      triggeredAt: new Date().toISOString()
    });

    console.log(
      `[Admin] Ingestion job ${job.id} queued`
    );

    return res.status(202).json({
      message: 'Ingestion job queued successfully',
      jobId: job.id,
      status: 'queued'
    });

  } catch (error) {
    console.error('[Admin] Failed to enqueue ingestion job:', error);

    return res.status(503).json({
      error: 'Ingestion service temporarily unavailable'
    });
  }
});


// Centralized error handling
app.use((
  err: Error & { status?: number },
  _req: Request,
  res: Response,
  _next: express.NextFunction
) => {
  if (err.status === 403) {
    return res.status(403).json({
      error: 'Forbidden origin'
    });
  }

  if (err.status === 413) {
    return res.status(413).json({
      error: 'Request body too large'
    });
  }

  if (err.status === 400) {
    return res.status(400).json({
      error: 'Invalid request'
    });
  }

  console.error(err);

  return res.status(500).json({
    error: 'Internal server error'
  });
});


// Start server
const server = app.listen(port, () => {
  console.log(`Server running on port ${port}`);
  console.log('[Ingestion] Worker initialized');
});

// Graceful shutdown
let shuttingDown = false;

async function shutdown(signal: string) {
  if (shuttingDown) {
    return;
  }

  shuttingDown = true;

  console.log(`[Server] Received ${signal}. Shutting down.`);

  server.close();

  try {
    await ingestionWorker.close();
    await ingestionQueue.close();
    await pool.end();

    console.log('[Server] Shutdown complete');
    process.exit(0);

  } catch (error) {
    console.error('[Server] Shutdown error:', error);
    process.exit(1);
  }
}

process.on('SIGTERM', () => {
  void shutdown('SIGTERM');
});

process.on('SIGINT', () => {
  void shutdown('SIGINT');
});
