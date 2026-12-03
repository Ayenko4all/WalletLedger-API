import { Job as BullJob, Worker } from "bullmq";
import IORedis from "ioredis";

import { AppError } from "../src/shared/errors/AppError";
import { executeJob } from "./job.registry";
import { closeJobQueue } from "./job.queue";
import { JobContext } from "./job.types";
import { workerConfig } from "./config";
import { logger } from "../src/config/logger";
import "./handlers";
import {
    startDatabaseWorker,
    stopDatabaseWorker,
} from "./database.worker";

interface RedisJobData {
    queue: unknown;
    payload: unknown;
}

const isRecord = (
    value: unknown
): value is Record<string, unknown> =>
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value);

let redisWorker: Worker<RedisJobData> | null = null;
let redisConnection: IORedis | null = null;
let activeConnection: string | null = null;

const toJobContext = (
    job: BullJob<RedisJobData>
): JobContext => {
    const { queue, payload } = job.data;

    if (typeof queue !== "string" || !isRecord(payload)) {
        throw new AppError("Invalid Redis job payload.", 400);
    }

    return {
        id: String(job.id),
        queue,
        name: job.name,
        payload,
        attempts: job.attemptsMade + 1,
        maxAttempts: job.opts.attempts ?? workerConfig.maxAttempts,
    };
};

export const startJobWorker = async (): Promise<void> => {
    if (activeConnection) {
        return;
    }

    if (workerConfig.connection === "database") {
        startDatabaseWorker();
        activeConnection = "database";
        return;
    }

    const connection = new IORedis(workerConfig.redisUrl, {
        maxRetriesPerRequest: null,
    });
    const worker = new Worker<RedisJobData>(
        workerConfig.redisQueueName,
        async (job) => {
            await executeJob(toJobContext(job));
        },
        {
            connection,
            concurrency: workerConfig.batchSize,
        }
    );

    worker.on("failed", (job, error) => {
        logger.error("Redis job failed", {
            jobId: job?.id ?? "unknown",
            jobName: job?.name ?? "unknown",
            error,
        });
    });
    worker.on("error", (error) => {
        logger.error("Redis queue worker error", { error });
    });

    try {
        await worker.waitUntilReady();
        redisConnection = connection;
        redisWorker = worker;
        activeConnection = "redis";
    } catch (error) {
        await worker.close();
        await connection.quit();
        throw error;
    }
};

export const stopJobWorker = async (): Promise<void> => {
    if (activeConnection === "database") {
        await stopDatabaseWorker();
    }

    if (redisWorker) {
        await redisWorker.close();
        redisWorker = null;
    }

    if (redisConnection) {
        await redisConnection.quit();
        redisConnection = null;
    }

    await closeJobQueue();
    activeConnection = null;
};
