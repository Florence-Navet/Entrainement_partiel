-- Mot de passe de tous les comptes : Password123!
INSERT INTO users (email, password_hash, first_name, role) VALUES
  ('admin@ecoda.fr', '$2b$10$KpX1EL7VhQQD4Y8BhTuTW.f43jj1EHDRNdgLyDDhKw0p0kvDr7sDq', 'Admin', 'admin'),
  ('alice@ecoda.fr', '$2b$10$KpX1EL7VhQQD4Y8BhTuTW.f43jj1EHDRNdgLyDDhKw0p0kvDr7sDq', 'Alice', 'user'),
  ('bob@ecoda.fr',   '$2b$10$KpX1EL7VhQQD4Y8BhTuTW.f43jj1EHDRNdgLyDDhKw0p0kvDr7sDq', 'Bob',   'user'),
  ('chloe@ecoda.fr', '$2b$10$KpX1EL7VhQQD4Y8BhTuTW.f43jj1EHDRNdgLyDDhKw0p0kvDr7sDq', 'Chloé', 'user');

INSERT INTO goals (slug, label) VALUES
  ('zero-dechet', 'Réduire mes déchets'),
  ('mobilite',    'Me déplacer autrement'),
  ('energie',     'Économiser l''énergie');

INSERT INTO challenges (goal_id, title, difficulty, points) VALUES
  (1, 'Faire ses courses en vrac',          'easy',   10),
  (1, 'Fabriquer sa lessive',               'medium', 20),
  (2, 'Aller au travail à vélo',            'medium', 20),
  (2, 'Une semaine sans voiture',           'hard',   50),
  (3, 'Baisser le chauffage d''un degré',   'easy',   10),
  (3, 'Débrancher les appareils en veille', 'easy',   10);

INSERT INTO user_goals (user_id, goal_id, is_active, progress_percent) VALUES
  (2, 1, TRUE,  60),
  (2, 2, TRUE,  20),
  (3, 2, TRUE,  80),
  (3, 3, FALSE, 100),
  (4, 1, TRUE,  10);

INSERT INTO challenge_actions (user_id, challenge_id, action_date, status, validated_at) VALUES
  (2, 1, '2026-11-20', 'validated', '2026-11-20 18:00+01'),
  (2, 2, '2026-11-25', 'validated', '2026-11-25 19:30+01'),
  (2, 3, '2026-12-01', 'pending',   NULL),
  (3, 3, '2026-11-18', 'validated', '2026-11-18 08:45+01'),
  (3, 4, '2026-11-28', 'validated', '2026-11-28 20:00+01'),
  (3, 5, '2026-11-30', 'rejected',  NULL),
  (4, 1, '2026-12-02', 'pending',   NULL);

INSERT INTO badges (code, label) VALUES
  ('first-step', 'Premier défi validé'),
  ('cyclist',    'Cycliste'),
  ('eco-hero',   'Éco-héros (50 points)');

INSERT INTO user_badges (user_id, badge_id) VALUES
  (2, 1),
  (3, 1),
  (3, 2),
  (3, 3);