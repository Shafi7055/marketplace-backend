import "./config/env.js";
import app from "./app.js";
import { env } from "./config/env.js";
import { connectDatabase, disconnectDatabase } from "./config/db.js";

connectDatabase()
  .then(() => {
    app.listen(env.port, () => console.log(`GreenBasket API listening on ${env.port}`));
  })
  .catch(error => {
    console.error("Failed to start server:", error);
    process.exit(1);
  });

async function shutdown() {
  await disconnectDatabase();
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
