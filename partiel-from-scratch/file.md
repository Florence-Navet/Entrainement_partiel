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
