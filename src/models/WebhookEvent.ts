import { DataTypes, Model, Optional } from "sequelize";
import sequelize from "../config/database";

export type WebhookEventStatus =
    | "RECEIVED"
    | "PROCESSING"
    | "PROCESSED"
    | "FAILED";

interface WebhookEventAttributes {
    id: string;
    provider: string;
    eventId: string | null;
    eventType: string;
    referenceType: string | null;
    referenceId: string | null;
    payload: Record<string, unknown>;
    status: WebhookEventStatus;
    tries: number;
    failureReason: string | null;
    processedAt: Date | null;
    createdAt?: Date;
    updatedAt?: Date;
}

type WebhookEventCreationAttributes = Optional<
    WebhookEventAttributes,
    | "id"
    | "eventId"
    | "referenceType"
    | "referenceId"
    | "status"
    | "tries"
    | "failureReason"
    | "processedAt"
    | "createdAt"
    | "updatedAt"
>;

class WebhookEvent extends Model<
    WebhookEventAttributes,
    WebhookEventCreationAttributes
> implements WebhookEventAttributes {
    declare id: string;
    declare provider: string;
    declare eventId: string | null;
    declare eventType: string;
    declare referenceType: string | null;
    declare referenceId: string | null;
    declare payload: Record<string, unknown>;
    declare status: WebhookEventStatus;
    declare tries: number;
    declare failureReason: string | null;
    declare processedAt: Date | null;
    declare readonly createdAt: Date;
    declare readonly updatedAt: Date;
}

WebhookEvent.init(
    {
        id: {
            type: DataTypes.UUID,
            defaultValue: DataTypes.UUIDV4,
            primaryKey: true,
        },
        provider: {
            type: DataTypes.STRING(100),
            allowNull: false,
        },
        eventId: {
            type: DataTypes.STRING(255),
            allowNull: true,
            field: "event_id",
        },
        eventType: {
            type: DataTypes.STRING(100),
            allowNull: false,
            field: "event_type",
        },
        referenceType: {
            type: DataTypes.STRING(100),
            allowNull: true,
            field: "reference_type",
        },
        referenceId: {
            type: DataTypes.STRING(255),
            allowNull: true,
            field: "reference_id",
        },
        payload: {
            type: DataTypes.JSONB,
            allowNull: false,
        },
        status: {
            type: DataTypes.STRING(20),
            defaultValue: "RECEIVED",
            allowNull: false,
        },
        tries: {
            type: DataTypes.INTEGER,
            defaultValue: 0,
            allowNull: false,
        },
        failureReason: {
            type: DataTypes.TEXT,
            allowNull: true,
            field: "failure_reason",
        },
        processedAt: {
            type: DataTypes.DATE,
            allowNull: true,
            field: "processed_at",
        },
    },
    {
        sequelize,
        tableName: "webhook_events",
        timestamps: true,
        underscored: true,
        indexes: [
            {
                unique: true,
                fields: ["provider", "event_id"],
                name: "webhook_events_provider_event_unique",
            },
            {
                fields: ["reference_type", "reference_id"],
                name: "webhook_events_reference_index",
            },
        ],
    }
);

export { WebhookEvent };