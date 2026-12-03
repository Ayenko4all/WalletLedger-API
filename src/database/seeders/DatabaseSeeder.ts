import type { QueryInterface } from "sequelize";
import sequelize from "../../config/database";
import { logger } from "../../config/logger";
import { up as seedSystemAccounts } from "./system-accounts.seeder";

type Seeder = {
    name: string;
    up(queryInterface: QueryInterface): Promise<void>;
};

const seeders: Seeder[] = [
    {
        name: "system-accounts",
        up: seedSystemAccounts,
    },
];

const run = async (): Promise<void> => {
    try {
        await sequelize.authenticate();

        const queryInterface = sequelize.getQueryInterface();

        for (const seeder of seeders) {
            logger.info("Running seeder", { seeder: seeder.name });
            await seeder.up(queryInterface);
        }

        logger.info("All registered seeders completed.");
    } finally {
        await sequelize.close();
    }
};

void run().catch((error: unknown) => {
    logger.error("Database seeding failed", { error });
    process.exitCode = 1;
});
