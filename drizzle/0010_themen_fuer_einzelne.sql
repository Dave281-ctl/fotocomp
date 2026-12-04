CREATE TABLE "theme_access" (
	"theme_id" integer NOT NULL,
	"user_id" integer NOT NULL,
	CONSTRAINT "theme_access_theme_id_user_id_pk" PRIMARY KEY("theme_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "themes" ADD COLUMN "restricted" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "theme_access" ADD CONSTRAINT "theme_access_theme_id_themes_id_fk" FOREIGN KEY ("theme_id") REFERENCES "public"."themes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "theme_access" ADD CONSTRAINT "theme_access_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;