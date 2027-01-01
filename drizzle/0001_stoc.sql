CREATE TABLE "comenzi_furnizor" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"numar" text NOT NULL,
	"furnizor_id" uuid NOT NULL,
	"depozit_id" uuid NOT NULL,
	"stare" text DEFAULT 'ciorna' NOT NULL,
	"moneda" text NOT NULL,
	"curs" integer NOT NULL,
	"consignatie" boolean DEFAULT false NOT NULL,
	"sosire_la" date,
	"note" text DEFAULT '' NOT NULL,
	"creata_de" uuid NOT NULL,
	"creata_la" timestamp with time zone DEFAULT now() NOT NULL,
	"trimisa_la" timestamp with time zone,
	CONSTRAINT "comenzi_furnizor_numar_unique" UNIQUE("numar")
);
--> statement-breakpoint
CREATE TABLE "comenzi_linii" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"comanda_id" uuid NOT NULL,
	"ordine" integer NOT NULL,
	"varianta_id" uuid NOT NULL,
	"fel" text NOT NULL,
	"lungime_mm" integer NOT NULL,
	"latime_mm" integer NOT NULL,
	"bucati" integer NOT NULL,
	"pret_bani" bigint NOT NULL,
	"primite" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "depozite" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nume" text NOT NULL,
	"adresa" text DEFAULT '' NOT NULL,
	"activ" boolean DEFAULT true NOT NULL,
	CONSTRAINT "depozite_nume_unique" UNIQUE("nume")
);
--> statement-breakpoint
CREATE TABLE "furnizori" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nume" text NOT NULL,
	"cif" text DEFAULT '' NOT NULL,
	"tara" text DEFAULT '' NOT NULL,
	"adresa" text DEFAULT '' NOT NULL,
	"contact" text DEFAULT '' NOT NULL,
	"telefon" text DEFAULT '' NOT NULL,
	"email" text DEFAULT '' NOT NULL,
	"moneda" text DEFAULT 'EUR' NOT NULL,
	"cod_saga" text DEFAULT '' NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"activ" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "inventare" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"depozit_id" uuid NOT NULL,
	"pornit_de" uuid NOT NULL,
	"pornit_la" timestamp with time zone DEFAULT now() NOT NULL,
	"inchis_la" timestamp with time zone,
	"rezultat" jsonb
);
--> statement-breakpoint
CREATE TABLE "inventare_bucati" (
	"inventar_id" uuid NOT NULL,
	"placa_id" uuid NOT NULL,
	"bucati" integer NOT NULL,
	"raft" text DEFAULT '' NOT NULL,
	"utilizator_id" uuid NOT NULL,
	"la" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "inventare_bucati_inventar_id_placa_id_pk" PRIMARY KEY("inventar_id","placa_id")
);
--> statement-breakpoint
CREATE TABLE "miscari" (
	"id" serial PRIMARY KEY NOT NULL,
	"placa_id" uuid NOT NULL,
	"fel" text NOT NULL,
	"bucati" integer NOT NULL,
	"mm2" bigint NOT NULL,
	"din_depozit_id" uuid,
	"in_depozit_id" uuid,
	"oferta_id" uuid,
	"utilizator_id" uuid,
	"la" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "placi" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cod" text NOT NULL,
	"fel" text NOT NULL,
	"varianta_id" uuid NOT NULL,
	"lungime_mm" integer NOT NULL,
	"latime_mm" integer NOT NULL,
	"bucati" integer DEFAULT 1 NOT NULL,
	"stare" text DEFAULT 'stoc' NOT NULL,
	"depozit_id" uuid NOT NULL,
	"raft" text DEFAULT '' NOT NULL,
	"lot" text DEFAULT '' NOT NULL,
	"defecte" text DEFAULT '' NOT NULL,
	"imagine" text DEFAULT '' NOT NULL,
	"cost_mp_bani" bigint,
	"consignatie" boolean DEFAULT false NOT NULL,
	"furnizor_id" uuid,
	"receptie_id" uuid,
	"linie_id" uuid,
	"parinte_id" uuid,
	"creata_la" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "placi_cod_unique" UNIQUE("cod")
);
--> statement-breakpoint
CREATE TABLE "receptii" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"numar" text NOT NULL,
	"comanda_id" uuid NOT NULL,
	"document" text DEFAULT '' NOT NULL,
	"data" date NOT NULL,
	"curs" integer NOT NULL,
	"transport_bani" bigint DEFAULT 0 NOT NULL,
	"utilizator_id" uuid NOT NULL,
	"la" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "receptii_numar_unique" UNIQUE("numar")
);
--> statement-breakpoint
CREATE TABLE "rezervari" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"placa_id" uuid NOT NULL,
	"bucati" integer DEFAULT 1 NOT NULL,
	"oferta_id" uuid,
	"client_id" uuid,
	"pana_la" date NOT NULL,
	"utilizator_id" uuid NOT NULL,
	"creata_la" timestamp with time zone DEFAULT now() NOT NULL,
	"incheiata_la" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "comenzi_furnizor" ADD CONSTRAINT "comenzi_furnizor_furnizor_id_furnizori_id_fk" FOREIGN KEY ("furnizor_id") REFERENCES "public"."furnizori"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "comenzi_furnizor" ADD CONSTRAINT "comenzi_furnizor_depozit_id_depozite_id_fk" FOREIGN KEY ("depozit_id") REFERENCES "public"."depozite"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "comenzi_furnizor" ADD CONSTRAINT "comenzi_furnizor_creata_de_utilizatori_id_fk" FOREIGN KEY ("creata_de") REFERENCES "public"."utilizatori"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "comenzi_linii" ADD CONSTRAINT "comenzi_linii_comanda_id_comenzi_furnizor_id_fk" FOREIGN KEY ("comanda_id") REFERENCES "public"."comenzi_furnizor"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "comenzi_linii" ADD CONSTRAINT "comenzi_linii_varianta_id_variante_id_fk" FOREIGN KEY ("varianta_id") REFERENCES "public"."variante"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventare" ADD CONSTRAINT "inventare_depozit_id_depozite_id_fk" FOREIGN KEY ("depozit_id") REFERENCES "public"."depozite"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventare" ADD CONSTRAINT "inventare_pornit_de_utilizatori_id_fk" FOREIGN KEY ("pornit_de") REFERENCES "public"."utilizatori"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventare_bucati" ADD CONSTRAINT "inventare_bucati_inventar_id_inventare_id_fk" FOREIGN KEY ("inventar_id") REFERENCES "public"."inventare"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventare_bucati" ADD CONSTRAINT "inventare_bucati_placa_id_placi_id_fk" FOREIGN KEY ("placa_id") REFERENCES "public"."placi"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventare_bucati" ADD CONSTRAINT "inventare_bucati_utilizator_id_utilizatori_id_fk" FOREIGN KEY ("utilizator_id") REFERENCES "public"."utilizatori"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "miscari" ADD CONSTRAINT "miscari_placa_id_placi_id_fk" FOREIGN KEY ("placa_id") REFERENCES "public"."placi"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "miscari" ADD CONSTRAINT "miscari_din_depozit_id_depozite_id_fk" FOREIGN KEY ("din_depozit_id") REFERENCES "public"."depozite"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "miscari" ADD CONSTRAINT "miscari_in_depozit_id_depozite_id_fk" FOREIGN KEY ("in_depozit_id") REFERENCES "public"."depozite"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "miscari" ADD CONSTRAINT "miscari_oferta_id_oferte_id_fk" FOREIGN KEY ("oferta_id") REFERENCES "public"."oferte"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "miscari" ADD CONSTRAINT "miscari_utilizator_id_utilizatori_id_fk" FOREIGN KEY ("utilizator_id") REFERENCES "public"."utilizatori"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "placi" ADD CONSTRAINT "placi_varianta_id_variante_id_fk" FOREIGN KEY ("varianta_id") REFERENCES "public"."variante"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "placi" ADD CONSTRAINT "placi_depozit_id_depozite_id_fk" FOREIGN KEY ("depozit_id") REFERENCES "public"."depozite"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "placi" ADD CONSTRAINT "placi_furnizor_id_furnizori_id_fk" FOREIGN KEY ("furnizor_id") REFERENCES "public"."furnizori"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "placi" ADD CONSTRAINT "placi_receptie_id_receptii_id_fk" FOREIGN KEY ("receptie_id") REFERENCES "public"."receptii"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "placi" ADD CONSTRAINT "placi_linie_id_comenzi_linii_id_fk" FOREIGN KEY ("linie_id") REFERENCES "public"."comenzi_linii"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "placi" ADD CONSTRAINT "placi_parinte_id_placi_id_fk" FOREIGN KEY ("parinte_id") REFERENCES "public"."placi"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "receptii" ADD CONSTRAINT "receptii_comanda_id_comenzi_furnizor_id_fk" FOREIGN KEY ("comanda_id") REFERENCES "public"."comenzi_furnizor"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "receptii" ADD CONSTRAINT "receptii_utilizator_id_utilizatori_id_fk" FOREIGN KEY ("utilizator_id") REFERENCES "public"."utilizatori"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rezervari" ADD CONSTRAINT "rezervari_placa_id_placi_id_fk" FOREIGN KEY ("placa_id") REFERENCES "public"."placi"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rezervari" ADD CONSTRAINT "rezervari_oferta_id_oferte_id_fk" FOREIGN KEY ("oferta_id") REFERENCES "public"."oferte"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rezervari" ADD CONSTRAINT "rezervari_client_id_clienti_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clienti"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rezervari" ADD CONSTRAINT "rezervari_utilizator_id_utilizatori_id_fk" FOREIGN KEY ("utilizator_id") REFERENCES "public"."utilizatori"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "comenzi_furnizor_stare" ON "comenzi_furnizor" USING btree ("stare");--> statement-breakpoint
CREATE INDEX "comenzi_linii_comanda" ON "comenzi_linii" USING btree ("comanda_id");--> statement-breakpoint
CREATE INDEX "miscari_placa" ON "miscari" USING btree ("placa_id");--> statement-breakpoint
CREATE INDEX "placi_varianta" ON "placi" USING btree ("varianta_id","stare");--> statement-breakpoint
CREATE INDEX "placi_depozit" ON "placi" USING btree ("depozit_id","stare");--> statement-breakpoint
CREATE INDEX "receptii_comanda" ON "receptii" USING btree ("comanda_id");--> statement-breakpoint
CREATE INDEX "rezervari_placa" ON "rezervari" USING btree ("placa_id");--> statement-breakpoint
CREATE INDEX "rezervari_oferta" ON "rezervari" USING btree ("oferta_id");