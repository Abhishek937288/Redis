import express from "express";
import dotenv from "dotenv";
import dataRoute from "./routes/dataRoute.js";
import client from "./redisClient.js";
import { rateLimit } from "./middleware/rateLimiterMiddleware.js";
dotenv.config();

const app = express();
const PORT = process.env.PORT || 8080;

app.use(express.json());
app.use("/data", dataRoute);

const value = await client.get("data");
console.log("Redis value:", value);
app.listen(PORT, () => {
  console.log(`port is running on ${PORT}`);
});
