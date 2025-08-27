import { Server } from "./server";

const PORT = parseInt(process.env.PORT || "3000", 10);

const server = new Server();

process.on("SIGINT", async () => {
  await server.shutdown();
  process.exit(0);
});

process.on("SIGTERM", async () => {
  await server.shutdown();
  process.exit(0);
});

server.start(PORT);
