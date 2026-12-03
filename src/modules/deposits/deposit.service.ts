
import { randomUUID } from "crypto";
import { Transaction as DbTransaction } from "sequelize";

import sequelize from "../../config/database";
import { Account, Transaction } from "../../models";
import { AppError } from "../../shared/errors/AppError";
import { postLedgerEntries } from "../ledger/ledger.service";
import { runIdempotentOperation } from "../idempotency/idempotency.service";
import paymentService from "../payments/payment.service";
import { CreateDepositInput } from "./deposit.validation";

export const createDeposit = async (
    userId: string,
    input: CreateDepositInput,
    idempotencyKey: string
) => {
    const provider = paymentService.resolvePaymentProvider(input.provider);
    const result = await runIdempotentOperation(
        {
            userId,
            operation: "DEPOSIT",
            key: idempotencyKey,
            payload: {
                accountId: input.accountId,
                amount: input.amount,
                provider,
            },
        },
        async (dbTransaction: DbTransaction) => {
            const account = await Account.findOne({
                where: {
                    id: input.accountId,
                    userId,
                    accountType: "CUSTOMER",
                },
                transaction: dbTransaction,
                lock: dbTransaction.LOCK.UPDATE,
            });

            if (!account) {
                throw new AppError("Wallet account not found", 404);
            }

            if (account.status !== "ACTIVE") {
                throw new AppError("Wallet account is not active", 409);
            }

            const deposit = await Transaction.create(
                {
                    reference: `DEP-${randomUUID()}`,
                    type: "DEPOSIT",
                    amount: input.amount,
                    currency: account.currency,
                    status: "PENDING",
                    idempotencyKey: null,
                    metadata: {
                        accountId: account.id,
                        paymentProvider: provider,
                    },
                },
                {
                    transaction: dbTransaction,
                }
            );

            return deposit;
        }
    );

    const payment = await paymentService.initializeDepositPayment(
        result.transaction.id,
        provider
    );

    return {
        ...result,
        payment,
    };
};

/**
 * Internal operation.
 * Call only after a trusted payment provider confirms the deposit.
 */
export const completeDeposit = async (transactionId: string) => {
    return sequelize.transaction(async (dbTransaction) => {
        const deposit = await Transaction.findByPk(transactionId, {
            transaction: dbTransaction,
            lock: dbTransaction.LOCK.UPDATE,
        });

        if (!deposit) {
            throw new AppError("Deposit transaction not found", 404);
        }

        if (deposit.type !== "DEPOSIT") {
            throw new AppError("Transaction is not a deposit", 400);
        }

        if (deposit.status !== "PENDING") {
            throw new AppError("Deposit is not pending", 409);
        }

        const accountId = deposit.metadata?.accountId;

        if (!accountId) {
            throw new AppError(
                "Deposit wallet information is missing",
                500
            );
        }

        const clearingAccount = await Account.findOne({
            where: {
                code: `PAYMENT_CLEARING_${deposit.currency}`,
                accountType: "SYSTEM",
            },
            transaction: dbTransaction,
            lock: dbTransaction.LOCK.UPDATE,
        });

        if (!clearingAccount) {
            throw new AppError(
                "Payment clearing account not found",
                500
            );
        }

        await postLedgerEntries(
            {
                transactionId: deposit.id,
                entries: [
                    {
                        accountId: clearingAccount.id,
                        entryType: "DEBIT",
                        amount: deposit.amount,
                    },
                    {
                        accountId,
                        entryType: "CREDIT",
                        amount: deposit.amount,
                    },
                ],
            },
            dbTransaction
        );

        return deposit.reload({
            transaction: dbTransaction,
        });
    });
};

export const failDeposit = async (
    transactionId: string,
    reason: string
) => {
    return sequelize.transaction(async (dbTransaction) => {
        const deposit = await Transaction.findByPk(transactionId, {
            transaction: dbTransaction,
            lock: dbTransaction.LOCK.UPDATE,
        });

        if (!deposit) {
            throw new AppError("Deposit transaction not found", 404);
        }

        if (deposit.type !== "DEPOSIT") {
            throw new AppError("Transaction is not a deposit", 400);
        }

        if (deposit.status !== "PENDING") {
            throw new AppError("Deposit is not pending", 409);
        }

        deposit.status = "FAILED";
        deposit.metadata = {
            ...deposit.metadata,
            providerFailure: reason,
        };

        await deposit.save({ transaction: dbTransaction });

        return deposit;
    });
};
