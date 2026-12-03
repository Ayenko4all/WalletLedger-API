
import { createHash } from "crypto";
import { QueryTypes, Transaction as DbTransaction } from "sequelize";

import sequelize from "../../config/database";
import { Transaction as WalletTransaction } from "../../models";
import { AppError } from "../../shared/errors/AppError";

interface IdempotencyClaim {
    userId: string;
    operation: string;
    key: string;
    payload: Record<string, unknown>;
}

interface IdempotencyClaimResult {
    id: string | null;
    requestHash: string;
    replayedTransactionId: string | null;
}

export interface IdempotentOperationInput {
    userId: string;
    operation: string;
    key: string;
    payload: Record<string, unknown>;
}

interface IdempotencyRow {
    id: string;
    user_id: string;
}

interface IdempotencyResult {
    replayed: boolean;
    transaction: WalletTransaction;
}

const canonicalize = (value: unknown): string => {
    if (value === null || typeof value !== "object") {
        return JSON.stringify(value);
    }

    if (Array.isArray(value)) {
        return `[${value.map(canonicalize).join(",")}]`;
    }

    const objectValue = value as Record<string, unknown>;
    const keys = Object.keys(objectValue).sort();

    return `{${keys
        .map(
            (key) =>
                `${JSON.stringify(key)}:${canonicalize(objectValue[key])}`
        )
        .join(",")}}`;
};

class IdempotencyService {
    public generateRequestHash(payload: Record<string, unknown>): string {
        return createHash("sha256")
            .update(canonicalize(payload))
            .digest("hex");
    }

    public async claimIdempotencyKey(
        input: IdempotencyClaim,
        dbTransaction: DbTransaction
    ): Promise<IdempotencyClaimResult> {
    const requestHash = this.generateRequestHash(input.payload);

    const rows = await sequelize.query<IdempotencyRow>(
        `
        INSERT INTO idempotency_keys (
            user_id,
            operation,
            key,
            request_hash,
            status
        )
        VALUES (
            :userId,
            :operation,
            :key,
            :requestHash,
            'PROCESSING'
        )
        ON CONFLICT (user_id, operation, key)
        DO NOTHING
        RETURNING id, user_id
        `,
        {
            replacements: {
                userId: input.userId,
                operation: input.operation,
                key: input.key,
                requestHash,
            },
            transaction: dbTransaction,
            type: QueryTypes.SELECT,
        }
    );

    if (rows.length > 0) {
        return {
            id: rows[0].id,
            requestHash,
            replayedTransactionId: null,
        };
    }

    const existing = await sequelize.query<{
        id: string;
        request_hash: string;
        status: string;
        transaction_id: string | null;
    }>(
        `
        SELECT id, request_hash, status, transaction_id
        FROM idempotency_keys
        WHERE user_id = :userId
          AND operation = :operation
          AND key = :key
        FOR UPDATE
        `,
        {
            replacements: {
                userId: input.userId,
                operation: input.operation,
                key: input.key,
            },
            transaction: dbTransaction,
            type: QueryTypes.SELECT,
        }
    );

    const record = existing[0];

    if (!record) {
        throw new AppError(
            "Unable to resolve idempotency request.",
            500
        );
    }

    if (record.request_hash !== requestHash) {
        throw new AppError(
            "This idempotency key has already been used with a different request.",
            409
        );
    }

    if (
        record.status === "COMPLETED" &&
        record.transaction_id
    ) {
        return {
            id: null,
            requestHash,
            replayedTransactionId: record.transaction_id,
        };
    }

    throw new AppError(
        "This request cannot be replayed. Please try again later.",
        409
    );
    }

    public async completeIdempotencyKey(
        id: string,
        transactionId: string,
        dbTransaction: DbTransaction
    ): Promise<void> {
    await sequelize.query(
        `
        UPDATE idempotency_keys
        SET transaction_id = :transactionId,
            status = 'COMPLETED',
            updated_at = CURRENT_TIMESTAMP
        WHERE id = :id
          AND status = 'PROCESSING'
        `,
        {
            replacements: {
                id,
                transactionId,
            },
            transaction: dbTransaction,
        }
    );
    }

    public async getIdempotencyTransaction(
        transactionId: string,
        dbTransaction?: DbTransaction
    ): Promise<WalletTransaction | null> {
        return WalletTransaction.findByPk(transactionId, {
            transaction: dbTransaction,
        });
    }

    public async runIdempotentOperation(
        input: IdempotentOperationInput,
        execute: (dbTransaction: DbTransaction) => Promise<WalletTransaction>
    ): Promise<IdempotencyResult> {
    return sequelize.transaction(async (dbTransaction) => {
        const claim = await this.claimIdempotencyKey(
            {
                userId: input.userId,
                operation: input.operation,
                key: input.key,
                payload: input.payload,
            },
            dbTransaction
        );

        if (claim.replayedTransactionId) {
            const existingTransaction =
                await WalletTransaction.findByPk(
                    claim.replayedTransactionId,
                    {
                        transaction: dbTransaction,
                    }
                );

            if (!existingTransaction) {
                throw new AppError(
                    "The original transaction could not be found.",
                    500
                );
            }

            return {
                replayed: true,
                transaction: existingTransaction
            };
        }

        if (!claim.id) {
            throw new AppError(
                "Unable to claim idempotency key.",
                500
            );
        }

        const result = await execute(dbTransaction);

        await this.completeIdempotencyKey(
            claim.id,
            result.id,
            dbTransaction
        );

        return {
            replayed: false,
            transaction: result,
        };
    });
    }
}

export const idempotencyService = new IdempotencyService();

export default idempotencyService;
