## Style

* Monochrome
* Game layout full screen
* Small UI

## Struktur

* `index.html` — markup
* `style.css` — style
* `app.js` — logika Vue
* `tailwind.config.js` — konfigurasi Tailwind
* `data/**/*.csv` — 1 materi = 1 CSV; `data/lessons.csv` berisi daftar materi. Materi boleh dikelompokkan dalam subfolder, mis. `data/MNNI01/k/1-kata_ganti_dan_sapaan.csv` (ditampilkan sebagai `MNNI01 > k > 1-kata_ganti_dan_sapaan`)
* `update-lessons.py` — memperbarui daftar materi dari file CSV di `data/`

Jalankan lewat server lokal (mis. `python3 -m http.server`), karena CSV dimuat dengan `fetch` dan tidak bisa dibuka langsung dari `file://`.

Setelah menambah atau menghapus file materi, jalankan `python3 update-lessons.py`
dari folder `kartu`. Metadata materi yang sudah ada dipertahankan; entri untuk
file yang dihapus akan dibuang. Materi baru mendapatkan ID dan judul dari nama
file, kode MOD berikutnya, dan preview dari nilai pertama kolom `Jepang`.
Metadata ini dapat disunting langsung di `data/lessons.csv`.