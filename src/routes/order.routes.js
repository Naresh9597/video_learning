
const express = require("express");

const { authenticate } = require("../middlewares/auth.middleware");
const { authorize } = require("../middlewares/authorize.middleware");
const orderController = require("../controllers/order.controller");
const paymentController = require("../controllers/payment.controller");

const router = express.Router();

router.post("/",authenticate,authorize("STUDENT"),orderController.createOrder);
router.get("/:orderId",authenticate,authorize("STUDENT"),orderController.getOrderById);
router.get("/",authenticate,authorize("STUDENT"),orderController.listStudentOrders);
router.patch("/:orderId/cancel",authenticate,authorize("STUDENT"),orderController.cancelPendingOrder);
router.post("/:orderId/payment",authenticate,authorize("STUDENT"),paymentController.createCheckoutSession);


module.exports = router;
