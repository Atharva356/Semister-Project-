-- ==============================================================================
-- AgriMandi Database - Step 12: Payment Gateway (Razorpay + Cash on Delivery)
-- ==============================================================================
-- Run this script in the Supabase SQL Editor.
-- This script:
-- 1. Adds payment_method, payment_status, payment_group_id, razorpay_order_id,
--    razorpay_payment_id, and paid_at columns to public.orders.
-- 2. Creates public.payments table with Row Level Security (RLS).
-- 3. Updates check_order_update trigger to protect payment columns from client
--    tampering and prevent farmers from confirming unpaid online orders.
-- 4. Updates place_order RPC to accept p_payment_method and p_payment_group_id.
-- 5. Adds SECURITY DEFINER RPCs for attaching Razorpay orders, verifying
--    payments, and recording payment failures.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. ORDERS TABLE PAYMENT COLUMNS
-- ------------------------------------------------------------------------------
ALTER TABLE public.orders
    ADD COLUMN IF NOT EXISTS payment_method TEXT NOT NULL DEFAULT 'cod'
        CHECK (payment_method IN ('online', 'cod'));

ALTER TABLE public.orders
    ADD COLUMN IF NOT EXISTS payment_status TEXT NOT NULL DEFAULT 'cod_pending'
        CHECK (payment_status IN ('pending', 'paid', 'failed', 'cod_pending', 'refunded'));

ALTER TABLE public.orders
    ADD COLUMN IF NOT EXISTS payment_group_id TEXT;

ALTER TABLE public.orders
    ADD COLUMN IF NOT EXISTS razorpay_order_id TEXT;

ALTER TABLE public.orders
    ADD COLUMN IF NOT EXISTS razorpay_payment_id TEXT;

ALTER TABLE public.orders
    ADD COLUMN IF NOT EXISTS paid_at TIMESTAMP WITH TIME ZONE;

CREATE INDEX IF NOT EXISTS idx_orders_razorpay_order_id ON public.orders(razorpay_order_id);
CREATE INDEX IF NOT EXISTS idx_orders_payment_group_id ON public.orders(payment_group_id);

-- ------------------------------------------------------------------------------
-- 2. PAYMENTS TABLE & RLS
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    payment_group_id TEXT UNIQUE NOT NULL,
    buyer_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    order_ids TEXT[] NOT NULL,
    amount_paise BIGINT NOT NULL CHECK (amount_paise > 0),
    currency TEXT NOT NULL DEFAULT 'INR',
    gateway TEXT NOT NULL DEFAULT 'razorpay',
    mode TEXT NOT NULL DEFAULT 'live' CHECK (mode IN ('live', 'mock')),
    razorpay_order_id TEXT UNIQUE NOT NULL,
    razorpay_payment_id TEXT,
    razorpay_signature TEXT,
    status TEXT NOT NULL DEFAULT 'created' CHECK (status IN ('created', 'paid', 'failed', 'refunded')),
    failure_reason TEXT,
    verified_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_payments_buyer_id ON public.payments(buyer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payments_razorpay_order_id ON public.payments(razorpay_order_id);

ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Buyers can view their own payments" ON public.payments;
CREATE POLICY "Buyers can view their own payments"
    ON public.payments FOR SELECT
    TO authenticated
    USING (auth.uid() = buyer_id);

DROP POLICY IF EXISTS "Buyers can insert their own payments" ON public.payments;
CREATE POLICY "Buyers can insert their own payments"
    ON public.payments FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = buyer_id);

DROP POLICY IF EXISTS "Buyers can update their own payments" ON public.payments;
CREATE POLICY "Buyers can update their own payments"
    ON public.payments FOR UPDATE
    TO authenticated
    USING (auth.uid() = buyer_id)
    WITH CHECK (auth.uid() = buyer_id);

-- ------------------------------------------------------------------------------
-- 3. UPDATE check_order_update TRIGGER FUNCTION
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.check_order_update()
RETURNS TRIGGER AS $$
BEGIN
    -- Prevent modification of immutable order fields
    IF NEW.id != OLD.id OR NEW.order_id != OLD.order_id OR NEW.produce_id IS DISTINCT FROM OLD.produce_id
       OR NEW.quantity != OLD.quantity OR NEW.unit_price != OLD.unit_price OR NEW.total_price != OLD.total_price
       OR NEW.farmer_id != OLD.farmer_id OR NEW.buyer_id != OLD.buyer_id
       OR NEW.payment_method IS DISTINCT FROM OLD.payment_method THEN
        RAISE EXCEPTION 'Only order status, fulfillment timestamps, and authorized payment fields can be updated.';
    END IF;

    -- Protect payment columns from unauthorized direct updates
    IF (NEW.payment_status IS DISTINCT FROM OLD.payment_status
        OR NEW.payment_group_id IS DISTINCT FROM OLD.payment_group_id
        OR NEW.razorpay_order_id IS DISTINCT FROM OLD.razorpay_order_id
        OR NEW.razorpay_payment_id IS DISTINCT FROM OLD.razorpay_payment_id
        OR NEW.paid_at IS DISTINCT FROM OLD.paid_at) THEN
        IF current_setting('agrimandi.in_payment_rpc', true) IS DISTINCT FROM 'on'
           AND current_setting('agrimandi.in_cancel_order', true) IS DISTINCT FROM 'on'
           AND current_setting('agrimandi.in_reject_order', true) IS DISTINCT FROM 'on'
           AND NOT (OLD.status = 'Dispatched' AND NEW.status = 'Delivered' AND OLD.payment_method = 'cod')
           AND auth.uid() IS NOT NULL THEN
            RAISE EXCEPTION 'Payment fields can only be updated via verified payment RPCs.';
        END IF;
    END IF;

    -- If status hasn't changed, allow authorized timestamp, reason, or payment updates
    IF NEW.status = OLD.status THEN
        RETURN NEW;
    END IF;

    -- Direct cancellation rule: only allowed via cancel_order function or service role
    IF NEW.status = 'Cancelled' THEN
        IF current_setting('agrimandi.in_cancel_order', true) IS DISTINCT FROM 'on' AND auth.uid() IS NOT NULL THEN
            RAISE EXCEPTION 'Orders must be cancelled via cancel_order to ensure inventory restoration.';
        END IF;
        NEW.cancelled_at = COALESCE(NEW.cancelled_at, NOW());
        IF OLD.payment_status = 'paid' THEN
            NEW.payment_status = 'refunded';
        END IF;
        RETURN NEW;
    END IF;

    -- Rejection rule: only allowed via reject_order function or service role
    IF NEW.status = 'Rejected' THEN
        IF current_setting('agrimandi.in_reject_order', true) IS DISTINCT FROM 'on' AND auth.uid() IS NOT NULL THEN
            RAISE EXCEPTION 'Orders must be rejected via reject_order to ensure inventory restoration.';
        END IF;
        NEW.rejected_at = COALESCE(NEW.rejected_at, NOW());
        IF OLD.payment_status = 'paid' THEN
            NEW.payment_status = 'refunded';
        END IF;
        RETURN NEW;
    END IF;

    -- Farmer confirmation: Pending -> Confirmed
    IF OLD.status = 'Pending' AND NEW.status = 'Confirmed' THEN
        IF auth.uid() IS NOT NULL AND auth.uid() != OLD.farmer_id THEN
            RAISE EXCEPTION 'Only the assigned farmer can accept and confirm this order.';
        END IF;
        IF OLD.payment_method = 'online' AND OLD.payment_status != 'paid' THEN
            RAISE EXCEPTION 'Cannot confirm an online order until payment is completed.';
        END IF;
        NEW.confirmed_at = COALESCE(NEW.confirmed_at, NOW());
        RETURN NEW;
    END IF;

    -- Farmer dispatch: Confirmed -> Dispatched
    IF OLD.status = 'Confirmed' AND NEW.status = 'Dispatched' THEN
        IF auth.uid() IS NOT NULL AND auth.uid() != OLD.farmer_id THEN
            RAISE EXCEPTION 'Only the assigned farmer can dispatch this order.';
        END IF;
        NEW.dispatched_at = COALESCE(NEW.dispatched_at, NOW());
        RETURN NEW;
    END IF;

    -- Delivery completion: Dispatched -> Delivered
    IF OLD.status = 'Dispatched' AND NEW.status = 'Delivered' THEN
        IF auth.uid() IS NOT NULL AND auth.uid() != OLD.farmer_id AND auth.uid() != OLD.buyer_id THEN
            RAISE EXCEPTION 'Only the assigned farmer or buyer can mark the order as delivered.';
        END IF;
        NEW.delivered_at = COALESCE(NEW.delivered_at, NOW());
        IF OLD.payment_method = 'cod' AND OLD.payment_status = 'cod_pending' THEN
            NEW.payment_status = 'paid';
            NEW.paid_at = COALESCE(NEW.paid_at, NOW());
        END IF;
        RETURN NEW;
    END IF;

    RAISE EXCEPTION 'Invalid status transition from % to %.', OLD.status, NEW.status;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

REVOKE EXECUTE ON FUNCTION public.check_order_update() FROM PUBLIC, anon, authenticated;

-- ------------------------------------------------------------------------------
-- 4. UPDATE place_order RPC WITH PAYMENT METHOD SUPPORT
-- ------------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.place_order(TEXT, NUMERIC, TEXT, TEXT, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.place_order(TEXT, NUMERIC, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT);

CREATE OR REPLACE FUNCTION public.place_order(
    p_produce_id TEXT,
    p_quantity NUMERIC,
    p_buyer_name TEXT,
    p_buyer_email TEXT,
    p_delivery_address TEXT,
    p_order_id TEXT DEFAULT NULL,
    p_estimated_delivery TEXT DEFAULT '3-5 Business Days',
    p_payment_method TEXT DEFAULT 'cod',
    p_payment_group_id TEXT DEFAULT NULL
)
RETURNS public.orders AS $$
DECLARE
    v_buyer_id UUID := auth.uid();
    v_produce public.produce%ROWTYPE;
    v_computed_total NUMERIC;
    v_order_id TEXT;
    v_order_date TEXT;
    v_order public.orders%ROWTYPE;
    v_buyer_role TEXT;
    v_payment_method TEXT := LOWER(COALESCE(p_payment_method, 'cod'));
    v_payment_status TEXT;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Not authorized. You must be authenticated to place an order.';
    END IF;

    IF v_payment_method NOT IN ('online', 'cod') THEN
        RAISE EXCEPTION 'Invalid payment method: %. Must be online or cod.', p_payment_method;
    END IF;

    v_payment_status := CASE WHEN v_payment_method = 'online' THEN 'pending' ELSE 'cod_pending' END;

    -- Verify caller has buyer role
    SELECT role INTO v_buyer_role FROM public.profiles WHERE id = v_buyer_id;
    IF v_buyer_role IS NULL OR v_buyer_role != 'buyer' THEN
        RAISE EXCEPTION 'User must have a registered buyer profile to place an order.';
    END IF;

    IF p_quantity <= 0 THEN
        RAISE EXCEPTION 'Order quantity must be greater than zero.';
    END IF;

    -- Lock produce row FOR UPDATE
    SELECT * INTO v_produce
    FROM public.produce
    WHERE id = p_produce_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Produce listing with ID % not found.', p_produce_id;
    END IF;

    IF v_produce.quantity < p_quantity THEN
        RAISE EXCEPTION 'Insufficient stock. Available: %, Requested: %', v_produce.quantity, p_quantity;
    END IF;

    v_computed_total := ROUND(v_produce.price * p_quantity, 2);

    UPDATE public.produce
    SET quantity = quantity - p_quantity
    WHERE id = p_produce_id;

    v_order_id := COALESCE(p_order_id, 'AGRI-' || UPPER(SUBSTRING(gen_random_uuid()::TEXT, 1, 6)));
    v_order_date := TO_CHAR(NOW(), 'DD Mon YYYY');

    INSERT INTO public.orders (
        order_id,
        order_date,
        produce_id,
        produce_name,
        category,
        quantity,
        unit,
        unit_price,
        total_price,
        farmer_id,
        farmer_name,
        farmer_location,
        buyer_id,
        buyer_name,
        buyer_email,
        delivery_address,
        estimated_delivery,
        status,
        payment_method,
        payment_status,
        payment_group_id
    )
    VALUES (
        v_order_id,
        v_order_date,
        v_produce.id,
        v_produce.name,
        v_produce.category,
        p_quantity,
        v_produce.unit,
        v_produce.price,
        v_computed_total,
        v_produce.farmer_id,
        v_produce.farmer_name,
        v_produce.location,
        v_buyer_id,
        p_buyer_name,
        p_buyer_email,
        p_delivery_address,
        p_estimated_delivery,
        'Pending',
        v_payment_method,
        v_payment_status,
        p_payment_group_id
    )
    RETURNING * INTO v_order;

    RETURN v_order;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

REVOKE EXECUTE ON FUNCTION public.place_order(TEXT, NUMERIC, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.place_order(TEXT, NUMERIC, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;

-- ------------------------------------------------------------------------------
-- 5. PAYMENT GATEWAY RPC FUNCTIONS
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.attach_razorpay_order(
    p_order_ids TEXT[],
    p_razorpay_order_id TEXT,
    p_payment_group_id TEXT
)
RETURNS SETOF public.orders AS $$
DECLARE
    v_buyer_id UUID := auth.uid();
    v_count INT;
BEGIN
    IF v_buyer_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required.';
    END IF;

    SELECT COUNT(*) INTO v_count
    FROM public.orders
    WHERE (order_id = ANY(p_order_ids) OR id::TEXT = ANY(p_order_ids))
      AND buyer_id = v_buyer_id
      AND status = 'Pending'
      AND payment_method = 'online';

    IF v_count != array_length(p_order_ids, 1) THEN
        RAISE EXCEPTION 'One or more orders are invalid or not eligible for online payment.';
    END IF;

    PERFORM set_config('agrimandi.in_payment_rpc', 'on', true);

    RETURN QUERY
    UPDATE public.orders
    SET razorpay_order_id = p_razorpay_order_id,
        payment_group_id = p_payment_group_id,
        payment_status = 'pending'
    WHERE (order_id = ANY(p_order_ids) OR id::TEXT = ANY(p_order_ids))
      AND buyer_id = v_buyer_id
    RETURNING *;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

REVOKE EXECUTE ON FUNCTION public.attach_razorpay_order(TEXT[], TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.attach_razorpay_order(TEXT[], TEXT, TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.verify_order_payment(
    p_razorpay_order_id TEXT,
    p_razorpay_payment_id TEXT,
    p_razorpay_signature TEXT
)
RETURNS SETOF public.orders AS $$
DECLARE
    v_buyer_id UUID := auth.uid();
    v_now TIMESTAMP WITH TIME ZONE := NOW();
BEGIN
    IF v_buyer_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required.';
    END IF;

    UPDATE public.payments
    SET status = 'paid',
        razorpay_payment_id = p_razorpay_payment_id,
        razorpay_signature = p_razorpay_signature,
        verified_at = v_now,
        updated_at = v_now
    WHERE razorpay_order_id = p_razorpay_order_id
      AND buyer_id = v_buyer_id;

    PERFORM set_config('agrimandi.in_payment_rpc', 'on', true);

    RETURN QUERY
    UPDATE public.orders
    SET payment_status = 'paid',
        razorpay_payment_id = p_razorpay_payment_id,
        paid_at = COALESCE(paid_at, v_now)
    WHERE razorpay_order_id = p_razorpay_order_id
      AND buyer_id = v_buyer_id
    RETURNING *;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

REVOKE EXECUTE ON FUNCTION public.verify_order_payment(TEXT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.verify_order_payment(TEXT, TEXT, TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.mark_order_payment_failed(
    p_razorpay_order_id TEXT,
    p_reason TEXT DEFAULT 'Payment cancelled or failed'
)
RETURNS SETOF public.orders AS $$
DECLARE
    v_buyer_id UUID := auth.uid();
    v_now TIMESTAMP WITH TIME ZONE := NOW();
BEGIN
    IF v_buyer_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required.';
    END IF;

    UPDATE public.payments
    SET status = 'failed',
        failure_reason = COALESCE(p_reason, 'Payment cancelled or failed'),
        updated_at = v_now
    WHERE razorpay_order_id = p_razorpay_order_id
      AND buyer_id = v_buyer_id
      AND status != 'paid';

    PERFORM set_config('agrimandi.in_payment_rpc', 'on', true);

    RETURN QUERY
    UPDATE public.orders
    SET payment_status = 'failed'
    WHERE razorpay_order_id = p_razorpay_order_id
      AND buyer_id = v_buyer_id
      AND payment_status != 'paid'
    RETURNING *;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

REVOKE EXECUTE ON FUNCTION public.mark_order_payment_failed(TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_order_payment_failed(TEXT, TEXT) TO authenticated;
