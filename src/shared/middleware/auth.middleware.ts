import {
    Request,
    Response,
    NextFunction,
} from "express";

import jwt from "jsonwebtoken";
import { env } from "../../config/environment";
import { AppError } from "../errors/AppError";

interface JwtPayload {
    sub: string;
}

export const authenticate = (
    req: Request,
    res: Response,
    next: NextFunction
): void => {
    try {
        const authorization = req.headers.authorization;

        if (!authorization || !authorization.startsWith("Bearer ")) {
            throw new AppError("Authentication required", 401);
        }

        const token = authorization.split(" ")[1];

        if (!token) {
            throw new AppError("Authentication required", 401);
        }

        const decoded = jwt.verify(
            token,
            env.JWT_SECRET
        ) as jwt.JwtPayload;

        if (typeof decoded.sub !== "string") {
            throw new AppError("Invalid token", 401);
        }

        req.userId = decoded.sub;

        next();
    } catch (error) {
        if (error instanceof AppError) {
            next(error);
            return;
        }

        if (
            error instanceof jwt.TokenExpiredError ||
            error instanceof jwt.JsonWebTokenError
        ) {
            next(new AppError("Invalid or expired token", 401));
            return;
        }

        next(error);
    }
};