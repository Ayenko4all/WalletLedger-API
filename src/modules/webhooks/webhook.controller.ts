import { Request, Response, NextFunction } from "express";
import webhookService from "./webhook.service";
import { AppError } from "../../shared/errors/AppError";
import { env } from "../../config/environment";
import { logger } from "../../config/logger";

const sensitivePayloadField =
    /authorization|secret|token|password|signature|card|cvc|cvv|email|phone|address|billing|shipping|customer/i;

const sanitizeWebhookPayload = (payload: unknown): unknown => {
    if (Array.isArray(payload)) {
        return payload.map(sanitizeWebhookPayload);
    }

    if (typeof payload !== "object" || payload === null) {
        return payload;
    }

    return Object.fromEntries(
        Object.entries(payload).map(([key, value]) => [
            key,
            sensitivePayloadField.test(key)
                ? "[REDACTED]"
                : sanitizeWebhookPayload(value),
        ])
    );
};

class WebhookController {
    public store = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        const routeProvider = req.params.provider;
        const provider = (
            typeof routeProvider === "string"
                ? routeProvider
                : env.webhookProviderName
        ).toLowerCase();

        logger.info("Incoming webhook request", {
            provider,
            method: req.method,
            path: req.path,
            contentLength: req.get("content-length"),
            payload: sanitizeWebhookPayload(req.body),
        });

        try {
            let signature: string | undefined;

            if (provider === "stripe") {
                signature = req.header("Stripe-Signature");
            } else if (provider === "paystack") {
                signature = req.header("X-Paystack-Signature");
            } else if (provider === "generic") {
                signature = req.header("X-Webhook-Signature");
            } else {
                throw new AppError("Unsupported webhook provider.", 400);
            }

            if (!signature) {
                throw new AppError(
                    "Webhook signature header is required.",
                    401
                );
            }

            const rawBody = req.rawBody;

            if (!rawBody) {
                throw new AppError(
                    "Raw webhook payload is unavailable.",
                    400
                );
            }

            const result = await webhookService.receiveWebhook({
                provider,
                signature,
                rawBody,
                payload: req.body,
            });

            res.status(202).json({
                success: true,
                message: "Webhook received and queued for processing.",
                data: result,
            });
        } catch (error) {
            next(error);
        }
    };
}

export const webhookController = new WebhookController();

export default webhookController;