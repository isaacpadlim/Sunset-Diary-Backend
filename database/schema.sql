-- Table: public.sunsets

-- DROP TABLE IF EXISTS public.sunsets;

CREATE TABLE IF NOT EXISTS public.sunsets
(
    id integer NOT NULL GENERATED ALWAYS AS IDENTITY ( INCREMENT 1 START 1 MINVALUE 1 MAXVALUE 2147483647 CACHE 1 ),
    title character varying(150) COLLATE pg_catalog."default" NOT NULL,
    place character varying(150) COLLATE pg_catalog."default" NOT NULL,
    description text COLLATE pg_catalog."default",
    date timestamp without time zone NOT NULL,
    latitude double precision,
    longitude double precision,
    favorite boolean DEFAULT false,
    rating integer,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT sunsets_pkey PRIMARY KEY (id),
    CONSTRAINT sunsets_rating_check CHECK (rating >= 1 AND rating <= 5)
);
