import express from "express";
import { pool } from "./config/db";

const app = express();

app.use(express.json());

app.get("/health", async (req, res) => {
  await pool.query("SELECT 1");
  res.status(200).json({ status: "OK" });
});

export default app;
