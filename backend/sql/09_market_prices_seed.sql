-- ==============================================================================
-- 09_market_prices_seed.sql
-- DEMO SAMPLE DATA FOR MARKET PRICE CHARTS & PRESENTATIONS
-- NOTE: All rows are marked as demo benchmarks to ensure charts and ranges
-- display realistic mandi figures during presentations without empty states.
-- ==============================================================================

-- Seed realistic price history entries across the past 30 days
INSERT INTO public.price_history (crop_name, category, unit, price, location, recorded_at, is_demo)
VALUES
    -- Tomato (Nashik / Pune Mandi benchmark)
    ('Tomato', 'Vegetables', 'Kg', 24.00, 'Nashik Mandi', NOW() - INTERVAL '28 days', true),
    ('Tomato', 'Vegetables', 'Kg', 26.50, 'Nashik Mandi', NOW() - INTERVAL '21 days', true),
    ('Tomato', 'Vegetables', 'Kg', 29.00, 'Pune APMC', NOW() - INTERVAL '14 days', true),
    ('Tomato', 'Vegetables', 'Kg', 27.50, 'Kolhapur Mandi', NOW() - INTERVAL '7 days', true),
    ('Tomato', 'Vegetables', 'Kg', 31.00, 'Nashik Mandi', NOW() - INTERVAL '4 days', true),
    ('Tomato', 'Vegetables', 'Kg', 28.00, 'Pune APMC', NOW() - INTERVAL '2 days', true),
    ('Tomato', 'Vegetables', 'Kg', 29.50, 'Mumbai APMC', NOW() - INTERVAL '1 day', true),

    -- Potato (Indore / Agra benchmark)
    ('Potato', 'Vegetables', 'Kg', 19.00, 'Indore Mandi', NOW() - INTERVAL '28 days', true),
    ('Potato', 'Vegetables', 'Kg', 21.00, 'Agra APMC', NOW() - INTERVAL '21 days', true),
    ('Potato', 'Vegetables', 'Kg', 22.50, 'Indore Mandi', NOW() - INTERVAL '14 days', true),
    ('Potato', 'Vegetables', 'Kg', 23.00, 'Pune Mandi', NOW() - INTERVAL '7 days', true),
    ('Potato', 'Vegetables', 'Kg', 24.00, 'Nashik Mandi', NOW() - INTERVAL '3 days', true),
    ('Potato', 'Vegetables', 'Kg', 22.00, 'Agra APMC', NOW() - INTERVAL '1 day', true),

    -- Onion (Lasalgaon benchmark)
    ('Onion', 'Vegetables', 'Kg', 30.00, 'Lasalgaon Mandi', NOW() - INTERVAL '28 days', true),
    ('Onion', 'Vegetables', 'Kg', 32.50, 'Lasalgaon Mandi', NOW() - INTERVAL '21 days', true),
    ('Onion', 'Vegetables', 'Kg', 36.00, 'Ahmednagar APMC', NOW() - INTERVAL '14 days', true),
    ('Onion', 'Vegetables', 'Kg', 38.00, 'Lasalgaon Mandi', NOW() - INTERVAL '7 days', true),
    ('Onion', 'Vegetables', 'Kg', 35.00, 'Pune APMC', NOW() - INTERVAL '3 days', true),
    ('Onion', 'Vegetables', 'Kg', 34.00, 'Solapur Mandi', NOW() - INTERVAL '1 day', true),

    -- Wheat (Madhya Pradesh Sharbati benchmark)
    ('Wheat', 'Grains', 'Quintal', 2950.00, 'Sehore Mandi', NOW() - INTERVAL '25 days', true),
    ('Wheat', 'Grains', 'Quintal', 3050.00, 'Bhopal APMC', NOW() - INTERVAL '18 days', true),
    ('Wheat', 'Grains', 'Quintal', 3150.00, 'Indore APMC', NOW() - INTERVAL '10 days', true),
    ('Wheat', 'Grains', 'Quintal', 3200.00, 'Sehore Mandi', NOW() - INTERVAL '3 days', true),

    -- Rice / Basmati benchmark
    ('Rice', 'Grains', 'Quintal', 4200.00, 'Karnal Mandi', NOW() - INTERVAL '25 days', true),
    ('Rice', 'Grains', 'Quintal', 4350.00, 'Amritsar APMC', NOW() - INTERVAL '18 days', true),
    ('Rice', 'Grains', 'Quintal', 4500.00, 'Taraori Mandi', NOW() - INTERVAL '10 days', true),
    ('Rice', 'Grains', 'Quintal', 4600.00, 'Karnal Mandi', NOW() - INTERVAL '2 days', true);
