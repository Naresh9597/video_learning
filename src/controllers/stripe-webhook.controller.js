const stripeWebhookService = require(
  "../services/stripe-webhook.service"
);

const logger = require("../config/logger");

async function handleStripeWebhook(req, res) {
  const signature = req.headers["stripe-signature"];

  if (!Buffer.isBuffer(req.body)) {
    logger.warn(
      { path: req.originalUrl },
      "Stripe webhook received without raw Buffer body"
    );

    return res.status(400).json({
      success: false,
      message: "Webhook body must be a raw Buffer"
    });
  }

  if (!signature) {
    logger.warn(
      { path: req.originalUrl },
      "Stripe webhook signature header is missing"
    );

    return res.status(400).json({
      success: false,
      message: "Missing Stripe-Signature header"
    });
  }

  let event;

  try {
    event = stripeWebhookService.verifyStripeEvent({
      payload: req.body,
      signature
    });
  } catch (error) {
    logger.warn(
      { err: error },
      "Stripe signature verification failed"
    );

    return res.status(400).json({
      success: false,
      message: "Invalid Stripe webhook signature"
    });
  }

  try {
    await stripeWebhookService.persistStripeEvent(event);

    const result =
      await stripeWebhookService.processStripeEvent(event);

    logger.info(
      {
        eventId: event.id,
        eventType: event.type,
        status: result.status,
        message: result.message
      },
      "Stripe webhook processing completed"
    );

    return res.status(200).json({
      success: result.status === "PROCESSED",
      ...result
    });

  } catch (error) {
    logger.error(
      {
        err: error,
        eventId: event.id,
        eventType: event.type
      },
      "Stripe webhook processing failed"
    );

    return res.status(500).json({
      success: false,
      message: "Webhook processing failed"
    });
  }
}

module.exports = {
  handleStripeWebhook
};