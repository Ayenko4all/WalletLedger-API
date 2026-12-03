import { NextFunction, Request, Response } from "express";

import transferService from "./transfer.service";

class TransferController {
    public store = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const result = await transferService.createTransfer(
                req.userId!,
                req.body,
                req.header("Idempotency-Key")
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
}

export const transferController = new TransferController();

export default transferController;
