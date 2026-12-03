import {
    Model,
    DataTypes,
    InferAttributes,
    InferCreationAttributes,
    CreationOptional,
} from "sequelize";

import sequelize from "../config/database";

class Account extends Model<
    InferAttributes<Account>,
    InferCreationAttributes<Account>
> {
    declare id: CreationOptional<string>;
    declare userId: string | null;
    declare code: string;
    declare currency: string;
    declare accountType: "CUSTOMER" | "SYSTEM";
    declare ledgerBalance: string;
    declare reservedBalance: string;
    declare status: CreationOptional<"ACTIVE" | "FROZEN" | "CLOSED">;
    declare createdAt: CreationOptional<Date>;
    declare updatedAt: CreationOptional<Date>;
}

Account.init(
    {
        id: {
            type: DataTypes.UUID,
            defaultValue: DataTypes.UUIDV4,
            primaryKey: true,
        },

        userId: {
            type: DataTypes.UUID,
            allowNull: true,
            field: "user_id",
        },

        code: {
            type: DataTypes.STRING(50),
            allowNull: false,
            unique: true,
        },

        currency: {
            type: DataTypes.STRING(3),
            allowNull: false,
        },

        accountType: {
            type: DataTypes.ENUM("CUSTOMER", "SYSTEM"),
            allowNull: false,
            field: "account_type",
        },

        ledgerBalance: {
            type: DataTypes.BIGINT,
            allowNull: false,
            defaultValue: "0",
            field: "ledger_balance",
        },

        reservedBalance: {
            type: DataTypes.BIGINT,
            allowNull: false,
            defaultValue: "0",
            field: "reserved_balance",
        },

        status: {
            type: DataTypes.ENUM("ACTIVE", "FROZEN", "CLOSED"),
            allowNull: false,
            defaultValue: "ACTIVE",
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
        tableName: "accounts",
        timestamps: true,
        underscored: true,
        indexes: [
            {
                unique: true,
                fields: ["user_id", "currency"],
            },
        ],
    }
);

export default Account;