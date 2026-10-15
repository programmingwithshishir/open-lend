import "dotenv/config";
import { resetAndSeedDatabase } from "../src/db/resetAndSeed.js";
import prisma from "../src/db/prisma.js";

async function main() {
  await resetAndSeedDatabase();
}

main()
  .catch((e) => {
    console.error("[DB Seed Error]:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
