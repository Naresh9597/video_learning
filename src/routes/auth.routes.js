const express = require("express");

const { register,login,refresh,getCurrentUser,logout } = require("../controllers/auth.controller");
const { validateAuthInput } = require("../middlewares/validate-auth-input.middleware");
const { authenticate } = require("../middlewares/auth.middleware");
const { authorize } = require("../middlewares/authorize.middleware");

const router = express.Router();

router.post("/register", validateAuthInput, register);
router.post("/login", validateAuthInput, login);
router.post("/refresh", refresh);
router.post("/logout",logout);
router.get("/me", authenticate, getCurrentUser);

module.exports = router;