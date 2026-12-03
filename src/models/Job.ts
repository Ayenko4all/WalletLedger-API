import { DataTypes, Model, Optional } from "sequelize";
import sequelize from "../config/database";

export type JobStatus =
    | "PENDING"
    | "PROCESSING"
    | "COMPLETED"
    | "FAILED";

interface JobAttributes {
    id: string;
    queue: string;
    name: string;
    payload: Record<string, unknown>;
    status: JobStatus;
    attempts: number;
    maxAttempts: number;
    availableAt: Date;
    reservedAt: Date | null;
    completedAt: Date | null;
    failedAt: Date | null;
    lastError: string | null;
    createdAt?: Date;
    updatedAt?: Date;
}

type JobCreationAttributes = Optional<
    JobAttributes,
    | "id"
    | "status"
    | "attempts"
    | "maxAttempts"
    | "availableAt"
    | "reservedAt"
    | "completedAt"
    | "failedAt"
    | "lastError"
    | "createdAt"
    | "updatedAt"
>;

class Job extends Model<JobAttributes, JobCreationAttributes>
    implements JobAttributes {
    declare id: string;
    declare queue: string;
    declare name: string;
    declare payload: Record<string, unknown>;
    declare status: JobStatus;
    declare attempts: number;
    declare maxAttempts: number;
    declare availableAt: Date;
    declare reservedAt: Date | null;
    declare completedAt: Date | null;
    declare failedAt: Date | null;
    declare lastError: string | null;
    declare readonly createdAt: Date;
    declare readonly updatedAt: Date;
}

Job.init(
    {
        id: {
            type: DataTypes.UUID,
            defaultValue: DataTypes.UUIDV4,
            primaryKey: true,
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
        maxAttempts: {
            type: DataTypes.INTEGER,
            allowNull: false,
            defaultValue: 5,
            field: "max_attempts",
        },
        availableAt: {
            type: DataTypes.DATE,
            allowNull: false,
            defaultValue: DataTypes.NOW,
            field: "available_at",
        },
        reservedAt: {
            type: DataTypes.DATE,
            allowNull: true,
            field: "reserved_at",
        },
        completedAt: {
            type: DataTypes.DATE,
            allowNull: true,
            field: "completed_at",
        },
        failedAt: {
            type: DataTypes.DATE,
            allowNull: true,
            field: "failed_at",
        },
        lastError: {
            type: DataTypes.TEXT,
            allowNull: true,
            field: "last_error",
        },
    },
    {
        sequelize,
        tableName: "jobs",
        timestamps: true,
        underscored: true,
        indexes: [
            {
                fields: ["queue", "status", "available_at"],
                name: "jobs_queue_status_available_index",
            },
            {
                fields: ["status", "reserved_at"],
                name: "jobs_status_reserved_index",
            },
        ],
    }
);

export { Job };
