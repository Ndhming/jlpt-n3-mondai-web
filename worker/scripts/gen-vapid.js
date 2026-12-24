/**
 * Sinh cặp khóa VAPID (P-256) chuẩn Web Push không cần cài thư viện ngoài.
 * Chạy: node worker/scripts/gen-vapid.js
 */
import crypto from 'node:crypto';

const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', {
  namedCurve: 'prime256v1'
});

const pubJwk = publicKey.export({ format: 'jwk' });
const privJwk = privateKey.export({ format: 'jwk' });

// Khóa công khai VAPID dạng uncompressed point (0x04 || x || y) base64url (65 bytes)
const x = Buffer.from(pubJwk.x, 'base64url');
const y = Buffer.from(pubJwk.y, 'base64url');
const vapidPublicKey = Buffer.concat([Buffer.from([0x04]), x, y]).toString('base64url');
const vapidPrivateKey = privJwk.d; // 32 bytes base64url

console.log('\n=== CẶP KHÓA VAPID MỚI (GIỮ BÍ MẬT PRIVATE KEY!) ===\n');
console.log('VAPID_PUBLIC_KEY (dán vào public/js/core/notify-config.js và Cloudflare Secret):');
console.log(vapidPublicKey);
console.log('\nVAPID_PRIVATE_KEY (CHỈ dán vào Cloudflare Secret, KHÔNG commit vào git):');
console.log(vapidPrivateKey);
console.log('\nLệnh nạp vào Cloudflare Worker (chạy trong thư mục worker/):');
console.log('  npx wrangler secret put VAPID_PUBLIC_KEY');
console.log('  npx wrangler secret put VAPID_PRIVATE_KEY\n');
