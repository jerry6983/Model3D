package tw.xiaobenzhang.model3d;

import android.app.Activity;
import android.content.Context;
import android.content.SharedPreferences;

import com.android.billingclient.api.AcknowledgePurchaseParams;
import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.BillingClientStateListener;
import com.android.billingclient.api.BillingFlowParams;
import com.android.billingclient.api.BillingResult;
import com.android.billingclient.api.PendingPurchasesParams;
import com.android.billingclient.api.ProductDetails;
import com.android.billingclient.api.Purchase;
import com.android.billingclient.api.PurchasesUpdatedListener;
import com.android.billingclient.api.QueryProductDetailsParams;
import com.android.billingclient.api.QueryPurchasesParams;

import java.util.Collections;
import java.util.List;

/**
 * 專業版：一次買斷。
 * Play Console 要建立的一次性商品，商品 ID：model3d_lifetime
 * 買斷狀態記在手機上，離線也能用；每次回到 App 會重新向 Google Play 確認（退款後會收回）。
 */
class Shop implements PurchasesUpdatedListener {
    static final String PRODUCT = "model3d_lifetime";
    private final SharedPreferences prefs;
    private final Runnable changed;
    private final BillingClient client;
    private volatile ProductDetails product;
    private volatile String message = "";
    private volatile boolean tell;

    Shop(Context c, Runnable changed) {
        this.changed = changed;
        prefs = c.getApplicationContext().getSharedPreferences("shop", Context.MODE_PRIVATE);
        client = BillingClient.newBuilder(c.getApplicationContext()).setListener(this)
                .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
                .enableAutoServiceReconnection().build();
    }

    boolean owned() { return prefs.getBoolean("lifetime", false); }
    String message() { return message; }
    /** 這次的訊息要不要主動提示使用者（只提示一次） */
    boolean takeTell() { boolean t = tell; tell = false; return t; }
    String price() {
        ProductDetails p = product;
        ProductDetails.OneTimePurchaseOfferDetails o = p == null ? null : p.getOneTimePurchaseOfferDetails();
        return o == null ? "" : o.getFormattedPrice();
    }

    void refresh() {
        if (client.isReady()) { query(); return; }
        client.startConnection(new BillingClientStateListener() {
            @Override public void onBillingSetupFinished(BillingResult r) {
                if (ok(r)) query(); else say("無法連上 Google Play，請確認網路和 Play 商店已登入", false);
            }
            @Override public void onBillingServiceDisconnected() { }
        });
    }

    private void query() {
        client.queryPurchasesAsync(QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.INAPP).build(),
                (r, list) -> { if (ok(r)) handle(list, true); else say("查詢購買紀錄失敗，請確認網路後再試", false); });
        QueryProductDetailsParams q = QueryProductDetailsParams.newBuilder().setProductList(Collections.singletonList(
                QueryProductDetailsParams.Product.newBuilder().setProductId(PRODUCT).setProductType(BillingClient.ProductType.INAPP).build())).build();
        client.queryProductDetailsAsync(q, (r, d) -> {
            if (!ok(r)) return;
            List<ProductDetails> l = d.getProductDetailsList();
            boolean first = product == null;
            product = l.isEmpty() ? null : l.get(0);
            if (first && product != null) changed.run();
        });
    }

    /** full：完整查詢結果，沒出現就代表沒買或已退款 */
    private void handle(List<Purchase> list, boolean full) {
        boolean life = false, pending = false;
        for (Purchase p : list) {
            if (!p.getProducts().contains(PRODUCT)) continue;
            if (p.getPurchaseState() == Purchase.PurchaseState.PENDING) pending = true;
            if (p.getPurchaseState() != Purchase.PurchaseState.PURCHASED) continue;
            life = true;
            // 三天內要確認，否則 Google 會自動退款
            if (!p.isAcknowledged()) client.acknowledgePurchase(AcknowledgePurchaseParams.newBuilder().setPurchaseToken(p.getPurchaseToken()).build(), r -> { });
        }
        boolean before = owned();
        if (life) prefs.edit().putBoolean("lifetime", true).commit();
        else if (full) prefs.edit().remove("lifetime").commit();
        String old = message;
        message = pending && !life ? "付款處理中，完成後會自動解鎖" : "";
        if (before != owned() || !old.equals(message)) changed.run();
    }

    @Override public void onPurchasesUpdated(BillingResult r, List<Purchase> list) {
        int c = r.getResponseCode();
        if (c == BillingClient.BillingResponseCode.OK) { if (list != null) handle(list, false); }
        else if (c == BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED) query();
        else if (c != BillingClient.BillingResponseCode.USER_CANCELED) say("購買沒有完成，請稍後再試（" + c + "）", true);
    }

    void buy(Activity a) {
        ProductDetails p = product;
        if (p == null) { say("商品還沒載入，請稍候再試一次", true); refresh(); return; }
        BillingResult r = client.launchBillingFlow(a, BillingFlowParams.newBuilder().setProductDetailsParamsList(Collections.singletonList(
                BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(p).build())).build());
        if (!ok(r)) say("無法開啟購買畫面，請稍後再試", true);
    }

    private static boolean ok(BillingResult r) { return r.getResponseCode() == BillingClient.BillingResponseCode.OK; }
    private void say(String m, boolean t) { boolean same = m.equals(message); message = m; tell = t; if (t || !same) changed.run(); }
}
