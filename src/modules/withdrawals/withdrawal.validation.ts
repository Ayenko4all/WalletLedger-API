import { z } from "zod";

export const createWithdrawalSchema = z.object({
    accountId: z
        .string({ error: "Account ID is a required field" })
        .uuid("Account ID must be a valid UUID"),

    amount: z
        .string({ error: "Amount is a required field" })
        .regex(/^[1-9]\d*$/, "Amount must be a positive integer in minor units"),
});

export type CreateWithdrawalInput = z.infer<
    typeof createWithdrawalSchema
>;