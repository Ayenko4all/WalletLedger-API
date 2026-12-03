import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const name = process.argv[2];

if (!name || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(name)) {
    throw new Error("Provide a seeder name in kebab-case.");
}

const timestamp = new Date().toISOString().replace(/\D/g, "").slice(0, 14);
const seedersDirectory = path.resolve("src/database/seeders");
const seederPath = path.join(
    seedersDirectory,
    `${timestamp}-${name}.seeder.ts`
);

const template = `import type { QueryInterface } from "sequelize";

export async function up(queryInterface: QueryInterface): Promise<void> {
    throw new Error("Implement the seeder up operation.");
}

export async function down(queryInterface: QueryInterface): Promise<void> {
    throw new Error("Implement the seeder down operation.");
}
`;

await mkdir(seedersDirectory, { recursive: true });
await writeFile(seederPath, template, { encoding: "utf8", flag: "wx" });
console.log(`Created seeder: ${seederPath}`);
