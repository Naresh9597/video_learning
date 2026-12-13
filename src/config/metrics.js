
const client = require("prom-client");

const register = new client.Registry();

register.setDefaultLabels({
  service: "video-learning-platform",
});

client.collectDefaultMetrics({
  register,
});

const httpRequestsTotal = new client.Counter({
  name: "http_requests_total",
  help: "Total number of HTTP requests",
  labelNames: ["method", "route", "status_code"],
  registers: [register],
});

const httpRequestDuration = new client.Histogram({
  name: "http_request_duration_seconds",
  help: "HTTP request duration in seconds",
  labelNames: ["method", "route", "status_code"],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
  registers: [register],
});

const httpRequestsInProgress = new client.Gauge({
  name: "http_requests_in_progress",
  help: "Number of HTTP requests currently being processed",
  labelNames: ["method"],
  registers: [register],
});

function httpMetricsMiddleware(req, res, next) {
  // Do not count Prometheus scrapes as normal API requests.
  if (req.path === "/metrics") {
    return next();
  }

  const method = req.method;

  httpRequestsInProgress.inc({ method });

  const startTime = process.hrtime.bigint();

  res.once("finish", () => {
    const duration =
      Number(process.hrtime.bigint() - startTime) / 1e9;

    // Use the matched route template instead of the raw URL.
    // This prevents IDs and arbitrary URLs creating too many labels.
    const route = req.route
      ? `${req.baseUrl}${req.route.path}`
      : "unmatched";

    const labels = {
      method,
      route,
      status_code: String(res.statusCode),
    };

    httpRequestsTotal.inc(labels);
    httpRequestDuration.observe(labels, duration);
    httpRequestsInProgress.dec({ method });
  });

  next();
}

module.exports = {
  register,
  httpMetricsMiddleware,
};
