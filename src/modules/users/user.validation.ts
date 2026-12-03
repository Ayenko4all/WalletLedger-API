import { z } from "zod";

export const updateUserProfileSchema = z
    .object({
        name: z
            .string()
            .trim()
            .min(2, "Name must be at least 2 characters")
            .max(100, "Name cannot exceed 100 characters")
            .optional(),
        email: z
            .string()
            .trim()
            .email("Email is invalid")
            .max(150, "Email cannot exceed 150 characters")
            .transform((value) => value.toLowerCase())
            .optional(),
    })
    .strict()
    .refine((value) => Object.keys(value).length > 0, {
        message: "At least one profile field must be provided",
    });

export type UpdateUserProfileInput = z.infer<
    typeof updateUserProfileSchema
>;
