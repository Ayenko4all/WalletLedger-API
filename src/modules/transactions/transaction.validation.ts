import { z } from "zod";

export const listTransactionsQuerySchema = z.object({
    page: z.coerce.number().int().min(1).max(2147483647).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const transactionIdParamsSchema = z.object({
    id: z.string().uuid("Transaction ID is invalid"),
});

export type ListTransactionsQuery = z.infer<
    typeof listTransactionsQuerySchema
>;
