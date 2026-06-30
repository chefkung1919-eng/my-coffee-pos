// ==========================================================================
// Espresso Flow POS - Core Javascript Application Logic
// ==========================================================================

// Environment variables (Injected automatically during Vercel deployment)
const VERCEL_SUPABASE_URL = '__SUPABASE_URL_PLACEHOLDER__';
const VERCEL_SUPABASE_KEY = '__SUPABASE_KEY_PLACEHOLDER__';

// Global state variables
let supabaseClient = null;
let activeEmployee = null;
let activeCustomer = null;
let currentCart = [];
let activeView = 'pos';
let currentPin = '';

// Settings config
let loyaltyConfig = {
    spendPerPoint: 10,       // 10 Baht = 1 Point
    pointsPerBahtDiscount: 10 // 10 Points = 1 Baht Discount
};

// Database SQL Schema string for copy-pasting
const DATABASE_SCHEMA_SQL = `-- Coffee Shop POS Database Schema
-- Run this in your Supabase SQL Editor to initialize the database

CREATE TABLE IF NOT EXISTS public.employees (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name TEXT NOT NULL,
    pin TEXT NOT NULL UNIQUE,
    role TEXT NOT NULL DEFAULT 'staff',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE IF NOT EXISTS public.customers (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name TEXT NOT NULL,
    phone TEXT NOT NULL UNIQUE,
    points INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE IF NOT EXISTS public.categories (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    icon TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE IF NOT EXISTS public.products (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    category_id BIGINT REFERENCES public.categories(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    price NUMERIC(10, 2) NOT NULL,
    image_url TEXT,
    is_available BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE IF NOT EXISTS public.orders (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    employee_id BIGINT REFERENCES public.employees(id),
    customer_id BIGINT REFERENCES public.customers(id),
    subtotal NUMERIC(10, 2) NOT NULL,
    discount NUMERIC(10, 2) NOT NULL DEFAULT 0,
    total NUMERIC(10, 2) NOT NULL,
    points_earned INTEGER NOT NULL DEFAULT 0,
    points_redeemed INTEGER NOT NULL DEFAULT 0,
    payment_method TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE IF NOT EXISTS public.order_items (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    order_id BIGINT REFERENCES public.orders(id) ON DELETE CASCADE,
    product_id BIGINT REFERENCES public.products(id),
    quantity INTEGER NOT NULL,
    price NUMERIC(10, 2) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Row Level Security policies
ALTER TABLE public.employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public all" ON public.employees FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow public all" ON public.customers FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow public all" ON public.categories FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow public all" ON public.products FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow public all" ON public.orders FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow public all" ON public.order_items FOR ALL USING (true) WITH CHECK (true);

-- Default data
INSERT INTO public.employees (name, pin, role) VALUES 
('Somchai Manager', '1111', 'manager'),
('Somsri Staff', '2222', 'staff')
ON CONFLICT (pin) DO NOTHING;

INSERT INTO public.categories (name, icon) VALUES 
('Coffee', '☕'), ('Tea & Drinks', '🍵'), ('Bakery', '🥐'), ('Desserts', '🍰')
ON CONFLICT (name) DO NOTHING;

-- Insert Coffee
INSERT INTO public.products (category_id, name, price, image_url) VALUES 
(1, 'Espresso (Hot)', 55.00, 'https://images.unsplash.com/photo-1510707577719-07f1b69c2ee9?auto=format&fit=crop&q=80&w=300'),
(1, 'Americano (Iced)', 60.00, 'https://images.unsplash.com/photo-1517701604599-bb29b565090c?auto=format&fit=crop&q=80&w=300'),
(1, 'Latte (Iced)', 70.00, 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&q=80&w=300'),
(1, 'Cappuccino (Hot)', 65.00, 'https://images.unsplash.com/photo-1572442388796-11668a67e53d?auto=format&fit=crop&q=80&w=300'),
(1, 'Caramel Macchiato', 85.00, 'https://images.unsplash.com/photo-1485808191679-5f86510681a2?auto=format&fit=crop&q=80&w=300')
ON CONFLICT DO NOTHING;

-- Insert Tea & Drinks
INSERT INTO public.products (category_id, name, price, image_url) VALUES 
(2, 'Thai Milk Tea (Iced)', 65.00, 'https://images.unsplash.com/photo-1576092768241-dec231879fc3?auto=format&fit=crop&q=80&w=300'),
(2, 'Matcha Latte (Iced)', 75.00, 'https://images.unsplash.com/photo-1536256263959-770b48d82b0a?auto=format&fit=crop&q=80&w=300'),
(2, 'Lemon Tea (Iced)', 55.00, 'https://images.unsplash.com/photo-1556679343-c7306c1976bc?auto=format&fit=crop&q=80&w=300')
ON CONFLICT DO NOTHING;

-- Insert Bakery
INSERT INTO public.products (category_id, name, price, image_url) VALUES 
(3, 'Butter Croissant', 65.00, 'https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&q=80&w=300'),
(3, 'Almond Croissant', 85.00, 'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&q=80&w=300'),
(3, 'Chocolate Danish', 75.00, 'https://images.unsplash.com/photo-1608686207856-001b95cf60ca?auto=format&fit=crop&q=80&w=300')
ON CONFLICT DO NOTHING;

-- Insert Desserts
INSERT INTO public.products (category_id, name, price, image_url) VALUES 
(4, 'Strawberry Cheesecake', 110.00, 'https://images.unsplash.com/photo-1524351199679-46cddf530c04?auto=format&fit=crop&q=80&w=300'),
(4, 'Chocolate Fudge Cake', 95.00, 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&q=80&w=300')
ON CONFLICT DO NOTHING;

-- Insert Customers
INSERT INTO public.customers (name, phone, points) VALUES 
('Anawat Jai-dee', '0812345678', 120),
('Benjawan Rak-dee', '0898765432', 450),
('Chayanon Sombat', '0867891234', 15)
ON CONFLICT (phone) DO NOTHING;
`;

// Chart instances for Dashboard
let chartSalesTrend = null;
let chartCategorySales = null;
let chartTopProducts = null;

// Initialize App on DOM Load
document.addEventListener('DOMContentLoaded', () => {
    initApp();
    setupEventListeners();
});

// 1. Core Init Function
function initApp() {
    // Inject SQL script previews
    document.getElementById('sql-schema-preview').innerText = DATABASE_SCHEMA_SQL;
    document.getElementById('sql-schema-detail').innerText = DATABASE_SCHEMA_SQL;
    
    // Check if variables are injected by Vercel
    const hasVercelEnv = VERCEL_SUPABASE_URL && VERCEL_SUPABASE_URL !== '__SUPABASE_URL_PLACEHOLDER__' &&
                         VERCEL_SUPABASE_KEY && VERCEL_SUPABASE_KEY !== '__SUPABASE_KEY_PLACEHOLDER__';
                         
    // Use Vercel environment variables or fallback to localStorage
    const savedUrl = hasVercelEnv ? VERCEL_SUPABASE_URL : localStorage.getItem('supabase_url');
    const savedKey = hasVercelEnv ? VERCEL_SUPABASE_KEY : localStorage.getItem('supabase_key');
    
    // Check loyalty points configs
    const savedSpendPerPoint = localStorage.getItem('loyalty_spend_per_point');
    const savedPointsPerDiscount = localStorage.getItem('loyalty_points_per_discount');
    if (savedSpendPerPoint) loyaltyConfig.spendPerPoint = parseFloat(savedSpendPerPoint);
    if (savedPointsPerDiscount) loyaltyConfig.pointsPerBahtDiscount = parseFloat(savedPointsPerDiscount);
    
    // Map settings input values
    document.getElementById('settings-spend-per-point').value = loyaltyConfig.spendPerPoint;
    document.getElementById('settings-points-per-baht-discount').value = loyaltyConfig.pointsPerBahtDiscount;

    if (savedUrl && savedKey) {
        try {
            // Initialize Supabase Client
            supabaseClient = supabase.createClient(savedUrl, savedKey);
            document.getElementById('settings-url').value = savedUrl;
            document.getElementById('settings-key').value = savedKey;
        } catch (err) {
            console.error("Supabase init error:", err);
            showToast("ไม่สามารถเชื่อมต่อ Supabase ได้ กรุณาตรวจสอบการตั้งค่า", "error");
            if (!hasVercelEnv) showSetupOverlay();
        }
    } else {
        if (!hasVercelEnv) showSetupOverlay();
    }
}

// 2. Event Listeners Setup
function setupEventListeners() {
    // Setup Database Connections Buttons
    document.getElementById('btn-save-setup').addEventListener('click', saveSetupCredentials);
    document.getElementById('btn-copy-sql').addEventListener('click', () => copyToClipboard(DATABASE_SCHEMA_SQL));
    document.getElementById('btn-copy-sql-settings').addEventListener('click', () => copyToClipboard(DATABASE_SCHEMA_SQL));
    document.getElementById('btn-trigger-setup').addEventListener('click', showSetupOverlay);
    document.getElementById('btn-settings-save-db').addEventListener('click', saveDatabaseSettings);
    document.getElementById('btn-settings-save-loyalty').addEventListener('click', saveLoyaltySettings);
    
    // PIN Pad buttons handler
    document.querySelectorAll('.pin-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const val = e.currentTarget.getAttribute('data-val');
            if (val === 'clear') {
                currentPin = '';
            } else if (val !== 'setup') {
                if (currentPin.length < 4) {
                    currentPin += val;
                }
            }
            updatePinDisplay();
            
            if (currentPin.length === 4) {
                verifyPinAndLogin(currentPin);
            }
        });
    });

    // Logout
    document.getElementById('btn-logout').addEventListener('click', logout);

    // Sidebar View Navigation
    document.querySelectorAll('.nav-item').forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const view = e.currentTarget.getAttribute('data-view');
            switchView(view);
        });
    });

    // POS Search filter
    document.getElementById('pos-search').addEventListener('input', filterPosProducts);

    // Cart Management
    document.getElementById('btn-clear-cart').addEventListener('click', clearCart);
    document.getElementById('btn-checkout').addEventListener('click', processCheckout);

    // Customer Loyalty Search
    document.getElementById('btn-lookup-customer').addEventListener('click', lookupCustomerByPhone);
    document.getElementById('customer-phone-search').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') lookupCustomerByPhone();
    });
    document.getElementById('btn-clear-selected-customer').addEventListener('click', clearSelectedCustomer);
    
    // Loyalty Point discount change
    document.getElementById('chk-use-points').addEventListener('change', togglePointsRedemptionUI);
    document.getElementById('points-to-redeem').addEventListener('input', calculateCartTotals);

    // Add Customer Trigger
    document.getElementById('btn-trigger-register-customer').addEventListener('click', () => openCustomerModal());
    document.getElementById('btn-new-customer').addEventListener('click', () => openCustomerModal());
    document.getElementById('btn-close-customer-modal').addEventListener('click', closeCustomerModal);
    document.getElementById('btn-cancel-customer-modal').addEventListener('click', closeCustomerModal);
    document.getElementById('form-customer').addEventListener('submit', saveCustomer);

    // Add/Edit Product
    document.getElementById('btn-new-product').addEventListener('click', () => openProductModal());
    document.getElementById('btn-close-product-modal').addEventListener('click', closeProductModal);
    document.getElementById('btn-cancel-product-modal').addEventListener('click', closeProductModal);
    document.getElementById('form-product').addEventListener('submit', saveProduct);

    // Categories Modal
    document.getElementById('btn-manage-categories').addEventListener('click', openCategoriesModal);
    document.getElementById('btn-close-categories-modal').addEventListener('click', closeCategoriesModal);
    document.getElementById('btn-close-categories-modal-footer').addEventListener('click', closeCategoriesModal);
    document.getElementById('form-category').addEventListener('submit', saveCategory);

    // Menu Filters
    document.getElementById('menu-filter-category').addEventListener('change', loadMenuProductsTable);

    // Checkout modal finish
    document.getElementById('btn-done-checkout').addEventListener('click', () => {
        closeModal('modal-checkout');
        clearCart();
    });
    document.getElementById('btn-close-checkout-modal').addEventListener('click', () => {
        closeModal('modal-checkout');
        clearCart();
    });
    document.getElementById('btn-print-receipt').addEventListener('click', () => {
        window.print();
    });

    // Refresh Dashboard & History
    document.getElementById('btn-refresh-dashboard').addEventListener('click', loadDashboardAnalytics);
    document.getElementById('btn-refresh-orders').addEventListener('click', loadOrderHistory);
    document.getElementById('order-filter-date').addEventListener('change', loadOrderHistory);
}

// 3. Helper Functions (UI Actions)
function showSetupOverlay() {
    document.getElementById('setup-overlay').classList.remove('hidden');
}

function hideSetupOverlay() {
    document.getElementById('setup-overlay').classList.add('hidden');
}

function showToast(message, type = 'success') {
    const toast = document.getElementById('toast');
    const toastMsg = document.getElementById('toast-message');
    const toastIcon = document.getElementById('toast-icon');
    
    toastMsg.innerText = message;
    
    if (type === 'error') {
        toastIcon.className = "fa-solid fa-circle-exclamation toast-icon error";
        toast.style.borderColor = "var(--danger)";
    } else {
        toastIcon.className = "fa-solid fa-circle-check toast-icon";
        toast.style.borderColor = "var(--accent)";
    }
    
    toast.classList.remove('hidden');
    setTimeout(() => {
        toast.classList.add('hidden');
    }, 3000);
}

function copyToClipboard(text) {
    navigator.clipboard.writeText(text).then(() => {
        showToast("คัดลอก SQL Schema ไปยัง Clipboard แล้ว!");
    }).catch(err => {
        showToast("ไม่สามารถคัดลอกได้โดยอัตโนมัติ", "error");
    });
}

function switchView(viewName) {
    activeView = viewName;
    
    // Update active nav-item style
    document.querySelectorAll('.nav-item').forEach(item => {
        if (item.getAttribute('data-view') === viewName) {
            item.classList.add('active');
        } else {
            item.classList.remove('active');
        }
    });

    // Show active view panel, hide others
    document.querySelectorAll('.app-view').forEach(view => {
        if (view.id === `view-${viewName}`) {
            view.classList.remove('hidden');
        } else {
            view.classList.add('hidden');
        }
    });

    // Trigger load functions per view
    if (viewName === 'pos') {
        loadPosData();
    } else if (viewName === 'orders') {
        loadOrderHistory();
    } else if (viewName === 'customers') {
        loadCustomersList();
    } else if (viewName === 'menu') {
        loadMenuManagementData();
    } else if (viewName === 'dashboard') {
        loadDashboardAnalytics();
    }
}

// 4. Setup and Database Save
function saveSetupCredentials() {
    const url = document.getElementById('setup-url').value.trim();
    const key = document.getElementById('setup-key').value.trim();
    
    if (!url || !key) {
        showToast("กรุณากรอกข้อมูลให้ครบถ้วน", "error");
        return;
    }
    
    try {
        localStorage.setItem('supabase_url', url);
        localStorage.setItem('supabase_key', key);
        supabaseClient = supabase.createClient(url, key);
        hideSetupOverlay();
        showToast("ตั้งค่าการเชื่อมต่อเรียบร้อยแล้ว");
    } catch (err) {
        showToast("การเชื่อมต่อล้มเหลว กรุณาตรวจสอบข้อมูล", "error");
    }
}

function saveDatabaseSettings() {
    const url = document.getElementById('settings-url').value.trim();
    const key = document.getElementById('settings-key').value.trim();
    
    if (!url || !key) {
        showToast("กรุณากรอกข้อมูล URL และ Key ให้ครบถ้วน", "error");
        return;
    }
    
    try {
        localStorage.setItem('supabase_url', url);
        localStorage.setItem('supabase_key', key);
        supabaseClient = supabase.createClient(url, key);
        showToast("บันทึกการตั้งค่า Supabase สำเร็จ");
    } catch (err) {
        showToast("การเชื่อมต่อล้มเหลว", "error");
    }
}

function saveLoyaltySettings() {
    const spend = parseFloat(document.getElementById('settings-spend-per-point').value);
    const points = parseFloat(document.getElementById('settings-points-per-baht-discount').value);
    
    if (isNaN(spend) || isNaN(points) || spend <= 0 || points <= 0) {
        showToast("กรุณากรอกตัวเลขที่มากกว่า 0", "error");
        return;
    }
    
    loyaltyConfig.spendPerPoint = spend;
    loyaltyConfig.pointsPerBahtDiscount = points;
    
    localStorage.setItem('loyalty_spend_per_point', spend);
    localStorage.setItem('loyalty_points_per_discount', points);
    
    showToast("บันทึกการตั้งค่าระบบสะสมแต้มสำเร็จ");
    calculateCartTotals();
}

// 5. Auth (PIN Login)
function updatePinDisplay() {
    const dots = document.querySelectorAll('.pin-dot');
    dots.forEach((dot, idx) => {
        if (idx < currentPin.length) {
            dot.classList.add('filled');
        } else {
            dot.classList.remove('filled');
        }
    });
}

async function verifyPinAndLogin(pin) {
    if (!supabaseClient) {
        showToast("ยังไม่ได้ทำการเชื่อมต่อฐานข้อมูล Supabase", "error");
        currentPin = '';
        updatePinDisplay();
        showSetupOverlay();
        return;
    }
    
    try {
        const { data, error } = await supabaseClient
            .from('employees')
            .select('*')
            .eq('pin', pin)
            .single();
            
        if (error || !data) {
            // Flash login error message
            const errorMsg = document.getElementById('login-error-msg');
            errorMsg.classList.add('show');
            currentPin = '';
            setTimeout(() => {
                errorMsg.classList.remove('show');
                updatePinDisplay();
            }, 2000);
        } else {
            activeEmployee = data;
            // Set User info UI
            document.getElementById('active-user-name').innerText = activeEmployee.name;
            document.getElementById('active-user-role').innerText = activeEmployee.role === 'manager' ? 'ผู้จัดการ' : 'พนักงาน';
            document.getElementById('active-user-avatar').innerText = activeEmployee.name.charAt(0).toUpperCase();
            
            // Show / Hide panels
            document.getElementById('login-overlay').classList.add('hidden');
            document.getElementById('app-shell').classList.remove('hidden');
            
            // Load Initial view (POS)
            switchView('pos');
            showToast(`ยินดีต้อนรับคุณ ${activeEmployee.name}`);
            
            currentPin = '';
            updatePinDisplay();
        }
    } catch (err) {
        console.error("Authentication Error:", err);
        showToast("เกิดข้อผิดพลาดในการตรวจสอบสิทธิ์", "error");
        currentPin = '';
        updatePinDisplay();
    }
}

function logout() {
    activeEmployee = null;
    currentPin = '';
    updatePinDisplay();
    document.getElementById('app-shell').classList.add('hidden');
    document.getElementById('login-overlay').classList.remove('hidden');
}

// ==========================================================================
// 6. POS Terminal Features (Ordering)
// ==========================================================================
let posProducts = [];
let posCategories = [];

async function loadPosData() {
    if (!supabaseClient) return;
    
    try {
        // Fetch Categories
        const { data: catData, error: catErr } = await supabaseClient
            .from('categories')
            .select('*')
            .order('name');
            
        if (catErr) throw catErr;
        posCategories = catData;
        
        // Fetch Products
        const { data: prodData, error: prodErr } = await supabaseClient
            .from('products')
            .select('*')
            .order('name');
            
        if (prodErr) throw prodErr;
        posProducts = prodData;
        
        renderPosCategories();
        renderPosProducts(posProducts);
    } catch (err) {
        console.error("Load POS data error:", err);
        showToast("ไม่สามารถโหลดข้อมูลสินค้าได้ โปรดตั้งค่า Schema", "error");
    }
}

function renderPosCategories() {
    const container = document.getElementById('pos-categories-container');
    container.innerHTML = `<button class="category-tab active" data-id="all">ทั้งหมด</button>`;
    
    posCategories.forEach(cat => {
        const btn = document.createElement('button');
        btn.className = 'category-tab';
        btn.setAttribute('data-id', cat.id);
        btn.innerHTML = `${cat.icon || '☕'} ${cat.name}`;
        container.appendChild(btn);
    });

    // Category click handler
    document.querySelectorAll('.category-tab').forEach(tab => {
        tab.addEventListener('click', (e) => {
            document.querySelectorAll('.category-tab').forEach(t => t.classList.remove('active'));
            e.currentTarget.classList.add('active');
            
            const catId = e.currentTarget.getAttribute('data-id');
            if (catId === 'all') {
                renderPosProducts(posProducts);
            } else {
                const filtered = posProducts.filter(p => p.category_id.toString() === catId);
                renderPosProducts(filtered);
            }
        });
    });
}

function renderPosProducts(products) {
    const container = document.getElementById('pos-products-container');
    container.innerHTML = '';
    
    if (products.length === 0) {
        container.innerHTML = '<div class="text-center w-full mt-4 text-muted">ไม่พบสินค้าในหมวดหมู่นี้</div>';
        return;
    }

    products.forEach(p => {
        const card = document.createElement('div');
        card.className = `product-card ${!p.is_available ? 'unavailable' : ''}`;
        
        const fallbackImg = 'https://images.unsplash.com/photo-1498804103079-a6351b050096?auto=format&fit=crop&q=80&w=300';
        const imgUrl = p.image_url || fallbackImg;
        
        card.innerHTML = `
            <div class="product-image-container">
                <img src="${imgUrl}" alt="${p.name}" onerror="this.src='${fallbackImg}'">
                ${!p.is_available ? '<span class="badge-unavailable">หมด</span>' : ''}
            </div>
            <div class="product-info">
                <div class="product-name" title="${p.name}">${p.name}</div>
                <div class="product-footer">
                    <span class="product-price">฿${parseFloat(p.price).toFixed(2)}</span>
                    <button class="btn-add-quick" title="เพิ่มลงตะกร้า">
                        <i class="fa-solid fa-plus"></i>
                    </button>
                </div>
            </div>
        `;
        
        // Add to cart on click (only if available)
        if (p.is_available) {
            card.addEventListener('click', () => addToCart(p));
        }
        
        container.appendChild(card);
    });
}

function filterPosProducts() {
    const query = document.getElementById('pos-search').value.toLowerCase().trim();
    // Clear active categories
    document.querySelectorAll('.category-tab').forEach(t => t.classList.remove('active'));
    document.querySelector('.category-tab[data-id="all"]').classList.add('active');
    
    const filtered = posProducts.filter(p => p.name.toLowerCase().includes(query));
    renderPosProducts(filtered);
}

// 7. Cart State Operations
function addToCart(product) {
    const existingIndex = currentCart.findIndex(item => item.product_id === product.id);
    
    if (existingIndex > -1) {
        currentCart[existingIndex].quantity += 1;
    } else {
        currentCart.push({
            product_id: product.id,
            name: product.name,
            price: parseFloat(product.price),
            quantity: 1
        });
    }
    
    renderCart();
    showToast(`เพิ่ม ${product.name} ลงตะกร้าแล้ว`);
}

function decreaseCartQty(productId) {
    const index = currentCart.findIndex(item => item.product_id === productId);
    if (index > -1) {
        if (currentCart[index].quantity > 1) {
            currentCart[index].quantity -= 1;
        } else {
            currentCart.splice(index, 1);
        }
        renderCart();
    }
}

function increaseCartQty(productId) {
    const index = currentCart.findIndex(item => item.product_id === productId);
    if (index > -1) {
        currentCart[index].quantity += 1;
        renderCart();
    }
}

function removeCartItem(productId) {
    const index = currentCart.findIndex(item => item.product_id === productId);
    if (index > -1) {
        currentCart.splice(index, 1);
        renderCart();
    }
}

function clearCart() {
    currentCart = [];
    activeCustomer = null;
    document.getElementById('chk-use-points').checked = false;
    document.getElementById('points-redeem-details').classList.add('hidden');
    document.getElementById('points-to-redeem').value = 0;
    
    clearCustomerLookupUI();
    renderCart();
}

function renderCart() {
    const container = document.getElementById('cart-items-container');
    container.innerHTML = '';
    
    if (currentCart.length === 0) {
        container.innerHTML = `
            <div class="cart-empty-state">
                <i class="fa-solid fa-mug-saucer"></i>
                <p>ไม่มีสินค้าในตะกร้า</p>
            </div>
        `;
        calculateCartTotals();
        return;
    }

    currentCart.forEach(item => {
        const row = document.createElement('div');
        row.className = 'cart-item';
        row.innerHTML = `
            <div class="cart-item-details">
                <span class="cart-item-name">${item.name}</span>
                <span class="cart-item-price">฿${(item.price * item.quantity).toFixed(2)} (฿${item.price.toFixed(2)})</span>
            </div>
            <div class="cart-item-controls">
                <button class="qty-btn" onclick="decreaseCartQty(${item.product_id})">-</button>
                <span class="cart-item-qty">${item.quantity}</span>
                <button class="qty-btn" onclick="increaseCartQty(${item.product_id})">+</button>
                <button class="btn-remove-item" onclick="removeCartItem(${item.product_id})">
                    <i class="fa-regular fa-trash-can"></i>
                </button>
            </div>
        `;
        container.appendChild(row);
    });

    calculateCartTotals();
}

function calculateCartTotals() {
    let subtotal = 0;
    currentCart.forEach(item => {
        subtotal += item.price * item.quantity;
    });

    let discount = 0;
    let pointsRedeemed = 0;

    // Loyalty point redemption calculations
    if (activeCustomer && document.getElementById('chk-use-points').checked) {
        const pointsInput = document.getElementById('points-to-redeem');
        let pointsVal = parseInt(pointsInput.value) || 0;
        
        // Ensure points don't exceed customer's balance
        if (pointsVal > activeCustomer.points) {
            pointsVal = activeCustomer.points;
        }
        
        // Convert points to discount value
        let discountAllowed = pointsVal / loyaltyConfig.pointsPerBahtDiscount;
        
        // Ensure discount doesn't exceed order subtotal
        if (discountAllowed > subtotal) {
            discountAllowed = subtotal;
            pointsVal = discountAllowed * loyaltyConfig.pointsPerBahtDiscount;
        }

        pointsRedeemed = pointsVal;
        discount = discountAllowed;
        pointsInput.value = pointsVal;
        document.getElementById('points-discount-preview').innerText = discount.toFixed(2);
    }

    let pointsEarned = 0;
    const total = subtotal - discount;

    // Calculate loyalty points earned based on subtotal or total paid. Let's use total paid.
    if (activeCustomer) {
        pointsEarned = Math.floor(total / loyaltyConfig.spendPerPoint);
    }

    // Update UI elements
    document.getElementById('cart-subtotal').innerText = `฿${subtotal.toFixed(2)}`;
    document.getElementById('cart-discount').innerText = `-฿${discount.toFixed(2)}`;
    document.getElementById('cart-points-earned').innerText = `+${pointsEarned} แต้ม`;
    document.getElementById('cart-total').innerText = `฿${total.toFixed(2)}`;

    // Show/Hide discount lines based on values
    if (discount > 0) {
        document.getElementById('discount-line').style.display = 'flex';
    } else {
        document.getElementById('discount-line').style.display = 'none';
    }
}

// 8. Loyalty Customers Search / Registration
async function lookupCustomerByPhone() {
    const phone = document.getElementById('customer-phone-search').value.trim();
    if (!phone) {
        showToast("กรุณากรอกเบอร์โทรศัพท์", "error");
        return;
    }

    if (!supabaseClient) return;

    try {
        const { data, error } = await supabaseClient
            .from('customers')
            .select('*')
            .eq('phone', phone)
            .single();

        if (error || !data) {
            showToast("ไม่พบข้อมูลสมาชิกเบอร์นี้", "error");
            return;
        }

        setSelectedCustomer(data);
    } catch (err) {
        console.error("Customer lookup error:", err);
        showToast("เกิดข้อผิดพลาดในการตรวจสอบสมาชิก", "error");
    }
}

function setSelectedCustomer(customer) {
    activeCustomer = customer;
    
    document.getElementById('customer-lookup-section').classList.add('hidden');
    document.getElementById('customer-info-section').classList.remove('hidden');
    
    document.getElementById('cart-customer-name').innerText = customer.name;
    document.getElementById('cart-customer-phone').innerText = formatPhoneNumber(customer.phone);
    document.getElementById('cart-customer-points').innerText = customer.points;
    
    // Enable point inputs
    document.getElementById('points-to-redeem').max = customer.points;
    document.getElementById('points-to-redeem').value = 0;
    document.getElementById('chk-use-points').checked = false;
    document.getElementById('points-redeem-details').classList.add('hidden');
    
    calculateCartTotals();
    showToast(`ลูกค้า: คุณ ${customer.name} เข้าระบบแล้ว`);
}

function clearSelectedCustomer() {
    activeCustomer = null;
    clearCustomerLookupUI();
    calculateCartTotals();
}

function clearCustomerLookupUI() {
    document.getElementById('customer-lookup-section').classList.remove('hidden');
    document.getElementById('customer-info-section').classList.add('hidden');
    document.getElementById('customer-phone-search').value = '';
}

function togglePointsRedemptionUI() {
    const isChecked = document.getElementById('chk-use-points').checked;
    const details = document.getElementById('points-redeem-details');
    
    if (isChecked) {
        details.classList.remove('hidden');
        // Pre-fill with customer points or minimum points to redeem
        const maxRedeem = activeCustomer ? activeCustomer.points : 0;
        document.getElementById('points-to-redeem').value = Math.min(10, maxRedeem);
    } else {
        details.classList.add('hidden');
        document.getElementById('points-to-redeem').value = 0;
    }
    calculateCartTotals();
}

function formatPhoneNumber(p) {
    if (p.length === 10) {
        return `${p.substring(0, 3)}-${p.substring(3, 6)}-${p.substring(6)}`;
    }
    return p;
}

// 9. Checkout & Order Database Integration
async function processCheckout() {
    if (currentCart.length === 0) {
        showToast("ไม่มีสินค้าในตะกร้าเพื่อดำเนินการชำระเงิน", "error");
        return;
    }

    if (!supabaseClient) {
        showToast("ไม่ได้เชื่อมต่อ Supabase", "error");
        return;
    }

    const paymentMethod = document.querySelector('.payment-method-btn.active').getAttribute('data-method');
    
    // Extract totals
    let subtotal = 0;
    currentCart.forEach(item => {
        subtotal += item.price * item.quantity;
    });

    let discount = 0;
    let pointsRedeemed = 0;
    if (activeCustomer && document.getElementById('chk-use-points').checked) {
        pointsRedeemed = parseInt(document.getElementById('points-to-redeem').value) || 0;
        discount = pointsRedeemed / loyaltyConfig.pointsPerBahtDiscount;
    }

    const total = subtotal - discount;
    const pointsEarned = activeCustomer ? Math.floor(total / loyaltyConfig.spendPerPoint) : 0;
    
    // Database integration block
    try {
        // 1. Insert Order
        const orderPayload = {
            employee_id: activeEmployee.id,
            customer_id: activeCustomer ? activeCustomer.id : null,
            subtotal: subtotal,
            discount: discount,
            total: total,
            points_earned: pointsEarned,
            points_redeemed: pointsRedeemed,
            payment_method: paymentMethod
        };

        const { data: newOrder, error: orderErr } = await supabaseClient
            .from('orders')
            .insert(orderPayload)
            .select()
            .single();

        if (orderErr) throw orderErr;
        const orderId = newOrder.id;

        // 2. Insert Order Items
        const orderItemsPayload = currentCart.map(item => ({
            order_id: orderId,
            product_id: item.product_id,
            quantity: item.quantity,
            price: item.price
        }));

        const { error: itemsErr } = await supabaseClient
            .from('order_items')
            .insert(orderItemsPayload);

        if (itemsErr) throw itemsErr;

        // 3. Update Customer points if member exists
        let updatedPointsBalance = 0;
        if (activeCustomer) {
            updatedPointsBalance = activeCustomer.points + pointsEarned - pointsRedeemed;
            const { error: custErr } = await supabaseClient
                .from('customers')
                .update({ points: updatedPointsBalance })
                .eq('id', activeCustomer.id);

            if (custErr) throw custErr;
        }

        // Show receipt print details & Success popup
        populateReceipt({
            orderId: orderId,
            date: newOrder.created_at,
            cashier: activeEmployee.name,
            subtotal: subtotal,
            discount: discount,
            total: total,
            customer: activeCustomer,
            pointsEarned: pointsEarned,
            pointsRedeemed: pointsRedeemed,
            pointsBalance: updatedPointsBalance
        });

        openModal('modal-checkout');
        showToast("บันทึกออเดอร์และทำรายการเสร็จสิ้น!");

    } catch (err) {
        console.error("Checkout process database error:", err);
        showToast("การสั่งซื้อล้มเหลว ไม่สามารถบันทึกลงฐานข้อมูลได้", "error");
    }
}

// 10. Receipt Renderer
function populateReceipt(info) {
    document.getElementById('receipt-date-time').innerText = `วันที่: ${new Date(info.date).toLocaleString('th-TH')}`;
    document.getElementById('receipt-id').innerText = `Receipt No: EF-${info.orderId}`;
    document.getElementById('receipt-cashier').innerText = `พนักงานขาย: ${info.cashier}`;

    // Item List
    const itemsList = document.getElementById('receipt-items-list');
    itemsList.innerHTML = '';
    
    currentCart.forEach(item => {
        const itemRow = document.createElement('div');
        itemRow.className = 'receipt-item';
        itemRow.innerHTML = `
            <div class="receipt-item-main">${item.name} x ${item.quantity}</div>
            <div>฿${(item.price * item.quantity).toFixed(2)}</div>
        `;
        itemsList.appendChild(itemRow);
    });

    // Totals
    document.getElementById('receipt-subtotal').innerText = `฿${info.subtotal.toFixed(2)}`;
    if (info.discount > 0) {
        document.getElementById('receipt-discount-line').style.display = 'flex';
        document.getElementById('receipt-discount').innerText = `-฿${info.discount.toFixed(2)}`;
    } else {
        document.getElementById('receipt-discount-line').style.display = 'none';
    }
    document.getElementById('receipt-total').innerText = `฿${info.total.toFixed(2)}`;

    // Loyalty Section
    const loyaltySec = document.getElementById('receipt-loyalty-section');
    if (info.customer) {
        loyaltySec.style.display = 'block';
        document.getElementById('receipt-customer-name').innerText = `ลูกค้า: คุณ ${info.customer.name}`;
        document.getElementById('receipt-points-earned').innerText = `แต้มได้รับครั้งนี้: +${info.pointsEarned} แต้ม`;
        document.getElementById('receipt-points-redeemed').innerText = `แต้มหักลดครั้งนี้: -${info.pointsRedeemed} แต้ม`;
        document.getElementById('receipt-points-balance').innerText = `แต้มสะสมทั้งหมด: ${info.pointsBalance} แต้ม`;
    } else {
        loyaltySec.style.display = 'none';
    }

    // Render Quick Mock Payment QR Code if PromptPay is selected
    const qrContainer = document.getElementById('receipt-qr-payment-container');
    qrContainer.innerHTML = '';
    const paymentMethod = document.querySelector('.payment-method-btn.active').getAttribute('data-method');
    if (paymentMethod === 'promptpay') {
        const qrImg = document.createElement('img');
        // Load mock promptpay QR code generator style from open image generator online or text placeholder
        qrImg.src = `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=promptpay://transfer/${info.total.toFixed(2)}`;
        qrImg.style.width = '120px';
        qrImg.style.marginTop = '0.5rem';
        qrContainer.innerHTML = '<p class="bold">สแกนชำระเงิน (PromptPay QR)</p>';
        qrContainer.appendChild(qrImg);
    }
}

// Payment Methods toggle styling
document.querySelectorAll('.payment-method-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
        document.querySelectorAll('.payment-method-btn').forEach(b => b.classList.remove('active'));
        e.currentTarget.classList.add('active');
    });
});

// ==========================================================================
// 11. Customer CRUD (Members Management)
// ==========================================================================
let customersList = [];

async function loadCustomersList() {
    if (!supabaseClient) return;

    try {
        const { data, error } = await supabaseClient
            .from('customers')
            .select('*')
            .order('name');

        if (error) throw error;
        customersList = data;
        renderCustomersTable(customersList);
    } catch (err) {
        console.error("Load customers error:", err);
        showToast("ไม่สามารถโหลดรายชื่อสมาชิกได้", "error");
    }
}

function renderCustomersTable(customers) {
    const body = document.getElementById('customers-table-body');
    body.innerHTML = '';

    if (customers.length === 0) {
        body.innerHTML = '<tr><td colspan="5" class="text-center text-muted">ไม่พบข้อมูลลูกค้าสมาชิก</td></tr>';
        return;
    }

    customers.forEach(cust => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td><strong>${cust.name}</strong></td>
            <td>${formatPhoneNumber(cust.phone)}</td>
            <td><span class="badge badge-success bold">${cust.points} แต้ม</span></td>
            <td>${new Date(cust.created_at).toLocaleDateString('th-TH')}</td>
            <td>
                <button class="btn btn-secondary btn-sm" onclick="editCustomer(${cust.id})"><i class="fa-solid fa-edit"></i> แก้ไข</button>
                <button class="btn btn-secondary btn-sm text-danger" onclick="deleteCustomer(${cust.id})"><i class="fa-solid fa-trash"></i> ลบ</button>
            </td>
        `;
        body.appendChild(row);
    });
}

// Online Customer search filter
document.getElementById('customer-search-input').addEventListener('input', (e) => {
    const q = e.target.value.toLowerCase().trim();
    const filtered = customersList.filter(c => 
        c.name.toLowerCase().includes(q) || 
        c.phone.includes(q)
    );
    renderCustomersTable(filtered);
});

// Modal Dialog control
function openCustomerModal(id = null) {
    const modal = document.getElementById('modal-customer');
    const title = document.getElementById('customer-modal-title');
    const idInput = document.getElementById('customer-id-input');
    
    // Form fields
    const nameInput = document.getElementById('customer-name-input');
    const phoneInput = document.getElementById('customer-phone-input');
    const pointsInput = document.getElementById('customer-points-input');

    if (id) {
        // Edit Mode
        title.innerText = "แก้ไขข้อมูลสมาชิก";
        const c = customersList.find(item => item.id === id);
        idInput.value = c.id;
        nameInput.value = c.name;
        phoneInput.value = c.phone;
        pointsInput.value = c.points;
    } else {
        // Add Mode
        title.innerText = "เพิ่มสมาชิกใหม่";
        idInput.value = '';
        nameInput.value = '';
        phoneInput.value = '';
        pointsInput.value = 0;
    }

    modal.classList.remove('hidden');
}

function closeCustomerModal() {
    document.getElementById('modal-customer').classList.add('hidden');
}

async function saveCustomer(e) {
    e.preventDefault();
    if (!supabaseClient) return;

    const id = document.getElementById('customer-id-input').value;
    const name = document.getElementById('customer-name-input').value.trim();
    const phone = document.getElementById('customer-phone-input').value.trim();
    const points = parseInt(document.getElementById('customer-points-input').value) || 0;

    const payload = { name, phone, points };

    try {
        if (id) {
            // Edit existing
            const { error } = await supabaseClient
                .from('customers')
                .update(payload)
                .eq('id', id);
            
            if (error) throw error;
            showToast("แก้ไขข้อมูลสมาชิกสำเร็จแล้ว");
        } else {
            // Insert new
            const { data, error } = await supabaseClient
                .from('customers')
                .insert(payload)
                .select()
                .single();

            if (error) throw error;
            showToast("เพิ่มสมาชิกใหม่สำเร็จแล้ว");
            
            // If we are currently in POS view, select this customer instantly!
            if (activeView === 'pos') {
                setSelectedCustomer(data);
            }
        }

        closeCustomerModal();
        loadCustomersList();
        
        // Refresh POS customer state if they match
        if (activeCustomer && activeCustomer.id.toString() === id) {
            // Refresh customer points in cart
            activeCustomer.name = name;
            activeCustomer.phone = phone;
            activeCustomer.points = points;
            setSelectedCustomer(activeCustomer);
        }
    } catch (err) {
        console.error("Save Customer Error:", err);
        showToast("ไม่สามารถบันทึกข้อมูลสมาชิกได้ (เบอร์โทรอาจซ้ำ)", "error");
    }
}

async function deleteCustomer(id) {
    if (!confirm("คุณแน่ใจหรือไม่ว่าต้องการลบสมาชิกท่านนี้?")) return;
    if (!supabaseClient) return;

    try {
        const { error } = await supabaseClient
            .from('customers')
            .delete()
            .eq('id', id);

        if (error) throw error;
        showToast("ลบข้อมูลสมาชิกเรียบร้อยแล้ว");
        
        if (activeCustomer && activeCustomer.id === id) {
            clearSelectedCustomer();
        }
        loadCustomersList();
    } catch (err) {
        console.error("Delete customer error:", err);
        showToast("ไม่สามารถลบลูกค้าท่านนี้ได้", "error");
    }
}

// Global functions for inline click events in generated table
window.editCustomer = (id) => openCustomerModal(id);
window.deleteCustomer = (id) => deleteCustomer(id);


// ==========================================================================
// 12. Menu & Category Management CRUD
// ==========================================================================
let menuCategories = [];
let menuProducts = [];

async function loadMenuManagementData() {
    if (!supabaseClient) return;

    try {
        // Load Categories for dropdown
        const { data: catData, error: catErr } = await supabaseClient
            .from('categories')
            .select('*')
            .order('name');
        
        if (catErr) throw catErr;
        menuCategories = catData;
        
        populateCategoryFiltersAndDropdowns();
        loadMenuProductsTable();

    } catch (err) {
        console.error("Load Menu Settings error:", err);
        showToast("ไม่สามารถโหลดเมนูตั้งค่าได้", "error");
    }
}

function populateCategoryFiltersAndDropdowns() {
    // 1. Menu View Category filter
    const filterDropdown = document.getElementById('menu-filter-category');
    filterDropdown.innerHTML = '<option value="all">แสดงทุกหมวดหมู่</option>';
    
    // 2. Product Add/Edit Dialog Category dropdown
    const productDropdown = document.getElementById('product-category-input');
    productDropdown.innerHTML = '';

    menuCategories.forEach(cat => {
        const optFilter = document.createElement('option');
        optFilter.value = cat.id;
        optFilter.innerText = `${cat.icon || '☕'} ${cat.name}`;
        filterDropdown.appendChild(optFilter);

        const optProduct = document.createElement('option');
        optProduct.value = cat.id;
        optProduct.innerText = `${cat.icon || '☕'} ${cat.name}`;
        productDropdown.appendChild(optProduct);
    });
}

async function loadMenuProductsTable() {
    if (!supabaseClient) return;

    const catFilter = document.getElementById('menu-filter-category').value;

    try {
        let query = supabaseClient
            .from('products')
            .select('*, categories(name)')
            .order('name');
            
        if (catFilter !== 'all') {
            query = query.eq('category_id', catFilter);
        }

        const { data, error } = await query;
        if (error) throw error;
        
        menuProducts = data;
        renderMenuProductsTable(menuProducts);
    } catch (err) {
        console.error("Load products table error:", err);
    }
}

function renderMenuProductsTable(products) {
    const body = document.getElementById('menu-products-table-body');
    body.innerHTML = '';

    if (products.length === 0) {
        body.innerHTML = '<tr><td colspan="6" class="text-center text-muted">ไม่พบข้อมูลเมนูเครื่องดื่ม / เบเกอรี่</td></tr>';
        return;
    }

    products.forEach(p => {
        const row = document.createElement('tr');
        const fallbackImg = 'https://images.unsplash.com/photo-1498804103079-a6351b050096?auto=format&fit=crop&q=80&w=300';
        const displayImg = p.image_url || fallbackImg;
        
        const availabilityBadge = p.is_available 
            ? '<span class="badge badge-success">พร้อมขาย</span>' 
            : '<span class="badge badge-danger">หมดชั่วคราว</span>';

        row.innerHTML = `
            <td><img src="${displayImg}" alt="${p.name}" onerror="this.src='${fallbackImg}'"></td>
            <td><strong>${p.name}</strong></td>
            <td>${p.categories ? p.categories.name : '-'}</td>
            <td>฿${parseFloat(p.price).toFixed(2)}</td>
            <td>${availabilityBadge}</td>
            <td>
                <button class="btn btn-secondary btn-sm" onclick="editProduct(${p.id})"><i class="fa-solid fa-edit"></i> แก้ไข</button>
                <button class="btn btn-secondary btn-sm text-danger" onclick="deleteProduct(${p.id})"><i class="fa-solid fa-trash"></i> ลบ</button>
            </td>
        `;
        body.appendChild(row);
    });
}

// Product Modal management
function openProductModal(id = null) {
    const modal = document.getElementById('modal-product');
    const title = document.getElementById('product-modal-title');
    const idInput = document.getElementById('product-id-input');

    const nameInput = document.getElementById('product-name-input');
    const categoryInput = document.getElementById('product-category-input');
    const priceInput = document.getElementById('product-price-input');
    const imgInput = document.getElementById('product-image-input');
    const availableInput = document.getElementById('product-available-input');

    if (id) {
        title.innerText = "แก้ไขเมนูสินค้า";
        const p = menuProducts.find(item => item.id === id);
        idInput.value = p.id;
        nameInput.value = p.name;
        categoryInput.value = p.category_id;
        priceInput.value = p.price;
        imgInput.value = p.image_url || '';
        availableInput.checked = p.is_available;
    } else {
        title.innerText = "เพิ่มเมนูสินค้าใหม่";
        idInput.value = '';
        nameInput.value = '';
        if (menuCategories.length > 0) categoryInput.value = menuCategories[0].id;
        priceInput.value = '';
        imgInput.value = '';
        availableInput.checked = true;
    }

    modal.classList.remove('hidden');
}

function closeProductModal() {
    document.getElementById('modal-product').classList.add('hidden');
}

async function saveProduct(e) {
    e.preventDefault();
    if (!supabaseClient) return;

    const id = document.getElementById('product-id-input').value;
    const name = document.getElementById('product-name-input').value.trim();
    const category_id = parseInt(document.getElementById('product-category-input').value);
    const price = parseFloat(document.getElementById('product-price-input').value);
    const image_url = document.getElementById('product-image-input').value.trim() || null;
    const is_available = document.getElementById('product-available-input').checked;

    const payload = { name, category_id, price, image_url, is_available };

    try {
        if (id) {
            const { error } = await supabaseClient
                .from('products')
                .update(payload)
                .eq('id', id);
            
            if (error) throw error;
            showToast("แก้ไขข้อมูลสินค้าสำเร็จ");
        } else {
            const { error } = await supabaseClient
                .from('products')
                .insert(payload);
            
            if (error) throw error;
            showToast("เพิ่มเมนูสินค้าใหม่สำเร็จ");
        }

        closeProductModal();
        loadMenuProductsTable();
    } catch (err) {
        console.error("Save product error:", err);
        showToast("ไม่สามารถบันทึกเมนูได้", "error");
    }
}

async function deleteProduct(id) {
    if (!confirm("คุณแน่ใจหรือไม่ว่าต้องการลบรายการสินค้านี้?")) return;
    if (!supabaseClient) return;

    try {
        const { error } = await supabaseClient
            .from('products')
            .delete()
            .eq('id', id);

        if (error) throw error;
        showToast("ลบเมนูสินค้าเรียบร้อยแล้ว");
        loadMenuProductsTable();
    } catch (err) {
        console.error("Delete product error:", err);
        showToast("ไม่สามารถลบรายการสินค้านี้ได้", "error");
    }
}

window.editProduct = (id) => openProductModal(id);
window.deleteProduct = (id) => deleteProduct(id);

// 13. Categories CRUD
function openCategoriesModal() {
    document.getElementById('modal-categories').classList.remove('hidden');
    renderCategoriesModalList();
}

function closeCategoriesModal() {
    document.getElementById('modal-categories').classList.add('hidden');
    loadMenuManagementData(); // reload categories for products dropdown
}

function renderCategoriesModalList() {
    const list = document.getElementById('modal-categories-list');
    list.innerHTML = '';

    menuCategories.forEach(cat => {
        const li = document.createElement('li');
        li.innerHTML = `
            <span>${cat.icon || '☕'} <strong>${cat.name}</strong></span>
            <button class="btn btn-text-danger btn-sm" onclick="deleteCategory(${cat.id})"><i class="fa-solid fa-trash-can"></i></button>
        `;
        list.appendChild(li);
    });
}

async function saveCategory(e) {
    e.preventDefault();
    if (!supabaseClient) return;

    const name = document.getElementById('category-name-input').value.trim();
    const icon = document.getElementById('category-icon-input').value.trim();

    try {
        const { error } = await supabaseClient
            .from('categories')
            .insert({ name, icon });

        if (error) throw error;
        
        document.getElementById('category-name-input').value = '';
        document.getElementById('category-icon-input').value = '';
        
        showToast("เพิ่มหมวดหมู่สำเร็จแล้ว");
        // Reload modal category list
        const { data } = await supabaseClient.from('categories').select('*').order('name');
        menuCategories = data;
        renderCategoriesModalList();
    } catch (err) {
        showToast("ไม่สามารถเพิ่มหมวดหมู่ได้ (อาจมีชื่อซ้ำกัน)", "error");
    }
}

async function deleteCategory(id) {
    if (!confirm("คุณแน่ใจว่าต้องการลบหมวดหมู่และสินค้าในหมวดหมู่นี้ทั้งหมด?")) return;
    if (!supabaseClient) return;

    try {
        const { error } = await supabaseClient
            .from('categories')
            .delete()
            .eq('id', id);

        if (error) throw error;
        
        showToast("ลบหมวดหมู่สินค้าเรียบร้อย");
        
        // Reload list
        const { data } = await supabaseClient.from('categories').select('*').order('name');
        menuCategories = data;
        renderCategoriesModalList();
    } catch (err) {
        showToast("ไม่สามารถลบหมวดหมู่ได้", "error");
    }
}

window.deleteCategory = (id) => deleteCategory(id);


// ==========================================================================
// 14. Dashboard Analytics & Reports (Charts.js)
// ==========================================================================
async function loadDashboardAnalytics() {
    if (!supabaseClient) return;

    try {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const todayISO = today.toISOString();
        
        const last7DaysDate = new Date();
        last7DaysDate.setDate(last7DaysDate.getDate() - 6);
        last7DaysDate.setHours(0, 0, 0, 0);
        const last7DaysISO = last7DaysDate.toISOString();

        // 1. Fetch Today's Orders
        const { data: todayOrders, error: tErr } = await supabaseClient
            .from('orders')
            .select('*')
            .gte('created_at', todayISO);
            
        if (tErr) throw tErr;

        // 2. Fetch today's new customers
        const { data: todayCustomers, error: cErr } = await supabaseClient
            .from('customers')
            .select('*')
            .gte('created_at', todayISO);

        if (cErr) throw cErr;

        // 3. Fetch past 7 days orders with items for graphs
        const { data: recentOrders, error: rErr } = await supabaseClient
            .from('orders')
            .select('*, order_items(*, products(*, categories(*))))')
            .gte('created_at', last7DaysISO);
            
        if (rErr) throw rErr;

        calculateDashboardMetrics(todayOrders, todayCustomers);
        renderDashboardCharts(recentOrders);

    } catch (err) {
        console.error("Dashboard calculation error:", err);
        showToast("ไม่สามารถดึงข้อมูลสรุปผลแดชบอร์ดได้", "error");
    }
}

function calculateDashboardMetrics(todayOrders, todayCustomers) {
    let salesTotal = 0;
    let orderCount = todayOrders.length;
    
    todayOrders.forEach(o => {
        salesTotal += parseFloat(o.total);
    });

    const averageOrderValue = orderCount > 0 ? (salesTotal / orderCount) : 0;
    
    // Populate cards
    document.getElementById('dash-today-sales').innerText = `฿${salesTotal.toFixed(2)}`;
    document.getElementById('dash-today-orders').innerText = `${orderCount} รายการ`;
    document.getElementById('dash-new-customers').innerText = `${todayCustomers.length} คน`;
    document.getElementById('dash-avg-order-value').innerText = `฿${averageOrderValue.toFixed(2)}`;
}

function renderDashboardCharts(orders) {
    // 1. Chart: Weekly Sales Trend (7 Days)
    const datesMap = {};
    for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const dateStr = d.toLocaleDateString('th-TH', { month: 'short', day: 'numeric' });
        const key = d.toDateString();
        datesMap[key] = { label: dateStr, revenue: 0 };
    }

    orders.forEach(o => {
        const dateKey = new Date(o.created_at).toDateString();
        if (datesMap[dateKey]) {
            datesMap[dateKey].revenue += parseFloat(o.total);
        }
    });

    const trendLabels = Object.values(datesMap).map(v => v.label);
    const trendData = Object.values(datesMap).map(v => v.revenue);

    if (chartSalesTrend) chartSalesTrend.destroy();
    const ctxTrend = document.getElementById('chart-sales-trend').getContext('2d');
    chartSalesTrend = new Chart(ctxTrend, {
        type: 'line',
        data: {
            labels: trendLabels,
            datasets: [{
                label: 'รายยอดขาย (บาท)',
                data: trendData,
                borderColor: '#d4a373',
                backgroundColor: 'rgba(212, 163, 115, 0.2)',
                borderWidth: 3,
                fill: true,
                tension: 0.3
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false }
            },
            scales: {
                y: { grid: { color: '#332420' }, ticks: { color: '#ad9a90' } },
                x: { grid: { display: false }, ticks: { color: '#ad9a90' } }
            }
        }
    });

    // 2. Chart: Category sales share
    const categoryTotals = {};
    const productQty = {};

    orders.forEach(o => {
        if (o.order_items) {
            o.order_items.forEach(item => {
                if (item.products) {
                    const catName = item.products.categories ? item.products.categories.name : 'อื่นๆ';
                    const prodName = item.products.name;
                    const itemSales = parseFloat(item.price) * item.quantity;
                    
                    // Sum Category
                    categoryTotals[catName] = (categoryTotals[catName] || 0) + itemSales;
                    
                    // Sum Products Qty for bestseller
                    productQty[prodName] = (productQty[prodName] || 0) + item.quantity;
                }
            });
        }
    });

    const catLabels = Object.keys(categoryTotals);
    const catData = Object.values(categoryTotals);

    if (chartCategorySales) chartCategorySales.destroy();
    const ctxCat = document.getElementById('chart-category-sales').getContext('2d');
    chartCategorySales = new Chart(ctxCat, {
        type: 'doughnut',
        data: {
            labels: catLabels,
            datasets: [{
                data: catData,
                backgroundColor: ['#d4a373', '#e07a5f', '#81b29a', '#f4a261', '#3d5a80', '#e0b1cb'],
                borderWidth: 2,
                borderColor: '#221815'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { position: 'right', labels: { color: '#ad9a90', font: { size: 11 } } }
            }
        }
    });

    // 3. Chart: 5 Best Sellers
    const sortedProducts = Object.entries(productQty)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5);

    const productLabels = sortedProducts.map(x => x[0]);
    const productValues = sortedProducts.map(x => x[1]);

    if (chartTopProducts) chartTopProducts.destroy();
    const ctxTop = document.getElementById('chart-top-products').getContext('2d');
    chartTopProducts = new Chart(ctxTop, {
        type: 'bar',
        data: {
            labels: productLabels,
            datasets: [{
                label: 'จำนวนที่ขาย (แก้ว/ชิ้น)',
                data: productValues,
                backgroundColor: 'rgba(129, 178, 154, 0.7)',
                borderColor: '#81b29a',
                borderWidth: 1.5,
                borderRadius: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            indexAxis: 'y',
            plugins: { legend: { display: false } },
            scales: {
                x: { grid: { color: '#332420' }, ticks: { color: '#ad9a90', stepSize: 1 } },
                y: { grid: { display: false }, ticks: { color: '#ad9a90' } }
            }
        }
    });
}


// ==========================================================================
// 15. Order History Details and Lists
// ==========================================================================
async function loadOrderHistory() {
    if (!supabaseClient) return;

    const filterDateInput = document.getElementById('order-filter-date');
    if (!filterDateInput.value) {
        // Default to today
        const todayStr = new Date().toISOString().substring(0, 10);
        filterDateInput.value = todayStr;
    }

    const filterDate = filterDateInput.value;
    const startOfDay = new Date(filterDate);
    startOfDay.setHours(0,0,0,0);
    
    const endOfDay = new Date(filterDate);
    endOfDay.setHours(23,59,59,999);

    try {
        const { data, error } = await supabaseClient
            .from('orders')
            .select('*, employees(name), customers(name, phone)')
            .gte('created_at', startOfDay.toISOString())
            .lte('created_at', endOfDay.toISOString())
            .order('created_at', { ascending: false });

        if (error) throw error;
        renderOrdersTable(data);
    } catch (err) {
        console.error("Load orders history error:", err);
        showToast("ไม่สามารถเรียกดูรายการประวัติสั่งซื้อได้", "error");
    }
}

function renderOrdersTable(orders) {
    const tbody = document.getElementById('orders-table-body');
    tbody.innerHTML = '';

    if (orders.length === 0) {
        tbody.innerHTML = '<tr><td colspan="9" class="text-center text-muted">ไม่พบข้อมูลบิลการขายในวันที่เลือก</td></tr>';
        return;
    }

    orders.forEach(o => {
        const row = document.createElement('tr');
        
        const customerName = o.customers ? `คุณ ${o.customers.name}` : '-';
        const cashierName = o.employees ? o.employees.name : '-';
        const orderTime = new Date(o.created_at).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
        
        let paymentBadge = '';
        if (o.payment_method === 'cash') paymentBadge = '<span class="badge badge-success">เงินสด</span>';
        else if (o.payment_method === 'promptpay') paymentBadge = '<span class="badge badge-info">PromptPay</span>';
        else paymentBadge = '<span class="badge badge-warning">บัตรเครดิต</span>';

        row.innerHTML = `
            <td><strong>EF-${o.id}</strong></td>
            <td>${orderTime}</td>
            <td>${cashierName}</td>
            <td>${customerName}</td>
            <td>฿${parseFloat(o.subtotal).toFixed(2)}</td>
            <td class="text-danger">-฿${parseFloat(o.discount).toFixed(2)}</td>
            <td class="bold">฿${parseFloat(o.total).toFixed(2)}</td>
            <td>${paymentBadge}</td>
            <td>
                <button class="btn btn-secondary btn-sm" onclick="reprintReceipt(${o.id})"><i class="fa-solid fa-print"></i> พิมพ์อีกครั้ง</button>
            </td>
        `;
        tbody.appendChild(row);
    });
}

async function reprintReceipt(orderId) {
    if (!supabaseClient) return;

    try {
        const { data: order, error: oErr } = await supabaseClient
            .from('orders')
            .select('*, employees(*), customers(*)')
            .eq('id', orderId)
            .single();

        if (oErr) throw oErr;

        const { data: items, error: iErr } = await supabaseClient
            .from('order_items')
            .select('*, products(*)')
            .eq('order_id', orderId);

        if (iErr) throw iErr;

        // Set cart mock values for printing
        currentCart = items.map(item => ({
            product_id: item.product_id,
            name: item.products ? item.products.name : 'Unknown Product',
            price: parseFloat(item.price),
            quantity: item.quantity
        }));

        populateReceipt({
            orderId: order.id,
            date: order.created_at,
            cashier: order.employees ? order.employees.name : 'Cashier',
            subtotal: parseFloat(order.subtotal),
            discount: parseFloat(order.discount),
            total: parseFloat(order.total),
            customer: order.customers,
            pointsEarned: order.points_earned,
            pointsRedeemed: order.points_redeemed,
            pointsBalance: order.customers ? order.customers.points : 0
        });

        openModal('modal-checkout');
    } catch (err) {
        console.error("Reprint receipt error:", err);
        showToast("ไม่สามารถประมวลผลพิมพ์ใบเสร็จซ้ำได้", "error");
    }
}

window.reprintReceipt = (id) => reprintReceipt(id);

// 16. Utility helpers for Modals
function openModal(id) {
    document.getElementById(id).classList.remove('hidden');
}

function closeModal(id) {
    document.getElementById(id).classList.add('hidden');
}
