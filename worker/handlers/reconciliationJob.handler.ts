import { AppError } from "../../src/shared/errors/AppError";
import reconciliationJob from "../../src/jobs/reconciliationJob";
import { JobContext } from "../job.types";
import { registerJobHandler } from "../job.registry";

const isRecord = (
    payload: unknown
): payload is Record<string, unknown> =>
    typeof payload === "object" &&
    payload !== null &&
    !Array.isArray(payload);

const parseReconciliationJobPayload = (
    payload: unknown
): Record<string, unknown> => {
    if (!isRecord(payload)) {
        throw new AppError("Invalid reconciliationJob job payload.", 400);
    }

    return payload;
};

registerJobHandler(
    "reconciliationJob",
    parseReconciliationJobPayload,
    async (payload, job: JobContext) => {
        await reconciliationJob.handle(payload, job);
    }
);
