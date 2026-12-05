
/* =========================================================
   بطعم سعادة - script.js
   Browsing, Cart, Login at Checkout, Vodafone Cash
========================================================= */

"use strict";

// ---------------------------------------------------------
// 1. Supabase setup
// ---------------------------------------------------------

const supabaseUrl = "https://ueuxdzbawxmxvymgoile.supabase.co";

const supabaseKey = "sb_publishable_VnPCoJMmFNYcyHzi_hts-w_vF0gQCxV";

if (!window.supabase || typeof window.supabase.createClient !== "function") {
    console.error("Supabase library was not loaded before script.js.");
    alert("تعذر الاتصال بقاعدة البيانات. حدّث الصفحة وحاول مرة أخرى.");
    throw new Error("Supabase library is not loaded.");
}

const supabaseClient = window.supabase.createClient(
    supabaseUrl,
    supabaseKey
);

const STORAGE_BUCKET = "cake-reference-images-v2";
const CART_STORAGE_KEY = "betaam_saadah_cart_v1";
const PENDING_CHECKOUT_KEY = "betaam_saadah_pending_checkout_v1";

// ---------------------------------------------------------
// 2. DOM elements
// ---------------------------------------------------------

const productsEl = document.getElementById("products");
const cartCount = document.getElementById("cart-count");
const cartItems = document.getElementById("cart-items");
const cartTotal = document.getElementById("cart-total");

const panel = document.getElementById("cart-panel");
const backdrop = document.getElementById("cart-backdrop");

const openCartButton = document.getElementById("open-cart");
const closeCartButton = document.getElementById("close-cart");
const checkoutButton = document.getElementById("checkout");

const checkoutDetails = document.getElementById("checkoutDetails");

const customerNameInput = document.getElementById("customerName");
const customerPhoneInput = document.getElementById("customerPhone");
const customerAddressInput = document.getElementById("customerAddress");
const orderNotesInput = document.getElementById("orderNotes");
const categoryFilters = document.getElementById("categoryFilters");
let activeCategory = "all";

if (customerPhoneInput) {
    customerPhoneInput.addEventListener("input", function() {
        this.value = this.value.replace(/[^0-9]/g, "").slice(0, 11);
    });
}

const cakeReferenceInput = document.getElementById("cakeReferenceImage");
const cakeImagePreview = document.getElementById("cakeImagePreview");
const removeCakeImageButton = document.getElementById("removeCakeImage");

const receiptInput = document.getElementById("paymentReceiptImage");
const receiptPreview = document.getElementById("paymentReceiptPreview");
const removeReceiptButton = document.getElementById("removePaymentReceipt");

// ---------------------------------------------------------
// 3. Helpers
// ---------------------------------------------------------

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

function safeImageURL(value) {
    if (!value || typeof value !== "string") return "";

    try {
        const url = new URL(value, window.location.href);

        if (url.protocol === "https:" || url.protocol === "http:") {
            return url.href;
        }
    } catch (error) {
        return "";
    }

    return "";
}

function saveCart() {
    try {
        localStorage.setItem(
            CART_STORAGE_KEY,
            JSON.stringify(cart)
        );
    } catch (error) {
        console.warn("Could not save the cart:", error);
    }
}

function readSavedCart() {
    try {
        const saved = JSON.parse(
            localStorage.getItem(CART_STORAGE_KEY) || "[]"
        );

        if (!Array.isArray(saved)) return [];

        return saved
            .filter(item =>
                item &&
                item.id !== undefined &&
                typeof item.name === "string" &&
                Number.isFinite(Number(item.price)) &&
                Number(item.price) >= 0 &&
                Number.isFinite(Number(item.qty)) &&
                Number(item.qty) > 0
            )
            .map(item => ({
                id: item.id,
                name: item.name,
                desc: String(item.desc || ""),
                price: Number(item.price),
                emoji: String(item.emoji || "🍰"),
                image: String(item.image || ""),
                qty: Math.min(99, Math.floor(Number(item.qty)))
            }));

    } catch (error) {
        console.warn("Could not restore the cart:", error);
        return [];
    }
}

function setImagePreview(file, previewElement, removeButton) {

    if (!file || !previewElement || !removeButton) return;

    const allowedTypes = [
        "image/jpeg",
        "image/png",
        "image/webp"
    ];

    const maxSize = 5 * 1024 * 1024;

    if (!allowedTypes.includes(file.type)) {
        alert("مسموح فقط بصور JPG وPNG وWEBP.");
        return false;
    }

    if (file.size > maxSize) {
        alert("حجم الصورة يجب ألا يتجاوز 5 ميجابايت.");
        return false;
    }

    const reader = new FileReader();

    reader.onload = function(event) {
        previewElement.src = event.target.result;
        previewElement.style.display = "block";
        removeButton.style.display = "inline-block";
    };

    reader.onerror = function() {
        alert("تعذر قراءة الصورة. جرّب صورة أخرى.");
    };

    reader.readAsDataURL(file);

    return true;
}

function clearImageInput(input, preview, removeButton) {

    if (input) input.value = "";

    if (preview) {
        preview.src = "";
        preview.style.display = "none";
    }

    if (removeButton) {
        removeButton.style.display = "none";
    }
}

function toggleCart(show) {

    if (!panel || !backdrop) return;

    panel.classList.toggle("open", Boolean(show));
    backdrop.classList.toggle("show", Boolean(show));
}

function showCheckoutDetails() {

    if (!checkoutDetails || !checkoutButton) return;

    checkoutDetails.style.display = "block";
    checkoutButton.textContent = "إرسال الطلب";

    toggleCart(true);

    checkoutDetails.scrollIntoView({
        behavior: "smooth",
        block: "nearest"
    });
}

// ---------------------------------------------------------
// 4. Products and cart
// ---------------------------------------------------------

let products = [
    {
        id: 1,
        name: "تشيز كيك بالفراولة",
        desc: "طبقة كريمية مع صوص الفراولة",
        price: 95,
        emoji: "🍓",
        image: ""
    },
    {
        id: 2,
        name: "كيكة شوكولاتة",
        desc: "شوكولاتة غنية بطبقات طرية",
        price: 140,
        emoji: "🍫",
        image: ""
    },
    {
        id: 3,
        name: "دونات ملونة",
        desc: "دونات هشة بتغطية لذيذة",
        price: 45,
        emoji: "🍩",
        image: ""
    },
    {
        id: 4,
        name: "كب كيك",
        desc: "قطع صغيرة مناسبة لكل وقت",
        price: 55,
        emoji: "🧁",
        image: ""
    },
    {
        id: 5,
        name: "بوكس حلويات",
        desc: "تشكيلة حلوة للمشاركة والهدايا",
        price: 180,
        emoji: "🎁",
        image: ""
    },
    {
        id: 6,
        name: "تارت فواكه",
        desc: "فواكه طازجة وكريمة ناعمة",
        price: 75,
        emoji: "🥧",
        image: ""
    }
];

const cart = readSavedCart();

function renderProducts() {

    if (!productsEl) return;

    const visibleProducts = activeCategory === "all"
        ? products
        : products.filter(product => (product.category || "كيك وتورت") === activeCategory);

    if (!visibleProducts.length) {
        productsEl.innerHTML = '<p class="empty-cart category-empty">لا توجد منتجات في هذا القسم حاليًا.</p>';
        return;
    }

    productsEl.innerHTML = visibleProducts.map(product => {

        const imageURL = safeImageURL(product.image);

        return `
            <article class="product-card">

                <div class="product-art">

                    ${imageURL
                        ? `
                            <img
                                src="${escapeHTML(imageURL)}"
                                alt="${escapeHTML(product.name)}"
                            >
                        `
                        : `
                            <span aria-hidden="true">
                                ${escapeHTML(product.emoji || "🍰")}
                            </span>
                        `
                    }

                </div>

                <div class="product-info">

                    <h3>${escapeHTML(product.name)}</h3>
                    <span class="product-category-tag">${escapeHTML(product.category || "حلويات")}</span>
                    <p>${escapeHTML(product.desc)}</p>

                    <div class="product-bottom">

                        <span class="price">
                            ${Number(product.price).toLocaleString("ar-EG")} جنيه
                        </span>

                        <button
                            class="add-button"
                            type="button"
                            data-action="add-to-cart"
                            data-id="${escapeHTML(product.id)}">

                            + أضف للسلة

                        </button>

                    </div>
                </div>

            </article>
        `;

    }).join("");
}

if (categoryFilters) {
    categoryFilters.addEventListener("click", function(event) {
        const button = event.target.closest("button[data-category]");
        if (!button) return;

        activeCategory = button.dataset.category || "all";
        categoryFilters.querySelectorAll("[data-category]").forEach(item => {
            item.classList.toggle("active", item === button);
        });
        renderProducts();
    });
}

function addToCart(id) {

    const product = products.find(
        item => String(item.id) === String(id)
    );

    if (!product) {
        alert("المنتج غير متاح حاليًا.");
        return;
    }

    const existing = cart.find(
        item => String(item.id) === String(id)
    );

    if (existing) {

        existing.qty += 1;

    } else {

        cart.push({
            id: product.id,
            name: product.name,
            desc: product.desc,
            price: Number(product.price),
            emoji: product.emoji || "🍰",
            image: product.image || "",
            qty: 1
        });
    }

    saveCart();
    renderCart();
}

function removeFromCart(id) {

    const index = cart.findIndex(
        item => String(item.id) === String(id)
    );

    if (index !== -1) {
        cart.splice(index, 1);
    }

    saveCart();
    renderCart();
}



function renderCart() {

    const count = cart.reduce(
        (sum, item) => sum + item.qty,
        0
    );

    const total = cart.reduce(
        (sum, item) => sum + Number(item.price) * item.qty,
        0
    );

    if (cartCount) {
        cartCount.textContent = count;
    }

    if (cartTotal) {
        cartTotal.textContent =
            total.toLocaleString("ar-EG") + " جنيه";
    }

    // تحديث مبلغ Vodafone Cash تلقائياً
    const paymentAmount =
        document.getElementById("vodafonePaymentAmount");

    if (paymentAmount) {
        paymentAmount.textContent =
            total.toLocaleString("ar-EG") + " جنيه";
    }

    if (cartItems) {

        if (cart.length === 0) {

            cartItems.innerHTML =
                '<p class="empty-cart">السلة لسه فاضية.. اختار حاجة حلوة 🍰</p>';

        } else {

            cartItems.innerHTML = cart.map(item => `
                <div class="cart-line">

                    <span>
                        ${escapeHTML(item.emoji)}
                        ${escapeHTML(item.name)} × ${item.qty}
                    </span>

                    <span>
                        ${(item.price * item.qty).toLocaleString("ar-EG")} ج.م

                        <button
                            type="button"
                            data-action="remove-from-cart"
                            data-id="${escapeHTML(item.id)}">
                            حذف
                        </button>
                    </span>

                </div>
            `).join("");
        }
    }

    saveCart();
}


// أزرار المنتجات والسلة

if (productsEl) {

    productsEl.addEventListener("click", function(event) {

        const button = event.target.closest(
            'button[data-action="add-to-cart"]'
        );

        if (button) {
            addToCart(button.dataset.id);
        }
    });
}

if (cartItems) {

    cartItems.addEventListener("click", function(event) {

        const button = event.target.closest(
            'button[data-action="remove-from-cart"]'
        );

        if (button) {
            removeFromCart(button.dataset.id);
        }
    });
}

// ---------------------------------------------------------
// 5. Cart open/close
// ---------------------------------------------------------

if (openCartButton) {
    openCartButton.addEventListener(
        "click",
        () => toggleCart(true)
    );
}

if (closeCartButton) {
    closeCartButton.addEventListener(
        "click",
        () => toggleCart(false)
    );
}

if (backdrop) {
    backdrop.addEventListener(
        "click",
        () => toggleCart(false)
    );
}

// ---------------------------------------------------------
// 6. Load products from Supabase
// ---------------------------------------------------------

async function loadProducts() {

    if (!productsEl) return;

    const { data, error } = await supabaseClient
        .from("products")
        .select("*");

    if (error) {

        console.error("Error loading products:", error);

        renderProducts();

        return;
    }

    if (!Array.isArray(data) || data.length === 0) {

        products = [];

        renderProducts();

        return;
    }

    products = data.map(product => ({
        id: product.id,
        name: product.Name,
        desc: product.description,
        price: Number(product.price),
        emoji: "🍰",
        image: product.image_url || "",
        category: product.category || "كيك وتورت"
    }));

    renderProducts();

    console.log("Products loaded:", products);
}

// ---------------------------------------------------------
// 7. Authentication gate at checkout
// ---------------------------------------------------------

async function getCurrentSession() {

    const { data, error } =
        await supabaseClient.auth.getSession();

    if (error) {

        console.error("Session error:", error);

        throw new Error(
            "تعذر التحقق من تسجيل الدخول. حاول مرة أخرى."
        );
    }

    return data.session;
}

function preserveCheckoutAndGoToLogin() {

    saveCart();

    try {

        localStorage.setItem(
            PENDING_CHECKOUT_KEY,
            "1"
        );

    } catch (error) {

        console.warn(
            "Could not save checkout state:",
            error
        );
    }

    alert(
        "سجل دخولك أو أنشئ حسابًا أولاً، وبعدها هنرجعك تكمل طلبك."
    );

    window.location.href =
        "account.html?returnTo=checkout";
}

// ---------------------------------------------------------
// 8. Upload order images
// ---------------------------------------------------------

function createOrderImagePath(userId, file, prefix) {

    const extensions = {
        "image/jpeg": "jpg",
        "image/png": "png",
        "image/webp": "webp"
    };

    const extension = extensions[file.type];

    const safeRandom =
        Math.random().toString(36).slice(2, 10);

    const fileName =
        `${prefix}-${Date.now()}-${safeRandom}.${extension}`;

    return `${userId}/${fileName}`;
}

async function uploadOrderImage(userId, file, prefix) {

    const filePath = createOrderImagePath(
        userId,
        file,
        prefix
    );

    const { data, error } = await supabaseClient.storage
        .from(STORAGE_BUCKET)
        .upload(filePath, file, {
            cacheControl: "3600",
            contentType: file.type,
            upsert: false
        });

    if (error) throw error;

    return data.path;
}

function validateImage(file, required) {

    const allowedTypes = [
        "image/jpeg",
        "image/png",
        "image/webp"
    ];

    const maxFileSize = 5 * 1024 * 1024;

    if (!file && required) {
        throw new Error(
            "من فضلك ارفع صورة إيصال Vodafone Cash."
        );
    }

    if (!file) return;

    if (!allowedTypes.includes(file.type)) {
        throw new Error(
            "مسموح فقط بصور JPG وPNG وWEBP."
        );
    }

    if (file.size > maxFileSize) {
        throw new Error(
            "حجم كل صورة يجب ألا يتجاوز 5 ميجابايت."
        );
    }
}

// ---------------------------------------------------------
// 9. Checkout
// ---------------------------------------------------------

let isSubmittingOrder = false;

if (checkoutButton) {

    checkoutButton.addEventListener("click", async function() {

        if (isSubmittingOrder) return;

        if (cart.length === 0) {

            alert(
                "السلة فاضية، اختار حلوى الأول 🍰"
            );

            return;
        }

        let session;

        try {

            session = await getCurrentSession();

        } catch (error) {

            alert(error.message);

            return;
        }

        // تسجيل الدخول مطلوب عند بدء إتمام الطلب فقط

        if (!session) {

            preserveCheckoutAndGoToLogin();

            return;
        }

        // أول ضغطة تفتح بيانات التوصيل والدفع

        if (
            checkoutDetails &&
            checkoutDetails.style.display === "none"
        ) {

            showCheckoutDetails();

            return;
        }

        const name =
            customerNameInput?.value.trim() || "";

        const phone =
            customerPhoneInput?.value.trim() || "";

        const address =
            customerAddressInput?.value.trim() || "";

        if (!name || !phone || !address) {

            alert(
                "اكتب الاسم ورقم التليفون والعنوان."
            );

            return;
        }

        if (!/^[0-9]{11}$/.test(phone)) {
            alert("رقم التليفون لازم يكون 11 رقمًا بالضبط ومن غير حروف.");
            customerPhoneInput?.focus();
            return;
        }

        const orderNotes = orderNotesInput?.value.trim() || "";

        const cakeFile =
            cakeReferenceInput?.files?.[0] || null;

        const receiptFile =
            receiptInput?.files?.[0] || null;

        try {

            validateImage(cakeFile, false);

            validateImage(receiptFile, true);

        } catch (error) {

            alert(error.message);

            return;
        }

        // حساب الإجمالي

        const total = cart.reduce(
            (sum, item) =>
                sum + Number(item.price) * item.qty,
            0
        );

        // تجهيز المنتجات

        const items = cart.map(item => ({
            id: item.id,
            name: item.name,
            price: Number(item.price),
            quantity: item.qty
        }));

        const originalButtonText =
            checkoutButton.textContent;

        checkoutButton.disabled = true;

        checkoutButton.textContent =
            "جاري إرسال الطلب...";

        isSubmittingOrder = true;

        let cakeImagePath = null;

        let paymentReceiptPath = null;

        const uploadedPaths = [];

        try {

            // صورة التورتة اختيارية

            if (cakeFile) {

                cakeImagePath = await uploadOrderImage(
                    session.user.id,
                    cakeFile,
                    "cake"
                );

                uploadedPaths.push(cakeImagePath);
            }

            // إيصال Vodafone Cash مطلوب

            paymentReceiptPath = await uploadOrderImage(
                session.user.id,
                receiptFile,
                "receipt"
            );

            uploadedPaths.push(paymentReceiptPath);

            // حفظ الطلب

            const { data: insertedOrder, error: orderError } =
                await supabaseClient
                    .from("orders")
                    .insert([{

                        customer_id: session.user.id,
                        customer_name: name,
                        phone: phone,
                        address: address,
                        notes: orderNotes,
                        items: items,
                        total: total,

                        cake_image_path: cakeImagePath,

                        payment_method: "vodafone_cash",
                        payment_status: "pending_review",
                        payment_receipt_path: paymentReceiptPath,

                        status: "بانتظار تأكيد الدفع"

                    }])
                    .select("id")
                    .single();

            if (orderError) {
                throw orderError;
            }

            // إفراغ السلة بعد نجاح الحفظ

            cart.length = 0;

            saveCart();

            renderCart();

            if (customerNameInput) {
                customerNameInput.value = "";
            }

            if (customerPhoneInput) {
                customerPhoneInput.value = "";
            }

            if (customerAddressInput) {
                customerAddressInput.value = "";
            }
            if (orderNotesInput) {
                orderNotesInput.value = "";
            }

            clearImageInput(
                cakeReferenceInput,
                cakeImagePreview,
                removeCakeImageButton
            );

            clearImageInput(
                receiptInput,
                receiptPreview,
                removeReceiptButton
            );

            if (checkoutDetails) {
                checkoutDetails.style.display = "none";
            }

            checkoutButton.textContent =
                "تأكيد الطلب";

            try {

                localStorage.removeItem(
                    PENDING_CHECKOUT_KEY
                );

            } catch (error) {

                console.warn(
                    "Could not clear checkout flag:",
                    error
                );
            }

            alert(
                `تم إرسال طلبك بنجاح ❤️\n` +
                `رقم الطلب: ${insertedOrder.id}\n` +
                `الطلب الآن بانتظار مراجعة الدفع.`
            );

            toggleCart(false);

        } catch (error) {

            console.error(
                "Order submission error:",
                error
            );

            // محاولة حذف الصور المرفوعة إذا فشل حفظ الطلب

            if (uploadedPaths.length > 0) {

                const { error: cleanupError } =
                    await supabaseClient.storage
                        .from(STORAGE_BUCKET)
                        .remove(uploadedPaths);

                if (cleanupError) {

                    console.warn(
                        "Uploaded image cleanup failed:",
                        cleanupError
                    );
                }
            }

            alert(
                "لم يتم إرسال الطلب.\n" +
                (error.message ||
                    "حدث خطأ غير متوقع. حاول مرة أخرى.")
            );

        } finally {

            checkoutButton.disabled = false;

            checkoutButton.textContent =
                checkoutDetails?.style.display === "none"
                    ? "تأكيد الطلب"
                    : "إرسال الطلب";

            isSubmittingOrder = false;
        }
    });
}

// ---------------------------------------------------------
// 10. Image previews
// ---------------------------------------------------------

if (
    cakeReferenceInput &&
    cakeImagePreview &&
    removeCakeImageButton
) {

    cakeReferenceInput.addEventListener(
        "change",
        function() {

            const file = this.files?.[0];

            if (!file) return;

            const valid = setImagePreview(
                file,
                cakeImagePreview,
                removeCakeImageButton
            );

            if (!valid) {
                this.value = "";
            }
        }
    );

    removeCakeImageButton.addEventListener(
        "click",
        function() {

            clearImageInput(
                cakeReferenceInput,
                cakeImagePreview,
                removeCakeImageButton
            );
        }
    );
}

// معاينة إيصال Vodafone Cash