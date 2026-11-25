/**
 * CẤU HÌNH FIREBASE — bật đăng nhập Google & đồng bộ tiến trình giữa các thiết bị.
 *
 * null  → web chỉ tự lưu trên máy này (vẫn học bình thường, vẫn xuất/nhập file sao lưu).
 * Dán cấu hình → hiện nút "Đăng nhập bằng Google" trong Cài đặt.
 *
 * Lấy cấu hình: Firebase Console → Project settings → Your apps → Web app → SDK setup and configuration → Config.
 * Các giá trị này không phải mật khẩu (luôn công khai trong mọi web dùng Firebase). Dữ liệu được bảo vệ bởi
 * firestore.rules: mỗi người chỉ đọc/ghi được tài liệu users/{uid} của chính mình.
 */
window.FIREBASE_CONFIG = {
  apiKey: 'AIzaSyBjaKOWBEJ6VtQ84JzD1fk5DYBU5g5jjoc',
  authDomain: 'jlpt-n3-mondai.firebaseapp.com',
  projectId: 'jlpt-n3-mondai',
  storageBucket: 'jlpt-n3-mondai.firebasestorage.app',
  messagingSenderId: '652244583299',
  appId: '1:652244583299:web:be55c200502beacec9acb6'
};
