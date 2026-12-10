
import { Worker } from 'bullmq';

import {
  INGESTION_QUEUE_NAME,
  redisConnection
} from './queue';

import type { IngestionJobData } from './queue';

export const ingestionWorker = new Worker<IngestionJobData>(
  INGESTION_QUEUE_NAME,

  async (job) => {
    const attempt = job.attemptsMade + 1;
    const maxAttempts = job.opts.attempts || 1;

    console.log(
      `[Ingestion Worker] ${new Date().toISOString()} ` +
      `Job ${job.id}: Attempt ${attempt}/${maxAttempts}`
    );

    const apiUrl = process.env.RESO_API_BASE_URL;

    if (!apiUrl) {
      throw new Error('RESO_API_BASE_URL is not configured');
    }

    const controller = new AbortController();

    const timeout = setTimeout(() => {
      controller.abort();
    }, 10000);

    try {
      const response = await fetch(apiUrl, {
        method: 'GET',
        headers: {
          Accept: 'application/json'
        },
        signal: controller.signal
      });

      if (!response.ok) {
        throw new Error(
          `Upstream RESO API returned HTTP ${response.status}`
        );
      }

      const data: unknown = await response.json();

      if (data === null || typeof data !== 'object') {
        throw new Error('Invalid upstream JSON response');
      }

      console.log(
        `[Ingestion Worker] Job ${job.id}: ` +
        'Upstream response received successfully'
      );

      // Resilience drill only:
      // Existing PostgreSQL property records remain unchanged.

      return {
        status: 'success',
        upstreamStatus: response.status,
        completedAt: new Date().toISOString()
      };

    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unknown upstream error';

      console.error(
        `[Ingestion Worker] Job ${job.id}: ` +
        `Attempt ${attempt}/${maxAttempts} failed: ${message}`
      );

      // Throwing the error allows BullMQ to retry the job.
      throw error instanceof Error
        ? error
        : new Error(message);

    } finally {
      clearTimeout(timeout);
    }
  },

  {
    connection: {
      ...redisConnection,
      maxRetriesPerRequest: null
    },
    concurrency: 1
  }
);

ingestionWorker.on('completed', (job) => {
  console.log(
    `[Ingestion Worker] Job ${job.id} completed successfully`
  );
});

ingestionWorker.on('failed', (job, error) => {
  if (!job) {
    console.error(
      '[Ingestion Worker] Unknown job failed:',
      error.message
    );
    return;
  }

  const maxAttempts = job.opts.attempts || 1;

  if (job.attemptsMade >= maxAttempts) {
    console.error(
      `[Ingestion Worker] Job ${job.id}: ` +
      `FINAL FAILURE after ${job.attemptsMade} attempts. ` +
      'Failed job retained in Redis.'
    );
  } else {
    console.warn(
      `[Ingestion Worker] Job ${job.id}: ` +
      `Attempt ${job.attemptsMade}/${maxAttempts} failed. ` +
      'Automatic retry scheduled.'
    );
  }
});

ingestionWorker.on('error', (error) => {
  console.error(
    '[Ingestion Worker] Worker error:',
    error.message
  );
});

ingestionWorker.on('ready', () => {
  console.log(
    '[Ingestion Worker] Ready to process RESO ingestion jobs'
  );
});
