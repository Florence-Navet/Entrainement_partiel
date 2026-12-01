import express, { Request, Response, NextFunction } from "express";
import { z } from "zod";

const router = express.Router();

// 1. Schéma Zod (défini précédemment)
const createActionSchema = z.object({
  challengeId: z.number().int().positive(),
});

// --- MIDDLEWARES ---

// b. Rate limiting Redis (ex: max 10 requêtes / minute par IP)
const redisRateLimiter = async (req: Request, res: Response, next: NextFunction) => {
  const ip = req.ip;
  // Simulation Redis : const count = await redis.incr(`rate:${ip}`);
  const count = 1; 

  if (count > 10) {
    return res.status(429).json({ message: "Trop de requêtes, réessayez plus tard." });
  }
  next();
};

// c. Middleware d'authentification
const requireAuth = (req: Request, res: Response, next: NextFunction) => {
  const token = req.headers.authorization;
  if (!token) {
    return res.status(401).json({ message: "Non authentifié" });
  }
  // Simulation décodage JWT
  (req as any).user = { id: 42 };
  next();
};

// d. Middleware générique de validation Zod
const validateBody = (schema: z.ZodSchema) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({
        message: "Données invalides",
        errors: result.error.flatten().fieldErrors,
      });
    }
    // On remplace req.body par les données propres et typées
    req.body = result.data;
    next();
  };
};

// --- CONTRÔLEUR ---

// a. Contrôleur final (pas besoin de try/catch grâce à Express 5)
const createAction = async (req: Request, res: Response) => {
  const { challengeId } = req.body; // Déjà validé par Zod
  const userId = (req as any).user.id; // Déjà injecté par requireAuth

  // Exécution de la transaction SQL (pool.connect -> BEGIN -> queries -> COMMIT)
  // const action = await saveActionInTransaction(userId, challengeId);

  res.status(201).json({
    message: "Action enregistrée",
    data: { userId, challengeId },
  });
};

// --- ASSEMBLAGE DE LA ROUTE ---

router.post(
  "/actions",
  redisRateLimiter,                    // b. Rate limiting
  requireAuth,                         // c. Authentification
  validateBody(createActionSchema),    // d. Validation Zod
  createAction                         // a. Contrôleur
);

export default router;