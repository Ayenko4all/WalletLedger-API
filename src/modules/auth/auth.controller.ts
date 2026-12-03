import { Request, Response, NextFunction } from "express";

import {
    registerUser,
    loginUser,
} from "./auth.service";

import {
    registerSchema,
    loginSchema,
} from "./validation";

export const register = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const data = registerSchema.parse(req.body);

        const result = await registerUser(data);

        res.status(201).json({
            success: true,
            message: "Registration successful",
            data: result,
        });
    } catch (error) {
        next(error);
    }
};

export const login = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const data = loginSchema.parse(req.body);

        const result = await loginUser(data);

        res.status(200).json({
            success: true,
            message: "Login successful",
            data: result,
        });
    } catch (error) {
        next(error);
    }
};