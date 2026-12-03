import { Op, literal, Transaction as SequelizeTransaction } from "sequelize";

import sequelize from "../src/config/database";
import { Job } from "../src/models/Job";
import { executeJob } from "./job.registry";
import { workerConfig } from "./config";
import { logger } from "../src/config/logger";

let stopping = false;
let workerLoop: Promise<void> | null = null;

const delay = (milliseconds: number): Promise<void> =>
    new Promise((resolve) => setTimeout(resolve, milliseconds));

const recoverExpiredJobs = async (): Promise<void> => {
    const expiredBefore = new Date(Date.now() - workerConfig.leaseMs);
    const attemptsBelowLimit = {
        attempts: { [Op.lt]: literal('"max_attempts"') },
    };
    const attemptsAtLimit = {
        attempts: { [Op.gte]: literal('"max_attempts"') },
    };

    await Job.update(
        {
            status: "PENDING",
            reservedAt: null,
            availableAt: new Date(),
            lastError: "Job lease expired before completion.",
        },
        {
            where: {
                status: "PROCESSING",
                ...attemptsBelowLimit,
                reservedAt: { [Op.lte]: expiredBefore },
            },
        }
    );

    await Job.update(
        {
            status: "FAILED",
            reservedAt: null,
            failedAt: new Date(),
            lastError: "Job lease expired after final attempt.",
        },
        {
            where: {
                status: "PROCESSING",
                ...attemptsAtLimit,
                reservedAt: { [Op.lte]: expiredBefore },
            },
        }
    );
};

const claimJobs = async (): Promise<Job[]> => {
    let claimedJobs: Job[] = [];

    await sequelize.transaction(async (transaction: SequelizeTransaction) => {
        const jobs = await Job.findAll({
            where: {
                status: "PENDING",
                availableAt: { [Op.lte]: new Date() },
            },
            order: [["createdAt", "ASC"]],
            limit: workerConfig.batchSize,
            transaction,
            lock: transaction.LOCK.UPDATE,
            skipLocked: true,
        });

        const reservedAt = new Date();
        for (const job of jobs) {
            await job.update(
                {
                    status: "PROCESSING",
                    attempts: literal("attempts + 1"),
                    reservedAt,
                    lastError: null,
                },
                { transaction }
            );
            job.attempts += 1;
            job.status = "PROCESSING";
            job.reservedAt = reservedAt;
        }
        claimedJobs = jobs;
    });

    return claimedJobs;
};

const processJob = async (job: Job): Promise<void> => {
    try {
        await executeJob(job);
        await job.update({
            status: "COMPLETED",
            completedAt: new Date(),
            reservedAt: null,
            lastError: null,
        });
    } catch (error) {
        const message =
            error instanceof Error ? error.message : "Job processing failed.";
        const exhausted = job.attempts >= job.maxAttempts;
        const retryDelay = Math.min(
            1000 * 2 ** (job.attempts - 1),
            60_000
        );

        await job.update({
            status: exhausted ? "FAILED" : "PENDING",
            availableAt: exhausted
                ? job.availableAt
                : new Date(Date.now() + retryDelay),
            reservedAt: null,
            failedAt: exhausted ? new Date() : null,
            lastError: message,
        });

        logger.error(
            exhausted ? "Job exhausted retries" : "Job processing failed",
            {
                jobId: job.id,
                jobName: job.name,
                attempt: job.attempts,
                maxAttempts: job.maxAttempts,
                error,
            }
        );
    }
};

const runWorker = async (): Promise<void> => {
    while (!stopping) {
        try {
            await recoverExpiredJobs();
            const jobs = await claimJobs();
            await Promise.all(jobs.map(processJob));
        } catch (error) {
            logger.error("Database queue worker cycle failed", { error });
        }

        if (!stopping) {
            await delay(workerConfig.pollIntervalMs);
        }
    }
};

export const startDatabaseWorker = (): void => {
    if (workerLoop) {
        return;
    }

    stopping = false;
    workerLoop = runWorker();
};

export const stopDatabaseWorker = async (): Promise<void> => {
    stopping = true;

    if (workerLoop) {
        await workerLoop;
        workerLoop = null;
    }
};
