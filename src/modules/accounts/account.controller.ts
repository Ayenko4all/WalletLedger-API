import { Request, Response, NextFunction } from "express";
import {
    createAccountSchema,
} from "./account.validation";

import {
    createAccount,
    getUserAccounts,
    getAccountById,
    getAccountBalance,
} from "./account.service";

export const createWallet = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const input = createAccountSchema.parse(req.body);

        const account = await createAccount(req.userId!, input);

        return res.status(201).json({
            success: true,
            message: "Wallet created successfully",
            data: account,
        });
    } catch (error) {
        next(error);
    }
};

export const listWallets = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const accounts = await getUserAccounts(req.userId!);

        return res.status(200).json({
            success: true,
            message: "Wallet accounts retrieved successfully",
            data: accounts,
        });
    } catch (error) {
        next(error);
    }
};

export const showWallet = async (
    req: Request<{ id: string }>,
    res: Response,
    next: NextFunction
) => {
    try {
        const account = await getAccountById(
            req.userId!,
            req.params.id
        );

        return res.status(200).json({
            success: true,
            message: "Wallet account retrieved successfully",
            data: account,
        });
    } catch (error) {
        next(error);
    }
};

export const showWalletBalance = async (
    req: Request<{ id: string }>,
    res: Response,
    next: NextFunction
) => {
    try {
        const balance = await getAccountBalance(
            req.userId!,
            req.params.id
        );

        return res.status(200).json({
            success: true,
            message: "Wallet balance retrieved successfully",
            data: balance,
        });
    } catch (error) {
        next(error);
    }
};