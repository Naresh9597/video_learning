const stripeWebhookService = require(
  "../services/stripe-webhook.service"
);

async function handleStripeWebhook(req, res) {
  const signature = req.headers["stripe-signature"];

  if (!Buffer.isBuffer(req.body)) {
    return res.status(400).json({
      success: false,
      message: "Webhook body must be a raw Buffer"
    });
  }

  if (!signature) {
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
    console.error("Stripe signature verification failed:", error.message);

    return res.status(400).json({
      success: false,
      message: "Invalid Stripe webhook signature"
    });
  }

  try {
    await stripeWebhookService.persistStripeEvent(event);

    const result =
      await stripeWebhookService.processStripeEvent(event);

    console.log("Stripe webhook processing result:", {
      eventId: event.id,
      eventType: event.type,
      status: result.status,
      message: result.message
    });

    return res.status(200).json({
      success: result.status === "PROCESSED",
      ...result
    });

  } catch (error) {
    console.error("Stripe webhook processing failed:", error);

    return res.status(500).json({
      success: false,
      message: "Webhook processing failed"
    });
  }
}

module.exports = {
  handleStripeWebhook
};