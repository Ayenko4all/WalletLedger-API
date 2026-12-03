import { AppError } from "../../shared/errors/AppError";

export const getIdempotencyKey = (
    req: import("express").Request
): string => {
    const key = req.header("Idempotency-Key");

    if (!key || key.trim().length === 0) {
        throw new AppError(
            "Idempotency-Key header is required.",
            400
        );
    }

    if (key.length > 255) {
        throw new AppError(
            "Idempotency-Key must not exceed 255 characters.",
            400
        );
    }

    return key.trim();
};