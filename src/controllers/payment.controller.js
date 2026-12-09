
const paymentService = require("../services/payment.service");

async function createCheckoutSession(req, res, next) {
  try {
    const { orderId } = req.params;

    const uuidRegex =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    if (!uuidRegex.test(orderId)) {
      const error = new Error("Invalid order ID");
      error.statusCode = 400;
      throw error;
    }

    const result = await paymentService.createCheckoutSession({
      orderId,
      studentId: req.user.id
    });

    res.status(result.reused ? 200 : 201).json({
      success: true,
      message: result.reused
        ? "Existing checkout session retrieved"
        : "Stripe checkout session created successfully",
      data: result
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  createCheckoutSession
};
