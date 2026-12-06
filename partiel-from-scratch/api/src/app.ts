import express, { Request, Response, NextFunction } from "express";
import { pool } from "./config/db";
import { ChallengeRepository } from "./repositories/challenge.repository";
import { ChallengeService } from "./services/challenge.service";
import { ChallengeController } from "./controllers/challenge.controller";
import { createChallengeRouter } from "./routes/challenge.routes";

const app = express();

const challengeRepository = new ChallengeRepository(pool);
const challengeService = new ChallengeService(challengeRepository);
const challengeController = new ChallengeController(challengeService);

app.use(express.json());
app.use("/challenges", createChallengeRouter(challengeController));

app.get("/health", async (req, res) => {
  await pool.query("SELECT 1");
  res.status(200).json({ status: "ok" });
});

app.use((req: Request, res: Response) => {
  res.status(404).json({ error: "Not found" });
});

app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
});

export default app;
