CREATE TABLE "cereri" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nume" text NOT NULL,
	"telefon" text DEFAULT '' NOT NULL,
	"email" text DEFAULT '' NOT NULL,
	"sursa" text DEFAULT '' NOT NULL,
	"lucrare" text DEFAULT '' NOT NULL,
	"valoare_bani" bigint,
	"stare" text DEFAULT 'noua' NOT NULL,
	"responsabil_id" uuid NOT NULL,
	"client_id" uuid,
	"revenire_la" date,
	"motiv_pierdere" text DEFAULT '' NOT NULL,
	"creata_la" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cereri_note" (
	"id" serial PRIMARY KEY NOT NULL,
	"cerere_id" uuid NOT NULL,
	"utilizator_id" uuid NOT NULL,
	"text" text NOT NULL,
	"la" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "clienti" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"fel" text NOT NULL,
	"nume" text NOT NULL,
	"cif" text DEFAULT '' NOT NULL,
	"reg_com" text DEFAULT '' NOT NULL,
	"cod_saga" text DEFAULT '' NOT NULL,
	"contact" text DEFAULT '' NOT NULL,
	"telefon" text DEFAULT '' NOT NULL,
	"email" text DEFAULT '' NOT NULL,
	"adresa" text DEFAULT '' NOT NULL,
	"localitate" text DEFAULT '' NOT NULL,
	"judet" text DEFAULT '' NOT NULL,
	"nivel_id" uuid NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"creat_la" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "contoare" (
	"serie" text PRIMARY KEY NOT NULL,
	"ultimul" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "imagini" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tip" text NOT NULL,
	"date" "bytea" NOT NULL,
	"la" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "jurnal" (
	"id" serial PRIMARY KEY NOT NULL,
	"utilizator_id" uuid,
	"fel" text NOT NULL,
	"obiect_id" text NOT NULL,
	"mesaj" text NOT NULL,
	"la" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "niveluri" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nume" text NOT NULL,
	"implicit" boolean DEFAULT false NOT NULL,
	CONSTRAINT "niveluri_nume_unique" UNIQUE("nume")
);
--> statement-breakpoint
CREATE TABLE "oferte" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"numar" text NOT NULL,
	"titlu" text NOT NULL,
	"santier" text DEFAULT '' NOT NULL,
	"client_id" uuid NOT NULL,
	"cerere_id" uuid,
	"responsabil_id" uuid NOT NULL,
	"stare" text DEFAULT 'ciorna' NOT NULL,
	"versiune" integer DEFAULT 1 NOT NULL,
	"moneda" text DEFAULT 'RON' NOT NULL,
	"curs" integer NOT NULL,
	"cota_tva_bp" integer NOT NULL,
	"preturi_cu_tva" boolean DEFAULT false NOT NULL,
	"discount_bp" integer DEFAULT 0 NOT NULL,
	"valabila_pana" date NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"corp" jsonb NOT NULL,
	"rev" integer DEFAULT 1 NOT NULL,
	"fara_tva_bani" bigint DEFAULT 0 NOT NULL,
	"total_bani" bigint DEFAULT 0 NOT NULL,
	"cheie" text NOT NULL,
	"motiv_refuz" text DEFAULT '' NOT NULL,
	"trimisa_la" timestamp with time zone,
	"decisa_la" timestamp with time zone,
	"creata_la" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizata_la" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "oferte_numar_unique" UNIQUE("numar"),
	CONSTRAINT "oferte_cheie_unique" UNIQUE("cheie")
);
--> statement-breakpoint
CREATE TABLE "oferte_versiuni" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"oferta_id" uuid NOT NULL,
	"versiune" integer NOT NULL,
	"document" jsonb NOT NULL,
	"trimisa_la" timestamp with time zone DEFAULT now() NOT NULL,
	"trimisa_de" uuid,
	"semnat_de" text,
	"semnat_la" timestamp with time zone,
	"semnatura" text
);
--> statement-breakpoint
CREATE TABLE "preturi" (
	"varianta_id" uuid NOT NULL,
	"nivel_id" uuid NOT NULL,
	"bani" bigint NOT NULL,
	"moneda" text NOT NULL,
	CONSTRAINT "preturi_varianta_id_nivel_id_pk" PRIMARY KEY("varianta_id","nivel_id")
);
--> statement-breakpoint
CREATE TABLE "preturi_client" (
	"client_id" uuid NOT NULL,
	"varianta_id" uuid NOT NULL,
	"bani" bigint NOT NULL,
	"moneda" text NOT NULL,
	"pana" date,
	CONSTRAINT "preturi_client_client_id_varianta_id_pk" PRIMARY KEY("client_id","varianta_id")
);
--> statement-breakpoint
CREATE TABLE "produse" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nume" text NOT NULL,
	"fel" text NOT NULL,
	"categorie" text NOT NULL,
	"unitate" text NOT NULL,
	"imagine" text DEFAULT '' NOT NULL,
	"activ" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sesiuni" (
	"id" text PRIMARY KEY NOT NULL,
	"utilizator_id" uuid NOT NULL,
	"expira_la" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "setari" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"firma" text NOT NULL,
	"cif" text DEFAULT '' NOT NULL,
	"reg_com" text DEFAULT '' NOT NULL,
	"adresa" text DEFAULT '' NOT NULL,
	"telefon" text DEFAULT '' NOT NULL,
	"email" text DEFAULT '' NOT NULL,
	"banca" text DEFAULT '' NOT NULL,
	"iban" text DEFAULT '' NOT NULL,
	"cota_tva_bp" integer DEFAULT 2100 NOT NULL,
	"curs" integer DEFAULT 50000 NOT NULL,
	"valabilitate_zile" integer DEFAULT 7 NOT NULL,
	"note" text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "utilizatori" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nume" text NOT NULL,
	"email" text NOT NULL,
	"telefon" text DEFAULT '' NOT NULL,
	"parola" text NOT NULL,
	"rol" text NOT NULL,
	"activ" boolean DEFAULT true NOT NULL,
	"discount_max_bp" integer DEFAULT 500 NOT NULL,
	"incercari_gresite" integer DEFAULT 0 NOT NULL,
	"blocat_pana" timestamp with time zone,
	CONSTRAINT "utilizatori_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "variante" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"produs_id" uuid NOT NULL,
	"grosime_mm" integer,
	"finisaj" text DEFAULT '' NOT NULL,
	"cod_saga" text DEFAULT '' NOT NULL,
	"cost_bani" bigint,
	"cost_moneda" text DEFAULT 'RON' NOT NULL,
	"mod_pret" text DEFAULT 'fix' NOT NULL,
	"mod_bp" integer DEFAULT 0 NOT NULL,
	"activ" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
ALTER TABLE "cereri" ADD CONSTRAINT "cereri_responsabil_id_utilizatori_id_fk" FOREIGN KEY ("responsabil_id") REFERENCES "public"."utilizatori"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cereri" ADD CONSTRAINT "cereri_client_id_clienti_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clienti"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cereri_note" ADD CONSTRAINT "cereri_note_cerere_id_cereri_id_fk" FOREIGN KEY ("cerere_id") REFERENCES "public"."cereri"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cereri_note" ADD CONSTRAINT "cereri_note_utilizator_id_utilizatori_id_fk" FOREIGN KEY ("utilizator_id") REFERENCES "public"."utilizatori"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clienti" ADD CONSTRAINT "clienti_nivel_id_niveluri_id_fk" FOREIGN KEY ("nivel_id") REFERENCES "public"."niveluri"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "jurnal" ADD CONSTRAINT "jurnal_utilizator_id_utilizatori_id_fk" FOREIGN KEY ("utilizator_id") REFERENCES "public"."utilizatori"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "oferte" ADD CONSTRAINT "oferte_client_id_clienti_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clienti"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "oferte" ADD CONSTRAINT "oferte_cerere_id_cereri_id_fk" FOREIGN KEY ("cerere_id") REFERENCES "public"."cereri"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "oferte" ADD CONSTRAINT "oferte_responsabil_id_utilizatori_id_fk" FOREIGN KEY ("responsabil_id") REFERENCES "public"."utilizatori"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "oferte_versiuni" ADD CONSTRAINT "oferte_versiuni_oferta_id_oferte_id_fk" FOREIGN KEY ("oferta_id") REFERENCES "public"."oferte"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "oferte_versiuni" ADD CONSTRAINT "oferte_versiuni_trimisa_de_utilizatori_id_fk" FOREIGN KEY ("trimisa_de") REFERENCES "public"."utilizatori"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "preturi" ADD CONSTRAINT "preturi_varianta_id_variante_id_fk" FOREIGN KEY ("varianta_id") REFERENCES "public"."variante"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "preturi" ADD CONSTRAINT "preturi_nivel_id_niveluri_id_fk" FOREIGN KEY ("nivel_id") REFERENCES "public"."niveluri"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "preturi_client" ADD CONSTRAINT "preturi_client_client_id_clienti_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clienti"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "preturi_client" ADD CONSTRAINT "preturi_client_varianta_id_variante_id_fk" FOREIGN KEY ("varianta_id") REFERENCES "public"."variante"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sesiuni" ADD CONSTRAINT "sesiuni_utilizator_id_utilizatori_id_fk" FOREIGN KEY ("utilizator_id") REFERENCES "public"."utilizatori"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "variante" ADD CONSTRAINT "variante_produs_id_produse_id_fk" FOREIGN KEY ("produs_id") REFERENCES "public"."produse"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "cereri_stare" ON "cereri" USING btree ("stare");--> statement-breakpoint
CREATE INDEX "clienti_nume" ON "clienti" USING btree ("nume");--> statement-breakpoint
CREATE INDEX "jurnal_obiect" ON "jurnal" USING btree ("fel","obiect_id");--> statement-breakpoint
CREATE INDEX "oferte_stare" ON "oferte" USING btree ("stare");--> statement-breakpoint
CREATE INDEX "oferte_client" ON "oferte" USING btree ("client_id");--> statement-breakpoint
CREATE UNIQUE INDEX "versiune_unica" ON "oferte_versiuni" USING btree ("oferta_id","versiune");--> statement-breakpoint
CREATE INDEX "produse_categorie" ON "produse" USING btree ("categorie");--> statement-breakpoint
CREATE INDEX "variante_produs" ON "variante" USING btree ("produs_id");