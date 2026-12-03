import { DataTypes, literal, type QueryInterface } from "sequelize";

export async function up(queryInterface: QueryInterface): Promise<void> {
    await queryInterface.createTable("ledger_entries", {
        id: {
            type: DataTypes.UUID,
            primaryKey: true,
            allowNull: false,
        },

        transaction_id: {
            type: DataTypes.UUID,
            allowNull: false,
            references: {
                model: "transactions",
                key: "id",
            },
            onUpdate: "CASCADE",
            onDelete: "RESTRICT",
        },

        account_id: {
            type: DataTypes.UUID,
            allowNull: false,
            references: {
                model: "accounts",
                key: "id",
            },
            onUpdate: "CASCADE",
            onDelete: "RESTRICT",
        },

        entry_type: {
            type: DataTypes.ENUM("DEBIT", "CREDIT"),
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

        created_at: {
            type: DataTypes.DATE,
            allowNull: false,
            defaultValue: literal("CURRENT_TIMESTAMP"),
        },
    });

    await queryInterface.sequelize.query(`
        ALTER TABLE ledger_entries
        ADD CONSTRAINT ledger_entries_amount_positive
        CHECK (amount > 0)
    `);

    await queryInterface.addIndex(
        "ledger_entries",
        ["transaction_id"]
    );

    await queryInterface.addIndex(
        "ledger_entries",
        ["account_id"]
    );
}

export async function down(queryInterface: QueryInterface): Promise<void> {
    await queryInterface.dropTable("ledger_entries");

    await queryInterface.sequelize.query(
        'DROP TYPE IF EXISTS "enum_ledger_entries_entry_type";'
    );
}
