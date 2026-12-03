import { Job } from "../src/models/Job";
import { Queue } from "bullmq";
import IORedis from "ioredis";
import { workerConfig } from "./config";
import { QueuedJob } from "./job.types";

interface DispatchJobInput {
    queue: string;
    name: string;
    payload: Record<string, unknown>;
    maxAttempts?: number;
    availableAt?: Date;
}

let redisQueue: Queue | null = null;
let redisConnection: IORedis | null = null;

const getRedisQueue = (): Queue => {
    if (!redisQueue) {
        redisConnection = new IORedis(workerConfig.redisUrl, {
            maxRetriesPerRequest: null,
        });
        redisQueue = new Queue(workerConfig.redisQueueName, {
            connection: redisConnection,
        });
    }

    return redisQueue;
};

export const dispatchJob = async (
    input: DispatchJobInput
): Promise<QueuedJob> => {
    const maxAttempts = input.maxAttempts ?? workerConfig.maxAttempts;
    const availableAt = input.availableAt ?? new Date();

    if (workerConfig.connection === "database") {
        const job = await Job.create({
            queue: input.queue,
            name: input.name,
            payload: input.payload,
            maxAttempts,
            availableAt,
        });

        return { id: job.id };
    }

    const job = await getRedisQueue().add(
        input.name,
        {
            queue: input.queue,
            payload: input.payload,
        },
        {
            attempts: maxAttempts,
            backoff: {
                type: "exponential",
                delay: 1000,
            },
            delay: Math.max(0, availableAt.getTime() - Date.now()),
            removeOnComplete: false,
            removeOnFail: false,
        }
    );

    if (!job.id) {
        throw new Error("BullMQ did not return an ID for the queued job.");
    }

    return { id: job.id };
};

export const closeJobQueue = async (): Promise<void> => {
    if (redisQueue) {
        await redisQueue.close();
        redisQueue = null;
    }

    if (redisConnection) {
        await redisConnection.quit();
        redisConnection = null;
    }
};
