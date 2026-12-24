package tw.xiaobenzhang.model3d;
/** build-local.sh 用的替身：沒有 Google Play 付款，全部解鎖。 */
class Shop {
    Shop(android.content.Context c, Runnable r) { }
    boolean owned() { return true; } String message() { return ""; } boolean takeTell() { return false; } String price() { return ""; }
    void refresh() { } void buy(android.app.Activity a) { }
}
class BuildConfig { static final boolean PAYWALL = false; }
