import { z } from "zod";

export const createAccountSchema = z.object({
    currency: z
        .string({ error: "Currency is a required field" })
        .trim()
        .length(3, "Currency must be a 3-character code")
        .regex(/^[A-Za-z]{3}$/, "Currency must contain only letters")
        .transform((value) => value.toUpperCase()),
});

export type CreateAccountInput = z.infer<typeof createAccountSchema>;