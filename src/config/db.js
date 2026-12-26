import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { env } from "./env.js";
import { seedDatabase } from "../../seed.js";

let mongoServer = null;

export async function connectDatabase() {
  if (env.mongoUri) {
    return mongoose.connect(env.mongoUri);
  }
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  await seedDatabase();
}

export async function disconnectDatabase() {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
    mongoServer = null;
  }
}

export function isDatabaseConnected() {
  return mongoose.connection.readyState === 1;
}
