import { Request, Response, NextFunction } from "express";
import reconciliationService from "./reconciliation.service";

class ReconciliationController {
    public store = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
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
}

export const reconciliationController = new ReconciliationController();

export default reconciliationController;