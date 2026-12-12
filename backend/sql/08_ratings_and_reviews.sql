-- ==============================================================================
-- AgriMandi Database - Step 08: Ratings and Reviews
-- ==============================================================================
-- Run this script in the Supabase SQL Editor.
-- This script:
-- 1. Creates the public.reviews table with 1-5 star constraint and 300 char comment limit.
-- 2. Enforces one review per order via a UNIQUE constraint on order_id.
-- 3. Implements submit_order_review() RPC function enforcing that only the buyer
--    of a Delivered order can review that order.
-- 4. Configures Row Level Security (RLS) policies for transparent public reading
--    and authorized buyer insertion.
-- 5. Adds optimized indexes for fast queries on produce_id and farmer_id.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. REVIEWS TABLE DEFINITION
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL UNIQUE REFERENCES public.orders(id) ON DELETE CASCADE,
    produce_id TEXT NOT NULL REFERENCES public.produce(id) ON DELETE CASCADE,
    farmer_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    buyer_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    buyer_name TEXT NOT NULL DEFAULT 'Verified Buyer',
    rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
    comment VARCHAR(300),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- Comments on table columns
COMMENT ON TABLE public.reviews IS 'Stores verified ratings and reviews left by buyers for delivered farm orders.';
COMMENT ON COLUMN public.reviews.order_id IS 'Unique link to the delivered order; ensures exactly one review per order.';
COMMENT ON COLUMN public.reviews.rating IS 'Star rating from 1 to 5 stars.';
COMMENT ON COLUMN public.reviews.comment IS 'Optional feedback comment up to 300 characters.';

-- ------------------------------------------------------------------------------
-- 2. INDEXES FOR PERFORMANCE
-- ------------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_reviews_produce_id ON public.reviews(produce_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reviews_farmer_id ON public.reviews(farmer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reviews_buyer_id ON public.reviews(buyer_id);

-- ------------------------------------------------------------------------------
-- 3. ROW LEVEL SECURITY (RLS) POLICIES
-- ------------------------------------------------------------------------------
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;

-- Anyone can read verified reviews
DROP POLICY IF EXISTS "Public and authenticated users can view reviews" ON public.reviews;
CREATE POLICY "Public and authenticated users can view reviews"
    ON public.reviews FOR SELECT
    TO public, anon, authenticated
    USING (true);

-- Buyers can only insert a review for their own delivered order
DROP POLICY IF EXISTS "Buyers can insert review for delivered order" ON public.reviews;
CREATE POLICY "Buyers can insert review for delivered order"
    ON public.reviews FOR INSERT
    TO authenticated
    WITH CHECK (
        auth.uid() = buyer_id AND
        EXISTS (
            SELECT 1 FROM public.orders
            WHERE orders.id = reviews.order_id
              AND orders.buyer_id = auth.uid()
              AND orders.status = 'Delivered'
        )
    );

-- ------------------------------------------------------------------------------
-- 4. RPC FUNCTION: ATOMIC ORDER REVIEW SUBMISSION
-- ------------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.submit_order_review(UUID, INTEGER, TEXT);
DROP FUNCTION IF EXISTS public.submit_order_review(TEXT, INTEGER, TEXT);

CREATE OR REPLACE FUNCTION public.submit_order_review(
    p_order_id TEXT,
    p_rating INTEGER,
    p_comment TEXT DEFAULT NULL
)
RETURNS public.reviews AS $$
DECLARE
    v_order public.orders%ROWTYPE;
    v_buyer_name TEXT;
    v_review public.reviews%ROWTYPE;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Authentication required to submit a review.';
    END IF;

    IF p_rating < 1 OR p_rating > 5 THEN
        RAISE EXCEPTION 'Rating must be an integer between 1 and 5.';
    END IF;

    IF p_comment IS NOT NULL AND length(p_comment) > 300 THEN
        RAISE EXCEPTION 'Comment cannot exceed 300 characters.';
    END IF;

    -- Fetch and verify order (supports both UUID id and human-readable order_id code)
    SELECT * INTO v_order
    FROM public.orders
    WHERE order_id = p_order_id OR id::TEXT = p_order_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Order not found.';
    END IF;

    IF v_order.buyer_id != auth.uid() THEN
        RAISE EXCEPTION 'You can only review orders that you purchased.';
    END IF;

    IF v_order.status != 'Delivered' THEN
        RAISE EXCEPTION 'Only Delivered orders can be reviewed. Current status: %', v_order.status;
    END IF;

    -- Verify no existing review
    IF EXISTS (SELECT 1 FROM public.reviews WHERE order_id = v_order.id) THEN
        RAISE EXCEPTION 'This order has already been reviewed.';
    END IF;

    -- Lookup buyer name from profiles
    SELECT COALESCE(full_name, 'Verified Buyer') INTO v_buyer_name
    FROM public.profiles
    WHERE id = auth.uid();

    IF v_buyer_name IS NULL THEN
        v_buyer_name := 'Verified Buyer';
    END IF;

    -- Insert new review
    INSERT INTO public.reviews (
        order_id,
        produce_id,
        farmer_id,
        buyer_id,
        buyer_name,
        rating,
        comment
    )
    VALUES (
        v_order.id,
        v_order.produce_id,
        v_order.farmer_id,
        v_order.buyer_id,
        v_buyer_name,
        p_rating,
        p_comment
    )
    RETURNING * INTO v_review;

    RETURN v_review;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

GRANT EXECUTE ON FUNCTION public.submit_order_review(TEXT, INTEGER, TEXT) TO authenticated;
