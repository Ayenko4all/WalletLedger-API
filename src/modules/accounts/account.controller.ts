import { NextFunction, Request, Response } from "express";

import accountService from "./account.service";

class AccountController {
    public store = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const account = await accountService.createAccount(
                req.userId!,
                req.body
            );

            res.status(201).json({
                success: true,
                message: "Wallet created successfully",
                data: account,
            });
        } catch (error) {
            next(error);
        }
    };

    public index = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const accounts = await accountService.getUserAccounts(
                req.userId!
            );

            res.status(200).json({
                success: true,
                message: "Wallet accounts retrieved successfully",
                data: accounts,
            });
        } catch (error) {
            next(error);
        }
    };

    public show = async (
        req: Request<{ id: string }>,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const account = await accountService.getAccountById(
                req.userId!,
                req.params.id
            );

            res.status(200).json({
                success: true,
                message: "Wallet account retrieved successfully",
                data: account,
            });
        } catch (error) {
            next(error);
        }
    };

    public showBalance = async (
        req: Request<{ id: string }>,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const balance = await accountService.getAccountBalance(
                req.userId!,
                req.params.id
            );

            res.status(200).json({
                success: true,
                message: "Wallet balance retrieved successfully",
                data: balance,
            });
        } catch (error) {
            next(error);
        }
    };
}

export const accountController = new AccountController();

export default accountController;
