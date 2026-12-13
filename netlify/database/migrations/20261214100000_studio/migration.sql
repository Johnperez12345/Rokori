ALTER TABLE "games" ADD COLUMN "published" boolean NOT NULL DEFAULT true;
--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN "owner_id" integer REFERENCES "users"("id") ON DELETE SET NULL;
--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN "world" text;
--> statement-breakpoint
CREATE INDEX "games_owner_idx" ON "games" ("owner_id");
