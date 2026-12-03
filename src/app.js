const express = require("express");
const healthRoutes = require("./routes/health.routes");
const authRoutes= require("./routes/auth.routes");
const courseRoutes = require("./routes/course.routes");
const errorHandler = require("./middlewares/error.middleware");
const cookieParser = require("cookie-parser");

const app = express();

app.use(express.json());
app.use(cookieParser());

// API routes
app.use("/api/v1/health", healthRoutes);
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/courses", courseRoutes);

// 404 handler
app.use("/{*splat}", (req, res, next) => {
  const error = new Error(`Route not found: ${req.originalUrl}`);
  error.statusCode = 404;
  next(error);
});

// Centralized error handler
app.use(errorHandler);

module.exports = app;