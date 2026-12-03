import dotenv from "dotenv";

dotenv.config();

const positiveIntegerEnvironmentValue = (
    name: string,
    fallback: number
): number => {
    const rawValue = process.env[name];

    if (rawValue === undefined || rawValue === "") {
        return fallback;
    }

    const value = Number(rawValue);

    if (!Number.isSafeInteger(value) || value < 1) {
        throw new Error(`${name} must be a positive integer.`);
    }

    return value;
};

export const workerConfig = {
    connection: (() => {
        const connection = (
            process.env.QUEUE_CONNECTION || "database"
        ).toLowerCase();

        if (connection !== "database" && connection !== "redis") {
            throw new Error(
                "QUEUE_CONNECTION must be either 'database' or 'redis'."
            );
        }

        return connection;
    })(),
    pollIntervalMs: positiveIntegerEnvironmentValue(
        "JOB_POLL_INTERVAL_MS",
        1000
    ),
    batchSize: positiveIntegerEnvironmentValue(
        "JOB_BATCH_SIZE",
        10
    ),
    maxAttempts: positiveIntegerEnvironmentValue(
        "JOB_MAX_ATTEMPTS",
        5
    ),
    leaseMs: positiveIntegerEnvironmentValue(
        "JOB_LEASE_MS",
        5 * 60 * 1000
    ),
    redisUrl: process.env.REDIS_URL || "redis://127.0.0.1:6379",
    redisQueueName: "account-ledger-jobs",
};
