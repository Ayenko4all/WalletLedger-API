import { NextFunction, Request, Response } from "express";

import withdrawalService from "./withdrawal.service";

class WithdrawalController {
    public store = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const result = await withdrawalService.createWithdrawal(
                req.userId!,
                req.body,
                req.header("Idempotency-Key")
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
}

export const withdrawalController = new WithdrawalController();

export default withdrawalController;
