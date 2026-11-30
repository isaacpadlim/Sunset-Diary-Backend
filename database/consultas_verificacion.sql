-- Ejecutar en Query Tool de PostgreSQL, sobre la base configurada.
SELECT id, title, place, favorite, rating FROM public.sunsets ORDER BY id DESC;
SELECT column_name, data_type, is_nullable FROM information_schema.columns WHERE table_schema='public' AND table_name='sunsets' ORDER BY ordinal_position;
SELECT COUNT(*) AS total_recuerdos FROM public.sunsets;
