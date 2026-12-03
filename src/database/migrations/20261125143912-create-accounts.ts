import { DataTypes, literal, type QueryInterface } from "sequelize";

export async function up(queryInterface: QueryInterface): Promise<void> {
    await queryInterface.createTable("accounts", {
        id: {
            type: DataTypes.UUID,
            primaryKey: true,
            allowNull: false,
        },

        user_id: {
            type: DataTypes.UUID,
            allowNull: true,
            references: {
                model: "users",
                key: "id",
            },
            onUpdate: "CASCADE",
            onDelete: "RESTRICT",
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

        account_type: {
            type: DataTypes.ENUM("CUSTOMER", "SYSTEM"),
            allowNull: false,
        },

        ledger_balance: {
            type: DataTypes.BIGINT,
            allowNull: false,
            defaultValue: 0,
        },

        reserved_balance: {
            type: DataTypes.BIGINT,
            allowNull: false,
            defaultValue: 0,
        },

        status: {
            type: DataTypes.ENUM("ACTIVE", "FROZEN", "CLOSED"),
            allowNull: false,
            defaultValue: "ACTIVE",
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

    await queryInterface.addIndex(
        "accounts",
        ["user_id", "currency"],
        {
            unique: true,
            name: "accounts_user_currency_unique",
        }
    );
}

export async function down(queryInterface: QueryInterface): Promise<void> {
    await queryInterface.dropTable("accounts");

    await queryInterface.sequelize.query(
        'DROP TYPE IF EXISTS "enum_accounts_account_type";'
    );

    await queryInterface.sequelize.query(
        'DROP TYPE IF EXISTS "enum_accounts_status";'
    );
}
