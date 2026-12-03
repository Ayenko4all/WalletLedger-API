
import { Request, Response, NextFunction } from "express";

import { createWithdrawal } from "./withdrawal.service";
import { createWithdrawalSchema } from "./withdrawal.validation";
import { AppError } from "../../shared/errors/AppError";

export const createWithdrawalRequest = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const parsed = createWithdrawalSchema.safeParse(req.body);

        if (!parsed.success) {
            throw new AppError(
                parsed.error.issues[0]?.message ?? "Invalid withdrawal details",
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

        const result = await createWithdrawal(
            req.userId!,
            parsed.data,
            idempotencyKey
        );

        res.status(result.replayed ? 200 : 202).json({
            success: true,
            message: result.replayed
                ? "Original withdrawal request returned."
                : "Withdrawal request created. Awaiting payout.",
            data: result.transaction,
        });
    } catch (error) {
        next(error);
    }
};
