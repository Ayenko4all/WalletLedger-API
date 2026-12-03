import Stripe from "stripe";

import { AppError } from "../../../shared/errors/AppError";
import { env } from "../../../config/environment";
import { PaymentGateway } from "../contracts/payment-gateway";
import {
    DepositPaymentDetails,
    PaymentIntent,
} from "../payment.types";
import type { NormalizedWebhookPayload } from "../../webhooks/webhook.validation";

export class StripeGateway implements PaymentGateway {
    public readonly provider = "stripe" as const;

    public async initialize(
        intent: PaymentIntent
    ): Promise<DepositPaymentDetails> {
        if (!env.stripeSecretKey) {
            throw new AppError("Stripe is not configured.", 503);
        }

        const stripe = new Stripe(env.stripeSecretKey, {
            timeout: 15000,
            maxNetworkRetries: 1,
        });

        let session: Stripe.Checkout.Session;

        try {
            session = await stripe.checkout.sessions.create(
                {
                    mode: "payment",
                    customer_email: intent.customerEmail,
                    client_reference_id: intent.reference,
                    line_items: [
                        {
                            price_data: {
                                currency: intent.currency.toLowerCase(),
                                product_data: {
                                    name: `Wallet deposit ${intent.reference}`,
                                },
                                unit_amount: intent.amount,
                            },
                            quantity: 1,
                        },
                    ],
                    metadata: {
                        transactionId: intent.transactionId,
                        reference: intent.reference,
                        accountId: intent.accountId,
                    },
                    payment_intent_data: {
                        metadata: {
                            transactionId: intent.transactionId,
                            reference: intent.reference,
                            accountId: intent.accountId,
                        },
                    },
                    success_url: StripeGateway.getReturnUrl(
                        intent.reference,
                        "success",
                        true
                    ),
                    cancel_url: StripeGateway.getReturnUrl(
                        intent.reference,
                        "cancelled",
                        false
                    ),
                },
                {
                    idempotencyKey: `deposit-checkout-${intent.transactionId}`,
                }
            );
        } catch (error) {
            if (error instanceof Stripe.errors.StripeError) {
                throw new AppError(
                    "Stripe could not initialize the deposit checkout session.",
                    502
                );
            }

            throw error;
        }

        if (!session.url) {
            throw new AppError(
                "Stripe did not return a checkout URL.",
                502
            );
        }

        return {
            provider: this.provider,
            providerReference: session.id,
            authorizationUrl: session.url,
        };
    }

    public verifyStripeWebhook(
        rawBody: Buffer,
        signature: string
    ): Stripe.Event {
        if (!env.stripeSecretKey || !env.stripeWebhookSecret) {
            throw new AppError("Stripe webhooks are not configured.", 503);
        }

        const stripe = new Stripe(env.stripeSecretKey);

        try {
            return stripe.webhooks.constructEvent(
                rawBody,
                signature,
                env.stripeWebhookSecret
            );
        } catch (error) {
            if (
                error instanceof Stripe.errors.StripeSignatureVerificationError
            ) {
                throw new AppError("Invalid Stripe webhook signature.", 401);
            }

            if (error instanceof SyntaxError) {
                throw new AppError("Invalid Stripe webhook payload.", 400);
            }

            throw error;
        }
    }

    public normalizeStripeEvent(
        event: Stripe.Event
    ): NormalizedWebhookPayload {
        const type = event.type;

        if (
            type === "checkout.session.completed" ||
            type === "checkout.session.async_payment_succeeded" ||
            type === "checkout.session.async_payment_failed" ||
            type === "checkout.session.expired"
        ) {
            const session = event.data.object as Stripe.Checkout.Session;
            const status =
                type === "checkout.session.completed"
                    ? session.payment_status === "paid"
                        ? "SUCCESSFUL"
                        : "PENDING"
                    : type === "checkout.session.async_payment_succeeded"
                        ? "SUCCESSFUL"
                        : type === "checkout.session.async_payment_failed" ||
                            type === "checkout.session.expired"
                            ? "FAILED"
                            : "PENDING";

            return {
                id: event.id,
                type,
                reference:
                    session.client_reference_id ??
                    session.metadata?.reference ??
                    null,
                status,
                providerReference: session.id,
                amount:
                    session.amount_total === null
                        ? null
                        : String(session.amount_total),
                currency: session.currency?.toUpperCase() ?? null,
            };
        }

        if (
            type !== "payment_intent.succeeded" &&
            type !== "payment_intent.payment_failed" &&
            type !== "payment_intent.canceled" &&
            type !== "payment_intent.processing"
        ) {
            return {
                id: event.id,
                type,
                reference: null,
                status: "IGNORED",
                providerReference: null,
                amount: null,
                currency: null,
            };
        }

        const intent = event.data.object as Stripe.PaymentIntent;

        return {
            id: event.id,
            type,
            reference: intent.metadata?.reference ?? null,
            status:
                type === "payment_intent.succeeded"
                    ? "SUCCESSFUL"
                    : type === "payment_intent.canceled"
                        ? "FAILED"
                        : "PENDING",
            providerReference: intent.id,
            amount: String(
                type === "payment_intent.succeeded"
                    ? intent.amount_received
                    : intent.amount
            ),
            currency: intent.currency.toUpperCase(),
        };
    }

    public static getReturnUrl(
        reference?: string,
        status?: "success" | "cancelled",
        includeSessionId = false
    ): string {
        if (!env.paymentCallbackUrl) {
            throw new AppError(
                "The payment callback URL is not configured.",
                503
            );
        }

        let callbackUrl: URL;

        try {
            callbackUrl = new URL(env.paymentCallbackUrl);
        } catch {
            throw new AppError(
                "The configured payment callback URL is invalid.",
                500
            );
        }

        if (
            callbackUrl.protocol !== "http:" &&
            callbackUrl.protocol !== "https:"
        ) {
            throw new AppError(
                "The payment callback URL must use HTTP or HTTPS.",
                500
            );
        }
        if (reference) {
            callbackUrl.searchParams.set("reference", reference);
        }

        if (status) {
            callbackUrl.searchParams.set("status", status);
        }

        if (includeSessionId) {
            callbackUrl.searchParams.set(
                "session_id",
                "{CHECKOUT_SESSION_ID}"
            );
        }

        return callbackUrl
            .toString()
            .replace(/%7Bcheckout_session_id%7D/i, "{CHECKOUT_SESSION_ID}");
    }
}

const stripeGateway = new StripeGateway();

export default stripeGateway;
