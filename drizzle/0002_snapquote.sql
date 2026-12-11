CREATE TABLE "booking_photos" (
	"id" serial PRIMARY KEY NOT NULL,
	"booking_id" integer NOT NULL,
	"prompt_id" text NOT NULL,
	"prompt_label" text NOT NULL,
	"content_type" text NOT NULL,
	"byte_size" integer NOT NULL,
	"data" "bytea" NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "booking_photos_type" CHECK ("booking_photos"."content_type" in ('image/jpeg', 'image/png', 'image/webp')),
	CONSTRAINT "booking_photos_size" CHECK ("booking_photos"."byte_size" > 0 and "booking_photos"."byte_size" <= 8388608)
);
--> statement-breakpoint
CREATE TABLE "bookings" (
	"id" serial PRIMARY KEY NOT NULL,
	"token" text NOT NULL,
	"checkout_key" text NOT NULL,
	"job_id" text NOT NULL,
	"job_name" text NOT NULL,
	"price_min" integer NOT NULL,
	"price_max" integer NOT NULL,
	"callout_fee" integer NOT NULL,
	"currency" char(3) NOT NULL,
	"customer_name" text NOT NULL,
	"customer_phone" text NOT NULL,
	"customer_email" text NOT NULL,
	"address" text NOT NULL,
	"preferred_days" text NOT NULL,
	"note" text NOT NULL,
	"mode" text NOT NULL,
	"provider" text NOT NULL,
	"provider_reference" text NOT NULL,
	"status" text NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "bookings_token_unique" UNIQUE("token"),
	CONSTRAINT "bookings_checkout_key_unique" UNIQUE("checkout_key"),
	CONSTRAINT "bookings_mode" CHECK ("bookings"."mode" in ('test', 'live')),
	CONSTRAINT "bookings_status" CHECK ("bookings"."status" in ('pending', 'accepted', 'declined', 'done', 'cancelled')),
	CONSTRAINT "bookings_prices" CHECK ("bookings"."callout_fee" > 0 and "bookings"."price_min" > 0 and "bookings"."price_max" >= "bookings"."price_min")
);
--> statement-breakpoint
CREATE TABLE "owner_auth" (
	"id" integer PRIMARY KEY NOT NULL,
	"password_hash" text NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "owner_auth_singleton" CHECK ("owner_auth"."id" = 1)
);
--> statement-breakpoint
CREATE TABLE "owner_sessions" (
	"id" serial PRIMARY KEY NOT NULL,
	"token_hash" char(64) NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "owner_sessions_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
DROP TABLE "orders" CASCADE;--> statement-breakpoint
ALTER TABLE "booking_photos" ADD CONSTRAINT "booking_photos_booking_id_bookings_id_fk" FOREIGN KEY ("booking_id") REFERENCES "public"."bookings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "booking_photos_booking" ON "booking_photos" USING btree ("booking_id");--> statement-breakpoint
CREATE INDEX "bookings_created_at" ON "bookings" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "owner_sessions_expiry" ON "owner_sessions" USING btree ("expires_at");