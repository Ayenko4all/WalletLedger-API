import { Request, Response, NextFunction } from "express";

import {
    getUserTransaction,
    getUserTransactions,
} from "./transaction.service";
import {
    listTransactionsQuerySchema,
    transactionIdParamsSchema,
} from "./transaction.validation";

export const listUserTransactions = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const query = listTransactionsQuerySchema.parse(req.query);
        const result = await getUserTransactions(
            req.userId!,
            query.page,
            query.limit
        );

        return res.status(200).json({
            success: true,
            message: "Transactions retrieved successfully",
            data: result.data,
            pagination: result.pagination,
        });
    } catch (error) {
        next(error);
    }
};

export const showUserTransaction = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const { id } = transactionIdParamsSchema.parse(req.params);
        const transaction = await getUserTransaction(req.userId!, id);

        return res.status(200).json({
            success: true,
            message: "Transaction retrieved successfully",
            data: transaction,
        });
    } catch (error) {
        next(error);
    }
};