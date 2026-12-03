import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const name = process.argv[2];

if (!name || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(name)) {
    throw new Error("Provide a migration name in kebab-case.");
}

const timestamp = new Date().toISOString().replace(/\D/g, "").slice(0, 14);
const migrationsDirectory = path.resolve("src/database/migrations");
const migrationPath = path.join(
    migrationsDirectory,
    `${timestamp}-${name}.ts`
);

const template = `import type { QueryInterface } from "sequelize";

export async function up(queryInterface: QueryInterface): Promise<void> {
    throw new Error("Implement the migration up operation.");
}

export async function down(queryInterface: QueryInterface): Promise<void> {
    throw new Error("Implement the migration down operation.");
}
`;

await mkdir(migrationsDirectory, { recursive: true });
await writeFile(migrationPath, template, { encoding: "utf8", flag: "wx" });
console.log(`Created migration: ${migrationPath}`);
