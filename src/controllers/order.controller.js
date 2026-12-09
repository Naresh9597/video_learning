
const orderService = require("../services/order.service");

async function createOrder(req, res, next) {
  try {
    const { courseId } = req.body;

    // Validate course ID
    const uuidRegex =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    if (typeof courseId !== "string" || !uuidRegex.test(courseId)) {
      return res.status(400).json({
        success: false,
        message: "A valid courseId is required",
      });
    }

    const order = await orderService.createOrder({
      studentId: req.user.id,
      courseId,
    });

    res.status(201).json({
      success: true,
      message: "Order created successfully",
      data: order,
    });

  } catch (error) {
    next(error);
  }
}

async function getOrderById(req, res, next) {
  try {
    const { orderId } = req.params;

    const uuidRegex =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    if (!uuidRegex.test(orderId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order ID",
      });
    }

    const order = await orderService.getOrderById({
      orderId,
      studentId: req.user.id,
    });

    res.status(200).json({
      success: true,
      message: "Order fetched successfully",
      data: order,
    });

  } catch (error) {
    next(error);
  }
}

async function listStudentOrders(req, res, next) {
  try {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 10);

    const status = req.query.status
      ? req.query.status.toUpperCase()
      : undefined;

    const order = (req.query.order ?? "DESC").toUpperCase();

    const allowedStatuses = ["PENDING", "PAID", "CANCELLED"];
    const allowedOrders = ["ASC", "DESC"];

    if (!Number.isInteger(page) || page < 1) {
      const error = new Error("Page must be a positive integer");
      error.statusCode = 400;
      throw error;
    }

    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      const error = new Error("Limit must be between 1 and 100");
      error.statusCode = 400;
      throw error;
    }

    if (status && !allowedStatuses.includes(status)) {
      const error = new Error("Invalid order status");
      error.statusCode = 400;
      throw error;
    }

    if (!allowedOrders.includes(order)) {
      const error = new Error("Order must be ASC or DESC");
      error.statusCode = 400;
      throw error;
    }

    const result = await orderService.listStudentOrders({
      studentId: req.user.id,
      page,
      limit,
      status,
      order
    });

    res.status(200).json({
      success: true,
      message: "Orders fetched successfully",
      data: result.orders,
      pagination: result.pagination
    });
  } catch (error) {
    next(error);
  }
}

async function cancelPendingOrder(req, res, next) {
  try {
    const { orderId } = req.params;

    const uuidRegex =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    if (!uuidRegex.test(orderId)) {
      const error = new Error("Invalid order ID");
      error.statusCode = 400;
      throw error;
    }

    const order = await orderService.cancelPendingOrder({
      orderId,
      studentId: req.user.id
    });

    res.status(200).json({
      success: true,
      message: "Order cancelled successfully",
      data: order
    });
  } catch (error) {
    next(error);
  }
}

module.exports = { createOrder,getOrderById,listStudentOrders,cancelPendingOrder };
