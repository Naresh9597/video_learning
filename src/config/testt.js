
require("dotenv").config();

const {
  generateUploadUrl,
} = require("../services/storage.service");

async function testPresignedUrl() {
  try {
    const url = await generateUploadUrl({
      objectKey: "videos/test-video.mp4",
      contentType: "video/mp4",
    });

    console.log("Presigned URL generated:");
    console.log(url);
  } catch (error) {
    console.error("Failed:", error.message);
  }
}

testPresignedUrl();
