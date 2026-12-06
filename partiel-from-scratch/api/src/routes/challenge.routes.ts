import { Router } from "express";
import { ChallengeController } from "../controllers/challenge.controller";

export function createChallengeRouter(controller: ChallengeController) {
  const router = Router();

  // 1. GET "/" va vers controller.findAll
  router.get("/", controller.findAll);

  // 2. GET "/:id" va vers controller.findById
  router.get("/:id", controller.findById);

  return router;
}
