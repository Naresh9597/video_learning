
const { randomUUID } = require("crypto");
const orderRepository = require("../repositories/order.repository");

async function createOrder({ studentId, courseId }) {
  const orderId = randomUUID();

  const order = await orderRepository.createOrder({
    id: orderId,
    studentId,
    courseId,
  });

  return order;
}

async function getOrderById({ orderId, studentId }) {
  const order = await orderRepository.findOrderById({
    orderId,
    studentId,
  });

  if (!order) {
    const error = new Error("Order not found");
    error.statusCode = 404;
    throw error;
  }

  return order;
}

async function listStudentOrders({
  studentId,
  page,
  limit,
  status,
  order
}) {
  const offset = (page - 1) * limit;

  const [orders, totalOrders] = await Promise.all([
    orderRepository.listStudentOrders({
      studentId,
      limit,
      offset,
      status,
      order
    }),

    orderRepository.countStudentOrders({
      studentId,
      status
    })
  ]);

  const totalPages = Math.ceil(totalOrders / limit);

  return {
    orders,
    pagination: {
      page,
      limit,
      totalOrders,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1
    }
  };
}

async function cancelPendingOrder({ orderId, studentId }) {
  const result = await orderRepository.cancelPendingOrder({
    orderId,
    studentId
  });

  if (!result) {
    const error = new Error("Order not found");
    error.statusCode = 404;
    throw error;
  }

  if (!result.cancelled) {
    const error = new Error(
      `Cannot cancel an order with status ${result.order.status}`
    );
    error.statusCode = 409;
    throw error;
  }

  return result.order;
}

module.exports = { createOrder,getOrderById,listStudentOrders,cancelPendingOrder };
