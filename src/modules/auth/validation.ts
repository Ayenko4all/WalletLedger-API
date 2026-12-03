import { z } from "zod";

export const registerSchema = z.object({
    name: z
        .string({ error: "Name is a required field" })
        .trim()
        .min(2, "Name must be at least 2 characters")
        .max(100, "Name cannot exceed 100 characters"),

    email: z
        .string({ error: "Email is a required field" })
        .trim()
        .email("Email is invalid")
        .max(150, "Email cannot exceed 150 characters"),

    password: z
        .string({ error: "Password is a required field" })
        .min(8, "Password must be at least 8 characters")
        .max(72, "Password cannot exceed 72 characters"),
});

export const loginSchema = z.object({
    email: z
        .string({ error: "Email is a required field" })
        .trim()
        .email("Email is invalid"),

    password: z
        .string({ error: "Password is a required field" })
        .min(1, "Password is a required field"),
});

export type RegisterInput = z.infer<typeof registerSchema>;

export type LoginInput = z.infer<typeof loginSchema>;