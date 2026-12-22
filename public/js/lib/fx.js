/**
 * Hiệu ứng âm thanh (Web Audio API Synth — 0 KB tải mạng) & hiệu ứng thị giác GPU-only (chữ bay, confetti canvas).
 * UMD: window.N3FX. Tự tôn trọng settings.sound và prefers-reduced-motion.
 */
(function (root) {
  'use strict';

  let ctx = null;
  let lastTap = 0;
  let floatCount = 0;
  let lastFanfare = -Infinity;
  const FANFARE_GAP_MS = 900;

  const reduced = () => !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
  function soundOn() {
    const st = root.N3Store;
    return !st || !st.bundle || !st.bundle.settings || st.bundle.settings.sound !== false;
  }

  function audio() {
    if (!soundOn()) return null;
    const AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = ctx || new AC();
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    } catch { return null; }
  }

  function tone(ac, freq, delay, dur, vol, type) {
    const t = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(ac.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  /** Tiếng ồn lọc dải, tần số quét từ f0 → f1 (lửa, sóng, băng) */
  function noise(ac, delay, dur, vol, f0, f1, q) {
    const t = ac.currentTime + delay, len = Math.floor(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, len, ac.sampleRate), data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource(), filt = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = buf;
    filt.type = 'bandpass';
    filt.Q.value = q || 1;
    filt.frequency.setValueAtTime(f0, t);
    filt.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + dur * 0.25);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filt).connect(g).connect(ac.destination);
    src.start(t);
  }

  /** Nốt trượt cao độ f0 → f1 */
  function sweep(ac, f0, f1, delay, dur, vol, type) {
    const t = ac.currentTime + delay, osc = ac.createOscillator(), g = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(ac.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  /** Các đoạn nhạc ngắn (thắng, thua, chuông) không phát chồng nhau: đoạn thứ hai trong 0,9 giây bị bỏ */
  function fanfareFree() {
    const now = Date.now();
    if (now - lastFanfare < FANFARE_GAP_MS) return false;
    lastFanfare = now;
    return true;
  }

  // ---------------------------------------------------------------------------
  // SFX (Web Audio Synth)
  // ---------------------------------------------------------------------------
  function tap() {
    const now = Date.now();
    if (now - lastTap < 35) return;
    lastTap = now;
    const ac = audio();
    if (!ac) return;
    try {
      const t = ac.currentTime;
      const osc = ac.createOscillator(), g = ac.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(560, t);
      osc.frequency.exponentialRampToValueAtTime(740, t + 0.028);
      g.gain.setValueAtTime(0.032, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.035);
      osc.connect(g).connect(ac.destination);
      osc.start(t);
      osc.stop(t + 0.04);
    } catch { /* bỏ qua */ }
  }

  function flip() {
    const ac = audio();
    if (!ac) return;
    try {
      const len = Math.floor(ac.sampleRate * 0.045);
      const buf = ac.createBuffer(1, len, ac.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ac.createBufferSource();
      src.buffer = buf;
      const filt = ac.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.value = 1700;
      filt.Q.value = 1.4;
      const g = ac.createGain();
      g.gain.setValueAtTime(0.045, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.045);
      src.connect(filt).connect(g).connect(ac.destination);
      src.start();
    } catch { /* bỏ qua */ }
  }

  function ok(combo) {
    const ac = audio();
    if (!ac) return;
    try {
      const step = Math.min(Math.max(0, (combo || 1) - 1), 7);
      const mul = Math.pow(2, step / 12);
      tone(ac, 523.25 * mul, 0, 0.13, 0.075, 'triangle');
      tone(ac, 659.25 * mul, 0.075, 0.17, 0.08, 'sine');
    } catch { /* bỏ qua */ }
  }

  function bad() {
    const ac = audio();
    if (!ac) return;
    try {
      tone(ac, 240, 0, 0.11, 0.06, 'triangle');
      tone(ac, 185, 0.09, 0.15, 0.06, 'triangle');
    } catch { /* bỏ qua */ }
  }

  function stroke(step) {
    const ac = audio();
    if (!ac) return;
    try {
      const n = Math.min(Math.max(0, (step || 1) - 1), 12);
      tone(ac, 440 * Math.pow(2, n / 12), 0, 0.09, 0.065, 'sine');
    } catch { /* bỏ qua */ }
  }

  function charDone() {
    const ac = audio();
    if (!ac) return;
    try {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(ac, f, i * 0.065, 0.18, 0.075, 'triangle'));
    } catch { /* bỏ qua */ }
  }

  /** Mỗi câu trả lời chỉ 1 tiếng chính: khiên đỡ > mốc Combo > đúng / sai */
  function answerSound({ correct = false, shielded = false, milestone = false } = {}) {
    if (shielded) return 'shield';
    if (correct) return milestone ? 'ult' : 'ok';
    return 'bad';
  }

  /** Chuông hết giờ Pomodoro: luôn kêu khi bật âm (kể cả vừa có nhạc thắng) */
  function chime() {
    const ac = audio();
    if (!ac) return;
    lastFanfare = Date.now();
    try {
      [784, 988, 1175].forEach((f, i) => tone(ac, f, i * 0.16, 0.3, 0.06, 'triangle'));
    } catch { /* bỏ qua */ }
  }

  function win() {
    const ac = audio();
    if (!ac || !fanfareFree()) return;
    try {
      const notes = [[523.25, 0, 0.14], [659.25, 0.09, 0.14], [783.99, 0.18, 0.16], [1046.5, 0.28, 0.34]];
      notes.forEach(([f, d, dur]) => tone(ac, f, d, dur, 0.085, 'triangle'));
    } catch { /* bỏ qua */ }
  }

  // ---------------------------------------------------------------------------
  // Visual FX (GPU-only, tự dọn sạch DOM / canvas)
  // ---------------------------------------------------------------------------
  function floatText(text, targetEl, toneCls) {
    if (reduced() || typeof document === 'undefined' || floatCount >= 3) return;
    floatCount++;
    const el = document.createElement('span');
    el.className = 'fx-float' + (toneCls ? ' ' + toneCls : '');
    el.textContent = text;
    el.setAttribute('aria-hidden', 'true');
    let x = root.innerWidth / 2, y = Math.min(180, root.innerHeight * 0.28);
    if (targetEl && targetEl.getBoundingClientRect) {
      const r = targetEl.getBoundingClientRect();
      if (r.width && r.height) {
        x = Math.min(root.innerWidth - 60, Math.max(60, r.left + r.width / 2));
        y = Math.min(root.innerHeight - 90, Math.max(70, r.top + 8));
      }
    }
    el.style.left = x + 'px';
    el.style.top = y + 'px';
    document.body.appendChild(el);
    setTimeout(() => { el.remove(); floatCount = Math.max(0, floatCount - 1); }, 700);
  }

  function flipCard(el) {
    if (reduced() || !el) return;
    el.classList.remove('fx-flip');
    void el.offsetWidth;
    el.classList.add('fx-flip');
  }

  function confetti(count) {
    if (reduced() || typeof document === 'undefined' || !root.requestAnimationFrame) return;
    const old = document.querySelector('.fx-confetti');
    if (old) old.remove();
    const c = document.createElement('canvas');
    c.className = 'fx-confetti';
    c.setAttribute('aria-hidden', 'true');
    const dpr = Math.min(root.devicePixelRatio || 1, 2);
    const w = root.innerWidth, h = root.innerHeight;
    c.width = Math.round(w * dpr);
    c.height = Math.round(h * dpr);
    const g = c.getContext('2d');
    if (!g) return;
    g.scale(dpr, dpr);
    document.body.appendChild(c);

    const colors = ['#FF6B9D', '#FFD166', '#4ECDC4', '#64B5F6', '#A78BFA', '#66BB6A', '#FF8FAB'];
    const n = Math.min(count || 32, 44);
    const parts = Array.from({ length: n }, () => ({
      x: w * (0.2 + Math.random() * 0.6),
      y: h * (0.18 + Math.random() * 0.16),
      vx: (Math.random() - 0.5) * 8.5,
      vy: -4.5 - Math.random() * 5.5,
      size: 6 + Math.random() * 5,
      rot: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 0.28,
      color: colors[Math.floor(Math.random() * colors.length)]
    }));

    const start = performance.now();
    const DUR = 1250;
    function frame(now) {
      const elapsed = now - start;
      if (elapsed >= DUR || !c.isConnected) { c.remove(); return; }
      const alpha = elapsed > DUR * 0.7 ? Math.max(0, 1 - (elapsed - DUR * 0.7) / (DUR * 0.3)) : 1;
      g.clearRect(0, 0, w, h);
      g.globalAlpha = alpha;
      for (const p of parts) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.24;
        p.vx *= 0.99;
        p.rot += p.vr;
        g.save();
        g.translate(p.x, p.y);
        g.rotate(p.rot);
        g.fillStyle = p.color;
        g.fillRect(-p.size / 2, -p.size * 0.32, p.size, p.size * 0.64);
        g.restore();
      }
      root.requestAnimationFrame(frame);
    }
    root.requestAnimationFrame(frame);
  }

  // Mở khóa Web Audio ngay lần chạm đầu tiên (cần cho iOS / iPadOS Safari)
  if (typeof document !== 'undefined') {
    const unlock = () => { audio(); document.removeEventListener('pointerdown', unlock); };
    document.addEventListener('pointerdown', unlock, { passive: true, once: true });
  }

  function bossHit(isCrit) {
    const ac = audio();
    if (!ac) return;
    try {
      tone(ac, isCrit ? 190 : 150, 0, 0.11, 0.12, 'sawtooth');
      tone(ac, isCrit ? 880 : 520, 0.02, 0.12, 0.08, 'triangle');
    } catch { /* bỏ qua */ }
  }

  function bossUlt() {
    const ac = audio();
    if (!ac) return;
    try {
      tone(ac, 330, 0, 0.12, 0.09, 'sawtooth');
      tone(ac, 554.37, 0.09, 0.14, 0.1, 'triangle');
      tone(ac, 880, 0.18, 0.24, 0.11, 'sine');
      tone(ac, 130, 0.18, 0.28, 0.13, 'sawtooth');
    } catch { /* bỏ qua */ }
  }

  /** Tiếng riêng của từng Đồng minh; id lạ → tiếng chung */
  const BOOSTER_SOUND = {
    // ROOM: màng cầu mở ra rồi nhát chém
    law: ac => { sweep(ac, 180, 420, 0, 0.34, 0.08, 'sine'); noise(ac, 0.3, 0.12, 0.06, 5200, 1800, 2); },
    // Hỏa Quyền: lửa bùng
    ace: ac => { noise(ac, 0, 0.5, 0.16, 320, 1500, 0.8); sweep(ac, 110, 220, 0, 0.3, 0.07, 'sawtooth'); },
    // Hải Vương Khiên: bong bóng nổi lên
    shirahoshi: ac => { [[420, 640], [560, 860], [740, 1180]].forEach(([a, b], i) => sweep(ac, a, b, i * 0.09, 0.16, 0.07, 'sine')); },
    // Hóa Đá Mero Mero: đóng băng lách cách
    boa: ac => { [2093, 1760, 2349, 1568].forEach((f, i) => tone(ac, f, i * 0.06, 0.2, 0.04, 'triangle')); noise(ac, 0.2, 0.2, 0.035, 7000, 4200, 3); },
    // Haki Bá Vương: rền trầm
    shanks: ac => { sweep(ac, 150, 55, 0, 0.55, 0.15, 'triangle'); noise(ac, 0, 0.45, 0.09, 240, 110, 0.9); },
    // Hải Lưu: sóng cuộn
    jinbei: ac => { noise(ac, 0, 0.6, 0.12, 400, 900, 0.7); noise(ac, 0.28, 0.42, 0.08, 1300, 380, 0.7); }
  };
  function booster(npcId) {
    const ac = audio();
    if (!ac) return;
    try {
      const own = BOOSTER_SOUND[npcId];
      if (own) { own(ac); return; }
      tone(ac, 587.33, 0, 0.09, 0.07, 'sine');
      tone(ac, 880, 0.07, 0.16, 0.08, 'triangle');
    } catch { /* bỏ qua */ }
  }

  function playerHurt() {
    const ac = audio();
    if (!ac) return;
    try {
      tone(ac, 180, 0, 0.14, 0.1, 'sawtooth');
      tone(ac, 120, 0.1, 0.18, 0.1, 'triangle');
    } catch { /* bỏ qua */ }
  }

  function shieldBlock() {
    const ac = audio();
    if (!ac) return;
    try {
      tone(ac, 784, 0, 0.1, 0.08, 'sine');
      tone(ac, 1046.5, 0.07, 0.15, 0.07, 'sine');
    } catch { /* bỏ qua */ }
  }

  /** Tích tắc 5 giây cuối của câu Boss: 2 giây chót cao hơn một chút */
  function tick(secLeft) {
    const ac = audio();
    if (!ac) return;
    try { tone(ac, secLeft <= 2 ? 1175 : 880, 0, 0.05, 0.045, 'triangle'); } catch { /* bỏ qua */ }
  }

  function bossLose() {
    const ac = audio();
    if (!ac || !fanfareFree()) return;
    try {
      [[392, 0, 0.2], [349.23, 0.18, 0.2], [311.13, 0.36, 0.22], [261.63, 0.56, 0.5]].forEach(([f, d, dur]) => tone(ac, f, d, dur, 0.08, 'triangle'));
      tone(ac, 98, 0.56, 0.5, 0.08, 'sine');
    } catch { /* bỏ qua */ }
  }

  function bossKO() {
    const ac = audio();
    if (!ac || !fanfareFree()) return;
    try {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(ac, f, i * 0.085, 0.24, 0.095, 'triangle'));
      tone(ac, 110, 0, 0.32, 0.12, 'sawtooth');
    } catch { /* bỏ qua */ }
  }

  const api = { tap, flip, ok, bad, stroke, charDone, win, bossHit, bossUlt, booster, playerHurt, shieldBlock, tick, bossLose, bossKO, chime, answerSound, floatText, flipCard, confetti };
  root.N3FX = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
