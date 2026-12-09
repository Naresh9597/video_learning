const express = require("express");
const healthRoutes = require("./routes/health.routes");
const authRoutes= require("./routes/auth.routes");
const courseRoutes = require("./routes/course.routes");
const orderRoutes = require("./routes/order.routes");
const errorHandler = require("./middlewares/error.middleware");
const cookieParser = require("cookie-parser");
const stripeWebhookRoutes = require("./routes/stripe-webhook.routes");
const app = express();

// Stripe webhook must receive the original raw request body.
app.use(
  "/api/v1/webhooks/stripe",
  express.raw({ type: "application/json" }),
  stripeWebhookRoutes
);

app.use(express.json());
app.use(cookieParser());

// API routes
app.use("/api/v1/health", healthRoutes);
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/courses", courseRoutes);
app.use("/api/v1/orders", orderRoutes);

// 404 handler
app.use("/{*splat}", (req, res, next) => {
  const error = new Error(`Route not found: ${req.originalUrl}`);
  error.statusCode = 404;
  next(error);
});

// Centralized error handler
app.use(errorHandler);

module.exports = app;