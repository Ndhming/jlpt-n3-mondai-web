/**
 * Nạp dữ liệu đề + từ vựng từ public/data/*.json (do `npm run data` tạo). Web không đọc Excel trực tiếp.
 * window.N3Data.load() → Promise<db>
 *   db.vocab: Map id → từ (kèm mondai, romaji)
 *   db.questions: Map id → câu (kèm mondai, setId)
 *   db.sets: Map id → đề { id, title, kind, mondai, questions[], source: 'mondai' | 'tong-hop' }
 *   db.mondai[1..5]: { info, sets: [đề bài tập…], predict: [đề dự đoán…], vocab: [từ…] }
 */
(function (root) {
  'use strict';

  async function getJSON(url) {
    const res = await fetch(url, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`Không tải được ${url} (${res.status})`);
    return res.json();
  }

  async function load(base) {
    const dir = base || 'data/';
    const index = await getJSON(dir + 'index.json');
    const bust = '?v=' + encodeURIComponent(index.version);
    const [mondaiFiles, tongHop] = await Promise.all([
      Promise.all(index.mondai.map(m => getJSON(dir + m.file + bust))),
      getJSON(dir + index.tongHop.file + bust)
    ]);
    const db = { version: index.version, index, vocab: new Map(), questions: new Map(), sets: new Map(), mondai: [null] };
    const toRomaji = root.N3Romaji.toRomaji;

    mondaiFiles.forEach(file => {
      const m = file.mondai;
      const entry = { info: { mondai: m, ja: file.ja, vi: file.vi, task: file.task }, sets: [], predict: [], vocab: [] };
      for (const v of file.vocab) {
        const word = Object.assign({ mondai: m, romaji: toRomaji(v.reading) }, v);
        db.vocab.set(word.id, word);
        entry.vocab.push(word);
      }
      for (const s of file.sets) {
        const set = Object.assign({ mondai: m, source: 'mondai' }, s);
        set.questions = s.questions.map(q => Object.assign({ mondai: m, setId: s.id }, q));
        set.questions.forEach(q => db.questions.set(q.id, q));
        db.sets.set(set.id, set);
        entry.sets.push(set);
      }
      db.mondai[m] = entry;
    });
    for (const s of tongHop.sets) {
      const set = Object.assign({ source: 'tong-hop' }, s);
      set.questions = s.questions.map(q => Object.assign({ mondai: s.mondai, setId: s.id }, q));
      set.questions.forEach(q => db.questions.set(q.id, q));
      db.sets.set(set.id, set);
      if (db.mondai[s.mondai]) db.mondai[s.mondai].predict.push(set);
    }
    // Furigana tính sẵn khi build (không có file thì web vẫn chạy, chỉ không hiện furigana)
    db.furigana = {};
    if (index.furigana) {
      try { db.furigana = (await getJSON(dir + index.furigana + bust)).map || {}; } catch { db.furigana = {}; }
    }
    db.allSetIds = m => [...db.mondai[m].sets, ...db.mondai[m].predict].map(s => s.id);
    db.questionsOf = m => [...db.mondai[m].sets, ...db.mondai[m].predict].flatMap(s => s.questions);
    return db;
  }

  root.N3Data = { load };
})(typeof window !== 'undefined' ? window : globalThis);
