ALTER TABLE "theme_access" ADD COLUMN "invited_by" integer;--> statement-breakpoint
ALTER TABLE "themes" ADD COLUMN "members_can_invite" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "theme_access" ADD CONSTRAINT "theme_access_invited_by_users_id_fk" FOREIGN KEY ("invited_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;