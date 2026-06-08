import client from "../redis.js";

// Publish an event to a channel
async function publishFileUploaded(fileData) {
  const payload = JSON.stringify({
    fileId: fileData.id,
    userId: fileData.userId,
    name: fileData.name,
    uploadedAt: new Date().toISOString(),
  });

  // receiverCount = how many subscribers received this message
  const receiverCount = await client.publish("file:uploaded", payload);
  console.log(`Message sent to ${receiverCount} subscribers`);
}

// Simulate a file upload
await publishFileUploaded({ id: "abc123", userId: "u1", name: "resume.pdf" });
