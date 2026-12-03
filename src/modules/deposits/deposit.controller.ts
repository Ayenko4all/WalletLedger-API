
import { Request, Response, NextFunction } from "express";

import { createDeposit } from "./deposit.service";
import { createDepositSchema } from "./deposit.validation";
import { AppError } from "../../shared/errors/AppError";

export const createDepositRequest = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const parsed = createDepositSchema.safeParse(req.body);

        if (!parsed.success) {
            throw new AppError(
                parsed.error.issues[0]?.message ?? "Invalid deposit details",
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

        const result = await createDeposit(
            req.userId!,
            parsed.data,
            idempotencyKey
        );

        res.status(result.replayed ? 200 : 202).json({
            success: true,
            message: result.replayed
                ? "Original deposit request returned."
                : "Deposit request created. Awaiting payment confirmation.",
            data: result.transaction,
            payment: result.payment,
        });
    } catch (error) {
        next(error);
    }
};
