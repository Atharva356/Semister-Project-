-- ==============================================================================
-- 11_farmer_earnings_demo.sql
-- AgriMandi Demo Delivered Orders for Farmer Earnings Visualization
-- ==============================================================================
-- INSTRUCTIONS FOR SUPABASE SQL EDITOR:
-- This script inserts sample "Delivered" orders for demonstration and testing
-- of the farmer sales earnings chart on the farmer dashboard.
-- If you want to connect these to your own logged-in farmer account,
-- replace the farmer_id and produce_id below with your farmer's UUID and produce ID.
-- ==============================================================================

DO $$
DECLARE
    v_farmer_id UUID;
    v_buyer_id UUID;
    v_produce_id TEXT;
    v_produce_name TEXT := 'Fresh Hybrid Tomatoes';
BEGIN
    -- 1. Resolve a farmer from profiles
    SELECT id INTO v_farmer_id FROM public.profiles WHERE role = 'farmer' LIMIT 1;
    
    -- 2. Resolve a buyer from profiles
    SELECT id INTO v_buyer_id FROM public.profiles WHERE role = 'buyer' LIMIT 1;
    
    -- If no users in profiles, default to demo UUIDs
    IF v_farmer_id IS NULL THEN
        v_farmer_id := '00000000-0000-0000-0000-000000000002'::uuid;
    END IF;
    
    IF v_buyer_id IS NULL THEN
        v_buyer_id := '00000000-0000-0000-0000-000000000001'::uuid;
    END IF;

    -- 3. Resolve an existing produce ID if available
    SELECT id, name INTO v_produce_id, v_produce_name 
    FROM public.produce 
    WHERE farmer_id = v_farmer_id 
    LIMIT 1;

    IF v_produce_id IS NULL THEN
        v_produce_id := 'demo-crop-tomato';
    END IF;

    -- Insert Sample Delivered Orders spanning recent days and weeks
    INSERT INTO public.orders (
        order_id,
        buyer_id,
        farmer_id,
        produce_id,
        produce_name,
        category,
        quantity,
        unit,
        unit_price,
        total_price,
        status,
        delivery_address,
        created_at,
        delivered_at
    ) VALUES
    (
        'ORD-DEMO-01',
        v_buyer_id,
        v_farmer_id,
        v_produce_id,
        v_produce_name,
        'Vegetables',
        100.0,
        'Kg',
        28.0,
        2800.0,
        'Delivered',
        'Flat 402, Green Acres, Pune',
        NOW() - INTERVAL '1 day',
        NOW() - INTERVAL '1 day'
    ),
    (
        'ORD-DEMO-02',
        v_buyer_id,
        v_farmer_id,
        v_produce_id,
        v_produce_name,
        'Vegetables',
        150.0,
        'Kg',
        28.0,
        4200.0,
        'Delivered',
        'B-12, Palm Grove, Mumbai',
        NOW() - INTERVAL '3 days',
        NOW() - INTERVAL '3 days'
    ),
    (
        'ORD-DEMO-03',
        v_buyer_id,
        v_farmer_id,
        v_produce_id,
        'Organic Sharbati Wheat',
        'Grains',
        200.0,
        'Kg',
        42.0,
        8400.0,
        'Delivered',
        'Shop 14, APMC Market, Vashi',
        NOW() - INTERVAL '14 days',
        NOW() - INTERVAL '14 days'
    ),
    (
        'ORD-DEMO-04',
        v_buyer_id,
        v_farmer_id,
        v_produce_id,
        v_produce_name,
        'Vegetables',
        80.0,
        'Kg',
        28.0,
        2240.0,
        'Delivered',
        'Near Shivaji Chowk, Thane',
        NOW() - INTERVAL '28 days',
        NOW() - INTERVAL '28 days'
    )
    ON CONFLICT (order_id) DO NOTHING;

    RAISE NOTICE 'Sample demo delivered orders inserted successfully for farmer %', v_farmer_id;
END $$;
