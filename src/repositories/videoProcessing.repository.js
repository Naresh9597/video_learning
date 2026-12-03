
const pool = require('../config/database');

async function beginVideoProcessing({
  eventId,
  consumerName,
  videoId,
}) {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    // Insert the event if it does not already exist.
    const [insertResult] = await connection.query(
      `INSERT IGNORE INTO processed_messages
       (message_id, consumer_name)
       VALUES (?, ?)`,
      [eventId, consumerName]
    );

    // Lock the event record.
    const [messages] = await connection.query(
      `SELECT status
       FROM processed_messages
       WHERE message_id = ?
         AND consumer_name = ?
       FOR UPDATE`,
      [eventId, consumerName]
    );

    if (messages.length === 0) {
      throw new Error(`Processed message not found: ${eventId}`);
    }

    const messageStatus = messages[0].status;

    // Lock the video record to prevent concurrent processing.
    const [videos] = await connection.query(
      `SELECT upload_status, processing_status,
      (
      processing_started_at IS NULL
      OR processing_started_at < CURRENT_TIMESTAMP - INTERVAL 10 MINUTE
    ) AS is_stale
       FROM videos
       WHERE id = ?
       FOR UPDATE`,
      [videoId]
    );

    if (videos.length === 0) {
      throw new Error(`Video not found: ${videoId}`);
    }

    const video = videos[0];

    // Successfully completed events must never be processed again.
    if (messageStatus === 'COMPLETED') {
      await connection.commit();

      return {
        shouldProcess: false,
        reason: 'EVENT_COMPLETED',
      };
    }

    // An existing PROCESSING event may still be running.
    // Do not process it concurrently.
    if (
      insertResult.affectedRows === 0 &&
      messageStatus === 'PROCESSING' && !video.is_stale 
    ) {
      await connection.commit();

      return {
        shouldProcess: false,
        reason: 'EVENT_ALREADY_PROCESSING',
      };
    }

    // If another event already completed this video,
    // this event no longer needs to process it.
    if (video.processing_status === 'READY') {
      await connection.query(
        `UPDATE processed_messages
         SET status = ?
         WHERE message_id = ?
           AND consumer_name = ?`,
        ['COMPLETED',eventId, consumerName]
      );

      await connection.commit();

      return {
        shouldProcess: false,
        reason: 'VIDEO_ALREADY_READY',
      };
    }

    // Another event is currently processing this video.
    if (video.processing_status === 'PROCESSING' && !video.is_stale) {
      await connection.query(
        `UPDATE processed_messages
         SET status = 'COMPLETED'
         WHERE message_id = ?
           AND consumer_name = ?`,
        [eventId, consumerName]
      );

      await connection.commit();

      return {
        shouldProcess: false,
        reason: 'VIDEO_ALREADY_PROCESSING',
      };
    }

    // Only uploaded videos can be processed.
    if (video.upload_status !== 'UPLOADED') {
      await connection.query(
        `UPDATE processed_messages
         SET status = 'COMPLETED'
         WHERE message_id = ?
           AND consumer_name = ?`,
        [eventId, consumerName]
      );

      await connection.commit();

      return {
        shouldProcess: false,
        reason: 'VIDEO_NOT_UPLOADED',
      };
    }

  // PENDING videos and FAILED videos can be processed.
  const isEligible =
    video.processing_status === 'PENDING' ||
    video.processing_status === 'FAILED' ||
    (
      video.processing_status === 'PROCESSING' &&
      Boolean(video.is_stale)
    );

  if (!isEligible) {
    await connection.commit();

    return {
      shouldProcess: false,
      reason: 'VIDEO_NOT_ELIGIBLE',
    };
  }

    // Start processing or retry the failed event.
    await connection.query(
      `UPDATE videos
       SET processing_status = 'PROCESSING',
       processing_started_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [videoId]
    );

    await connection.query(
      `UPDATE processed_messages
       SET status = 'PROCESSING'
       WHERE message_id = ?
         AND consumer_name = ?`,
      [eventId, consumerName]
    );

    await connection.commit();

    return {
      shouldProcess: true,
      reason: 'PROCESSING_STARTED',
    };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}


async function markVideoReady({
  eventId,
  consumerName,
  videoId,
  metadata,
  processedObjectKey,
  thumbnailObjectKey,
}) {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    await connection.query(
      `UPDATE videos
       SET processing_status = 'READY',
           duration_sec = ?,
           width = ?,
           height = ?,
           codec = ?,
           processed_object_key = ?,
           thumbnail_object_key = ?,
          processing_started_at = NULL
       WHERE id = ?
         AND processing_status = 'PROCESSING'`,
      [
        metadata.duration,
        metadata.width,
        metadata.height,
        metadata.codec,
        processedObjectKey,
        thumbnailObjectKey,
        videoId,
      ]
    );

    await connection.query(
      `UPDATE processed_messages
       SET status = 'COMPLETED'
       WHERE message_id = ?
         AND consumer_name = ?`,
      [eventId, consumerName]
    );

    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}


async function markVideoFailed({
  eventId,
  consumerName,
  videoId,
}) {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    await connection.query(
      `UPDATE videos
       SET processing_status = 'FAILED',
    processing_started_at = NULL
       WHERE id = ?
         AND processing_status = 'PROCESSING'`,
      [videoId]
    );

    await connection.query(
      `UPDATE processed_messages
       SET status = 'FAILED'
       WHERE message_id = ?
         AND consumer_name = ?`,
      [eventId, consumerName]
    );

    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

module.exports = {
  beginVideoProcessing,
  markVideoReady,
  markVideoFailed,
};
