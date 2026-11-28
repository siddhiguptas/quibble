import { createQuibbleServer } from "./interfaces/http/server.js";

async function main(): Promise<void> {
  const container = await createQuibbleServer();
  const port = Number(process.env.PORT ?? container.config.app.port);
  const host = process.env.HOST ?? "0.0.0.0";

  await container.app.listen({ port, host });
}

main().catch((error: unknown) => {
  console.error("Fatal startup failure in quibble server:", error);
  process.exit(1);
});
