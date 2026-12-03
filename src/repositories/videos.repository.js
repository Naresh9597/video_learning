const pool = require("../config/database");

async function createVideo({
  id,
  courseId,
  objectKey,
  originalFilename,
  contentType,
  fileSizeBytes,
}) {
  const sql = `
    INSERT INTO videos (
      id,
      course_id,
      object_key,
      original_filename,
      content_type,
      file_size_bytes,
      upload_status,
      processing_status
    )
    VALUES (?, ?, ?, ?, ?, ?, 'PENDING', 'PENDING')
  `;

  await pool.execute(sql, [
    id,
    courseId,
    objectKey,
    originalFilename,
    contentType,
    fileSizeBytes,
  ]);
}



async function findVideoByIdAndCourseId(videoId, courseId) {
  const [rows] = await pool.execute(
    `SELECT id, course_id, object_key, content_type, upload_status, file_size_bytes
     FROM videos
     WHERE id = ? AND course_id = ?
     LIMIT 1`,
    [videoId, courseId]
  );

  return rows[0] || null;
}


async function updateUploadStatus(videoId, courseId, status) {
  await pool.execute(
    `UPDATE videos
     SET upload_status = ?
     WHERE id = ? AND course_id = ? AND UPLOAD_STATUS <> ?`,
    [status, videoId, courseId,'UPLOADED']
  );
}



async function markVideoUploadedAndCreateOutbox({
  connection,
  videoId,
  courseId,
  eventId,
  payload,
}) {
  // Lock the video row so concurrent completion requests
  // cannot create duplicate events.
  const [rows] = await connection.execute(
    `SELECT id, upload_status
     FROM videos
     WHERE id = ? AND course_id = ?
     FOR UPDATE`,
    [videoId, courseId]
  );

  const video = rows[0];

  if (!video || video.upload_status === "UPLOADED") {
    return false;
  }

  await connection.execute(
    `UPDATE videos
     SET upload_status = ?
     WHERE id = ? AND course_id = ?`,
    ["UPLOADED", videoId, courseId]
  );

  await connection.execute(
    `INSERT INTO outbox_events (
       id,
       aggregate_type,
       aggregate_id,
       event_type,
       payload,
       status
     )
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      eventId,
      "Video",
      videoId,
      "VideoUploaded",
      JSON.stringify(payload),
      "PENDING",
    ]
  );

  return true;
}


module.exports = {
  createVideo,findVideoByIdAndCourseId,updateUploadStatus,markVideoUploadedAndCreateOutbox
};