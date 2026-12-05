
/* ==================================================
   بطعم سعادة - لوحة تحكم المدير
   Dashboard - Complete Version
================================================== */

(async function initDashboard() {

    // 1. الاتصال بقاعدة البيانات

    const supabaseUrl =
        "https://ueuxdzbawxmxvymgoile.supabase.co";

    const supabaseKey =
        "sb_publishable_VnPCoJMmFNYcyHzi_hts-w_vF0gQCxV";

    const BUCKET_NAME = "cake-reference-images-v2";

    const $ = id => document.getElementById(id);

    const loginScreen = $("loginScreen");
    const loginForm = $("loginForm");
    const adminPanel = $("adminPanel");
    const message = $("message");
    const adminProducts = $("adminProducts");
    const adminOrders = $("adminOrders");

    if (!window.supabase || !window.supabase.createClient) {
        if (message) {
            message.textContent = "تعذر تحميل Supabase.";
        }
        console.error("Supabase library not loaded.");
        return;
    }

    const supabaseClient = window.supabase.createClient(
        supabaseUrl,
        supabaseKey
    );

    if (
        !loginScreen ||
        !loginForm ||
        !adminPanel ||
        !message ||
        !adminProducts ||
        !adminOrders
    ) {
        console.error("Admin HTML elements are missing.");
        return;
    }

    // 2. أدوات مساعدة

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[char]);
    }

    function formatMoney(value) {
        const amount = Number(value);

        return (
            Number.isFinite(amount) ? amount : 0
        ).toLocaleString("ar-EG", {
            maximumFractionDigits: 2
        }) + " جنيه";
    }

    function safeImageURL(value) {
        try {
            const url = new URL(value);

            if (
                url.protocol === "https:" ||
                url.protocol === "http:"
            ) {
                return url.href;
            }
        } catch (error) {
            return "";
        }

        return "";
    }

    // 3. التحقق من صلاحية المدير

    async function checkAdmin(userId) {

        const { data, error } = await supabaseClient
            .from("admin_users")
            .select("user_id")
            .eq("user_id", userId)
            .maybeSingle();

        if (error) {
            console.error("Admin verification error:", error);
            return false;
        }

        return Boolean(data);
    }

    // 4. فتح لوحة التحكم

    async function openAdminPanel() {

        loginScreen.style.display = "none";
        adminPanel.style.display = "block";

        message.textContent =
            "أهلاً بك في لوحة تحكم بطعم سعادة ❤️";

        await Promise.all([
            loadAdminStats(),
            loadAdminProducts(),
            loadAdminOrders()
        ]);
    }

   
    // 5. تسجيل دخول المدير باستخدام Google

    const googleAdminLogin = $("googleAdminLogin");

    if (googleAdminLogin) {
        googleAdminLogin.addEventListener("click", async function() {

            message.textContent = "جاري فتح Google...";

            googleAdminLogin.disabled = true;

            try {
                const { data, error } =
                    await supabaseClient.auth.signInWithOAuth({
                        provider: "google",
                        options: {
                            redirectTo:
                                window.location.origin + "/dashboard.html",
                            skipBrowserRedirect: true
                        }
                    });

                if (error) {
                    throw error;
                }

                if (!data || !data.url) {
                    throw new Error(
                        "لم يصل رابط تسجيل الدخول من Google."
                    );
                }

                window.location.assign(data.url);

            } catch (error) {
                message.textContent =
                    "تعذر تسجيل الدخول: " + error.message;

                console.error("Google Login Error:", error);

                googleAdminLogin.disabled = false;
            }
        });
    }



    loginForm.addEventListener("submit", async function(event) {

        event.preventDefault();

        const email = $("email").value.trim();
        const password = $("password").value;

        const button = loginForm.querySelector(
            'button[type="submit"]'
        );

        if (button) {
            button.disabled = true;
            button.textContent = "جاري تسجيل الدخول...";
        }

        message.textContent = "";

        try {

            const { data, error } =
                await supabaseClient.auth.signInWithPassword({
                    email: email,
                    password: password
                });

            if (error) {
                message.textContent =
                    "بيانات الدخول غير صحيحة.";

                console.error(error);
                return;
            }

            const authorized = await checkAdmin(data.user.id);

            if (!authorized) {

                await supabaseClient.auth.signOut();

                message.textContent =
                    "هذا الحساب غير مصرح له بدخول لوحة التحكم.";

                return;
            }

            await openAdminPanel();

        } catch (error) {

            message.textContent =
                "حدث خطأ أثناء تسجيل الدخول.";

            console.error(error);

        } finally {

            if (button) {
                button.disabled = false;
                button.textContent = "تسجيل الدخول";
            }
        }
    });

    // 6. استعادة جلسة المدير

    async function restoreAdminSession() {

        try {

            const { data, error } =
                await supabaseClient.auth.getUser();

            if (error || !data.user) return;

            const authorized = await checkAdmin(data.user.id);

            if (authorized) {
                await openAdminPanel();
            } else {
                await supabaseClient.auth.signOut();
            }

        } catch (error) {
            console.error("Session error:", error);
        }
    }

    // 7. إحصائيات المتجر

    async function loadAdminStats() {

        const { data: orders, error } = await supabaseClient
            .from("orders")
            .select("total, status, created_at");

        if (error) {
            console.error("Statistics error:", error);
            return;
        }

        const allOrders = orders || [];

        const orderCount = allOrders.length;

        const totalSales = allOrders.reduce((sum, order) => {
            const amount = Number(order.total);

            return sum + (
                Number.isFinite(amount) ? amount : 0
            );
        }, 0);

        const newOrders = allOrders.filter(order =>
            String(order.status || "جديد").trim() === "جديد"
        ).length;

        const now = new Date();

        const currentStart = new Date(
            now.getFullYear(),
            now.getMonth(),
            1
        );

        const nextStart = new Date(
            now.getFullYear(),
            now.getMonth() + 1,
            1
        );

        const previousStart = new Date(
            now.getFullYear(),
            now.getMonth() - 1,
            1
        );

        function monthlySales(start, end) {

            return allOrders
                .filter(order => {
                    const date = new Date(order.created_at);

                    return !isNaN(date.getTime()) &&
                        date >= start &&
                        date < end;
                })
                .reduce((sum, order) => {
                    const amount = Number(order.total);

                    return sum + (
                        Number.isFinite(amount) ? amount : 0
                    );
                }, 0);
        }

        const currentSales =
            monthlySales(currentStart, nextStart);

        const previousSales =
            monthlySales(previousStart, currentStart);

        let growth = "0%";

        if (previousSales > 0) {

            const percentage =
                ((currentSales - previousSales) /
                    previousSales) * 100;

            growth =
                (percentage > 0 ? "+" : "") +
                percentage.toFixed(1) + "%";

        } else if (currentSales > 0) {

            growth = "بداية النشاط";
        }

        if ($("statsOrderCount")) {
            $("statsOrderCount").textContent =
                orderCount.toLocaleString("ar-EG");
        }

        if ($("statsTotalSales")) {
            $("statsTotalSales").textContent =
                formatMoney(totalSales);
        }

        if ($("statsSalesGrowth")) {
            $("statsSalesGrowth").textContent = growth;
        }

        if ($("statsNewOrders")) {
            $("statsNewOrders").textContent =
                newOrders.toLocaleString("ar-EG");
        }
    }

    // 8. عرض المنتجات

    async function loadAdminProducts() {

        adminProducts.textContent =
            "جاري تحميل المنتجات...";

        const { data, error } = await supabaseClient
            .from("products")
            .select("*");

        if (error) {

            adminProducts.textContent =
                "حصل خطأ أثناء تحميل المنتجات.";

            console.error(error);
            return;
        }

        if (!data || data.length === 0) {

            adminProducts.textContent =
                "لا توجد منتجات حالياً.";

            return;
        }

        adminProducts.innerHTML = data.map(product => {

            const imageURL = safeImageURL(product.image_url);

            return `
                <article class="admin-product">

                    ${imageURL ? `
                        <img
                            src="${escapeHTML(imageURL)}"
                            alt="${escapeHTML(product.Name)}"
                            style="
                                width:100px;
                                height:90px;
                                object-fit:cover;
                                border-radius:12px;
                            "
                        >
                    ` : ""}

                    <h3>${escapeHTML(product.Name)}</h3>

                    <p>${escapeHTML(product.description)}</p>
                    <p>القسم: <strong>${escapeHTML(product.category || "غير محدد")}</strong></p>

                    <p>
                        السعر:
                        ${formatMoney(product.price)}
                    </p>

                    <button
                        type="button"
                        data-action="edit"
                        data-id="${escapeHTML(product.id)}">
                        تعديل
                    </button>

                    <button
                        type="button"
                        data-action="delete"
                        data-id="${escapeHTML(product.id)}">
                        حذف
                    </button>

                </article>
            `;
        }).join("");
    }

    // 9. التحكم في أزرار المنتجات

    adminProducts.addEventListener("click", function(event) {

        const button = event.target.closest(
            "button[data-action]"
        );

        if (!button) return;

        const id = button.dataset.id;

        if (button.dataset.action === "edit") {
            editProduct(id);
        }

        if (button.dataset.action === "delete") {
            deleteProduct(id);
        }
    });

    // 10. إضافة منتج

    const addProductButton = $("addProduct");

    if (addProductButton) {

        addProductButton.addEventListener("click", async function() {

            const name = $("productName").value.trim();

            const description =
                $("productDescription").value.trim();

            const price = Number($("productPrice").value);
            const category = $("productCategory").value;

            const image = $("productImage").value.trim();

            if (
                !name ||
                !description ||
                !Number.isFinite(price) ||
                price <= 0
            ) {
                alert("اكتب اسم المنتج والوصف والسعر بشكل صحيح");
                return;
            }

            addProductButton.disabled = true;

            try {

                const { error } = await supabaseClient
                    .from("products")
                    .insert([{
                        Name: name,
                        description: description,
                        price: price,
                        category: category,
                        image_url: image
                    }]);

                if (error) {

                    alert("حصل خطأ أثناء إضافة المنتج");
                    console.error(error);
                    return;
                }

                alert("تمت إضافة المنتج بنجاح!");

                $("productName").value = "";
                $("productDescription").value = "";
                $("productPrice").value = "";
                $("productCategory").value = "كيك وتورت";
                $("productImage").value = "";

                await loadAdminProducts();

            } finally {
                addProductButton.disabled = false;
            }
        });
    }

    // 11. حذف منتج

    async function deleteProduct(id) {

        if (!confirm("هل أنت متأكد من حذف المنتج؟")) {
            return;
        }

        const { error } = await supabaseClient
            .from("products")
            .delete()
            .eq("id", id);

        if (error) {

            alert("حصل خطأ أثناء الحذف");
            console.error(error);
            return;
        }

        alert("تم حذف المنتج بنجاح");

        await loadAdminProducts();
    }

    // 12. تعديل منتج

    async function editProduct(id) {

        const { data: product, error: loadError } =
            await supabaseClient
                .from("products")
                .select("*")
                .eq("id", id)
                .single();

        if (loadError || !product) {

            alert("مش قادرين نجيب بيانات المنتج");
            console.error(loadError);
            return;
        }

        const name = prompt(
            "اسم المنتج:",
            product.Name
        );

        if (name === null) return;

        const description = prompt(
            "وصف المنتج:",
            product.description
        );

        if (description === null) return;

        const priceText = prompt(
            "السعر:",
            product.price
        );

        if (priceText === null) return;

        const image = prompt(
            "رابط صورة المنتج:",
            product.image_url || ""
        );

        if (image === null) return;

        const categoryOptions = ["كيك وتورت", "شوكولاتة", "كب كيك", "بسكويت", "دونات", "بوكسات هدايا"];
        const category = prompt(
            "القسم (كيك وتورت / شوكولاتة / كب كيك / بسكويت / دونات / بوكسات هدايا):",
            product.category || "كيك وتورت"
        );

        if (category === null) return;
        if (!categoryOptions.includes(category.trim())) {
            alert("اختار قسمًا من الأقسام المحددة بالضبط.");
            return;
        }

        const price = Number(priceText);

        if (
            !name.trim() ||
            !description.trim() ||
            !Number.isFinite(price) ||
            price <= 0
        ) {
            alert("راجع الاسم والوصف والسعر");
            return;
        }

        const { error } = await supabaseClient
            .from("products")
            .update({
                Name: name.trim(),
                description: description.trim(),
                price: price,
                category: category.trim(),
                image_url: image.trim()
            })
            .eq("id", id);

        if (error) {

            alert("حصل خطأ أثناء التعديل");
            console.error(error);
            return;
        }

        alert("تم تعديل المنتج بنجاح");

        await loadAdminProducts();
    }

    // 13. عرض طلبات العملاء

  
async function loadAdminOrders() {

    adminOrders.textContent = "جاري تحميل الطلبات...";

    const { data: orders, error } = await supabaseClient
        .from("orders")
        .select("*")
        .order("created_at", { ascending: false });

    if (error) {
        adminOrders.textContent = "حصل خطأ أثناء تحميل الطلبات.";
        console.error(error);
        return;
    }

    if (!orders || orders.length === 0) {
        adminOrders.textContent = "لا توجد طلبات حتى الآن.";
        return;
    }

    const orderStatuses = [
        "جديد",
        "بانتظار تأكيد الدفع",
        "تم تأكيد الدفع",
        "قيد التجهيز",
        "خرج للتوصيل",
        "تم التوصيل",
        "ملغي"
    ];

    const orderCards = await Promise.all(
        orders.map(async order => {

            const items = Array.isArray(order.items)
                ? order.items.map(item =>
                    `${escapeHTML(item.name)} × ${Number(item.quantity)}`
                ).join("، ")
                : "تفاصيل المنتجات غير متاحة";

            // صورة التورتة
            async function getPrivateImage(path, label) {
                if (!path) {
                    return `<p>لا توجد ${label} مرفقة.</p>`;
                }

                const { data, error } = await supabaseClient.storage
                    .from(BUCKET_NAME)
                    .createSignedUrl(path, 3600);

                if (error || !data?.signedUrl) {
                    console.error("Image display error:", error);
                    return `<p>تعذر عرض ${label}.</p>`;
                }

                const url = escapeHTML(data.signedUrl);

                return `
                    <a href="${url}" target="_blank" rel="noopener">
                        <img
                            src="${url}"
                            alt="${escapeHTML(label)}"
                            style="
                                width:180px;
                                max-height:180px;
                                object-fit:contain;
                                border-radius:12px;
                                display:block;
                                margin:10px 0;
                            "
                        >
                        عرض الصورة بالحجم الكامل
                    </a>
                `;
            }

            const cakeImageHTML = await getPrivateImage(
                order.cake_image_path,
                "صورة التورتة"
            );

            const receiptImageHTML = await getPrivateImage(
                order.payment_receipt_path,
                "إيصال التحويل"
            );

            const currentStatus = String(order.status || "جديد");

            const statuses = orderStatuses.includes(currentStatus)
                ? orderStatuses
                : [currentStatus, ...orderStatuses];

            const statusOptions = statuses.map(status => `
                <option
                    value="${escapeHTML(status)}"
                    ${status === currentStatus ? "selected" : ""}>
                    ${escapeHTML(status)}
                </option>
            `).join("");

            const paymentStatus =
                order.payment_status === "pending_review"
                    ? "بانتظار مراجعة الإيصال"
                    : order.payment_status === "paid"
                        ? "تم تأكيد الدفع"
                        : escapeHTML(order.payment_status || "غير محدد");

            const orderDate = order.created_at
                ? new Date(order.created_at).toLocaleString("ar-EG")
                : "غير متوفر";

            return `
                <article class="customer-order">

                    <h3>طلب رقم: ${escapeHTML(order.id)}</h3>

                    <p><strong>العميل:</strong>
                        ${escapeHTML(order.customer_name)}</p>

                    <p><strong>الهاتف:</strong>
                        ${escapeHTML(order.phone)}</p>

                    <p><strong>العنوان:</strong>
                        ${escapeHTML(order.address)}</p>

                    <p><strong>المنتجات:</strong> ${items}</p>

                    <p><strong>الإجمالي:</strong>
                        ${formatMoney(order.total)}</p>

                    <p><strong>حالة الطلب:</strong>
                        ${escapeHTML(currentStatus)}</p>

                    <p><strong>طريقة الدفع:</strong>
                        Vodafone Cash</p>

                    <p><strong>حالة الدفع:</strong>
                        ${paymentStatus}</p>

                    <p><strong>تاريخ الطلب:</strong>
                        ${escapeHTML(orderDate)}</p>

                    <h4>صورة التورتة المطلوبة 🎂</h4>
                    ${cakeImageHTML}

                    <h4>إيصال Vodafone Cash 💳</h4>
                    ${order.payment_status === "pending_review" ? `
    <button
        type="button"
        class="save-order-status"
        data-action="confirm-payment"
        data-id="${escapeHTML(order.id)}">
        تأكيد استلام التحويل ✓
    </button>
` : order.payment_status === "paid" ? `
    <p>✅ تم تأكيد استلام التحويل</p>
` : ""}
                    ${receiptImageHTML}

                    <div class="order-status-controls">
                        <label>تغيير حالة الطلب:</label>

                        <select class="order-status-select">
                            ${statusOptions}
                        </select>

                        <button
                            type="button"
                            class="save-order-status"
                            data-action="save-status"
                            data-id="${escapeHTML(order.id)}">
                            حفظ الحالة
                        </button>
                    </div>

                </article>
            `;
        })
    );

    adminOrders.innerHTML = orderCards.join("");
}


    // 14. تغيير حالة الطلب - المدير فقط

    adminOrders.addEventListener("click", async function(event) {

        const button = event.target.closest(
            'button[data-action="save-status"]'
        );

        if (!button) return;

        const orderId = button.dataset.id;

        const card = button.closest(".customer-order");

        const select =
            card?.querySelector(".order-status-select");

        if (!select || !orderId) return;

        const allowedStatuses = [
            "جديد",
            "بانتظار تأكيد الدفع",
            "تم تأكيد الدفع",
            "قيد التجهيز",
            "خرج للتوصيل",
            "تم التوصيل",
            "ملغي"
        ];

        const newStatus = select.value;

        if (!allowedStatuses.includes(newStatus)) {
            alert("حالة الطلب غير صحيحة.");
            return;
        }

        if (!confirm("تأكيد تغيير حالة الطلب إلى: " + newStatus + "؟")) {
            return;
        }

        button.disabled = true;
        button.textContent = "جاري الحفظ...";

        try {

            // التأكد مرة أخرى من صلاحية المدير
            const { data: userData, error: userError } =
                await supabaseClient.auth.getUser();

            if (userError || !userData.user) {
                throw new Error("يجب تسجيل دخول المدير أولاً.");
            }

            const authorized =
                await checkAdmin(userData.user.id);

            if (!authorized) {
                throw new Error("غير مصرح بتغيير حالة الطلب.");
            }

            const { error } = await supabaseClient
                .from("orders")
                .update({
                    status: newStatus
                })
                .eq("id", orderId);

            if (error) {
                throw error;
            }

            alert("تم تغيير حالة الطلب بنجاح ❤️");

            await Promise.all([
                loadAdminOrders(),
                loadAdminStats()
            ]);

        } catch (error) {

            alert("لم يتم حفظ الحالة: " + error.message);
            console.error("Status update error:", error);

        } finally {

            button.disabled = false;
            button.textContent = "حفظ الحالة";
        }
    });
 
// تأكيد استلام تحويل Vodafone Cash - للمدير فقط

adminOrders.addEventListener("click", async function(event) {

    const button = event.target.closest(
        'button[data-action="confirm-payment"]'
    );

    if (!button) return;

    const orderId = button.dataset.id;

    if (!orderId) return;

    const confirmed = confirm(
        "هل تأكدت من وصول مبلغ التحويل إلى محفظتك؟"
    );

    if (!confirmed) return;

    button.disabled = true;
    button.textContent = "جاري التأكيد...";

    try {

        // التحقق من حساب المدير
        const { data: userData, error: userError } =
            await supabaseClient.auth.getUser();

        if (userError || !userData.user) {
            throw new Error("سجل دخول المدير أولاً.");
        }

        const authorized = await checkAdmin(userData.user.id);

        if (!authorized) {
            throw new Error("غير مصرح لك بتأكيد الدفع.");
        }

        // تحديث الدفع والطلب معاً
        const { data, error } = await supabaseClient
            .from("orders")
            .update({
                payment_status: "paid",
                status: "تم تأكيد الدفع"
            })
            .eq("id", orderId)
            .eq("payment_status", "pending_review")
            .select("id")
            .maybeSingle();

        if (error) {
            throw error;
        }

        if (!data) {
            throw new Error(
                "لم يتم تحديث الطلب. ربما تم تأكيده من قبل."
            );
        }

        alert("تم تأكيد استلام التحويل بنجاح ❤️");

        await Promise.all([
            loadAdminOrders(),
            loadAdminStats()
        ]);

    } catch (error) {

        alert("تعذر تأكيد الدفع: " + error.message);
        console.error("Payment confirmation error:", error);

        button.disabled = false;
        button.textContent = "تأكيد استلام التحويل ✓";
    }
});


    // 15. تسجيل الخروج

    const logoutButton = $("logoutButton");

    if (logoutButton) {

        logoutButton.addEventListener("click", async function() {
