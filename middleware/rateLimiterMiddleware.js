import { RateLimiterRedis } from "rate-limiter-flexible";
import client from "../redisClient";

// with rate-limiter-flexible  package we dont need to add the manual code for rate limiting
const limiter = new RateLimiterRedis({
  storeClient: client,
  points: 5, // allowed requests within duration
  duration: 60, // seconds
});

// 5 request allowed in 60 sec per ip
export const rateLimit = async (req, res, next) => {
  try {
    await limiter.consume(req.ip);
    next();
  } catch {
    res.status(429).send("Too many requests");
  }
};
