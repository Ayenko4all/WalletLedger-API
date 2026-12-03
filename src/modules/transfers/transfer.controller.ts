
import { Request, Response, NextFunction } from "express";

import { createTransfer } from "./transfer.service";
import { createTransferSchema } from "./transfer.validation";
import { AppError } from "../../shared/errors/AppError";

export const createWalletTransfer = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const parsed = createTransferSchema.safeParse(req.body);

        if (!parsed.success) {
            throw new AppError(
                parsed.error.issues[0]?.message ?? "Invalid transfer details",
                422
            );
        }

        const idempotencyKey = req.header("Idempotency-Key");

        if (!idempotencyKey) {
            throw new AppError(
                "Idempotency-Key header is required",
                400
            );
        }

        const result = await createTransfer(
            req.userId!,
            parsed.data,
            idempotencyKey
        );

        res.status(result.replayed ? 200 : 201).json({
            success: true,
            message: result.replayed
                ? "Original transfer returned."
                : "Wallet transfer completed successfully.",
            data: result.transaction,
        });
    } catch (error) {
        next(error);
    }
};
