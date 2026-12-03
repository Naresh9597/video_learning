
const {
  PutObjectCommand,
  HeadObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand
} = require("@aws-sdk/client-s3");

const {
  getSignedUrl,
} = require("@aws-sdk/s3-request-presigner");

const s3 = require("../config/storage");
const { createWriteStream } = require("fs");
const fs = require("fs/promises");
const path = require("path");
const { createReadStream } = require('fs');
const { pipeline } = require("stream/promises");


async function generateUploadUrl({
  objectKey,
  contentType,
}) {
  const command = new PutObjectCommand({
    Bucket: process.env.S3_BUCKET,
    Key: objectKey,
    ContentType: contentType,
  });

  return getSignedUrl(s3, command, {
    expiresIn: 300,
  });
}

async function verifyUploadedObject({ objectKey }) {
  try {
    const result = await s3.send(
      new HeadObjectCommand({
        Bucket: process.env.S3_BUCKET,
        Key: objectKey,
      })
    );

    return {
      exists: true,
      contentType: result.ContentType,
      contentLength: result.ContentLength,
    };
  } catch (error) {
    if (error.$metadata?.httpStatusCode === 404) {
      return {
        exists: false,
        contentType: null,
        contentLength: null,
      };
    }

    throw error; // Handle other errors in the caller
  }
}

async function generateDownloadUrl({ objectKey }) {
  const command = new GetObjectCommand({
    Bucket: process.env.S3_BUCKET,
    Key: objectKey,
  });

  return getSignedUrl(s3, command, {
    expiresIn: 300,
  });
}


async function downloadVideoFromS3({
  objectKey,
  destinationPath,
}) {
  const command = new GetObjectCommand({
    Bucket: process.env.S3_BUCKET,
    Key: objectKey,
  });

  const response = await s3.send(command);

  try {
    await fs.mkdir(path.dirname(destinationPath), {
      recursive: true,
    });

    await pipeline(
      response.Body,
      createWriteStream(destinationPath)
    );

    return {
      filePath: destinationPath,
      contentType: response.ContentType,
      contentLength: response.ContentLength,
    };
  } catch (error) {
    await fs.rm(destinationPath, { force: true });
    throw error;
  }
}

// async function uploadFileToS3({
//   filePath,
//   objectKey,
//   contentType,
// }) {
//   const fileStats = await fs.stat(filePath);

//   const command = new PutObjectCommand({
//     Bucket: process.env.S3_BUCKET,
//     Key: objectKey,
//     Body: createReadStream(filePath),
//     ContentType: contentType,
//     ContentLength: fileStats.size,
//   });

//   await s3.send(command);

//   return {
//     objectKey,
//     contentLength: fileStats.size,
//   };
// }


//streaming changed into buffer that is direct file download

async function uploadFileToS3({
  filePath,
  objectKey,
  contentType,
}) {
  const fileBuffer = await fs.readFile(filePath);

  const command = new PutObjectCommand({
    Bucket: process.env.S3_BUCKET,
    Key: objectKey,
    Body: fileBuffer,
    ContentType: contentType,
    ContentLength: fileBuffer.length,
  });

  await s3.send(command);

  return {
    objectKey,
    contentLength: fileBuffer.length,
  };
}

async function deleteObjectFromS3({ objectKey }) {
  const command = new DeleteObjectCommand({
    Bucket: process.env.S3_BUCKET,
    Key: objectKey,
  });

  await s3.send(command);

  return { objectKey, deleted: true };
}

module.exports = {
  generateUploadUrl,
  verifyUploadedObject,
  generateDownloadUrl,downloadVideoFromS3,uploadFileToS3,deleteObjectFromS3
};
