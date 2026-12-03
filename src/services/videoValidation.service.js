
const allowedContainers = ["mov", "mp4", "webm"];

const allowedVideoCodecs = [
  "h264",
  "hevc",
  "vp9",
  "vp8",
  "av1",
];

const MAX_DURATION_SECONDS = 2 * 60 * 60;
const MAX_WIDTH = 3840;
const MAX_HEIGHT = 2160;

function validateVideo(metadata) {
  const videoStream = metadata.streams.find(
    (stream) => stream.codec_type === "video"
  );

  if (!videoStream) {
    throw new Error("Uploaded file does not contain a video stream");
  }

  const formatNames = metadata.format.format_name.split(",");

  const isAllowedContainer = formatNames.some((format) =>
    allowedContainers.includes(format)
  );

  if (!isAllowedContainer) {
    throw new Error("Unsupported video container");
  }

  if (!allowedVideoCodecs.includes(videoStream.codec_name)) {
    throw new Error("Unsupported video codec");
  }

  const duration = Number(metadata.format.duration);

  if (!Number.isFinite(duration) || duration <= 0) {
    throw new Error("Invalid video duration");
  }

  if (duration > MAX_DURATION_SECONDS) {
    throw new Error("Video duration exceeds the 2-hour limit");
  }

  if (
    videoStream.width > MAX_WIDTH ||
    videoStream.height > MAX_HEIGHT
  ) {
    throw new Error("Video resolution exceeds 4K");
  }

  return {
    valid: true,
    duration,
    width: videoStream.width,
    height: videoStream.height,
    codec: videoStream.codec_name,
  };
}

module.exports = { validateVideo };
