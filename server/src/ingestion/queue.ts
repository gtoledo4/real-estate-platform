
import { Queue } from 'bullmq';

export const INGESTION_QUEUE_NAME = 'reso-ingestion';

export const redisConnection = {
  host: process.env.REDIS_HOST || 'localhost',
  port: Number(process.env.REDIS_PORT || 6379)
};

export interface IngestionJobData {
  triggeredAt: string;
}

export const ingestionQueue = new Queue<IngestionJobData>(
  INGESTION_QUEUE_NAME,
  {
    connection: redisConnection,

    defaultJobOptions: {
      attempts: 3,

      backoff: {
        type: 'exponential',
        delay: 2000
      },

      removeOnComplete: 50,

      removeOnFail: false
    }
  }
);

ingestionQueue.on('error', (error) => {
  console.error('[Ingestion Queue] Redis error:', error.message);
});
