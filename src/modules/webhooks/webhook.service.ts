import { WebhookEvent } from "../../models";
import { AppError } from "../../shared/errors/AppError";
import { dispatchJob } from "../../../worker/job.queue";
import fakePaymentGateway from "../payments/gateways/fake-payment.gateway";
import paystackGateway from "../payments/gateways/paystack.gateway";
import stripeGateway from "../payments/gateways/stripe.gateway";
import type { NormalizedWebhookPayload } from "./webhook.validation";

interface WebhookInput {
    provider: string;
    signature: string;
    rawBody: Buffer;
    payload: unknown;
}

class WebhookService {
    public async receiveWebhook(input: WebhookInput) {
        const provider = input.provider.toLowerCase();
        let normalizedPayload: NormalizedWebhookPayload;

        if (provider === "stripe") {
            const event = stripeGateway.verifyStripeWebhook(
                input.rawBody,
                input.signature
            );
            normalizedPayload = stripeGateway.normalizeStripeEvent(event);
        } else if (provider === "paystack") {
            paystackGateway.verifyPaystackWebhook(
                input.rawBody,
                input.signature
            );
            normalizedPayload = paystackGateway.normalizePaystackEvent(
                input.payload
            );
        } else if (provider === "generic") {
            fakePaymentGateway.verifyGenericWebhook(
                input.rawBody,
                input.signature
            );
            normalizedPayload = fakePaymentGateway.normalizeGenericEvent(
                input.payload
            );
        } else {
            throw new AppError("Unsupported webhook provider.", 400);
        }

        const webhookEvent = await this.persistWebhookEvent(
            provider,
            normalizedPayload
        );

        const processed = webhookEvent.status === "PROCESSED";
        const job = processed
            ? null
            : await dispatchJob({
                  queue: "webhooks",
                  name: "webhook.process",
                  payload: { webhookEventId: webhookEvent.id },
              });

        return {
            jobId: job?.id ?? null,
            eventId: webhookEvent.eventId,
            queued: job !== null,
            processed,
            duplicate: processed,
        };
    }

    private async persistWebhookEvent(
        provider: string,
        payload: NormalizedWebhookPayload
    ): Promise<WebhookEvent> {
        if (payload.id) {
            const existingEvent = await WebhookEvent.findOne({
                where: {
                    provider,
                    eventId: payload.id,
                },
            });

            if (existingEvent) {
                return existingEvent;
            }
        }

        try {
            return await WebhookEvent.create({
                provider,
                eventId: payload.id,
                eventType: payload.type,
                referenceType: null,
                referenceId: null,
                payload: { ...payload },
                status: "RECEIVED",
                failureReason: null,
                processedAt: null,
            });
        } catch (error) {
            if (!payload.id) {
                throw error;
            }

            const existingEvent = await WebhookEvent.findOne({
                where: {
                    provider,
                    eventId: payload.id,
                },
            });

            if (!existingEvent) {
                throw error;
            }

            return existingEvent;
        }
    }
}

export const webhookService = new WebhookService();

export default webhookService;

