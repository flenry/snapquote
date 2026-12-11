CREATE TABLE "attempts" (
	"id" serial PRIMARY KEY NOT NULL,
	"visitor" char(64) NOT NULL,
	"created_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "orders" (
	"id" serial PRIMARY KEY NOT NULL,
	"token" text NOT NULL,
	"checkout_key" text NOT NULL,
	"plan_id" text NOT NULL,
	"plan_name" text NOT NULL,
	"period" text NOT NULL,
	"currency" char(3) NOT NULL,
	"subtotal" integer NOT NULL,
	"discount" integer NOT NULL,
	"discount_code" text,
	"tax" integer NOT NULL,
	"total" integer NOT NULL,
	"email" text NOT NULL,
	"mode" text NOT NULL,
	"provider" text NOT NULL,
	"provider_reference" text NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "orders_token_unique" UNIQUE("token"),
	CONSTRAINT "orders_checkout_key_unique" UNIQUE("checkout_key"),
	CONSTRAINT "orders_mode" CHECK ("orders"."mode" in ('test', 'live')),
	CONSTRAINT "orders_total_adds_up" CHECK ("orders"."total" = "orders"."subtotal" - "orders"."discount" + "orders"."tax" and "orders"."discount" between 0 and "orders"."subtotal" and "orders"."tax" >= 0)
);
--> statement-breakpoint
CREATE INDEX "attempts_visitor_time" ON "attempts" USING btree ("visitor","created_at");