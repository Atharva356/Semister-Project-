-- ==============================================================================
-- 09_market_prices.sql
-- AgriMandi Market Price Benchmarks & Analytical Views
-- ==============================================================================

-- 1. Create View for Real-Time Crop Market Aggregates
-- Computes average, min, max prices and active listing counts grouped by crop & unit
CREATE OR REPLACE VIEW public.market_crop_benchmarks AS
SELECT 
    LOWER(TRIM(name)) AS crop_clean,
    MIN(name) AS display_name,
    MIN(category) AS category,
    unit,
    ROUND(AVG(price)::numeric, 2) AS average_price,
    ROUND(MIN(price)::numeric, 2) AS min_price,
    ROUND(MAX(price)::numeric, 2) AS max_price,
    COUNT(*) AS listing_count,
    MAX(created_at) AS last_updated
FROM public.produce
WHERE quantity > 0
GROUP BY LOWER(TRIM(name)), unit;

-- 2. Price History Table for Tracking Periodic Mandi Price Trends
CREATE TABLE IF NOT EXISTS public.price_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    crop_name TEXT NOT NULL,
    category TEXT NOT NULL,
    unit TEXT NOT NULL DEFAULT 'Kg',
    price NUMERIC(10, 2) NOT NULL CHECK (price > 0),
    location TEXT,
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    is_demo BOOLEAN NOT NULL DEFAULT false
);

CREATE INDEX IF NOT EXISTS idx_price_history_crop ON public.price_history (LOWER(crop_name), recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_produce_crop_unit ON public.produce (LOWER(name), unit);

-- 3. Enable RLS on price_history (read-only for all authenticated & anon users)
ALTER TABLE public.price_history ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE schemaname = 'public' 
          AND tablename = 'price_history' 
          AND policyname = 'Allow public read access to price history'
    ) THEN
        CREATE POLICY "Allow public read access to price history"
            ON public.price_history
            FOR SELECT
            USING (true);
    END IF;
END $$;
