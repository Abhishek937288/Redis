import { createClient } from "redis";

// separate Redis clients for pub and sub. This is a Redis rule — a client in subscribe mode can't do anything else
const client = createClient({ url: "redis://localhost:6379" });
client.on("error", (err) => console.error("Redis error:", err));
await client.connect();

export default client;
