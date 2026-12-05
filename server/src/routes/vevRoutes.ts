import express from "express";
import { createVevController } from "../controllers/vevController.js";
import { strictAuth, optionalAuth } from "../middleware/authMiddleware.js";
import { AuthenticatedRequest } from "../types/AuthenticatedRequest.js";
import { validateRequest } from "../middleware/validateRequestMiddleware.js";
import { GetVevsPaginatedSchema, CreateVevSchema, UpdateVevSchema, UpdateVevWinnerSchema } from "../models/dtos/VevDTO.js";
import asyncHandler from "../middleware/asyncHandler.js";

const router = express.Router();
const vevController = createVevController();


router.get("/", optionalAuth, asyncHandler(vevController.getVevsPaginated));
router.get("/:id", asyncHandler(vevController.getVevById));

router.post("/", strictAuth, validateRequest(CreateVevSchema), asyncHandler((req: express.Request, res: express.Response) => {
    const authenticatedReq = req as AuthenticatedRequest; // Explicitly cast req
    return vevController.createVev(authenticatedReq, res);
}));

router.patch("/:id", strictAuth, validateRequest(UpdateVevSchema), asyncHandler((req: express.Request, res: express.Response) => {
    const authenticatedReq = req as AuthenticatedRequest; // Explicitly cast req
    return vevController.updateVev(authenticatedReq, res);
}));

router.patch("/winner/:id", strictAuth, validateRequest(UpdateVevWinnerSchema), asyncHandler((req: express.Request, res: express.Response) => {
    const authenticatedReq = req as AuthenticatedRequest; // Explicitly cast req
    return vevController.setVevWinner(authenticatedReq, res);
}));

router.delete("/:id", strictAuth, asyncHandler((req: express.Request, res: express.Response) => {
    const authenticatedReq = req as AuthenticatedRequest; // Explicitly cast req
    return vevController.deleteVev(authenticatedReq, res);
}));

export default router;
