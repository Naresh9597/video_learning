
const fs = require('fs/promises');
const os = require('os');
const path = require('path');

const {
  beginVideoProcessing, //idempotency check
  markVideoReady,
  markVideoFailed
} = require('../repositories/videoProcessing.repository');

const storageService = require('./storage.service');
const { extractMetadata } = require('./videoMetadata.service');
const { validateVideo } = require('./videoValidation.service');
const { transcodeVideo } = require('./videoTranscoding.service');
const { generateThumbnail } = require('./videoThumbnail.service');

const CONSUMER_NAME = 'video-worker-group';

async function processVideoUploadedEvent(eventId, event) {
  const uploadedObjects = [];
  const result = await beginVideoProcessing({
    eventId,
    consumerName: CONSUMER_NAME,
    videoId: event.videoId,
  });

  if (!result.shouldProcess) {
    console.log(
      `Skipping video ${event.videoId}: ${result.reason}`
    );
    return;
  }

  const workDir = await fs.mkdtemp(
    path.join(os.tmpdir(), `video-${event.videoId}-`)
  );

  const inputPath = path.join(workDir, 'original');
  const outputPath = path.join(workDir, 'video.mp4');
  const thumbnailPath = path.join(workDir, 'thumbnail.jpg');

  try {
    // Keep the existing failure simulation for retry testing.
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

    console.log(`Downloading video: ${event.videoId}`);

    await storageService.downloadVideoFromS3({
      objectKey: event.objectKey,
      destinationPath: inputPath,
    });

    console.log(`Extracting metadata: ${event.videoId}`);

    const rawMetadata = await extractMetadata(inputPath);
    const metadata = validateVideo(rawMetadata);
    //console.log('RAW METADATA:', rawMetadata);
    //console.log('VALIDATED METADATA:', metadata);

    if (!metadata.valid) {
      throw new Error('Video validation failed');
    }

    console.log(`Transcoding video: ${event.videoId}`);

    await transcodeVideo(inputPath, outputPath);

    console.log(`Generating thumbnail: ${event.videoId}`);

    await generateThumbnail(outputPath, thumbnailPath);

    const processedObjectKey =
      `processed/videos/${event.videoId}`;

    const thumbnailObjectKey =
      `processed/thumbnail/${event.videoId}`;

    console.log(`Uploading processed files: ${event.videoId}`);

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

    console.log(`Video is READY: ${event.videoId}`);
  } catch (error) {
  console.error(
    `Video processing failed: ${event.videoId}`,
    error.message
  );

  // Clean up objects uploaded during this attempt.
  for (const objectKey of uploadedObjects) {
    try {
      await storageService.deleteObjectFromS3({
        objectKey,
      });

      console.log(`Deleted S3 object: ${objectKey}`);
    } catch (cleanupError) {
      console.error(
        `S3 cleanup failed: ${objectKey}`,
        cleanupError.message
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
