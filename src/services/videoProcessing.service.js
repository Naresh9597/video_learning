

const fs = require('fs/promises');
const os = require('os');
const path = require('path');

const {
  beginVideoProcessing,
  markVideoReady,
  markVideoFailed,
} = require('../repositories/videoProcessing.repository');

const storageService = require('./storage.service');
const { extractMetadata } = require('./videoMetadata.service');
const { validateVideo } = require('./videoValidation.service');
const { transcodeVideo } = require('./videoTranscoding.service');
const { generateThumbnail } = require('./videoThumbnail.service');

const logger = require('../config/logger');

const CONSUMER_NAME = 'video-worker-group';

async function processVideoUploadedEvent(eventId, event) {
  const uploadedObjects = [];

  const result = await beginVideoProcessing({
    eventId,
    consumerName: CONSUMER_NAME,
    videoId: event.videoId,
  });

  if (!result.shouldProcess) {
    logger.info(
      {
        eventId,
        videoId: event.videoId,
        reason: result.reason,
      },
      'Skipping video processing'
    );

    return { status: "skipped" };
  }

  const workDir = await fs.mkdtemp(
    path.join(os.tmpdir(), `video-${event.videoId}-`)
  );

  const inputPath = path.join(workDir, 'original');
  const outputPath = path.join(workDir, 'video.mp4');
  const thumbnailPath = path.join(workDir, 'thumbnail.jpg');

  try {
    const testFailureMode =
      process.env.VIDEO_WORKER_TEST_FAILURE;

    const retryCount = Number(event.retryCount) || 0;

    if (
      testFailureMode === 'always' ||
      (testFailureMode === 'first' && retryCount === 0)
    ) {
      throw new Error('TEST: simulated video processing failure');
    }

    if (!event.objectKey) {
      throw new Error('Missing original video objectKey');
    }

    logger.info(
      { eventId, videoId: event.videoId },
      'Downloading original video'
    );

    await storageService.downloadVideoFromS3({
      objectKey: event.objectKey,
      destinationPath: inputPath,
    });

    logger.info(
      { eventId, videoId: event.videoId },
      'Extracting video metadata'
    );

    const rawMetadata = await extractMetadata(inputPath);
    const metadata = validateVideo(rawMetadata);

    if (!metadata.valid) {
      throw new Error('Video validation failed');
    }

    logger.info(
      { eventId, videoId: event.videoId },
      'Transcoding video'
    );

    await transcodeVideo(inputPath, outputPath);

    logger.info(
      { eventId, videoId: event.videoId },
      'Generating video thumbnail'
    );

    await generateThumbnail(outputPath, thumbnailPath);

    const processedObjectKey =
      `processed/videos/${event.videoId}`;

    const thumbnailObjectKey =
      `processed/thumbnail/${event.videoId}`;

    logger.info(
      { eventId, videoId: event.videoId },
      'Uploading processed video and thumbnail'
    );

    await storageService.uploadFileToS3({
      filePath: outputPath,
      objectKey: processedObjectKey,
      contentType: 'video/mp4',
    });

    uploadedObjects.push(processedObjectKey);

    await storageService.uploadFileToS3({
      filePath: thumbnailPath,
      objectKey: thumbnailObjectKey,
      contentType: 'image/jpeg',
    });

    uploadedObjects.push(thumbnailObjectKey);

    await markVideoReady({
      eventId,
      consumerName: CONSUMER_NAME,
      videoId: event.videoId,
      metadata,
      processedObjectKey,
      thumbnailObjectKey,
    });

    logger.info(
      {
        eventId,
        videoId: event.videoId,
      },
      'Video processing completed successfully'
    );
    return { status: "success" };
  } catch (error) {
    logger.error(
      {
        err: error,
        eventId,
        videoId: event.videoId,
      },
      'Video processing failed'
    );

    for (const objectKey of uploadedObjects) {
      try {
        await storageService.deleteObjectFromS3({
          objectKey,
        });

        logger.info(
          {
            eventId,
            videoId: event.videoId,
            objectKey,
          },
          'Cleaned up uploaded S3 object'
        );
      } catch (cleanupError) {
        logger.error(
          {
            err: cleanupError,
            eventId,
            videoId: event.videoId,
            objectKey,
          },
          'S3 object cleanup failed'
        );
      }
    }

    await markVideoFailed({
      eventId,
      consumerName: CONSUMER_NAME,
      videoId: event.videoId,
    });

    throw error;
  } finally {
    await fs.rm(workDir, {
      recursive: true,
      force: true,
    });
  }
}

module.exports = {
  processVideoUploadedEvent,
};