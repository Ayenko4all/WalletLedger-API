import express, { Request } from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";

import healthRoutes from "./routes/health.routes";
import authRoutes from "./modules/auth/auth.routes";
import authenticatedRoutes from "./routes/authenticated.routes";
import accountRoutes from "./modules/accounts/account.routes";
import depositRoutes from "./modules/deposits/deposit.routes";
import withdrawalRoutes from "./modules/withdrawals/withdrawal.routes";
import transferRoutes from "./modules/transfers/transfer.routes";
import webhookRoutes from "./modules/webhooks/webhook.routes";
import reconciliationRoutes from "./modules/reconciliation/reconciliation.routes";
import userRoutes from "./modules/users/user.routes";
import transactionRoutes from "./modules/transactions/transaction.routes";
import docsRoutes from "./routes/docs.routes";
import paymentCallbackRoutes from "./routes/payment-callback.routes";

import { errorMiddleware } from "./shared/middleware/error.middleware";
import { AppError } from "./shared/errors/AppError";
import { env } from "./config/environment";

const app = express();

app.use(helmet());

app.use(
    cors({
        origin:
            env.CORS_ORIGIN === "*"
                ? true
                : env.CORS_ORIGIN.split(","),
    })
);

// app.use(express.json({ limit: "1mb" }));
app.use(
    express.json({
        limit: "1mb",
        verify: (req, res, buffer) => {
            (req as Request).rawBody = Buffer.from(
                buffer
            );
        },
    })
);
app.use(express.urlencoded({ extended: true }));

app.use(
    rateLimit({
        windowMs: 15 * 60 * 1000,
        limit: 100,
        standardHeaders: "draft-8",
        legacyHeaders: false,
    })
);

// Health check
app.use("/api/health", healthRoutes);
app.use("/payment/callback", paymentCallbackRoutes);

// API documentation
app.use("/api/docs", docsRoutes);

// Authentication
app.use("/api/auth", authRoutes);

// Protected routes
app.use("/api", authenticatedRoutes);

app.use("/api/users", userRoutes);
app.use("/api/accounts", accountRoutes);
app.use("/api/transactions", transactionRoutes);
app.use("/api/deposits", depositRoutes);
app.use("/api/withdrawals", withdrawalRoutes);
app.use("/api/transfers", transferRoutes);
app.use("/webhooks", webhookRoutes);
app.use("/api/reconciliation", reconciliationRoutes);

// Unknown routes
app.use((req, res, next) => {
    next(new AppError(`Route ${req.originalUrl} not found`, 404));
});

// Error handling
app.use(errorMiddleware);

export default app;