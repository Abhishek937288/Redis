# Redis Cache, Rate Limit, and Pub/Sub Demo

This project is a small Node.js/Express app that demonstrates three common Redis use cases:

- API response caching
- IP-based rate limiting
- Redis publish/subscribe messaging

Redis is expected to run locally on port `6379`. The easiest setup is to run Redis with Docker.

## Tech Stack

- Node.js with ES modules
- Express
- Redis Node client
- rate-limiter-flexible
- dotenv
- Docker Redis container

## Project Structure

```text
.
|-- app.js
|-- redisClient.js
|-- redis.js
|-- controllers/
|   `-- dataController.js
|-- middleware/
|   `-- rateLimiterMiddleware.js
|-- routes/
|   `-- dataRoute.js
|-- pub-sub/
|   |-- publisher.js
|   `-- subscriber.js
|-- package.json
|-- package-lock.json
|-- .env
`-- .gitIgnore
```

## Redis Setup with Docker

Start a Redis container:

```powershell
docker run --name redis-demo -p 6379:6379 -d redis
```

Check that Redis is running:

```powershell
docker ps
```

Test the Redis server:

```powershell
docker exec -it redis-demo redis-cli ping
```

Expected output:

```text
PONG
```

Stop Redis when finished:

```powershell
docker stop redis-demo
```

Start the same container again later:

```powershell
docker start redis-demo
```

Remove the container if you want a clean setup:

```powershell
docker rm -f redis-demo
```

## Environment Configuration

The `.env` file contains:

```env
PORT=5000
```

`app.js` reads this value with `dotenv`. If `PORT` is missing, the app falls back to `8080`.

```js
const PORT = process.env.PORT || 8080;
```

The Redis URL is currently hardcoded in both Redis client files:

```js
redis://localhost:6379
```

That works with the Docker command above because Docker maps container port `6379` to local machine port `6379`.

## Install Dependencies

```powershell
npm install
```

## Run the API Server

Because this project uses ES modules, you can run the server directly with Node:

```powershell
node app.js
```

If `.env` contains `PORT=5000`, the server will run at:

```text
http://localhost:5000
```

Note: `package.json` has a `dev` script that uses `tsx`, but `tsx` is not listed in dependencies. Either install it or use `node app.js`.

```powershell
npm install -D tsx
npm run dev
```

## API Endpoint

### GET /data

URL:

```text
http://localhost:5000/data
```

This route demonstrates both Redis caching and Redis-backed rate limiting.

Test with PowerShell:

```powershell
Invoke-RestMethod http://localhost:5000/data
```

Expected response:

```json
{
  "message": "Hello from server"
}
```

## Redis Cache Flow

The cache logic is in `controllers/dataController.js`.

```js
const cached = await client.get("data");
```

The controller first checks Redis for a key named `data`.

If the key exists, Redis returns the cached JSON string:

```js
return res.json(JSON.parse(cached));
```

If the key does not exist, the controller creates fresh data:

```js
const freshData = { message: "Hello from server" };
```

Then it stores that data in Redis:

```js
await client.set("data", JSON.stringify(freshData), {
  EX: 60,
});
```

`EX: 60` means the cache expires after 60 seconds. During those 60 seconds, requests return the Redis-cached value instead of recreating the response.

### Test the Cache

Start Redis and the API server, then call:

```powershell
Invoke-RestMethod http://localhost:5000/data
```

Check the cached value directly in Redis:

```powershell
docker exec -it redis-demo redis-cli GET data
```

Expected value:

```json
{"message":"Hello from server"}
```

Check the time left before the key expires:

```powershell
docker exec -it redis-demo redis-cli TTL data
```

You should see a number between `1` and `60`.

After 60 seconds, Redis removes the key. The next API request recreates it.

## Rate Limiting Flow

The rate limiter is defined in `middleware/rateLimiterMiddleware.js`.

```js
const limiter = new RateLimiterRedis({
  storeClient: client,
  points: 5,
  duration: 60,
});
```

Meaning:

- `storeClient: client` stores rate-limit counters in Redis.
- `points: 5` allows 5 requests.
- `duration: 60` sets the window to 60 seconds.

The middleware consumes one point per request:

```js
await limiter.consume(req.ip);
```

If the IP still has points left, the request continues:

```js
next();
```

If the IP has already used all 5 requests in the current 60-second window, the API returns:

```text
429 Too Many Requests
```

The route uses the middleware here:

```js
router.get("/", rateLimit, getData);
```

### Important Import Note

In an ES module project, local imports usually need the file extension. This line in `middleware/rateLimiterMiddleware.js`:

```js
import client from "../redisClient";
```

should be:

```js
import client from "../redisClient.js";
```

Without that change, Node may fail to start the server with an `ERR_MODULE_NOT_FOUND` error.

### Test the Rate Limit

Send more than 5 requests within 60 seconds:

```powershell
1..6 | ForEach-Object {
  try {
    Invoke-RestMethod http://localhost:5000/data
  } catch {
    $_.Exception.Response.StatusCode.value__
  }
}
```

Expected behavior:

- The first 5 requests return the JSON response.
- The 6th request returns status code `429`.

You can also inspect rate-limit keys in Redis:

```powershell
docker exec -it redis-demo redis-cli KEYS "*"
```

## Redis Pub/Sub Flow

Redis pub/sub allows one process to publish a message to a channel and another process to receive messages from that channel.

This project uses the channel:

```text
file:uploaded
```

### Redis Client for Pub/Sub

`redis.js` creates a Redis client for the publisher:

```js
const client = createClient({ url: "redis://localhost:6379" });
await client.connect();
```

`pub-sub/subscriber.js` creates its own client:

```js
const subscriber = createClient({ url: "redis://localhost:6379" });
await subscriber.connect();
```

Separate clients are required because a Redis client in subscribe mode is dedicated to subscription work.

### Subscriber

`pub-sub/subscriber.js` listens to the `file:uploaded` channel:

```js
await subscriber.subscribe("file:uploaded", (message, channel) => {
  const data = JSON.parse(message);
  console.log(`[${channel}] Received:`, data);
});
```

When a message arrives, the subscriber simulates three independent actions:

- Send an email notification
- Update a dashboard
- Log analytics

### Publisher

`pub-sub/publisher.js` creates a file upload event:

```js
const payload = JSON.stringify({
  fileId: fileData.id,
  userId: fileData.userId,
  name: fileData.name,
  uploadedAt: new Date().toISOString(),
});
```

Then it publishes the message:

```js
const receiverCount = await client.publish("file:uploaded", payload);
```

`receiverCount` is the number of active subscribers that received the message.

## Test Pub/Sub

Open two terminals.

Terminal 1:

```powershell
npm run sub
```

Expected output:

```text
Listening on file:uploaded...
```

Terminal 2:

```powershell
npm run pub
```

Expected publisher output:

```text
Message sent to 1 subscribers
```

Expected subscriber output:

```text
[file:uploaded] Received: {
  fileId: 'abc123',
  userId: 'u1',
  name: 'resume.pdf',
  uploadedAt: '...'
}
Email sent to user u1 for file resume.pdf
Dashboard updated for file abc123
Analytics logged for resume.pdf
```

If the publisher says `Message sent to 0 subscribers`, the subscriber was not running when the message was published. Redis pub/sub does not store messages for later delivery.

## File-by-File Explanation

### app.js

Main Express entry point.

- Loads environment variables with `dotenv.config()`.
- Creates the Express app.
- Adds JSON request parsing with `express.json()`.
- Mounts `dataRoute` at `/data`.
- Reads the Redis key `data` once during startup and logs it.
- Starts the HTTP server.

### redisClient.js

Shared Redis client for the API and rate limiter.

- Connects to `redis://localhost:6379`.
- Logs Redis errors.
- Uses top-level `await` to connect before exporting the client.

### controllers/dataController.js

Contains `getData`.

- Checks Redis for cached data.
- Returns cached data when available.
- Creates fresh data when the cache is empty.
- Stores fresh data in Redis with a 60-second expiration.
- Returns a 500 response if Redis or JSON parsing fails.

### routes/dataRoute.js

Defines the `/data` route.

```js
router.get("/", rateLimit, getData);
```

Because `app.js` mounts this router at `/data`, the final URL is:

```text
GET /data
```

### middleware/rateLimiterMiddleware.js

Defines Redis-backed rate limiting.

- Uses `RateLimiterRedis`.
- Allows 5 requests per IP per 60 seconds.
- Returns `429 Too Many Requests` when the limit is exceeded.

### redis.js

Redis client used by the publisher script.

This is separate from `redisClient.js` so pub/sub examples can use dedicated clients.

### pub-sub/publisher.js

Publishes a simulated file upload event to Redis channel `file:uploaded`.

### pub-sub/subscriber.js

Subscribes to Redis channel `file:uploaded` and reacts whenever a message arrives.

## Useful Redis CLI Commands

List keys:

```powershell
docker exec -it redis-demo redis-cli KEYS "*"
```

Read cached API data:

```powershell
docker exec -it redis-demo redis-cli GET data
```

Check cache TTL:

```powershell
docker exec -it redis-demo redis-cli TTL data
```

Delete cached API data:

```powershell
docker exec -it redis-demo redis-cli DEL data
```

Remove all keys from the current Redis database:

```powershell
docker exec -it redis-demo redis-cli FLUSHDB
```

## Known Improvements

- Move the Redis URL into `.env`, for example `REDIS_URL=redis://localhost:6379`.
- Fix the ESM import in `middleware/rateLimiterMiddleware.js` by adding `.js`.
- Add `tsx` as a dev dependency or change the `dev` script to use `node --watch app.js`.
- Add automated tests for cache hit, cache miss, and rate-limit behavior.
- Add a `docker-compose.yml` file if you want repeatable Redis startup with one command.
