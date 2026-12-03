import { DataTypes, literal, type QueryInterface } from "sequelize";

export async function up(queryInterface: QueryInterface): Promise<void> {
    await queryInterface.createTable("jobs", {
        id: {
            type: DataTypes.UUID,
            primaryKey: true,
            allowNull: false,
            defaultValue: literal("gen_random_uuid()"),
        },
        queue: {
            type: DataTypes.STRING(100),
            allowNull: false,
            defaultValue: "default",
        },
        name: {
            type: DataTypes.STRING(150),
            allowNull: false,
        },
        payload: {
            type: DataTypes.JSONB,
            allowNull: false,
        },
        status: {
            type: DataTypes.STRING(20),
            allowNull: false,
            defaultValue: "PENDING",
        },
        attempts: {
            type: DataTypes.INTEGER,
            allowNull: false,
            defaultValue: 0,
        },
        max_attempts: {
            type: DataTypes.INTEGER,
            allowNull: false,
            defaultValue: 5,
        },
        available_at: {
            type: DataTypes.DATE,
            allowNull: false,
            defaultValue: literal("CURRENT_TIMESTAMP"),
        },
        reserved_at: {
            type: DataTypes.DATE,
            allowNull: true,
        },
        completed_at: {
            type: DataTypes.DATE,
            allowNull: true,
        },
        failed_at: {
            type: DataTypes.DATE,
            allowNull: true,
        },
        last_error: {
            type: DataTypes.TEXT,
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
        ALTER TABLE jobs
        ADD CONSTRAINT jobs_status_check
        CHECK (status IN ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED'))
    `);

    await queryInterface.sequelize.query(`
        ALTER TABLE jobs
        ADD CONSTRAINT jobs_attempts_check
        CHECK (attempts >= 0 AND max_attempts > 0)
    `);

    await queryInterface.addIndex(
        "jobs",
        ["queue", "status", "available_at"],
        { name: "jobs_queue_status_available_index" }
    );

    await queryInterface.addIndex(
        "jobs",
        ["status", "reserved_at"],
        { name: "jobs_status_reserved_index" }
    );
}

export async function down(queryInterface: QueryInterface): Promise<void> {
    await queryInterface.dropTable("jobs");
}
