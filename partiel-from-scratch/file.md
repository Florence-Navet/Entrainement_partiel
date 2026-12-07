1. cree son dossier api/ (dans partiel-from-scratch/, a cote de docker-compose.yml)

```bash
mkdir api
```

2. aller dedans et initialiser npm

```bash
cd api
npm init -y
```

`npm init -y` cree le `package.json` (la fiche d'identite du projet).
Pas de `git init` : le dossier est deja dans le depot.

3. creer le api/.gitignore

```.gitignore
node_modules
.env
dist
coverage
```

Une valeur par ligne. Git ignore ces dossiers/fichiers (`.env` contient les mots de passe).

4. revenir dans le dossier racine
   faire git status
   on doit avoir api/ non suivi

Piege : ca affiche juste `api/` ou `./` parce que tout est non suivi. Pour verifier
l'interieur de api/ : `git status --short -uall` doit montrer `.gitignore` et
`package.json`, jamais `node_modules` ni `.env`.

5. se remettre dans api/ (`cd api`, verifier avec `pwd` : ca doit finir par `/api`)
   puis installer les paquets de l'API

```bash
npm install express pg dotenv bcryptjs jsonwebtoken zod
```

6. installer les paquets de developpement (`-D` = dans devDependencies)

```bash
npm install -D typescript tsx @types/node @types/express @types/pg vitest supertest @types/supertest
```

Pieges :

- si on n'est pas dans api/, npm installe au mauvais endroit.
- faute de frappe `@types/pq` au lieu de `@types/pg` : erreur 404 et RIEN n'est installe. Corriger et relancer toute la commande.
- le warning `install-scripts ... esbuild` n'est pas une erreur, on l'ignore.
- verifier avec `cat package.json` : `dependencies` (6 paquets) et `devDependencies` (8 paquets).

7. creer tsconfig.json dans api/ avec la commande

```bash
npx tsc --init
```

Piege : c'est `npx` (avec un x), pas `npm tsc` (erreur "Unknown command").

8. ouvrir tsconfig.json et regler (enlever le `//` devant une ligne pour l'activer)

| Reglage           | Valeur       | Role                                           |
| ----------------- | ------------ | ---------------------------------------------- |
| `rootDir`         | `"./src"`    | ou est mon code                                |
| `outDir`          | `"./dist"`   | ou va le JavaScript traduit                    |
| `types`           | `["node"]`   | TypeScript connait les mots de Node (`process`) |
| `strict`          | `true`       | verifications de types strictes (deja actif)   |
| `esModuleInterop` | `true`       | import propre de `express` et `pg` (a ajouter) |

On supprime aussi la ligne `"jsx": "react-jsx"` (pas de React).
Attention aux virgules : une ligne sur deux se termine par une virgule, sauf la derniere du bloc.

Verifier : `npx tsc --showConfig` ne doit pas afficher d'erreur rouge.

9. remplacer la partie `"scripts"` de package.json

```json
"scripts": {
  "dev": "tsx watch src/server.ts",
  "build": "tsc",
  "start": "node dist/server.js",
  "test": "vitest run"
},
```

- `dev` : lance le TypeScript directement, relance a chaque modification (pour coder)
- `build` : traduit src/ en JavaScript dans dist/
- `start` : lance le JavaScript traduit (production)
- `test` : lance les tests une seule fois (sans `run`, Vitest reste en mode watch)

Piege : virgule entre les scripts, mais pas apres le dernier.

10. creer api/.env (les reglages, jamais commites) : 4 lignes, sans espace autour du `=`

```
PORT=3000
DATABASE_URL=postgres://UTILISATEUR:MOTDEPASSE@localhost:5432/BASE
JWT_SECRET=un_secret_long
JWT_EXPIRES_IN=1h
```

Les vraies valeurs de DATABASE_URL sont dans `docker-compose.yml`, bloc `environment` du service `db`
(`POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`).

11. creer api/.env.example avec les MEMES 4 noms mais des valeurs bidon.
    Lui est commite : il montre quels reglages il faut, sans les vrais secrets.

Verifier : `git status --short -uall .` dans api/ doit montrer `.env.example`
mais jamais `.env`.

12. creer src/config/env.ts (le chemin complet : api/src/config/env.ts)

```bash
mkdir -p src/config
```

Il charge dotenv et exporte un objet `config` :

- `import 'dotenv/config';` lit le `.env`
- `process.env.NOM` donne la valeur (toujours du TEXTE)
- `Number(process.env.PORT)` transforme le port en nombre
- cles : `port`, `databaseUrl`, `jwtSecret`, `jwtExpiresIn`

Pieges :

- syntaxe de l'objet : `export const config = { ... }` (il faut le `=`), et des VIRGULES entre les lignes (pas de `;`).
- mauvais emplacement : mon fichier etait dans `api/config/` au lieu de `api/src/config/`.
  Erreur de `npx tsc --noEmit` : `File ... is not under 'rootDir'`
  (le tsconfig dit que tout le code est dans src/).
  Correction : `mv config/env.ts src/config/env.ts` puis `rmdir config`.

Verifier : `npx tsc --noEmit` ne doit rien afficher.

13. creer src/config/db.ts : UN SEUL Pool, exporte (moins de 10 lignes)

- `import { Pool } from "pg";`
- `import { config } from "./env";`
- `export const pool = new Pool({ connectionString: config.databaseUrl });`

Tous les fichiers qui ont besoin de la base importent ce `pool`.

14. creer src/app.ts : construit l'application, ne la demarre PAS

- `import express from "express";`
- `const app = express();`
- `app.use(express.json());` (lit le JSON des requetes)
- `export default app;` (pas de `listen` ici)

Pourquoi 2 fichiers : les tests (Supertest) importent `app` sans ouvrir de port.

Piege : l'import depend de l'export.

- `export default app` -> `import app from "./app";` (sans accolades)
- `export const app` -> `import { app } from "./app";` (avec accolades)

15. creer src/server.ts : demarre l'application

```ts
import app from "./app";
import { config } from "./config/env";

const port = config.port || 3000;

app.listen(port, () => {
  console.log(`Server is running on port ${port}`);
});
```

`config.port || 3000` : si PORT manque dans le .env, `Number(undefined)` vaut NaN
(faux) et on retombe sur 3000.

Lancer (TOUJOURS dans api/) : `npm run dev`
La 1re ligne doit etre `> api@1.0.0 dev`. Ctrl+C pour arreter.

Piege du mauvais dossier :

- si je vois `ecoda-hello-world-ec04`, je lance le projet Hello World de la racine.
- cause : j'etais dans `partiel-from-scratch/` (ou plus haut). npm n'y trouve pas de
  package.json, il remonte et prend celui de `Entrainement_partiel/`.
- regle : les commandes `npm` se lancent dans `api/`, les commandes `docker compose`
  dans `partiel-from-scratch/`.
- le Hello World garde le port 3000 occupe : l'arreter (Ctrl+C) avant.
  Verifier : `ss -ltn | grep :3000`.

16. ajouter GET /health dans app.ts (avant `export default app`)

```ts
import { pool } from "./config/db";

app.get("/health", async (req, res) => {
  await pool.query("SELECT 1");
  res.status(200).json({ status: "ok" });
});
```

- `async` : permet d'utiliser `await`.
- `await pool.query("SELECT 1")` : teste la connexion a la base. Si la base est arretee,
  cette ligne echoue et la route ne repond plus "ok".
- `res.status(200).json({ ... })` : code 200 + reponse en JSON.

Piege : ma 1re version etait `res.send("OK ca marche")`. Elle repond 200 meme base
arretee (elle ne teste rien) et renvoie du texte au lieu de JSON.

Tester (2e terminal, le serveur tourne dans le 1er) :

```bash
curl -i http://localhost:3000/health
```

Attendu : `200`, `Content-Type: application/json` et `{"status":"ok"}`.
(Respecter la casse du sujet : "ok" en minuscules dans le kata.)

Test base arretee (dans partiel-from-scratch/) :

```bash
docker compose stop db
curl -i http://localhost:3000/health   # erreur attendue
docker compose start db
```

17. test base arretee (fait) : `/health` repond `500` en HTML avec le chemin du disque
    et l'adresse de la base. Defaut a corriger a l'etape 9 (gestionnaire d'erreurs : JSON propre).

## Les couches (MVC) : a savoir expliquer

```
   Toi (curl, navigateur)
          |   ^
          v   |
   +------------------+
   |   ROUTE          |   "/challenges" va vers le controller
   +------------------+
   |   CONTROLLER     |   parle HTTP (req, res, codes 200/400/404)
   +------------------+
   |   SERVICE        |   regles du metier
   +------------------+
   |   REPOSITORY     |   parle SQL ($1)
   +------------------+
          |   ^
          v   |
      Base de donnees
```

- La demande DESCEND : route, controller, service, repository, base.
- La reponse REMONTE par `return` : chaque couche rend son resultat a celle qui l'a appelee.
- Chacun se sert seulement de ce qu'il IMPORTE (le repository importe `pg`, le service
  importe le repository, le controller importe le service). Une couche ne connait jamais
  celle du dessus.
- A retenir : le repository parle a la base, le service decide, le controller parle HTTP.

18. repository : `src/repositories/challenge.repository.ts`

- classe `ChallengeRepository`, recoit le `Pool` dans le constructeur (`private pool: Pool`).
- `findAll()` : SELECT avec alias `goal_id AS "goalId"` (guillemets doubles obligatoires,
  sinon Postgres met en minuscules). Backticks pour ecrire le SQL sur plusieurs lignes.
- `findById(id)` : `WHERE id = $1` + `[id]` (jamais de concatenation : injection SQL).
  `return result.rows[0] ?? null` : null si le defi n'existe pas.

19. service : `src/services/challenge.service.ts`

- classe `ChallengeService`, recoit le `ChallengeRepository` dans le constructeur.
- `findAll()` et `findById(id)` appellent le repository et renvoient le resultat.
- Pas de `req` ni `res` ici : le service ne connait pas HTTP.
- Piege : une faute de casse (`findall` au lieu de `findAll`) compile, mais ce sont deux noms
  differents.

A faire ensuite : controller (fleches pour garder `this`), routes, branchement dans `app.ts`.

20. controller : `src/controllers/challenge.controller.ts`

- classe `ChallengeController`, recoit le `ChallengeService` dans le constructeur.
- imports : `Request` et `Response` depuis `"express"` (sans eux : erreur TS7006
  "implicitly has an any type").
- methodes ecrites en FONCTIONS FLECHEES (`findAll = async (req: Request, res: Response) => {}`)
  pour que `this` ne se perde pas quand on les passe a `router.get(...)`.
- `findAll` : `await this.challengeService.findAll()` puis `res.status(200).json(...)`.
- `findById`, dans cet ordre :
  1. `const id = Number(req.params.id)` (`req.params.id` est du TEXTE)
  2. `if (!Number.isInteger(id) || id <= 0)` : 400 + `return`
  3. appeler le service UNE seule fois
  4. `if (challenge === null)` : 404 + `return`
  5. sinon 200 avec le defi
- Pieges rencontres :
  - appeler le service AVANT de valider l'id : `abc` arrive jusqu'a la base (500 au lieu de 400) ;
  - `Number.isNaN(id)` laisse passer `1.5` : utiliser `!Number.isInteger(id)` ;
  - oublier le `return` apres une reponse d'erreur : le code continue et repond deux fois.

21. routes : `src/routes/challenge.routes.ts`

```ts
export function createChallengeRouter(controller: ChallengeController) {
  const router = Router();
  router.get("/", controller.findAll);
  router.get("/:id", controller.findById);
  return router;
}
```

- le routeur recoit le controller (on le lui donne, on ne le fabrique pas ici).
- chemins `"/"` et `"/:id"` : le prefixe `/challenges` est ajoute dans `app.ts`.
- `:id` : le deux-points = partie variable de l'URL (lue avec `req.params.id`).
- pas de `.bind` : les methodes fleches gardent `this`.

22. branchement dans `app.ts` : fabriquer les objets DANS L'ORDRE

```ts
const challengeRepository = new ChallengeRepository(pool);
const challengeService = new ChallengeService(challengeRepository);
const challengeController = new ChallengeController(challengeService);

app.use(express.json());
app.use("/challenges", createChallengeRouter(challengeController));
```

- ordre : pool, repository, service, controller, router (chacun a besoin du precedent).
- `new` fabrique un vrai objet a partir de la classe.
- Pieges rencontres : `"challenge"` ou `"challenges"` sans `/` devant = toutes les routes
  repondent 404. Aussi : `express.json()` laissee en commentaire par erreur.

23. tests (le serveur tourne dans `api/` avec `npm run dev`)

```bash
curl -i http://localhost:3000/challenges        # 200 + liste des 6 defis
curl -i http://localhost:3000/challenges/1      # 200 + le defi 1
curl -i http://localhost:3000/challenges/abc    # 400 {"message":"Invalid ID"}
curl -i http://localhost:3000/challenges/1.5    # 400
curl -i http://localhost:3000/challenges/-5     # 400
curl -i http://localhost:3000/challenges/999    # 404 {"message":"Challenge not found"}
```

- Le JSON contient `goalId` (camelCase) : l'alias SQL fonctionne.

Etape 8 terminee. A faire : etape 9 (404 sur URL inconnue + gestionnaire d'erreurs en JSON,
qui corrigera aussi le 500 en HTML quand la base est arretee), puis etape 10 (Supertest).

Question a savoir expliquer : "pourquoi `this` se perd ?" Reponse : quand on passe
`controller.findAll` sans les parentheses, la methode est separee de son objet et `this`
n'existe plus ; les fonctions fleches gardent le `this` de la classe.

24. etape 9 : les deux gestionnaires de fin, a la FIN de `app.ts` (apres toutes les routes)

```ts
import express, { Request, Response, NextFunction } from "express";

app.use((req: Request, res: Response) => {
  res.status(404).json({ error: "Not found" });
});

app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
});
```

- 404 attrape-tout : Express teste les routes dans l'ordre ; si aucune ne correspond, la
  demande arrive en bas. Il doit etre APRES les routes, sinon il attrape tout.
- gestionnaire d'erreurs : Express le reconnait a ses 4 PARAMETRES (`err, req, res, next`).
  Avec 3 parametres ce serait un autre type de fonction, ignore pour les erreurs.
- `console.error(err)` : le detail reste dans le terminal du serveur ; au client on ne donne
  qu'un message generique (pas de chemin de disque, pas d'adresse de base).
- Express 5 (version du projet) transmet tout seul au gestionnaire les erreurs des fonctions
  `async` : pas de try/catch ni de `next(error)` dans les controllers.
- Piege : la casse du message (`"Not found"` et non `"Not Found"`), un test peut comparer
  le texte exact.

Test base arretee (2 terminaux : serveur dans `api/`, commandes dans `partiel-from-scratch/`) :

```bash
docker compose stop db
curl -i http://localhost:3000/challenges        # 500 {"error":"Internal server error"}
docker compose start db
```

- Avant (etape 7) : page HTML avec le chemin du disque. Maintenant : JSON propre.
- `/challenges/abc` repond 400 meme base coupee (l'id est refuse avant d'appeler le service) ;
  `/nimportequoi` repond 404.
- Erreur de manip : ne pas coller la reponse de curl dans le terminal (il l'execute comme
  des commandes : "command not found").

25. etape 10 : premier test automatique, `api/tests/challenges.test.ts`

```ts
import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../src/app";

describe("API", () => {
  it("GET /challenges/abc renvoie 400", async () => {
    const response = await request(app).get("/challenges/abc");
    expect(response.status).toBe(400);
  });

  it("GET /route-inconnue renvoie 404", async () => {
    const response = await request(app).get("/route-inconnue");
    expect(response.status).toBe(404);
  });
});
```

- Vitest lance les tests, Supertest appelle l'`app` en memoire (sans demarrer le serveur) :
  c'est pour ca que `app.ts` et `server.ts` sont separes (les tests importent seulement `app`).
- Le fichier doit finir par `.test.ts`, sinon : "No test files found".
- `npm test` se lance dans `api/` (sinon "Missing script: test").
- Lire un test rouge : "expected 404 to be 418" = recu 404, attendu 418 (l'attente est fausse).
- Resultat : `2 passed (2)`.

Question du kata : pourquoi ces 2 tests passent meme si la base est arretee ?
Reponse : aucun n'atteint la base. `/challenges/abc` est refuse par le controller (400) avant
l'appel au service, et `/route-inconnue` est attrape par le 404 attrape-tout.

Kata de base termine (etapes 0 a 10). Reste : "Je sais l'expliquer ?" (5 questions a voix haute).

26. ajout d'une couche model : `src/models/challenge.model.ts`

```ts
export interface Challenge {
  id: number;
  goalId: number;
  title: string;
  difficulty: string;
  points: number;
}
```

- Le model DECRIT la forme d'une donnee (ici : a quoi ressemble un defi). Pas de logique, pas de SQL.
- Il n'est pas dans la chaine de la requete (route, controller, service, repository, base) :
  c'est un TYPE que les autres couches importent pour savoir ce qui circule.
- Utilite : autocompletion (`challenge.title`), fautes de frappe reperees avant de lancer le code,
  un seul endroit ou la forme d'un defi est ecrite.
- Dans le repository : `import { Challenge } from "../models/challenge.model";` puis

```ts
async findAll(): Promise<Challenge[]> {
  const result = await this.pool.query<Challenge>(`...`);
}
async findById(id: number): Promise<Challenge | null> { ... }
```

- `Promise<...>` : les methodes sont `async`, elles renvoient une promesse de ce type.
- `<Challenge>` apres `pool.query` : dit a `pg` quelle forme ont les lignes de `result.rows`
  (sans ca, `rows` est de type `any` et TypeScript ne verifie rien).
- `Challenge | null` : `findById` renvoie un defi OU `null` (defi introuvable).
- Les cles du type sont celles des ALIAS SQL (`goalId`, pas `goal_id`).
- Piege : le type n'existe qu'a la compilation, il ne verifie rien a l'execution. Si le SQL change
  et que le type n'est pas mis a jour, TypeScript ne le voit pas.
- Le service et le controller n'ont pas besoin de changer : ils recuperent le type tout seuls.

Verifier : `npx tsc --noEmit` ne doit pas signaler d'erreur dans `src/`.
