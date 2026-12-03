
require("dotenv").config();

// const {
//   HeadObjectCommand,
// } = require("@aws-sdk/client-s3");

// const s3 = require("./storage");

// async function verifyObject() {
//   try {
//     const result = await s3.send(
//       new HeadObjectCommand({
//         Bucket: process.env.S3_BUCKET,
//         Key: "vides/test-video.mp4",
//       })
//     );

//     console.log("Video exists in object storage!");
//     console.log("Content type:", result.ContentType);
//     console.log("File size:", result.ContentLength, "bytes");
//   } catch (error) {
//   console.error("Verification failed");
//   console.error("Name:", error.name);
//   console.error("Message:", error.message);
//   console.error("Code:", error.Code);
//   console.error("HTTP status:", error.$metadata?.httpStatusCode);
//   console.error("Request ID:", error.$metadata?.requestId);
//   }
// }

// verifyObject();


const path = require("path");

const storageService = require("../services/storage.service");

async function main() {
  // Replace this with the actual object_key from MySQL.
  const objectKey = "videos/4657ec0c-5210-44e8-bd6e-51e2e616dcd8/1d2ebeee-cfa8-42eb-87e8-288acdda85db";

  const destinationPath = path.join(
    process.cwd(),
    "tmp",
    "downloaded-video.mp4"
  );

  const result = await storageService.downloadVideoFromS3({
    objectKey,
    destinationPath,
  });

  console.log("S3 download successful:");
  console.log(result);
}

main().catch((error) => {
  console.error("S3 download failed:");

  console.dir(error, {
    depth: 5,
  });

  console.error("Error name:", error.name);
  console.error("Error message:", error.message);
  console.error("Error code:", error.Code);
  console.error("Error cause:", error.cause);
  console.error("Stack:", error.stack);
});

