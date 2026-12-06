import { ChallengeService } from "../services/challenge.service";
import { Request, Response } from "express";

export class ChallengeController {
  constructor(private challengeService: ChallengeService) {}

  findAll = async (req: Request, res: Response) => {
    const challenges = await this.challengeService.findAll();
    res.status(200).json(challenges);
  };

  findById = async (req: Request, res: Response) => {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ message: "Invalid ID" });
      return;
    }
    const challenge = await this.challengeService.findById(id);

    if (challenge === null) {
      res.status(404).json({ message: "Challenge not found" });
      return;
    }
    res.status(200).json(challenge);
  };
}
