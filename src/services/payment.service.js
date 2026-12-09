
const { randomUUID } = require("crypto");

const stripe = require("../config/stripe");
const paymentRepository = require("../repositories/payment.repository");

function createError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

// Convert INR rupees into paise.
// Example: 1000.00 -> 100000
function toMinorUnits(amount) {
  const value = String(amount);

  if (!/^\d+(\.\d{1,2})?$/.test(value)) {
    throw createError("Invalid order amount", 400);
  }

  const [whole, fraction = ""] = value.split(".");

  return Number(whole) * 100 +
    Number(fraction.padEnd(2, "0"));
}

async function createCheckoutSession({ orderId, studentId }) {
  // 1. Fetch the order belonging to this student
  const order = await paymentRepository.findOrderForCheckout({
    orderId,
    studentId
  });

  if (!order) {
    throw createError("Order not found", 404);
  }

  // 2. Only pending orders can be paid
  if (order.status !== "PENDING") {
    throw createError("Only pending orders can be paid", 409);
  }

  // Our current project uses INR
  if (order.currency !== "INR") {
    throw createError("Only INR payments are currently supported", 400);
  }

  // 3. Reuse an existing active Checkout Session
  const existingPayment =
    await paymentRepository.findLatestPendingStripePayment(order.id);

  if (existingPayment) {
    const existingSession =
      await stripe.checkout.sessions.retrieve(
        existingPayment.provider_payment_id
      );

    if (existingSession.status === "open" && existingSession.url) {
      return {
        reused: true,
        paymentId: existingPayment.id,
        orderId: order.id,
        provider: "STRIPE",
        checkoutSessionId: existingSession.id,
        checkoutUrl: existingSession.url,
        status: "PENDING"
      };
    }

    if (existingSession.status === "complete") {
      throw createError(
        "Payment session is already completed. Await payment confirmation.",
        409
      );
    }

    // An expired session falls through and a new session is created.
  }

  // 4. Create a new Stripe Checkout Session
  const session = await stripe.checkout.sessions.create({
    mode: "payment",

    line_items: [
      {
        price_data: {
          currency: order.currency.toLowerCase(),

          product_data: {
            name: order.course_title
          },

          unit_amount: toMinorUnits(order.amount)
        },

        quantity: 1
      }
    ],

    client_reference_id: order.id,

    metadata: {
      orderId: order.id,
      studentId: order.student_id
    },

    payment_intent_data: {
      metadata: {
        orderId: order.id,
        studentId: order.student_id
      }
    },

    success_url: process.env.STRIPE_SUCCESS_URL,
    cancel_url: process.env.STRIPE_CANCEL_URL
  });

  if (!session.url) {
    throw createError("Stripe Checkout URL was not generated", 502);
  }

  // 5. Save payment details in MySQL
  const paymentId = randomUUID();

  await paymentRepository.createStripePayment({
    paymentId,
    orderId: order.id,
    sessionId: session.id,
    amount: order.amount
  });

  // 6. Return Checkout URL to the frontend
  return {
    reused: false,
    paymentId,
    orderId: order.id,
    provider: "STRIPE",
    checkoutSessionId: session.id,
    checkoutUrl: session.url,
    status: "PENDING"
  };
}

module.exports = {
  createCheckoutSession
};
