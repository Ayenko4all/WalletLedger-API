
import { Transaction as DbTransaction } from "sequelize";
import sequelize from "../../config/database";
import { Account, Transaction, LedgerEntry } from "../../models";
import { AppError } from "../../shared/errors/AppError";

type LedgerPostingInput = {
    transactionId: string;
    entries: {
        accountId: string;
        entryType: "DEBIT" | "CREDIT";
        amount: string;
    }[];
};

class LedgerService {
    public async postLedgerEntries(
        input: LedgerPostingInput,
        existingTransaction?: DbTransaction
    ) {
    const execute = async (dbTransaction: DbTransaction) => {
        // 1. Lock the transaction record
        const transactionRecord = await Transaction.findByPk(
            input.transactionId,
            {
                transaction: dbTransaction,
                lock: dbTransaction.LOCK.UPDATE,
            }
        );

        if (!transactionRecord) {
            throw new AppError("Transaction not found", 404);
        }

        if (transactionRecord.status !== "PENDING") {
            throw new AppError(
                "Transaction must be pending before posting",
                409
            );
        }

        // 2. Prevent posting the same transaction more than once
        const existingEntries = await LedgerEntry.count({
            where: {
                transactionId: transactionRecord.id,
            },
            transaction: dbTransaction,
        });

        if (existingEntries > 0) {
            throw new AppError(
                "Transaction already has ledger entries",
                409
            );
        }

        // 3. Validate entry count
        if (input.entries.length < 2) {
            throw new AppError(
                "A ledger posting requires at least two entries",
                400
            );
        }

        // 4. Validate amounts and calculate total debits and credits
        let totalDebits = 0n;
        let totalCredits = 0n;

        for (const entry of input.entries) {
            if (!/^[1-9]\d*$/.test(entry.amount)) {
                throw new AppError(
                    "Ledger entry amount must be a positive integer",
                    400
                );
            }

            const amount = BigInt(entry.amount);

            if (entry.entryType === "DEBIT") {
                totalDebits += amount;
            } else if (entry.entryType === "CREDIT") {
                totalCredits += amount;
            } else {
                throw new AppError(
                    "Invalid ledger entry type",
                    400
                );
            }
        }

        // 5. Ensure the posting is balanced
        if (totalDebits !== totalCredits) {
            throw new AppError(
                "Ledger posting is not balanced",
                400
            );
        }

        const transactionAmount = BigInt(transactionRecord.amount);

        if (
            totalDebits !== transactionAmount ||
            totalCredits !== transactionAmount
        ) {
            throw new AppError(
                "Ledger entries must match the transaction amount",
                400
            );
        }

        // 6. Lock account rows in a stable order
        const accountIds = [
            ...new Set(input.entries.map((entry) => entry.accountId)),
        ].sort();

        const accounts = await Account.findAll({
            where: {
                id: accountIds,
            },
            order: [["id", "ASC"]],
            transaction: dbTransaction,
            lock: dbTransaction.LOCK.UPDATE,
        });

        if (accounts.length !== accountIds.length) {
            throw new AppError(
                "One or more accounts were not found",
                404
            );
        }

        const accountMap = new Map(
            accounts.map((account) => [account.id, account])
        );

        // 7. Validate accounts and currency
        for (const account of accounts) {
            if (account.status !== "ACTIVE") {
                throw new AppError(
                    `Account ${account.code} is not active`,
                    409
                );
            }

            if (account.currency !== transactionRecord.currency) {
                throw new AppError(
                    "All ledger accounts must use the transaction currency",
                    400
                );
            }
        }

        // 8. Calculate net balance changes per account
        const balanceChanges = new Map<string, bigint>();

        for (const entry of input.entries) {
            const account = accountMap.get(entry.accountId);

            if (!account) {
                throw new AppError(
                    "Ledger account not found",
                    404
                );
            }

            const amount = BigInt(entry.amount);

            // Credits increase our account balance snapshot.
            // Debits decrease our account balance snapshot.
            const change =
                entry.entryType === "CREDIT"
                    ? amount
                    : -amount;

            const currentChange =
                balanceChanges.get(account.id) ?? 0n;

            balanceChanges.set(
                account.id,
                currentChange + change
            );
        }

        // 9. Validate customer wallet balance limits
        for (const account of accounts) {
            if (account.accountType !== "CUSTOMER") {
                continue;
            }

            const currentBalance = BigInt(account.ledgerBalance);
            const reservedBalance = BigInt(account.reservedBalance);
            const change = balanceChanges.get(account.id) ?? 0n;

            const newBalance = currentBalance + change;

            if (newBalance < reservedBalance) {
                throw new AppError(
                    `Insufficient available balance in ${account.currency} wallet`,
                    409
                );
            }
        }

        // 10. Create ledger entries
        await LedgerEntry.bulkCreate(
            input.entries.map((entry) => ({
                transactionId: transactionRecord.id,
                accountId: entry.accountId,
                entryType: entry.entryType,
                amount: entry.amount,
                currency: transactionRecord.currency,
            })),
            {
                transaction: dbTransaction,
            }
        );

        // 11. Update account balance snapshots
        for (const account of accounts) {
            const change = balanceChanges.get(account.id) ?? 0n;

            if (change === 0n) {
                continue;
            }

            const newBalance =
                BigInt(account.ledgerBalance) + change;

            account.ledgerBalance = newBalance.toString();

            await account.save({
                transaction: dbTransaction,
            });
        }

        // 12. Mark transaction as successful
        transactionRecord.status = "SUCCESSFUL";

        await transactionRecord.save({
            transaction: dbTransaction,
        });

        return {
            transactionId: transactionRecord.id,
            reference: transactionRecord.reference,
            status: transactionRecord.status,
            currency: transactionRecord.currency,
            totalDebits: totalDebits.toString(),
            totalCredits: totalCredits.toString(),
            entries: input.entries,
        };
    };

        // Reuse an existing transaction when supplied; otherwise create one.
        if (existingTransaction) {
            return execute(existingTransaction);
        }

        return sequelize.transaction(execute);
    }
}

export const ledgerService = new LedgerService();

export default ledgerService;
