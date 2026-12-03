import { QueryTypes } from "sequelize";

import sequelize from "../../config/database";
import { AppError } from "../../shared/errors/AppError";
import {
    listTransactionsQuerySchema,
    transactionIdParamsSchema,
} from "./transaction.validation";

export interface UserTransaction {
    id: string;
    reference: string;
    type: "DEPOSIT" | "WITHDRAWAL" | "TRANSFER" | "REVERSAL";
    amount: string;
    currency: string;
    status: "PENDING" | "SUCCESSFUL" | "FAILED" | "REVERSED";
    originalTransactionId: string | null;
    createdAt: Date;
    updatedAt: Date;
}

export interface TransactionPage {
    data: UserTransaction[];
    pagination: {
        page: number;
        limit: number;
        total: number;
        totalPages: number;
    };
}

interface TransactionCountRow {
    total: string;
}

const userTransactionCondition = `
    (
        EXISTS (
            SELECT 1
            FROM accounts a
            WHERE a.user_id = :userId
              AND a.account_type = 'CUSTOMER'
              AND (
                  t.metadata ->> 'accountId' = a.id::text
                  OR t.metadata ->> 'fromAccountId' = a.id::text
                  OR t.metadata ->> 'toAccountId' = a.id::text
              )
        )
        OR EXISTS (
            SELECT 1
            FROM ledger_entries le
            JOIN accounts a ON a.id = le.account_id
            WHERE le.transaction_id = t.id
              AND a.user_id = :userId
              AND a.account_type = 'CUSTOMER'
        )
    )
`;

const transactionColumns = `
    t.id,
    t.reference,
    t.type,
    t.amount::text AS amount,
    t.currency,
    t.status,
    t.original_transaction_id AS "originalTransactionId",
    t.created_at AS "createdAt",
    t.updated_at AS "updatedAt"
`;

class TransactionService {
    public async getUserTransactions(
        userId: string,
        query: unknown
    ): Promise<TransactionPage> {
        const { page, limit } = listTransactionsQuerySchema.parse(query);
        const offset = (page - 1) * limit;
        const replacements = { userId };

        const [countRows, transactions] = await Promise.all([
            sequelize.query<TransactionCountRow>(
            `
            SELECT COUNT(*)::text AS total
            FROM transactions t
            WHERE ${userTransactionCondition}
            `,
            {
                replacements,
                type: QueryTypes.SELECT,
            }
            ),
            sequelize.query<UserTransaction>(
            `
            SELECT ${transactionColumns}
            FROM transactions t
            WHERE ${userTransactionCondition}
            ORDER BY t.created_at DESC, t.id DESC
            LIMIT :limit
            OFFSET :offset
            `,
            {
                replacements: { userId, limit, offset },
                type: QueryTypes.SELECT,
            }
            ),
        ]);

        const total = Number(countRows[0]?.total ?? 0);

        return {
            data: transactions,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
            },
        };
    }

    public async getUserTransaction(
        userId: string,
        params: unknown
    ): Promise<UserTransaction> {
        const { id: transactionId } = transactionIdParamsSchema.parse(params);
        const transactions = await sequelize.query<UserTransaction>(
        `
        SELECT ${transactionColumns}
        FROM transactions t
        WHERE t.id = :transactionId
          AND ${userTransactionCondition}
        LIMIT 1
        `,
        {
            replacements: { userId, transactionId },
            type: QueryTypes.SELECT,
        }
        );

        const transaction = transactions[0];

        if (!transaction) {
            throw new AppError("Transaction not found", 404);
        }

        return transaction;
    }
}

export const transactionService = new TransactionService();

export default transactionService;