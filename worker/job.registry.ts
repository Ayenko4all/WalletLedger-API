import { JobContext } from "./job.types";
import { AppError } from "../src/shared/errors/AppError";

type JobHandler<TPayload> = (
    payload: TPayload,
    job: JobContext
) => Promise<void>;

type RegisteredJobHandler = (
    payload: unknown,
    job: JobContext
) => Promise<void>;

const jobHandlers = new Map<string, RegisteredJobHandler>();

export const registerJobHandler = <TPayload>(
    name: string,
    parsePayload: (payload: unknown) => TPayload,
    handler: JobHandler<TPayload>
): void => {
    if (jobHandlers.has(name)) {
        throw new Error(`Job handler "${name}" is already registered.`);
    }

    jobHandlers.set(name, async (payload, job) => {
        await handler(parsePayload(payload), job);
    });
};

export const executeJob = async (job: JobContext): Promise<void> => {
    const handler = jobHandlers.get(job.name);

    if (!handler) {
        throw new AppError(`No handler registered for job "${job.name}".`, 400);
    }

    await handler(job.payload, job);
};
