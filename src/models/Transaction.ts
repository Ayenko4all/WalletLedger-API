import {
    Model,
    DataTypes,
    InferAttributes,
    InferCreationAttributes,
    CreationOptional,
} from "sequelize";

import sequelize from "../config/database";

export interface TransactionMetadata {
    accountId?: string;
    requestHash?: string;
    reservationStatus?: "RESERVED" | "RELEASED";
    fromAccountId?: string;
    toAccountId?: string;
    failureReason?: string;
    paymentProvider?: "stripe" | "paystack" | "fake";
    providerReference?: string;
    paymentClientSecret?: string;
    paymentAuthorizationUrl?: string;
    paymentFlow?: "STRIPE_CHECKOUT";
    notificationEmailSentFor?: string[];
    [key: string]: unknown;
}

class Transaction extends Model<
    InferAttributes<Transaction>,
    InferCreationAttributes<Transaction>
> {
    declare id: CreationOptional<string>;
    declare reference: string;
    declare type: "DEPOSIT" | "WITHDRAWAL" | "TRANSFER" | "REVERSAL";
    declare amount: string;
    declare currency: string;
    declare status: "PENDING" | "SUCCESSFUL" | "FAILED" | "REVERSED";
    declare idempotencyKey: string | null;
    declare originalTransactionId: string | null;
    declare metadata: TransactionMetadata | null;
    declare createdAt: CreationOptional<Date>;
    declare updatedAt: CreationOptional<Date>;
}

Transaction.init(
    {
        id: {
            type: DataTypes.UUID,
            defaultValue: DataTypes.UUIDV4,
            primaryKey: true,
        },

        reference: {
            type: DataTypes.STRING(100),
            allowNull: false,
            unique: true,
        },

        type: {
            type: DataTypes.ENUM(
                "DEPOSIT",
                "WITHDRAWAL",
                "TRANSFER",
                "REVERSAL"
            ),
            allowNull: false,
        },

        amount: {
            type: DataTypes.BIGINT,
            allowNull: false,
        },

        currency: {
            type: DataTypes.STRING(3),
            allowNull: false,
        },

        status: {
            type: DataTypes.ENUM(
                "PENDING",
                "SUCCESSFUL",
                "FAILED",
                "REVERSED"
            ),
            allowNull: false,
            defaultValue: "PENDING",
        },

        idempotencyKey: {
            type: DataTypes.STRING(100),
            allowNull: true,
            field: "idempotency_key",
        },

        originalTransactionId: {
            type: DataTypes.UUID,
            allowNull: true,
            field: "original_transaction_id",
        },

        metadata: {
            type: DataTypes.JSONB,
            allowNull: true,
        },

        createdAt: {
            type: DataTypes.DATE,
            field: "created_at",
        },

        updatedAt: {
            type: DataTypes.DATE,
            field: "updated_at",
        },
    },
    {
        sequelize,
        tableName: "transactions",
        timestamps: true,
        underscored: true,
    }
);

export default Transaction;