import { Op, literal } from "sequelize";

import { WebhookEvent } from "../models";
import { AppError } from "../shared/errors/AppError";
import { workerConfig } from "../../worker/config";
import paymentService from "../modules/payments/payment.service";
import fakeVerificationService from "../modules/webhooks/fake-verification.service";

class WebhookJob {
    public async handle(webhookEventId: string) {
        const webhookEvent = await WebhookEvent.findByPk(
            webhookEventId
        );

        if (!webhookEvent) {
            throw new AppError("Webhook event not found.", 404);
        }

        if (webhookEvent.status === "PROCESSED") {
            return {
                duplicate: true,
                processed: true,
                eventId: webhookEvent.eventId,
            };
        }

        const staleProcessingBefore = new Date(
            Date.now() - workerConfig.leaseMs
        );
        if (
            webhookEvent.status === "PROCESSING" &&
            webhookEvent.updatedAt > staleProcessingBefore
        ) {
            return {
                duplicate: true,
                processed: false,
                eventId: webhookEvent.eventId,
                message: "Event is already being processed.",
            };
        }

        const [claimed] = await WebhookEvent.update(
            {
                status: "PROCESSING",
                tries: literal("tries + 1"),
                failureReason: null,
            },
            {
                where: {
                    id: webhookEvent.id,
                    [Op.or]: [
                        { status: { [Op.in]: ["RECEIVED", "FAILED"] } },
                        {
                            status: "PROCESSING",
                            updatedAt: {
                                [Op.lte]: staleProcessingBefore,
                            },
                        },
                    ],
                },
            }
        );

        if (claimed === 0) {
            const current = await WebhookEvent.findByPk(
                webhookEvent.id
            );

            return {
                duplicate: true,
                processed: current?.status === "PROCESSED",
                eventId: webhookEvent.eventId,
                message: "Event could not be claimed.",
            };
        }

        try {
            await this.processWebhookEvent(webhookEvent);

            await webhookEvent.update({
                status: "PROCESSED",
                processedAt: new Date(),
                failureReason: null,
            });

            return {
                duplicate: false,
                processed: true,
                eventId: webhookEvent.eventId,
            };
        } catch (error) {
            await webhookEvent.update({
                status: "FAILED",
                failureReason:
                    error instanceof Error
                        ? error.message
                        : "Webhook processing failed.",
            });

            throw error;
        }
    }

    private async processWebhookEvent(
        webhookEvent: WebhookEvent
    ): Promise<void> {
        if (
            webhookEvent.provider === "generic" &&
            webhookEvent.eventType.startsWith("verification.")
        ) {
            await fakeVerificationService.processWebhookEvent(
                webhookEvent
            );
            return;
        }

        if (
            webhookEvent.provider === "stripe" ||
            webhookEvent.provider === "paystack" ||
            webhookEvent.provider === "generic"
        ) {
            await paymentService.processPaymentEvent(webhookEvent);
            return;
        }

        throw new AppError(
            `No webhook processor is registered for provider "${webhookEvent.provider}".`,
            400
        );
    }
}

const webhookJob = new WebhookJob();

export default webhookJob;
