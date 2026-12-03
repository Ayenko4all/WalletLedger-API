
import { randomUUID } from "crypto";
import { Transaction as DbTransaction } from "sequelize";

import { Account, Transaction } from "../../models";
import { AppError } from "../../shared/errors/AppError";
import { postLedgerEntries } from "../ledger/ledger.service";
import { runIdempotentOperation } from "../idempotency/idempotency.service";
import { CreateTransferInput } from "./transfer.validation";

export const createTransfer = async (
    userId: string,
    input: CreateTransferInput,
    idempotencyKey: string
) => {
    return runIdempotentOperation(
        {
            userId,
            operation: "TRANSFER",
            key: idempotencyKey,
            payload: {
                fromAccountId: input.fromAccountId,
                toAccountId: input.toAccountId,
                amount: input.amount,
            },
        },
        async (dbTransaction: DbTransaction) => {
            // Lock both accounts in a consistent order to reduce deadlocks.
            const accountIds = [
                input.fromAccountId,
                input.toAccountId,
            ].sort();

            const accounts = await Account.findAll({
                where: {
                    id: accountIds,
                },
                order: [["id", "ASC"]],
                transaction: dbTransaction,
                lock: dbTransaction.LOCK.UPDATE,
            });

            if (accounts.length !== 2) {
                throw new AppError(
                    "One or both wallet accounts were not found",
                    404
                );
            }

            const accountMap = new Map(
                accounts.map((account) => [account.id, account])
            );

            const sender = accountMap.get(input.fromAccountId);
            const receiver = accountMap.get(input.toAccountId);

            if (!sender || !receiver) {
                throw new AppError("Wallet account not found", 404);
            }

            if (
                sender.userId !== userId ||
                sender.accountType !== "CUSTOMER"
            ) {
                throw new AppError(
                    "You do not own the sender wallet",
                    403
                );
            }

            if (receiver.accountType !== "CUSTOMER") {
                throw new AppError(
                    "Transfers can only be made to customer wallets",
                    400
                );
            }

            if (sender.id === receiver.id) {
                throw new AppError(
                    "You cannot transfer funds to the same wallet",
                    400
                );
            }

            if (
                sender.status !== "ACTIVE" ||
                receiver.status !== "ACTIVE"
            ) {
                throw new AppError(
                    "Both wallets must be active",
                    409
                );
            }

            if (sender.currency !== receiver.currency) {
                throw new AppError(
                    "Sender and receiver wallets must use the same currency",
                    400
                );
            }

            const amount = BigInt(input.amount);

            const availableBalance =
                BigInt(sender.ledgerBalance) -
                BigInt(sender.reservedBalance);

            if (availableBalance < amount) {
                throw new AppError(
                    "Insufficient available balance",
                    409
                );
            }

            const transfer = await Transaction.create(
                {
                    reference: `TRF-${randomUUID()}`,
                    type: "TRANSFER",
                    amount: input.amount,
                    currency: sender.currency,
                    status: "PENDING",
                    idempotencyKey: null,
                    metadata: {
                        fromAccountId: sender.id,
                        toAccountId: receiver.id,
                    },
                },
                {
                    transaction: dbTransaction,
                }
            );

            await postLedgerEntries(
                {
                    transactionId: transfer.id,
                    entries: [
                        {
                            accountId: sender.id,
                            entryType: "DEBIT",
                            amount: input.amount,
                        },
                        {
                            accountId: receiver.id,
                            entryType: "CREDIT",
                            amount: input.amount,
                        },
                    ],
                },
                dbTransaction
            );

            return transfer.reload({
                transaction: dbTransaction,
            });
        }
    );
};
