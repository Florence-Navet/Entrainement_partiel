// regles services ou couche service

import { Pool } from "pg";

export class ChallengeRepository {
  constructor(private pool: Pool) {}

  async findAll() {
    const result = await this.pool.query(
      `SELECT id, goal_id AS "goalId", title, difficulty, points 
      FROM challenges 
      ORDER BY id`,
    );
    return result.rows;
  }

  async findById(id: number) {
    const result = await this.pool.query(
      `SELECT id, goal_id AS "goalId", title, difficulty, points 
      FROM challenges 
      WHERE id = $1`,
      [id],
    );

    return result.rows[0] ?? null;
  }
}
