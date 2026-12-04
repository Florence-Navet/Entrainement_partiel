# Kata – Interroger sa base de zéro (psql + SQL)

> **But :** partir d'un terminal vide et arriver à écrire, tout seul, des requêtes SQL (des simples jusqu'aux CTE et fonctions de fenêtre) sur la base `ecoda`, puis la sauvegarder et la restaurer.
> **Pourquoi :** au partiel, seule la base de données est fournie. Il faut la comprendre vite, puis écrire les requêtes que l'API va utiliser.
> **Règle du kata :** cette fiche donne **les étapes**, pas le code. C'est toi qui écris toutes les requêtes. Si tu bloques, cherche dans la doc officielle (PostgreSQL), dans tes fiches (`psql_dump_commande.md` pour les commandes, `psql_requetes.md` pour les requêtes), puis demande un indice à Claude (pas la solution).
> **Objectif de temps :** 1er essai sans limite. 2e essai en moins de 60 min. 3e essai en moins de 40 min.

Chronomètre de départ : ______ Fin : ______

---

## Avant de commencer (hors chrono)

- Branche : `feat/partiel-from-scratch` (`git branch --show-current`).
- Dossier : `~/projets/Entrainement_partiel/partiel-from-scratch/`.
- La « base fournie » est déjà là : `docker-compose.yml` et `db/init/` (PostgreSQL 16 + pgAdmin).
- Les conteneurs du Hello World sont arrêtés (sinon le port 5432 est pris) :
  `docker stop ecoda_hello_postgres ecoda_hello_redis`.
- Pour recommencer le kata à zéro : `docker compose down -v` puis `docker compose up -d` (la base revient dans son état de départ).

Règles du kata :

- Ne jamais renvoyer `password_hash`.
- Les alias renvoyés à l'API sont en camelCase (`"firstName"`, `"totalPoints"`…).
- Pour toute requête qui modifie les données : `BEGIN;` avant, `ROLLBACK;` après, tant que tu testes.

---

## Étape 0 – Se connecter et découvrir la base (5 min)

1. Lance la base : `docker compose up -d` (dans `partiel-from-scratch/`).
2. Entre dans `psql` avec `docker exec -it`, le nom du conteneur `ecoda_partiel_postgres`, l'utilisateur et la base (voir `docker-compose.yml`).
3. Liste les tables, puis regarde les colonnes de 3 tables.
4. Active l'affichage vertical, regarde-le sur une table, puis désactive-le.

**Terminé quand :** je sais écrire sur papier les 7 tables, leurs colonnes principales, et lesquelles sont reliées entre elles (clés étrangères).

> Commandes `psql` utiles : `\l`, `\c nom_base`, `\dt`, `\d nom_table`, `\x`, `\q`.

**Piège :** pas de `;` après une commande qui commence par `\`. À l'inverse, une requête SQL sans `;` laisse psql en attente (l'invite devient `ecoda-#`).

---

## Étape 1 – Lire une table (10 min)

Écris une requête pour chacun de ces besoins :

1. l'id, l'email et le prénom de tous les utilisateurs ;
2. les défis `easy`, du plus de points au moins de points, puis par titre ;
3. les défis `medium` ou `hard` qui rapportent entre 20 et 50 points ;
4. 2 utilisateurs en sautant les 2 premiers (pagination) ;
5. les défis dont le titre contient « vélo », sans tenir compte des majuscules ;
6. la liste des difficultés existantes, sans doublons ;
7. l'utilisateur d'id 2 avec les colonnes `id`, `email`, `"firstName"`, `"createdAt"`.

**Terminé quand :** la requête 3 renvoie 3 défis (« Fabriquer sa lessive », « Aller au travail à vélo », « Une semaine sans voiture »), et la 6 renvoie exactement 3 lignes.

**Piège 1 :** `SELECT first_name role FROM users` (sans virgule) ne renvoie pas deux colonnes. Dis pourquoi.
**Piège 2 :** sans guillemets doubles, un alias `firstName` devient `firstname`.

---

## Étape 2 – Les jointures (10 min)

1. Le titre de chaque défi avec le libellé de son objectif.
2. Les actions d'Alice (id 2) avec son prénom, le titre du défi, le statut et la date, triées par date. (3 tables.)
3. Tous les utilisateurs avec le libellé de leurs badges, **même ceux qui n'en ont pas**.
4. Uniquement les utilisateurs qui n'ont aucun badge, sans utiliser `NOT IN`.
5. Les objectifs **actifs** de chaque utilisateur avec leur progression.

**Terminé quand :** la requête 3 contient une ligne avec un badge vide, et la 4 renvoie exactement Admin et Chloé.

**Piège :** `JOIN` et `LEFT JOIN` ne donnent pas le même nombre de lignes. Sais-tu dire laquelle garde les utilisateurs sans badge ?

---

## Étape 3 – Compter et additionner (15 min)

1. Le nombre d'actions par statut.
2. Pour chaque utilisateur (même sans action), le total de ses points **validés**, avec 0 s'il n'en a aucun, du plus grand au plus petit. Alias : `"totalPoints"`.
3. Les utilisateurs qui ont **au moins 2** défis validés, avec leur nombre.
4. Pour chaque objectif, la progression moyenne (arrondie), la minimale et la maximale.
5. Le nombre d'utilisateurs différents qui ont fait au moins une action. Alias : `"activeUsers"`.
6. En **une seule requête**, par utilisateur : le nombre total d'actions, puis le nombre de `validated`, de `pending` et de `rejected`.
7. Pour chaque défi : le nombre de tentatives et le taux de validation en pourcentage (arrondi).
8. Pour chaque utilisateur, la liste de ses badges sur **une seule ligne**, séparés par des virgules, avec « aucun » s'il n'en a pas.

**Terminé quand :**
- la 1 donne `validated` 4, `pending` 2, `rejected` 1 ;
- la 2 donne Bob 70, Alice 30, Admin 0, Chloé 0 ;
- la 3 renvoie Alice et Bob ;
- la 5 renvoie 3.

**Pièges :**
- Toute colonne du `SELECT` qui n'est pas dans un `COUNT` ou un `SUM` doit être dans le `GROUP BY`.
- À la question 2, où mets-tu la condition sur le statut `validated` : dans le `ON` ou dans le `WHERE` ? Teste les deux et regarde ce que deviennent Admin et Chloé.
- À la question 7, une division d'entiers est arrondie vers le bas. Comment forcer un résultat décimal ?
- `WHERE` ou `HAVING` à la question 3 ? Explique pourquoi.

---

## Étape 4 – Conditions et sous-requêtes (15 min)

1. Chaque défi avec une colonne `niveau` : « très difficile » à partir de 50 points, « moyen » à partir de 20, sinon « facile ».
2. Pour chaque utilisateur, ses points validés et ses points en attente, en deux colonnes (une seule requête).
3. Les utilisateurs qui n'ont fait aucune action : d'abord avec `NOT IN`, puis avec `NOT EXISTS`.
4. Les défis qui rapportent plus que la moyenne de tous les défis.
5. Pour chaque utilisateur, la date de sa dernière action (une sous-requête dans le `SELECT`).
6. Le défi qui rapporte le plus de points dans chaque objectif (indice : une sous-requête dans le `FROM` et `ROW_NUMBER`, ou `DISTINCT ON`).

**Terminé quand :**
- la 3 renvoie Admin avec les deux méthodes ;
- la 4 ne renvoie qu'un défi (« Une semaine sans voiture ») ;
- la 5 donne `NULL` pour Admin.

**Piège :** `NOT IN` ne renvoie plus rien si la sous-requête contient un `NULL`. Pourquoi `NOT EXISTS` est-il plus sûr ?

---

## Étape 5 – CTE et fonctions de fenêtre (15 min)

1. Avec `WITH` : les utilisateurs qui ont 50 points validés ou plus.
2. Les utilisateurs qui méritent le badge `eco-hero` (50 points) mais ne l'ont pas encore.
3. Le classement des utilisateurs par points validés, avec une colonne `rang`.
4. Les actions validées de Bob (id 3), avec le total de points **cumulé** au fil des dates.
5. Chaque défi avec le total de points de son objectif et sa part en pourcentage dans cet objectif.
6. Pour chaque action d'Alice, le nombre de jours écoulés depuis son action précédente.

**Terminé quand :**
- la 1 renvoie Bob avec 70 ;
- la 2 renvoie **0 ligne** (et tu sais dire pourquoi) ;
- la 3 met Admin et Chloé ex æquo à la 3e place ;
- la 4 finit à 70.

**Piège :** quelle est la différence entre `GROUP BY` et `PARTITION BY` ? Combien de lignes restent affichées dans chaque cas ?

---

## Étape 6 – Dates et UNION (10 min)

1. Les actions des 7 derniers jours.
2. Le nombre d'actions par mois.
3. Les dates d'action au format `JJ/MM/AAAA`.
4. Un **fil d'activité** : les défis validés et les badges débloqués dans le même résultat (colonnes `first_name`, `type`, `detail`, `quand`), du plus récent au plus ancien.

**Terminé quand :** le fil d'activité mélange bien les deux types de lignes, triées par date décroissante sur l'ensemble.

**Piège :** les deux requêtes d'un `UNION` doivent avoir le même nombre de colonnes. Où mets-tu le `ORDER BY` : dans chaque requête, ou à la fin ? Que change `ALL` ?

---

## Étape 7 – Écrire dans la base (15 min)

Dans une transaction (`BEGIN;` … `ROLLBACK;`) :

1. Crée l'utilisateur `dan@ecoda.fr` (prénom Dan) et récupère `id`, `email`, `"firstName"`, `role` dans la **même** requête.
2. Valide l'action d'id 3, mais seulement si elle est encore `pending`. Renvoie `id` et `status`. Relance : que se passe-t-il ?
3. Débloque le badge d'id 1 pour l'utilisateur 2 sans erreur, même s'il l'a déjà.
4. Mets la progression de l'utilisateur 4 sur l'objectif 2 à 30 : crée la ligne si elle n'existe pas, mets-la à jour sinon (upsert).
5. Passe l'objectif `energie` de Bob à 100 % et inactif, en le retrouvant par son `slug`.
6. Donne le badge `eco-hero` à tous les utilisateurs qui ont 50 points validés ou plus (`INSERT ... SELECT`).
7. Valide l'action 7 **et** débloque le badge 1 pour l'utilisateur 4 dans une seule transaction.
8. Supprime l'utilisateur d'id 3, puis regarde ce qui est arrivé à ses actions et à ses badges. Annule avec `ROLLBACK`.

**Terminé quand :** après le `ROLLBACK`, `SELECT COUNT(*) FROM users;` donne toujours 4 et `user_badges` contient toujours 4 lignes.

**Pièges :**
- Un `UPDATE` ou un `DELETE` sans `WHERE` modifie **toutes** les lignes.
- Si `RETURNING` renvoie 0 ligne, que doit répondre l'API ? Et pour un email déjà pris (erreur `23505`) ?
- Pourquoi la suppression de l'étape 8 supprime aussi des lignes dans d'autres tables ?

---

## Étape 8 – Sauvegarder et restaurer (10 min)

1. Sauvegarde toute la base dans un fichier `sauvegarde.sql` sur ton PC.
2. Fais deux autres sauvegardes : la structure seule, puis les données seules.
3. Repars de zéro (supprime les conteneurs **et** le volume, puis relance).
4. Restaure ta sauvegarde, puis vérifie avec une requête que les 4 utilisateurs sont revenus.

**Terminé quand :** `SELECT COUNT(*) FROM users;` donne 4 après la restauration, lancée depuis le terminal sans entrer dans psql.

**Pièges :**
- Pour `pg_dump`, `-it` ou rien ? Pour la restauration, `-i` ou `-it` ? Pourquoi ?
- Restaurer sur une base qui contient déjà les tables fait échouer les `CREATE TABLE`. Pourquoi, et comment l'éviter ?
- Les scripts de `db/init/` ne tournent qu'à la création du volume. Sais-tu dire ce que ça implique ?

---

## Étape 9 – Depuis le code Node avec `pg` (5 min)

Sans écrire tout un projet, note sur papier (ou dans un fichier) comment tu écrirais, dans Node avec `pg` :

1. la requête « l'utilisateur d'id X » avec une valeur variable, de façon sûre ;
2. comment tu sais qu'aucune ligne n'a été trouvée (pour répondre 404) ;
3. comment tu obtiens un **nombre** (et pas du texte) pour un `COUNT(*)`.

**Terminé quand :** je sais expliquer l'injection SQL avec un exemple.

---

## Après le kata : je sais l'expliquer ?

Réponds à voix haute, comme si le surveillant te le demandait :

1. Quelle est la différence entre `WHERE` et `HAVING` ?
2. Quelle est la différence entre `JOIN` et `LEFT JOIN` ? Donne un exemple sur ta base.
3. Pourquoi la condition sur le statut est dans le `ON` et non dans le `WHERE` pour le total de points par utilisateur ?
4. À quoi sert `COALESCE` ? À quoi sert `RETURNING` ?
5. Quand utiliser une CTE plutôt qu'une sous-requête ?
6. Pourquoi `$1` et pas une concaténation dans le SQL ?
7. Que fait `ON DELETE CASCADE` ?
8. Que fait une transaction, et quand `ROLLBACK` est-il utile ?

---

## Mes temps

| Essai | Date | Temps | Où j'ai bloqué |
|---|---|---|---|
| 1 | | | |
| 2 | | | |
| 3 | | | |
