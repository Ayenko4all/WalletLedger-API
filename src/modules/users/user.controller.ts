import { NextFunction, Request, Response } from "express";

import userService from "./user.service";

class UserController {
    public show = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const profile = await userService.getUserProfile(req.userId!);

            res.status(200).json({
                success: true,
                message: "User profile retrieved successfully",
                data: profile,
            });
        } catch (error) {
            next(error);
        }
    };

    public update = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const profile = await userService.updateUserProfile(
                req.userId!,
                req.body
            );

            res.status(200).json({
                success: true,
                message: "User profile updated successfully",
                data: profile,
            });
        } catch (error) {
            next(error);
        }
    };
}

export const userController = new UserController();

export default userController;
