import { DataTypes, Model, Optional } from "sequelize";
import sequelize from "../config/database";

export type IdempotencyStatus = "PROCESSING" | "COMPLETED" | "FAILED";

interface IdempotencyKeyAttributes {
    id: string;
    userId: string;
    operation: string;
    key: string;
    requestHash: string;
    transactionId: string | null;
    status: IdempotencyStatus;
    createdAt?: Date;
    updatedAt?: Date;
}

type IdempotencyKeyCreationAttributes = Optional<
    IdempotencyKeyAttributes,
    "id" | "transactionId" | "status" | "createdAt" | "updatedAt"
>;

class IdempotencyKey extends Model<
    IdempotencyKeyAttributes,
    IdempotencyKeyCreationAttributes
> implements IdempotencyKeyAttributes {
    declare id: string;
    declare userId: string;
    declare operation: string;
    declare key: string;
    declare requestHash: string;
    declare transactionId: string | null;
    declare status: IdempotencyStatus;
    declare readonly createdAt: Date;
    declare readonly updatedAt: Date;
}

IdempotencyKey.init(
    {
        id: {
            type: DataTypes.UUID,
            defaultValue: DataTypes.UUIDV4,
            primaryKey: true,
        },
        userId: {
            type: DataTypes.UUID,
            allowNull: false,
            field: "user_id",
        },
        operation: {
            type: DataTypes.STRING(50),
            allowNull: false,
        },
        key: {
            type: DataTypes.STRING(255),
            allowNull: false,
        },
        requestHash: {
            type: DataTypes.STRING(64),
            allowNull: false,
            field: "request_hash",
        },
        transactionId: {
            type: DataTypes.UUID,
            allowNull: true,
            field: "transaction_id",
        },
        status: {
            type: DataTypes.STRING(20),
            defaultValue: "PROCESSING",
            allowNull: false,
        },
    },
    {
        sequelize,
        tableName: "idempotency_keys",
        timestamps: true,
        underscored: true,
        indexes: [
            {
                unique: true,
                fields: ["user_id", "operation", "key"],
                name: "idempotency_user_operation_key_unique",
            },
        ],
    }
);

export { IdempotencyKey };