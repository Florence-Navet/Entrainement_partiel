//couche metier

import { ChallengeRepository } from "../repositories/challenge.repository";

export class ChallengeService {
  constructor(private challengeRepository: ChallengeRepository) {}

  async findAll() {
    return this.challengeRepository.findAll();
  }

  async findById(id: number) {
    return this.challengeRepository.findById(id);
  }
}
