import { NextFunction, Request, Response } from "express";

import authService from "./auth.service";

class AuthController {
    public register = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const result = await authService.registerUser(req.body);

            res.status(201).json({
                success: true,
                message: "Registration successful",
                data: result,
            });
        } catch (error) {
            next(error);
        }
    };

    public login = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const result = await authService.loginUser(req.body);

            res.status(200).json({
                success: true,
                message: "Login successful",
                data: result,
            });
        } catch (error) {
            next(error);
        }
    };
}

export const authController = new AuthController();

export default authController;
