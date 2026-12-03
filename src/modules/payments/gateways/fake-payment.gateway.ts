import { createHmac, timingSafeEqual } from "crypto";

import { AppError } from "../../../shared/errors/AppError";
import { env } from "../../../config/environment";
import { PaymentGateway } from "../contracts/payment-gateway";
import {
    DepositPaymentDetails,
    PaymentIntent,
} from "../payment.types";
import {
    genericWebhookPayloadSchema,
    NormalizedWebhookPayload,
} from "../../webhooks/webhook.validation";

export class FakePaymentGateway implements PaymentGateway {
    public readonly provider = "fake" as const;

    public verifyGenericWebhook(
        rawBody: Buffer,
        signature: string
    ): void {
        if (!env.webhookHmacSecret) {
            throw new AppError("Generic webhooks are not configured.", 503);
        }

        const providedSignature = signature.replace(/^sha256=/i, "");

        if (!/^[a-f0-9]{64}$/i.test(providedSignature)) {
            throw new AppError("Invalid webhook signature.", 401);
        }

        const expected = createHmac("sha256", env.webhookHmacSecret)
            .update(rawBody)
            .digest();
        const provided = Buffer.from(providedSignature, "hex");

        if (
            expected.length !== provided.length ||
            !timingSafeEqual(expected, provided)
        ) {
            throw new AppError("Invalid webhook signature.", 401);
        }
    }

    public getNormalizedStatus(
        status: string
    ): NormalizedWebhookPayload["status"] {
        const normalized = status.toLowerCase();

        if (normalized === "success" || normalized === "successful") {
            return "SUCCESSFUL";
        }

        if (normalized === "failed" || normalized === "failure") {
            return "FAILED";
        }

        return "IGNORED";
    }

    public normalizeGenericEvent(
        payload: unknown
    ): NormalizedWebhookPayload {
        const parsed = genericWebhookPayloadSchema.safeParse(payload);

        if (!parsed.success) {
            throw new AppError(
                parsed.error.issues[0]?.message ??
                    "Invalid webhook payload.",
                400
            );
        }

        return {
            id: parsed.data.id ?? null,
            type: parsed.data.type,
            reference: parsed.data.reference ?? null,
            status: this.getNormalizedStatus(parsed.data.status),
            providerReference: null,
            amount: parsed.data.amount ?? null,
            currency: parsed.data.currency?.toUpperCase() ?? null,
        };
    }

    public async initialize(
        intent: PaymentIntent
    ): Promise<DepositPaymentDetails> {
        return {
            provider: this.provider,
            providerReference: `fake_${intent.reference}`,
        };
    }
}

const fakePaymentGateway = new FakePaymentGateway();

export default fakePaymentGateway;
