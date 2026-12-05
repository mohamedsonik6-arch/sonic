
/* =========================================================
   بطعم سعادة - حساب العميل
   Login / Signup / Google / Customer Orders / Checkout
========================================================= */

(async function initAccountPage() {

    // 1. الاتصال بـ Supabase

    const supabaseUrl =
        "https://ueuxdzbawxmxvymgoile.supabase.co";

    const supabaseKey =
        "sb_publishable_VnPCoJMmFNYcyHzi_hts-w_vF0gQCxV";

    if (!window.supabase || !window.supabase.createClient) {
        console.error("Supabase library not loaded.");

        const msg = document.getElementById("accountMessage");

        if (msg) {
            msg.textContent = "تعذر الاتصال بقاعدة البيانات.";
        }

        return;
    }

    const supabaseClient = window.supabase.createClient(
        supabaseUrl,
        supabaseKey
    );

    // لازم يكون نفس المفتاح الموجود في script.js
    const PENDING_CHECKOUT_KEY =
        "betaam_saadah_pending_checkout_v1";

    // 2. عناصر الصفحة

    const loginForm = document.getElementById("loginForm");
    const signupForm = document.getElementById("signupForm");

    const accountMessage =
        document.getElementById("accountMessage");

    const myOrders =
        document.getElementById("myOrders");

    const ordersList =
        document.getElementById("ordersList");

    const cakeAnimation =
        document.getElementById("cakeAnimation");

    const tabs =
        document.querySelector(".account-tabs");

    const showLoginButton =
        document.getElementById("showLogin");

    const showSignupButton =
        document.getElementById("showSignup");

    const googleLoginButton =
        document.getElementById("googleLoginButton");

    if (!loginForm || !signupForm || !accountMessage) {
        console.error("Account HTML elements are missing.");
        return;
    }

    // 3. أدوات مساعدة

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[char]);
    }

    // هل العميل جاء من صفحة إتمام الطلب؟
    function isCheckoutPending() {

        const params = new URLSearchParams(
            window.location.search
        );

        let savedFlag = false;

        try {
            savedFlag =
                localStorage.getItem(PENDING_CHECKOUT_KEY) === "1";
        } catch (error) {
            console.warn(error);
        }

        return (
            savedFlag ||
            params.get("returnTo") === "checkout"
        );
    }

    function isTrackingPending() {
        return new URLSearchParams(window.location.search).get("returnTo") === "tracking";
    }

    function redirectToTracking() {
        const target = new URL("tracking.html", window.location.href);
        window.location.replace(target.href);
    }

    // الرجوع إلى الموقع لإكمال الطلب
    function redirectToCheckout() {

        const target = new URL(
            "index.html?checkout=1",
            window.location.href
        );

        window.location.replace(target.href);
    }

    // عرض الحساب بعد تسجيل الدخول العادي
    function showSignedInAccount() {

        loginForm.style.display = "none";
        signupForm.style.display = "none";

        if (tabs) {
            tabs.style.display = "none";
        }

        accountMessage.textContent =
            "تم تسجيل الدخول بنجاح! ❤️";

        if (myOrders) {
            myOrders.style.display = "block";
        }

        if (cakeAnimation) {
            cakeAnimation.classList.add("show");
        }
    }

    // بعد نجاح تسجيل الدخول
    async function finishAuthentication() {

        if (isTrackingPending()) {
            redirectToTracking();
            return;
        }

        if (isCheckoutPending()) {

            redirectToCheckout();

            return;
        }

        showSignedInAccount();

        await loadMyOrders();
    }

    // 4. التبديل بين تسجيل الدخول وإنشاء الحساب

    if (showLoginButton) {

        showLoginButton.addEventListener("click", function() {

            loginForm.style.display = "block";
            signupForm.style.display = "none";

            accountMessage.textContent = "";
        });
    }

    if (showSignupButton) {

        showSignupButton.addEventListener("click", function() {

            loginForm.style.display = "none";
            signupForm.style.display = "block";

            accountMessage.textContent = "";
        });
    }

    // 5. تسجيل دخول العميل

    loginForm.addEventListener("submit", async function(event) {

        event.preventDefault();

        const email =
            document.getElementById("loginEmail").value.trim();

        const password =
            document.getElementById("loginPassword").value;

        const submitButton =
            loginForm.querySelector('button[type="submit"]');

        if (!email || !password) {

            accountMessage.textContent =
                "اكتب البريد الإلكتروني وكلمة المرور.";

            return;
        }

        if (submitButton) {
            submitButton.disabled = true;
            submitButton.textContent = "جاري تسجيل الدخول...";
        }

        accountMessage.textContent = "";

        try {

            const { error } =
                await supabaseClient.auth.signInWithPassword({
                    email: email,
                    password: password
                });

            if (error) {

                accountMessage.textContent =
                    "تأكد من البريد الإلكتروني وكلمة المرور.";

                console.error("Login error:", error);

                return;
            }

            await finishAuthentication();

        } catch (error) {

            accountMessage.textContent =
                "حصل خطأ أثناء تسجيل الدخول.";

            console.error(error);

        } finally {

            if (submitButton) {
                submitButton.disabled = false;
                submitButton.textContent = "تسجيل الدخول";
            }
        }
    });

    // 6. إنشاء حساب جديد

    signupForm.addEventListener("submit", async function(event) {

        event.preventDefault();

        const name =
            document.getElementById("signupName").value.trim();

        const email =
            document.getElementById("signupEmail").value.trim();

        const password =
            document.getElementById("signupPassword").value;

        const submitButton =
            signupForm.querySelector('button[type="submit"]');

        if (!name || !email || !password) {

            accountMessage.textContent =
                "اكتب الاسم والبريد الإلكتروني وكلمة المرور.";

            return;
        }

        if (password.length < 6) {

            accountMessage.textContent =
                "كلمة المرور يجب ألا تقل عن 6 أحرف.";

            return;
        }

        if (submitButton) {
            submitButton.disabled = true;
            submitButton.textContent = "جاري إنشاء الحساب...";
        }

        accountMessage.textContent = "";

        try {

            const { data, error } =
                await supabaseClient.auth.signUp({

                    email: email,

                    password: password,

                    options: {
                        data: {
                            full_name: name
                        }
                    }
                });

            if (error) {

                accountMessage.textContent = error.message;

                console.error("Signup error:", error);

                return;
            }

            if (data.session) {

                await finishAuthentication();

            } else {

                accountMessage.textContent =
                    "تم إنشاء الحساب! راجع بريدك الإلكتروني لتأكيد الحساب، وبعدها سجل الدخول لإكمال طلبك.";

            }

        } catch (error) {

            accountMessage.textContent =
                "حصل خطأ أثناء إنشاء الحساب.";

            console.error(error);

        } finally {

            if (submitButton) {
                submitButton.disabled = false;
                submitButton.textContent = "إنشاء الحساب";
            }
        }
    });

    // 7. عرض طلبات العميل

    async function loadMyOrders() {

        if (!ordersList) return;

        ordersList.textContent = "جاري تحميل طلباتك...";

        const { data: userData, error: userError } =
            await supabaseClient.auth.getUser();

        if (userError || !userData.user) {

            ordersList.textContent =
                "سجل دخولك لعرض طلباتك.";

            return;
        }

        const { data, error } = await supabaseClient
            .from("orders")
            .select(`
                id,
                items,
                total,
                status,
                payment_status,
                created_at
            `)
            .eq("customer_id", userData.user.id)
            .order("created_at", { ascending: false });

        if (error) {

            ordersList.textContent =
                "حصل خطأ أثناء تحميل الطلبات.";

            console.error(error);

            return;
        }

        if (!data || data.length === 0) {

            ordersList.textContent =
                "لسه معندكش طلبات.";

            return;
        }

        ordersList.innerHTML = data.map(order => {

            const items = Array.isArray(order.items)
                ? order.items.map(item =>
                    `${escapeHTML(item.name)} × ${Number(item.quantity)}`
                ).join("، ")
                : "تفاصيل المنتجات غير متاحة";

            const paymentLabel =
                order.payment_status === "paid"
                    ? "تم تأكيد الدفع"
                    : order.payment_status === "pending_review"
                        ? "بانتظار مراجعة الدفع"
                        : "غير محدد";

            const orderDate = order.created_at
                ? new Date(order.created_at).toLocaleString("ar-EG")
                : "غير متوفر";

            return `
                <article class="customer-order">

                    <h3>
                        طلب رقم:
                        ${escapeHTML(String(order.id).slice(0, 8))}
                    </h3>

                    <p>
                        المنتجات: ${items}
                    </p>

                    <p>
                        الإجمالي:
                        ${Number(order.total).toLocaleString("ar-EG")}
                        جنيه
                    </p>

                    <p>
                        حالة الطلب:
                        <strong>
                            ${escapeHTML(order.status || "جديد")}
                        </strong>
                    </p>

                    <p>
                        حالة الدفع:
                        <strong>
                            ${escapeHTML(paymentLabel)}
                        </strong>
                    </p>

                    <p>
                        تاريخ الطلب:
                        ${escapeHTML(orderDate)}
                    </p>

                </article>

                <hr>
            `;

        }).join("");
    }

    // 8. تسجيل الدخول باستخدام Google

    if (googleLoginButton) {

        googleLoginButton.addEventListener("click", async function() {

            googleLoginButton.disabled = true;

            try {

                const redirectURL = isCheckoutPending()

                    ? new URL(
                        "index.html?checkout=1",
                        window.location.href
                    ).href

                    : new URL(
                        "account.html",
                        window.location.href
                    ).href;

                const { error } =
                    await supabaseClient.auth.signInWithOAuth({

                        provider: "google",

                        options: {
                            redirectTo: redirectURL
                        }
                    });

                if (error) {
                    throw error;
                }

            } catch (error) {

                console.error("Google login error:", error);

                accountMessage.textContent =
                    "حصل خطأ أثناء تسجيل الدخول بجوجل.";

                googleLoginButton.disabled = false;
            }
        });
    }

    // 9. استعادة جلسة العميل بعد إعادة فتح الصفحة

    async function restoreAccountSession() {

        try {

            const { data, error } =
                await supabaseClient.auth.getSession();

            if (error) {
                console.error("Session error:", error);
                return;
            }

            if (!data.session) return;

            // لو العميل كان في انتظار إتمام طلب
            if (isCheckoutPending()) {

                redirectToCheckout();

                return;
            }

            // تسجيل دخول عادي
            showSignedInAccount();

            await loadMyOrders();

        } catch (error) {

            console.error("Account session error:", error);
        }
    }

    // تشغيل الصفحة
    await restoreAccountSession();

})();