import { Router } from "express";
import { createAuthController } from "../controllers/authController.js";
import asyncHandler from "../middleware/asyncHandler.js";
import IAuthController from "../models/controllers/IAuthController.js";
import { validateRequest } from "../middleware/validateRequestMiddleware.js";
import { CreateUserSchema, LinkGammaSchema } from "../models/dtos/UserDTOs.js";
import { strictAuth } from "../middleware/authMiddleware.js";

const router = Router();
const authController: IAuthController = createAuthController();

router.post("/login", validateRequest(CreateUserSchema), asyncHandler(authController.login));
router.get("/gamma", asyncHandler(authController.startGammaLogin));
router.post("/gamma/connect", strictAuth, asyncHandler(authController.startGammaConnection));
router.get("/gamma/callback", asyncHandler(authController.handleGammaCallback));
router.post("/exchange", asyncHandler(authController.exchangeGammaToken));
router.post("/gamma/link", validateRequest(LinkGammaSchema), asyncHandler(authController.linkGammaAccount));
router.post("/gamma/connect/confirm", strictAuth, asyncHandler(authController.confirmGammaConnection));

export default router;
