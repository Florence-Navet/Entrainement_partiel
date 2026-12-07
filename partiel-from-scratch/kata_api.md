# Kata – Monter son API de zéro (TypeScript + Express 5 + pg)

> **But :** partir d'un dossier vide et arriver à une API rangée en classes (MVC), branchée sur la base fournie, avec un premier test qui passe.
> **Pourquoi :** au partiel, seule la base de données est fournie. Le projet back-end, c'est toi qui le crées au début de l'épreuve.
> **Règle du kata :** cette fiche donne **les étapes**, pas le code. C'est toi qui écris tout. Si tu bloques, cherche dans la doc officielle (Express, `pg`, Vitest), dans tes fiches (`docs/FichesRevision/`), puis demande un indice à Claude (pas la solution).
> **Objectif de temps :** 1er essai sans limite. 2e essai en moins de 45 min. 3e essai en moins de 30 min.

Chronomètre de départ : ______ Fin : ______

Les encadrés **« Mon déroulé »** sont mes notes du 1er essai (4 décembre 2026) : les commandes que j'ai tapées et les pièges où je suis tombée. Ils me servent pour le 2e essai.

---

## Avant de commencer (hors chrono)

- Branche : `feat/partiel-from-scratch` (`git branch --show-current`).
- Dossier : `~/projets/Entrainement_partiel/partiel-from-scratch/`.
- La « base fournie » est déjà là : `docker-compose.yml` et `db/init/` (PostgreSQL 16 + pgAdmin).
- Les conteneurs du Hello World sont arrêtés (sinon le port 5432 est pris) :
  `docker stop ecoda_hello_postgres ecoda_hello_redis`.
- Pour recommencer le kata à zéro : supprimer le dossier `api/`. La base, on n'y touche pas.

Arborescence visée :

```
partiel-from-scratch/
├── docker-compose.yml   ← fourni
├── db/init/             ← fourni
└── api/                 ← mon projet back
```

---

## Étape 0 – Découvrir la base fournie (5 min)

1. Lance la base : `docker compose up -d` (dans `partiel-from-scratch/`).
2. Entre dans `psql` : `docker exec -it ecoda_partiel_postgres psql -U ecoda_user -d ecoda`
   (ou avec pgAdmin sur `http://localhost:5050`).
3. Liste les tables, puis regarde les colonnes de 2 ou 3 tables.

**Terminé quand :** je sais écrire sur papier le nom des tables et de leurs colonnes principales.

> Commandes `psql` utiles : `\l`, `\c nom_base`, `\dt`, `\d nom_table`, `\q`.

### Mon déroulé

```bash
docker compose up -d
docker exec -it ecoda_partiel_postgres psql -U ecoda_user -d ecoda
```

Dans psql (pas de `;` après les commandes en `\`) :

```
\dt
\d challenges
\d users
\q
```

Les 7 tables : `badges`, `challenge_actions`, `challenges`, `goals`, `user_badges`, `user_goals`, `users`.

Colonnes de `challenges` : `id`, `goal_id`, `title`, `difficulty`, `points`.

- Piège : `challenges.goal_id` est la clé étrangère vers `goals.id`. Ce n'est pas `challenges.id`, qui est l'identifiant du défi lui-même.
- Dans une jointure : `ON goals.id = challenges.goal_id`.

---

## Étape 1 – Le dossier du projet (3 min)

1. Crée un dossier `api/` dans `partiel-from-scratch/`, **à côté** de `docker-compose.yml` et `db/` (pas dedans).
2. Dans `api/`, initialise npm.
3. Crée `api/.gitignore` avec au minimum : `node_modules`, `.env`, `dist`, `coverage`.

**Piège :** pas de `git init` ici. Le dossier est déjà dans le dépôt `Entrainement_partiel`. Un `git init` créerait un dépôt dans le dépôt.
(Le jour du partiel, si ton dossier n'est pas déjà un dépôt Git, là tu fais `git init`.)

**Terminé quand :** `git status` ne montre ni `node_modules` ni `.env`.

### Mon déroulé

```bash
mkdir api
cd api
npm init -y
```

- `npm init -y` crée `package.json` (la fiche d'identité du projet) en répondant « oui » à toutes les questions.
- `.gitignore` : une valeur par ligne (`node_modules`, `.env`, `dist`, `coverage`).
- Vérification : `git status --short -uall` dans `api/` ne doit lister que `.gitignore` et `package.json` (puis `package-lock.json` après l'étape 2).
- Piège : `git status` depuis `partiel-from-scratch/` affiche juste `./` tant que tout le dossier est non suivi. Ça ne prouve rien sur `api/`. Il faut regarder avec `-uall`.

---

## Étape 2 – Les dépendances (3 min)

Installe (dans `api/`) :

| Pour quoi | Paquets |
|---|---|
| l'API | `express`, `pg`, `dotenv` |
| plus tard dans l'épreuve | `bcryptjs`, `jsonwebtoken`, `zod` |
| le développement | `typescript`, `tsx`, `@types/node`, `@types/express`, `@types/pg` |
| les tests | `vitest`, `supertest`, `@types/supertest` |

**Piège :** les paquets de développement s'installent avec `-D`.

**Terminé quand :** les deux listes `dependencies` et `devDependencies` du `package.json` sont remplies.

### Mon déroulé

Il faut être **dans `api/`** (`pwd` doit finir par `/api`), sinon npm installe au mauvais endroit.

```bash
npm install express pg dotenv bcryptjs jsonwebtoken zod
npm install -D typescript tsx @types/node @types/express @types/pg vitest supertest @types/supertest
```

- Forme générale : `npm install [-D] paquet1 paquet2 ...` (les « paquet » sont de vrais noms séparés par des espaces).
- Piège 1 : j'avais écrit `@types/pq` au lieu de `@types/pg` (`pg` comme PostgreSQL, avec un **g**). Résultat : erreur `404 Not Found` et **rien** n'est installé. Il faut corriger la faute et relancer toute la commande.
- Piège 2 : `npm warn install-scripts … esbuild` est un simple avertissement. On l'ignore.
- `package-lock.json` apparaît tout seul : il fige les versions, on le garde.
- Vérification : `cat package.json` doit montrer `dependencies` (6 paquets) et `devDependencies` (8 paquets).

---

## Étape 3 – TypeScript et les scripts (5 min)

1. Crée le `tsconfig.json` avec la commande de TypeScript prévue pour ça.
2. Vérifie ou règle : `rootDir` → `src`, `outDir` → `dist`, `strict` à `true`, `esModuleInterop` à `true`.
3. Dans `package.json`, ajoute 4 scripts :
   - `dev` : lance `src/server.ts` avec `tsx`, en mode « watch » ;
   - `build` : compile avec `tsc` ;
   - `start` : lance `dist/server.js` avec `node` ;
   - `test` : lance Vitest une seule fois (pas en mode watch).

**Terminé quand :** je sais dire à quoi sert chacun des 4 scripts.

### Mon déroulé

```bash
npx tsc --init
```

- Piège : c'est **`npx`** (avec un x), pas `npm tsc`. `npm` ne connaît pas la commande `tsc` et répond « Unknown command ». `npx` lance un outil installé dans le projet.
- Le fichier est créé dans `api/`, à côté de `package.json`.
- Les lignes qui commencent par `//` sont des commentaires : pour activer un réglage, on enlève le `//`.

Réglages que j'ai mis dans `tsconfig.json` :

| Réglage | Valeur | Rôle |
|---|---|---|
| `rootDir` | `"./src"` | où est mon code |
| `outDir` | `"./dist"` | où va le JavaScript traduit |
| `types` | `["node"]` | TypeScript connaît les mots de Node (`process`…) |
| `strict` | `true` | vérifications de types strictes |
| `esModuleInterop` | `true` | import propre de `express` et `pg` |

`esModuleInterop` n'existait pas dans le fichier généré : je l'ai ajouté moi-même. J'ai aussi retiré `jsx` (inutile sans React).

Les 4 scripts dans `package.json` :

| Script | Commande | Rôle |
|---|---|---|
| `dev` | `tsx watch src/server.ts` | lance le TypeScript directement, relance à chaque modification (pour coder) |
| `build` | `tsc` | traduit `src/` en JavaScript dans `dist/` |
| `start` | `node dist/server.js` | lance le JavaScript traduit (production) |
| `test` | `vitest run` | lance les tests **une seule fois** (sans `run`, Vitest reste en mode watch) |

Piège : attention aux virgules entre les scripts (pas après le dernier). Une virgule oubliée ou en trop casse le JSON.

Vérification : `npx tsc --showConfig` affiche les réglages sans erreur rouge.

---

## Étape 4 – Les réglages dans `.env` (3 min)

1. Crée `api/.env` avec : `PORT`, `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`.
2. Crée `api/.env.example` avec les **mêmes noms**, mais des valeurs bidon.
3. Crée `src/config/env.ts` : il charge `dotenv` et exporte un objet `config` avec ces 4 valeurs.

**Indice :** le format de `DATABASE_URL` est `postgres://utilisateur:motdepasse@localhost:5432/nom_base`. Les vraies valeurs sont dans `partiel-from-scratch/docker-compose.yml` (bloc `environment` du service `db`).

**Terminé quand :** aucun mot de passe n'est écrit en dur ailleurs que dans `.env`.

### Mon déroulé

_À compléter._

---

## Étape 5 – La connexion à la base (3 min)

Crée `src/config/db.ts` : il crée **un seul** `Pool` de `pg` avec `config.databaseUrl`, et l'exporte.

**Terminé quand :** le fichier fait moins de 10 lignes.

### Mon déroulé

_À compléter._

---

## Étape 6 – `app.ts` et `server.ts` (5 min)

1. `src/app.ts` : crée l'application Express, active la lecture du JSON, et **exporte** `app`. Pas de `listen` ici.
2. `src/server.ts` : importe `app` et appelle `listen` sur `config.port`, avec un `console.log` de l'adresse.

**Question à te poser :** pourquoi séparer les deux fichiers ? (indice : Supertest)

**Terminé quand :** `npm run dev` affiche ton message, sans erreur.

### Mon déroulé

_À compléter._

---

## Étape 7 – `GET /health` (3 min)

Dans `app.ts`, ajoute `GET /health` : elle fait `SELECT 1` dans la base et répond `200 { "status": "ok" }`.

**Test :** `curl -i http://localhost:3000/health`

**Terminé quand :** tu as un 200. Arrête ensuite la base (`docker compose stop db`) et rappelle la route : tu dois voir une erreur (on la gère à l'étape 9). Relance la base avec `docker compose start db`.

### Mon déroulé

_À compléter._

---

## Étape 8 – Une ressource en MVC avec des classes (15 min)

Ressource : les défis (table `challenges`). Crée 4 fichiers :

| Fichier | Contient | Règle |
|---|---|---|
| `src/repositories/challenge.repository.ts` | une classe `ChallengeRepository`, qui reçoit le `Pool` dans son constructeur | **seul** endroit avec du SQL ; requêtes avec `$1` ; renvoie du camelCase |
| `src/services/challenge.service.ts` | une classe `ChallengeService`, qui reçoit le repository dans son constructeur | la logique métier, sans `req` ni `res` |
| `src/controllers/challenge.controller.ts` | une classe `ChallengeController`, qui reçoit le service dans son constructeur | lit `req`, choisit le code HTTP, répond avec `res` |
| `src/routes/challenge.routes.ts` | un `Router` | branche les chemins sur les méthodes du contrôleur |

Les deux routes à écrire :

- `GET /challenges` → `200` avec la liste ;
- `GET /challenges/:id` → `400` si l'id n'est pas un entier positif, `404` s'il n'existe pas, sinon `200`.

Dans `app.ts`, crée les objets **dans l'ordre** (repository → service → contrôleur), puis branche les routes.

**⚠️ Piège classique :** si tu passes `controller.findAll` à `router.get(...)`, le mot `this` est perdu à l'intérieur de la méthode, et tu as l'erreur `Cannot read properties of undefined`. Deux parades : écrire les méthodes du contrôleur en fonctions fléchées, ou utiliser `.bind(controller)`. Choisis-en une et sache l'expliquer.

**Test :**

```bash
curl -i http://localhost:3000/challenges
curl -i http://localhost:3000/challenges/1
curl -i http://localhost:3000/challenges/abc
curl -i http://localhost:3000/challenges/9999
```

**Terminé quand :** tu obtiens 200, 200, 400 et 404.

### Mon déroulé

_À compléter._

---

## Étape 9 – Les deux gestionnaires de fin (3 min)

À la fin de `app.ts` :

1. le 404 « attrape-tout » : `{ "error": "Not found" }` ;
2. le gestionnaire d'erreurs (avec **4** paramètres) : `500 { "error": "Internal server error" }`, et le détail seulement dans `console.error`.

**Test :** arrête la base (`docker compose stop db`) et appelle `/challenges` → `500`, et pas de plantage du serveur. Relance la base ensuite.

### Mon déroulé

_À compléter._

---

## Étape 10 – Le premier test (5 min)

Crée `tests/challenges.test.ts` avec Supertest :

1. `GET /challenges/abc` → `400` ;
2. `GET /route-inconnue` → `404`.

**Question :** pourquoi ces deux tests passent même si la base est arrêtée ?

**Terminé quand :** `npm test` est vert.

> **À partir du 2e essai (TDD) :** écris ce fichier de test **avant** l'étape 8. Lance `npm test` : il est rouge. Puis code l'étape 8 jusqu'au vert.

### Mon déroulé

_À compléter._

---

## Après le kata : je sais l'expliquer ?

Réponds à voix haute, comme si le surveillant te le demandait :

1. À quoi sert chaque couche : repository, service, contrôleur, route ?

   **Réponse :** la demande descend (route → contrôleur → service → repository → base) et la réponse remonte par `return`.
   - **Route** : associe une URL et une méthode HTTP à une méthode du contrôleur (`GET /challenges/:id`).
   - **Contrôleur** : parle HTTP. Il lit `req`, valide l'id, choisit le code (200, 400, 404) et répond avec `res`.
   - **Service** : les règles du métier. Il ne connaît ni `req` ni `res`.
   - **Repository** : parle SQL. C'est le seul endroit où il y a des requêtes.
   - Chaque couche ne connaît que celle du dessous : « connaître » = avoir un `import`. Le repository importe `pg`, le service importe le repository, le contrôleur importe le service.
   - Le **model** (`Challenge`) n'est pas une couche de la chaîne : c'est un type que les autres importent pour savoir à quoi ressemble un défi.

2. Pourquoi `$1` et pas une concaténation dans le SQL ?

   **Réponse :** pour éviter l'injection SQL. Avec `WHERE id = $1` et `[id]`, `pg` envoie la requête et la valeur séparément : la valeur reste une donnée, jamais du SQL. Si je concatène `"... WHERE id = " + id`, quelqu'un peut écrire du SQL à la place de l'id (`1; DROP TABLE challenges`) et il sera exécuté.

3. Pourquoi `app.ts` et `server.ts` sont séparés ?

   **Réponse :** `app.ts` construit l'application et l'exporte, sans `listen`. `server.ts` importe `app` et ouvre le port. Les tests (Supertest) importent seulement `app` et l'appellent en mémoire : pas de port ouvert, pas de conflit si le serveur tourne déjà, et c'est plus rapide.

4. Pourquoi le `this` se perd, et comment tu l'as réglé ?

   **Réponse :** quand j'écris `router.get("/", controller.findAll)`, je passe la méthode **sans les parenthèses** : elle est détachée de son objet, donc `this` n'existe plus et `this.challengeService` donne `Cannot read properties of undefined`. Je l'ai réglé en écrivant les méthodes du contrôleur en **fonctions fléchées** (`findAll = async (req, res) => {}`), qui gardent le `this` de la classe. L'autre solution est `.bind(controller)`.

5. Qu'est-ce qui empêche `.env` d'arriver sur GitHub ?

   **Réponse :** le fichier `api/.gitignore`, qui contient `.env` : Git ignore ce fichier, il n'apparaît même pas dans `git status`. Je commite à la place `.env.example`, qui a les mêmes noms de variables mais des valeurs bidon, pour montrer quels réglages sont nécessaires sans donner les vrais secrets. Vérification : `git status --short -uall` ne doit jamais montrer `.env`.

---

## Mes temps

| Essai | Date | Temps | Où j'ai bloqué |
|---|---|---|---|
| 1 | | | |
| 2 | | | |
| 3 | | | |
