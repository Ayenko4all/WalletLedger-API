import {
    Request,
    Response,
    NextFunction,
} from "express";

import {
    UniqueConstraintError,
    ValidationError,
} from "sequelize";

import { ZodError } from "zod";
import { AppError } from "../errors/AppError";
import { logger } from "../../config/logger";

export const errorMiddleware = (
    error: Error,
    req: Request,
    res: Response,
    next: NextFunction
): void => {
    let statusCode = 500;
    let message = "Internal server error";

    if (error instanceof AppError) {
        statusCode = error.statusCode;
        message = error.message;
    } else if (error instanceof ZodError) {
        statusCode = 400;
        message = error.issues[0]?.message || "Validation error";
    } else if (error instanceof UniqueConstraintError) {
        statusCode = 409;
        message = "A record with this value already exists";
    } else if (error instanceof ValidationError) {
        statusCode = 400;
        message = error.errors[0]?.message || "Validation error";
    }

    const logContext = {
        method: req.method,
        path: req.path,
        statusCode,
    };

    if (statusCode >= 500) {
        logger.error("Request failed", {
            ...logContext,
            error,
        });
    } else {
        logger.warn("Request rejected", {
            ...logContext,
            message,
        });
    }

    res.status(statusCode).json({
        success: false,
        message,
    });
};