
const client = require("prom-client");

const register = new client.Registry();

register.setDefaultLabels({
  service: "video-learning-worker",
});

// Node.js process metrics: CPU, memory, event loop, GC, etc.
client.collectDefaultMetrics({
  register,
});

// Jobs successfully processed or skipped by idempotency.
const videoJobsTotal = new client.Counter({
  name: "video_jobs_total",
  help: "Total number of video jobs completed or skipped",
  labelNames: ["result"],
  registers: [register],
});

// Processing attempts that failed.
const videoProcessingAttemptsFailed = new client.Counter({
  name: "video_processing_attempts_failed_total",
  help: "Total number of failed video processing attempts",
  labelNames: ["source_topic"],
  registers: [register],
});

// Retry messages successfully published to Kafka.
const videoRetriesTotal = new client.Counter({
  name: "video_retries_total",
  help: "Total number of retry messages successfully published",
  labelNames: ["source_topic", "retry_topic"],
  registers: [register],
});

// Messages successfully published to the DLQ.
const videoDlqMessagesTotal = new client.Counter({
  name: "video_dlq_messages_total",
  help: "Total number of messages successfully published to the DLQ",
  labelNames: ["source_topic"],
  registers: [register],
});

// Time taken by each video processing attempt.
const videoJobDuration = new client.Histogram({
  name: "video_job_duration_seconds",
  help: "Duration of video processing attempts in seconds",
  labelNames: ["source_topic", "result"],
  buckets: [1, 5, 10, 30, 60, 120, 300, 600],
  registers: [register],
});

module.exports = {
  register,
  videoJobsTotal,
  videoProcessingAttemptsFailed,
  videoRetriesTotal,
  videoDlqMessagesTotal,
  videoJobDuration,
};
