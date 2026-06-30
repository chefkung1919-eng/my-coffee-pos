-- Coffee Shop POS Database Schema
-- Run this in your Supabase SQL Editor to initialize the database

-- Enable pgcrypto for generating UUIDs if needed
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Employees Table
CREATE TABLE IF NOT EXISTS public.employees (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name TEXT NOT NULL,
    pin TEXT NOT NULL UNIQUE,
    role TEXT NOT NULL DEFAULT 'staff',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 2. Customers Table
CREATE TABLE IF NOT EXISTS public.customers (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name TEXT NOT NULL,
    phone TEXT NOT NULL UNIQUE,
    points INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 3. Categories Table
CREATE TABLE IF NOT EXISTS public.categories (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    icon TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 4. Products Table
CREATE TABLE IF NOT EXISTS public.products (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    category_id BIGINT REFERENCES public.categories(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    price NUMERIC(10, 2) NOT NULL,
    image_url TEXT,
    is_available BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 5. Orders Table
CREATE TABLE IF NOT EXISTS public.orders (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    employee_id BIGINT REFERENCES public.employees(id),
    customer_id BIGINT REFERENCES public.customers(id),
    subtotal NUMERIC(10, 2) NOT NULL,
    discount NUMERIC(10, 2) NOT NULL DEFAULT 0,
    total NUMERIC(10, 2) NOT NULL,
    points_earned INTEGER NOT NULL DEFAULT 0,
    points_redeemed INTEGER NOT NULL DEFAULT 0,
    payment_method TEXT NOT NULL, -- 'cash', 'promptpay', 'card'
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 6. Order Items Table
CREATE TABLE IF NOT EXISTS public.order_items (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    order_id BIGINT REFERENCES public.orders(id) ON DELETE CASCADE,
    product_id BIGINT REFERENCES public.products(id),
    quantity INTEGER NOT NULL,
    price NUMERIC(10, 2) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable RLS (Row Level Security) on all tables (Optional but standard in Supabase)
-- For a client-only POS app using anon key, we'll create simple policies allowing public access.
-- Alternately, you can keep RLS disabled if this is a closed internal system.
-- Here, we enable it and create public/anon policies to make it work seamlessly.

ALTER TABLE public.employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if any
DROP POLICY IF EXISTS "Allow public read" ON public.employees;
DROP POLICY IF EXISTS "Allow public all" ON public.employees;
DROP POLICY IF EXISTS "Allow public all" ON public.customers;
DROP POLICY IF EXISTS "Allow public all" ON public.categories;
DROP POLICY IF EXISTS "Allow public all" ON public.products;
DROP POLICY IF EXISTS "Allow public all" ON public.orders;
DROP POLICY IF EXISTS "Allow public all" ON public.order_items;

-- Create simple public policies
CREATE POLICY "Allow public all" ON public.employees FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow public all" ON public.customers FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow public all" ON public.categories FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow public all" ON public.products FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow public all" ON public.orders FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow public all" ON public.order_items FOR ALL USING (true) WITH CHECK (true);

-- Insert Default/Mock Data
INSERT INTO public.employees (name, pin, role) VALUES 
('Somchai Manager', '1111', 'manager'),
('Somsri Staff', '2222', 'staff')
ON CONFLICT (pin) DO NOTHING;

INSERT INTO public.categories (name, icon) VALUES 
('Coffee', '☕'),
('Tea & Drinks', '🍵'),
('Bakery', '🥐'),
('Desserts', '🍰')
ON CONFLICT (name) DO NOTHING;

-- Insert Mock Products (linked to categories)
-- Coffee (ID 1)
INSERT INTO public.products (category_id, name, price, image_url) VALUES 
(1, 'Espresso (Hot)', 55.00, 'https://images.unsplash.com/photo-1510707577719-07f1b69c2ee9?auto=format&fit=crop&q=80&w=300'),
(1, 'Americano (Iced)', 60.00, 'https://images.unsplash.com/photo-1517701604599-bb29b565090c?auto=format&fit=crop&q=80&w=300'),
(1, 'Latte (Iced)', 70.00, 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&q=80&w=300'),
(1, 'Cappuccino (Hot)', 65.00, 'https://images.unsplash.com/photo-1572442388796-11668a67e53d?auto=format&fit=crop&q=80&w=300'),
(1, 'Caramel Macchiato', 85.00, 'https://images.unsplash.com/photo-1485808191679-5f86510681a2?auto=format&fit=crop&q=80&w=300')
ON CONFLICT DO NOTHING;

-- Tea & Drinks (ID 2)
INSERT INTO public.products (category_id, name, price, image_url) VALUES 
(2, 'Thai Milk Tea (Iced)', 65.00, 'https://images.unsplash.com/photo-1576092768241-dec231879fc3?auto=format&fit=crop&q=80&w=300'),
(2, 'Matcha Latte (Iced)', 75.00, 'https://images.unsplash.com/photo-1536256263959-770b48d82b0a?auto=format&fit=crop&q=80&w=300'),
(2, 'Lemon Tea (Iced)', 55.00, 'https://images.unsplash.com/photo-1556679343-c7306c1976bc?auto=format&fit=crop&q=80&w=300')
ON CONFLICT DO NOTHING;

-- Bakery (ID 3)
INSERT INTO public.products (category_id, name, price, image_url) VALUES 
(3, 'Butter Croissant', 65.00, 'https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&q=80&w=300'),
(3, 'Almond Croissant', 85.00, 'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&q=80&w=300'),
(3, 'Chocolate Danish', 75.00, 'https://images.unsplash.com/photo-1608686207856-001b95cf60ca?auto=format&fit=crop&q=80&w=300')
ON CONFLICT DO NOTHING;

-- Desserts (ID 4)
INSERT INTO public.products (category_id, name, price, image_url) VALUES 
(4, 'Strawberry Cheesecake', 110.00, 'https://images.unsplash.com/photo-1524351199679-46cddf530c04?auto=format&fit=crop&q=80&w=300'),
(4, 'Chocolate Fudge Cake', 95.00, 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&q=80&w=300')
ON CONFLICT DO NOTHING;

-- Insert Mock Customers
INSERT INTO public.customers (name, phone, points) VALUES 
('Anawat Jai-dee', '0812345678', 120),
('Benjawan Rak-dee', '0898765432', 450),
('Chayanon Sombat', '0867891234', 15)
ON CONFLICT (phone) DO NOTHING;
