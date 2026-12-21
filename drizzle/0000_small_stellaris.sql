CREATE TABLE "activity_logs" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer,
	"action" varchar(255) NOT NULL,
	"entity_type" varchar(50),
	"entity_id" integer,
	"details" json,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "contact_lenses" (
	"id" serial PRIMARY KEY NOT NULL,
	"type" varchar(20) DEFAULT 'contact' NOT NULL,
	"brand" varchar(255),
	"color" varchar(100),
	"is_clear" boolean DEFAULT false,
	"lens_power" varchar(50),
	"pieces" integer DEFAULT 1 NOT NULL,
	"selling_price" numeric(10, 2) DEFAULT '0',
	"purchasing_price" numeric(10, 2) DEFAULT '0',
	"discount" numeric(10, 2) DEFAULT '0',
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "customers" (
	"id" serial PRIMARY KEY NOT NULL,
	"customer_id" varchar(20) NOT NULL,
	"full_name" varchar(255) NOT NULL,
	"phone" varchar(20) NOT NULL,
	"address" text,
	"star_rating" integer DEFAULT 0,
	"notes" text,
	"status" varchar(20) DEFAULT 'active' NOT NULL,
	"created_by" integer,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"deleted_at" timestamp,
	CONSTRAINT "customers_customer_id_unique" UNIQUE("customer_id")
);
--> statement-breakpoint
CREATE TABLE "daily_expenses" (
	"id" serial PRIMARY KEY NOT NULL,
	"date" date NOT NULL,
	"items" json DEFAULT '[]'::json,
	"total" numeric(10, 2) DEFAULT '0',
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "family_members" (
	"id" serial PRIMARY KEY NOT NULL,
	"customer_id" integer NOT NULL,
	"name" varchar(255) NOT NULL,
	"relationship" varchar(100),
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "frames" (
	"id" serial PRIMARY KEY NOT NULL,
	"brand" varchar(255),
	"model_no" varchar(255),
	"frame_type" varchar(100),
	"color" varchar(100),
	"material" varchar(100),
	"size" varchar(50),
	"quantity" integer DEFAULT 1 NOT NULL,
	"selling_price" numeric(10, 2) DEFAULT '0',
	"purchasing_price" numeric(10, 2) DEFAULT '0',
	"discount" numeric(10, 2) DEFAULT '0',
	"notes" text,
	"status" varchar(20) DEFAULT 'available' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "lenses" (
	"id" serial PRIMARY KEY NOT NULL,
	"material" varchar(100),
	"lens_type" varchar(100),
	"lens_sign" varchar(20),
	"lens_index" varchar(10),
	"features" json DEFAULT '[]'::json,
	"pieces" integer DEFAULT 1 NOT NULL,
	"selling_price" numeric(10, 2) DEFAULT '0',
	"purchasing_price" numeric(10, 2) DEFAULT '0',
	"discount" numeric(10, 2) DEFAULT '0',
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "loose_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"date" date NOT NULL,
	"lens_solution" numeric(10, 2) DEFAULT '0',
	"only_frames" numeric(10, 2) DEFAULT '0',
	"only_sunglasses" numeric(10, 2) DEFAULT '0',
	"color_lens" numeric(10, 2) DEFAULT '0',
	"clear_lens" numeric(10, 2) DEFAULT '0',
	"eye_testing" numeric(10, 2) DEFAULT '0',
	"cleaner" numeric(10, 2) DEFAULT '0',
	"repairing_service" numeric(10, 2) DEFAULT '0',
	"others" numeric(10, 2) DEFAULT '0',
	"note" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "orders" (
	"id" serial PRIMARY KEY NOT NULL,
	"order_number" varchar(30) NOT NULL,
	"customer_id" integer NOT NULL,
	"family_member_id" integer,
	"prescription_id" integer,
	"frame_brand" varchar(255),
	"frame_model" varchar(255),
	"frame_type" varchar(100),
	"frame_color" varchar(100),
	"frame_material" varchar(100),
	"frame_size" varchar(50),
	"frame_price" numeric(10, 2) DEFAULT '0',
	"frame_discount" numeric(10, 2) DEFAULT '0',
	"lens_material" varchar(100),
	"lens_type" varchar(100),
	"lens_index" varchar(10),
	"lens_features" json DEFAULT '[]'::json,
	"lens_price" numeric(10, 2) DEFAULT '0',
	"lens_discount" numeric(10, 2) DEFAULT '0',
	"contact_lens_brand" varchar(255),
	"contact_lens_color" varchar(100),
	"contact_lens_power" varchar(50),
	"contact_lens_price" numeric(10, 2) DEFAULT '0',
	"contact_lens_discount" numeric(10, 2) DEFAULT '0',
	"cosmetic_lens_brand" varchar(255),
	"cosmetic_lens_color" varchar(100),
	"cosmetic_lens_power" varchar(50),
	"cosmetic_lens_price" numeric(10, 2) DEFAULT '0',
	"cosmetic_lens_discount" numeric(10, 2) DEFAULT '0',
	"subtotal" numeric(10, 2) DEFAULT '0',
	"discount" numeric(10, 2) DEFAULT '0',
	"total" numeric(10, 2) DEFAULT '0',
	"advance" numeric(10, 2) DEFAULT '0',
	"amount_received" numeric(10, 2) DEFAULT '0',
	"remaining" numeric(10, 2) DEFAULT '0',
	"payment_method" varchar(50),
	"status" varchar(20) DEFAULT 'pending' NOT NULL,
	"notes" text,
	"created_by" integer,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"delivered_at" timestamp,
	CONSTRAINT "orders_order_number_unique" UNIQUE("order_number")
);
--> statement-breakpoint
CREATE TABLE "payments" (
	"id" serial PRIMARY KEY NOT NULL,
	"payment_id" varchar(30) NOT NULL,
	"customer_id" integer NOT NULL,
	"order_id" integer,
	"amount" numeric(10, 2) NOT NULL,
	"payment_method" varchar(50) NOT NULL,
	"reference_notes" text,
	"recorded_by" integer,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "payments_payment_id_unique" UNIQUE("payment_id")
);
--> statement-breakpoint
CREATE TABLE "prescriptions" (
	"id" serial PRIMARY KEY NOT NULL,
	"customer_id" integer NOT NULL,
	"family_member_id" integer,
	"source" varchar(50) DEFAULT 'Optical Management System' NOT NULL,
	"other_source_name" varchar(255),
	"od_sph" varchar(20),
	"od_cyl" varchar(20),
	"od_axis" varchar(20),
	"od_va" varchar(20),
	"od_add" varchar(20),
	"os_sph" varchar(20),
	"os_cyl" varchar(20),
	"os_axis" varchar(20),
	"os_va" varchar(20),
	"os_add" varchar(20),
	"pd" varchar(20),
	"near_pd" varchar(20),
	"prism" varchar(50),
	"remarks" text,
	"prescription_date" date,
	"created_by" integer,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "settings" (
	"id" serial PRIMARY KEY NOT NULL,
	"key" varchar(100) NOT NULL,
	"value" text,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "settings_key_unique" UNIQUE("key")
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" varchar(255) NOT NULL,
	"email" varchar(255) NOT NULL,
	"password_hash" text NOT NULL,
	"role" varchar(50) DEFAULT 'admin' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "activity_logs" ADD CONSTRAINT "activity_logs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customers" ADD CONSTRAINT "customers_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "family_members" ADD CONSTRAINT "family_members_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_family_member_id_family_members_id_fk" FOREIGN KEY ("family_member_id") REFERENCES "public"."family_members"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_prescription_id_prescriptions_id_fk" FOREIGN KEY ("prescription_id") REFERENCES "public"."prescriptions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_recorded_by_users_id_fk" FOREIGN KEY ("recorded_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prescriptions" ADD CONSTRAINT "prescriptions_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prescriptions" ADD CONSTRAINT "prescriptions_family_member_id_family_members_id_fk" FOREIGN KEY ("family_member_id") REFERENCES "public"."family_members"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prescriptions" ADD CONSTRAINT "prescriptions_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;