import { AppError } from "../../shared/errors/AppError";
import { logger } from "../../config/logger";
import { WebhookEvent } from "../../models";
import { normalizedWebhookPayloadSchema } from "./webhook.validation";

class FakeVerificationService {
    public async processWebhookEvent(
        webhookEvent: WebhookEvent
    ): Promise<void> {
        const payload = normalizedWebhookPayloadSchema.parse(
            webhookEvent.payload
        );

        if (!payload.reference) {
            throw new AppError(
                "Verification webhook is missing its reference.",
                400
            );
        }

        if (!webhookEvent.eventType.startsWith("verification.")) {
            throw new AppError(
                "Unsupported verification webhook event.",
                400
            );
        }

        await webhookEvent.update({
            referenceType: "VERIFICATION",
            referenceId: payload.reference,
        });

        logger.info("Fake verification webhook processed", {
            eventId: webhookEvent.eventId,
            eventType: webhookEvent.eventType,
            reference: payload.reference,
            status: payload.status,
        });
    }
}

const fakeVerificationService = new FakeVerificationService();

export default fakeVerificationService;
