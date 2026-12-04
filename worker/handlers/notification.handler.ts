import { z } from "zod";

import notificationService from "../../src/modules/notifications/notification.service";
import { registerJobHandler } from "../job.registry";

const notificationSchema = z
    .object({
        recipient: z.string().email(),
    })
    .passthrough();

const transactionNotificationSchema = notificationSchema.extend({
    recipientName: z.string(),
    transactionType: z.enum([
        "DEPOSIT",
        "WITHDRAWAL",
        "TRANSFER",
        "REVERSAL",
    ]),
    reference: z.string(),
    amount: z.string(),
    currency: z.string(),
    status: z.enum(["SUCCESSFUL", "FAILED"]),
});

registerJobHandler(
    "notification.transaction-status",
    (payload) => transactionNotificationSchema.parse(payload),
    async (notification) => {
        await notificationService.sendTransactionNotification(notification);
    }
);

registerJobHandler(
    "notification.welcome",
    (payload) => notificationSchema.parse(payload),
    async (notification) => {
        await notificationService.sendWelcomeNotification(notification);
    }
);
