const { randomUUID } = require("crypto");
const videosRepository = require("../repositories/videos.repository");
const storageService = require("./storage.service");
const pool = require("../config/database");
const logger = require("../config/logger");

async function createVideo({
  courseId,
  originalFilename,
  contentType,
  fileSizeBytes,
}) {
  const videoId = randomUUID();

  const objectKey = `videos/${courseId}/${videoId}`;

  await videosRepository.createVideo({
    id: videoId,
    courseId,
    objectKey,
    originalFilename,
    contentType,
    fileSizeBytes,
  });

  return {
    id: videoId,
    courseId,
    originalFilename,
    contentType,
    fileSizeBytes,
    uploadStatus: "PENDING",
    processingStatus: "PENDING",
  };
}

function createError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

async function createVideoUploadUrl({ videoId, courseId }) {
  const video = await videosRepository.findVideoByIdAndCourseId(
    videoId,
    courseId
  );

  if (!video) {
    throw createError("Video not found", 404);
  }

  if (video.upload_status === "UPLOADED") {
    throw createError("Video is already uploaded", 409);
  }

  const uploadUrl = await storageService.generateUploadUrl({
    objectKey: video.object_key,
    contentType: video.content_type,
  });

  return {
    uploadUrl,
    objectKey: video.object_key,
    expiresIn: 300,
    method: "PUT",
    headers: {
      "Content-Type": video.content_type,
    },
  };
}

async function completeVideoUpload({ videoId, courseId }) {
  const video = await videosRepository.findVideoByIdAndCourseId(
    videoId,
    courseId
  );

  if (!video) {
    throw createError("Video not found", 404);
  }

  if (video.upload_status === "UPLOADED") {
    return {
      videoId: video.id,
      uploadStatus: "UPLOADED",
    };
  }

  const object = await storageService.verifyUploadedObject({
    objectKey: video.object_key,
  });

  if (!object.exists) {
    throw createError("Uploaded video not found in storage", 404);
  }

  logger.debug(
    {
      videoId,
      actualContentType: object.contentType,
      expectedContentType: video.content_type,
      actualContentLength: object.contentLength,
      expectedFileSize: video.file_size_bytes,
    },
    "Verifying uploaded video metadata"
  );

  if (object.contentType !== video.content_type) {
    throw createError("Uploaded content type does not match", 400);
  }

  if (Number(object.contentLength) !== Number(video.file_size_bytes)) {
    throw createError("Uploaded file size does not match", 400);
  }

  const connection = await pool.getConnection();
  let transactionStarted = false;

  try {
    await connection.beginTransaction();
    transactionStarted = true;

    await videosRepository.markVideoUploadedAndCreateOutbox({
      connection,
      videoId,
      courseId,
      eventId: randomUUID(),
      payload: {
        videoId: video.id,
        courseId: video.course_id,
        objectKey: video.object_key,
        traceId: randomUUID(),
      },
    });

    await connection.commit();
    transactionStarted = false;
  } catch (error) {
    if (transactionStarted) {
      await connection.rollback();
    }

    throw error;
  } finally {
    connection.release();
  }

  return {
    videoId: video.id,
    uploadStatus: "UPLOADED",
  };
}

async function createVideoDownloadUrl({ videoId, courseId }) {
  const video = await videosRepository.findVideoByIdAndCourseId(
    videoId,
    courseId
  );

  if (!video) {
    throw createError("Video not found", 404);
  }

  if (video.upload_status !== "UPLOADED") {
    throw createError("Video is not available yet", 409);
  }

  const downloadUrl = await storageService.generateDownloadUrl({
    objectKey: video.object_key,
  });

  return {
    videoId: video.id,
    downloadUrl,
    expiresIn: 300,
  };
}

module.exports = {
  createVideo,
  completeVideoUpload,
  createVideoUploadUrl,
  createVideoDownloadUrl,
};