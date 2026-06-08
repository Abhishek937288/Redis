import { createClient } from "redis";

// MUST be a separate client — subscriber mode is exclusive
const subscriber = createClient({ url: "redis://localhost:6379" });
subscriber.on("error", (err) => console.error("Subscriber error:", err));
await subscriber.connect();

// Subscribe to a channel
await subscriber.subscribe("file:uploaded", (message, channel) => {
  const data = JSON.parse(message);
  console.log(`[${channel}] Received:`, data);

  // Each service does its own thing independently
  sendEmailNotification(data);
  updateDashboard(data);
  logAnalytics(data);
});

console.log("Listening on file:uploaded...");

function sendEmailNotification(data) {
  console.log(` Email sent to user ${data.userId} for file ${data.name}`);
}
function updateDashboard(data) {
  console.log(` Dashboard updated for file ${data.fileId}`);
}
function logAnalytics(data) {
  console.log(` Analytics logged for ${data.name}`);
}
