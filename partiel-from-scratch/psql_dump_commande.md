# Fiche : commandes psql et pg_dump

Base du projet d'entraînement : conteneur `ecoda_partiel_postgres`, utilisateur `ecoda_user`, base `ecoda`.

Les requêtes SQL (`SELECT`, `JOIN`…) sont dans `psql_requetes.md`.

## Gérer le conteneur

```bash
# Démarrer la base (et pgAdmin) en arrière-plan
docker compose up -d

# Voir les conteneurs qui tournent
docker ps

# Arrêter (les données sont conservées)
docker compose down

# Voir les logs de la base
docker logs ecoda_partiel_postgres
```

## Se connecter à la base

Depuis le terminal WSL :

```bash
docker exec -it ecoda_partiel_postgres psql -U ecoda_user -d ecoda
```

- `docker exec -it` : ouvre un terminal dans le conteneur.
- `-U` : l'utilisateur PostgreSQL.
- `-d` : le nom de la base.

L'invite devient `ecoda=#`. Je suis dans psql.

## Les commandes psql (elles commencent par `\`)

| Commande      | Ce qu'elle fait                                       |
| ------------- | ----------------------------------------------------- |
| `\dt`         | Liste les tables                                      |
| `\d users`    | Montre les colonnes et contraintes d'une table        |
| `\d+ users`   | Pareil, avec plus de détails (taille, commentaires)   |
| `\di`         | Liste les index                                       |
| `\du`         | Liste les utilisateurs (rôles)                        |
| `\l`          | Liste les bases                                       |
| `\c ecoda`    | Se connecte à une autre base                          |
| `\x`          | Affichage vertical (pratique pour les longues lignes) |
| `\timing`     | Affiche la durée de chaque requête                    |
| `\conninfo`   | Affiche la connexion en cours (base, utilisateur)     |
| `\i fichier`  | Exécute un fichier .sql                               |
| `\?`          | Aide sur les commandes psql                           |
| `\h SELECT`   | Aide sur une commande SQL                             |
| `\q`          | Quitte psql                                           |

Pas de `;` après une commande `\`.

Si j'ai tapé une requête sans `;`, l'invite devient `ecoda-#` : psql attend la suite. Je tape `;` pour l'envoyer, ou `\r` pour annuler ce que j'ai écrit.

## Lancer une requête sans entrer dans psql

```bash
docker exec -it ecoda_partiel_postgres psql -U ecoda_user -d ecoda -c "SELECT COUNT(*) FROM users;"
```

`-c` : exécute une seule commande puis quitte.

Lancer un fichier .sql de mon PC :

```bash
docker exec -i ecoda_partiel_postgres psql -U ecoda_user -d ecoda < mon_fichier.sql
```

Lister les tables en une ligne :

```bash
docker exec -it ecoda_partiel_postgres psql -U ecoda_user -d ecoda -c "\dt"
```

## Sauvegarder la base avec pg_dump

```bash
docker exec ecoda_partiel_postgres pg_dump -U ecoda_user -d ecoda > sauvegarde.sql
```

- `pg_dump` écrit tout le SQL de la base (tables + données).
- `>` : envoie ce texte dans le fichier `sauvegarde.sql`, sur mon PC.
- Pas de `-it` ici : on ne tape rien, on récupère juste le texte.

Variantes :

```bash
# Seulement la structure (les CREATE TABLE)
docker exec ecoda_partiel_postgres pg_dump -U ecoda_user -d ecoda --schema-only > schema.sql

# Seulement les données (les INSERT / COPY)
docker exec ecoda_partiel_postgres pg_dump -U ecoda_user -d ecoda --data-only > data.sql

# Une seule table
docker exec ecoda_partiel_postgres pg_dump -U ecoda_user -d ecoda -t users > users.sql

# Les données sous forme de INSERT (plus lisible que COPY)
docker exec ecoda_partiel_postgres pg_dump -U ecoda_user -d ecoda --data-only --inserts > data_inserts.sql
```

## Restaurer une sauvegarde avec psql

```bash
docker exec -i ecoda_partiel_postgres psql -U ecoda_user -d ecoda < sauvegarde.sql
```

- `<` : envoie le contenu du fichier à psql.
- `-i` sans `-t` : on envoie un fichier, pas un clavier.
- À faire sur une base vide, sinon les `CREATE TABLE` échouent (les tables existent déjà).

## Repartir de zéro

```bash
docker compose down -v
docker compose up -d
```

- `down -v` supprime les conteneurs ET le volume, donc les données.
- Au `up`, PostgreSQL relance les scripts de `db/init/` (ils ne tournent qu'à la création du volume).

## Erreurs fréquentes

| Message                         | Cause                                                          |
| ------------------------------- | -------------------------------------------------------------- |
| `ECONNREFUSED 127.0.0.1:5432`   | Le conteneur ne tourne pas, ou pas sur ce port                 |
| `port is already allocated`     | Un autre conteneur utilise déjà le port 5432                   |
| `relation "xxx" does not exist` | La table n'existe pas (faute de frappe, ou scripts pas lancés) |
| `role "xxx" does not exist`     | Mauvais utilisateur après `-U`                                 |
| `database "xxx" does not exist` | Mauvais nom de base après `-d`                                 |
