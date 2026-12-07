// regles services ou couche service

import { Pool } from "pg";
import { Challenge } from "../models/challenge.model";

export class ChallengeRepository {
  constructor(private pool: Pool) {}

  async findAll(): Promise<Challenge[]> {
    const result = await this.pool.query<Challenge>(
      `SELECT id, goal_id AS "goalId", title, difficulty, points 
      FROM challenges 
      ORDER BY id`,
    );
    return result.rows;
  }

  async findById(id: number): Promise<Challenge | null> {
    const result = await this.pool.query<Challenge>(
      `SELECT id, goal_id AS "goalId", title, difficulty, points 
      FROM challenges 
      WHERE id = $1`,
      [id],
    );

    return result.rows[0] ?? null;
  }
}
