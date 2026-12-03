import { DataTypes, literal, type QueryInterface } from "sequelize";

export async function up(queryInterface: QueryInterface): Promise<void> {
    await queryInterface.createTable("transactions", {
        id: {
            type: DataTypes.UUID,
            primaryKey: true,
            allowNull: false,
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

        idempotency_key: {
            type: DataTypes.STRING(100),
            allowNull: true,
            unique: true,
        },

        original_transaction_id: {
            type: DataTypes.UUID,
            allowNull: true,
            references: {
                model: "transactions",
                key: "id",
            },
            onUpdate: "CASCADE",
            onDelete: "RESTRICT",
        },

        metadata: {
            type: DataTypes.JSONB,
            allowNull: true,
        },

        created_at: {
            type: DataTypes.DATE,
            allowNull: false,
            defaultValue: literal("CURRENT_TIMESTAMP"),
        },

        updated_at: {
            type: DataTypes.DATE,
            allowNull: false,
            defaultValue: literal("CURRENT_TIMESTAMP"),
        },
    });

    await queryInterface.sequelize.query(`
        ALTER TABLE transactions
        ADD CONSTRAINT transactions_amount_positive
        CHECK (amount > 0)
    `);
}

export async function down(queryInterface: QueryInterface): Promise<void> {
    await queryInterface.dropTable("transactions");

    await queryInterface.sequelize.query(
        'DROP TYPE IF EXISTS "enum_transactions_type";'
    );

    await queryInterface.sequelize.query(
        'DROP TYPE IF EXISTS "enum_transactions_status";'
    );
}
