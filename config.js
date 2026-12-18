/* ===================================================================
   إعدادات المتجر — مشروع Firebase: tokens-store
   المفاتيح دي عامة بطبيعتها (بتتقرأ من المتصفح)، والحماية بتيجي من
   قواعد Firestore في ملف firestore.rules.
   =================================================================== */
window.STORE_CONFIG = {
  firebase: {
    apiKey: "AIzaSyDqJHCDe8kJy2dIJlGKuRML2WurKaiIz_s",
    authDomain: "tokens-store.firebaseapp.com",
    projectId: "tokens-store",
    storageBucket: "tokens-store.firebasestorage.app",
    messagingSenderId: "56483224397",
    appId: "1:56483224397:web:2f4630dcc6eec29a01f504"
  },
  // كلمة سر وضع التجربة المحلي فقط (مش بتستخدم لما Firebase متظبط)
  demoAdminPass: "demo1234",
  // أقصى حجم لصورة الإيصال بعد الضغط (كيلوبايت)
  receiptMaxKB: 700
};
