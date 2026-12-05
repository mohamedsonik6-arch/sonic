"use strict";
const trackingClient = window.supabase.createClient(
  "https://ueuxdzbawxmxvymgoile.supabase.co",
  "sb_publishable_VnPCoJMmFNYcyHzi_hts-w_vF0gQCxV"
);
const trackingMessage = document.getElementById("trackingMessage");
const trackingOrders = document.getElementById("trackingOrders");

function trackingEscape(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
  })[c]);
}

(async function loadMyTracking() {
  try {
    const { data: { user }, error: authError } = await trackingClient.auth.getUser();

    if (authError || !user) {
      trackingMessage.textContent = "سجّل الدخول أولًا حتى نعرض طلباتك.";
      const login = document.createElement("a");
      login.href = "account.html?returnTo=tracking";
      login.className = "primary-button";
      login.textContent = "تسجيل الدخول";
      trackingMessage.appendChild(document.createTextNode(" "));
      trackingMessage.appendChild(login);
      return;
    }

    const { data, error } = await trackingClient.from("orders")
      .select("id, created_at, total, status, items, notes")
      .eq("customer_id", user.id)
      .order("created_at", { ascending: false });

    if (error) throw error;

    trackingMessage.textContent = data?.length
      ? "طلباتك الحالية والسابقة:"
      : "لسه معندكش طلبات مسجلة.";

    trackingOrders.innerHTML = (data || []).map(order => {
      const date = order.created_at
        ? new Date(order.created_at).toLocaleString("ar-EG")
        : "";
      const products = Array.isArray(order.items)
        ? order.items.map(item =>
            `<li>${trackingEscape(item.name)} × ${Number(item.quantity || item.qty || 1)}</li>`
          ).join("")
        : "";

      return `<article class="tracking-order">
        <header>
          <strong>طلب رقم #${trackingEscape(order.id)}</strong>
          <span class="tracking-status">${trackingEscape(order.status || "جديد")}</span>
        </header>
        <p class="tracking-muted">${trackingEscape(date)}</p>
        <p><strong>الإجمالي:</strong> ${Number(order.total || 0).toLocaleString("ar-EG")} جنيه</p>
        <strong>المنتجات:</strong><ul>${products}</ul>
        ${order.notes ? `<p><strong>ملاحظاتك:</strong> ${trackingEscape(order.notes)}</p>` : ""}
      </article>`;
    }).join("");
  } catch (error) {
    console.error("Order tracking error:", error);
    trackingMessage.textContent = "تعذر تحميل الطلبات. تأكد من الاتصال وحاول مرة أخرى.";
  }
})();