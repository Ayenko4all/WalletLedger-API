
import { randomUUID } from "crypto";
import { Transaction as DbTransaction } from "sequelize";

import { Account, Transaction, User } from "../../models";
import { AppError } from "../../shared/errors/AppError";
import ledgerService from "../ledger/ledger.service";
import idempotencyService from "../idempotency/idempotency.service";
import { createTransferSchema } from "./transfer.validation";
import { dispatchJob } from "../../../worker/job.queue";

class TransferService {
    public async createTransfer(
        userId: string,
        body: unknown,
        idempotencyKey?: string
    ) {
        const parsed = createTransferSchema.safeParse(body);

        if (!parsed.success) {
            throw new AppError(
                parsed.error.issues[0]?.message ?? "Invalid transfer details",
                422
            );
        }

        const input = parsed.data;

        if (!idempotencyKey) {
            throw new AppError("Idempotency-Key header is required", 400);
        }

        const result = await idempotencyService.runIdempotentOperation(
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

            await ledgerService.postLedgerEntries(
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

        await this.sendTransferNotifications(result.transaction);

        return result;
    }

    private async sendTransferNotifications(
        transaction: Transaction
    ): Promise<void> {
        if (
            transaction.status !== "SUCCESSFUL" &&
            transaction.status !== "FAILED"
        ) {
            return;
        }

        const accountIds = [
            transaction.metadata?.fromAccountId,
            transaction.metadata?.toAccountId,
        ].filter((id): id is string => Boolean(id));

        if (accountIds.length !== 2) {
            throw new AppError(
                "Transfer wallet information is missing for notification.",
                500
            );
        }

        const accounts = await Account.findAll({
            where: { id: accountIds },
            attributes: ["id", "userId"],
        });

        if (accounts.length !== accountIds.length) {
            throw new AppError(
                "Transfer wallet owners could not be resolved for notification.",
                500
            );
        }

        const userIds = [
            ...new Set(
                accounts
                    .map((account) => account.userId)
                    .filter((id): id is string => Boolean(id))
            ),
        ];
        const users = await User.findAll({
            where: { id: userIds },
            attributes: ["id", "name", "email"],
        });
        const usersById = new Map(users.map((user) => [user.id, user]));
        const notifiedUserIds = new Set(
            transaction.metadata?.notificationEmailSentFor ?? []
        );

        for (const account of accounts) {
            if (!account.userId) {
                throw new AppError(
                    "Transfer recipient is missing a user account.",
                    500
                );
            }

            if (notifiedUserIds.has(account.userId)) {
                continue;
            }

            const user = usersById.get(account.userId);

            if (!user) {
                throw new AppError(
                    "Transfer notification recipient was not found.",
                    500
                );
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
                    status: transaction.status,
                },
            });

            notifiedUserIds.add(user.id);
            transaction.metadata = {
                ...transaction.metadata,
                notificationEmailSentFor: [...notifiedUserIds],
            };
            await transaction.save();
        }
    }
}

export const transferService = new TransferService();

export default transferService;

