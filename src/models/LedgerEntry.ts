import {
    Model,
    DataTypes,
    InferAttributes,
    InferCreationAttributes,
    CreationOptional,
} from "sequelize";

import sequelize from "../config/database";

class LedgerEntry extends Model<
    InferAttributes<LedgerEntry>,
    InferCreationAttributes<LedgerEntry>
> {
    declare id: CreationOptional<string>;
    declare transactionId: string;
    declare accountId: string;
    declare entryType: "DEBIT" | "CREDIT";
    declare amount: string;
    declare currency: string;
    declare createdAt: CreationOptional<Date>;
}

LedgerEntry.init(
    {
        id: {
            type: DataTypes.UUID,
            defaultValue: DataTypes.UUIDV4,
            primaryKey: true,
        },

        transactionId: {
            type: DataTypes.UUID,
            allowNull: false,
            field: "transaction_id",
        },

        accountId: {
            type: DataTypes.UUID,
            allowNull: false,
            field: "account_id",
        },

        entryType: {
            type: DataTypes.ENUM("DEBIT", "CREDIT"),
            allowNull: false,
            field: "entry_type",
        },

        amount: {
            type: DataTypes.BIGINT,
            allowNull: false,
        },

        currency: {
            type: DataTypes.STRING(3),
            allowNull: false,
        },

        createdAt: {
            type: DataTypes.DATE,
            field: "created_at",
        },
    },
    {
        sequelize,
        tableName: "ledger_entries",
        timestamps: false,
        underscored: true,
    }
);

export default LedgerEntry;