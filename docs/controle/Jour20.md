# Jour 20 – Consolider : SQL pur avec pg, transactions, Zod, Express 5

> Stack du partiel : Express 5 + TypeScript, PostgreSQL avec le driver `pg` (pas d'ORM), Redis avec `ioredis`, Docker Compose.
> Durée conseillée : 30 minutes, **sans** les fiches ni les corrections du Jour 19.
> Réponds dans les blocs `> Réponse :`. Pour les QCU, une seule bonne réponse.
> **Règle du jour :** avant de valider une requête SQL, fais la relecture en 3 points :
> 1. les noms de tables et de colonnes sont-ils **exactement** ceux du schéma ?
> 2. y a-t-il une **virgule** entre chaque colonne ?
> 3. les paramètres s'écrivent-ils `$1`, `$2` ?

On garde les tables d'Ecoda :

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

## Partie 1 – Échauffement : ce qu'on a vu hier (5 min)

### Q1. (QCU) Tu as modifié `db/init/02_tables.sql` pour ajouter une colonne. Quelle suite de commandes fait que PostgreSQL relise le script ?

- A. `npm run build` puis `npm run dev`
- B. `docker compose restart db`
- C. `docker compose down -v` puis `docker compose up -d db redis`
- D. `docker compose down` puis `docker compose up -d db redis`

> Réponse : C

### Q2. (QCU) Avec `pg`, la requête `SELECT * FROM challenges WHERE id = $1` ne trouve aucun défi. Que se passe-t-il ?

- A. `pool.query` lance une erreur « not found »
- B. `rows` vaut `null`
- C. `rows` vaut `[]` et `rows[0]` vaut `undefined`
- D. `rows` vaut `[undefined]`

> Réponse : C un select qui ne trouve rien ne lance jamais d'erreur. on decide quoi faire du  tableau vide

### Q3. (QCU) Quelle ligne est correcte en PostgreSQL ?

- A. `WHERE status = "validated"`
- B. `WHERE status = 'validated'`
- C. `SELECT first_name AS 'firstName'`
- D. `SELECT first_name AS firstName` (pour obtenir la clé `firstName` en JS)

> Réponse : B pour les autres des ""

### Q4. (QCU) `SELECT SUM(c.points) AS "totalPoints" ...` : que vaut `rows[0].totalPoints` côté TypeScript ?

- A. Un `number`
- B. Une `string`
- C. Un tableau
- D. Toujours `null`

> Réponse : B

### Q5. Pourquoi faut-il **4** paramètres à un middleware de gestion d'erreurs, même si `next` n'est pas utilisé ?

> Réponse : sinon ce n'est pas un middleware de  gestion d 'erreurs
oui trois normal req, res, nextFunction on ajouter err pour la gestion erreur

---

## Partie 2 – Chasse aux bugs SQL (7 min)

Chaque requête contient **des erreurs** (noms, syntaxe ou logique). Pour chacune : liste les erreurs, puis réécris la requête corrigée.

### Q6. Le profil (`GET /users/me`)

```sql
SELECT id, email, firstName AS "firstName", created_at AS "createdAt", password_hash
FROM user
WHERE id = S1;
```

> Erreurs : first_name(nom de colonne) / on ne renvoie pas le password_hash (faille secu) / table users
>et $1 pas S1
> Requête corrigée :
```sql
SELECT id,
      email,
      first_name as "firstName",
      created_at as "createdAt"
FROM users
WHERE id = $1;
```

### Q7. Les défis d'un objectif

```sql
SELECT id, title difficulty, points
FROM challenge
WHERE goal_id = $1
ORDER_BY points DESC;
```

> Erreurs : table challenges / virgule après title / ORDER BY et pas ORDER_BY / si on veut aussi rajouter goal_id on peut
>
> Requête corrigée :
```sql
SELECT id, 
      title,
      difficulty, 
      points
FROM challenges
WHERE goal_id = $1
ORDER BY points DESC;
    
```

### Q8. La progression

```sql
UPDATE user_goal
SET progress = LEAST(progress + 10, 100)
WHERE user_id = $1 AND goal_id = $2
RETURNING *;
```

> Erreurs (il y en a 3, dont une erreur de **logique** : relis la règle métier du Jour 19, Q9) :
>
> Requête corrigée :
```sql
UPDATE user_goals
SET progress_percent = LEAST(progress_percent + 10, 100)
WHERE user_id = $1 AND goal_id = $2
AND is_active = true
RETURNING *;
```

---

## Partie 3 – Nouvelles requêtes (8 min)

### Q9. Mes badges (`GET /me/badges`)

Écris la requête qui renvoie, pour l'utilisateur `$1`, le `code`, le `label` de chaque badge débloqué et sa date `unlockedAt`, du plus récent au plus ancien.

> Réponse :
```sql
SELECT 
  b.code,
  b.label,
  ub.unlocked_at AS "unlockedAt"
FROM user_badges ub
JOIN badges b ON ub.badge_id = b.id
WHERE ub.user_id = $1
ORDER BY ub.unlocked_at DESC
```

### Q10. Mes points (`GET /me/points`)

Écris la requête qui renvoie **le total de points** de l'utilisateur `$1` : la somme des `points` des défis de ses actions **`validated`**.

Contraintes :
- le résultat doit s'appeler `totalPoints` côté JS ;
- ce doit être un **nombre** en TypeScript (pense à la Q4) ;
- si l'utilisateur n'a aucune action, on veut `0`, pas `null`.

Indice : il existe une fonction SQL qui renvoie la **première valeur non nulle** parmi plusieurs.

> Réponse :
```sql
SELECT  COALESCE(SUM(c.points),0)::int AS "totalPoints"
FROM challenges_actions ca
JOIN challenges c ON ca.challenges_action = c.id
WHERE ca.user_id = $1
    AND ca.status = 'validated';
```

### Q11. Nombre d'actions par objectif

Écris la requête qui renvoie, pour l'utilisateur `$1`, chaque objectif (`slug`) avec le **nombre** de ses actions validées dans cet objectif, appelé `count` (un nombre côté JS).

Indice : il faut passer par `challenge_actions` → `challenges` → `goals`, et regrouper.

> Réponse :
```sql
SELECT
    g.slug,
    COUNT(*)::int AS count
FROM challenge_actions ca
JOIN challenges c ON ca.challenge_id = c.id
JOIN goals g ON c.goal_id = g.id
WHERE ca.user_id = $1
AND ca.status = 'validated'
GROUP BY g.id, g.slug;
```

### Q12. (QCU) Dans la Q11, tu as un `COUNT(...)` et un `g.slug` dans le `SELECT`. Que faut-il ajouter pour que PostgreSQL accepte la requête ?

- A. `ORDER BY g.slug`
- B. `GROUP BY g.slug`
- C. `DISTINCT g.slug`
- D. Rien

> Réponse :

---

## Partie 4 – Transaction (5 min)

### Q13. Écris, **sans regarder le Jour 19**, la fonction complète :

```ts
async function validateChallenge(userId: number, challengeId: number) {
  // 1. réserver une connexion
  // 2. ouvrir la transaction
  // 3. insérer l'action validated (requête de la Q8 du Jour 19) et récupérer la ligne
  // 4. valider la transaction
  // 5. en cas d'erreur : annuler et relancer l'erreur
  // 6. dans tous les cas : rendre la connexion
  // 7. renvoyer l'action créée
}
```

> Réponse :
```ts

```

### Q14. (QCU) Dans ta fonction, tu écris par erreur `pool.query(...)` pour l'`INSERT` au lieu de `client.query(...)`. Que se passe-t-il ?

- A. Erreur TypeScript
- B. Rien, ça revient au même
- C. L'`INSERT` peut partir sur une autre connexion, donc hors de la transaction : un `ROLLBACK` ne l'annulera pas
- D. PostgreSQL refuse la requête

> Réponse :

---

## Partie 5 – Zod et Express (5 min)

### Q15. Écris le schéma Zod des **paramètres** de `GET /challenges/:id` (`id` entier positif) et le type qui en découle.

Attention : d'où vient `id`, et quel est son type quand Express le lit ?

> Réponse :
```ts

```

### Q16. Que renvoie `schema.safeParse(req.query)` dans les deux cas ? Complète.

> Données valides : `{ success: ____, ____: ... }`
>
> Données invalides : `{ success: ____, ____: ... }`

### Q17. Remets dans l'ordre les middlewares de `GET /me/points`, puis donne le code HTTP renvoyé par chacun s'il bloque la requête.

- a. le contrôleur `getMyPoints`
- b. le middleware d'authentification
- c. le middleware de gestion d'erreurs

> Ordre :
>
> Codes :

### Q18. (QCU) Le contrôleur `getMyPoints` fait `await pool.query(...)` et PostgreSQL est arrêté. Avec Express 5, sans `try/catch`, quel code reçoit le client ?

- A. 400
- B. 404
- C. 500, renvoyé par le middleware de gestion d'erreurs
- D. Aucun, la requête reste bloquée

> Réponse :
