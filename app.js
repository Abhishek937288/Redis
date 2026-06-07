import express from "express";
import client from "./redisClient";
import dotenv from "dotenv";
dotenv.config();

const app = express();
const PORT = process.env.PORT || 8080;
app.use(express.json());

app.get("/data", async (req, res) => {
  // to get the data from the redis
  const cached = await client.get("data");

  if (cached) {
    return res.json(JSON.parse(cached));
  }

  // Simulate DB/API call
  // to add/replace data in redis from getting api call (through axios or fetch)
  const freshData = { message: "Hello from server" };

  // expiry of data
  await client.set("data", JSON.stringify(freshData), {
    EX: 60,
  });

  res.json(freshData);
});

const value = await client.get("data");
console.log("Redis value:", value);
app.listen(PORT, () => {
  console.log(`port is running on ${PORT}`);
});
