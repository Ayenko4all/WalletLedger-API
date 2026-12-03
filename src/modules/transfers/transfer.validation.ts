import { z } from "zod";

export const createTransferSchema = z.object({
    fromAccountId: z
        .string({ error: "Sender account ID is a required field" })
        .uuid("Sender account ID must be a valid UUID"),

    toAccountId: z
        .string({ error: "Receiver account ID is a required field" })
        .uuid("Receiver account ID must be a valid UUID"),

    amount: z
        .string({ error: "Amount is a required field" })
        .regex(/^[1-9]\d*$/, "Amount must be a positive integer in minor units"),
}).refine(
    (data) => data.fromAccountId !== data.toAccountId,
    {
        message: "Sender and receiver accounts must be different",
        path: ["toAccountId"],
    }
);

export type CreateTransferInput = z.infer<typeof createTransferSchema>;