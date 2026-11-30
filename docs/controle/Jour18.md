# Jour 18 - Remettre mes points à zéro (`DELETE /me/points`)

- **Objet :** séance mixte : 4 QCU, une chasse aux bugs dans le code, une nouvelle route dans le projet, et deux corrections dans le YAML.
- **Durée :** 30 min (3 min de QCU + 5 min de lecture + 15 min de code + 7 min de YAML).
- **Modalités :** les QCU et la chasse aux bugs se font **sans** les fiches. Pour chaque QCU, **relis la question une deuxième fois** avant de répondre. Pour le code et le YAML, suis le plan, une étape à la fois, et teste après chacune.
- **Projet :** `~/projets/entrainement-partiel`.
- **Rappel :** chaque fois que tu enregistres `app.ts`, le serveur redémarre et le tableau `users` se vide. Recrée ton compte et reconnecte-toi avant de tester.

---

## Section 0 - Échauffement (3 min - 4 pts)

**Q0.1 (QCU, 1 pt)** La documentation dit `DELETE /me/challenges/{id}`. Dans `app.ts`, j'écris :

- a) `app.delete("/me/challenges/{id}", ...)`
- b) `app.delete("/me/challenges/id", ...)`
- c) `app.delete("/me/challenges/:id", ...)`
- d) `app.delete("/me/challenges/$id", ...)`

**Q0.2 (QCU, 1 pt)** Sans jeton, `requireAuth` répond :

- a) 404 Not Found
- b) 401 Unauthorized
- c) 400 Bad Request
- d) 409 Conflict

**Q0.3 (QCU, 1 pt)** Une suppression a réussi, et il n'y a rien à renvoyer. Quelle ligne ?

- a) `res.status(204).json({ message: "deleted" })`
- b) `res.status(200).send()`
- c) `res.status(204).send()`
- d) `res.json({})`

**Q0.4 (QCU, 1 pt)** Quelle affirmation est **fausse** ?

- a) `leaderboard` et `Leaderboard` sont deux clés Redis différentes
- b) `zrevrank` renvoie `null` si le membre n'est pas dans le classement
- c) `zrevrank` renvoie `1` pour la première du classement
- d) `zscore` renvoie le score en texte

---

## Section 1 - Chasse aux bugs (5 min - 4 pts)

**Q1.1 (Lecture de code, 4 pts)**

```ts
app.get("/me/rank", requireAuth, async (req, res) => {
  const userId = res.locals.user.sub;
  const position = await redis.zrevrank("Leaderboard", userId);
  if (!position) {
    res.status(404).json({ error: "Not in leaderboard" });
  }
  const score = await redis.zscore("leaderboard", userId);
  res.status(200).json({ rank: position, points: Number(score) });
});
```

La route doit renvoyer la place « humaine » (1re, 2e…) de l'utilisatrice connectée, et un 404 seulement si elle n'est pas dans le classement. Trouve les **quatre** erreurs.

> **Erreur 1 :**
>
> **Erreur 2 :**
>
> **Erreur 3 :**
>
> **Erreur 4 :**

**Indice :** regarde le nom de la clé, la condition du `if`, ce qui se passe après le 404, et la valeur de `rank`.

---

## L'essentiel à retenir

### Deux commandes pour supprimer

| Je veux… | Commande | Renvoie |
| --- | --- | --- |
| supprimer une clé entière | `await redis.del("points:1")` | le nombre de clés supprimées (`1` ou `0`) |
| retirer **un membre** d'un ensemble trié | `await redis.zrem("leaderboard", "1")` | le nombre de membres retirés (`1` ou `0`) |

- `del` supprime **toute** la clé : à ne **pas** utiliser sur `leaderboard`, sinon tout le classement disparaît.
- `zrem` retire **un seul** membre, et laisse les autres.

### Le 204

Un **204 No Content** n'a **pas** de corps. On écrit `res.status(204).send()`, sans `.json(...)`.

---

## Section 2 - Remettre mes points à zéro (15 min - 8 pts) `[CP3, CP8]`

**Le but :**

- sans jeton → **401** ;
- sinon → le total de l'utilisatrice est supprimé, elle est retirée du classement, et la route répond **204** sans corps.

> Où écrire : juste après `GET /me/points`.

### Étape 1 - La coquille (2 pts)

Écris `DELETE /me/points`, avec le vigile qui vérifie le jeton, `async`, et une réponse **204** sans corps.

```ts
// écris ta route ici
```

**Test :**

```bash
curl -i -X DELETE http://localhost:3000/me/points
curl -i -X DELETE http://localhost:3000/me/points -H "Authorization: Bearer $TOKEN"
```

Attendu : **401**, puis **204**.

### Étape 2 - Supprimer le total (2 pts)

Récupère `userId` (comme dans `GET /me/points`), puis supprime la clé de son total avec `redis.del`.

**Indice :** copie le nom de la clé depuis `GET /me/points`.

```ts
// écris ta route ici
```

**Test :** valide un défi, puis :

```bash
curl http://localhost:3000/me/points -H "Authorization: Bearer $TOKEN"
curl -i -X DELETE http://localhost:3000/me/points -H "Authorization: Bearer $TOKEN"
curl http://localhost:3000/me/points -H "Authorization: Bearer $TOKEN"
```

Attendu : ton total, puis **204**, puis `{"totalPoints":0}`.

### Étape 3 - Retirer du classement (2 pts)

Juste après le `del`, retire l'utilisatrice de `leaderboard` avec `redis.zrem`.

```ts
// écris ta route ici
```

**Test :** valide un défi, puis :

```bash
curl -i -X DELETE http://localhost:3000/me/points -H "Authorization: Bearer $TOKEN"
curl -i http://localhost:3000/me/rank -H "Authorization: Bearer $TOKEN"
curl http://localhost:3000/leaderboard
```

Attendu : **204**, puis **404** `Not in leaderboard`, puis un classement **sans** toi.

### Étape 4 - Observer ce que renvoie `zrem` (2 pts)

Range le résultat de `zrem` dans une variable `removed`, et ajoute un `console.log(removed);`.

```ts
// écris ta route ici
```

**Test :** valide un défi, puis lance **deux fois** de suite :

```bash
curl -i -X DELETE http://localhost:3000/me/points -H "Authorization: Bearer $TOKEN"
```

Attendu : **204** les deux fois. Dans le terminal de `npm run dev` : `1`, puis `0`.

> **Réponse (1 phrase) :** pourquoi `0` la deuxième fois ?

---

## Section 3 - Le YAML (7 min - 4 pts) `[CP3]`

### Q3.1 - Documenter `DELETE /me/points` (2 pts)

Le chemin `/me/points:` existe déjà, avec `get:`.

**