CREATE TABLE "fluxuri" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nume" text NOT NULL,
	"implicit" boolean DEFAULT false NOT NULL,
	"activ" boolean DEFAULT true NOT NULL,
	"pasi" jsonb NOT NULL,
	CONSTRAINT "fluxuri_nume_unique" UNIQUE("nume")
);
--> statement-breakpoint
CREATE TABLE "incasari" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"lucrare_id" uuid NOT NULL,
	"data" date NOT NULL,
	"bani" bigint NOT NULL,
	"moneda" text NOT NULL,
	"mod" text NOT NULL,
	"document" text DEFAULT '' NOT NULL,
	"utilizator_id" uuid NOT NULL,
	"la" timestamp with time zone DEFAULT now() NOT NULL,
	"anulata_la" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "lucrari" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"numar" text NOT NULL,
	"oferta_id" uuid NOT NULL,
	"oferta_curenta_id" uuid NOT NULL,
	"stare" text DEFAULT 'deschisa' NOT NULL,
	"depozit_id" uuid,
	"adresa" text DEFAULT '' NOT NULL,
	"contact" text DEFAULT '' NOT NULL,
	"telefon" text DEFAULT '' NOT NULL,
	"loc" jsonb,
	"note" text DEFAULT '' NOT NULL,
	"avans_bp" integer DEFAULT 0 NOT NULL,
	"cheie" text NOT NULL,
	"motiv_anulare" text DEFAULT '' NOT NULL,
	"creata_la" timestamp with time zone DEFAULT now() NOT NULL,
	"incheiata_la" timestamp with time zone,
	CONSTRAINT "lucrari_numar_unique" UNIQUE("numar"),
	CONSTRAINT "lucrari_oferta_id_unique" UNIQUE("oferta_id"),
	CONSTRAINT "lucrari_cheie_unique" UNIQUE("cheie")
);
--> statement-breakpoint
CREATE TABLE "lucrari_poze" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"lucrare_id" uuid NOT NULL,
	"sarcina_id" uuid,
	"imagine" text NOT NULL,
	"nota" text DEFAULT '' NOT NULL,
	"utilizator_id" uuid NOT NULL,
	"la" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pontaje" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"sarcina_id" uuid NOT NULL,
	"utilizator_id" uuid NOT NULL,
	"inceput_la" timestamp with time zone DEFAULT now() NOT NULL,
	"sfarsit_la" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "sarcini" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"lucrare_id" uuid NOT NULL,
	"ordine" integer NOT NULL,
	"nume" text NOT NULL,
	"fel" text NOT NULL,
	"stare" text DEFAULT 'programata' NOT NULL,
	"dela" date NOT NULL,
	"pana_la" date NOT NULL,
	"zile" integer DEFAULT 1 NOT NULL,
	"pauza" integer DEFAULT 0 NOT NULL,
	"ora" text DEFAULT '' NOT NULL,
	"ora_pana" text DEFAULT '' NOT NULL,
	"utilaj_id" uuid,
	"mp" integer DEFAULT 0 NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"confirmare" text DEFAULT '' NOT NULL,
	"confirmare_mesaj" text DEFAULT '' NOT NULL,
	"bifate" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"terminata_la" timestamp with time zone,
	"terminata_de" uuid,
	"proces_verbal" jsonb
);
--> statement-breakpoint
CREATE TABLE "sarcini_oameni" (
	"sarcina_id" uuid NOT NULL,
	"utilizator_id" uuid NOT NULL,
	CONSTRAINT "sarcini_oameni_sarcina_id_utilizator_id_pk" PRIMARY KEY("sarcina_id","utilizator_id")
);
--> statement-breakpoint
CREATE TABLE "utilaje" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nume" text NOT NULL,
	"depozit_id" uuid,
	"mp_pe_zi" integer,
	"activ" boolean DEFAULT true NOT NULL,
	CONSTRAINT "utilaje_nume_unique" UNIQUE("nume")
);
--> statement-breakpoint
CREATE TABLE "zile_blocate" (
	"zi" date PRIMARY KEY NOT NULL,
	"motiv" text DEFAULT '' NOT NULL
);
--> statement-breakpoint
ALTER TABLE "depozite" ADD COLUMN "loc" jsonb;--> statement-breakpoint
ALTER TABLE "imagini" ADD COLUMN "privata" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "oferte" ADD COLUMN "act_pentru" uuid;--> statement-breakpoint
ALTER TABLE "oferte" ADD COLUMN "act_nr" integer;--> statement-breakpoint
ALTER TABLE "setari" ADD COLUMN "avans_bp" integer DEFAULT 5000 NOT NULL;--> statement-breakpoint
ALTER TABLE "utilizatori" ADD COLUMN "depozit_id" uuid;--> statement-breakpoint
ALTER TABLE "incasari" ADD CONSTRAINT "incasari_lucrare_id_lucrari_id_fk" FOREIGN KEY ("lucrare_id") REFERENCES "public"."lucrari"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "incasari" ADD CONSTRAINT "incasari_utilizator_id_utilizatori_id_fk" FOREIGN KEY ("utilizator_id") REFERENCES "public"."utilizatori"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lucrari" ADD CONSTRAINT "lucrari_oferta_id_oferte_id_fk" FOREIGN KEY ("oferta_id") REFERENCES "public"."oferte"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lucrari" ADD CONSTRAINT "lucrari_oferta_curenta_id_oferte_id_fk" FOREIGN KEY ("oferta_curenta_id") REFERENCES "public"."oferte"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lucrari" ADD CONSTRAINT "lucrari_depozit_id_depozite_id_fk" FOREIGN KEY ("depozit_id") REFERENCES "public"."depozite"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lucrari_poze" ADD CONSTRAINT "lucrari_poze_lucrare_id_lucrari_id_fk" FOREIGN KEY ("lucrare_id") REFERENCES "public"."lucrari"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lucrari_poze" ADD CONSTRAINT "lucrari_poze_sarcina_id_sarcini_id_fk" FOREIGN KEY ("sarcina_id") REFERENCES "public"."sarcini"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lucrari_poze" ADD CONSTRAINT "lucrari_poze_utilizator_id_utilizatori_id_fk" FOREIGN KEY ("utilizator_id") REFERENCES "public"."utilizatori"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pontaje" ADD CONSTRAINT "pontaje_sarcina_id_sarcini_id_fk" FOREIGN KEY ("sarcina_id") REFERENCES "public"."sarcini"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pontaje" ADD CONSTRAINT "pontaje_utilizator_id_utilizatori_id_fk" FOREIGN KEY ("utilizator_id") REFERENCES "public"."utilizatori"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sarcini" ADD CONSTRAINT "sarcini_lucrare_id_lucrari_id_fk" FOREIGN KEY ("lucrare_id") REFERENCES "public"."lucrari"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sarcini" ADD CONSTRAINT "sarcini_utilaj_id_utilaje_id_fk" FOREIGN KEY ("utilaj_id") REFERENCES "public"."utilaje"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sarcini" ADD CONSTRAINT "sarcini_terminata_de_utilizatori_id_fk" FOREIGN KEY ("terminata_de") REFERENCES "public"."utilizatori"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sarcini_oameni" ADD CONSTRAINT "sarcini_oameni_sarcina_id_sarcini_id_fk" FOREIGN KEY ("sarcina_id") REFERENCES "public"."sarcini"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sarcini_oameni" ADD CONSTRAINT "sarcini_oameni_utilizator_id_utilizatori_id_fk" FOREIGN KEY ("utilizator_id") REFERENCES "public"."utilizatori"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "utilaje" ADD CONSTRAINT "utilaje_depozit_id_depozite_id_fk" FOREIGN KEY ("depozit_id") REFERENCES "public"."depozite"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "incasari_lucrare" ON "incasari" USING btree ("lucrare_id");--> statement-breakpoint
CREATE INDEX "lucrari_stare" ON "lucrari" USING btree ("stare");--> statement-breakpoint
CREATE INDEX "lucrari_poze_lucrare" ON "lucrari_poze" USING btree ("lucrare_id");--> statement-breakpoint
CREATE INDEX "pontaje_sarcina" ON "pontaje" USING btree ("sarcina_id");--> statement-breakpoint
CREATE UNIQUE INDEX "pontaje_unul" ON "pontaje" USING btree ("utilizator_id") WHERE sfarsit_la is null;--> statement-breakpoint
CREATE INDEX "sarcini_lucrare" ON "sarcini" USING btree ("lucrare_id");--> statement-breakpoint
CREATE INDEX "sarcini_zile" ON "sarcini" USING btree ("dela","pana_la");--> statement-breakpoint
CREATE INDEX "sarcini_oameni_om" ON "sarcini_oameni" USING btree ("utilizator_id");--> statement-breakpoint
ALTER TABLE "oferte" ADD CONSTRAINT "oferte_act_pentru_lucrari_id_fk" FOREIGN KEY ("act_pentru") REFERENCES "public"."lucrari"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "utilizatori" ADD CONSTRAINT "utilizatori_depozit_id_depozite_id_fk" FOREIGN KEY ("depozit_id") REFERENCES "public"."depozite"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "oferte_act" ON "oferte" USING btree ("act_pentru","act_nr");--> statement-breakpoint
INSERT INTO "fluxuri" ("nume", "implicit", "pasi") VALUES
('Blat cu măsurare', true, '[{"nume":"Măsurare","fel":"masurare","zile":1,"pauza":2,"utilajId":null,"omId":null},{"nume":"Tăiere","fel":"atelier","zile":1,"pauza":0,"utilajId":null,"omId":null},{"nume":"Finisare","fel":"atelier","zile":1,"pauza":1,"utilajId":null,"omId":null},{"nume":"Montaj","fel":"montaj","zile":1,"pauza":0,"utilajId":null,"omId":null}]'),
('Trepte, pervaze, placaj', false, '[{"nume":"Măsurare","fel":"masurare","zile":1,"pauza":1,"utilajId":null,"omId":null},{"nume":"Tăiere","fel":"atelier","zile":1,"pauza":0,"utilajId":null,"omId":null},{"nume":"Finisare","fel":"atelier","zile":1,"pauza":0,"utilajId":null,"omId":null},{"nume":"Montaj","fel":"montaj","zile":2,"pauza":0,"utilajId":null,"omId":null}]'),
('Ridicare din depozit', false, '[{"nume":"Tăiere","fel":"atelier","zile":1,"pauza":0,"utilajId":null,"omId":null},{"nume":"Finisare","fel":"atelier","zile":1,"pauza":0,"utilajId":null,"omId":null},{"nume":"Ridicare de client","fel":"montaj","zile":1,"pauza":0,"utilajId":null,"omId":null}]');
