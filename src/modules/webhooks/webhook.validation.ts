import { z } from "zod";

export const normalizedWebhookPayloadSchema = z.object({
    id: z.string().nullable(),
    type: z.string().min(1),
    reference: z.string().nullable(),
    status: z.enum(["SUCCESSFUL", "FAILED", "PENDING", "IGNORED"]),
    providerReference: z.string().nullable(),
    amount: z.string().regex(/^\d+$/).nullable(),
    currency: z.string().nullable(),
});

export type NormalizedWebhookPayload = z.infer<
    typeof normalizedWebhookPayloadSchema
>;

export const paystackWebhookPayloadSchema = z.object({
    event: z.string().min(1),
    data: z.object({
        id: z.union([z.string(), z.number()]).optional(),
        reference: z.string().optional(),
        status: z.string().optional(),
        amount: z.union([z.string(), z.number()]).optional(),
        currency: z.string().optional(),
    }).passthrough(),
}).passthrough();

export const genericWebhookPayloadSchema = z.object({
    id: z.string().min(1).nullable().optional(),
    type: z.string().min(1),
    reference: z.string().min(1).nullable().optional(),
    status: z.string().min(1),
    amount: z.string().regex(/^\d+$/).optional(),
    currency: z.string().length(3).optional(),
}).passthrough();