
import { randomUUID } from "crypto";
import { Transaction as DbTransaction } from "sequelize";

import sequelize from "../../config/database";
import { Account, Transaction } from "../../models";
import { AppError } from "../../shared/errors/AppError";
import { postLedgerEntries } from "../ledger/ledger.service";
import { runIdempotentOperation } from "../idempotency/idempotency.service";
import { CreateWithdrawalInput } from "./withdrawal.validation";

export const createWithdrawal = async (
    userId: string,
    input: CreateWithdrawalInput,
    idempotencyKey: string
) => {
    return runIdempotentOperation(
        {
            userId,
            operation: "WITHDRAWAL",
            key: idempotencyKey,
            payload: {
                accountId: input.accountId,
                amount: input.amount,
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

            const availableBalance =
                BigInt(account.ledgerBalance) -
                BigInt(account.reservedBalance);

            const amount = BigInt(input.amount);

            if (availableBalance < amount) {
                throw new AppError("Insufficient available balance", 409);
            }

            const withdrawal = await Transaction.create(
                {
                    reference: `WDR-${randomUUID()}`,
                    type: "WITHDRAWAL",
                    amount: input.amount,
                    currency: account.currency,
                    status: "PENDING",
                    idempotencyKey: null,
                    metadata: {
                        accountId: account.id,
                        reservationStatus: "RESERVED",
                    },
                },
                {
                    transaction: dbTransaction,
                }
            );

            account.reservedBalance = (
                BigInt(account.reservedBalance) + amount
            ).toString();

            await account.save({
                transaction: dbTransaction,
            });

            return withdrawal;
        }
    );
};

/**
 * Internal operation.
 * Call only after a trusted payout provider confirms success.
 */
export const completeWithdrawal = async (transactionId: string) => {
    return sequelize.transaction(async (dbTransaction) => {
        const withdrawal = await Transaction.findByPk(transactionId, {
            transaction: dbTransaction,
            lock: dbTransaction.LOCK.UPDATE,
        });

        if (!withdrawal) {
            throw new AppError("Withdrawal transaction not found", 404);
        }

        if (withdrawal.type !== "WITHDRAWAL") {
            throw new AppError("Transaction is not a withdrawal", 400);
        }

        if (withdrawal.status !== "PENDING") {
            throw new AppError("Withdrawal is not pending", 409);
        }

        const accountId = withdrawal.metadata?.accountId;

        if (
            !accountId ||
            withdrawal.metadata?.reservationStatus !== "RESERVED"
        ) {
            throw new AppError("Withdrawal reservation was not found", 409);
        }

        const account = await Account.findByPk(accountId, {
            transaction: dbTransaction,
            lock: dbTransaction.LOCK.UPDATE,
        });

        if (!account) {
            throw new AppError("Wallet account not found", 404);
        }

        const amount = BigInt(withdrawal.amount);
        const reservedBalance = BigInt(account.reservedBalance);

        if (reservedBalance < amount) {
            throw new AppError(
                "Withdrawal reservation is inconsistent",
                409
            );
        }

        // Release reservation before posting the debit.
        account.reservedBalance = (
            reservedBalance - amount
        ).toString();

        await account.save({
            transaction: dbTransaction,
        });

        const clearingAccount = await Account.findOne({
            where: {
                code: `PAYOUT_CLEARING_${withdrawal.currency}`,
                accountType: "SYSTEM",
            },
            transaction: dbTransaction,
            lock: dbTransaction.LOCK.UPDATE,
        });

        if (!clearingAccount) {
            throw new AppError("Payout clearing account not found", 500);
        }

        await postLedgerEntries(
            {
                transactionId: withdrawal.id,
                entries: [
                    {
                        accountId: account.id,
                        entryType: "DEBIT",
                        amount: withdrawal.amount,
                    },
                    {
                        accountId: clearingAccount.id,
                        entryType: "CREDIT",
                        amount: withdrawal.amount,
                    },
                ],
            },
            dbTransaction
        );

        withdrawal.metadata = {
            ...withdrawal.metadata,
            reservationStatus: "RELEASED",
        };

        await withdrawal.save({
            transaction: dbTransaction,
        });

        return withdrawal.reload({
            transaction: dbTransaction,
        });
    });
};

/**
 * Internal operation.
 * Call when the payout provider reports failure.
 */
export const failWithdrawal = async (
    transactionId: string,
    reason: string
) => {
    return sequelize.transaction(async (dbTransaction) => {
        const withdrawal = await Transaction.findByPk(transactionId, {
            transaction: dbTransaction,
            lock: dbTransaction.LOCK.UPDATE,
        });

        if (!withdrawal) {
            throw new AppError("Withdrawal transaction not found", 404);
        }

        if (withdrawal.type !== "WITHDRAWAL") {
            throw new AppError("Transaction is not a withdrawal", 400);
        }

        if (withdrawal.status !== "PENDING") {
            throw new AppError("Withdrawal is not pending", 409);
        }

        const accountId = withdrawal.metadata?.accountId;

        if (
            !accountId ||
            withdrawal.metadata?.reservationStatus !== "RESERVED"
        ) {
            throw new AppError("Withdrawal reservation was not found", 409);
        }

        const account = await Account.findByPk(accountId, {
            transaction: dbTransaction,
            lock: dbTransaction.LOCK.UPDATE,
        });

        if (!account) {
            throw new AppError("Wallet account not found", 404);
        }

        const amount = BigInt(withdrawal.amount);
        const reservedBalance = BigInt(account.reservedBalance);

        if (reservedBalance < amount) {
            throw new AppError(
                "Withdrawal reservation is inconsistent",
                409
            );
        }

        account.reservedBalance = (
            reservedBalance - amount
        ).toString();

        await account.save({
            transaction: dbTransaction,
        });

        withdrawal.status = "FAILED";
        withdrawal.metadata = {
            ...withdrawal.metadata,
            reservationStatus: "RELEASED",
            failureReason: reason,
        };

        await withdrawal.save({
            transaction: dbTransaction,
        });

        return withdrawal;
    });
};
