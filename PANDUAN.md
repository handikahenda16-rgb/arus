# Arus — Panduan Pasang (± 15 menit, gratis)

Arus adalah PWA pencatat keuangan yang datanya tersimpan di **Google Sheets milikmu sendiri**.
Isi paket:

```
web/            → upload ke GitHub Pages (index.html, sw.js, manifest.json, ikon, .nojekyll)
apps-script/    → Code.gs, ditempel ke Apps Script di spreadsheet-mu
```

Aplikasi juga bisa dipakai tanpa Sheets ("Mode lokal"). Semua yang dicatat di mode lokal
akan otomatis terkirim ke Sheets begitu kamu menyambungkannya.

---

## 1. Siapkan Google Sheets + Apps Script

1. Buka spreadsheet keuanganmu, atau buat yang baru di sheets.new.
   Arus **hanya menambah tab baru** (`Arus_Akun`, `Arus_Transaksi`, `Arus_Anggaran`,
   `Arus_Kategori`). Tab "Pemasukan" dan "Pengeluaran" yang lama tidak disentuh.
2. Menu **Ekstensi → Apps Script**. Hapus isi `Code.gs` bawaan, lalu tempel isi `apps-script/Code.gs`.
3. Klik ⚙️ **Setelan proyek** → zona waktu: **(GMT+07:00) Jakarta**.
4. Kembali ke editor, pilih fungsi **`setup`** di dropdown, lalu klik **Jalankan**.
   Izinkan aksesnya: *Lanjutan → Buka (tidak aman) → Izinkan*. Ini normal untuk skrip milikmu sendiri.
5. Buka **Log eksekusi**, lalu salin **TOKEN** yang muncul.
6. Klik **Terapkan → Deployment baru**:
   - Jenis: **Aplikasi web**
   - Jalankan sebagai: **Saya**
   - Yang memiliki akses: **Siapa saja**
7. Klik **Terapkan**, lalu salin **URL aplikasi web** (berakhiran `/exec`).

> Kalau nanti `Code.gs` diubah: **Terapkan → Kelola deployment → ✏️ → Versi: Baru → Terapkan**
> supaya URL-nya tetap sama.

## 2. Hosting gratis di GitHub Pages

1. Buat repository baru di GitHub, misalnya `arus`.
2. Upload **semua isi folder `web/`**, termasuk file `.nojekyll`.
3. Buka **Settings → Pages → Deploy from a branch → `main` / root → Save**.
4. Setelah 1–2 menit, aplikasi bisa dibuka di `https://<username>.github.io/arus/`.

## 3. Sambungkan aplikasi ke Sheets

1. Buka aplikasinya di HP (pakai Chrome).
2. Ketuk ⚙️ **Pengaturan**, lalu tempel **URL** dan **Token**.
3. Ketuk **Tes koneksi**, lalu **Simpan & sinkron**. Penanda di atas akan berubah jadi **Tersinkron**.
4. Di Chrome, buka menu ⋮ → **Tambahkan ke Layar utama**. Arus akan terbuka seperti aplikasi biasa.

## 4. Mulai pakai

- **Atur akun dulu.** Di tab Akun, tambahkan BRI, DANA, dan seterusnya, lalu isi **saldo awal** sesuai saldo aslinya.
  Isi juga saldo awal akun Tunai.
- **Catat cepat** (beranda). Contoh yang dipahami:
  - `makan 20rb sama bensin 30rb` → 2 transaksi
  - `gofood 48k pake dana` → keluar dari akun DANA
  - `fee edit video 750rb masuk bca` → pemasukan Freelance ke BCA
  - `tf 200rb dari bri ke dana` / `tarik tunai 500rb bri` → transfer
  - `bensin 1,5jt`, `Rp1.500.000`, `12,5rb`, `gocap`, `goceng` → nominal terbaca benar
  - Semua hasilnya muncul sebagai pratinjau dulu. Kamu bisa mengubah jenis, kategori, akun, dan jumlah sebelum menyimpan.
- **Investasi.** Tambah akun berjenis **Investasi** (misalnya Bibit, Ajaib, Emas) dan isi modal awalnya.
  - Beli atau setor dicatat sebagai transfer dari rekening, misalnya `beli reksadana 500rb pakai bca`.
  - Jual atau cairkan dicatat sebagai transfer sebaliknya, misalnya `cairkan bibit 300rb ke bca`.
  - Kalau nilainya naik atau turun, ketuk akunnya lalu pilih **Perbarui nilai investasi** dan isi nilai terkini dari aplikasi investasimu.
    Selisihnya dicatat sebagai *Hasil/Rugi Investasi* dan tidak dihitung sebagai pemasukan atau pengeluaran bulanan.
  - Beranda menampilkan **Total kekayaan** yang dipisah menjadi Kas & bank dan Investasi.
- **Anggaran.** Ketuk kategori di tab Anggaran untuk mengatur batas per bulan.
  Beranda akan memberi peringatan kalau pemakaian sudah ≥80%.
- **Offline.** Transaksi yang dicatat tanpa internet disimpan di HP, lalu dikirim otomatis ke Sheets begitu online.
  Penanda di atas menunjukkan berapa yang masih menunggu.

## Keamanan

- Siapa pun yang tahu **URL + token** bisa membaca dan menulis datamu, jadi jangan bagikan keduanya.
- Kalau token bocor, jalankan fungsi `gantiToken` di Apps Script, lalu masukkan token barunya di aplikasi.
- Aplikasi tidak punya PIN. Pakai kunci layar HP.

## Kalau ada masalah

| Gejala | Penyebab biasa |
|---|---|
| "Token salah" | Token tidak sama dengan yang ada di Log `setup` |
| "Gagal sinkron" / tes koneksi gagal | Akses deployment bukan "Siapa saja", atau URL bukan yang `/exec` |
| Tanggal di Sheets bergeser sehari | Zona waktu proyek Apps Script belum diatur ke Jakarta |
| Tampilan lama setelah update | Tutup lalu buka lagi aplikasinya. Kalau `index.html` diubah, naikkan juga `VERSION` di `sw.js` |
