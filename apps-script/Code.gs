/**
 * Arus — backend Google Sheets (Google Apps Script)
 *
 * Cara pakai singkat (lihat PANDUAN.md untuk lengkapnya):
 * 1. Buka spreadsheet keuanganmu → Ekstensi → Apps Script → tempel file ini.
 * 2. Jalankan fungsi `setup` sekali (izinkan aksesnya). Token muncul di Log.
 * 3. Terapkan → Deployment baru → Aplikasi web
 *    - Jalankan sebagai: Saya
 *    - Yang memiliki akses: Siapa saja
 * 4. Salin URL /exec + token ke menu Pengaturan di aplikasi Arus.
 *
 * Skrip ini hanya menambah tab baru (Arus_Akun, Arus_Transaksi, Arus_Anggaran,
 * Arus_Kategori). Tab lain di spreadsheet-mu tidak disentuh.
 */

var SHEETS = {
  akun:      { name: 'Arus_Akun',      head: ['nama', 'jenis', 'saldoAwal', 'warna', 'urutan'] },
  transaksi: { name: 'Arus_Transaksi', head: ['id', 'tanggal', 'jenis', 'jumlah', 'akun', 'akunTujuan', 'kategori', 'catatan', 'dibuat'] },
  anggaran:  { name: 'Arus_Anggaran',  head: ['kategori', 'batas'] },
  kategori:  { name: 'Arus_Kategori',  head: ['nama', 'jenis', 'ikon', 'warna'] }
};

/* ---------- Setup (jalankan sekali dari editor) ---------- */
function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(SHEETS).forEach(function (k) { getSheet_(ss, k); });

  // Format tanggal & id sebagai teks agar tidak bergeser zona waktu
  var tx = getSheet_(ss, 'transaksi');
  tx.getRange('A:B').setNumberFormat('@');
  tx.getRange('D:D').setNumberFormat('#,##0');

  var akun = getSheet_(ss, 'akun');
  if (akun.getLastRow() < 2) {
    akun.appendRow(['Tunai', 'tunai', 0, '#2F855A', 1]);
  }

  var props = PropertiesService.getScriptProperties();
  var token = props.getProperty('TOKEN');
  if (!token) {
    token = Utilities.getUuid().replace(/-/g, '').slice(0, 24);
    props.setProperty('TOKEN', token);
  }
  Logger.log('TOKEN Arus kamu: ' + token);
  Logger.log('Simpan token ini, lalu masukkan ke Pengaturan aplikasi.');
}

/** Ganti token kalau bocor. Setelah itu perbarui token di aplikasi. */
function gantiToken() {
  var token = Utilities.getUuid().replace(/-/g, '').slice(0, 24);
  PropertiesService.getScriptProperties().setProperty('TOKEN', token);
  Logger.log('TOKEN baru: ' + token);
}

/* ---------- Endpoint ---------- */
function doGet(e) {
  var p = (e && e.parameter) || {};
  if (!checkToken_(p.token)) return json_({ ok: false, error: 'token' });
  if (p.action === 'ping') return json_({ ok: true, pong: true });
  return json_(readAll_());
}

function doPost(e) {
  var body;
  try { body = JSON.parse(e.postData.contents); }
  catch (err) { return json_({ ok: false, error: 'json' }); }
  if (!checkToken_(body.token)) return json_({ ok: false, error: 'token' });

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return json_({ ok: false, error: 'busy' });
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var ops = Array.isArray(body.ops) ? body.ops : [];
    var results = ops.map(function (op) {
      try { return applyOp_(ss, op); }
      catch (err) { return { ok: false, error: String(err && err.message || err) }; }
    });
    var res = readAll_();
    res.results = results;
    return json_(res);
  } finally {
    lock.releaseLock();
  }
}

/* ---------- Operasi ---------- */
function applyOp_(ss, op) {
  switch (op && op.op) {
    case 'addTx':      return addTx_(ss, op.tx);
    case 'delTx':      return delRowsWhere_(getSheet_(ss, 'transaksi'), 0, String(op.id));
    case 'upsertAkun': return upsertAkun_(ss, op.akun, op.oldName);
    case 'delAkun':    return delRowsWhere_(getSheet_(ss, 'akun'), 0, String(op.name));
    case 'setBudget':  return setBudget_(ss, op.kategori, op.batas);
    case 'addKategori':return addKategori_(ss, op.kategori);
    case 'delKategori':return delRowsWhere_(getSheet_(ss, 'kategori'), 0, String(op.name));
    default: return { ok: false, error: 'op tidak dikenal' };
  }
}

function addTx_(ss, tx) {
  if (!tx || !tx.id) return { ok: false, error: 'tx kosong' };
  var sh = getSheet_(ss, 'transaksi');
  // Idempoten: kalau id sudah ada (kiriman ulang saat offline), lewati.
  if (findRow_(sh, 0, String(tx.id)) > 0) return { ok: true, dup: true };
  var jenis = ['masuk', 'keluar', 'transfer'].indexOf(tx.jenis) >= 0 ? tx.jenis : 'keluar';
  var tanggal = /^\d{4}-\d{2}-\d{2}$/.test(String(tx.tanggal)) ? String(tx.tanggal) : today_();
  sh.appendRow([
    String(tx.id),
    tanggal,
    jenis,
    Math.max(0, Math.round(Number(tx.jumlah) || 0)),
    clip_(tx.akun, 40),
    jenis === 'transfer' ? clip_(tx.akunTujuan, 40) : '',
    jenis === 'transfer' ? '' : clip_(tx.kategori, 40),
    clip_(tx.catatan, 140),
    new Date()
  ]);
  return { ok: true };
}

function upsertAkun_(ss, a, oldName) {
  if (!a || !String(a.nama || '').trim()) return { ok: false, error: 'nama kosong' };
  var sh = getSheet_(ss, 'akun');
  var nama = clip_(a.nama, 40);
  var row = [nama, clip_(a.jenis || 'bank', 20), Math.round(Number(a.saldoAwal) || 0), clip_(a.warna || '#2F855A', 9), Number(a.urutan) || 0];
  var key = oldName ? String(oldName) : nama;
  var r = findRow_(sh, 0, key);
  if (r > 0) sh.getRange(r, 1, 1, row.length).setValues([row]);
  else sh.appendRow(row);

  // Ganti nama akun → perbarui semua transaksinya
  if (oldName && oldName !== nama) {
    var tx = getSheet_(ss, 'transaksi');
    var last = tx.getLastRow();
    if (last > 1) {
      var rng = tx.getRange(2, 5, last - 1, 2);
      var vals = rng.getValues();
      vals.forEach(function (v) {
        if (v[0] === oldName) v[0] = nama;
        if (v[1] === oldName) v[1] = nama;
      });
      rng.setValues(vals);
    }
  }
  return { ok: true };
}

function setBudget_(ss, kategori, batas) {
  var sh = getSheet_(ss, 'anggaran');
  var k = clip_(kategori, 40);
  var b = Math.max(0, Math.round(Number(batas) || 0));
  var r = findRow_(sh, 0, k);
  if (b === 0) { if (r > 0) sh.deleteRow(r); return { ok: true }; }
  if (r > 0) sh.getRange(r, 2).setValue(b);
  else sh.appendRow([k, b]);
  return { ok: true };
}

function addKategori_(ss, k) {
  if (!k || !String(k.nama || '').trim()) return { ok: false, error: 'nama kosong' };
  var sh = getSheet_(ss, 'kategori');
  var nama = clip_(k.nama, 40);
  if (findRow_(sh, 0, nama) > 0) return { ok: true, dup: true };
  sh.appendRow([nama, k.jenis === 'masuk' ? 'masuk' : 'keluar', clip_(k.ikon || 'dot', 20), clip_(k.warna || '#64748B', 9)]);
  return { ok: true };
}

/* ---------- Baca semua ---------- */
function readAll_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  return {
    ok: true,
    akun: rows_(getSheet_(ss, 'akun')).map(function (r) {
      return { nama: String(r[0]), jenis: String(r[1] || 'bank'), saldoAwal: Number(r[2]) || 0, warna: String(r[3] || ''), urutan: Number(r[4]) || 0 };
    }).filter(function (a) { return a.nama; }),
    transaksi: rows_(getSheet_(ss, 'transaksi')).map(function (r) {
      return {
        id: String(r[0]), tanggal: dateStr_(r[1]), jenis: String(r[2]), jumlah: Number(r[3]) || 0,
        akun: String(r[4] || ''), akunTujuan: String(r[5] || ''), kategori: String(r[6] || ''), catatan: String(r[7] || '')
      };
    }).filter(function (t) { return t.id; }),
    anggaran: rows_(getSheet_(ss, 'anggaran')).map(function (r) {
      return { kategori: String(r[0]), batas: Number(r[1]) || 0 };
    }).filter(function (b) { return b.kategori; }),
    kategori: rows_(getSheet_(ss, 'kategori')).map(function (r) {
      return { nama: String(r[0]), jenis: String(r[1] || 'keluar'), ikon: String(r[2] || 'dot'), warna: String(r[3] || '') };
    }).filter(function (k) { return k.nama; })
  };
}

/* ---------- Util ---------- */
function getSheet_(ss, key) {
  var def = SHEETS[key];
  var sh = ss.getSheetByName(def.name);
  if (!sh) {
    sh = ss.insertSheet(def.name);
    sh.appendRow(def.head);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, def.head.length).setFontWeight('bold');
  }
  return sh;
}
function rows_(sh) {
  var last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, sh.getLastColumn()).getValues();
}
function findRow_(sh, col, val) {
  var last = sh.getLastRow();
  if (last < 2) return -1;
  var vals = sh.getRange(2, col + 1, last - 1, 1).getValues();
  for (var i = 0; i < vals.length; i++) if (String(vals[i][0]) === val) return i + 2;
  return -1;
}
function delRowsWhere_(sh, col, val) {
  var r = findRow_(sh, col, val);
  if (r > 0) sh.deleteRow(r);
  return { ok: true };
}
function dateStr_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  return String(v || '').slice(0, 10);
}
function today_() { return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd'); }
function clip_(s, n) { return String(s == null ? '' : s).trim().slice(0, n); }
function checkToken_(t) {
  var token = PropertiesService.getScriptProperties().getProperty('TOKEN');
  return !!token && String(t || '') === token;
}
function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
