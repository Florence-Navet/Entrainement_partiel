# Fiche : requêtes SQL (base `ecoda`)

Toutes les requêtes ci-dessous sont testées sur la base d'entraînement.

## Rappel de la base

```
users(id, email, password_hash, first_name, role, created_at)
goals(id, slug, label)
user_goals(user_id, goal_id, is_active, progress_percent, started_at)   -- PK (user_id, goal_id)
challenges(id, goal_id, title, difficulty, points)
challenge_actions(id, user_id, challenge_id, action_date, status, validated_at)
badges(id, code, label)
user_badges(user_id, badge_id, unlocked_at)                             -- UNIQUE (user_id, badge_id)
```

- `difficulty` : `easy`, `medium`, `hard`.
- `status` d'une action : `pending`, `validated`, `rejected`.
- `role` : `user` ou `admin`.
- Les requêtes SQL finissent toujours par `;`. Sans `;`, psql attend la suite (l'invite devient `ecoda-#`).

---

## 1. Lire (SELECT)

### Choisir des colonnes

```sql
SELECT id, email, first_name, role FROM users;
```

Je liste les colonnes qui m'intéressent. `SELECT *` renverrait aussi `password_hash`, donc je l'évite.

Piège : sans virgule, le deuxième nom devient un alias.

```sql
SELECT first_name role FROM users;
-- = SELECT first_name AS role FROM users;
-- la colonne s'appelle "role" mais contient les prénoms
```

### Filtrer et trier

```sql
SELECT id, title, points
FROM challenges
WHERE difficulty = 'easy'
ORDER BY points DESC, title;
```

- `WHERE` : garde seulement les lignes qui respectent la condition.
- `ORDER BY points DESC, title` : d'abord les plus gros points, puis l'ordre alphabétique en cas d'égalité.

### Combiner des conditions

```sql
SELECT title, difficulty, points
FROM challenges
WHERE (difficulty = 'easy' OR difficulty = 'medium')
  AND points BETWEEN 10 AND 20;
```

- `AND` / `OR` : et / ou. Les parenthèses évitent les mauvaises surprises (`AND` passe avant `OR`).
- `BETWEEN 10 AND 20` : de 10 à 20, bornes incluses.

```sql
-- IN : une liste de valeurs possibles
SELECT title FROM challenges WHERE difficulty IN ('medium', 'hard');

-- IS NULL : tester l'absence de valeur (jamais = NULL)
SELECT id, user_id, status FROM challenge_actions WHERE validated_at IS NULL;
```

### Pagination

```sql
SELECT id, email FROM users ORDER BY id LIMIT 2 OFFSET 2;
```

`LIMIT 2` : 2 lignes maximum. `OFFSET 2` : en sautant les 2 premières. Toujours avec un `ORDER BY`, sinon l'ordre n'est pas garanti.

### Rechercher dans un texte

```sql
SELECT title FROM challenges WHERE title ILIKE '%vélo%';
```

`ILIKE` = comme `LIKE` mais sans tenir compte des majuscules. `%` remplace n'importe quelle suite de caractères.

### Valeurs distinctes

```sql
SELECT DISTINCT difficulty FROM challenges;
```

`DISTINCT` supprime les doublons dans le résultat.

### Calculer une colonne et la transformer

```sql
SELECT title,
       points,
       points * 2 AS "pointsDoubles",
       UPPER(title) AS "titreMajuscules",
       LENGTH(title) AS longueur
FROM challenges;
```

Les opérateurs (`*`, `+`) et les fonctions (`UPPER`, `LENGTH`) s'appliquent ligne par ligne.

### Renvoyer du camelCase pour l'API

Les colonnes sont en snake_case. Pour un alias en camelCase, il faut des guillemets doubles. Sans guillemets, PostgreSQL met tout en minuscules (`firstname`).

```sql
SELECT id, email, first_name AS "firstName", created_at AS "createdAt"
FROM users
WHERE id = 2;
```

Je ne renvoie jamais `password_hash`.

---

## 2. Jointures (relier plusieurs tables)

### JOIN : seulement les lignes qui ont une correspondance

```sql
SELECT c.title, g.label AS goal
FROM challenges c
JOIN goals g ON g.id = c.goal_id;
```

- `c` et `g` sont des alias de table (raccourcis).
- `ON g.id = c.goal_id` : la clé étrangère `goal_id` pointe vers `goals.id`.

### JOIN sur 3 tables

```sql
-- Les actions d'Alice avec le titre du défi
SELECT u.first_name, c.title, a.status, a.action_date
FROM challenge_actions a
JOIN users u ON u.id = a.user_id
JOIN challenges c ON c.id = a.challenge_id
WHERE a.user_id = 2
ORDER BY a.action_date;
```

`challenge_actions` fait le pont entre `users` et `challenges` : on enchaîne deux `JOIN`.

### LEFT JOIN : tout garder à gauche

```sql
-- Tous les users, même sans badge (label = vide)
SELECT u.first_name, b.label
FROM users u
LEFT JOIN user_badges ub ON ub.user_id = u.id
LEFT JOIN badges b ON b.id = ub.badge_id;
```

- `JOIN` = l'intersection.
- `LEFT JOIN` = tout ce qui est à gauche, même sans correspondance à droite (les colonnes de droite valent alors `NULL`).

### LEFT JOIN + IS NULL : trouver ce qui manque

```sql
-- Les users qui n'ont aucun badge (Admin et Chloé)
SELECT u.id, u.first_name
FROM users u
LEFT JOIN user_badges ub ON ub.user_id = u.id
WHERE ub.user_id IS NULL;
```

Après le `LEFT JOIN`, les users sans badge ont `ub.user_id` à `NULL`. Le `WHERE ... IS NULL` ne garde qu'eux.

### Jointure sur une table de liaison (many-to-many)

```sql
-- Les objectifs actifs de chaque user avec leur progression
SELECT u.first_name, g.label, ug.progress_percent
FROM user_goals ug
JOIN users u ON u.id = ug.user_id
JOIN goals g ON g.id = ug.goal_id
WHERE ug.is_active
ORDER BY u.first_name, g.label;
```

`user_goals` relie `users` et `goals` (un user a plusieurs objectifs, un objectif a plusieurs users). `WHERE ug.is_active` est la version courte de `WHERE ug.is_active = TRUE`.

---

## 3. Agrégations (compter, additionner, regrouper)

### COUNT et GROUP BY

```sql
SELECT status, COUNT(*) AS total
FROM challenge_actions
GROUP BY status;
```

`GROUP BY status` fait un paquet par statut, `COUNT(*)` compte les lignes de chaque paquet.

### SUM avec LEFT JOIN et COALESCE

```sql
-- Total des points validés par user, 0 si aucun (Admin et Chloé)
SELECT u.id, u.first_name, COALESCE(SUM(c.points), 0) AS "totalPoints"
FROM users u
LEFT JOIN challenge_actions a ON a.user_id = u.id AND a.status = 'validated'
LEFT JOIN challenges c ON c.id = a.challenge_id
GROUP BY u.id, u.first_name
ORDER BY "totalPoints" DESC;
```

- `SUM(c.points)` additionne les points des actions validées de chaque user.
- `COALESCE(x, 0)` remplace `NULL` par `0` (un user sans action donnerait `NULL`).
- La condition `a.status = 'validated'` est dans le `ON`, pas dans le `WHERE`. Dans le `WHERE`, elle supprimerait les users sans action validée.

### HAVING : filtrer après le regroupement

```sql
SELECT u.first_name, COUNT(*) AS validated
FROM challenge_actions a
JOIN users u ON u.id = a.user_id
WHERE a.status = 'validated'
GROUP BY u.first_name
HAVING COUNT(*) >= 2;
```

`WHERE` filtre les lignes AVANT le regroupement. `HAVING` filtre les groupes APRÈS (on ne peut pas utiliser `COUNT` dans un `WHERE`).

### Moyenne, minimum, maximum

```sql
SELECT g.label,
       ROUND(AVG(ug.progress_percent)) AS "avgProgress",
       MIN(ug.progress_percent) AS mini,
       MAX(ug.progress_percent) AS maxi
FROM user_goals ug
JOIN goals g ON g.id = ug.goal_id
GROUP BY g.label;
```

`ROUND(AVG(...))` arrondit la moyenne à l'entier.

### Compter sans doublons

```sql
SELECT COUNT(DISTINCT user_id) AS "activeUsers" FROM challenge_actions;
```

Compte le nombre de users différents qui ont fait au moins une action (pas le nombre d'actions).

### FILTER : plusieurs compteurs en une seule requête

```sql
SELECT u.first_name,
       COUNT(*)                                    AS "totalActions",
       COUNT(*) FILTER (WHERE a.status = 'validated') AS validated,
       COUNT(*) FILTER (WHERE a.status = 'pending')   AS pending,
       COUNT(*) FILTER (WHERE a.status = 'rejected')  AS rejected
FROM challenge_actions a
JOIN users u ON u.id = a.user_id
GROUP BY u.first_name
ORDER BY u.first_name;
```

`FILTER (WHERE ...)` limite un `COUNT` ou un `SUM` à certaines lignes. Cela donne un petit tableau de bord par user sans faire 3 requêtes.

### Taux de réussite en pourcentage

```sql
SELECT c.title,
       COUNT(*) AS tentatives,
       ROUND(100.0 * COUNT(*) FILTER (WHERE a.status = 'validated') / COUNT(*)) AS "tauxValidation"
FROM challenge_actions a
JOIN challenges c ON c.id = a.challenge_id
GROUP BY c.id, c.title
ORDER BY "tauxValidation" DESC, c.title;
```

On multiplie par `100.0` (avec un point) pour forcer une division décimale. Avec `100` tout court, la division de deux entiers serait arrondie à l'entier inférieur.

### string_agg : regrouper du texte sur une seule ligne

```sql
-- Les badges de chaque user, séparés par des virgules ("aucun" si pas de badge)
SELECT u.first_name,
       COALESCE(string_agg(b.label, ', ' ORDER BY b.label), 'aucun') AS badges
FROM users u
LEFT JOIN user_badges ub ON ub.user_id = u.id
LEFT JOIN badges b ON b.id = ub.badge_id
GROUP BY u.id, u.first_name
ORDER BY u.first_name;
```

`string_agg(valeur, séparateur)` colle les textes d'un groupe en une seule chaîne.

### Règles à retenir

- Toute colonne du `SELECT` qui n'est pas dans une fonction (`COUNT`, `SUM`…) doit être dans le `GROUP BY`.
- Ordre d'exécution : `FROM` / `JOIN` → `WHERE` → `GROUP BY` → `HAVING` → `SELECT` → `ORDER BY` → `LIMIT`.
- Avec `pg` en Node, `COUNT` et `SUM` arrivent en **texte** (`"70"`), car ce sont des grands entiers. Pour avoir un nombre : `COUNT(*)::int`.

---

## 4. Conditions dans le SELECT (CASE)

```sql
SELECT title,
       points,
       CASE
         WHEN points >= 50 THEN 'très difficile'
         WHEN points >= 20 THEN 'moyen'
         ELSE 'facile'
       END AS niveau
FROM challenges
ORDER BY points DESC;
```

`CASE` = le `if / else if / else` du SQL. La première condition vraie gagne.

```sql
-- CASE dans une agrégation : points validés / points en attente par user
SELECT u.first_name,
       COALESCE(SUM(CASE WHEN a.status = 'validated' THEN c.points END), 0) AS "pointsValides",
       COALESCE(SUM(CASE WHEN a.status = 'pending'   THEN c.points END), 0) AS "pointsEnAttente"
FROM users u
LEFT JOIN challenge_actions a ON a.user_id = u.id
LEFT JOIN challenges c ON c.id = a.challenge_id
GROUP BY u.id, u.first_name
ORDER BY u.first_name;
```

Sans `ELSE`, un `CASE` sans correspondance renvoie `NULL`, et `SUM` ignore les `NULL`. Ainsi chaque `SUM` n'additionne que les actions du bon statut.

---

## 5. Sous-requêtes

### NOT IN : exclure une liste

```sql
-- Les users qui n'ont fait aucune action
SELECT first_name FROM users
WHERE id NOT IN (SELECT user_id FROM challenge_actions);
```

La sous-requête entre parenthèses renvoie la liste des `user_id` qui ont des actions. On garde les users absents de cette liste.

Attention : si la sous-requête peut renvoyer un `NULL`, `NOT IN` ne renvoie plus rien. `NOT EXISTS` ne pose pas ce problème.

### EXISTS / NOT EXISTS

```sql
-- Les users qui ont au moins un défi validé
SELECT u.first_name
FROM users u
WHERE EXISTS (
  SELECT 1
  FROM challenge_actions a
  WHERE a.user_id = u.id AND a.status = 'validated'
);

-- Les users qui n'ont AUCUN défi validé
SELECT u.first_name
FROM users u
WHERE NOT EXISTS (
  SELECT 1
  FROM challenge_actions a
  WHERE a.user_id = u.id AND a.status = 'validated'
);
```

- La sous-requête est **corrélée** : elle utilise `u.id` de la requête du dessus, donc elle est rejouée pour chaque user.
- `EXISTS` répond juste « y a-t-il au moins une ligne ? ». Le `SELECT 1` n'a pas d'importance, on ne lit pas la valeur.

### Sous-requête qui renvoie une seule valeur

```sql
-- Les défis qui rapportent plus que la moyenne
SELECT title, points
FROM challenges
WHERE points > (SELECT AVG(points) FROM challenges)
ORDER BY points DESC;
```

`(SELECT AVG(points) ...)` renvoie un seul nombre, qu'on compare comme une valeur normale.

### Sous-requête dans le SELECT

```sql
-- Pour chaque user : la date de sa dernière action
SELECT u.first_name,
       (SELECT MAX(a.action_date)
        FROM challenge_actions a
        WHERE a.user_id = u.id) AS "derniereAction"
FROM users u
ORDER BY u.first_name;
```

Renvoie `NULL` pour un user sans action (Admin).

### Sous-requête dans le FROM (table temporaire)

```sql
-- Le défi le mieux noté de chaque objectif (en cas d'égalité : le plus petit id)
SELECT goal_id, title, points
FROM (
  SELECT c.*,
         ROW_NUMBER() OVER (PARTITION BY c.goal_id ORDER BY c.points DESC, c.id) AS rang
  FROM challenges c
) classes
WHERE rang = 1;
```

On ne peut pas mettre une fonction de fenêtre dans un `WHERE`. On la calcule donc dans une sous-requête (nommée `classes`), puis on filtre dessus à l'extérieur.

---

## 6. CTE : WITH (découper une grosse requête)

Une CTE est une requête nommée, qu'on réutilise juste en dessous. Plus lisible que des sous-requêtes imbriquées.

```sql
-- Les users qui ont au moins 50 points validés
WITH points_par_user AS (
  SELECT a.user_id, SUM(c.points) AS total
  FROM challenge_actions a
  JOIN challenges c ON c.id = a.challenge_id
  WHERE a.status = 'validated'
  GROUP BY a.user_id
)
SELECT u.first_name, p.total
FROM points_par_user p
JOIN users u ON u.id = p.user_id
WHERE p.total >= 50;
```

Étape 1 : `points_par_user` calcule le total de chaque user. Étape 2 : on la joint à `users` pour afficher le prénom et filtrer.

```sql
-- Les users qui méritent le badge "eco-hero" (50 points) mais ne l'ont pas encore
WITH points_par_user AS (
  SELECT a.user_id, SUM(c.points) AS total
  FROM challenge_actions a
  JOIN challenges c ON c.id = a.challenge_id
  WHERE a.status = 'validated'
  GROUP BY a.user_id
)
SELECT u.id, u.first_name, p.total
FROM points_par_user p
JOIN users u ON u.id = p.user_id
WHERE p.total >= 50
  AND NOT EXISTS (
    SELECT 1
    FROM user_badges ub
    JOIN badges b ON b.id = ub.badge_id
    WHERE ub.user_id = u.id AND b.code = 'eco-hero'
  );
```

Une CTE + un `NOT EXISTS` : « assez de points ET pas déjà le badge ». Ici le résultat est vide car Bob (70 points) a déjà le badge.

---

## 7. Fonctions de fenêtre (OVER)

Une fonction de fenêtre calcule quelque chose **sans regrouper** les lignes : chaque ligne reste, et on ajoute une colonne calculée à partir des lignes voisines.

### Classement

```sql
SELECT u.first_name,
       COALESCE(SUM(c.points), 0) AS total,
       RANK() OVER (ORDER BY COALESCE(SUM(c.points), 0) DESC) AS rang
FROM users u
LEFT JOIN challenge_actions a ON a.user_id = u.id AND a.status = 'validated'
LEFT JOIN challenges c ON c.id = a.challenge_id
GROUP BY u.id, u.first_name
ORDER BY rang, u.first_name;
```

- `RANK() OVER (ORDER BY ... DESC)` donne la place de chaque user (1er = le plus de points).
- En cas d'égalité, `RANK` donne le même rang (Admin et Chloé sont 3es ex æquo). `ROW_NUMBER` numéroterait 1, 2, 3, 4 sans égalité.

### Total cumulé

```sql
-- Les points gagnés par Bob au fil du temps, avec le total qui monte
SELECT a.action_date,
       c.title,
       c.points,
       SUM(c.points) OVER (ORDER BY a.action_date) AS "totalCumule"
FROM challenge_actions a
JOIN challenges c ON c.id = a.challenge_id
WHERE a.user_id = 3 AND a.status = 'validated'
ORDER BY a.action_date;
```

`SUM(...) OVER (ORDER BY date)` additionne de la première ligne jusqu'à la ligne courante.

### PARTITION BY : un calcul par groupe, sans regrouper

```sql
-- Chaque défi avec le total de points de son objectif et sa part en %
SELECT g.label,
       c.title,
       c.points,
       SUM(c.points) OVER (PARTITION BY c.goal_id) AS "pointsObjectif",
       ROUND(100.0 * c.points / SUM(c.points) OVER (PARTITION BY c.goal_id)) AS "partPourcent"
FROM challenges c
JOIN goals g ON g.id = c.goal_id
ORDER BY g.label, c.points DESC;
```

`PARTITION BY c.goal_id` : le calcul est refait séparément pour chaque objectif, mais toutes les lignes restent affichées (avec `GROUP BY`, elles seraient fusionnées).

### LAG : comparer avec la ligne précédente

```sql
-- Pour chaque action d'Alice, le nombre de jours depuis la précédente
SELECT a.action_date,
       c.title,
       a.action_date - LAG(a.action_date) OVER (ORDER BY a.action_date) AS "joursDepuisPrecedente"
FROM challenge_actions a
JOIN challenges c ON c.id = a.challenge_id
WHERE a.user_id = 2
ORDER BY a.action_date;
```

`LAG(colonne)` va chercher la valeur de la ligne d'avant (`NULL` pour la première). Soustraire deux `DATE` donne un nombre de jours.

---

## 8. Dates

```sql
-- Les actions des 7 derniers jours
SELECT id, user_id, action_date
FROM challenge_actions
WHERE action_date >= CURRENT_DATE - INTERVAL '7 days';
```

`CURRENT_DATE` = aujourd'hui. `INTERVAL '7 days'` = une durée.

```sql
-- Nombre d'actions par mois
SELECT date_trunc('month', action_date)::date AS mois,
       COUNT(*) AS actions
FROM challenge_actions
GROUP BY mois
ORDER BY mois;
```

`date_trunc('month', ...)` ramène chaque date au 1er de son mois, ce qui permet de regrouper par mois. `::date` enlève l'heure à l'affichage.

```sql
-- Afficher une date en format français
SELECT id, to_char(action_date, 'DD/MM/YYYY') AS "dateFr"
FROM challenge_actions
ORDER BY action_date;
```

---

## 9. UNION : empiler deux requêtes

```sql
-- Un fil d'activité : défis validés + badges débloqués, du plus récent au plus ancien
SELECT u.first_name, 'défi validé' AS type, c.title AS detail, a.validated_at AS quand
FROM challenge_actions a
JOIN users u ON u.id = a.user_id
JOIN challenges c ON c.id = a.challenge_id
WHERE a.status = 'validated'

UNION ALL

SELECT u.first_name, 'badge' AS type, b.label AS detail, ub.unlocked_at AS quand
FROM user_badges ub
JOIN users u ON u.id = ub.user_id
JOIN badges b ON b.id = ub.badge_id

ORDER BY quand DESC;
```

- `UNION ALL` colle les résultats des deux requêtes l'un sous l'autre. Elles doivent avoir le même nombre de colonnes, avec des types compatibles.
- `UNION` (sans `ALL`) supprime en plus les doublons, ce qui est plus lent.
- Le `ORDER BY` final s'applique à l'ensemble.

---

## 10. Écrire (INSERT, UPDATE, DELETE)

### INSERT

```sql
-- Créer et récupérer la ligne créée
INSERT INTO users (email, password_hash, first_name)
VALUES ('dan@ecoda.fr', '<hash bcrypt>', 'Dan')
RETURNING id, email, first_name AS "firstName", role;
```

Les colonnes non listées prennent leur valeur par défaut (`role` = `'user'`, `id` automatique, `created_at` = maintenant).

### UPDATE

```sql
-- Modifier seulement si c'est encore en attente
UPDATE challenge_actions
SET status = 'validated', validated_at = NOW()
WHERE id = 3 AND status = 'pending'
RETURNING id, status;
```

Sans `WHERE`, l'`UPDATE` modifie TOUTES les lignes. Le `AND status = 'pending'` empêche de valider deux fois la même action.

```sql
-- UPDATE avec une autre table (FROM) : finir l'objectif "energie" de Bob
UPDATE user_goals ug
SET progress_percent = 100, is_active = FALSE
FROM goals g
WHERE g.id = ug.goal_id
  AND g.slug = 'energie'
  AND ug.user_id = 3
RETURNING ug.user_id, g.label, ug.progress_percent;
```

`FROM goals g` permet de filtrer avec une colonne d'une autre table (ici `slug`).

### INSERT ... ON CONFLICT

```sql
-- Ne rien faire si le badge est déjà débloqué (pas d'erreur)
INSERT INTO user_badges (user_id, badge_id)
VALUES (2, 1)
ON CONFLICT (user_id, badge_id) DO NOTHING;
```

```sql
-- Upsert : créer l'objectif, ou mettre à jour la progression s'il existe déjà
INSERT INTO user_goals (user_id, goal_id, progress_percent)
VALUES (4, 2, 30)
ON CONFLICT (user_id, goal_id)
DO UPDATE SET progress_percent = EXCLUDED.progress_percent
RETURNING user_id, goal_id, progress_percent;
```

- `ON CONFLICT (...)` : s'active quand la clé unique existe déjà.
- `EXCLUDED` : la ligne qu'on essayait d'insérer (ici avec `progress_percent = 30`).

### INSERT ... SELECT

```sql
-- Donner le badge "eco-hero" à tous les users qui ont 50 points validés ou plus
INSERT INTO user_badges (user_id, badge_id)
SELECT a.user_id, (SELECT id FROM badges WHERE code = 'eco-hero')
FROM challenge_actions a
JOIN challenges c ON c.id = a.challenge_id
WHERE a.status = 'validated'
GROUP BY a.user_id
HAVING SUM(c.points) >= 50
ON CONFLICT (user_id, badge_id) DO NOTHING;
```

Au lieu de `VALUES`, on insère le résultat d'un `SELECT`. Le `ON CONFLICT` évite l'erreur pour ceux qui ont déjà le badge.

### DELETE

```sql
DELETE FROM users WHERE id = 5 RETURNING id;
```

À cause de `ON DELETE CASCADE`, supprimer un user supprime aussi ses `user_goals`, `challenge_actions` et `user_badges`.

### Transaction : tout ou rien

```sql
BEGIN;

UPDATE challenge_actions
SET status = 'validated', validated_at = NOW()
WHERE id = 7 AND status = 'pending';

INSERT INTO user_badges (user_id, badge_id)
VALUES (4, 1)
ON CONFLICT (user_id, badge_id) DO NOTHING;

COMMIT;
```

- `BEGIN` ouvre la transaction, `COMMIT` valide tout d'un coup.
- Si une étape échoue, ou si je change d'avis : `ROLLBACK;` à la place de `COMMIT;` annule tout.
- Pratique pour tester un `UPDATE` / `DELETE` : `BEGIN;` → la requête → vérifier → `ROLLBACK;`.

### À retenir

- `RETURNING` : récupère la ligne sans refaire un `SELECT`.
- Si `RETURNING` renvoie 0 ligne : rien n'a été trouvé, donc l'API répond 404.
- Email déjà pris : erreur `duplicate key value violates unique constraint`, code `23505`, donc l'API répond 409.

---

## 11. Dans le code Node avec `pg`

Jamais de valeur collée dans la chaîne (injection SQL). Toujours `$1`, `$2`… et un tableau de valeurs :

```ts
const { rows } = await pool.query(
  'SELECT id, email, first_name AS "firstName" FROM users WHERE id = $1',
  [userId],
);
const user = rows[0]; // undefined si rien trouvé
```
