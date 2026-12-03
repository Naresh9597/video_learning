const videoService = require("../services/videos.service");

const allowedVideoTypes = [
  "video/mp4",
  "video/webm",
  "video/quicktime",
];

const MAX_FILE_SIZE = 500 * 1024 * 1024;

async function createVideo(req, res, next) {
  try {
    const { courseId } = req.params;

    const {
      originalFilename,
      contentType,
      fileSizeBytes,
    } = req.body;

    // Validate filename
    if (
      typeof originalFilename !== "string" ||
      originalFilename.trim().length === 0 ||
      originalFilename.length > 255
    ) {
      return res.status(400).json({
        message: "Invalid originalFilename",
      });
    }

    // Validate content type
    if (
      typeof contentType !== "string" ||
      !allowedVideoTypes.includes(contentType)
    ) {
      return res.status(400).json({
        message: "Unsupported video content type",
      });
    }

    // Validate file size
    if (
      !Number.isSafeInteger(fileSizeBytes) ||
      fileSizeBytes <= 0 ||
      fileSizeBytes > MAX_FILE_SIZE
    ) {
      return res.status(400).json({
        message: "Invalid file size",
      });
    }

    const video = await videoService.createVideo({
      courseId,
      originalFilename: originalFilename.trim(),
      contentType,
      fileSizeBytes,
    });

    return res.status(201).json({
      message: "Video metadata created",
      data: video,
    });
  } catch (error) {
    next(error);
  }
}

async function generateUploadUrl(req, res) {
  const result = await videoService.createVideoUploadUrl({
    courseId: req.params.courseId,
    videoId: req.params.videoId,
  });

  res.status(200).json({
    success: true,
    data: result,
  });
}

async function generateDownloadUrl(req, res) {
  const result = await videoService.createVideoDownloadUrl({
    courseId: req.params.courseId,
    videoId: req.params.videoId,
  });

  res.status(200).json({
    success: true,
    data: result,
  });
}

async function completeUpload(req, res) {
  const result = await videoService.completeVideoUpload({
    courseId: req.params.courseId,
    videoId: req.params.videoId,
  });

  res.status(200).json({
    success: true,
    data: result,
  });
}


module.exports = {
  createVideo,completeUpload,generateUploadUrl,generateDownloadUrl
};