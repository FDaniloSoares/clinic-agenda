ALTER TABLE "pacients" DROP CONSTRAINT IF EXISTS "pacients_email_unique";--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "stripe_customer_id" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "stripe_subscription_id" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "plan" text;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "appointments_doctor_id_date_unique" ON "appointments" USING btree ("doctor_id","date");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "pacients_clinic_id_email_unique" ON "pacients" USING btree ("clinic_id","email");