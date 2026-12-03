import { DataTypes, literal, type QueryInterface } from "sequelize";

export async function up(queryInterface: QueryInterface): Promise<void> {
    await queryInterface.createTable("webhook_events", {
        id: {
            type: DataTypes.UUID,
            primaryKey: true,
            allowNull: false,
            defaultValue: literal("gen_random_uuid()"),
        },

        provider: {
            type: DataTypes.STRING(100),
            allowNull: false,
        },

        event_id: {
            type: DataTypes.STRING(255),
            allowNull: true,
        },

        event_type: {
            type: DataTypes.STRING(100),
            allowNull: false,
        },

        reference_type: {
            type: DataTypes.STRING(100),
            allowNull: true,
        },

        reference_id: {
            type: DataTypes.STRING(255),
            allowNull: true,
        },

        payload: {
            type: DataTypes.JSONB,
            allowNull: false,
        },

        status: {
            type: DataTypes.STRING(20),
            allowNull: false,
            defaultValue: "RECEIVED",
        },

        tries: {
            type: DataTypes.INTEGER,
            allowNull: false,
            defaultValue: 0,
        },

        failure_reason: {
            type: DataTypes.TEXT,
            allowNull: true,
        },

        processed_at: {
            type: DataTypes.DATE,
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

    await queryInterface.addConstraint("webhook_events", {
        fields: ["provider", "event_id"],
        type: "unique",
        name: "webhook_events_provider_event_unique",
    });

    await queryInterface.sequelize.query(`
        ALTER TABLE webhook_events
        ADD CONSTRAINT webhook_events_status_check
        CHECK (status IN ('RECEIVED', 'PROCESSING', 'PROCESSED', 'FAILED'))
    `);

    await queryInterface.addIndex(
        "webhook_events",
        ["reference_type", "reference_id"],
        { name: "webhook_events_reference_index" }
    );

    await queryInterface.addIndex(
        "webhook_events",
        ["status"],
        { name: "webhook_events_status_index" }
    );
}

export async function down(queryInterface: QueryInterface): Promise<void> {
    await queryInterface.dropTable("webhook_events");
}
