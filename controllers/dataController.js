import client from "../redisClient.js";

export async function getData(req, res) {
  try {
    const cached = await client.get("data");

    if (cached) {
      return res.json(JSON.parse(cached));
    }

    const freshData = { message: "Hello from server" };

    await client.set("data", JSON.stringify(freshData), {
      EX: 60,
    });

    return res.json(freshData);
  } catch (error) {
    console.error("Error fetching data:", error);
    return res.status(500).json({ error: "Unable to fetch data" });
  }
}
