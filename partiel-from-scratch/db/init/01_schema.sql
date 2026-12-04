CREATE TABLE users (
  id            SERIAL PRIMARY KEY,
  email         VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  first_name    VARCHAR(100) NOT NULL,
  role          VARCHAR(20)  NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE goals (
  id    SERIAL PRIMARY KEY,
  slug  VARCHAR(50)  NOT NULL UNIQUE,
  label VARCHAR(100) NOT NULL
);

CREATE TABLE user_goals (
  user_id          INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  goal_id          INT NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
  is_active        BOOLEAN NOT NULL DEFAULT TRUE,
  progress_percent INT NOT NULL DEFAULT 0 CHECK (progress_percent BETWEEN 0 AND 100),
  started_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, goal_id)
);

CREATE TABLE challenges (
  id         SERIAL PRIMARY KEY,
  goal_id    INT NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
  title      VARCHAR(150) NOT NULL,
  difficulty VARCHAR(10)  NOT NULL CHECK (difficulty IN ('easy', 'medium', 'hard')),
  points     INT NOT NULL CHECK (points > 0)
);

CREATE TABLE challenge_actions (
  id           SERIAL PRIMARY KEY,
  user_id      INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  challenge_id INT NOT NULL REFERENCES challenges(id) ON DELETE CASCADE,
  action_date  DATE NOT NULL DEFAULT CURRENT_DATE,
  status       VARCHAR(10) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'validated', 'rejected')),
  validated_at TIMESTAMPTZ
);

CREATE TABLE badges (
  id    SERIAL PRIMARY KEY,
  code  VARCHAR(50)  NOT NULL UNIQUE,
  label VARCHAR(100) NOT NULL
);

CREATE TABLE user_badges (
  user_id     INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  badge_id    INT NOT NULL REFERENCES badges(id) ON DELETE CASCADE,
  unlocked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, badge_id)
);