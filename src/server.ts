import app from "./app";
import sequelize from "./config/database";
import { env } from "./config/environment";
import { logger } from "./config/logger";
import {
    startJobWorker,
    stopJobWorker,
} from "../worker";

// Register model associations
import "./models";

const startServer = async (): Promise<void> => {
    try {
        await sequelize.authenticate();

        logger.info("PostgreSQL connection established successfully.");
        await startJobWorker();

        const server = app.listen(env.PORT, () => {
            logger.info("Wallet API started", {
                port: env.PORT,
                environment: env.NODE_ENV,
                healthUrl: `http://localhost:${env.PORT}/api/health`,
            });
        });

        const shutdown = async (signal: string): Promise<void> => {
            logger.info("Application shutdown started", { signal });

            await stopJobWorker();

            server.close(async () => {
                try {
                    await sequelize.close();

                    logger.info("Database connection closed.");

                    process.exit(0);
                } catch (error) {
                    logger.error("Application shutdown failed", { error });
                    process.exit(1);
                }
            });
        };

        process.on("SIGINT", () => void shutdown("SIGINT"));
        process.on("SIGTERM", () => void shutdown("SIGTERM"));

    } catch (error) {
        logger.error("Unable to start Wallet API", { error });
        process.exit(1);
    }
};

void startServer();