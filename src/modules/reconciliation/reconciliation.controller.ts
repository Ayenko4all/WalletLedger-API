import { Request, Response, NextFunction } from "express";
import reconciliationService from "./reconciliation.service";

export const handleReconciliation = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const job = await reconciliationService.queueReconciliation();

        res.status(202).json({
            success: true,
            message: "Reconciliation queued.",
            data: {
                jobId: job.id,
                queue: "reconciliation",
                status: "PENDING",
            },
        });
    } catch (error) {
        next(error);
    }
};