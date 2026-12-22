/**
 * Đính chính dữ liệu khi build — KHÔNG sửa file Excel gốc trong tai-nguyen/.
 * Chỉ ghi vào đây những mục người dùng đã đồng ý.
 *
 * Khoá câu hỏi: "<nguồn>|<số dòng trong Excel>"   nguồn: M1..M5 (sheet "Câu hỏi") | TH1..TH5 (file Tổng hợp)
 * Khoá từ vựng: "<nguồn>|<số dòng trong Excel>"   nguồn: V1..V5 (sheet "Từ vựng")
 */
'use strict';

module.exports = {
  // Câu bị bỏ qua (không đưa lên web)
  skipQuestions: {
    // 20/11/2026 — người dùng chọn bỏ qua: hai phương án giống hệt nhau nên có 2 đáp án đúng
    'M2|54': 'Đề 06: hai phương án đều là 温泉',
    'M2|81': 'Đề 08: hai phương án đều là 物語',
    'M2|119': 'Đề 12: 吹く và 咲く mỗi chữ xuất hiện 2 lần'
  },

  // Sửa nội dung câu hỏi: { prompt?, choices?: [..4], answer? }
  // (th-de37-q8 つい/うっかり và 2 câu hơi gượng: người dùng chọn giữ đáp án cũ)
  fixQuestions: {
    // 20/11/2026 — lỗi ngữ pháp 何でも見えない → 何も見えない (th-de42-q8)
    'TH4|52': { prompt: '暗くて何も見えないよ、ライトをこっちに向けて。' }
  },

  // Sửa từ vựng: { hanViet?, meaning?, exampleVi? } — 20/11/2026, người dùng duyệt
  fixVocab: {
    'V1|62': { meaning: 'bát đĩa, dụng cụ ăn uống' },        // 食器: "đồ ăn" sai nghĩa
    'V1|183': { hanViet: 'SINH SẢN' },                       // 生産 (cũ: SẢN XUẤT)
    'V1|185': { hanViet: 'THÀNH TRƯỞNG' },                   // 成長 (cũ: TRƯỞNG THÀNH)
    'V1|205': { hanViet: 'PHÁN MẠI' },                       // 販売 (cũ: PHIẾN MẠI)
    'V2|196': { hanViet: 'PHÁN MẠI' },                       // 販売 (cũ: PHIẾN MẠI)
    'V2|65': { meaning: 'nguyên liệu' },                     // 原料 (cũ: "nguyên料")
    'V3|285': { hanViet: 'KHÍ TRƯỜNG' },                     // 気が長い (cũ: KHỨ TRƯỜNG)
    'V5|69': { exampleVi: 'Đã muộn rồi, tôi xin phép về trước.' } // そろそろ: câu dịch lặp từ
  }
};
