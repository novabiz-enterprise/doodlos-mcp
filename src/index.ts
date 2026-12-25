#!/usr/bin/env node
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

import { DoodlosClient } from "./doodlos.js";
import { createDoodlosServer } from "./server.js";

async function main(): Promise<void> {
  const client = new DoodlosClient();
  const server = createDoodlosServer(client);
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error(
    `[doodlos-mcp] ready (payment mode: ${client.mode}, base: ${client.config.baseUrl}, max price: ${client.config.maxPriceUsdc} USDC)`,
  );
}

main().catch((err) => {
  console.error("[doodlos-mcp] fatal:", err instanceof Error ? err.message : err);
  process.exit(1);
});
