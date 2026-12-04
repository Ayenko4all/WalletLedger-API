import { createHmac, timingSafeEqual } from "crypto";
import { z } from "zod";

import { AppError } from "../../../shared/errors/AppError";
import { env } from "../../../config/environment";
import { logger } from "../../../config/logger";
import { PaymentGateway } from "../contracts/payment-gateway";
import {
    DepositPaymentDetails,
    PaymentIntent,
} from "../payment.types";
import {
    NormalizedWebhookPayload,
    paystackWebhookPayloadSchema,
} from "../../webhooks/webhook.validation";

const initializationResponseSchema = z.object({
    status: z.boolean(),
    data: z.object({
        reference: z.string().min(1),
        authorization_url: z.string().url(),
    }).optional(),
});

class PaystackGateway implements PaymentGateway {
    public readonly provider = "paystack" as const;

     public async initialize(
        intent: PaymentIntent
    ): Promise<DepositPaymentDetails> {
        if (!env.paystackSecretKey) {
            throw new AppError("Paystack is not configured.", 503);
        }

        if (!env.paystackSupportedCurrencies.includes(intent.currency.toUpperCase())) {
            throw new AppError(
                `Paystack does not support ${intent.currency.toUpperCase()} payments for this merchant.`,
                422
            );
        }

        let response: Response;
        const url = `${env.paystackBaseUrl.replace(/\/$/, "")}/transaction/initialize`;
        const payload = {
            email: intent.customerEmail,
            amount: intent.amount,
            currency: intent.currency,
            reference: intent.reference,
            ...(env.paymentCallbackUrl
                ? { callback_url: env.paymentCallbackUrl }
                : {}),
            metadata: {
                transactionId: intent.transactionId,
                accountId: intent.accountId,
            },
        };

        logger.info("Initializing Paystack transaction", {
            url,
            payload: {
                ...payload,
                email: this.maskEmail(payload.email),
            },
        });

        try {
            response = await fetch(url, {
                    method: "POST",
                    headers: {
                        Authorization: `Bearer ${env.paystackSecretKey}`,
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify(payload),
                    signal: AbortSignal.timeout(15000),
                });
        } catch (error) {
            if (
                error instanceof TypeError ||
                (error instanceof Error &&
                    (error.name === "TimeoutError" ||
                        error.name === "AbortError"))
            ) {
                throw new AppError(
                    "Paystack could not be reached to initialize the deposit.",
                    502
                );
            }

            throw error;
        }

        let responseBody: unknown;

        try {
            responseBody = await response.json();
        } catch (error) {
            if (error instanceof SyntaxError) {
                throw new AppError(
                    "Paystack returned an invalid initialization response.",
                    502
                );
            }

            throw error;
        }

        const parsed = initializationResponseSchema.safeParse(responseBody);

        if (
            !response.ok ||
            !parsed.success ||
            !parsed.data.status ||
            !parsed.data.data
        ) {
            throw new AppError(
                "Paystack could not initialize the deposit payment.",
                502,
                {
                    cause: {
                        providerStatus: response.status,
                        providerMessage:
                            typeof responseBody === "object" &&
                            responseBody !== null &&
                            "message" in responseBody &&
                            typeof responseBody.message === "string"
                                ? responseBody.message
                                : undefined,
                    },
                }
            );
        }

        return {
            provider: this.provider,
            providerReference: parsed.data.data.reference,
            authorizationUrl: parsed.data.data.authorization_url,
        };
    }

    private maskEmail(email: string): string {
        const [localPart, domain] = email.split("@");

        if (!localPart || !domain) {
            return "[redacted]";
        }

        return `${localPart[0]}***@${domain}`;
    }

    public verifyPaystackWebhook(
        rawBody: Buffer,
        signature: string
    ): void {
        const secret =
            env.paystackWebhookSecret || env.paystackSecretKey;

        if (!secret) {
            throw new AppError("Paystack webhooks are not configured.", 503);
        }

        if (!/^[a-f0-9]{128}$/i.test(signature)) {
            throw new AppError("Invalid Paystack webhook signature.", 401);
        }

        const expected = createHmac("sha512", secret)
            .update(rawBody)
            .digest();
        const provided = Buffer.from(signature, "hex");

        if (
            expected.length !== provided.length ||
            !timingSafeEqual(expected, provided)
        ) {
            throw new AppError("Invalid Paystack webhook signature.", 401);
        }
    }

    public normalizePaystackEvent(
        payload: unknown
    ): NormalizedWebhookPayload {
        const parsed = paystackWebhookPayloadSchema.safeParse(payload);

        if (!parsed.success) {
            throw new AppError(
                parsed.error.issues[0]?.message ??
                    "Invalid Paystack webhook payload.",
                400
            );
        }

        const { event, data } = parsed.data;
        const status =
            event === "charge.success"
                ? "SUCCESSFUL"
                : event === "charge.failed"
                    ? "FAILED"
                    : "IGNORED";
        const providerReference =
            data.id === undefined
                ? data.reference ?? null
                : String(data.id);

        return {
            id: data.id === undefined ? null : String(data.id),
            type: event,
            reference: data.reference ?? null,
            status,
            providerReference: data.reference ?? providerReference,
            amount:
                data.amount === undefined
                    ? null
                    : String(data.amount),
            currency: data.currency?.toUpperCase() ?? null,
        };
    }
}

const paystackGateway = new PaystackGateway();

export default paystackGateway;
