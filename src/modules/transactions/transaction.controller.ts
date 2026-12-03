import { NextFunction, Request, Response } from "express";

import transactionService from "./transaction.service";

class TransactionController {
    public index = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const result = await transactionService.getUserTransactions(
                req.userId!,
                req.query
            );

            res.status(200).json({
                success: true,
                message: "Transactions retrieved successfully",
                data: result.data,
                pagination: result.pagination,
            });
        } catch (error) {
            next(error);
        }
    };

    public show = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const transaction = await transactionService.getUserTransaction(
                req.userId!,
                req.params
            );

            res.status(200).json({
                success: true,
                message: "Transaction retrieved successfully",
                data: transaction,
            });
        } catch (error) {
            next(error);
        }
    };
}

export const transactionController = new TransactionController();

export default transactionController;
