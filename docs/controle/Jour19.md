# Révision – Jour 2 : SQL pur avec pg, Docker, Zod, Express 5

> Stack du partiel : Express 5 + TypeScript, PostgreSQL avec le driver `pg` (pas d'ORM), Redis avec `ioredis`, Docker Compose.
> Durée conseillée : 25 à 30 minutes, sans regarder la doc.
> Réponds dans les blocs `> Réponse :`. Pour les QCU, une seule bonne réponse. Pour les QCM, une ou plusieurs.
> On garde les tables d'Ecoda (colonnes simplifiées) :

```sql
users (id, email, password_hash, first_name, created_at)
goals (id, slug, label)
user_goals (user_id, goal_id, is_active, progress_percent, started_at)
challenges (id, goal_id, title, difficulty, points)
challenge_actions (id, user_id, challenge_id, action_date, status, validated_at)
badges (id, code, label)
user_badges (user_id, badge_id, unlocked_at)   -- UNIQUE (user_id, badge_id)
```

---

## Partie 1 – Docker Compose (PostgreSQL + Redis)

### Q1. (QCU) À quoi sert `docker compose down -v` ?

- A. À arrêter les conteneurs sans rien supprimer
- B. À supprimer les conteneurs et les volumes, donc les données de la base
- C. À mettre à jour les images Docker
- D. À arrêter seulement Redis

> Réponse : B

### Q2. Le README du projet de test dit de faire `docker compose down -v` avant de lancer le socle du partiel. Pourquoi ?

> Réponse : pour partir sur une base vide pour éviter que postgré réutilise d'anciennes donnees et d'anciennes tables

### Q3. (QCU) Tu lances `npm run dev` et tu obtiens `ECONNREFUSED 127.0.0.1:5432`. Que se passe-t-il ?

- A. Le mot de passe PostgreSQL est faux
- B. La table n'existe pas
- C. Le conteneur PostgreSQL ne tourne pas (ou pas sur ce port)
- D. Redis est arrêté

> Réponse : B

Quelle commande relance seulement la base et Redis ?

> Réponse : docker compose up -d db redis

### Q4. Les scripts SQL placés dans `db/init/` créent les tables au démarrage du conteneur PostgreSQL. Tu modifies un de ces scripts, tu relances, et la table n'a pas changé. Pourquoi ? Que fais-tu ?

> Réponse : docker compose down -v puis docker compose up -d db redis

---

## Partie 2 – SQL pur avec pg

### Q5. (QCU) Avec `pg`, que contient `rows` ici ?

```ts
const { rows } = await pool.query(
  "SELECT id, email FROM users WHERE id = $1",
  [userId]
);
```

- A. Un seul objet `{ id, email }`, ou `null`
- B. Un tableau d'objets, vide si rien n'est trouvé
- C. Le nombre de lignes trouvées
- D. Une chaîne JSON

> Réponse : B

Comment récupères-tu un seul utilisateur, et comment sais-tu qu'il n'existe pas ?

> Réponse : pas de ligne trouvé = une tableau vide

### Q6. Les colonnes sont en snake_case, le contrat d'API en camelCase

Écris la requête de `GET /users/me` qui renvoie directement `id`, `email`, `firstName` et `createdAt`, sans `password_hash`.

Attention : en PostgreSQL, un alias en camelCase a besoin d'une écriture particulière.

> Réponse :
```sql
SELECT id, 
        email, 
        first_name as "firstName",
        created_at as "createdAt"
FROM USERS
WHERE id = $1;
```

### Q7. (QCU) Pourquoi `AS "firstName"` et pas `AS firstName` ?

- A. Les deux marchent pareil
- B. Sans guillemets doubles, PostgreSQL met le nom en minuscules : on obtient `firstname`
- C. Les guillemets doubles servent à écrire du texte
- D. C'est obligatoire pour tous les alias

> Réponse : B

### Q8. Insérer et récupérer la ligne créée

Écris la requête qui insère une action `validated` pour l'utilisateur `$1` et le défi `$2`, à la date du jour (côté PostgreSQL), avec `validated_at` à maintenant, et qui **renvoie** la ligne créée en une seule requête.

> Réponse :
```sql
INSERT INTO challenge_actions (user_id, challenge_id, status, action_date, validated_at)
VALUES ($1, $2, 'validated', CURRENT_DATE, NOW())
RETURNING id, status, action_date, validated_at;
```
ou 
RETURNING *

### Q9. Mettre à jour la progression

Écris la requête qui augmente de 10 la progression de l'objectif `$2` pour l'utilisateur `$1`, sans dépasser 100, seulement si l'objectif est suivi (`is_active = true`).

Indice : il existe une fonction SQL qui renvoie la plus petite de deux valeurs.

> Réponse :
```sql
UPDATE user_goals
SET progress_percent = LEAST(progress_percent + 10, 100)
WHERE user_id  = $1
  AND goal_id = $2
  and is_active = true
RETURNING *;
```

### Q10. Attribuer un badge sans doublon

La table `user_badges` a une contrainte `UNIQUE (user_id, badge_id)`.

1. Que se passe-t-il si tu fais un `INSERT` simple pour un badge déjà débloqué ?
2. Complète la requête pour qu'elle ne fasse rien si le badge existe déjà, et qu'elle renvoie une ligne seulement s'il vient d'être ajouté.

```sql
INSERT INTO user_badges (user_id, badge_id, unlocked_at)
VALUES ($1, $2, now())
/* à compléter */
```

3. Comment savoir, côté TypeScript, si le badge vient d'être débloqué (pour le mettre dans `newBadges`) ?

> Réponse :
> 1. Postgré refuse l'insertion et lance une erreur de violation de contrainte unique
> 2. 
```sql
INSERT INTO user_badges (user_id, badge_id, unlocked_at)
VALUES ($1, $2, now())
ON CONFLICT (user_id, badge_id) DO NOTHING
RETURNING user_id AS "user_id", badge_id AS "badge_id", unlocked_at AS "unlockedAt"
```
> 3. Je regarde si rows contient une ligne. Si le badge vient d'être ajouté, le RETURNING renvoie 1 ligne. S'il existait déjà, le DO NOTHING ne renvoie aucune ligne

### Q11. Le journal de bord

Écris la requête de `GET /actions` : toutes les actions de l'utilisateur `$1`, avec le titre et les points du défi, triées par `action_date` puis `id`, de la plus récente à la plus ancienne.

> Réponse :
```sql
SELECT
  a.id,
  a.action_date as "actionDate",
  a.status,
  c.title as "challengeTitle",
  c.points
FROM challenge_actions a
JOIN challenges c on a.challenge_id = c.id
WHERE a.user_id = $1
ORDER BY a.action_date DESC, a.Id DESC;
```

### Q12. Les transactions

`POST /actions` fait plusieurs requêtes : insérer l'action, mettre à jour la progression, ajouter des badges.

1. Que se passe-t-il sans transaction si la 2e requête plante ?
2. Pourquoi ce code ne fait PAS une vraie transaction ?

```ts
await pool.query("BEGIN");
await pool.query("INSERT INTO challenge_actions ...");
await pool.query("COMMIT");
```

3. Complète la bonne version :

```ts
const client = /* a. */;
try {
  await client.query("BEGIN");
  // requêtes métier avec client.query(...)
  await client.query(/* b. */);
} catch (error) {
  await client.query(/* c. */);
  throw error;
} finally {
  /* d. */
}
```

> Réponse :
> 1. La premiere requete est enregistré mais la progression de la maj est stoppé et les badges non attribuées
> 2. 
    un pool contient plusieurs connexions POSTGRESQL. chaque pool.query prend n'importe quelle connxion libre et la rend aussitot.
    BEGIN, INSERT, et COMMIT peuvent donc partiru sur trois connexions differentes
> 3. a = await pool.connect();
    b = await.query("COMMIT");
    c = await.query("ROLLBACK");*
    d = client.release() -> rend la connexion au pool ( sans ça la conexion reste reservée pour toujours

```SQL
const client = await pool.connect();      // a. réserver UNE connexion
try {
  await client.query("BEGIN");
  // requêtes métier avec client.query(...)
  await client.query("COMMIT");           // b. tout valider
} catch (error) {
  await client.query("ROLLBACK");         // c. tout annuler
  throw error;                            // Express 5 → middleware d'erreurs
} finally {
  client.release();                       // d. rendre la connexion au pool
}
```

### Q13. (QCU) `SELECT COUNT(*) AS total FROM challenge_actions` avec `pg`. Que vaut `rows[0].total` en TypeScript ?

- A. Le nombre `7`
- B. La chaîne `"7"`
- C. `null`
- D. Un tableau

> Réponse : B
Pourquoi, et comment tu le corriges ?

> Réponse : B. 
1. SELECT COUNT(*)::int AS total FROM challenge_actions;
ou
2. const total = Number(rows[0].total);

---

## Partie 3 – Zod

### Q14. (QCU) Différence entre `schema.parse(data)` et `schema.safeParse(data)` ?

- A. Aucune
- B. `parse` lance une erreur si les données sont invalides ; `safeParse` renvoie un objet avec `success` à `true` ou `false`
- C. `safeParse` protège contre l'injection SQL
- D. `parse` ne marche qu'avec des chaînes

> Réponse : B

### Q15. Écris le schéma Zod du corps de `POST /actions` (`challengeId` entier positif) et le type TypeScript qui en découle.

> Réponse :
```ts
import {z} from zod;

const createActionSchema = z.object({
  challengeId: z.number().int().positive(),
});

type CreateActionBody = z.infer<typeof createActionSchema>;



```

### Q16. `GET /challenges?goalId=1` : `z.object({ goalId: z.number() })` échoue toujours. Pourquoi ? Que faut-il écrire, sachant que `goalId` est facultatif ?

> Réponse : car zod attend un nb et on lui donne une chaine

---

## Partie 4 – Express 5

### Q17. (QCU) Dans Express 5, un contrôleur `async` lance une erreur (par exemple la base plante). Que se passe-t-il ?

- A. Le serveur s'arrête
- B. La requête reste bloquée sans réponse
- C. Express 5 transmet l'erreur au middleware de gestion d'erreurs, sans `try/catch` ni `next(err)` obligatoire
- D. Express renvoie automatiquement `400`

> Réponse : c

### Q18. Comment Express reconnaît-il un middleware de gestion d'erreurs ? Écris sa signature.

> Réponse : grace au nombre de parametre de sa fonction err, req, res et next

```ts
import {Request, Response, NextFunction} from "express";

app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
  console.error(err);
  res.status(500).json({error: "Erreur interne du serveur"});
})
```

### Q19. Remets dans le bon ordre la chaîne de `POST /actions`

- a. le contrôleur `createAction`
- b. le rate limiting Redis
- c. le middleware d'authentification
- d. la validation Zod du corps

> Réponse :aucune idee
c - authentification : lit JWT/fait la requete
b - rate limiting : compte les validations user dans Redis avec une clé(pour construire cette clé, il faut connaitre l'user donc après l'auth) Trop de requete 429
d - validation zod - avant le controleur. verifie si challengeId valide. sinon - 400. Le controleur reçoit alors ses données propres
a - le controleur : c'est lui qui fait le job : insere en base, maj la progression, donne les badges. appelle après les verif