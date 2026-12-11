-- ==============================================================================
-- 10_favorites.sql
-- AgriMandi Buyer Favorites & Bookmarks
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.favorites (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    buyer_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    produce_id TEXT REFERENCES public.produce(id) ON DELETE CASCADE,
    farmer_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    favorite_type TEXT NOT NULL CHECK (favorite_type IN ('produce', 'farmer')) DEFAULT 'produce',
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Unique pair constraints: one favorite per produce or farmer per buyer
CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_buyer_produce_fav 
    ON public.favorites (buyer_id, produce_id) 
    WHERE favorite_type = 'produce';

CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_buyer_farmer_fav 
    ON public.favorites (buyer_id, farmer_id) 
    WHERE favorite_type = 'farmer';

CREATE INDEX IF NOT EXISTS idx_favorites_buyer_id ON public.favorites (buyer_id, created_at DESC);

-- Enable Row Level Security (RLS)
ALTER TABLE public.favorites ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
    -- Policy: Buyers can read their own favorites
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'favorites' AND policyname = 'Buyers can read own favorites') THEN
        CREATE POLICY "Buyers can read own favorites"
            ON public.favorites
            FOR SELECT
            USING (auth.uid() = buyer_id);
    END IF;

    -- Policy: Buyers can insert their own favorites
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'favorites' AND policyname = 'Buyers can insert own favorites') THEN
        CREATE POLICY "Buyers can insert own favorites"
            ON public.favorites
            FOR INSERT
            WITH CHECK (auth.uid() = buyer_id);
    END IF;

    -- Policy: Buyers can delete their own favorites
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'favorites' AND policyname = 'Buyers can delete own favorites') THEN
        CREATE POLICY "Buyers can delete own favorites"
            ON public.favorites
            FOR DELETE
            USING (auth.uid() = buyer_id);
    END IF;
END $$;
