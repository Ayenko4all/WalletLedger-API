import { AppError } from "../../src/shared/errors/AppError";
import webhookJob from "../../src/jobs/webhookJob";
import { registerJobHandler } from "../job.registry";

interface WebhookJobPayload {
    webhookEventId: string;
}

const parseWebhookJobPayload = (
    payload: unknown
): WebhookJobPayload => {
    if (
        typeof payload !== "object" ||
        payload === null ||
        !("webhookEventId" in payload) ||
        typeof payload.webhookEventId !== "string" ||
        payload.webhookEventId.length === 0
    ) {
        throw new AppError(
            "Webhook job payload is missing webhookEventId.",
            400
        );
    }

    return { webhookEventId: payload.webhookEventId };
};

registerJobHandler(
    "webhook.process",
    parseWebhookJobPayload,
    async ({ webhookEventId }) => {
        await webhookJob.handle(webhookEventId);
    }
);
