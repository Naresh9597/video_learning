const { randomUUID } = require("crypto");

const pool = require("../config/database");
const stripe = require("../config/stripe");

const paymentRepository = require("../repositories/payment.repository");
const orderRepository = require("../repositories/order.repository");
const enrollmentRepository = require("../repositories/enrollment.repository");
const webhookEventRepository = require("../repositories/webhook-event.repository");

function verifyStripeEvent({ payload, signature }) {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!webhookSecret) {
    throw new Error("STRIPE_WEBHOOK_SECRET is missing");
  }

  return stripe.webhooks.constructEvent(
    payload,
    signature,
    webhookSecret
  );
}

async function persistStripeEvent(event) {
  try {
    await webhookEventRepository.insertWebhookEvent({
      id: randomUUID(),
      providerEventId: event.id,
      eventType: event.type
    });

    return { isDuplicate: false };
  } catch (error) {
    if (error.code !== "ER_DUP_ENTRY") {
      throw error;
    }

    const existingEvent =
      await webhookEventRepository.findByProviderEventId(event.id);

    if (!existingEvent) {
      throw error;
    }

    return {
      isDuplicate: true,
      processingStatus: existingEvent.processing_status
    };
  }
}

async function processStripeEvent(event) {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    // 1. Lock the webhook event.
    const webhookEvent =
      await webhookEventRepository.findByProviderEventIdForUpdate(
        connection,
        event.id
      );

    if (!webhookEvent) {
      throw new Error("Webhook event not found");
    }

    // Already handled: no business operation should run again.
    if (
      webhookEvent.processing_status === "PROCESSED" ||
      webhookEvent.processing_status === "FAILED"
    ) {
      await connection.commit();

      return { status: webhookEvent.processing_status };
    }

    const session = event.data.object;

    // 2. Handle delayed payment failure.
    if (event.type === "checkout.session.async_payment_failed") {
      const payment =
        await paymentRepository.findStripePaymentForUpdate(
          connection,
          session.id
        );

      if (payment) {
        await paymentRepository.markStripePaymentFailed(
          connection,
          payment.id
        );
      }

      await webhookEventRepository.markWebhookEventProcessed(
        connection,
        webhookEvent.id
      );

      await connection.commit();

      return { status: "PROCESSED", message: "Payment failure recorded" };
    }

    // 3. Ignore event types that do not represent successful payments.
    if (
      event.type !== "checkout.session.completed" &&
      event.type !== "checkout.session.async_payment_succeeded"
    ) {
      await webhookEventRepository.markWebhookEventProcessed(
        connection,
        webhookEvent.id
      );

      await connection.commit();

      return { status: "PROCESSED", message: "Event acknowledged" };
    }

    // 4. Checkout must be complete and payment must actually be paid.
    if (
      session.status !== "complete" ||
      session.payment_status !== "paid"
    ) {
      await webhookEventRepository.markWebhookEventProcessed(
        connection,
        webhookEvent.id
      );

      await connection.commit();

      return {
        status: "PROCESSED",
        message: "Checkout completed but payment is not paid yet"
      };
    }

    // 5. Find and lock the payment using the Checkout Session ID.
    const payment =
      await paymentRepository.findStripePaymentForUpdate(
        connection,
        session.id
      );

    if (!payment) {
      await webhookEventRepository.markWebhookEventFailed(
        connection,
        webhookEvent.id
      );

      await connection.commit();

      return {
        status: "FAILED",
        message: "No matching payment found for this Checkout Session"
      };
    }

    // 6. Lock the corresponding order.
    const order = await orderRepository.findOrderForWebhook(
      connection,
      payment.order_id
    );

    if (!order) {
      await webhookEventRepository.markWebhookEventFailed(
        connection,
        webhookEvent.id
      );

      await connection.commit();

      return {
        status: "FAILED",
        message: "Associated order not found"
      };
    }

    // 7. Validate metadata and payment details against our database.
    const expectedAmount = Math.round(Number(order.amount) * 100);
    const paymentAmount = Math.round(Number(payment.amount) * 100);

    const isValid =
      session.mode === "payment" &&
      session.metadata?.orderId === order.id &&
      session.metadata?.studentId === order.student_id &&
      session.currency === String(order.currency).toLowerCase() &&
      session.amount_total === expectedAmount &&
      session.amount_total === paymentAmount;

    if (!isValid) {
      await webhookEventRepository.markWebhookEventFailed(
        connection,
        webhookEvent.id
      );

      await connection.commit();

      return {
        status: "FAILED",
        message: "Checkout Session validation failed"
      };
    }

    // 8. Do not grant enrollment for a cancelled order.
    if (order.status === "CANCELLED") {
      await webhookEventRepository.markWebhookEventFailed(
        connection,
        webhookEvent.id
      );

      await connection.commit();

      return {
        status: "FAILED",
        message: "Order was cancelled before payment processing"
      };
    }

    if (order.status !== "PENDING" && order.status !== "PAID") {
      await webhookEventRepository.markWebhookEventFailed(
        connection,
        webhookEvent.id
      );

      await connection.commit();

      return {
        status: "FAILED",
        message: "Order is not in a payable state"
      };
    }

    // 9. Update payment and order.
    await paymentRepository.markStripePaymentPaid(
      connection,
      payment.id
    );

    await orderRepository.markOrderPaid(
      connection,
      order.id
    );

    // 10. Create enrollment (safe against duplicate enrollment).
    await enrollmentRepository.createEnrollmentIfNotExists(
      connection,
      {
        id: randomUUID(),
        studentId: order.student_id,
        courseId: order.course_id,
        orderId: order.id
      }
    );

    // 11. Mark the event processed in the SAME transaction.
    await webhookEventRepository.markWebhookEventProcessed(
      connection,
      webhookEvent.id
    );

    await connection.commit();

    return {
      status: "PROCESSED",
      message: "Payment successful and enrollment created"
    };

  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

module.exports = {
  verifyStripeEvent,
  persistStripeEvent,
  processStripeEvent
};