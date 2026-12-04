import sequelize from "../../config/database";
import { env } from "../../config/environment";
import {
    Account,
    Transaction,
    User,
    WebhookEvent,
} from "../../models";
import { AppError } from "../../shared/errors/AppError";
import paymentManager from "./payment-manager";
import {
    DepositPaymentDetails,
    PaymentProvider,
} from "./payment.types";
import { normalizedWebhookPayloadSchema } from "../webhooks/webhook.validation";
import type { NotifiableTransactionStatus } from "../notifications/notification.types";
import { dispatchJob } from "../../../worker/job.queue";

class PaymentService {
    public resolvePaymentProvider(
        requestedProvider?: PaymentProvider
    ): PaymentProvider {
        return paymentManager.resolveProvider(requestedProvider);
    }

    public async initializeDepositPayment(
        transactionId: string,
        provider: PaymentProvider
    ): Promise<DepositPaymentDetails> {
        return sequelize.transaction(async (dbTransaction) => {
            const transaction = await Transaction.findByPk(transactionId, {
                transaction: dbTransaction,
                lock: dbTransaction.LOCK.UPDATE,
            });

            if (!transaction) {
                throw new AppError("Deposit transaction not found.", 404);
            }

            if (transaction.type !== "DEPOSIT") {
                throw new AppError("Transaction is not a deposit.", 400);
            }

            const savedPayment = this.getSavedPayment(
                transaction,
                provider
            );

            if (savedPayment) {
                return savedPayment;
            }

            const gateway = paymentManager.gateway(provider);

            if (transaction.status !== "PENDING") {
                throw new AppError(
                    "The deposit is no longer awaiting payment.",
                    409
                );
            }

            if (
                transaction.metadata?.paymentProvider &&
                transaction.metadata.paymentProvider !== provider
            ) {
                throw new AppError(
                    "The deposit was initialized with a different provider.",
                    409
                );
            }

            const accountId = transaction.metadata?.accountId;

            if (!accountId) {
                throw new AppError(
                    "Deposit wallet information is missing.",
                    500
                );
            }

            const account = await Account.findByPk(accountId, {
                transaction: dbTransaction,
            });

            if (!account || !account.userId) {
                throw new AppError(
                    "Deposit wallet account not found.",
                    404
                );
            }

            if (
                env.paymentCurrencies.length > 0 &&
                !env.paymentCurrencies.includes(account.currency.toUpperCase())
            ) {
                throw new AppError(
                    `Payments are configured for ${env.paymentCurrencies.join(", ")}.`,
                    400
                );
            }

            const user = await User.findByPk(account.userId, {
                attributes: ["id", "email"],
                transaction: dbTransaction,
            });

            if (!user) {
                throw new AppError("Deposit owner was not found.", 404);
            }

            const payment = await gateway.initialize({
                transactionId: transaction.id,
                reference: transaction.reference,
                accountId: account.id,
                amount: this.getAmount(transaction.amount),
                currency: transaction.currency,
                customerEmail: user.email,
            });

            transaction.metadata = {
                ...transaction.metadata,
                paymentProvider: provider,
                providerReference: payment.providerReference,
                ...(provider === "stripe" &&
                payment.authorizationUrl
                    ? { paymentFlow: "STRIPE_CHECKOUT" as const }
                    : {}),
                ...(payment.clientSecret
                    ? { paymentClientSecret: payment.clientSecret }
                    : {}),
                ...(payment.authorizationUrl
                    ? {
                          paymentAuthorizationUrl:
                              payment.authorizationUrl,
                      }
                    : {}),
            };

            await transaction.save({
                transaction: dbTransaction,
            });

            return payment;
        });
    }

    public async processPaymentEvent(
        webhookEvent: WebhookEvent
    ): Promise<void> {
        const payload = normalizedWebhookPayloadSchema.parse(
            webhookEvent.payload
        );

        if (
            payload.status === "IGNORED" ||
            payload.status === "PENDING"
        ) {
            return;
        }

        if (!payload.reference) {
            throw new AppError(
                "The payment webhook is missing its transaction reference.",
                400
            );
        }

        const transaction = await Transaction.findOne({
            where: { reference: payload.reference },
        });

        if (!transaction) {
            throw new AppError(
                "Wallet transaction not found for provider reference.",
                404
            );
        }

        const isStripeCheckoutPaymentIntentEvent =
            webhookEvent.provider === "stripe" &&
            transaction.metadata?.paymentFlow === "STRIPE_CHECKOUT" &&
            payload.type.startsWith("payment_intent.");

        if (webhookEvent.provider !== "generic") {
            if (
                transaction.metadata?.paymentProvider !==
                webhookEvent.provider
            ) {
                throw new AppError(
                    "Webhook provider does not match the deposit provider.",
                    409
                );
            }

            if (
                !isStripeCheckoutPaymentIntentEvent &&
                transaction.metadata?.providerReference &&
                payload.providerReference &&
                transaction.metadata.providerReference !==
                    payload.providerReference
            ) {
                throw new AppError(
                    "Webhook payment reference does not match the deposit.",
                    409
                );
            }

            if (
                !isStripeCheckoutPaymentIntentEvent &&
                payload.status === "SUCCESSFUL"
            ) {
                if (
                    payload.amount === null ||
                    payload.currency === null
                ) {
                    throw new AppError(
                        "Webhook is missing the paid amount or currency.",
                        400
                    );
                }

                if (
                    BigInt(payload.amount) !== BigInt(transaction.amount) ||
                    payload.currency !== transaction.currency
                ) {
                    throw new AppError(
                        "Webhook amount or currency does not match the deposit.",
                        409
                    );
                }
            }
        }

        await webhookEvent.update({
            referenceType: "TRANSACTION",
            referenceId: transaction.id,
        });

        if (isStripeCheckoutPaymentIntentEvent) {
            return;
        }

        if (transaction.status === "SUCCESSFUL") {
            await this.sendTransactionNotification(
                transaction,
                "SUCCESSFUL"
            );
            return;
        }

        if (
            transaction.status === "FAILED" ||
            transaction.status === "REVERSED"
        ) {
            if (
                payload.status === "FAILED" &&
                transaction.status === "FAILED"
            ) {
                await this.sendTransactionNotification(
                    transaction,
                    "FAILED"
                );
                return;
            }

            throw new AppError(
                "The wallet transaction is no longer eligible for processing.",
                409
            );
        }

        if (transaction.type === "DEPOSIT") {
            const { default: depositService } = await import(
                "../deposits/deposit.service"
            );

            const completedTransaction =
                payload.status === "SUCCESSFUL"
                    ? await depositService.completeDeposit(transaction.id)
                    : await depositService.failDeposit(
                          transaction.id,
                          `Payment failed at ${webhookEvent.provider}.`
                      );

            await this.sendTransactionNotification(
                completedTransaction,
                payload.status === "SUCCESSFUL" ? "SUCCESSFUL" : "FAILED"
            );
            return;
        }

        if (transaction.type === "WITHDRAWAL") {
            const { default: withdrawalService } = await import(
                "../withdrawals/withdrawal.service"
            );

            const completedTransaction =
                payload.status === "SUCCESSFUL"
                    ? await withdrawalService.completeWithdrawal(
                          transaction.id
                      )
                    : await withdrawalService.failWithdrawal(
                          transaction.id,
                          `Payout failed at ${webhookEvent.provider}.`
                      );

            await this.sendTransactionNotification(
                completedTransaction,
                payload.status === "SUCCESSFUL" ? "SUCCESSFUL" : "FAILED"
            );
            return;
        }

        throw new AppError(
            "Unsupported transaction type for payment webhook.",
            400
        );
    }

    private async sendTransactionNotification(
        transaction: Transaction,
        status: NotifiableTransactionStatus
    ): Promise<void> {
        const accountId = transaction.metadata?.accountId;

        if (!accountId) {
            return;
        }

        const account = await Account.findByPk(accountId, {
            attributes: ["id", "userId"],
        });

        if (!account?.userId) {
            return;
        }

        const user = await User.findByPk(account.userId, {
            attributes: ["id", "name", "email"],
        });

        if (!user) {
            return;
        }

        await dispatchJob({
            queue: "notifications",
            name: "notification.transaction-status",
            payload: {
                recipient: user.email,
                recipientName: user.name,
                transactionType: transaction.type,
                reference: transaction.reference,
                amount: transaction.amount,
                currency: transaction.currency,
                status,
            },
        });
    }

    private getAmount(amount: string): number {
        const value = BigInt(amount);

        if (value > BigInt(Number.MAX_SAFE_INTEGER)) {
            throw new AppError(
                "The amount exceeds the supported payment-provider limit.",
                400
            );
        }

        return Number(value);
    }

    private getSavedPayment(
        transaction: Transaction,
        provider: PaymentProvider
    ): DepositPaymentDetails | null {
        const metadata = transaction.metadata;

        if (
            metadata?.paymentProvider !== provider ||
            typeof metadata.providerReference !== "string"
        ) {
            return null;
        }

        if (
            provider === "stripe" &&
            typeof metadata.paymentAuthorizationUrl === "string"
        ) {
            return {
                provider,
                providerReference: metadata.providerReference,
                authorizationUrl: metadata.paymentAuthorizationUrl,
            };
        }

        if (
            provider === "stripe" &&
            typeof metadata.paymentClientSecret === "string"
        ) {
            return {
                provider,
                providerReference: metadata.providerReference,
                clientSecret: metadata.paymentClientSecret,
            };
        }

        if (
            provider === "paystack" &&
            typeof metadata.paymentAuthorizationUrl === "string"
        ) {
            return {
                provider,
                providerReference: metadata.providerReference,
                authorizationUrl: metadata.paymentAuthorizationUrl,
            };
        }

        if (provider === "fake") {
            return {
                provider,
                providerReference: metadata.providerReference,
            };
        }

        return null;
    }

}

export const paymentService = new PaymentService();

export default paymentService;


