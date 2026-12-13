DELETE FROM notifications WHERE actor_id IN (SELECT id FROM users WHERE is_seed) OR type IN ('game_invite','game_update');
--> statement-breakpoint
DELETE FROM messages WHERE sender_id IN (SELECT id FROM users WHERE is_seed) OR recipient_id IN (SELECT id FROM users WHERE is_seed);
--> statement-breakpoint
DELETE FROM friendships WHERE requester_id IN (SELECT id FROM users WHERE is_seed) OR addressee_id IN (SELECT id FROM users WHERE is_seed);
--> statement-breakpoint
DELETE FROM ratings WHERE user_id IN (SELECT id FROM users WHERE is_seed) OR game_id <> (SELECT id FROM games WHERE title = 'Tower Tumble Obby' ORDER BY id LIMIT 1);
--> statement-breakpoint
DELETE FROM users WHERE is_seed;
--> statement-breakpoint
UPDATE users SET current_game_id = NULL;
--> statement-breakpoint
DELETE FROM games WHERE id <> (SELECT id FROM games WHERE title = 'Tower Tumble Obby' ORDER BY id LIMIT 1);
--> statement-breakpoint
UPDATE games SET is_featured = true, visits = 0, playing = 0, likes = (SELECT count(*) FROM ratings r WHERE r.game_id = games.id AND r.liked), dislikes = (SELECT count(*) FROM ratings r WHERE r.game_id = games.id AND NOT r.liked);
