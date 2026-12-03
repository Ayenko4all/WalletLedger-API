import { Request, Response, NextFunction } from "express";

import {
    getUserProfile,
    updateUserProfile,
} from "./user.service";
import { updateUserProfileSchema } from "./user.validation";

export const showUserProfile = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const profile = await getUserProfile(req.userId!);

        return res.status(200).json({
            success: true,
            message: "User profile retrieved successfully",
            data: profile,
        });
    } catch (error) {
        next(error);
    }
};

export const editUserProfile = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const input = updateUserProfileSchema.parse(req.body);
        const profile = await updateUserProfile(req.userId!, input);

        return res.status(200).json({
            success: true,
            message: "User profile updated successfully",
            data: profile,
        });
    } catch (error) {
        next(error);
    }
};