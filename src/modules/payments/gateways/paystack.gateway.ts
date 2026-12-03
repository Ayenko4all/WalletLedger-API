import { createHmac, timingSafeEqual } from "crypto";
import { z } from "zod";

import { AppError } from "../../../shared/errors/AppError";
import { env } from "../../../config/environment";
import { PaymentGateway } from "../contracts/payment-gateway";
import {
    DepositPaymentDetails,
    PaymentIntent,
} from "../payment.types";
import { StripeGateway } from "./stripe.gateway";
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

export class PaystackGateway implements PaymentGateway {
    public readonly provider = "paystack" as const;

     public async initialize(
        intent: PaymentIntent
    ): Promise<DepositPaymentDetails> {
        if (!env.paystackSecretKey) {
            throw new AppError("Paystack is not configured.", 503);
        }

        let response: Response;

        try {
            response = await fetch(
                `${env.paystackBaseUrl.replace(/\/$/, "")}/transaction/initialize`,
                {
                    method: "POST",
                    headers: {
                        Authorization: `Bearer ${env.paystackSecretKey}`,
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        email: intent.customerEmail,
                        amount: intent.amount,
                        currency: intent.currency,
                        reference: intent.reference,
                        ...(env.paymentCallbackUrl
                            ? {
                                  callback_url:
                                      StripeGateway.getReturnUrl(),
                              }
                            : {}),
                        metadata: {
                            transactionId: intent.transactionId,
                            accountId: intent.accountId,
                        },
                    }),
                    signal: AbortSignal.timeout(15000),
                }
            );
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
                502
            );
        }

        return {
            provider: this.provider,
            providerReference: parsed.data.data.reference,
            authorizationUrl: parsed.data.data.authorization_url,
        };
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