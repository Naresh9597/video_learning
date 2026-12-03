
require("dotenv").config();

const { ListBucketsCommand } = require("@aws-sdk/client-s3");
const s3 = require("./storage");

async function testStorage() {
  try {
    const result = await s3.send(new ListBucketsCommand({}));

    console.log("S3 connection successful!");
    console.log("Buckets:", result.Buckets);
  } catch (error) {
    console.error("S3 connection failed:", error.message);
  }
}

testStorage();
