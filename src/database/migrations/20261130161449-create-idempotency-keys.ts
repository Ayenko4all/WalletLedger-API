import { DataTypes, literal, type QueryInterface } from "sequelize";

export async function up(queryInterface: QueryInterface): Promise<void> {
    await queryInterface.createTable("idempotency_keys", {
        id: {
            type: DataTypes.UUID,
            primaryKey: true,
            allowNull: false,
            defaultValue: literal("gen_random_uuid()"),
        },

        user_id: {
            type: DataTypes.UUID,
            allowNull: false,
            references: {
                model: "users",
                key: "id",
            },
            onDelete: "RESTRICT",
        },

        operation: {
            type: DataTypes.STRING(50),
            allowNull: false,
        },

        key: {
            type: DataTypes.STRING(255),
            allowNull: false,
        },

        request_hash: {
            type: DataTypes.STRING(64),
            allowNull: false,
        },

        transaction_id: {
            type: DataTypes.UUID,
            allowNull: true,
            references: {
                model: "transactions",
                key: "id",
            },
            onDelete: "RESTRICT",
        },

        status: {
            type: DataTypes.STRING(20),
            allowNull: false,
            defaultValue: "PROCESSING",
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

    await queryInterface.addConstraint("idempotency_keys", {
        fields: ["user_id", "operation", "key"],
        type: "unique",
        name: "idempotency_user_operation_key_unique",
    });

    await queryInterface.sequelize.query(`
        ALTER TABLE idempotency_keys
        ADD CONSTRAINT idempotency_keys_status_check
        CHECK (status IN ('PROCESSING', 'COMPLETED', 'FAILED'))
    `);

    await queryInterface.addIndex(
        "idempotency_keys",
        ["transaction_id"],
        { name: "idempotency_keys_transaction_id_index" }
    );
}

export async function down(queryInterface: QueryInterface): Promise<void> {
    await queryInterface.dropTable("idempotency_keys");
}
