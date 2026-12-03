
import { Request, Response, NextFunction } from "express";

import depositService from "./deposit.service";

class DepositController {
    public async store(
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> {
        try {
            const idempotencyKey = req.header("Idempotency-Key");

            const result = await depositService.createDeposit(
                req.userId!,
                req.body,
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
    }
}

export const depositController = new DepositController();

export default depositController;
