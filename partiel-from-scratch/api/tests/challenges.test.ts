import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../src/app";

describe("API", () => {
  it("GET /challenges/abc renvoie 400", async () => {
    const response = await request(app).get("/challenges/abc");
    expect(response.status).toBe(400);
  });

  it("GET /route-inconnue renvoie 404", async () => {
    // à toi : même chose avec "/route-inconnue" et 404
    const response = await request(app).get("/route-inconnue");
    expect(response.status).toBe(404);
  });
});
