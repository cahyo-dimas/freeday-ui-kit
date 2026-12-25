# Changelog

Semua perubahan penting dicatat di sini. Format longgar mengikuti
[Keep a Changelog](https://keepachangelog.com/); tiap versi = git tag.

**Kebijakan tipe (sejak 2.1.0).** Tipe publik yang **melebar** dihitung breaking meski runtime tak
berubah, karena yang gagal adalah build konsumen: `vue-tsc`/`tsc` menolak handler yang kemarin
benar. Perubahan seperti itu ditulis di bawah `### Changed: BREAKING (types)` — nama prop, tipe
lama → tipe baru, dan cara menyempitkannya — bukan di bawah `### Added`, betapapun aditifnya dari
sisi kit.

## [4.8.0] - 2026-12-25

**Preset identitas pertama, `ledger`.** Tanpa catatan app; pemicunya permintaan owner (B2 di `NEXT-UP.md` §5).
Preset adalah layar contoh lengkap dengan identitasnya sendiri, untuk disalin, bukan diimpor. Membangunnya
menemukan beberapa celah kit, dan yang tidak bisa diakali tanpa hack CSS diperbaiki di sini.

### Added
- **`presets/`, format preset identitas, dan preset `ledger`.** `presets/README.md` menjelaskan isi sebuah preset,
  cara mengadopsinya di vanilla, Vue, React dan Blazor, dan cara menambah preset baru. `presets/ledger/` berisi
  layar buku besar (register satu akun untuk satu bulan dengan detail jurnal): `identity.css`, brief yang terisi di
  `DESIGN.md`, halaman vanilla, `data.js` sebagai satu-satunya berkas yang diganti app dengan API-nya, dan
  `README.md`. `presets/demo-bar.js` adalah bar demo halaman vanilla dan tidak ikut disalin. Tidak ada entri
  `exports` baru. Layar yang sama untuk Vue, React dan Blazor ada di `examples/*-presets` (hanya di repo), dan
  `test/presets.test.mjs` serta `browser/preset-ledger.mjs` menjaga keempatnya.
- **Identitas `ledger` yang berwarna.** Preset ini menunjukkan bahwa komponen Freeday mengikuti tampilan milik app:
  violet di atas slate, satu font yang di-host sendiri (Plus Jakarta Sans variabel, subset Latin, lisensi OFL 1.1)
  untuk judul, teks dan angka, radius 6px sampai 16px, bayangan pendek, dan ikon Lucide di navigasi, tombol
  "Jurnal baru", ringkasan, dan state kosong, tidak cocok dan galat. Ringkasannya dibaca sebagai persamaan buku
  besar: Saldo awal + Total debit − Total kredit = Saldo akhir, empat sejajar mulai `md` dan dua kali dua di
  bawahnya. Font ikut dikirim di paket sebagai `presets/ledger/fonts.css`, `fonts/plus-jakarta-sans.woff2` dan
  `fonts/OFL.txt`, dimuat sebelum `identity.css`. Tidak ada permintaan ke CDN font atau origin lain.
- **`.fdy-icon-chip--tone-1` sampai `--tone-8`.** Ikon chip kini menerima warna kategori seperti avatar, chip dan
  badge, dari token `--tone-N-bg` dan `--tone-N-ink` yang sama, jadi gerbang kontras yang sudah ada ikut
  menjaganya. Tone menandai jenis, bukan tingkat: untuk sukses, peringatan dan bahaya tetap pakai modifier level.
- **`.fdy-table__nowrap`** menjaga sel tetap satu baris, misalnya nomor `JV-2026-0009-R` yang di kolom sempit patah
  di tanda hubungnya. Tabel bertipe menerima opsi kolom `nowrap` (Blazor `Nowrap`) dan `freeze` (Blazor `Freeze`).
  `freeze` membekukan deretan kolom di depan dengan kelas kit sendiri, mengukur sel header yang beku, dan mengisi
  `--fdy-freeze-left` tiap kolom, lagi setiap kali salah satunya berubah ukuran. Kolom beku sesudah kolom biasa
  melempar galat yang menyebut namanya.
- **Baris current di tabel.** `.fdy-table tbody tr[aria-current]` (selain `"false"` dan kosong) mendapat cat
  baris current daftar: wash `--color-primary-soft` dan bar 2px di sel pertama. `FdyTable` menerima `currentKey`
  (Vue, React) dan `CurrentKey` (Blazor); hanya baris dengan `rowKey` yang sama yang membawa `aria-current="true"`.
- **Region bottom nav opsional di `FdyAppShell`:** slot `bottomnav` (Vue), prop `bottomnav` (React),
  `BottomNavContent` (Blazor). Bila diisi, shell merender bar milik app sebagai anak terakhirnya dan menambah
  `fdy-app--has-bottomnav`. Bila kosong, keluarannya sama seperti sebelumnya.

### Changed
- **Sel beku kini mengecat wash baris current dan baris terpilih.** Sel `.fdy-table__freeze` mengecat permukaan
  buramnya sendiri, dan permukaan itu menutupi wash baris. Kini ia mengecat wash di atas permukaannya. Ini perubahan
  perilaku untuk tabel sticky bermarkup mentah juga: baris `aria-selected="true"` atau `aria-current` di tabel
  seperti itu kini tampak ter-wash sampai ke kolom bekunya.

### Fixed
- **`.fdy-page__columns` tidak lagi menyisakan kolom untuk rail yang tersembunyi.** Rail yang disembunyikan utilitas
  tampilan kit (`.fdy-hide-below-lg` dan seterusnya) dihitung tidak ada pada lebar ketika ia tersembunyi, jadi
  `__main` mengambil jalurnya. Panel detail dengan `.fdy-hide-below-lg` dulu membuat sepertiga lebar kosong antara
  `md` dan `lg`. Daftar pengecualiannya dibungkus `:where()`, jadi spesifisitas setiap aturan tetap seperti dulu.
- **Escape di `FdyModal` Vue, React dan Blazor.** Modal yang bisa ditutup kini melaporkan setiap Escape sebagai
  permintaan tutup, dan tetap terbuka selama app memegang `open` true. Dulu Escape kedua menutup dialog secara native
  karena Chrome hanya menghormati `cancel` yang dicegah sekali per aktivasi pengguna. Escape yang dipakai picker atau
  popover di dalam modal tetap milik widget itu, jadi tekanan pertama menutup widget dan berikutnya sampai ke modal.
- **`FdyModal` React tidak lagi menutup dua kali** saat dialog bersarang (misalnya daftar `FdyCfl`) tertutup:
  `cancel` dan `close` dari dialog lain diabaikan.
- **`closeLabel` di `FreedayToastOptions`.** `Freeday.toast()` sudah membaca `closeLabel` untuk nama tombol ×,
  tetapi `dist/freeday.d.ts` belum mendeklarasikannya, jadi app TypeScript tidak bisa mengirimnya tanpa melebarkan
  tipe. Kini ia `closeLabel?: string`.

### Untuk app
- Tabel sticky mentah yang memakai `aria-selected` atau `aria-current` kini menampilkan wash di sel bekunya. Bila
  app menambal ini sendiri, tambalannya bisa dihapus.
- Form di dalam `FdyModal` yang bertanya "Buang perubahan?" kini bisa menahan Escape berapa kali pun.

## [4.7.2] - 2026-12-18

Tanpa catatan app. Hanya dokumentasi; kode dan tampilan tidak berubah.

### Fixed
- **Lebar rentang tanggal satu field di `COMPONENTS.md` kini hasil ukur.** Dokumen menyebut 28 September sampai
  30 Desember sebagai pasangan terlebar, dengan lebar sekitar 0,4rem di atas yang diukur Chrome. Pasangan terlebar
  adalah tanggal 1 sebuah bulan sampai hari yang sama setahun kemudian, dan butuh 14,28rem (`id`) sampai 14,91rem
  (`en-US`). Saran memakai `--w-xl` di filterbar tetap, dengan sisa sekitar 3rem.

## [4.7.1] - 2026-12-18

Tanpa catatan app. Dari 4.6.0 sampai 4.7.0 halaman docs di GitHub Pages tampil kosong, dan contoh app di repo tidak
bisa dipasang. Semua tes tetap lulus karena tak satu pun membuka halaman itu atau membangun contohnya.

### Fixed
- **Docs live tidak lagi kosong.** Tanda kutip di `app's`, di dalam string JS bertanda kutip tunggal di
  `docs/index.html`, membuat seluruh script halaman gagal di-parse.
- **`docs/reference-screen.html` dan `docs/index.html` mendeklarasikan ikon sendiri.** Tanpa ikon, browser meminta
  `/favicon.ico` dari akar situs dan mendapat 404.
- **Contoh `vue-faktur` dan `react-faktur` bisa dipasang lagi.** Lockfile keduanya masih mencatat kit dengan nama
  sebelum rebrand, jadi `npm ci` gagal.
- **Contoh `react-faktur` lolos typecheck dan tidak crash saat picker pelanggan dikosongkan.** `onChange` dari
  `FdyCfl` kini menangani `null`. Array hanya datang dengan `multiple`, jadi kalau muncul, contoh itu melempar `TypeError`.

### Added: guards
- `browser/pages.mjs`: kedua halaman docs disajikan lewat HTTP seperti di GitHub Pages dan harus tergambar tanpa
  satu error pun, termasuk setelah bahasa, tema dan kerapatan diganti. Harness browser kini mencatat exception,
  `console.error` dan resource yang gagal dimuat sejak navigasi.
- `test/docs.test.mjs`: setiap script inline di docs harus bisa di-parse, dan setiap tautan relatif dan anchor `#`
  di dokumen Markdown dan HTML harus menunjuk ke tempat yang ada.
- CI memasang, men-typecheck dan membangun ketiga contoh. Contoh Blazor dibangun dengan `-warnaserror`.

## [4.7.0] - 2026-12-17

**Tanggal mengikuti `lang` terdekat.** Rilis minor dengan satu catatan app. Timeline, kalender dan datepicker membaca
`<html lang>` sekali saat script dimuat, jadi halaman yang mengganti bahasa tanpa memuat ulang tetap memakai format
tanggal lama. Pemicunya baris `LOCALE` di `NEXT-UP.md` §5, yang diputuskan dikerjakan tanpa menunggu app.

### Changed
- **`freeday-timeline.js`, `freeday-calendar.js` dan `freeday-datepicker.js`** memformat tanggal lewat `Intl` dalam
  `lang` terdekat dari root komponen, dibaca setiap kali menggambar. Begitu `lang` berubah di mana pun, setiap feed,
  kalender dan datepicker yang hidup digambar ulang, jadi app cukup mengganti atributnya. Panel datepicker yang sedang
  terbuka dibangun ulang dan fokus kembali ke sel yang sama. Berlaku di keempat stack, karena wrapper timeline dan
  kalender serta datepicker Blazor memakai enhancer ini.

### Added: guards
- `browser/locale.mjs`: region `lang="en"` di halaman `id`, pergantian `lang` halaman dan region, dan panel datepicker
  yang terbuka saat bahasa diganti.

### Untuk app
- Region dengan `lang` yang berbeda dari halamannya kini mendapat tanggal dalam bahasa region itu, bukan bahasa
  halaman. Atribut `lang` yang kosong dibaca sebagai `en`.
- `FdyDatepicker` Vue dan React tidak memakai enhancer dan tetap mengikuti prop `locale` atau `<html lang>`.

## [4.6.2] - 2026-12-17

Tanpa catatan app.

### Fixed
- **Error filter remote `FdyTimeline` Blazor tidak lagi hilang setelah abort.** Bridge mengubah setiap penolakan
  panggilan filter yang sudah dibatalkan kit menjadi `AbortError`, dan kit membuangnya. Error app yang sungguhan,
  misalnya request gagal, yang datang setelah chip diganti lagi jadi lenyap tanpa jejak. Kini bridge meneruskan
  penolakan apa adanya. `HandleFilter` menyelesaikan panggilan saat token `Cancellation` miliknya sendiri dibatalkan,
  karena pembatalan itu permintaan kit. Exception lain tetap sampai ke kit, termasuk pembatalan dari token lain.

## [4.6.1] - 2026-12-17

Tanpa catatan app.

### Fixed
- **`FdyTimeline` tidak lagi crash saat `types` menyusut.** Di Vue, React dan Blazor, seleksi yang disimpan wrapper
  sendiri (tanpa `v-model:selected`, `selected` atau `@bind-Selected`) melempar `selected holds "<tipe>"` begitu app
  membuang tipe yang sedang ditekan. Kini yang divalidasi hanya seleksi yang dikirim parent, dan nilai yang tidak
  punya tipe tetap melempar. Chip tipe yang dibuang ikut hilang. Kalau tipe itu kembali, chip-nya tampil tertekan
  lagi, karena seleksi yang disimpan wrapper tidak diubah.

## [4.6.0] - 2026-12-17

**Wrapper timeline aktivitas, dan tampilan lift resizer.** Rilis minor dengan catatan app. `FdyTimeline` kini ada untuk
Vue, React dan Blazor di atas feed vanilla 4.5.0. Pegangan resize yang terangkat tampil seperti pegangan yang difokus
di setiap input, dan Blazor bisa mengganti ketiga kalimat lift. Pemicunya fitur 4 di `NEXT-UP.md` §5 dan tiga baris
di §2.

### Added
- **`FdyTimeline` untuk Vue, React dan Blazor.** Menggambar feed dari `events` lewat `groupByDay`, dengan `types`,
  `selected` (`v-model:selected`, `onSelectedChange`, `@bind-Selected`), `filterMode` `local` atau `remote`, `hasMore`,
  `loadMore`, `filter`, `autoLoad`, `headingLevel` dan `today`. Isi butir datang dari slot `item` dan `details` (Vue),
  `renderItem` dan `renderDetails` (React), atau `ItemTemplate` dan `DetailsTemplate` (Blazor). Promise yang diberikan
  ke kit baru selesai setelah framework menggambar jawabannya, jadi kit menghitung dan memfokus event yang sudah ada di
  layar. Di Blazor Server ini diuji lewat sirkuit sungguhan. `groupByDay` dan tipenya juga diekspor dari entri Vue dan React.
- **Tipe Blazor:** `FdyTimelineEvent`, `FdyTimelineType`, `FdyTimelineLevel`, `FdyTimelineFilterMode` dan
  `FdyTimelineFilterRequest`, plus `FdyTimelineLayout.GroupByDay` yang diuji pada fixture yang sama dengan inti JS.
  `LoadMore` bertipe `EventCallback` dan `Filter` bertipe `EventCallback<FdyTimelineFilterRequest>`. Token
  `Cancellation` dibatalkan saat filter disusul perubahan lain atau saat komponen dibuang.
- **`onFilter(types, signal)`.** Saringan remote kini menerima `AbortSignal`. Perubahan berikutnya dan `destroy()`
  membatalkannya, dan `AbortError` dari panggilan yang dibatalkan kit dibuang tanpa pesan galat. Penolakan lain tetap
  ditampilkan dan dilempar ulang.
- **`--fdy-resizer-ring`** mengatur cincin fokus pegangan resize (bawaan `--focus-ring`). Varian aksen kini memakai
  `primary-strong`, karena cincin biasa hanya 2,98:1 di atas pita lime.
- **Blazor `FdyResizer` dan `FdyAppShell`:** parameter `LiftedText`, `PlacedText` dan `CancelledText`.

### Changed
- **Hari di feed timeline bukan lagi landmark.** `.fdy-timeline-feed__day` tetap `<section>`, tetapi tanpa
  `aria-labelledby`, jadi feed enam puluh hari tidak memenuhi daftar landmark. Navigasi heading tetap mencapai setiap
  hari.
- **Chip mati selama load more.** Chip saringan membawa `aria-disabled="true"` selama muat berjalan. Chip dengan
  `aria-disabled="true"`, di feed atau di mana pun, mengabaikan klik, Enter dan Space, dan tetap bisa difokus.
- Markup feed dicek sebelum feed masuk status sibuk, jadi markup rusak tidak meninggalkan feed sibuk. Kalau app gagal
  dan markup juga rusak, galat app yang dilempar ulang dan galat markup masuk ke konsol.
- **Pegangan resize yang terangkat (`[data-lifted]`) memakai tampilan fokus** di setiap input: pita, garis dan cincin.
  Sebelumnya, di layar sentuh, pegangan yang terangkat tampak seperti hover.

### Added: guards
- Timeline: 10 uji peramban vanilla baru (31 total), 7 uji untuk tiap wrapper Vue dan React, 3 uji bridge Blazor, 2 uji
  Blazor Server, 10 uji bUnit `FdyTimeline` dan 17 kasus `FdyTimelineLayout`. Resizer: 8 uji tampilan di
  `browser/resizer.mjs` dengan hover, Tab, tap dan knob sungguhan, plus uji bUnit untuk kalimat lift. Setiap uji sudah
  terlihat merah lewat kode yang belum ada atau lewat mutasi.
- Uji Blazor kini bebas peringatan xUnit1031.

### Untuk app
- Pembaca layar tidak lagi mengumumkan setiap hari sebagai region. Kit berhenti menulis `aria-labelledby` di hari dan
  id di judul hari, jadi tautan ke id `fdy-timeline-N-<tanggal>` tidak lagi menemukan apa pun.
- Chip saringan menolak tekan selama load more berjalan. Di dalam feed, kit yang memegang `aria-disabled` chip, jadi
  nilai yang disetel app akan ditimpa.
- `onFilter` remote menerima argumen kedua, `signal`. Fungsi satu argumen tetap jalan. Teruskan `signal` ke `fetch`
  supaya permintaan yang disusul ikut batal.
- Blazor: task `Filter` atau `LoadMore` yang berakhir cancelled dianggap jawaban oleh `ComponentBase`. Pembatalan yang
  bukan dari token `Cancellation`, misalnya timeout `HttpClient` (`TaskCanceledException`), harus dilempar ulang
  sebagai exception lain supaya feed menampilkan galat.
- Pegangan resize yang terangkat kini tampak seperti pegangan yang difokus. Di Chrome, `focus()` dari lift juga
  menyalakan `:focus-visible` setelah tap.
- `FdyTimeline` Vue dan React berjalan di atas enhancer, jadi tetap butuh `import '@cahyo-dimas/freeday'`.

## [4.5.0] - 2026-12-15

**Timeline aktivitas, jalur vanilla.** Rilis minor tanpa catatan app yang wajib. `.fdy-timeline` kini bisa jadi
riwayat sebuah record atau feed aktivitas: satu daftar per hari, saringan jenis event, dan "Load more". Wrapper Vue,
React dan Blazor menyusul di 4.6.0. Pemicunya fitur 4 di `NEXT-UP.md` §5.

### Added
- **`.fdy-timeline-feed` dan `freeday-timeline.js`.** `FreedayTimeline.render(el, events, opts)` menggambar feed
  dengan hari dan event terbaru di atas. Judul hari berbunyi `Today`, `Yesterday`, atau tanggal dari `Intl` sesuai
  `lang` halaman. Butir bisa punya `<details>` yang dapat dibuka, dan baris chip menyaring jenis event.
  `FreedayTimeline.init(el, { loadMore, onFilter })` memasang perilakunya di markup yang digambar stack lain, dan
  `initAll()` mengambil setiap feed yang tidak butuh callback. Keduanya mengembalikan `{ destroy }`.
- **Muat lebih banyak.** `loadMore()` mengembalikan promise `{ events, hasMore }`. Selama promise berjalan, feed
  membawa `aria-busy`, tombol berbunyi `Loading…` dengan `aria-disabled`, dan tekan berikutnya tidak mengirim apa pun.
  Setelah tombol ditekan, fokus pindah ke event baru pertama yang lolos saringan, atau ke tombol, atau ke event
  terakhir. `autoLoad` memuat halaman berikutnya saat ujung feed tergulir ke layar, dan memindahkan fokus hanya untuk
  menyelamatkannya. Satu kegagalan otomatis menghentikannya; sesudah itu hanya tombol yang memuat.
- **Saringan `local` atau `remote`.** `local` menyembunyikan jenis yang tidak dipilih dan hari yang jadi kosong.
  `remote` memanggil `onFilter(types)`, dan perubahan terakhir yang menang. Keduanya mengirim `fdy-timeline-filter`.
- **Live region** mengumumkan jumlah event yang dimuat atau tampil, lalu `All activity loaded.`. Kalimat yang sama dua
  kali berturut-turut tetap dibacakan ulang. Keenam belas kalimat diganti lewat `data-fdy-text-timeline-*` di root.
- **`@cahyo-dimas/freeday/timeline-layout`** (`groupByDay`, bertipe) mengelompokkan event per hari di stack mana pun.
  Salinan klasiknya `freeday-timeline-layout.js` (`window.FreedayTimelineLayout`).
- Kegagalan menampilkan `Could not load more activity.` atau `Could not apply the filter.`, mengubah tombol jadi
  `Try again`, dan melempar ulang galat app. Input yang salah (key ganda, `at` yang bukan waktu dinding, jenis tanpa
  chip, `remote` tanpa `onFilter`, `hasMore` tanpa `loadMore`) melempar `TypeError` atau `RangeError` sebelum halaman
  berubah.

### Changed
- `.fdy-timeline`: item terakhir yang masih terlihat kini juga kehilangan garis penghubung dan padding bawahnya, jadi
  saringan yang menyembunyikan item paling bawah tidak meninggalkan garis menggantung.

### Added: guards
- 21 uji peramban dengan input CDP sungguhan: menggambar, mengadopsi markup stack lain, muat lebih banyak lewat mouse
  dan papan ketik, tekan ganda, gagal lalu coba lagi, saringan lokal dan remote dengan jawaban yang datang tidak
  berurutan, autoLoad lewat gulir roda sungguhan, fokus, dan live region. `groupByDay` punya fixture emas. Setiap uji
  sudah terbukti merah, lewat kode yang belum ada atau lewat mutasi.

### Untuk app
- Tidak ada yang wajib diubah. Halaman yang memuat enhancer satu per satu dan ingin memakai feed memuat
  `freeday-timeline.js`, `freeday-timeline-layout.js` (untuk `render`) dan `freeday-chip.js`. `freeday.js` sudah
  memuat ketiganya.
- Di markup yang digambar app sendiri, saringan remote bisa mulai saat muat masih berjalan. App harus membuang jawaban
  muat yang datang setelah saringan berubah. Keputusan yang ditunda ke 4.6.0 dicatat di `NEXT-UP.md` §5.

## [4.4.0] - 2026-12-14

**Ubah ukuran tanpa seret.** Rilis minor dengan catatan app. Kedua pegangan resize kini bisa dipakai dengan satu
pointer tanpa menyeret (WCAG 2.5.7), dan pegangan sidebar shell berjalan di atas primitif `.fdy-resizer`. Pemicunya
baris resize di `NEXT-UP.md` §2.

### Added
- **Angkat lalu taruh** di `.fdy-resizer` dan `.fdy-app__resizer`. Klik atau tap yang bergeser paling jauh 3px
  mengangkat pegangan: ia mendapat fokus dan `data-lifted`, dan tepinya mengikuti mouse atau pen. Tekan tombol utama
  berikutnya menaruh tepi di titik itu. Tekan itu ditelan, jadi tautan atau tombol di bawahnya tidak ikut jalan.
  Tekan di tempat pegangan berada saat diangkat, Escape, atau fokus yang pindah membatalkan lift dan mengembalikan
  ukuran. Panah, Home dan End saat terangkat mengakhiri lift di ukuran baru. `fdy-resize`, `fdy-app-resize` dan
  laporan wrapper datang sekali, saat tepi ditaruh. Pegangan yang disembunyikan atau dihapus saat terangkat
  mengakhiri lift tanpa suara.
- **Tiga kalimat di live region sopan:** `Click where the edge should go, or press Escape to cancel.`,
  `Size {px} pixels.` dan `Resize cancelled.`. Gantinya lewat `data-fdy-text-resize-lifted`,
  `data-fdy-text-resize-placed` dan `data-fdy-text-resize-cancelled` di pegangan panel atau di root `.fdy-app`.
  `FdyResizer` dan `FdyAppShell` React menerimanya sebagai props, Vue meneruskannya sebagai atribut.

### Changed
- **Pegangan sidebar shell memakai primitif resizer.** `freeday-app-shell.js` tidak lagi punya kode seret, tombol dan
  klik ganda sendiri. Ia memasang `FreedayResizer` di pegangan pada tekan atau tombol pertama, jadi pegangan yang
  dirender ulang oleh Vue, React atau Blazor ikut terpasang. Di adapter core, `bindResizer` shell memanggil
  `bindPaneResizer`. Seret, panah, Home, End dan klik ganda berperilaku sama seperti di 4.3.0.

### Added: guards
- Uji peramban dengan input CDP sungguhan untuk angkat, taruh, batal (kotak pegangan, Escape, Tab, blur), pegangan
  yang disembunyikan atau dihapus saat terangkat, tekan di pegangan lain, klik ganda, teks override dalam dua ejaan,
  dan kalimat yang sama dua kali berturut-turut. Semuanya jalan di vanilla, Vue dan React; di Blazor yang diuji
  pegangan shell yang dirender ulang. Setiap uji sudah terbukti merah sebelum kodenya ditulis.

### Untuk app
- Halaman yang memuat enhancer satu per satu dan memakai `data-fdy-app-resizable` kini juga harus memuat
  `freeday-resizer.js`. Tanpa berkas itu, tekan atau tombol pertama di pegangan melempar `TypeError` yang menyebut
  namanya. `freeday.js` sudah memuat keduanya.
- Klik di pegangan yang tidak bergeser kini mengangkatnya, dan klik berikutnya menaruh tepi alih-alih mengenai target
  di bawahnya. Test e2e app yang mengklik pegangan lalu mengklik hal lain perlu menyesuaikan.
- App yang tidak berbahasa Inggris memberi ketiga atribut `data-fdy-text-resize-*` di pegangan panel dan di root
  `.fdy-app`. Blazor belum bisa menyetelnya; celah itu dicatat di `NEXT-UP.md`.

## [4.3.0] - 2026-12-14

**Pegangan resize 24px, noir terang, card sebagai kontrol, dan sapuan deskripsi modifier.** Rilis minor tanpa
catatan app. Semua isinya cacat yang ditemukan kit sendiri, termasuk `NEXT-UP #15`.

### Added
- **Token `--target-min`** (24px), batas WCAG 2.5.8 untuk target pointer yang tidak bisa mengandalkan jarak ke target
  lain. Nilainya px, jadi tidak ikut mengecil di `data-density="compact"` atau di app yang ukuran font dasarnya di
  bawah 16px.
- **`soft` di `$primaries`**, pasangan `softDark` untuk tema terang: sebuah palet boleh menyebut wash terpilihnya
  sendiri. Build menolak palet yang punya `soft` tanpa `softDark`, sebab blok paletnya juga berlaku di tema gelap.

### Fixed
- **Hit area pegangan resize kini 24px** (`.fdy-resizer` dan `.fdy-app__resizer`). Di 4.2.0 lebarnya 8px, dan
  pegangan hanya lolos WCAG 2.5.8 bila tidak ada target lain dalam lingkaran 24px di titik tengahnya. Baris tombol
  `.fdy-list--flush` di panel sebelahnya, pola yang dianjurkan `#152`, sudah cukup untuk menggagalkannya. Kini
  elemen pegangan itu sendiri yang jadi hit area. Margin negatif menjaganya tetap tidak memakan tempat, dan ia hanya
  memanjang ke kanan atau ke bawah garis. Sisi sebelum garis dibiarkan karena di sana scrollbar panel berada: hit
  area 4.2.0 menutup 4px terakhir scrollbar itu, dan klik di situ tidak menggulir. Pita dan garis tampil seperti
  sebelumnya.
- **Noir terang membedakan opsi terpilih dari opsi yang di-highlight.** `primary-50` noir adalah `neutral.100`, warna
  yang sama dengan `surface-3`, latar highlight setiap opsi listbox, menu, dan chip, jadi keduanya hanya dibedakan tebal
  huruf. Noir kini memakai wash 14% dari `neutral.900`. Jaraknya dari `surface-3` 1,17, sama dengan noir gelap sejak
  `#128`, dan teks muted di atasnya 4,93:1. Ini nilai noir kedua yang bergeser dari snapshot 3.20.0.
- **`.fdy-card--button` me-reset padding tombol bawaan peramban.** Padding `1px 6px` dari Chrome dulu tersisa dan
  menggeser isi card-tombol dibanding card `<article>`.
- **`.fdy-card--interactive` yang `disabled` kini meredup** dengan kursor not-allowed, seperti `--button`. Dulu ia
  hanya kehilangan hover-lift.

### Added: guards
- Pegangan resize: kelima pegangan di fixture diukur dengan `elementFromPoint` (tidak ada hit sebelum garis, ada di
  0 sampai 23px sesudahnya, tidak ada di 24px, item berikutnya mulai tepat di tepi), lalu satu tekan mouse sungguhan
  di scrollbar panel tetangga harus menggulirnya tanpa melaporkan resize.
- Gerbang kontras mengukur jarak wash terpilih noir dari `surface-3` di kedua tema, bukan hanya gelap.
- Padding card-tombol dan redup ketiga bentuk card yang dinonaktifkan dibaca dari computed style.

Ketiganya sudah terbukti merah di kode 4.2.0.

### Docs
- **Sapuan deskripsi modifier di `COMPONENTS.md`** (`#15`). Setiap modifier dicocokkan dengan deklarasinya, dan
  tujuh belas kalimat dibetulkan. Yang paling mungkin membuat app membangun ulang varian yang sudah ada:
  - `.fdy-form-grid` mengisi kolom 14rem sebanyak yang muat, jadi bisa tiga atau empat kolom. Dokumen menyebutnya
    dua kolom.
  - `--actions-inline` menaruh aksi tepat sesudah field terakhir. Titik bungkus bar tidak berubah.
  - Scroller di dalam `.fdy-app__main--flush` butuh `flex:1; min-height:0; overflow:auto`. Tanpa itu ia memanjang
    mengikuti isinya dan terpotong.
  - `--cfl` juga membuat body modal tanpa padding dan tidak menggulir, dengan footer `space-between`.
  - `--static` tetap `min-height:100vh`, dan panel `--nav-overlay` selalu 16rem.
  - `--primary` di app bar hanya mewarnai `.fdy-btn--ghost` dan `.fdy-nav__item`.
  - Resep kembali ke strip di tab tegak menghasilkan deret pil, dan dokumen kini menyebut apa lagi yang harus
    dipulihkan.
  - `fdy-board__lane--unassigned` adalah hook penamaan tanpa gaya. Kit mengenali lajur itu dari `data-lane` yang
    tidak ada.
  - Pengecualian modifier yang ditulis tanpa kelas bloknya ada dua: `.fdy-input-group__addon--icon` dan
    `.fdy-resizer--accent`.
- `docs/index.html` menyebut `--ghost --primary` membawa tinta aksen. Tepinya tetap netral sampai di-hover.

### Untuk app
- Kontrol yang berada kurang dari 24px dari pegangan resize, di sisi sesudah garis, kehilangan klik di area itu.
  Beri isi panel itu padding minimal 24px dari tepi; `.fdy-app__main` sudah 32px.
- Hapus override `padding` pada `.fdy-card--button` dan override redup untuk card `--interactive` yang `disabled`.
- App bertema noir terang: latar opsi dan baris terpilih kini lebih gelap. Perbarui snapshot visual yang
  memuatnya.
- Layar yang mengandalkan `.fdy-form-grid` berhenti di dua kolom perlu membatasi lebarnya sendiri.

## [4.2.0] - 2026-12-08

**Header menu, grup berlabel, trigger nonaktif, pengubah ukuran panel, chart dan daftar di dalam panel, number field.** Rilis minor dari catatan `#149` sampai `#154`.
Spec: `docs/superpowers/specs/2026-12-08-v4-2-menu-header-design.md`.

### Added
- **Header menu** (`#149`). `<li role="none" class="fdy-menu__header">` sebagai anak pertama menu memuat konten
  bebas: nama, email, lencana peran. Ia bukan item: panah melewatinya, kliknya tidak memilih dan tidak menutup, dan
  `aria-describedby` menu menunjuk ke sana. `FdyMenu` menerimanya lewat slot `header` (Vue), prop `header` (React)
  dan `HeaderContent` (Blazor). Di Vue dan React, slot atau node yang tidak merender apa pun tidak menghasilkan header.
- **Grup berlabel** (`#149`). `.fdy-menu__label` di depan `<ul role="group">` menamai grupnya lewat
  `aria-labelledby`, dan radio di dalamnya satu set. Di `FdyMenu` barisnya `{ group, items }` (tipe `FdyMenuGroup`,
  `items` kini `FdyMenuRow[]`), di Blazor `FdyMenuItem.Group(label, items…)`. Kunci harus unik di seluruh menu, grup
  hanya berisi item, dan labelnya tidak boleh kosong. Pelanggaran melempar `Error` (Vue, React) atau
  `ArgumentException` (Blazor) yang menyebut kunci atau grupnya.
- **`triggerDisabled`** di `FdyMenu` dan `FdyPopover` (`#149`, Blazor `TriggerDisabled`). Trigger menjadi tombol
  `disabled` bawaan. Bila nilainya berubah menjadi `true` saat panel terbuka, wrapper menutup panel dan melaporkan
  `false`, sebab menu akan tetap terbuka di balik trigger yang mati dan fokus pindah dari menu ke body.
- **Knob tampilan resizer** (`#150`): `--fdy-resizer-color`, `--fdy-resizer-w` dan `--fdy-resizer-band`, dibaca
  oleh `.fdy-app__resizer` dan `.fdy-resizer`. `.fdy-resizer--accent` memberi garis `--color-primary-strong` di atas
  pita `--color-primary-soft`, dipasang di pegangan itu sendiri atau di leluhur mana pun. Tanpa knob, pegangan shell
  tampil persis seperti di 4.1.0.
- **Pengubah ukuran panel** (`#150`): `.fdy-resizer` dan `freeday-resizer.js` untuk tepi panel mana pun
  (`data-fdy-resizer-edge`), dengan aturan pegangan shell: seret, panah sumbunya (16px), Home dan End ke batas, klik
  ganda kembali ke bawaan, dan satu `fdy-resize` saat ukuran berhenti. Ukuran ditulis sebagai custom property di
  elemen induk. `FreedayResizer.setSize` menerapkan ukuran yang disimpan app. `FreedayResizer.init(root)` melempar
  pada pegangan salah konfigurasi pertama, sedangkan `initAll(root)` menjalankan pemindaian yang sama dan melaporkan
  tiap pegangan yang salah lewat `reportError`. Wrapper `FdyResizer` ada di Vue (`v-model:size`), React (`size` dan
  `onSizeChange`) dan Blazor (`@bind-Size`).
- **Knob tinggi plot chart** (`#151`): `--fdy-chart-plot-max-h` (bawaan `none`) dan `--fdy-chart-plot-ratio` (bawaan
  `16 / 9`), dibaca `.fdy-chart-xy__plot` dan boleh dipasang di chart atau leluhur mana pun. Dengan batas tinggi,
  lebar plot tetap penuh dan ukuran tick tidak berubah. Tanpa knob, plot tampil seperti di 4.1.0.
- **`format="count"`** (`#151`, Blazor `Format="count"`) untuk satuan utuh. Tick, tooltip, dan nilai lain ditulis
  sebagai bilangan bulat, dan sumbu y memakai langkah bulat (deret 0 dan 1 mendapat `0, 1`, bukan `0,25`, `0,5`,
  `0,75`). Format lain memakai sumbu yang sama seperti sebelumnya. Tipe `format` di Vue dan React ikut melebar.
- **Daftar rata dan baris berkelompok** (`#152`). `.fdy-list--flush` membuang border, radius, latar, dan klip daftar
  supaya ia mengisi panel yang sudah punya tepi dan scroll sendiri. Pembatas baris, hover, cincin fokus, dan baris
  aktif tetap, karena semuanya ada di baris. `.fdy-list__group` (item daftar) dengan `.fdy-list__grouphead` dan satu
  daftar bersarang yang dinamai judulnya lewat `aria-labelledby` mengelompokkan baris. Garis jatuh di atas grup yang
  menyusul item lain dan di antara baris sebuah grup. Baris yang lebih padat tak butuh pengubah:
  `data-density="compact"` sudah menyetel padding baris ke 12px kali 16px.

- **Warna `neutral` untuk chart** (`#154`). `color` dan `colors` menerima `neutral` untuk kategori yang bukan kabar
  baik dan bukan kabar buruk, misalnya dokumen terhapus di donut status. Ia memakai `--color-text-subtle`, abu-abu
  yang sama dengan titik `.fdy-status` polos, tanpa token baru. Pasangannya dengan `--color-surface` dijaga gerbang
  kontras 3:1 di kedua tema dan di ketiga ramp neutral.

### Changed
- **`FdyMenu` Blazor memeriksa kuncinya sendiri** (`#149`) dan melempar `ArgumentException` untuk kunci ganda, juga
  di level atas. Di 4.1 yang melempar adalah renderer Blazor.
- **`FdyMenuItemKind` Blazor mendapat `Group`** (`#149`), jadi ekspresi `switch` atas `Kind` tanpa cabang default kini
  memberi CS8509 dan build dengan warnings-as-errors gagal; tambahkan cabang default.

### Fixed
- **Tombol langkah isian angka mengikuti nilai yang diisi lewat kode** (`#153`). Vue, React, dan Blazor menulis
  properti `value` input tanpa event apa pun, sehingga tombol minus tetap mati saat nilai naik dari 0 ke 3 dan tetap
  hidup saat turun kembali ke 0. `freeday-number.js` kini membungkus setter `value` dan `valueAsNumber` milik input
  itu sendiri dan menyinkronkan tombol sesudahnya, dan `setAttribute('value')` pada isian yang belum disentuh
  pengguna ikut menyinkronkan. Nilai yang diisi lewat kode tetap tidak memicu `input` atau `change`, sama seperti di
  platform. Batasnya: `form.reset()` mengubah nilai tanpa memanggil setter, jadi tombol tidak ikut. Bila enhancer
  mengklaim input hasil render server sebelum React melakukan hydrate, `onChange` React menyala pada setiap event
  `input` walau nilainya sama. Semua jalur yang terdokumentasi menginisialisasi sesudah mount, jadi batas ini hanya
  menyentuh app yang memanggil `initAll()` sebelum `hydrateRoot`.

### Untuk app
- Ganti menu akun tulisan sendiri di atas `FdyPopover` dengan header `FdyMenu`.
- Kembalikan label cakupan ke dalam menu sebagai grup (`{ group, items }`, Blazor `FdyMenuItem.Group`).
- Hapus tombol nonaktif cadangan di samping `FdyMenu` atau `FdyPopover`, lalu pakai `triggerDisabled`.
- Hapus override `.fdy-app__resizer::after`, lalu pakai knob `--fdy-resizer-*` atau `.fdy-resizer--accent`.
- Ganti pengubah ukuran panel tulisan sendiri dengan `.fdy-resizer` atau `FdyResizer`.
- Hapus override `.fdy-chart-xy__plot { max-height }`, lalu pakai `--fdy-chart-plot-max-h`. Pasang `format="count"`
  pada chart yang isinya bilangan bulat.
- Ganti pembungkus kotak dan pembatas `.mailrow` tulisan sendiri di panel master-detail dengan `.fdy-list--flush`,
  grup baris, dan `data-density="compact"`.
- Ganti warna `chart-7` yang dipakai sebagai pengganti kategori netral dengan `neutral`.
- Hapus resync manual atau komentar penyiasat `#153` di sekitar isian `[data-fdy-number]` yang diikat ke state.

## [4.1.0] - 2026-12-08

**Region shell, header halaman, peran item menu.** Rilis minor dari catatan `#146`, `#147` dan `#148`, ditambah satu
permintaan owner untuk scrim modal dan drawer. Spec: `docs/superpowers/specs/2026-12-08-v4-1-shell-page-menu-design.md`.

### Added
- **`FdyAppShell` tanpa judul** (`#146`). `<h1 class="fdy-app__title">` hanya dirender bila ada judul, jadi topbar bisa
  memuat breadcrumb.
- **Shell tanpa topbar** (`#146`): `showTopbar` (Blazor `ShowTopbar`) dan `.fdy-app--no-topbar`. Tombol apa pun dengan
  `data-fdy-app-toggle` di dalam shell menjadi tombol nav di keempat jalur, lengkap dengan `aria-expanded`,
  `aria-controls` dan fokus yang kembali. Tombol yang dirender belakangan langsung mendapat state-nya.
- **Banner dan main tanpa padding** (`#146`). `.fdy-app__banner` (slot `banner`, Blazor `BannerContent`) menempel di
  bawah topbar pada tinggi `--fdy-app-topbar-h`. `.fdy-app__main--flush` (`mainFlush`, `MainFlush`) menahan halaman
  agar tidak bergulir, sehingga scroller di dalamnya yang bergulir.
- **Sidebar yang bisa dilebarkan** (`#146`). `data-fdy-app-resizable` (`resizable`, `Resizable`) memasang
  `.fdy-app__resizer` dengan `role="separator"`. Seret, panah (16px), Home dan End ke batas, klik ganda kembali ke
  bawaan. Batasnya `data-fdy-app-sidebar-min` dan `-max` (192 dan 480). Lebar dilaporkan lewat `fdy-app-resize` saat
  berhenti, dan seretan hanya melapor sekali di akhir bila lebarnya berubah. Lebar disimpan oleh app:
  `v-model:sidebarWidth`, `sidebarWidth` dengan `onSidebarWidthChange`, `@bind-SidebarWidth`, atau
  `FreedayAppShell.setWidth(root, px)`, yang melempar `TypeError` untuk string atau angka tak terhingga.
- **Item menu `menuitemradio` dan `menuitemcheckbox`** (`#148`). Radio membentuk satu set per `role="group"` (atau per
  menu) dan menutup menu; checkbox berbalik dan menu tetap terbuka. Menu yang memuat salah satunya mendapat kolom
  centang 1rem di setiap item.
- **Event dan API menu** (`#148`): `fdy-menu-open`, `fdy-menu-close` (dengan `reason`) dan `fdy-menu-select`, semuanya
  bisa dibatalkan, serta `FreedayMenu.open(root)` dan `FreedayMenu.close(root)`. Tab menyembunyikan menu tanpa memindahkan
  fokus, item `aria-disabled="true"` tetap bisa difokus dan tidak melakukan apa-apa, dan menu bersarang menangani
  klik dan tombolnya sendiri.
- **`FdyMenu`** di Vue, React dan Blazor (`#148`): item dari props (`FdyMenuItem`), `v-model:open`, `open` dengan
  `onOpenChange`, atau `@bind-Open`, dan key item lewat `select`, `onSelect` atau `OnSelect`. Isi item bisa diganti
  lewat slot `item`, `renderItem` atau `ItemTemplate`. Key item kembar melempar error, dan `disabled` jadi atribut
  `disabled` asli. Nama aksesibel trigger lewat `triggerLabel` (Blazor `TriggerLabel`), sama dengan `FdyPopover`.
- **Knob scrim modal dan drawer** (permintaan owner 2026-12-08): `--fdy-modal-scrim` (warna) dan
  `--fdy-modal-scrim-blur` (panjang, `0` untuk tanpa blur), dipasang di `:root`, di leluhur dialog, di satu dialog,
  atau lewat `element.style.setProperty`. Tanpa keduanya scrim persis seperti sebelumnya.

### Changed
- **`.fdy-page__header` membungkus di ambang** (`#147`). Aksi turun ke baris sendiri hanya bila judul akan lebih sempit
  dari `--fdy-page-heading-min` (bawaan `16rem`). Aksi duduk di garis bawah, jadi `.fdy-field` berlabel sejajar dengan
  tombol di sebelahnya.
- **`FreedayMenu.init(root)` kini init eksplisit** yang mengembalikan boolean, seperti `FreedayPopover.init`, dan
  mengikat juga di dalam `data-fdy-ignore`. `[data-fdy-menu]` tanpa trigger atau daftar tidak lagi dicap ready, jadi
  kini muncul di peringatan un-hydrated.
- Shell mentah tidak lagi berhenti total tanpa `.fdy-app__navtoggle`, dan sidebar mendapat `id` bila belum punya,
  untuk `aria-controls`.
- **Shell pembungkus tanpa judul tidak lagi merender `<h1>` kosong** (`#146`). `<h1>` itu membawa
  `margin-right:auto`, jadi isi topbar yang bergantung padanya kini bergeser ke kiri. Pasang `.fdy-toolbar__spacer`
  di tempat isi itu harus duduk di kanan.
- **Shell mentah: setiap `.fdy-app__navtoggle` di dalam shell kini tombol nav** (`#146`). Di 4.0 hanya yang pertama.
  App mentah yang memasang sendiri tombol navtoggle kedua dengan `setVisible(root, !isVisible(root))` kini membalik
  dua kali per klik.
- **Jarak `.fdy-page__header` berubah** (`#147`): dari 16px ke segala arah menjadi 24px antarkolom dan 12px antarbaris.

### Untuk app
- Ganti shell tulisan sendiri dengan `FdyAppShell` atau `data-fdy-app`: breadcrumb di topbar, tanpa topbar, banner,
  main tanpa padding dan sidebar yang bisa dilebarkan kini ada di kit.
- Ganti header halaman tulisan sendiri dengan `.fdy-page__header`.
- Ganti hook atau composable menu yang kamu tulis sendiri, atau menu centang buatan sendiri, dengan `FdyMenu`, atau
  `data-fdy-menu` dengan item radio dan checkbox.
- Shell pembungkus tanpa judul: bila isi topbar harus tetap di kanan, tambahkan `.fdy-toolbar__spacer`.
- Shell mentah dengan navtoggle kedua yang kamu pasang sendiri: hapus handler `setVisible(root, !isVisible(root))`
  itu, karena kit kini sudah menanganinya.
- Cek tata letak `.fdy-page__header`: jarak 24px antarkolom dan 12px antarbaris menggantikan 16px.

## [4.0.0] - 2026-12-08

**Bawaan yang tenang.** Rilis mayor dari catatan `#145`: aksen muncul di tombol sekunder, badge polos dan
avatar polos, jadi biru tidak lagi berarti "tekan yang ini". Ikut juga semua yang dikumpulkan `NEXT-UP.md` §4 untuk
4.0. Spec: `docs/superpowers/specs/2026-12-07-v4-quiet-defaults-design.md`.

### Changed: BREAKING
- **`.fdy-btn--ghost` netral** (`#145`). Tintanya `--color-text` di atas `--color-surface` dengan tepi
  `--color-border-strong`, dan hover-nya `--color-surface-2`. Ghost beraksen 3.x kini `fdy-btn--ghost fdy-btn--primary`.
  State ditekan (`aria-pressed`), `--ghost --danger`, `--ghost --success`, ghost di `.fdy-appbar--primary` dan
  `.fdy-btn--text` tidak berubah. Tombol ghost milik kit ikut netral: tombol Pindah dan toolbar kalender, `FdyCfl`,
  `FdyPopover`, `FdyTable`, `FdyTableFilter`, dan tombol reset filter `freeday-table.js`.
- **`.fdy-badge` tanpa modifier netral** (`#145`): `--color-surface-3` di bawah `--color-text`. Tepi 1px-nya tetap,
  kini transparan, begitu juga bayangannya, jadi kotaknya sama dengan badge level di sebelahnya. Level, tone,
  `--outline` dan `.fdy-badge-ov` tidak berubah.
- **`.fdy-avatar` tanpa modifier netral** (`#145`), dengan pasangan warna yang sama. Tone tidak berubah.
- **Hover `.fdy-table` hanya di baris yang bisa diaktifkan** (`#16`, `#064` di penomoran 3.x). Baris tanpa
  `.fdy-table__row--activatable` tidak lagi diberi tint, termasuk baris yang klik barisnya mati dan aksinya cuma tombol
  di sel. Tombol itu tetap punya hover sendiri. Tabel data polos tanpa baris yang bisa diaktifkan kehilangan hover-nya;
  zebra tetap menjaga mata di satu baris. `.fdy-table--hover-actionable` dihapus. App yang masih menulisnya mendapat
  bawaan, yang perilakunya sama.
- **`hoverActionable` (Vue, React) dan `HoverActionable` (Blazor) di `FdyTable` dihapus.** Gantinya `hoverAll` dan
  `HoverAll`, `false` sebagai bawaan.
- **Mode bulan `FdyDatepicker` dihapus dari wrapper.** Prop `mode` (Vue, React) dan tipe `FdyDatepickerMode` yang
  diekspor entri React hilang. Di Blazor, parameter `Mode` dan enum `FdyDatepickerMode` hilang. Gantinya
  `FdyMonthpicker`. Jalur mentah tetap `data-mode="month"`.

### Added
- `.fdy-btn--primary`, yang hanya bermakna bersama `--ghost` (garis aksen). Di tombol solid ia tidak mengubah apa pun.
- `.fdy-badge--primary` dan `.fdy-avatar--primary`, tampilan bawaan 3.x dalam satu class.
- `.fdy-table--hover-all`, `hoverAll` (Vue, React) dan `HoverAll` (Blazor): hover di semua baris lagi, kolom beku ikut,
  persis seperti tabel 3.x tanpa `--hover-actionable`.

### Fixed
- **Ghost di `.fdy-appbar--primary` tidak lagi tumbuh tepi dan bayangan saat hover.** `.fdy-btn--ghost:hover` menang
  lewat urutan sumber atas aturan bar, jadi tombol itu mendapat garis dan bayangan padahal komentar bar selalu
  bermaksud wash terang tanpa tepi. Aturan hover bar kini mengatur `border-color:transparent` dan `box-shadow:none`.

### Catatan
- `--chart-1` tetap tidak mengikuti `data-primary`. Palet chart bersifat kategoris, delapan warna yang dijaga berbeda
  satu sama lain di kedua tema, dan seri 1 yang ikut palet primary bisa bertabrakan dengan seri lain di sebagian dari
  18 palet. `USAGE.md` §5 menjelaskan cara app menimpanya kalau mau, dengan pemeriksaan bedanya jadi tanggung jawab app.
- Tidak ada token baru dan tidak ada pasangan kontras baru. Semua bawaan baru memakai `--color-text` di atas
  `--color-surface`, `-2` atau `-3`, yang sudah dijaga `test/contrast.test.mjs` di kedua tema dan di bawah semua
  pilihan netral.

### Untuk app
- Tombol ghost yang memang dimaksudkan beraksen: `class="fdy-btn fdy-btn--ghost"` → `class="fdy-btn fdy-btn--ghost fdy-btn--primary"`.
  Ghost lainnya biarkan; netral memang maksudnya.
- Badge yang harus tetap beraksen: `class="fdy-badge"` → `class="fdy-badge fdy-badge--primary"`.
- Avatar yang harus tetap beraksen: `class="fdy-avatar"` → `class="fdy-avatar fdy-avatar--primary"`.
- `fdy-table--hover-actionable` boleh dibuang; tanpa class itu perilakunya sama.
- Tabel yang ingin hover di semua baris: tambah `fdy-table--hover-all`. Di wrapper: Vue `:hover-all="true"`, React
  `hoverAll`, Blazor `HoverAll="true"`.
- `:hover-actionable="true"` (Vue), `hoverActionable` (React) dan `HoverActionable="true"` (Blazor): hapus prop-nya.
- Bulan di Vue: `<FdyDatepicker v-model="bulan" mode="month" />` → `<FdyMonthpicker v-model="bulan" />`.
- Bulan di React: `<FdyDatepicker value={bulan} onChange={setBulan} mode="month" />` →
  `<FdyMonthpicker value={bulan} onChange={setBulan} />`. Hapus impor `FdyDatepickerMode`.
- Bulan di Blazor: `<FdyDatepicker @bind-Value="bulan" Mode="FdyDatepickerMode.Month" />` →
  `<FdyMonthpicker @bind-Value="bulan" />`. `#pragma warning disable CS0618` yang hanya ada untuk `Mode` boleh dibuang.
- `mode="day"` dan `Mode="FdyDatepickerMode.Day"` cukup dihapus; tanpa keduanya datepicker tetap pemilih hari.
- Saat pindah ke `FdyMonthpicker`, buang `prevMonthLabel`, `nextMonthLabel` dan `chooseMonthLabel` (Blazor:
  `PrevMonthLabel`, `NextMonthLabel`, `ChooseMonthLabel`): panah di sebelah grid bulan melangkah setahun. Prop lainnya
  sama.
- Vue, dan React yang ditulis dengan JS biasa, tidak error pada `mode="month"` yang tertinggal di `FdyDatepicker`.
  Atributnya jatuh lewat, pemilihnya jadi pemilih hari, nilai `YYYY-MM` yang ada tampil kosong, dan satu pilihan
  menulis `YYYY-MM-DD`. Cari `mode="month"` di kode dan ganti dengan `FdyMonthpicker` sebelum naik versi. React dengan
  TypeScript mendapat error kompilasi.
- Blazor: `Mode` di `FdyDatepicker` dan `HoverActionable` di `FdyTable` yang tertinggal masih lolos kompilasi tetapi
  melempar `InvalidOperationException` saat render. Begitu juga `PrevMonthLabel`, `NextMonthLabel` dan
  `ChooseMonthLabel` yang terbawa saat `FdyDatepicker` diganti `FdyMonthpicker`, karena ketiganya hanya ada di pemilih
  hari. Hapus semuanya.
- Jalur mentah: tabel yang barisnya dibuat bisa diklik oleh app sendiri harus menambahkan `fdy-table__row--activatable`
  ke baris itu, kalau tidak hover-nya hilang.

## [3.39.1] - 2026-12-07

Dua catatan dari sebuah app konsumen yang naik ke 3.39.0.

### Fixed
- **`FdyCalendar.vue` lolos `vue-tsc` dengan `strict: true`** (`#144`). Tiga `:datetime` mengikat `string | null`,
  sedangkan atribut `datetime` bertipe `string | undefined`. `v-if` di elemen yang sama mempersempit panggilan
  `item(k)` yang pertama saja, jadi `vue-tsc` app gagal walau app tidak memakai kalender, karena `index.d.ts`
  mengekspor ulang semua SFC dan `skipLibCheck` hanya melewati berkas `.d.ts`. Markup yang dirender tidak berubah.
- **`<img>` di `.fdy-app__brand-mark`** (`#143`) kini setinggi 1.5rem dengan lebar mengikuti gambarnya, sama seperti
  di `.fdy-appbar__brand` sejak 3.38.0, dan kotaknya ikut melebar. Sebelumnya hanya `svg` yang diukur, jadi gambar
  tampil di ukuran aslinya dan meluap.

### Catatan
- CI kini menjalankan `vue-tsc` dengan `strict: true` atas wrapper Vue, dari sudut pandang app
  (`npm run typecheck:vue`, `tools/vue-strict/`). Pemeriksaan ini punya TypeScript 5.9 sendiri karena `vue-tsc`
  belum mendukung TypeScript 7 yang dipakai repo ini.

### Untuk app
- App yang menunggu 3.39.1 untuk build `vue-tsc` strict bisa naik langsung; tidak ada perubahan API.
- App yang menambahkan aturan `.fdy-app__brand-mark > img` sendiri bisa membuangnya.

## [3.39.0] - 2026-12-07

**Memindah acara di kalender.** Fitur 2 dari daftar owner, rilis ketiga dan terakhirnya. Spec:
`docs/superpowers/specs/2026-12-05-event-calendar-design.md` §8. Dengan `data-fdy-calendar-move` di root (`movable` di
Vue dan React, `Movable` di Blazor), acara bisa dipindah ke tanggal lain lewat seret atau papan ketik. Yang berubah
hanya tanggalnya: jam, `allDay` dan `end` yang null tetap seperti ditulis. Kit tidak mengubah data. Ia melaporkan
perpindahan, lalu app menerapkannya dan merender ulang.

### Added
- **Seret** di tampilan Bulan pada lebar 600px ke atas: geser lebih dari 6px dengan mouse, atau tahan 250ms dengan
  jari (nilai yang sama dengan sortable). Bar beberapa hari dipegang pada tanggal di bawah pointer. Ghost mengikuti
  pointer, dan diam di atas Sebelumnya atau Berikutnya selama 700ms mengganti bulan sementara seretan berlanjut. Klik
  tanpa pergeseran tetap membuka acara.
- **Angkat lewat papan ketik atau ketukan.** Tombol Pindah di panel hari dan Agenda mengangkat acara ke tanggal
  mulainya. Panah dan PageUp/PageDown memilih tujuan; Enter, Spasi atau ketukan kedua menaruh; Escape atau Tab
  membatalkan. Dari Agenda, kalender pindah ke tampilan Bulan dulu.
- **Veto dalam tiga event:** `fdy-calendar-lift` dengan `wait(promise)` untuk aturan yang tinggal di server,
  `fdy-calendar-move-check` dengan `refuse(reason)` untuk aturan sinkron, dan `fdy-calendar-move` yang bisa
  dibatalkan. Tanggal yang ditolak ditandai `is-drop-refused`, alasannya tampil di pil dan dibacakan.
- **Hasil dan fokus.** Begitu app merender acara di tanggal barunya, fokus pindah ke acara itu dan perpindahannya
  dibacakan. Yang dicek adalah render pertama setelah drop, dalam 2 detik. Di jalur mentah, kalau render itu
  menggambar acara baru dengan tanggal lama (app yang menyimpan dulu), kalender bilang acara tidak dipindah. Kalau app
  menerapkan dulu dan simpan belakangan, render ulang dengan daftar lama setelah simpan gagal tidak diumumkan di stack
  mana pun; app melaporkan kegagalannya sendiri, misalnya lewat toast.
- **Inti:** `shiftCalendarDates` dan `applyCalendarMove` di `@cahyo-dimas/freeday/calendar-layout`, diekspor ulang dari
  entri Vue dan React, dengan cermin C# `FdyCalendarLayout.ShiftDates` dan `ApplyMove`. Keduanya menjalankan fixture
  yang sama, `test/fixtures/calendar/moves.json`.
- **Wrapper:** `movable`, `canMove(event, to)` dan `move` di Vue dan React; `Movable`, `CanMove` dan `OnMove` di
  Blazor. Tipe baru `FdyCalendarDates` dan `FdyCalendarMove`; di C# record `FdyCalendarDates`, `FdyCalendarMove`,
  `FdyCalendarTarget` dan `FdyCalendarLift`. `FreedayBlazor.calendarOn` menerima `lift` dan `move`.
- **Penanda limit di meter** (`#142`, dari sebuah app konsumen). `.fdy-meter-wrap` membungkus `.fdy-meter` dan
  `.fdy-meter__mark` menjadi garis tegak di `--fdy-meter-mark` (persen lebar meter). Meter memotong isinya, jadi garis
  di dalamnya terpotong setinggi bar; penanda ini saudara meter, tidak terpotong, dan menjulur `--space-1` di atas dan
  di bawah bar. Ia punya cincin `--color-surface` setipis satu hairline, karena `--color-text` saja hanya 1,88 sampai
  2,42:1 di atas bagian level di tema gelap. Gerbang kontras mengukur cincin itu terhadap tiap bagian level.

### Catatan
- `CanMove` di Blazor dijalankan di .NET sekali per gerakan dan lagi tiap kali bulan yang tampil berganti, untuk
  semua tanggal di grid, karena .NET tidak bisa menjawab seretan secara sinkron. Selama jawabannya belum datang, sel ditandai `is-drop-checking`. `Movable` bisa
  dihidupkan atau dimatikan kapan saja; `CanMove` dipasang saat render pertama, seperti `OnDay`.
- Kalender tanpa `data-fdy-calendar-move` merender markup yang sama persis dengan versi sebelumnya.
- String baru di tabel `TEXT`, bisa diganti lewat `data-fdy-text-*`: `move`, `move-label`, `lifted`, `target`,
  `target-refused`, `checking`, `moved`, `not-moved`, `cancelled`, `check-failed`.
- Ghost dan pil penolakan berada di `<body>` (atau `<dialog>` modal yang terbuka), jadi atribut tema di region sekitar
  kalender tidak sampai ke sana; keduanya mengikuti atribut `<html>` halaman.
- Tahan-sentuh tidak bisa diuji di WebKit (Playwright WebKit tidak punya input seret sentuh sungguhan). Jalur itu diuji
  lewat sentuhan CDP di `browser/calendar-move.mjs`; spec WebKit menguji seret mouse, bar yang dipegang pada tanggal
  tengahnya, dan ketukan.
- Komentar kode, dokumen, dan catatan rilis lama tidak lagi menyebut nama app konsumen.

### Untuk app
- App yang menggambar markup sendiri atau mengecek nilai event akan melihat tambahan ini pada kalender dengan
  `data-fdy-calendar-move`: nilai `drag` pada `reason` di `fdy-calendar-navigate`, `data-lifted` di root selama
  gerakan berlangsung, `data-start` dan `data-end` pada tiap acara, dan tombol Pindah kosong (`.fdy-calendar__move`)
  di acara yang tidak terkunci pada panel hari dan Agenda.
- App yang membuat drag-and-drop sendiri di grid bulan, atau menggeser tanggal mulai dan selesai sendiri, bisa
  memakai `movable` dan `applyCalendarMove` (`FdyCalendarLayout.ApplyMove` di Blazor). Cara menyimpan perpindahan lewat
  zona waktu pengguna ada di `USAGE.md`, "Dates and time".
- App yang menggambar garis limitnya sendiri di pembungkus `.fdy-meter` bisa beralih ke `.fdy-meter-wrap` dan
  `.fdy-meter__mark`, dan memindahkan `fdy-stat__meter` ke pembungkusnya.

## [3.38.0] - 2026-12-07

**Tombol netral, tombol sukses, logo raster di app bar, dan label tombol primary yang lolos AA di seluruh
permukaannya.** Empat catatan dari sebuah app konsumen (`#138` sampai `#141`), semuanya CSS dan token. App itu
memakai `data-primary="amber"`, dan di palet itu setiap tombol yang membaca token primary berwarna cokelat-emas,
termasuk Batal di samping Tolak yang merah.

### Fixed
- **Label tombol primary bertinta gelap turun di bawah AA di dekat tepi gradiennya** (`#141`). Tombol solid
  diberi veil hitam 10% ke arah bawah dan 12% dari atas saat pressed. Di bawah tinta putih veil itu menaikkan
  kontras, tetapi di bawah tinta gelap menurunkannya: di sebelah teks label terukur 3,96:1 (purple gelap, pressed)
  sampai 4,45:1. Yang terkena sepuluh pasangan palet dan tema: sky, blue, purple, fuchsia, pink dan rose di tema
  gelap, serta orange, emerald, teal dan cyan di tema terang tanpa fill `deep`. Veil sekarang berlawanan dengan
  tintanya: hitam di bawah tinta putih, putih di bawah tinta gelap. Warna fill tidak berubah. Berlaku untuk
  `.fdy-btn` dan `.fdy-fab`.
- **Gerbang kontras mengukur tepi gradien itu.** Sebelumnya gerbang hanya mengukur fill yang rata. Sekarang label
  primary juga diukur pada veil 10% dan 12%, di setiap palet, tema, fill dan neutral. Tes struktural memastikan
  setiap blok CSS yang menyatakan tinta label juga menyatakan veil yang cocok, dan `browser/button-tones.mjs`
  mengukur piksel di sebelah teks label pada kesepuluh pasangan itu.

### Added
- **`.fdy-btn--neutral`** (`#140`): isi abu-abu `--color-surface-3`, tinta `--color-text`, tanpa tepi dan
  bayangan, dan tanpa token primary sama sekali, jadi tampak sama di semua palet. Dipakai untuk jawaban yang tidak
  mengubah apa pun (Batal, Tutup) di samping aksi sebuah dialog. Hover dan pressed memakai
  `--color-border-strong`. Usulan awalnya `--color-border`, tapi di tema gelap nilainya sama persis dengan
  `surface-3`, sehingga hover tidak terlihat.
- **`.fdy-btn--success`** (`#139`): kembaran `--danger` untuk Setujui di samping Tolak. Solid bila sendiri, tenang
  dengan `--ghost` atau `--text`, pressed lewat `aria-pressed`. Token baru `--color-success-btn` (green 700 di
  kedua tema), `--color-on-success` dan `--color-success-btn-rgb`. Warnanya bukan green 600 (`--color-success`),
  karena label putih di atasnya hanya 3,30:1. Green 700 terukur 5,02:1, dan pasangan itu masuk gerbang kontras.
- **`<img>` di `.fdy-appbar__brand`** (`#138`): tingginya 1.5rem seperti `svg`, lebarnya mengikuti gambar, jadi
  logo yang tidak persegi tetap utuh bentuknya.
- Token baru `--color-primary-veil` dan `--color-primary-veil-rgb` (`#141`). Kontrol buatan app yang memberi
  gradien di atas `--color-primary` sebaiknya memakai `rgba(var(--color-primary-veil-rgb), .1)`, bukan hitam.
  `USAGE.md` mencatatnya bersama tripel lain.

### Changed
- **Tombol tolak `Freeday.confirm()` kini `--neutral`**, bukan `--ghost`. Tampilannya berubah: Batal di dialog
  konfirmasi jadi abu-abu, tidak lagi bertinta primary. Atribut dan perilakunya tetap.
- Contoh dialog di `COMPONENTS.md`, `docs/index.html` dan `docs/reference-screen.html` memakai `--neutral` untuk
  Batal.

### Untuk app
- App yang menulis kelas Batal, Setujui, atau aturan ukuran logo sendiri bisa beralih ke `fdy-btn--neutral`,
  `fdy-btn--success` dan `<img>` biasa di `__brand`, lalu menghapus CSS lokalnya.
- Keempat catatan ini dikirim dengan nomor `#114` sampai `#117`, yang sudah dipakai catatan lama, jadi kit
  memberinya `#138` sampai `#141`. Nomor catatan berikutnya diambil dari CHANGELOG ini dan dari folder catatan
  kit, mana yang lebih tinggi.

## [3.37.0] - 2026-12-06

**`FdyCalendar`, kalender acara bertipe.** Lanjutan fitur 2 dari daftar owner. Spec:
`docs/superpowers/specs/2026-12-05-event-calendar-design.md` §9. Wrapper ini merender markup kalender 3.36.0 dari
props lewat inti layout yang sama, lalu enhancer mengisi semua string kit dan menjalankan interaksinya. Seperti
`FdyChart` dan `FdyKanban`, ia butuh `import '@cahyo-dimas/freeday'` di Vue dan React.

### Added
- **`FdyCalendar<T>` di Vue, React dan Blazor.** Props data: `events`, `eventKey`, `startOf`, dan yang opsional
  `endOf`, `allDayOf`, `levelOf`, `lockedOf`. Opsi: `weekStart` (bawaan `monday`), `maxPerDay` (bawaan 3) dan `today`
  (bawaan tanggal browser). Isi acara lewat slot `event`, `renderEvent` atau `EventContent`, dengan key acara sebagai
  bawaan, dan isi itu tampil di sel, panel hari dan agenda. Event-nya `open(key)` dan `day({ date, preventDefault })`.
- **`month` dan `view` terkendali.** Navigasi dibatalkan di DOM lalu dilaporkan (`v-model:month` dan `v-model:view`,
  `onMonthChange` dan `onViewChange`, `@bind-Month` dan `@bind-View`). Kalau app tidak meneruskan nilai baru,
  kalender tetap di bulan dan tampilan yang sama. `view` yang tidak diikat disimpan oleh wrapper sendiri.
- **"Hari ini" di Blazor dibaca dari browser** lewat `FreedayBlazor.today()` setelah render pertama, tidak pernah
  dari `DateTime.Today`, yang di Blazor Server adalah tanggal server. Harness Blazor Server mengujinya dengan zona
  browser yang tanggalnya berbeda dari server.
- Tipe baru: `FdyCalendarLevel` (juga di `@cahyo-dimas/freeday/calendar-layout`), `FdyCalendarView` dan
  `FdyCalendarDayRequest`. Di Blazor: enum `FdyCalendarView` dan `FdyCalendarLevel`, kelas `FdyCalendarDayRequest`,
  serta record jembatan `FdyCalendarNavigate`, `FdyCalendarOpen` dan `FdyCalendarDayClick`.

### Catatan
- **Blok onboarding berubah.** `FdyCalendar` masuk daftar wrapper bertipe dan menjadi pengecualian impor di samping
  `FdyChart` dan `FdyKanban`. App yang menyalin blok itu ke CLAUDE.md-nya perlu menggantinya.
- Acara yang rusak (tanggal tak terbaca, zona, key ganda, level asing) melempar galat, sama seperti `render`.
  `FdyKanban` menyembunyikan kartu rusak dan melaporkannya; acara tanpa tanggal yang terbaca tidak punya tempat untuk
  digambar.
- Uji browser baru `browser/calendar-wrappers.mjs` membandingkan DOM wrapper Vue dan React dengan hasil
  `FreedayCalendar.render` untuk acara yang sama, di tampilan Bulan dan Agenda.
- **CI menjalankan suite browser dengan Chrome berjendela di bawah Xvfb** (`CHROME_HEADFUL=1`). Chrome
  158.0.8127.108 dalam mode `--headless=new` berhenti mengirim event `close` sebuah `<dialog>` setelah dialog modal
  mana pun ditutup dengan Escape. Tiga tes lama gagal karenanya, padahal Chrome yang sama dengan jendela, seperti
  browser pengguna, meloloskannya. Suite dibagi tiga shard, masing-masing dengan display sendiri dan satu Chrome pada
  satu waktu: Xvfb tidak punya window manager, dan Chrome yang berbagi display saling merebut fokus dan pointer.
  Kode kit tidak berubah.

### Untuk app
- App yang menulis markup kalender sendiri lalu memanggil `FreedayCalendar.init` di Vue, React atau Blazor bisa
  menggantinya dengan `FdyCalendar`. Memindah acara lewat seret atau papan ketik datang di 3.38.0.

## [3.36.0] - 2026-12-05

**Kalender acara, jalur vanilla.** Fitur 2 dari daftar owner: grid bulan dan daftar agenda untuk pekerjaan
yang punya tanggal (cuti, servis, pengiriman, tenggat). Wrapper bertipe menyusul di 3.37.0.

### Added
- **Kalender acara: `.fdy-calendar`, `FreedayCalendar.render` dan `init`.** Tampilan Bulan dan Agenda. Acara
  beberapa hari digambar sebagai satu bar yang terpotong di tepi minggu, hari yang penuh jadi "+N lagi" dengan
  panel hari yang memuat semua acaranya, dan grid bisa dijelajahi dengan papan ketik (panah, Home, End, PageUp,
  PageDown). Di layar HP sel hanya menampilkan tanggal dan titik level, dan satu ketukan membuka panel.
  `render(el, events, opts)` menggambar dari array acara; `init(el)` menambah perilaku ke markup yang digambar
  stack lain. Kit tidak pernah mengubah acara: ia mengirim `fdy-calendar-navigate`, `fdy-calendar-day` dan
  `fdy-calendar-open`, dan app yang memuat per bulan memanggil `render` lagi. `FreedayCalendar.openDay` membuka
  panel (mengembalikan `false` untuk hari tanpa acara). Butuh `freeday-popover.js`; `FreedayPopover` dicari saat
  dipakai, jadi urutan script tidak masalah.
- **Inti layout `@cahyo-dimas/freeday/calendar-layout`** dengan cermin C# `FdyCalendarLayout`: fungsi murni
  `layoutMonth` dan `agendaDays`, dijalankan atas fixture JSON yang sama di JS dan C#, termasuk di bawah beberapa
  zona waktu.
- **Aturan jam dinding.** Tanggal seluruh hari memakai `YYYY-MM-DD` (akhir inklusif), acara berjam memakai
  `YYYY-MM-DDTHH:mm` (akhir eksklusif), tanpa zona. Nilai ber-`Z` atau offset ditolak dengan `TypeError` yang
  menyebut key acaranya. Tidak ada hitungan tanggal lokal di dalam kit, jadi zona browser, zona server dan jam
  musim panas tidak menggeser acara.
- **Blazor: `FreedayBlazor.calendarOn(root, ref, { navigate, open, day? })` dan `FreedayBlazor.today()`.**
  `calendarOn` mengembalikan token yang dilepas oleh `FreedayBlazor.off(token)`. `today()` mengembalikan tanggal
  browser, yang di Blazor Server berbeda dari `DateTime.Today` karena itu tanggal server.
- **Token:** `--fdy-calendar-row-h`, `--fdy-calendar-day-h`, `--fdy-calendar-panel-w`. Semua string kit bisa
  diganti lewat `data-fdy-text-*` di root.

### Untuk app
- Wrapper `FdyCalendar` (Vue, React, Blazor) datang di 3.37.0, dan memindah acara lewat seret atau papan ketik di
  3.38.0. Sampai itu, pakai `FreedayCalendar.render` atau markup sendiri lalu `init`.
- Ubah zona waktu di tepi app: ubah instan UTC dari API jadi string jam dinding sebelum masuk
  kalender (`USAGE.md`, "Dates and time", memuat konversinya di JS dan C#, ke dua arah).
- Konten acara dari `renderEvent(event, el)` tidak boleh memuat `id`: fungsi itu jalan sekali di tiap tempat acara
  muncul (sel, panel hari, agenda).

## [3.35.0] - 2026-12-05

**Kosakata level untuk layar keputusan.** Titik status, chip ikon, dan meter bertumpuk memakai nama
modifier yang sama, jadi app memetakan level-nya sekali. Hanya CSS, markup-nya sama di keempat stack.

### Added
- **Kosakata level: `.fdy-status`, `.fdy-icon-chip`, `.fdy-meter`** (`#134`): satu level ditampilkan di tiga
  tempat dengan nama modifier yang sama seperti badge (`--success`, `--warning`, `--danger`, `--info`, tanpa
  modifier berarti netral). `.fdy-status` adalah titik dan teks; teksnya mengikuti warna induk. `.fdy-icon-chip`
  adalah glyph di lingkaran soft (24px, `--sm`, `--lg`, token `--fdy-icon-chip-size`). `.fdy-meter` adalah bar
  bertumpuk dengan `.fdy-meter__part` selebar `--fdy-meter-part`. `.fdy-stat` mendapat slot `__status`, yang
  duduk di dasar kotak di `.fdy-stats--boxed`, dan `__meter`.

### Untuk app
- Sebuah app konsumen bisa membuang `.lvl--*`, `.lvl-chip`, `.stat__status::before` dan `.bar__part` dari `app.css`:
  petakan level ke `success`, `warning`, `danger` atau tanpa modifier, lalu pakai sebagai akhiran di ketiga
  komponen. Chip bawaan 24px (20px di compact); pakai `--fdy-icon-chip-size: 22px` bila desainnya memang 22px.

## [3.34.0] - 2026-12-05

**Swimlane dan kolom yang bisa dilipat di papan kanban.** Fitur 1 dari daftar owner (2026-11-20) kini
lengkap: papan di 3.29.0, `FdyKanban` di 3.30.0, lajur dan lipatan di sini, di keempat stack.

### Added
- **Swimlane** (`.fdy-board--lanes`): baris sel per kolom, satu baris per lajur, ditambah baris "Unassigned"
  untuk kartu tanpa lajur. Kit menulis judul baris itu, label setiap sel (`{kolom}, {lajur}`), dan hitungan
  per lajur. Nama lajur adalah `data-label`-nya, atau kunci `data-lane` bila labelnya kosong.
  `data-lane-locked` mengunci kartu di lajurnya. Menu pindah memuat grup lajur, dan panah kiri/kanan tetap
  di lajur sementara atas/bawah menyeberang ke lajur berikutnya. Di HP (di bawah 960px) pemilih lajur
  menampilkan satu lajur; pindah lewat menu ke lajur yang tersembunyi memindahkan fokus ke pemilih dan
  mengumumkan tujuannya, juga di bawah wrapper.
- **Kolom yang bisa dilipat** (`.fdy-board__collapse`): tombol dengan `aria-expanded`, event
  `fdy-board-collapse` yang bisa dibatalkan (`{column, collapsed}`), dan `data-collapsed` di header yang
  dicerminkan kit ke sel kolom itu. Kolom terlipat tetap menerima kartu (di ujungnya). Bila kartu yang
  difokus ikut terlipat atau dipindah ke kolom terlipat, fokus pindah ke tombol kolom itu.
- **`FdyKanban`** di Vue, React, dan Blazor: `lanes`, `laneOf`, `laneLocked`, `showUnassigned`,
  `collapsible`, dan daftar kolom terlipat yang dikendalikan app (`v-model:collapsed`, `collapsed` +
  `onCollapsedChange`, `@bind-Collapsed`). App yang tidak memperbarui daftar itu menolak lipatannya.
  `canMove` menerima argumen ketiga `toLane`. `FreedayBlazor.boardOn` meneruskan `collapse` bila
  diberi nama method.
- **`applyBoardMove` / `FdyBoard.ApplyMove` dengan lajur**: `laneOf` dan `withLane`; indeks tujuan
  dihitung di dalam sel, dan `withLane` hanya dipanggil saat lajur berubah.

### Changed
- **`applyBoardMove` / `FdyBoard.ApplyMove` kini melempar error** untuk perpindahan yang membawa lajur
  bila `laneOf` tidak diberikan (JS `TypeError`, C# `ArgumentException`), dan untuk perubahan lajur tanpa
  `withLane`. Papan mentah 3.29 sampai 3.33 yang sudah punya sel `data-lane` dulu salah menaruh kartu tanpa
  pesan apa pun: indeks sel diterapkan ke seluruh kolom. Papan tanpa lajur tidak terpengaruh, karena
  lajurnya selalu `null`.
- **Navigasi panah sortable** kini berjalan per grid untuk setiap daftar ber-`data-column`. Di papan tanpa
  lajur, sel yang `display:none` dilewati oleh panah kiri/kanan.

### Untuk app
- Papan dengan lajur: berikan `laneOf` dan `withLane` ke `applyBoardMove` hanya selama papan merender
  lajur. Tanpa lajur yang dirender, setiap perpindahan memanggil `withLane(card, null)` dan mengosongkan
  lajur kartu.
- `data-collapsed` milik header kolom. Atribut yang app tulis sendiri di sebuah sel tetap milik app.

## [3.33.0] - 2026-12-04

**Tiga catatan lagi dari app yang sama**, diverifikasi di 3.32.0. App menomorinya 111 sampai 113 di indeksnya sendiri, jadi di
sini menjadi `#135`–`#137`. Catatan status dot dan chip ikon level masih terbuka.

### Added
- **`--fdy-stat-value-size`** (`#135`): satu token untuk ukuran `.fdy-stat__value`. Di grid bawaan ia batas
  atas ukuran fluid, di `.fdy-stat` yang berdiri sendiri ia ukurannya. Ukuran di bawah `--text-xl` juga
  dihormati, karena batas bawah `clamp` ikut turun. Dulu satu-satunya jalan adalah selector app seberat
  (0,4,0) milik kit, yang patah diam-diam bila kit mengubah selectornya.
- **`.fdy-link` pada `<button>`** (`#136`): kontrol tanpa URL, misalnya "Kembali" di master-detail sempit,
  tampil sebagai tautan. Kotak tombol bawaan browser direset, jadi teksnya rata dengan judul di bawahnya.

### Fixed
- **Docs** (`#137`): `--fdy-frame-max` adalah lebar konten tanpa gutter. Saran di "Untuk app" 3.32.0
  menulis 92rem untuk ukuran app itu; yang benar 89rem, dan entri itu sudah dikoreksi. Contoh trigger
  avatar di Popover kini memakai `fdy-btn fdy-btn--text fdy-btn--icon`, tanpa bingkai di sekeliling
  lingkaran avatar.

### Untuk app
- Workaround yang bisa dibuang: selector (0,4,0) untuk ukuran nilai stat (ganti dengan
  `--fdy-stat-value-size: var(--text-xl)` pada `.fdy-stats`), dan aturan `.back.fdy-btn` (ganti dengan
  `<button class="fdy-link">`). Untuk frame, pakai `--fdy-frame-max: 89rem`.

## [3.32.0] - 2026-12-04

**Catatan dari sebuah app konsumen** (Blazor WebAssembly .NET 10, diverifikasi di 3.31.0). App mengirimnya
sebagai #103–#109, nomor yang sudah terpakai, jadi di sini menjadi `#127`–`#133`. Semua tujuh catatan
kini dijawab.

### Added
- **Baris daftar yang sedang dibuka** (`#128`): `.fdy-list__row[aria-current]` untuk layout master-detail.
  Barisnya diberi latar `--color-primary-soft` dan garis 2px di tepi kirinya, berwarna `--color-primary-strong` supaya tetap 3:1 di atas washnya, jadi state-nya
  terbaca dari bentuk selain warna. Saat difokus dengan keyboard, cincin focus tetap tampil. Penandanya
  `aria-current`; `aria-selected` milik listbox dan grid. `aria-current="false"` dan nilai kosong tidak dicat.
- **`.fdy-frame` dan `.fdy-appbar--framed`** (`#132`): kolom konten berlebar maksimum di tengah, untuk app
  top-nav tanpa shell `.fdy-app`. Keduanya membaca `--fdy-frame-max` (bawaan `90rem`) dan
  `--fdy-frame-gutter` (bawaan `--space-8`, `--space-5` di 720px ke bawah) dan menghitung kotak isi yang
  sama, jadi tepi brand dan aksi app bar segaris dengan tepi konten di lebar berapa pun. Dulu `.fdy-appbar`
  berpadding tetap 16px dari tepi jendela, sehingga di 1920px brand berada ratusan piksel di kiri konten
  yang di tengah. Latar app bar tetap membentang penuh.
- **Panel popover: `.fdy-popover` dan `FdyPopover`** (`#129`): dialog non-modal kecil yang dibuka dari
  tombol dan tetap terbuka selama pengguna mengubah beberapa pilihan, misalnya bahasa dan tema dari
  avatar. `freeday-popover.js` mengurus fokus (ke kontrol pertama saat dibuka, kembali ke tombol saat
  ditutup bila fokus masih di dalam), Escape, tekan di luar, dan Tab keluar. Setiap permintaan buka atau
  tutup adalah event yang bisa dibatalkan (`fdy-popover-open`, `fdy-popover-close`, dengan
  `detail.reason`), jadi app yang memegang state. Wrapper Vue (`v-model:open`), React (`open` +
  `onOpenChange`), dan Blazor (`@bind-Open`) merender markup-nya dan mengikuti jawaban app. Menu tetap
  untuk satu aksi lalu selesai. `freeday-popover.js` kini juga menghidrasi `[data-fdy-popover]`, dan
  `window.FreedayPopover` mendapat `init`, `initAll`, `open`, dan `close`.

### Fixed
- **Hook MSBuild Blazor di `docs/getting-started.md`** (`#127`). Target dengan `BeforeTargets="ResolveStaticWebAssetsInputs"`
  menyalin berkas ke disk setelah `ResolveProjectStaticWebAssets` selesai membaca `wwwroot`. Akibatnya build
  pertama setelah clone, dan setiap `dotnet publish` dari checkout bersih, menyajikan halaman tanpa CSS kit
  dan tanpa peringatan. Diukur di SDK 10.0.401 dengan proyek sungguhan: dengan hook lama CSS-nya baru
  terdaftar di build kedua dan tidak pernah terdaftar di publish bersih. Target baru berjalan sebelum
  `ResolveProjectStaticWebAssets` dan menambahkan salinannya sebagai `Content`. Ia juga gagal dengan pesan
  jelas bila kit belum ada (`npm ci`), dan mengeluarkan `package.json`/`package-lock.json` dari folder
  publish. `examples/blazor-faktur` membawa hook yang sama dan ikut dibetulkan.
- **`.fdy-stat__meta` mengalir sebagai teks** (`#130`). Dulu ia flex row, jadi setiap `<span>` dan setiap
  potongan teks di antaranya menjadi item sendiri: "189.6 M against 30 M" di stat selebar 11rem bertumpuk
  seperti kolom dan angkanya keluar dari kartu. Ikon tetap sejajar karena `.fdy-icon` membawa
  `vertical-align` sendiri. Ikon atau badge tetap berjarak `--space-1` dari teks sesudahnya, juga saat framework
  membuang spasi di antara elemen.
- **Soft gelap palet noir** (`#128`). Di tema gelap `--color-primary-soft` adalah 20% shade 600, dan 600 gelap
  noir adalah `neutral.50` yang hampir putih. Latarnya jadi cukup terang sehingga teks muted di baris daftar
  terpilih dan baris CFL terpilih hanya 4,05:1. Palet kini boleh menyebut soft gelapnya sendiri (`softDark` di
  `$primaries`); noir memakai wash 16% dari `neutral.50`. Wash itu lebih terang dari `surface-3`, latar highlight
  setiap opsi listbox, menu, dan chip, jadi opsi terpilih dan opsi yang di-highlight tetap berbeda (1,17:1). Gerbang
  kontras kini mengukur teks dan teks muted di atas `primary-soft` untuk setiap palet, dan jarak wash noir gelap
  dari `surface-3`. Nilai noir gelap ini satu-satunya
  yang bergeser dari snapshot 3.20.0, dan tercatat di testnya.
- **Docs: `.fdy-dl--rows`** (`#133`). "row-per-pair" terbaca sebagai label dan nilai dalam satu baris,
  padahal `--rows` menumpuk label di atas nilainya. Kalimatnya kini mengatakan itu.

### Untuk app
- `#131` (`hidden` kalah oleh `display` kelas kit) sudah beres sejak 3.15.2 (`#110`):
  `[hidden]{display:none !important}` ada di `freeday.bundle.css` dan `freeday.css` 3.31.0, dan diuji untuk
  setiap kelas kit. Kalau di app masih terlihat, cek stylesheet yang dimuat mockup-nya. Workaround di
  `app.css` boleh dibuang.
- Workaround yang bisa dibuang setelah upgrade: aturan baris terpilih di `app.css` (pakai
  `aria-current="true"`), keterangan stat yang ditulis tanpa `<span>`, dan target MSBuild buatan sendiri
  (ganti dengan yang di getting-started, isinya sama).
- Workaround `#132` (`.shell > .fdy-appbar { padding-inline: 0 }` dan wrapper `.frame`) bisa diganti
  `.fdy-appbar--framed` dan `.fdy-frame`, dengan `--fdy-frame-max: 89rem` dan
  `--fdy-frame-gutter: var(--space-6)` di `:root` untuk ukuran yang sama dengan sekarang. (Dikoreksi di 3.33.0:
  yang terbit di sini 92rem, padahal angka 92rem itu sudah termasuk gutter pada wrapper lama.)
- Panel `role="dialog"` buatan sendiri di sebuah app konsumen (dua `.fdy-btn-group` di bawah avatar, diposisikan dengan CSS) bisa diganti `FdyPopover` dengan `Align="end"`; permukaan, posisi, Escape, klik di luar, dan pengembalian fokus kini dari kit.

## [3.31.0] - 2026-12-03

**Tiga catatan dari sebuah app konsumen** (Vue 3, diverifikasi di 3.29.0). Nomor sementaranya #100–#102
sudah terpakai, jadi di sini menjadi `#124`–`#126`.

### Added
- **`.fdy-nav--fit`** (`#125`): nav yang hanya berisi daftar tautan. Tingginya mengikuti isi dan ia tidak
  pernah menggulir. `.fdy-nav` merangkap dua peran, daftar tautan dan area gulir sidebar (`flex:1`,
  `overflow-y`). Akibatnya, pada sidebar riwayat chat (Saved di atas daftar percakapan) nav pendeknya ikut
  memakan separuh sisa tinggi. Padding kirinya dibiarkan supaya itemnya sejajar dengan nav di bawahnya.
  Ada contohnya di COMPONENTS.md bagian Nav.

### Fixed
- **`usePopover` Vue pada panel yang disembunyikan dengan `v-show`** (`#124`). Hook-nya memasang posisi
  dari watcher `flush: 'post'`, padahal `v-show` baru membuang `display:none` di hook-nya sendiri, lebih
  belakang dalam flush yang sama. Panelnya jadi terukur selebar 0, dan dengan `align: 'end'` ia terbuka di
  kanan tombolnya, 127px di luar layar 1440px. Sekarang panel yang belum tampil diukur ulang lewat
  `nextTick`, yang jalan sebelum browser menggambar. React tidak kena: DOM sudah di-commit sebelum efeknya
  jalan.
- **Kotak ikon menengahkan isinya** (`#126`): `.fdy-nav__icon`, `.fdy-bottomnav__icon`, dan `.fdy-icon`
  sebagai pembungkus. Ketiganya mengandalkan svg mengisi 100%. Komponen ikon app yang menetapkan ukurannya
  sendiri dengan aturan yang lebih spesifik membuat svg duduk di pojok kiri atas kotak, 1,2px di atas
  labelnya pada nav. `.fdy-alert__icon` dan `.fdy-state__icon` sudah menengahkan sejak awal. `.fdy-icon`
  yang dipasang langsung pada `<svg>` tetap persegi 1em, tidak bergeser.

### Untuk app
- Workaround yang bisa dibuang: `align-items/justify-content:center` pada `.fdy-nav__icon`, kelas sendiri
  untuk nav pendek (ganti dengan `.fdy-nav--fit`), dan `:hidden` sebagai pengganti `v-show` pada panel
  `usePopover` (keduanya kini benar, jadi `:hidden` boleh tetap). Nav pendek yang dulu diberi `padding:0`
  sekarang punya padding kiri-kanan yang sama dengan nav di bawahnya.

## [3.30.1] - 2026-12-01

**Build app Vue yang ketat gagal sejak 3.30.0.** `FdyKanban.vue` mengimpor `../useFreeday.js`, dan berkas itu
tidak punya deklarasi tipe. SFC kit dikirim sebagai sumber, jadi `vue-tsc` di app memeriksanya dengan tsconfig
milik app. Dengan `strict` hasilnya TS7016 (`implicitly has an 'any' type`) dan build berhenti. App yang tidak
memakai `FdyKanban` pun kena, karena `index.d.ts` mengekspor ulang semua komponen. Ketahuan saat sebuah app konsumen naik ke
3.30.0.

### Fixed
- **`adapters/vue/useFreeday.d.ts`** berisi deklarasi `useFreeday` dan `UseFreedayReturn`, yang dulu ada di
  `index.d.ts`. `index.d.ts` sekarang mengekspor ulang dari berkas itu, jadi tipe publiknya tetap sama.
- **Penjaga `test/wrapper-imports.test.mjs`:** setiap impor relatif di sumber wrapper Vue dan React wajib punya
  tipe. Kit belum bisa menjalankan `vue-tsc` sendiri (repo ini memakai TypeScript 7, yang belum didukung
  `vue-tsc`), jadi pemindai inilah yang menjaganya. `vue-tsc` dengan tsconfig yang seketat itu gagal di 3.30.0 dan
  bersih di 3.30.1.

## [3.30.0] - 2026-12-01

**`FdyKanban`, papan kanban bertipe.** Lanjutan fitur 1 dari permintaan owner (2026-11-20). Spec:
`docs/superpowers/specs/2026-12-01-fdykanban-design.md`. Wrapper ini merender markup papan 3.29 dari props, dan
semua gestur tetap dikerjakan enhancer. Seperti `FdyChart`, ia butuh `import '@cahyo-dimas/freeday'`.

### Added
- **`FdyKanban<T>` di Vue, React dan Blazor.** Props-nya `columns`, `cards`, `cardKey`, `columnOf`, `label`,
  `transitions`, `addable`, dan `canMove` (Vue/React). Badan kartu diisi lewat slot `card`, `renderCard`, atau
  `CardTemplate`. Event-nya `move`, `open` dan `add`. Setiap perpindahan dibatalkan di DOM, jadi papan baru berubah
  setelah app mengganti `cards`.
- **`applyBoardMove(cards, move, { cardKey, columnOf, withColumn })`**, fungsi murni yang mengembalikan array baru.
  Bisa diimpor dari `/vue`, `/react` dan `/board-move` (untuk HTML mentah atau Svelte). Pasangannya di C# adalah
  `FdyBoard.ApplyMove`, dengan kasus yang sama.
- **`data-transitions` di `.fdy-board`** untuk alur status: kolom yang tercantum hanya boleh mengirim kartu ke
  kolom-kolom di daftarnya. Alasan penolakannya `transitionRefused`. Nilai yang rusak dilaporkan dan papan
  memperlakukannya *tertutup*: semua perpindahan antar-kolom ditolak.
- **`canMove(card, toColumn)`** untuk aturan per kartu di Vue/React. Kalau fungsi ini melempar galat, perpindahannya
  ditolak dan galatnya dilaporkan.
- Detail `fdy-sort-check` mendapat field `refused` (hanya-baca). Menurut kebijakan tipe ini aditif: handler yang
  hanya membaca detail tetap jalan.
- Record Blazor `FdyKanbanColumn(Key, Label, Limit, Strict)`. Uji Blazor Server sekarang selalu membangun ulang
  harness-nya, karena sebelumnya ia diam-diam menguji DLL lama.

### Changed
- **`refuse()` sekarang yang-pertama-menang, dan aturan papan berjalan lebih dulu (fase capture).** Urutannya:
  `data-fdy-sort-refuse` milik app, lalu transisi, lalu batas WIP keras, lalu listener lain. Kalau papan dan
  listener app sama-sama menolak, alasan yang tampil kini alasan papan, padahal di 3.29 yang tampil alasan app.
  Apakah perpindahan diizinkan tidak berubah.
- **String sortable di dalam papan bisa ditaruh di root papan.** Daftar di dalam `[data-fdy-board]` yang tidak punya
  `data-fdy-text-*` sendiri kini membacanya dari root papan, sehingga satu tempat menerjemahkan semuanya. Papan
  mentah yang root-nya sudah memasang kunci sortable (misalnya `data-fdy-text-handle`) kini benar-benar memakainya.
- **Nama aksesibel pegangan mengikuti perubahan nama butir.** Dulu nama itu tertahan pada label pertama. Label yang
  ditulis app sendiri tetap tidak disentuh. Butir tanpa `data-label` mengambil nama dari teksnya, jadi beri
  `data-label` pada butir yang teksnya terus berubah, misalnya pengatur waktu.

### Catatan
- **Blok onboarding berubah.** `FdyKanban` sekarang masuk daftar wrapper bertipe dan menjadi pengecualian impor di
  samping `FdyChart`. App yang menyalin blok itu ke CLAUDE.md-nya perlu menggantinya.
- Untuk app konsumen yang memakai daftar sortable tidak ada perubahan kode yang wajib. Daftarnya tanpa grup, dan perubahan string serta nama pegangan
  tidak mengubah label yang ditulis app.
- **Uji baru, masing-masing dibuktikan merah lebih dulu** (terhadap kode lama atau lewat mutasi):
  - unit `applyBoardMove`;
  - transisi dan urutan aturan di `browser/board.mjs`;
  - `browser/kanban.mjs` dengan satu suite yang dijalankan untuk Vue dan React;
  - bUnit dan `ApplyMove` di Blazor;
  - satu uji Blazor Server untuk `FdyKanban`.
- Celah yang sudah ada sebelum rilis ini dan tidak diperbaiki di sini (tercatat di NEXT-UP):
  - `FdyKanban` di dalam `FdyDrawer` Vue/React tidak terhidrasi;
  - `FdyChart` versi React belum meneruskan `data-fdy-text-*`.

## [3.29.0] - 2026-11-29

**Papan kanban.** Fitur 1 dari permintaan owner (2026-11-20), dibangun di atas sortable bergrup 3.28.
Spec: `docs/superpowers/specs/2026-11-27-kanban-board-design.md`. Rilis ini memuat lapisan papan.
Wrapper bertipe `FdyKanban` menyusul di 3.30, swimlane dan kolom lipat di 3.31. Kontrak keduanya sudah
dikunci di spec yang sama, jadi markup dan event 3.29 tidak perlu berubah nanti.

### Added
- **`.fdy-board` dan `freeday-board.js`.** Setiap sel papan adalah daftar sortable dalam satu grup, jadi
  seret, angkat-lalu-jatuhkan, veto, `move()` dan gulir otomatis semuanya berasal dari sortable. Papan
  menambahkan:
  - hitungan per kolom;
  - batas WIP: `data-limit` hanya memberi peringatan lewat teks, `data-limit-strict` menolak kartu
    beserta alasannya;
  - satu event dalam bahasa kolom, `fdy-board-move {key, from, to, order, fromOrder}`. Event ini bisa
    dibatalkan dan membatalkan perpindahan sortable di giliran yang sama;
  - `fdy-board-open` saat judul kartu diklik;
  - menu "Move to…" yang menjelaskan kenapa sebuah kolom tertutup;
  - isian cepat tambah kartu. Tombol "More…" mengirim `title: null` sebagai tanda bagi app untuk membuka
    form lengkapnya.
- **Kartu bisa diseret utuh** lewat `data-fdy-sort-whole`, opt-in di sortable:
  - mouse mulai menyeret sesudah bergeser 6 px;
  - di layar sentuh, seret mulai dengan tekan-tahan sekitar 250 ms, sedangkan gerakan sebelum itu
    dihitung sebagai gulir. Pada halaman yang sedang sibuk, keputusan itu diambil dari stempel waktu
    tiap sampel sentuhan, bukan dari jam;
  - kontrol di dalam kartu tetap berperilaku sendiri;
  - klik yang mengakhiri seretan dibuang;
  - satu seretan hanya mengikuti satu jari.
- **`FreedaySortable.refusal(item, toList)`**: alasan sebuah daftar akan menolak sebuah butir, tanpa
  memindahkan apa pun. Menu "Move to…" memakainya, jadi menu dan seretan menolak dengan alasan yang sama.
- **`FreedayBlazor.boardOn`**, dengan record `FdyBoardMove`, `FdyBoardPlace`, `FdyBoardOpen` dan
  `FdyBoardAdd`. Nama method yang hilang langsung memunculkan `TypeError`.
- Tipe `FdyBoardMoveDetail`, `FdyBoardOpenDetail`, `FdyBoardAddDetail` dan `FdyBoardPlace` di `.d.ts`
  Vue dan React. Sembilan string baru.
- Demo `#sec-board` di halaman docs.

### Fixed
- **Seretan yang butirnya pindah atau dirender ulang di tengah jalan tidak lagi macet.** Kalau butir
  dipindah app lain atau dirender ulang framework, seretan dulu tidak pernah selesai:
  - gulir halaman di layar sentuh mati;
  - daftar tidak bisa diseret lagi.

  Kini seretan berakhir begitu butir itu kehilangan pointer capture, dan `pointerdown` berikutnya
  membereskan seretan yang tertinggal. Pada daftar tanpa grup, kasus yang dipakai app konsumen, perilakunya
  kembali seperti 3.28. Masalah ini ketahuan dari review akhir sebelum rilis.
- **Gulir otomatis kini menembus wadah ber-`scroll-snap`.** Selama seretan berlangsung, snap pada wadah
  yang digulir ditangguhkan, lalu nilai inline-nya dikembalikan persis seperti semula.
- **Pengumuman dan pil penolakan kini sampai di dalam `<dialog>` modal yang terbuka.** Sebelumnya
  keduanya ditaruh di `<body>`, yang dibuat inert oleh modal, sehingga tidak terdengar dan tidak
  terlihat. Perbaikan ini berlaku untuk sortable maupun papan.

### Catatan
- Untuk app konsumen tidak ada yang wajib diubah. Daftar tanpa `data-fdy-sort-whole` berjalan seperti 3.28, dan
  uji 3.27/3.28 (`browser/sortable.mjs`, `browser/sortable-group.mjs`) tidak disunting.
- Ada 49 uji di `browser/board.mjs`. Masing-masing dibuktikan merah lebih dulu, entah terhadap kode lama
  atau lewat mutasi. Cakupannya:
  - seret mouse;
  - tekan-tahan, termasuk halaman sibuk dan jari kedua;
  - batas WIP;
  - menu, termasuk di dalam dialog modal dan tanpa Popover API;
  - tambah kartu, termasuk IME;
  - konsumen Vue;
  - bridge Blazor;
  - seretan yang butirnya hilang di tengah jalan.

  Selain itu ada 3 uji .NET baru dan `webkit/board.spec.mjs`.
- WebKit di Playwright tidak punya input geser sentuh yang asli, jadi tekan-tahan di WebKit hanya bisa
  dicek manual. **Cek manual di iPhone sungguhan belum dilakukan** untuk rilis ini.
- `USAGE.md` dan `docs/agent-onboarding.md` tidak lagi menyebut bahwa kit tidak punya kanban.

## [3.28.0] - 2026-11-27

**Sortable bergrup: kontrak "pindah" bersama.** Fitur 0 dari empat permintaan owner (2026-11-20).
Butir kini bisa pindah antar-daftar, dan kontrak inilah yang kelak dipakai papan kanban, kalender dan
penjadwal. Spec: `docs/superpowers/specs/2026-11-27-sortable-groups-design.md`.

### Added
- **Grup.** `data-fdy-sortable="papan"` menggabungkan semua daftar di halaman yang bernilai sama.
  Tiap daftar bergrup wajib punya `data-key`. Tanpa itu daftarnya tidak diinisialisasi, dan
  `TypeError` yang menyebut nama grupnya dilaporkan lewat `reportError` tanpa menghentikan enhancer
  lain. Daftar tanpa nilai tetap berdiri sendiri.
- **Detail `fdy-sort-change` mendapat `fromList`, `toList` dan `fromOrder`.** Event dikirim ke daftar
  **tujuan**, jadi satu listener di pembungkus papan menerima semua perpindahan. Menurut kebijakan
  tipe ini aditif: tidak ada field lama yang berubah tipe.
- **Veto sebelum dijatuhkan, dalam dua bentuk.** `data-fdy-sort-refuse="alasan"` di daftar berlaku
  untuk semua stack. Event `fdy-sort-check` dengan `refuse(alasan)` dipakai untuk aturan per butir;
  ia ditanya sekali per daftar per gerakan, dan hanya untuk daftar yang memang bisa menerima butir itu.
  Daftar yang menolak diberi `is-drop-refused` dan pil `.fdy-sortable__refusal`, dan alasannya
  diumumkan. `refuse()` langsung berlaku saat dipanggil, sebab galat di dalam listener ditelan
  `dispatchEvent`.
- **Angkat-lalu-jatuhkan dari papan ketik** di daftar bergrup. Spasi atau Enter mengangkat butir,
  ↑/↓ dan ←/→ menggeser tanda (←/→ dicerminkan di RTL, dan daftar disabled dilewati), lalu Spasi atau
  Enter menjatuhkannya. Hasilnya **satu** event, jadi kolom yang dilewati tidak ikut tersimpan.
  Angkat dan jatuhkan dipicu aktivasi tombol (`click` dengan `detail === 0`), sebab pembaca layar
  dalam *browse mode* tidak mengirim tombolnya. Daftar yang menolak tetap didarati dan menyebut
  alasannya, dan begitu pula daftar yang tidak punya slot untuk butir yang datang.
- **`FreedaySortable.move(item, toList, index)`**, jalur tanpa seret (WCAG 2.5.7) untuk menu "Pindah
  ke…" buatan app.
- **Gulir otomatis** saat seretan ditahan dekat tepi wadah gulir atau jendela, per sumbu dan tetap
  instan meski halaman memakai `scroll-behavior: smooth`.
- **`FreedayBlazor.sortOn`** membatalkan `fdy-sort-change` di giliran yang sama lalu meneruskan detailnya
  ke .NET, dengan record `FdySortChangeDetail`. Sebelumnya app Blazor tidak bisa memakai sortable
  dengan benar, karena `on()` menjawab sesudah kit memindahkan DOM milik Blazor.
- Tipe `FdySortCheckDetail` di `.d.ts` Vue dan React. Ada delapan string baru di `TEXT`.

### Changed
- **Fokus sesudah langkah papan ketik menunggu render app**, paling lama 2 detik, dan tidak pernah
  merebut fokus dari pengguna yang sudah pindah. Dulu fokus dicari sekali lewat `setTimeout 0`, yang
  terlalu cepat untuk Blazor. Langkah baru menghentikan pengawasan langkah sebelumnya, jadi dua
  langkah cepat tidak saling merebut fokus.
- **Daftar tanpa grup ikut mendapat gulir otomatis.** Disengaja: 3.27.0 mencatatnya sebagai hal yang
  belum ada di kit.

### Catatan
- Untuk app konsumen tidak ada yang wajib diubah. Semua daftar sortable-nya tanpa grup. Lima uji 3.27.0 di
  `browser/sortable.mjs` tetap hijau, dan satu-satunya yang disunting adalah ekspektasi detail yang
  mendapat tiga field baru.
- Ada 17 uji baru di `browser/sortable-group.mjs`, masing-masing ditunjukkan merah lebih dulu: pointer,
  daftar kosong, aturan fixed, veto, papan ketik, `move()`, gulir otomatis, Vue lintas daftar, bridge
  Blazor, dan regresi fokus dua langkah cepat. Ada juga dua uji .NET dan spec WebKit pertama untuk
  sortable (`webkit/sortable-group.spec.mjs`). Spec WebKit itu menguji pembatalan angkatan saat
  pegangannya dicabut, yang di WebKit hanya ditangkap MutationObserver karena tidak ada `blur`.
- Review akhir menemukan regresi yang dibuktikan dengan probe sebelum rilis: dua langkah papan ketik
  dalam 2 detik di daftar Vue/React/Blazor tanpa grup melempar fokus kembali ke butir pertama.
  Regresi itu sudah diperbaiki dan dijaga uji.

## [3.27.0] - 2026-11-27

**Carousel: posisi dan autoplay** (`#123`, butir terakhir audit state machine). Ditambah perbaikan
alat uji yang belum dirilis sejak 3.26.0.

### Fixed
- **Dua tekanan cepat pada Next berpindah dua slide.** Handler gulir membulatkan posisi gulir halus
  yang masih berjalan dan menimpa indeks yang baru diset, jadi tekanan kedua dihitung dari slide yang
  ditinggalkan dan carousel berhenti di slide 2, bukan 3. Kini indeks dibiarkan sampai gulir yang
  dimulai skrip tiba; pointer, roda atau sentuhan di viewport mengambil alih kapan saja.
- **Autoplay tidak lagi menyala saat fokus papan ketik masih di dalam.** `mouseleave` memulainya
  tanpa melihat fokus. Kini ia lanjut hanya bila pointer dan fokus sama-sama di luar.
- **Di bawah reduced motion, autoplay tidak pernah jalan.** Saat dimuat ia memang tidak mulai, tetapi
  `mouseleave` atau `focusout` pertama menyalakannya. Gulir dari panah, titik dan tombol panah juga
  tidak lagi beranimasi, sebab gulir animasi dari skrip tidak terjangkau aturan reduced-motion di
  `base.css`.

### Catatan
- Diuji di `browser/carousel.mjs` (fixture carousel pertama di repo): tiga kasus merah pada kode
  lama, ditambah satu penjaga bahwa autoplay masih maju bila tidak disentuh. Harness mendapat
  `setReducedMotion()`.
- **`theme-pref.mjs` tidak lagi merah di CI.** Sebabnya bukan di kit, dan bukan dugaan yang dicatat
  sebelumnya (penyetoran `localStorage` yang kalah cepat). Diukur dengan Chrome penuh, mesin yang
  dipakai CI: tulisan `localStorage` hilang pada muat ulang **pertama** sebuah sesi, 2 dari 72 muat
  ulang, dan nilainya tetap tidak ada setengah detik kemudian. Muat ulang berikutnya di sesi yang
  sama selalu benar. Dokumen pertama itu adalah halaman yang diberikan lewat baris perintah Chrome.
  `browser/harness.mjs` kini membuka Chrome di `about:blank` dan memuat fixture lewat `Page.navigate`,
  seperti halaman nyata tiba: 0 dari 72, dan `theme-pref.mjs` 0 kegagalan dalam 30 putaran (2 dari 30
  sebelumnya). Laptop tidak pernah melihatnya karena memakai `chrome-headless-shell`.
- **`theme-pref.mjs` di mesin bermode gelap.** Emulasi skema terang mendarat sesudah halaman dimuat, jadi
  di OS gelap satu `fdy-theme-change` tercatat sebelum uji berbuat apa pun. Catatan event kini dimulai
  sesudah skemanya dipatok.

## [3.26.0] - 2026-11-27

**Pohon `FdyCascade` Blazor mengikuti host** (`#123`), butir terakhir kelas "nilai dan opsi dari host"
yang 3.25.0 tutup untuk nilai di enam wrapper dan opsi autocomplete.

### Added
- **`FreedayCascade.setNodes(root, tree)`**, dengan pohon `[{ value, label, children }]` yang dibaca
  seperti `<ul>` seed: nilai kosong jatuh ke label, tanpa anak berarti daun. Tampilan kembali ke
  tingkat atas dan jalur nilai terpilih dicari ulang; nilai yang tidak ada di pohon baru menampilkan
  placeholder sampai host menyetel yang ada.

### Fixed
- **`FdyCascade` Blazor mendorong `Nodes` yang berubah sesudah render pertama.** Enhancer menelan
  `<ul>` seed saat init, jadi pohon yang diganti host tidak pernah tampil. Pohon dibandingkan menurut
  isi (kesetaraan record C# membandingkan `Children` per referensi), dan didorong sebelum `Value`,
  supaya nilai yang hanya ada di pohon baru menemukan jalurnya.

### Catatan
- Diuji: 2 bUnit dan 1 uji peramban baru, merah pada kode lama.

## [3.25.0] - 2026-11-27

**Nilai dari host sampai ke layar, di setiap wrapper Blazor** (`#123`, sisa audit 3.24.0). Wrapper
yang menyerahkan DOM-nya ke enhancer me-render seed-nya sekali. Selama ini hanya state
(`Disabled`, `Readonly`, `Invalid`, `Required`) yang didorong sesudahnya, jadi `Value` yang diubah
host, misalnya tombol "bulan ini" atau formulir yang dimuat ulang, tidak pernah tampil. `FdyCombo`
satu-satunya yang benar. Diukur sebagai kelas, bukan tiga komponen yang dilaporkan: enam wrapper.

### Added
- **`setValue(root, value)`** di `FreedayDatepicker`, `FreedayTimepicker`, `FreedayCascade` dan
  `FreedayAutocomplete`, **`FreedayDatepicker.setRange(root, from, to)`** untuk rentang dua picker,
  dan **`FreedayAutocomplete.setOptions(root, labels)`**. Semuanya senyap: tidak ada event
  perubahan, jadi binding yang menyetel nilai tidak mendengarnya kembali sebagai pilihan. Datepicker
  menerima `YYYY-MM-DD`, `YYYY-MM` di mode bulan, dan `"awal/akhir"` di rentang satu kolom.
  `setRange` menautkan ulang batas akhir seperti sesudah memilih. String kosong mengosongkan.

### Fixed
- **`FdyDatepicker`, `FdyMonthpicker`, `FdyTimepicker`, `FdyCascade`, `FdyAutocomplete` dan
  `FdyDateRange` Blazor mendorong `Value` / `From` / `To` yang berubah sesudah render pertama.**
  Nilai yang dipilih pengguna tidak didorong balik.
- **`FdyAutocomplete` Blazor mendorong `Options` yang berubah**, dibandingkan menurut isi, jadi host
  yang membuat list baru dengan isi yang sama di setiap render tidak memicu apa pun.
- **`FdyAutocomplete` Blazor melaporkan teks bebas saat diketik**, sama seperti Vue dan React.
  Sebelumnya hanya pilihan yang sampai ke `ValueChanged`, jadi teks yang tidak cocok dengan saran
  tampil di isian sementara `Value` memegang nilai lama.
- **Autocomplete jalur mentah membaca opsinya dari daftar setiap kali dipakai.** Opsi yang
  di-render app sesudah init tidak pernah terlihat, dan flag ready menolak init ulang.

### Catatan
- **`Nodes` `FdyCascade` Blazor belum didorong.** Enhancer cascade menelan `<ul>` seed-nya dan tidak
  punya API untuk mengganti pohonnya; dicatat di `NEXT-UP.md` §1.
- Diuji: 9 bUnit (`FdyValuePushTests`) dan 3 uji peramban (`browser/set-value.mjs`), semuanya merah
  pada kode lama.
- **Harness peramban: halaman diserahkan ke uji sesudah fixture-nya termuat** (`browser/harness.mjs`).
  Chrome dibuka dengan fixture sebagai halaman awal, dan soket CDP bisa tersambung saat tab masih
  `about:blank`, yang `readyState`-nya sudah `complete`. `palette-os-dark` gagal begitu di jalanan
  rilis ini: `document.documentElement` terbaca `null` saat dokumen fixture menggantikannya. Tujuh
  spesifikasi menunggu dengan cara yang sama. Balapannya bergantung waktu, jadi tidak bisa dibuktikan
  merah secara deterministik; yang diukur adalah ketujuhnya hijau dan suite penuh hijau sesudahnya.

## [3.24.0] - 2026-11-27

**Satu keadaan, satu pintu.** Audit state machine implisit di kit (dan di sebuah app konsumen yang memakainya)
menemukan keadaan yang disimpan sebagai beberapa variabel terpisah, yang bisa saling bertentangan.
Rilis ini menambah `useLoad` untuk app, dan menutup sembilan cacat kit dari kelas yang sama
(`#123`). Setiap cacat direproduksi di peramban atau bUnit dulu, dan ujinya terbukti merah pada kode
lama.

### Added
- **`useLoad`** di Vue dan React (`/vue`, `/react`). Satu muatan data sebagai satu nilai:
  `idle`, `loading` (dengan `previous`), `ready` (dengan `data`), atau `error` (dengan `error` dan
  `previous`), sesuai keadaan yang `docs/screen-states.md` sebut untuk area data. `load()`
  membatalkan permintaan sebelumnya lewat `AbortSignal` dan membuang jawaban yang datang sesudah
  muatan yang lebih baru dimulai. Data lama hanya bisa diambil lewat nama `previous`, jadi menampilkan
  data basi selalu keputusan yang terlihat di template. Tipe `LoadState<T>` ikut diekspor.

### Fixed
- **`FdyCfl` tidak lagi mencampur baris dua kueri**, di Vue, React dan Blazor. "Load more" di dalam
  jeda debounce membaca kotak pencarian yang sudah berisi ketikan baru, lalu menambahkan halaman 1
  kueri baru di bawah halaman 0 kueri lama. Kini ia meminta halaman berikut untuk kueri baris yang
  tampil. Pencarian baru yang gagal tidak meninggalkan baris kueri lama di bawah teks baru, dan
  "Try again" mengulang permintaan yang gagal beserta kuerinya.
- **`FdyCfl` Blazor saat dibuka ulang dan ditutup.** Membuka ulang tidak lagi menampilkan baris
  pencarian terakhir sampai halaman baru tiba. Menutup membatalkan permintaan yang sedang berjalan
  dan pencarian yang menunggu debounce. "Try again" mengulang halaman yang gagal, sama seperti Vue
  dan React, alih-alih memuat ulang halaman 0.
- **`FdyTable` tidak lagi berputar me-render tanpa henti** saat induk menyimpan hasil `onProcess` /
  `Process` ke state-nya. React: tabel mode server tanpa prop `filters` membuat objek filter baru
  setiap render, dan literal `columns`/`page` di induk berbuat sama; terukur 8.625 laporan dalam
  setengah detik. Blazor: render queue meluap sampai stack overflow. Kini laporan hanya dikirim saat
  baris di halaman atau totalnya berubah, di kedua stack. Vue sudah aman dan kini ikut dijaga uji.
- **`FdyModal` dan `FdyDrawer`: `open` tidak lagi menyimpang dari `<dialog>`**, di Vue, React dan
  Blazor. Chrome menghormati `cancel` yang dicegah hanya sekali per aktivasi pengguna, jadi Escape
  kedua menutup dialog sementara app masih memegang `open=true`, dan tidak bisa membukanya lagi.
  Kini yang `dismissible` melaporkan penutupan itu, dan yang tidak dibuka kembali.
- **Datepicker: Escape menutup panel dari mana pun di dalamnya**, di ketiga stack. Sebelumnya hanya
  dari grid, jadi fokus di panah bulan membuat Escape tidak berbuat apa-apa. Di jalur mentah panah
  yang dibangun ulang kini mempertahankan fokus, dan panel menutup saat fokus keluar dari field,
  sama dengan Vue dan React (sekaligus membuang setengah rentang yang tertunda).
- **Stepper: selama penjaga `waitFor` memutuskan, tidak ada navigasi yang lolos.** Klik header
  langkah dulu lolos, dan saat penjaga menjawab, Next bergerak dari posisi yang baru: perpindahan
  yang tidak pernah ditanyakan ke penjaga, sementara yang disetujui hilang.
- **Upload:** `setProgress` sesudah `done()`/`fail()` mengembalikan baris ke keadaan mengunggah,
  bukan bilah progres di bawah tulisan "Uploaded". Sorotan `is-dragover` hilang saat seretan keluar
  dari zona lewat elemen anak atau dibatalkan dengan Escape.
- **Form:** tombol `<button type="reset">` milik form kini menghapus pesan galat dan status
  "sudah dikirim", seperti `api.reset()`.
- **Tabel mentah:** Escape yang menutup panel filter tidak lagi ikut menutup modal di belakangnya.

### Catatan
- **Belum dikerjakan, dicatat di `NEXT-UP.md`:** pembungkus Blazor `FdyAutocomplete`,
  `FdyDatepicker` dan `FdyDateRange` tidak mendorong `Value`/`From`/`To` atau `Options` yang
  berubah sesudah hidrasi (butuh API `setValue` di enhancer, jadi dirancang terpisah); opsi
  autocomplete mentah yang ditambahkan belakangan; dan carousel (indeks ditimpa saat gulir halus,
  autoplay saat fokus di dalam), yang baru dilacak di kode.
- `FdyModal`/`FdyDrawer` Blazor diperbaiki di jembatan JS, jadi tidak tercakup bUnit; jalurnya sama
  dengan Vue dan React yang diuji di peramban.

## [3.23.0] - 2026-11-26

**Empat catatan dari sebuah app konsumen (§29 sampai §31 di catatan app itu, dan satu temuan di §26).**
Formulir di komponen anak kini tervalidasi, tautan teks punya nama di daftar kelas, tab bisa berganti
menjadi pemilih di wadah sempit, dan layar rujukan tidak lagi kehilangan `<h1>`-nya di HP.

### Added
- **`.fdy-tabs--picker-narrow` dan `.fdy-tabs__picker`** (`#121`, §31). Saat lebar tab itu sendiri
  40rem atau kurang, satu combo berisi bagian yang sama menggantikan daftar tab. Ini container query,
  jadi tab di laci 20rem pada desktop ikut berganti; di bawah Safari 16 aturan yang sama berlaku
  menurut lebar viewport. Di jalur mentah `freeday-tabs.js` membangun pemilihnya, menamainya dengan
  label tablist (atau `data-fdy-text-picker`, bawaan `Section`), dan menyinkronkan keduanya. Di Vue,
  React dan Blazor pemilihnya `FdyCombo` yang diikat ke state yang sama, di dalam
  `.fdy-tabs__picker` sebelum daftar. Daftar hanya disembunyikan bila ada pemilih di depannya, jadi
  kelas ini tanpa pemilih tidak mengubah apa pun.
- **`.fdy-link` dan `.fdy-link--muted`** (`#120`, §30). `<a>` polos sudah lama dilukis sebagai tautan
  oleh `base.css`, tetapi tidak ada kelas di `COMPONENTS.md` yang mengatakannya, dan daftar kelas itu
  tertutup. `--muted` untuk kolom nama yang masing-masing membuka catatannya sendiri: tinta teks
  dengan garis bawah redup, primary saat hover. Keduanya mempertahankan garis bawah saat diam, supaya
  tautan tidak dikenali dari warna saja. Aturan tautan lawan tombol ditulis di sebelahnya.

### Changed
- **`useFreeday` menjangkau DOM yang dipasang komponen anak belakangan** (`#119`, §29), di Vue dan
  React. Formulir `data-fdy-validate` yang dirender anak di balik `v-if` atau kondisinya sendiri tidak
  pernah terhidrasi: `onUpdated` dan efek React milik komponen yang berubah, yaitu anak, bukan
  pemanggil `useFreeday`. Isian wajib yang kosong lolos terkirim. Kini `useFreeday` mengamati
  subtree-nya dan menghidrasi ulang di microtask yang sama, sebelum layar dilukis. `takeRecords()`
  membuang mutasi yang dibuat enhancer sendiri, jadi satu hidrasi tidak menjadwalkan hidrasi
  berikutnya.

### Fixed
- **`docs/reference-screen.html` punya `<h1>` di setiap lebar** (`#122`, temuan di §26). Judul topbar
  memakai `fdy-hide-below-md`, yang `display:none`, jadi di bawah 960px layar yang disalin setiap app
  baru tidak punya `<h1>` sama sekali. Judulnya sudah terpotong rapi di topbar sempit; diukur muat di
  320, 375 dan 412px tanpa gulir samping. `COMPONENTS.md` kini mengatakan bahwa utilitas `hide-below`
  juga mengeluarkan isinya dari pohon aksesibilitas, dan bahwa judul yang tidak boleh terlihat memakai
  `.fdy-visually-hidden`.

### Catatan
- **§31 tidak menjadi pembungkus bertipe `FdyTabs`.** Usulannya menyebut kunci, ARIA dan sinkronisasi
  sebagai milik kit. Di jalur mentah memang demikian. Di stack bertipe, tab yang statenya dipegang
  framework sudah sinkron lewat nilai yang sama, dan ARIA pemilihnya milik `FdyCombo`. Navigasi
  papan ketik daftar tab tetap ditulis app sampai ada pemakai kedua yang membutuhkan pembungkusnya.
- Diuji di `browser/child-hydration.mjs` (Vue dan React: formulir anak tervalidasi, dan pengamat
  diam sesudah halaman tenang), `browser/tabs-picker.mjs` (tiga kasus, masing-masing terbukti merah
  oleh mutasi), uji kembar container query lawan cadangannya di `test/baseline.test.mjs`, dan
  penjaga `<h1>` tersembunyi di `test/docs.test.mjs`. Keempatnya merah pada kode lama.
- **Harness peramban: bundle uji kini mendarat lewat rename** (`browser/harness.mjs`). Setiap berkas
  spesifikasi berjalan di prosesnya sendiri dan memanggil `buildEntries()`, dan esbuild menulis dengan
  mengosongkan berkas dulu. Terukur di laptop: 27 dari 90.477 pembacaan selama pembangunan ulang
  serentak mendapati berkas 0 byte, dan halaman yang memuat skrip kosong tidak pernah terpasang. Di CI
  itu muncul sebagai `cfl-narrow` yang gagal dua kali pada tag ini sementara commit yang sama lulus
  di `main`. Sesudahnya 0 dari 102.634. Hanya alat uji; tidak ada yang terkirim di paket.

## [3.22.0] - 2026-11-24

**Sebuah app yang dipakai di HP punya tombol berukuran ibu jari, isian primary yang lebih dalam, dan
bilah aksi yang menempel di atas navigasi bawah.** Tanpa atribut baru, setiap token tetap bernilai
sama dengan 3.21.0 di terang, gelap, `soft`, `glass`, di bawah semua palet dan netral, selain satu
token baru, `--primary-700-rgb`, di setiap blok palet (tak ada yang membacanya tanpa
`data-primary-fill="deep"`). `test/token-snapshot.test.mjs` menjaganya.

### Added
- **`data-density="touch"`.** Menyetel `--control-h` ke `2.75rem` (44px) dan tidak mengubah yang lain.
  Di dalam region `compact` ia mempertahankan spasi compact.
- **`data-primary-fill="deep"`.** Isian primary memakai shade 700; hover, active, dan strong memakai 800;
  `--color-primary-rgb` dan cincin fokus memakai 700; label memakai `onDeep`. Hanya tema terang; tema
  gelap tidak berubah. `onDeep` bernilai putih di 18 palet (terukur: terendah lime 4,99:1, di ketiga
  netral slate, grey, dan stone). Setiap blok palet kini juga membawa `--primary-700-rgb`. Region bersarang mengulang `data-theme` dan `data-primary` di elemen yang sama. Wrapper
  polos memakai nilai terang `deep` di semua tema, jadi di bawah tema gelap (milik leluhur atau OS)
  isian dan tinta strong-nya salah.
- **`.fdy-actionbar`** (`src/components/actionbar.css`, hanya CSS): aksi yang menempel di atas navigasi
  bawah dan tidak pernah menutup baris terakhir. Boleh berada di dalam satu wrapper halaman seperti
  `.fdy-page` yang menjadi anak terakhir `main`. Di HP (720px ke bawah) bar selebar layar, seperti
  navigasi bawah. Bersamanya token `--fdy-bottomnav-h`.
- **`USAGE.md` §8 Mobile**: HP adalah layout sendiri, bukan desktop yang diperkecil.

### Fixed
- **Tinta label palet di bawah pengaturan gelap OS.** Tujuh palet bertinta gelap (orange, amber, lime,
  green, emerald, teal, cyan) menampilkan label putih di isian 500 selama OS gelap, bahkan dengan
  `data-theme="dark"`. Terukur sebelum perbaikan: orange 2,80, amber 2,15, lime 1,98, green 2,28,
  emerald 2,54, teal 2,49, cyan 2,43 :1. Sebabnya: aturan dasar `:root:not([data-theme="light"])` (0,2,0)
  mengalahkan blok palet (0,1,0), dan `buildPrimariesCss` hanya menulis kembaran gelap bila `onDark`
  berbeda dari `on`. Gerbang kontras tidak pernah memodelkan cakupan gelap OS. Kini ada kembaran
  gelap, dan tes kontras serta tes browser menjaganya.

### Changed
- **Tinggi navigasi bawah kini dinyatakan.** `--fdy-bottomnav-h` dideklarasikan di
  `.fdy-app--has-bottomnav` dan navigasi mengambil tingginya dari sana. Tingginya dulu 61,39px karena
  isi satu item (ikon, label) 0,39px lebih tinggi dari 44px; kini tepat 61px. Dengan font app yang lebih
  tinggi, label meluap ke padding bawah dan tidak lagi menambah tinggi bilah.
- **`.fdy-actionbar` sebagai anak terakhir `.fdy-app__main`** meniadakan padding bawah main dengan margin
  negatif per konteks, sehingga di akhir halaman ia bersandar rata pada navigasi atau tepi viewport.
- **Docs.** `USAGE.md` §0 kini menyebut "di luar jaminan kit" sebagai ganti "terkunci". Daftar
  `data-density` di README, `docs/getting-started.md`, dan `docs/agent-onboarding.md` memuat `touch`.

### Upgrade
- Ganti `--control-h: 2.75rem` yang disetel tangan dengan `data-density="touch"`.
- Ganti primary yang lebih dalam yang disetel tangan (`--color-primary: var(--primary-700)` dan
  kawan-kawannya) dengan `data-primary-fill="deep"`.
- Penyetelan `--color-on-primary` bertinta gelap di bawah `[data-theme='dark']` baru boleh dihapus
  setelah region gelap itu membawa `data-primary` di sebelah `data-theme` (`USAGE.md` §5b). Perbaikan
  kit hanya berlaku di scope yang menaruh keduanya pada elemen yang sama; region gelap bersarang yang
  mewarisi palet dari `<html>` masih butuh aturan itu.
- `--color-on-primary` yang disetel tangan di bawah `:root[data-primary=…]` kini kalah dari
  `:root:not([data-theme="light"])[data-primary=…]` saat OS gelap. Hapus override itu dan pakai
  `data-primary-fill="deep"` dalam perubahan yang sama.

## [3.21.0] - 2026-11-20

**Sebuah app memutuskan tampilannya sendiri.** Sebelum rilis ini kit hanya menawarkan palet primary,
dan semua abu-abu tetap slate yang kebiruan. App yang tidak mengubah apa pun tampil persis seperti
halaman docs kit, jadi keputusan tampilan sering tidak pernah diambil.

### Added
- **`data-neutral="slate|grey|stone"`, sumbu kelima.** Ia mengarahkan ulang ramp alias `--neutral-*`
  yang dibaca setiap abu-abu: permukaan, teks, border, kontrol, dan tinta `on-*`. `slate` tetap
  bawaan. `grey` tanpa rona; `stone` hangat. Keduanya mempertahankan kecerahan slate di tiap shade,
  jadi rasio kontras bergeser paling banyak sekitar 0,1 (terukur: grey 0,04, stone 0,11). Gerbang kontras mengukur semua
  pasangan di kedua tema, `soft` dan `glass`, dan di bawah 18 palet. Ramp alias kini punya 14 shade
  karena `slate` mendapat shade `850` (`#1c2130`, nilai `--color-border-muted` gelap yang dulu
  literal).
- **Kontrak identitas di `USAGE.md` §0**: apa yang dimiliki app (sumbu, keluarga huruf, bobot, bentuk,
  kedalaman, gerak) dan apa yang tidak, ditambah brief identitas yang diisi sebelum layar pertama.
- **Tabel komposisi di `USAGE.md` §7b.** Tabel 15 arketipe layout kini ikut terkirim di paket;
  sebelumnya ia hanya ada di `reference/README.md`, yang tak pernah dikirim.

### Changed
- **Blok onboarding di `docs/agent-onboarding.md` ditulis ulang**: app baru memutuskan tampilannya
  sebelum layar pertama. Proyek yang menyalin blok itu perlu menggantinya seluruhnya.

### Fixed (docs)
- **Klaim soal `data-primary` pada elemen bersarang dikoreksi.** Yang tertulis: palet bisa dipasang
  di elemen mana pun untuk mengubah satu region. Yang benar: ramp `--primary-*` ikut berubah, tetapi
  token semantic yang membacanya dihitung di `:root` dan tidak ikut turun. Region bersarang butuh
  `data-theme` di elemen yang sama supaya token semantic dihitung ulang di sana. Dikoreksi di
  `docs/index.html`, `tokens/build.mjs`, `USAGE.md` §5b, `COMPONENTS.md`, dan
  `docs/agent-onboarding.md`, dan dijaga satu uji peramban.
- **Di wrapper polos, sumbu hanya setengah berlaku.** Palet menggeser tinta label tetapi tidak
  fill-nya; netral menggeser tinta tone, border, stripe, dan border danger tetapi tidak
  permukaannya. Jadi jangan pasang sumbu di wrapper polos: pasang di `<html>`, atau di region
  bersama `data-theme`.
- **Batasan yang didokumentasikan:** island terbalik (`data-theme` di sebuah region) di app dengan
  palet atau netral bukan-default harus mengulang `data-primary` dan `data-neutral` di elemen yang
  sama. Tanpa itu, label di atas fill oranye, amber, lime, hijau, emerald, teal, atau cyan jatuh ke kisaran
  2 sampai 3,8:1 (lime 1,98:1 dan oranye 2,80:1 di island gelap; island terang di app gelap 3,09 sampai 3,77:1). Sudah begitu sejak 3.20.0; akar masalahnya dicatat di `NEXT-UP.md`.
- `noir` kini mengikuti netral yang dipilih, dan nama token `--bw` serta `--dur-base` di docs
  dikoreksi.

### Catatan
- **Tanpa `data-neutral`, keluarannya tidak berubah.** Setiap token bernilai sama dengan 3.20.0 di
  terang, gelap, `soft`, `glass`, dan di bawah tiap palet. `test/token-snapshot.test.mjs` menjaganya
  terhadap nilai yang direkam dari 3.20.0.
- **Tiga triple Tier-1 tidak lagi dikeluarkan**: `--slate-0-rgb`, `--slate-900-rgb`, dan
  `--slate-950-rgb`. Pengganti bagi yang membacanya langsung: `--neutral-0-rgb`, `--neutral-900-rgb`,
  `--neutral-950-rgb`. Nilainya sama di bawah slate.
- Tidak ada perubahan pada `src/components/*.css`, enhancer, atau pembungkus.

## [3.20.0] - 2026-11-19

**Rentang tanggal dalam satu kolom.** `FdyDateRange` selama ini dua picker bersebelahan: makan dua
kolom di filter bar, patah jadi dua baris di layar sempit dengan `–` tertinggal di baris pertama, dan
rentangnya tidak pernah terlihat utuh di satu kalender. Diminta dari sebuah app konsumen (§28 di
catatan app itu), dengan enam filter bar yang memakainya.

### Added
- **`layout="single"` di `FdyDateRange`** (`#118`, §28), di Vue, React, Blazor (`Layout =
  FdyDateRangeLayout.Single`) dan jalur mentah (`data-fdy-daterange data-layout="single"` pada `div`
  kosong). Satu pemicu berisi kedua tanggal dan satu kalender. Hari pertama yang dipilih menjadi
  awal dan panel tetap terbuka; hari kedua menjadi akhir dan panel menutup. Hari sebelum awal
  menjadi awal yang baru, tidak ditukar diam-diam. Hari yang di-hover atau difokus keyboard
  menggambar pita pratinjau dengan ujung yang belum terisi, jadi rentangnya terlihat sebelum
  dikomit. Escape dan klik di luar membuang awal yang belum punya akhir.
- **Nilainya hanya berubah saat rentangnya utuh**, jadi `change` dan `settled` datang bersamaan di
  bentuk ini. Jalur mentah memancarkan `fdy-daterange-settled` saja. `data-value` di akarnya berbentuk
  interval ISO 8601 `"awal/akhir"`, atau kosong selama rentangnya belum utuh, sehingga
  `data-fdy-required` berlaku tanpa aturan baru di `freeday-form.js`.
- **Prop baru:** `layout`, `placeholder` (bawaan `Select dates`; enhancer `Choose dates`),
  `rangeStartLabel` dan `rangeEndLabel` (bawaan `range start` / `range end`), yang ditambahkan ke nama
  aksesibel hari awal dan akhir supaya kedua ujung tidak dibedakan oleh warna saja. Di jalur mentah
  kuncinya `data-fdy-text-range-start`, `-range-end`, `-label-range` dan `-placeholder-range`.
  `FdyDateRangeLayout` diekspor sebagai tipe dari `/vue` dan `/react`.
- **`.fdy-datepicker--range`**, `.is-range-start` dan `.is-range-end`. Lebar maksimum pemicu 18rem,
  sebab pasangan tanggal terpanjang yang diukur butuh 14,63rem (`id`) sampai 15,13rem (`en-US`).

### Changed
- **Pita `.in-range` kini menyambung.** Sel hari berjarak 2px, jadi pita di jalur mentah bentuk
  `split` selama ini bergaris. Tiap sel di pita kini menutup celah di kedua sisinya, dan cincin fokus
  dikembalikan pada sel pita, yang tadinya tertimpa bayangan pita.

### Catatan
- **Satu kalender per stack, tanpa salinan baru.** `FdyDatepicker` Vue dan React menggambar rentang
  itu sendiri saat `FdyDateRange` menyediakan konteks internal (`provide` di Vue, Context di React).
  Rentang tidak dijadikan prop `FdyDatepicker`, sebab bentuk nilai yang ditentukan prop lain adalah
  cacat yang memensiunkan `mode="month"`. Aturan murninya (ujung mana yang tampil, keadaan tiap sel,
  arti sebuah klik) ada di `adapters/core/date-range.js`; enhancer memegang salinannya sendiri karena
  alasan yang sama dengan `month-grid.js`.
- **Bentuk `split` di Vue dan React tetap tanpa pewarnaan `.in-range`**, seperti sebelumnya. Tiap
  pickernya berdiri sendiri, dan menambahkannya tidak diminta.
- **`Layout` di Blazor dibaca sekali**, pada render pertama, seperti setiap seed lain yang komponen
  itu serahkan ke enhancer.
- Diuji di `browser/daterange-single.mjs`: 13 kasus dengan mouse dan tombol asli di ketiga
  implementasi, termasuk form yang menolak rentang setengah jadi. Tiga mutasi (komit di klik
  pertama, pita pratinjau hilang, setengah rentang bertahan sesudah ditutup) masing-masing membuat 5,
  4 dan 1 kasus merah. Ditambah 3 uji bUnit dan 5 uji unit untuk `date-range.js`.

## [3.19.1] - 2026-11-09

Hanya dokumen dan uji. Tidak ada perubahan pada CSS, enhancer, atau pembungkus.

### Docs

- **Jumlah pembungkus tidak lagi ditulis dengan kata** (`#117`, §27). "Eleven" dan "thirteen" dipakai
  untuk himpunan yang sama di 18 tempat dalam lima berkas, enam di antaranya di blok tempel
  `agent-onboarding.md`. Agen yang menuruti "the eleven" dapat menyimpulkan dua komponen tidak punya
  pembungkus. Kini tiap kalimat menunjuk ke daftar namanya, yang sudah dijaga uji.
  `FdyTableFooter` disebut sebagai bagian dari `FdyTable`.
- **`timepicker` keluar dari daftar "no wrapper"** (`#117`). `FdyTimepicker` ada di ketiga stack, dan
  paragraf yang sama melarang menulis markup mentahnya. Yang tidak punya pembungkus adalah
  `datetimepicker`.
- **`FdyChart` perlu enhancer di Vue dan React** (`#117`). Blok tempel mengatakan pembungkus bertipe
  tidak perlu `import '@cahyo-dimas/freeday'`. `FdyChart` melukis lewat `window.FreedayChart`, jadi
  tanpa impor itu grafiknya tidak tergambar. Dicatat di blok tempel dan di `COMPONENTS.md`.

### Catatan

- Proyek yang menyalin blok `agent-onboarding.md` perlu menggantinya seluruhnya.
- Uji baru di `test/docs.test.mjs`: kata bilangan untuk pembungkus ditolak di tujuh dokumen, dan
  nama di daftar "no wrapper" tidak boleh punya pembungkus.

## [3.19.0] - 2026-11-09

**`FdyAutocomplete` kini berlaku seperti input.** Keduanya ketahuan saat tiga isian `<input list>`
dipindahkan ke komponen ini (§25 di catatan app itu): `maxlength` dan pesan per-kolom hilang tanpa
suara, dan isian yang punya nilai bawaan membuka daftar berisi satu saran.

### Changed
- **Atribut yang tidak dikenal `FdyAutocomplete` mendarat di `<input>`-nya** (`#115`), di ketiga
  stack: `maxlength`, `inputmode`, `name`, `data-fdy-msg-required`, dan listener. Sebelumnya atribut
  itu jatuh ke `div` pembungkus di Vue, dan hilang di React serta Blazor. `class` dan `style` tetap
  di akar. **Di Vue ini perubahan perilaku:** atribut seperti `data-testid` yang dulu ada di akar kini
  ada di input. Yang menjadi kontrak combobox (`role`, `type`, `autocomplete`, ARIA) tetap milik
  komponen. React menerima atribut input lewat tipenya; Blazor lewat `AdditionalAttributes`.
- **Daftar autocomplete terbuka utuh, dan hanya ketikan yang menyaringnya** (`#115`), di Vue, React,
  dan enhancer yang dipakai Blazor serta jalur mentah. Nilai yang sudah ada di isian bukan kueri.
  Penyaringan dilupakan saat daftar ditutup, jadi tombol panah juga membukanya utuh; di enhancer
  sebelumnya tombol panah membuka opsi sisa saringan terakhir.

### Fixed
- **Pesan per-kontrol `FdyAutocomplete` kini sampai ke aturan form** (`#115`), sebab aturan itu
  membacanya dari input.

### Docs
- **`.fdy-title-page` di dalam `.fdy-app` adalah `<h2>`** (`#116`, §26). `COMPONENTS.md` sudah
  menyebutnya, tetapi `USAGE.md` dan `docs/agent-onboarding.md` masih berbunyi `<h1>` saja. Blok
  onboarding berubah di butir 4, jadi salinannya di proyek konsumen perlu diganti saat naik versi.
- **`title` di `FdyAppShell` adalah nama halaman yang sedang dibuka**, bukan nama produk. Ia
  dirender sebagai `<h1>` dokumen; nama produk tempatnya di merek sidebar (`brand`, Blazor
  `BrandContent`).

### Catatan
- **§26 tidak mengganti `<h1>` shell menjadi `<p>`.** Contoh kit selalu mengisi `title` dengan nama
  halaman, jadi `<h1>`-nya memang benar. Yang keliru adalah mengisinya dengan merek.
- **§25b tidak diambil.** Premisnya, bahwa string kit lain dapat disetel sekali di `<form>`, hanya
  berlaku untuk pesan validasi. Autocomplete juga dapat dipakai di luar form, dan bawaan Inggris yang
  sama ada di `FdyCfl` serta `FdyTable`. Kalau dibutuhkan, bentuknya teks bawaan untuk seluruh kit.

## [3.18.0] - 2026-11-07

**Setiap kontrol bernilai kini dapat dijadikan wajib, di ketiga stack.** 3.12.0 (`#096`) memberi
`required` ke lima kontrol berpemicu tombol dan meninggalkan tiga (§24 di catatan app itu).
Akibatnya, menukar isian wajib ke `FdyAutocomplete` **membuang validasinya tanpa suara**: tidak ada
galat dan tidak ada peringatan. Formulirnya hanya berhenti menuntut isian itu. Audit kelasnya
menemukan dua kontrol lain dengan celah yang sama, dua cacat di aturan validasinya sendiri, dan
satu cacat di semua jembatan Blazor.

### Added
- **`required` di `FdyAutocomplete`** (`#114`), Vue · React · Blazor (`Required`). Ini `required`
  **native**, dipasang di input-nya. Input itu dapat disunting, jadi validasi bawaan peramban
  sudah berlaku seperti pada `<input>` lain.
- **`required` di `FdyCfl`** (`#114`), ketiga stack. Ia merender `data-fdy-required` di grup
  isiannya, dan grup itu kini mencerminkan kunci baris terpilih (`rowKey`, dipisah koma bila
  `multiple`) di `data-value`. Penolakan menandai dan memfokuskan tombol pembuka.
- **`required` di `FdyDateRange`** (`#114`), ketiga stack, diteruskan ke **kedua** ujung. Prop ini
  tidak ada di daftar §24. Masing-masing datepicker sudah punya `required`, tetapi tidak ada prop
  rentang yang meneruskannya.
- **Jalur mentah `freeday-cfl.js` mencerminkan `data-value`** di grup isiannya setiap kali baris
  dipilih. Nilainya `data-value` baris itu, atau kunci tampilannya bila baris tidak punya. Dengan
  begitu `data-fdy-required` di grup bekerja tanpa pembungkus.
- **`setState(root, { required })`** di kelima enhancer yang punya `setState` (combo, datepicker
  termasuk mode bulan, timepicker, cascade, autocomplete).

### Fixed
- **Dua kontrol dalam satu `.fdy-field` saling menghapus pesan** (`#114`). Slot pesan dicari per
  field, jadi mengisi ujung "dari" pada rentang menghapus pesan yang masih dibutuhkan ujung
  "sampai". Akibatnya ujung itu tetap merah tanpa keterangan. Cacat yang sama mengenai dua input
  native yang berdampingan. Kini slotnya tetap tampil selama masih ada kontrol yang merujuknya dan
  masih invalid.
- **`Required` di Blazor hanya terbaca saat render pertama** (`#114`), di kelima kontrol 3.12.0.
  Sesudah hidrasi komponennya berhenti merender, dan `setState` tidak membawa `required`. Isian
  yang wajib secara bersyarat (`Required="@isPerusahaan"`) tidak pernah ikut berubah. Kini
  `Required` ikut didorong bersama tiga state lainnya.
- **Mencabut syarat wajib tidak menghapus galat yang sedang tampil.** `MutationObserver` aturan
  form kini juga mengamati `data-fdy-required`, dan akar yang tak lagi wajib tidak pernah ditolak.
- **Dorongan `setState` yang tidak mengubah apa pun menghapus tanda merah dari form** (`#114`).
  Blazor mendorong semua state setiap kali induknya merender ulang. Menulis ulang `invalid: false`
  yang tidak berubah mencabut `aria-invalid` yang dipasang `freeday-form.js`, sehingga pesannya
  tertinggal di bawah isian yang tidak lagi merah. Kelima enhancer kini menulis `aria-invalid`
  hanya bila `invalid` dari host benar-benar berubah. Vue dan React tidak terkena: keduanya hanya
  menambal atribut yang ikatannya berubah.
- **Tombol pembuka `FdyCfl` di Blazor tidak punya `aria-haspopup="dialog"`**, padahal Vue dan
  React memilikinya. Aturan form mencari elemen yang ditandai lewat atribut itu.

### Catatan
- **Koreksi atas 3.12.0.** Catatan rilis itu menulis bahwa `FdyAutocomplete` dan `FdyCfl`
  "merender `<input>` asli, jadi `required` native yang cocok". Untuk Cfl itu keliru. Input-nya
  `readonly`, dan input readonly dikecualikan dari validasi bawaan peramban (`willValidate`
  bernilai `false`), jadi `required` di sana tidak pernah menolak apa pun. Usulan §24 menyalin
  kekeliruan itu. Seandainya diterapkan apa adanya, Cfl akan tampak wajib tanpa pernah menolak.
  Ujinya kini menegaskan `willValidate === false` di fixture, supaya tidak ada yang mengembalikan
  Cfl ke jalur native.
- Penimpaan pesan per-kontrol (`data-fdy-msg-required`) pada `FdyDateRange` Vue jatuh ke akar
  `.fdy-daterange`, bukan ke kedua datepicker yang membacanya. Pakai `data-fdy-text-required` di
  `<form>`, seperti di React dan Blazor.

## [3.17.0] - 2026-11-05

**Pengalih tema terang/gelap, siap pakai di semua stack.** Setiap app sebelumnya menulis sendiri
penyimpanan pilihan, pembacaan `prefers-color-scheme`, dan pemasangan `data-theme`, sambil menebak
kontrak kit dari dokumen (§23 di catatan app itu). Catatan itu menyebut Blazor sudah punya.
Sebenarnya `FreedayBlazor.toggleTheme()` hanya pembantu demo: ia membalik atribut di `<html>`,
tidak menyimpan apa pun, dan tidak bisa kembali ke "ikuti sistem". Jadi tidak ada satu stack pun
yang punya.

### Added
- **`freeday-theme.js` → `window.FreedayTheme`** (`#113`), ikut di `freeday.js`:
  - `get()`, `resolved()`, `set(theme)`, `toggle()`, `attach(el)`, dan event `fdy-theme-change`
    di `document` dengan detail `{ theme, resolved }`.
  - Satu pilihan per perangkat: `'light'`, `'dark'`, atau `'system'`, disimpan di `localStorage`
    dan diterapkan ke `<html>`. Nilai lain ditolak dengan `TypeError`.
  - `'system'` **mencabut** `data-theme`, tidak menghitung nilainya. Token sudah mengikuti OS
    selama tidak ada `data-theme`, jadi pergantian OS langsung terlihat tanpa listener yang
    memutuskan apa pun. Event tetap dikirim supaya ikon tombol ikut berganti.
  - `toggle()` membalik yang **tampil** di layar, bukan pilihannya. Di OS gelap dengan pilihan
    `'system'`, tekan pertama menuju terang.
  - `attach(el)` menyerahkan wilayah yang `data-theme`-nya ditulis tetap di markup kepada pilihan
    pengguna, dan mengembalikan fungsi pelepas. Tanpa itu, atribut subtree selalu menang atas
    atribut dokumen.
  - Pilihan yang tersimpan diterapkan saat dimuat. Kalau tidak ada yang tersimpan, tidak ada yang
    disentuh, jadi markup yang membawa `data-theme` sendiri tetap utuh.
- **`useTheme(rootRef?)` di Vue dan React**, mengembalikan `theme`, `resolved`, `setTheme`, dan
  `toggleTheme`. Kedua adapter memuat inti yang sama sendiri, jadi tidak perlu impor akar, dan
  inti hanya terdaftar sekali walaupun dimuat dari dua jalur. Semua pemanggil di satu halaman
  tetap sinkron. Ref yang diberikan di-`attach` saat mount dan dilepas saat unmount.
- **Blazor:** `FreedayBlazor.setTheme`, `getTheme`, dan `getResolvedTheme`. `toggleTheme()` kini
  memakai inti yang sama, jadi ikut menyimpan dan mengenal `'system'`.
- **Cuplikan satu baris untuk `<head>`** di `COMPONENTS.md`, untuk menerapkan pilihan sebelum paint
  pertama. Gate baru di `test/docs.test.mjs` memastikan cuplikan itu membaca kunci yang ditulis inti,
  dan fixture uji menjalankan cuplikan yang persis sama.

### Changed
- `FreedayBlazor.toggleTheme()` kini **menyimpan** pilihannya di `localStorage` dan membutuhkan
  `freeday.js` sudah dimuat. Tanpa itu ia melempar `Error` yang menyebut berkas yang kurang.
  Sebelumnya ia hanya membalik atribut di `<html>`.

### Catatan
- Uji baru `browser/theme-pref.mjs` (6 uji) memeriksa atribut, nilai tersimpan, dan **warna kartu
  yang benar-benar dicat**, dicocokkan dengan kartu acuan terang dan gelap. Pengaturan OS diemulasi
  sebagai fitur media sungguhan lewat CDP, bukan `matchMedia` palsu. Sembilan mutasi (system
  menghitung nilai, tanpa listener OS, toggle membalik pilihan, tanpa penerapan saat dimuat, root
  diabaikan, tanpa validasi, dan dua adapter tanpa pelepas atau tanpa listener) semuanya merah.
- Harness mendapat `setColorScheme()`. Event `change` dari `MediaQueryList` dikirim pada langkah
  rendering, dan polling lewat CDP tidak pernah menjalankan langkah itu. Tanpa menunggu dua frame,
  listener tetap diam: terukur tanpa event selama 4 detik polling, lalu satu event sesudah dua
  frame.
- Gate string `#016` kini juga melewati pesan `throw new …Error(…)`, dengan alasan yang sama seperti
  `console.warn`: teks itu untuk devtools pengembang, tidak pernah masuk DOM.
- `examples/vue-faktur` berhenti menulis pengalih temanya sendiri dan memakai `useTheme()`.
- Sinkronisasi antar-tab sengaja tidak dibuat. Tab lain mengikuti pilihan baru saat dimuat ulang.

## [3.16.1] - 2026-11-04

**Slot teks kit di atas `<p>` tidak lagi membawa margin bawaan peramban.** `<p>` punya margin 1em
dari peramban, dan kelas yang tidak menolkannya mewarisi jarak yang tidak pernah ditulis siapa pun.
Ini kelas cacat yang sama dengan `.fdy-eyebrow` di `#010`. Kali ini terbuka saat menulis contoh
untuk 3.16.0: `p.fdy-help` yang dipakai app (§22 di catatan app itu) membawa 12px di atas dan di
bawah.

### Fixed
- **`margin:0` pada tujuh slot teks** (`#112`): `.fdy-help`, `.fdy-state__text`, `.fdy-alert__text`,
  `.fdy-list__meta`, `.fdy-stat__label`, `.fdy-stat__meta`, dan `.fdy-dropzone__hint`. Diukur di
  Chrome sebelum perbaikan: 12px sampai 16px di tiap sisi. Jarak di antara bagian komponen sudah
  diatur `gap` milik komponennya.
- **`docs/screen-states.md` sendiri mencontohkan `<p class="fdy-state__text">`** sejak 3.15.0, dan
  kelas itu membawa 14px di tiap sisi. Contoh `docs/index.html` yang memasang `.fdy-state` di
  `<p>` diganti `<div>`, karena state adalah wadah, bukan paragraf.

### Catatan
- Gate `#010` di `test/css.test.mjs` sebelumnya buta di dua tempat. Ia hanya membaca dua dokumen,
  jadi `screen-states.md` dan `docs/index.html` lolos. Kelas tanpa aturan sendiri juga dilewati,
  bukan dihitung gagal. Kini ia membaca setiap dokumen yang dikirim, menilai kelas-kelas satu
  paragraf bersama-sama, dan menjaga ketujuh slot di atas walaupun dokumennya mencontohkan span.
  Mencabut `margin:0` dari salah satunya membuat gate merah.
- Yang berubah di layar: paragraf dengan kelas-kelas itu kehilangan jarak 12–16px yang tidak
  disengaja. Kelas utilitas warna (`.fdy-text-muted` dan kawan-kawan) sengaja tidak disentuh,
  karena paragraf biasa yang hanya diwarnai tetap butuh jarak paragrafnya.

## [3.16.0] - 2026-11-04

**Di `.fdy-form-grid`, yang bukan isian adalah baris.** Grid itu `auto-fit`, jadi setiap anak yang
tidak diaturnya menjadi kolom sendiri. Judul, baris bantuan, toolbar, wadah baris milik app, dan
`.fdy-card__footer` berdiri sebagai kolom sempit di samping isian. Footer yang punya latar sendiri
tampil sebagai blok abu-abu tegak di kanan kartu, dan pemilik app menyangkanya keputusan desain
(§22 di catatan app itu: 58 anak bukan-isian di 22 berkas satu app, tiga gejala terlihat dalam
sehari).

### Changed
- **Setiap anak langsung `.fdy-form-grid` yang bukan `.fdy-field` kini merentang satu baris penuh**
  (`#111`). Isian tetap berpasangan seperti sebelumnya. Yang berubah adalah markup yang menaruh
  non-isian langsung di grid: ia pindah dari kolom ke baris sendiri. Kalau sebuah sel memang harus
  tetap sekolom, misalnya `.fdy-check` tunggal di samping isian, bungkus dengan
  `<div class="fdy-field">`. Tidak ada kelas baru.

### Catatan
- Markup kit sendiri, yaitu kedua contoh di dokumentasi, hanya menaruh `.fdy-field` di grid, jadi
  tidak ada yang bergeser. Komponen bertipe (`FdyCombo`, `FdyDatepicker`, dan lainnya) dirender
  sebagai kontrol di dalam `.fdy-field`, bukan sebagai anak grid, dan tidak terpengaruh.
- `COMPONENTS.md` kini menyebut `<form class="fdy-form-grid fdy-card">` sebagai salah pakai.
  Grid-nya ada di dalam `.fdy-card__body`.
- Grid `auto-fit` lain di kit (`.fdy-stats`, `.fdy-filelist--grid`, `.fdy-dl--grid`) berisi item
  yang seragam dan tidak diubah. Hanya grid form yang lazim diselingi judul, teks bantuan, dan aksi.
- Uji baru `browser/form-grid-rows.mjs` mengukur lebar tiap anak terhadap grid. Terhadap CSS lama,
  judulnya mendapat 23%. Mutasi yang merentang semua anak (`>*`) juga merah, karena isian ikut
  kehilangan kolomnya.
- App yang sudah memasang aturan yang sama di lapisan tata letaknya boleh mencabutnya.

## [3.15.2] - 2026-11-04

**Atribut `hidden` kini menyembunyikan elemen kit.** Peramban menyembunyikan `[hidden]` lewat
`display:none` bawaannya, dan `display` apa pun dari kelas mengalahkannya. Jadi
`<button class="fdy-btn" hidden>` tetap tampil. Diukur di Chrome: **167 dari 495 kelas** kit
mengabaikan atribut itu, di antaranya `.fdy-btn`, `.fdy-alert`, `.fdy-badge`,
`.fdy-app__sidebar`, `.fdy-card__footer`, dan `.fdy-checkbox`. Ditemukan sambil menulis uji untuk
3.15.1.

### Fixed
- **`[hidden]:not([hidden="until-found" i]) { display:none !important }` di base layer** (`#110`).
  `!important` dibutuhkan karena sebagian aturan kit menang tanpanya.
  `.fdy-app--nav-overlay .fdy-app__backdrop{display:block}` mengalahkan atribut lewat
  spesifisitas dan urutan sumber. `hidden="until-found"` dibiarkan ke peramban, yang
  menyembunyikannya lewat `content-visibility` supaya pencarian halaman tetap bisa membukanya.

### Catatan
- Uji baru `browser/hidden-attr.mjs` memasang `hidden` ke setiap kelas yang disebut bundle, dan ke
  setiap rantai kelas yang menetapkan `display`, lalu menuntut semuanya `display:none`. Mutasi
  tanpa aturan, tanpa `!important`, dan tanpa pengecualian `until-found` masing-masing merah.
- Perilaku yang berubah hanya ini: elemen kit yang diberi `hidden` sekarang benar-benar hilang.
  Markup yang memasang `hidden` sambil mengandalkan elemennya tetap tampil akan berubah. Seluruh
  suite browser kit (249 uji) tetap hijau, jadi kit sendiri tidak bergantung padanya.
- Komponen yang disembunyikan dengan `v-show` (gaya inline `display:none`) tidak terpengaruh.

## [3.15.1] - 2026-11-04

**`.fdy-btn--stretch` yang lepas dari kartunya kini bersuara.** Di luar `.fdy-card` atau
`.fdy-list__row`, tanpa leluhur ber-`position`, lapisannya menutup seluruh halaman. Semua tautan
tampak normal, tetapi setiap tap jatuh ke tombol itu. Tidak ada gejala visual, uji klik tetap
lolos, dan konsol diam (§19 di catatan app itu: tombol Keluar yang merampas sembilan tautan di
layar setelan).

### Added
- **Satu `console.warn` per tombol pada klik pertama yang diterimanya** (`#109`), di
  `freeday-unhydrated.js`, yang sudah ikut di impor akar. Ada dua bentuk:
  - lapisannya tidak punya containing block di bawah `<body>`, jadi menutup seluruh halaman;
  - ada target stretch lain yang dirender di area yang ditutupnya, jadi yang terakhir di DOM
    merebut tap untuk yang lain (bentuk lama `.fdy-list` sebelum baris punya jangkar).

  Containing block dihitung seperti peramban menghitungnya: `position`, `transform`, `filter`,
  `perspective`, `backdrop-filter`, `contain`, `container-type`, dan `will-change` atas properti
  itu. Pemicunya klik, bukan init, dengan alasan yang sama seperti peringatan hook. Lapisan yang
  salah tempat menjadikan dirinya target dari apa pun yang ditap, jadi tap pertama di mana saja
  sudah cukup. Klik e2e yang menembak koordinat juga memicunya.

### Catatan
- Pemeriksaannya membaca containing block, bukan `closest('.fdy-card, .fdy-list__row')`. Wadah
  sendiri yang dibuat `position:relative` adalah jalan keluar yang terdokumentasi dan tidak boleh
  ikut diperingatkan. `offsetParent`, usulan di catatan, tidak dipakai. Ia bernilai `null` untuk
  elemen yang tersembunyi, dan mengembalikan `td`/`th`/`table` yang tidak berposisi, padahal
  ketiganya bukan jangkar lapisan.
- Audit kelasnya: semua lapisan `absolute` + `inset` lain di kit (chip, donut) berjangkar ke
  elemennya sendiri, dan backdrop memakai `fixed` dengan sengaja. Hanya `--stretch` yang menempel
  ke apa pun yang kebetulan ada di atasnya.
- Tidak ada perilaku yang berubah. Tombol yang sudah di tempatnya tidak memicu apa pun.

## [3.15.0] - 2026-11-02

**Layar-layar yang tidak pernah punya tiket.** Daftar halaman sistem dan state yang dibutuhkan
setiap app, dari 404 sampai sesi habis, kini ikut di paket. Ada juga bingkai untuk layar di luar
shell, dan grup tombol bertumpuk untuk memilih satu dengan ibu jari (§18 di catatan app itu).

### Added
- **`docs/screen-states.md`** (`#106`). Ada 27 layar dan state dalam lima kelompok:
  - halaman sistem (404, 403, sesi habis, 500, perawatan, offline, tautan kedaluwarsa, 429);
  - lima state layar data, dengan tiga jenis kosong dibedakan;
  - umpan balik aksi;
  - alur akun;
  - state elemen.

  Tiap butir menyebut apa yang harus diberitahukan ke pengguna dan bagian kit mana yang
  membangunnya. Tempat yang tak punya bagian kit disebut terang-terangan, supaya tidak ada agen yang
  mengarang kelas. `agent-onboarding.md` menyuruh agen membangun layar-layar itu bersama layar
  pertama app baru, dan uji kelas tertutup ikut menjaga berkas ini.
- **`.fdy-btn-group--stack`** (`#107`). Grup yang sama, dibalik menjadi kolom selebar wadahnya
  dengan border tetap menyambung. Hanya kedua ujungnya yang membulat, dan grup berisi satu tombol
  membulat di keempat sudut. Label rata kiri. Dipasangkan dengan `--lg` dan `aria-pressed`, ia
  mengisi celah antara grup mendatar yang terpotong di 375px, `.fdy-chip--choice` yang terlalu
  kecil untuk ditekan sambil berdiri, dan combo yang butuh dua ketukan untuk tiga pilihan.
- **`.fdy-standalone` + `__panel`** (`#108`). Bingkai untuk layar di luar shell: masuk, daftar,
  reset sandi, perawatan, atau 404 untuk yang belum masuk. Isinya satu panel di tengah, paling
  lebar `26rem`, dengan gutter halaman di HP. Tingginya `min-height` `100vh` lalu `100dvh`, jadi
  panel yang lebih tinggi dari layar (HP dengan papan ketik terbuka) membuat bingkai memanjang dan
  halaman bergulir. Bidang pertamanya tidak pernah terdorong ke luar tepi atas.

### Catatan
- Deteksi offline dan penjaga "perubahan belum disimpan" sengaja tidak dijadikan API. Keduanya
  cukup beberapa baris di atas event bawaan peramban dan `Freeday.toast` / `Freeday.confirm` yang
  sudah ada. Resepnya ditulis di `screen-states.md`.
- Ketiga tambahan ini aditif. Tidak ada kelas atau perilaku yang berubah.

## [3.14.2] - 2026-10-30

**`useFreeday(ref)` dengan ref yang masih kosong kini bersuara.** Ref yang lupa dipasang di template
membuat adapter memindai seluruh dokumen tanpa tanda apa pun. Hasilnya bekerja, hanya lebih luas
dari yang diminta, dan markup lain di halaman diam-diam ikut bergantung padanya sampai hari ref itu
dipasang (§17 di catatan app itu). Kebalikan dari cakupan yang terlalu sempit di 3.13.0 `#099`.

### Added
- **Vue dan React: satu `console.warn` per komponen ketika ref yang diberikan ke `useFreeday` masih
  `null` saat mount** (`#105`). Di Vue diperiksa di `onMounted`, di React sesudah commit pertama;
  pembaruan sesudahnya tidak mengulangnya. Pesannya menyebut dua penyebab (ref tak terpasang, atau
  terpasang di elemen di balik `v-if`/kondisi) dan dua jalan keluarnya (pasang di elemen yang selalu
  dirender, atau `useFreeday()` tanpa argumen bila seluruh dokumen memang yang dimaksud).

### Catatan
- **Yang dipindai tidak berubah.** Ref kosong tetap jatuh ke seluruh dokumen. Adapter tidak dapat
  membedakan ref yang lupa dari ref yang sekadar terlambat, dan mempersempitnya sekarang akan
  mematikan dengan diam markup yang hari ini hanya hidup karena pemindaian itu, persis kelas cacat
  `#099`. Peringatan ini memberi aplikasi waktu untuk membereskannya lebih dulu.
- Peringatan dinyalakan di setiap build, bukan hanya mode dev, sama seperti
  `freeday-unhydrated.js`: kit tidak punya bendera build, dan peringatan ini hanya muncul pada kode
  yang memang keliru.
- Blazor tidak dicakup: `ElementReference` adalah struct, bukan ref yang dapat `null`, dan apa yang
  sampai ke `FreedayBlazor.initAll` dari `@ref` yang lupa ditangkap belum diukur.

## [3.14.1] - 2026-10-30

**Badan `FdyModal` kembali setinggi isinya di iPhone.** Di iPhone 7 sungguhan (iOS 15), setiap modal
menampilkan kepala dan kaki dengan badan tinggal selarik, tergulir sampai dasar, dan formulirnya
tak terlihat. "Tambah security" dan "Tulis info" di sebuah app konsumen tak dapat dipakai sama sekali dari HP
(§16 di catatan app itu).

### Fixed
- **`.fdy-modal__body` memakai `flex:1 1 auto`, bukan `flex:1`** (`#104`). Basis shorthand itu 0%,
  dan `.fdy-modal` hanya punya `max-height`, sehingga persentasenya diresolusikan terhadap tinggi
  yang tak tentu. Mesin terkini membacanya sebagai `content`, sedangkan WebKit lama membacanya
  sebagai 0: dialog setinggi kepala ditambah kaki, dan badan tinggal padding 40px dengan
  formulirnya meluap di dalamnya. Basis `0px` mereproduksinya di Chrome sampai ke pikselnya (badan
  39,7px untuk isi 358px), dan `auto` menghasilkan tata letak yang identik dengan sebelumnya di mesin
  terkini (dialog 498,7px, badan 355,7px, di kedua bacaan). Mekanismenya terukur. Bahwa Safari 15
  memang membaca 0% sebagai 0 disimpulkan dari gejalanya dan belum diukur di perangkat, sebab tak
  ada WebKit setua itu yang dapat dijalankan di sini.
- **`100vh` diikuti `100dvh`** di `max-height` modal, tinggi drawer, dan tinggi sidebar sticky
  (`#104`). Di Safari iOS `100vh` adalah viewport besar, seolah bilah alat tak ada, jadi kotak yang
  diukur dengannya berjalan ke bawah bilah itu. Sidebar overlay sudah memakai `100dvh` sejak lama;
  tiga tempat ini tertinggal. Mesin tanpa `dvh` memakai nilai pertama.

### Catatan
- Dugaan di catatan app, bahwa `100vh` penyebab utamanya, tidak cocok dengan gejalanya: `100vh` yang
  kebesaran membuat dialog terlalu tinggi, bukan badannya terlalu pendek. Tetap diperbaiki karena
  ia cacat tersendiri.
- Drawer dan nav sidebar memakai pola `flex:1` yang sama tetapi tidak terkena, sebab kontainernya
  punya tinggi pasti.

### Gerbang
- `css.test.mjs`: item flex yang menjadi wilayah gulir (`min-height:0` + `overflow`) tak boleh
  memakai basis nol atau persen, kecuali kontainernya bertinggi pasti dan tercatat. Setiap `100vh`
  yang mengukur kotak wajib diikuti `100dvh`, kecuali tinggi minimum halaman.
- `browser/modal-phone.mjs` di 375×667: badan modal pendek setinggi isinya, modal panjang berhenti
  di `max-height` dengan kaki tetap di layar, dan basis terkomputasi `auto`. Dengan basis `0px`
  uji ini merah dengan "40px shown of 358px", angka yang sama dengan di iPhone.
- `webkit/modal-phone.spec.mjs`: tata letak yang sama di WebKit dengan deskriptor iPhone 7 di CI. WebKit
  Playwright adalah mesin terkini yang membaca 0% dengan benar, jadi berkas ini menjaga hasilnya,
  bukan penyebabnya; penyebabnya dijaga dua gerbang di atas.
- Empat mutasi diverifikasi merah.

## [3.14.0] - 2026-10-29

**Daftar terurut lewat seret dan papan ketik, dan satu atribut untuk berkata "ini bukan urusan
kit".** Dua butir dari catatan sebuah app konsumen (§14 dan §15). Mengaudit §14 menemukan satu
cacat yang tak dilaporkan: `FdyDrawer` Vue dan React bisa ditutup lewat backdrop walau
`dismissible=false`.

### Added
- **`data-fdy-sortable`, enhancer ke-32** (`#103`), `src/freeday-sortable.js` plus
  `.fdy-sortable__handle`. Baris diseret lewat pegangannya, atau dipindah satu langkah dengan ↑ / ↓
  saat pegangannya terfokus. Lima layar di sebuah app konsumen menyuruh orang mengetik nomor urut di kotak
  angka, dan app itu akhirnya menulis sendiri SortableJS plus jalur papan ketiknya. Selama diseret,
  garis menunjukkan tempat baris akan mendarat dan tak ada elemen yang berpindah sebelum tombol
  dilepas; Escape membatalkan. `fdy-sort-change` (`{key, from, to, order}`) dapat dibatalkan,
  dengan pola yang sama seperti chip di 3.13.0: halaman statis membiarkannya dan kit memindah
  elemennya, sedangkan framework membatalkannya lalu mengurutkan state-nya sendiri, sebab DOM-nya
  milik framework. Sesudah langkah papan ketik, fokus kembali ke pegangan baris yang sama, dicari
  lewat `data-key` supaya tetap ketemu walau render ulang mengganti elemennya. Perpindahan
  diumumkan di live region. `data-fdy-sort-fixed` menandai baris yang tak bisa dilewati, dan
  `data-disabled` mematikan pengurutan selama daftar dicari atau disaring. Yang sengaja tidak
  dibuat: gulir otomatis saat seretan mendekati tepi halaman, dan memindah baris antar-daftar.
- **`data-fdy-ignore`** (`#102`). Di elemen atau leluhur mana pun, setiap enhancer melewati
  subtree itu, termasuk di bawah `initAll(document)` yang eksplisit, dan peringatan hook dari 3.13.0
  ikut diam. Pesan peringatannya kini menyebut atribut ini sebagai jalan keluar yang sah. Pemicunya
  matriks chip di layar Pola rotasi, yang perilakunya dikelola app sendiri, sehingga setiap klik di
  situ mencetak peringatan untuk sesuatu yang memang disengaja. Nama yang diusulkan catatannya,
  `data-fdy-raw`, tidak dipakai: di dokumen kit "raw" berarti jalur markup + enhancer, kebalikan
  dari maksud atribut ini.

### Fixed
- **`FdyDrawer` Vue dan React tertutup lewat backdrop walau `dismissible=false`** (`#102`), begitu
  `useFreeday()` dipasang di seluruh halaman. Wrapper itu merender `.fdy-drawer`, yang merupakan hook
  enhancer drawer, sehingga enhancer memasang handler backdrop kedua yang memanggil `close()`
  langsung. Dialognya tertutup, `open` di state app tetap `true`, dan tak ada event `close`. Di luar
  cakupan pemindai, wrapper yang sama memicu peringatan 3.13.0 setiap kali diklik. Keduanya kini
  membawa `data-fdy-ignore`. `FdyChart` juga merender hook, tetapi sejak awal sudah mencap penanda
  siapnya sendiri; ia kini dijaga uji supaya tetap begitu.

### Catatan
- **Angka 9 menit di §14 bukan ongkos pemindaian.** Catatannya mengukur `useFreeday()` di seluruh
  halaman pada 9 menit 6 detik untuk sepuluh uji e2e, dibanding 19,1 detik untuk cakupan modal saja,
  dan mempersempit cakupannya karena itu. Pada bentuk matriks yang sama (38 baris × 4 shift, dua chip
  per sel, 304 tombol), satu `rehydrate()` di seluruh halaman memakan 1,1 ms dan satu update reaktif
  end-to-end 2,1 ms. Sekitar 55 detik per uji lebih mirip uji yang menunggu sampai timeout. Kalau
  angka itu diambil sebelum 3.13.0, waktu itu kit masih menghapus chip yang diklik, dan itu cukup
  menjelaskannya. Ini dugaan; pengukuran ulangnya ada di sisi app.

### Gerbang
- `docs.test.mjs`: setiap fungsi init yang mencap penanda hook wajib memeriksa `data-fdy-ignore`
  sebelum mencap, dan setiap wrapper Vue/React yang merender hook enhancer wajib menandainya
  `data-fdy-ignore` atau mencap penanda siapnya sendiri. Snapshot string enhancer mendapat dua
  string sortable.
- `browser/app-owned.mjs`: `useFreeday()` di seluruh halaman atas matriks itu, dengan ambang longgar
  (25 ms per rehydrate, 50 ms per update) yang menangkap pemindaian yang meledak, bukan runner yang
  lambat. Drawer `dismissible=false` bertahan dari klik backdrop, chart ter-render sekali, subtree
  yang diabaikan tetap tak tersentuh, dan tak ada satu pun peringatan.
- `browser/sortable.mjs`, dengan mouse dan papan ketik asli: tanda pendaratan di tengah seretan,
  Escape, klik yang bukan seretan, baris tetap, keadaan nonaktif, perubahan yang dibatalkan tak
  menyentuh DOM, dan list Vue ber-key yang mengurutkan state-nya sendiri.
- `browser/harness.mjs` mendapat `dragFromTo` dan mengekspos `clickAt`.
- Dua belas mutasi diverifikasi merah. Satu mutasi yang tetap hijau membuang ambang jarak seret dari
  enhancer: tekanan yang tak meninggalkan barisnya sendiri sudah ditolak `allowed()`.

## [3.13.0] - 2026-10-29

**Kit berhenti memutuskan hal yang bukan urusannya, dan markup yang tak pernah dihidrasi kini
bersuara.** Lima butir dari catatan sebuah app konsumen (§9 sampai §13), dikerjakan dalam satu
rilis. Tiga di antaranya gagal tanpa galat apa pun: chip yang hilang sesudah Batal, tombol simpan
yang mati, dan kelas yang tak cocok dengan aturan mana pun.

### Changed
- **`fdy-chip-remove` dan `fdy-upload-remove` kini dapat dibatalkan** (`#098`). Begitu
  `.fdy-chip__remove` ditekan, enhancer chip langsung menghapus chip-nya, padahal kit tak tahu
  apakah penghapusan itu perlu ditanyakan dulu. Matriks pola rotasi di sebuah app konsumen memakai chip
  sebagai tampilan dan punya dialog konfirmasi sendiri. Chip-nya hilang ketika dialog masih
  terbuka, dan tetap hilang sesudah **Batal** ditekan. Datanya utuh, layarnya yang salah. Sekarang
  event-nya `cancelable`, dan elemennya baru dihapus kalau tak ada listener yang memanggil
  `preventDefault()`. Perubahan ini aditif: app yang tidak membatalkan mendapat perilaku yang persis
  sama. Baris upload ikut diubah karena bentuknya sama, dan berkas yang sudah dipegang server
  memang layak ditanyakan dulu sebelum dibuang.

### Added
- **Peringatan konsol untuk hook yang tak pernah dihidrasi** (`#099`): `src/freeday-unhydrated.js`,
  sudah termasuk di import akar. Klik, fokus atau submit pertama di dalam elemen ber-hook yang tak
  punya penanda siap mencetak satu `console.warn` per elemen. Pesannya menyebut hook-nya, dan
  elemennya ikut sebagai argumen kedua supaya devtools menautkannya. Pemicunya §10: `useFreeday()`
  yang dipasang di pembungkus yang salah membuat `data-fdy-validate` di luar pembungkus itu diam
  total, tanpa kalimat validasi dan tanpa `fdy-form-valid`. Yang memberi tahu cuma dua uji e2e yang
  merah. Catatannya meminta peringatan ini untuk form, tetapi kegagalannya berlaku untuk setiap
  hook, jadi tabelnya memuat 29 hook dari 24 enhancer. Peringatan dipicu interaksi, bukan saat
  halaman dimuat, karena framework me-mount dan menghidrasi di antara keduanya.
- **`fdy-help--danger`** (`#100`), alias `fdy-help--error` di dalam aturan yang sama. Kit memakai
  `--danger` sebagai kata nada di mana-mana (tombol, alert, lencana, toast), sehingga app menebak
  `fdy-help--danger`. Kelas itu tak cocok dengan aturan apa pun, dan kalimat peringatannya tampil
  abu-abu. Kontrol form sengaja tidak diberi alias. Keadaannya digerakkan `aria-invalid`, jadi
  `--error` di sana jarang ditulis tangan. Aturan penamaannya kini tertulis di COMPONENTS.md.

### Fixed
- **`FreedayCfl` dan `FreedayBreakpoint` tak punya `initAll`** (`#099`), padahal hanya nama itu
  yang dicari ketiga helper stack (`useFreeday` di Vue dan React, `FreedayBlazor.initAll`). Markup
  CFL mentah di dalam subtree framework dilewati ketiganya dan dialognya tak pernah terbuka. Label
  breakpoint yang di-mount belakangan tetap kosong sampai breakpoint berganti. Tak ada yang
  melaporkan ini; keduanya ketemu saat mengaudit kelas cacat §10.

### Docs
- **`<ul>` polos adalah daftar berbutir yang didukung** (`#101`). `base.css` memang tak pernah
  mereset daftar. Sekarang COMPONENTS.md menjanjikannya, dan sebuah uji menjaga janji itu.
- §13 (`required` di `FdyCombo`) sudah terkirim di 3.12.0 (`#096`). Tak ada kode baru; app tinggal
  memakainya.

### Gerbang
- `docs.test.mjs`: setiap penanda siap yang dicap enhancer wajib ada di tabel peringatan, dicap di
  berkas milik namespace yang disebut tabel, dan berkas itu wajib benar-benar meng-query selektor
  pasangannya. Setiap enhancer yang menghidrasi markup wajib mengekspos `initAll`. Penjaga string
  kini melewati teks `console.warn` (untuk devtools, tak pernah masuk DOM) dan identifier
  PascalCase.
- `css.test.mjs`: `fdy-help--danger` harus satu aturan dengan `--error`, dan tak boleh ada aturan
  tanpa cakupan yang mereset `ul`/`ol`/`li`.
- `browser/app-owned.mjs`, dengan mouse asli: chip dan baris upload yang dibatalkan tetap di
  tempatnya, form yatim memperingatkan sekali sementara form yang terhidrasi diam, dan CFL serta
  label breakpoint yang di-mount belakangan terhidrasi lewat `FreedayBlazor.initAll`.
- Tiga belas mutasi diverifikasi merah sebelum dipulihkan: enam pada perilaku, lima pada tabel dan
  ekspor, dua pada CSS.

## [3.12.1] - 2026-10-27

**Modal dan drawer kembali beranimasi di bawah Safari 17.4, termasuk di iPhone 7 pemiliknya.**

### Fixed
- **Empat shorthand `transition` dipecah jadi longhand** (`#097`), di `modal.css` dan `drawer.css`.
  Shorthand yang membawa satu keyword yang tak dikenal mesin **tidak sah saat parse**, jadi seluruh
  deklarasinya dibuang, dan `allow-discrete` tak dikenal di bawah Safari 17.4, yang ada di bawah
  lantai dukungan kit. Akibatnya modal dan drawer buka-tutup tanpa animasi apa pun. Dipecah begini,
  yang hilang di bawah lantai hanya `transition-behavior`, dan paruh opacity/transform-nya bertahan.
  `overlay` dan `display` tetap terdaftar di `transition-property`, tempat nama yang tak cocok tetap
  sah secara sintaks dan sekadar tak pernah cocok, jadi tak ada lagi yang ikut jatuh. Keluarnya
  tetap seketika di sana sebab `display` memang tak dapat ditransisikan di bawah lantai, sama
  seperti sebelumnya, jadi pemecahan ini tidak mengambil apa pun.

  Ekuivalensinya di atas lantai **diukur, bukan dinalar**: `transition-property`,
  `transition-timing-function` dan `transition-behavior` identik byte-per-byte sebelum dan sesudah,
  dan satu-satunya beda adalah satu nilai `transition-duration` yang terserialisasi sebagai satu
  nilai alih-alih tiga. Bahwa satu nilai itu tetap berlaku untuk SETIAP properti juga diukur: 280ms
  masing-masing, dan easing tetap per-indeks.

  Harganya empat deklarasi yang harus tetap sejalan, dan itu kini dijaga uji: `baseline.test.mjs`
  menolak `allow-discrete` di dalam shorthand `transition` mana pun, dan menolak
  `transition-behavior` yang berdiri tanpa ketiga longhand lainnya. Regresi yang paling mungkin
  adalah seseorang merapikan empat longhand kembali menjadi satu shorthand, yang terbaca lebih
  bersih dan diam-diam mengambil animasinya dari setiap peramban di bawah Safari 17.4.

## [3.12.0] - 2026-10-27

**Sebuah form kini dapat menuntut kontrol kit terisi.** `data-fdy-validate` mewirekan Constraint
Validation **native**: `isCandidate` menuntut `willValidate` dan menolak `type === 'button'`, dan
pemicu kontrol kit memang `<button>`. Jadi `form.elements` tak pernah menawarkannya, `required` di
atasnya tak berarti apa pun, dan form tak bisa menuntut combo, datepicker, monthpicker, timepicker
atau cascade diisi.

Ini yang menahan audit 3.11.0 di 3 dari 7 pemilih. Empat `<input type="time">` di formulir shift
sebuah app konsumen tetap native **hanya** karena menukarnya ke `FdyTimepicker` akan memperbaiki
penampilannya dan diam-diam membuang penegakan wajib-isinya.

Koreksi atas catatan rilis sebelumnya, yang layak dibawa: ia menulis "tiga belas wrapper bertipe
merender `<button>`". Salah. Hanya **lima** yang berpemicu tombol; `FdyAutocomplete` dan `FdyCfl`
merender `<input>` asli, dan tujuh sisanya bukan kontrol bernilai. Angka yang dibesarkan membuat
perbaikan ini terdengar jauh lebih mahal daripada yang ternyata.

### Added
- **`data-fdy-required` pada akar kontrol** (`#096`), dan prop `required` / `Required` di
  `FdyCombo`, `FdyDatepicker`, `FdyMonthpicker`, `FdyTimepicker` dan `FdyCascade` di ketiga stack.
  Submit ditolak, pesannya dilukis di slot `.fdy-field` yang sudah ada, dan fokusnya ke pemicu.
  Aturannya **tidak menyebut satu pun nama komponen**: nilainya dibaca dari `data-value`, elemen
  yang menerima `aria-invalid` dan fokus ditemukan lewat `aria-haspopup` yang sudah dipasang setiap
  pemicu, dan re-validasinya memakai `MutationObserver` pada atribut itu — supaya enhancer tak
  perlu mengenal lima nama event (`fdy-change`, `fdy-datepicker-change`, `fdy-time-select`,
  `fdy-cascade-change`).
- **Kontrol yang ditolak diurut menurut urutan DOM** (`#096`). Mengumpulkan kontrol native lebih
  dulu lalu akar kit akan memfokuskan field KEDUA sementara yang pertama juga merah, dan pembaca
  yang dikirim melewati field merah pertamanya belajar hal yang salah.

### Changed
- **`data-value` di akar kontrol kini cermin hidup, bukan seed.** Di jalur mentah, datepicker,
  timepicker dan cascade hanya MEMBACANYA saat init; `freeday-select.js` sudah menulisnya kembali
  sejak lama, jadi ini membuat keluarganya sepakat alih-alih memperkenalkan atribut kedua. Aditif:
  tak ada yang membaca atribut itu sesudah init, sebab sebelum ini nilainya basi. Cerminnya
  dipasang di `updateDisplay()`, satu titik sempit yang dilalui pick, clear, pilih-bulan dan
  setRange, bukan di tiap tempat event dikirim.

### Fixed
- **`FdyDatepicker`, `FdyMonthpicker` dan `FdyCascade` tak pernah mencerminkan nilainya ke akar**
  di adapter Vue dan React (`#096`), padahal `FdyCombo` dan `FdyTimepicker` melakukannya. Tanpa itu
  aturan di atas mustahil, dan atributnya juga pegangan yang dapat dibaca uji atau aturan CSS
  keadaan-kosong.

### Catatan
- `FdyAutocomplete` dan `FdyCfl` **di luar** aturan ini: keduanya merender `<input>` asli, jadi
  `required` native yang cocok. Belum ada prop yang mengeksposnya, dan atribut tak dikenal jatuh ke kisaran
  AKAR wrapper bukan ke input di dalamnya, jadi hari ini keduanya tak bisa dijadikan wajib di stack
  mana pun. Dicatat terbuka di `NEXT-UP.md` alih-alih ditutup separuh: mengalirkannya lewat jalur
  kit akan memberi satu field dua sumber kebenaran.
- Penimpaan pesan per-kontrol (`data-fdy-msg-required` di akar) bekerja di mana atribut mencapai
  akar: jalur mentah, dan Vue, yang meneruskan atribut tak dikenal. React dan Blazor tidak, jadi
  jalur yang terbaca sama di semua stack adalah `data-fdy-text-required` di elemen `<form>`.

## [3.11.0] - 2026-10-26

**Audit kontrol native di seluruh layar sebuah aplikasi konsumen, bukan di satu layar yang
mengeluh.** Pemiliknya melaporkan tampilan HP aslinya tak cocok dengan peramban di lebar yang sama,
dan dugaan pertama, termasuk dugaan saya, adalah CSS. Pengukuran menyangkalnya: dengan
stylesheet aplikasi yang sebenarnya, pada 375x667, Chromium dan WebKit menata `date`, `time`,
`number`, `search` dan `text` **identik**, 293x44 keenamnya, selisih satu piksel pada `y` yang
cuma pembulatan. Jadi yang berbeda bukan tata letaknya, melainkan **widget native-nya**: `date` dan
`time` digambar sistem operasi, sehingga iOS memberi roda gulir, Android piringan jam dan desktop
sebuah stepper, masing-masing dengan lebar dan format nilainya sendiri, dan tak ada CSS yang
menjangkaunya. Itu sebabnya satu HP dan satu peramban di lebar yang sama bisa tidak sepakat soal
layar yang selebihnya sama.

Kit sudah mengatakan ini di tabelnya sendiri ("Use `.fdy-datepicker` / `.fdy-timepicker` /
`.fdy-datetimepicker` instead") dan sudah mengirim CSS plus enhancer-nya. Yang belum ada adalah
wrapper bertipe untuk timepicker, jadi aplikasi Vue/React/Blazor harus merakit sendiri
plumbing custom-event-nya, dan merakit sendiri adalah yang membuat empat `<input type="time">`
bertahan di satu formulir shift.

Catatan kejujuran: perbedaan iOS itu **tidak** direproduksi di sini. WebKit desktop bukan Mobile
Safari, dan penampilan kontrol native memang bersifat platform; buktinya adalah tangkapan layar
perangkat nyata plus fakta terukur bahwa tata letak per lebar sudah identik. Yang dapat diuji
lokal, dan kini diuji, adalah perilaku penggantinya.

### Added
- **`FdyTimepicker`** (`#094`), wrapper bertipe di **ketiga** stack, menjadikannya tiga belas.
  Vue dan React mengimplementasikan listbox-nya secara native sebab ia kontrol form. Alasannya sama
  dengan `FdyCombo`, dan `FdyChart` menyatakannya dari sisi sebaliknya: enhancer yang
  menguasai DOM berkelahi dengan render framework dan tak menyisakan `v-model`. Blazor
  menjembatani enhancer lewat seed, seperti `FdyDatepicker`. Sorotannya **dijepit, bukan
  berputar**: pada daftar 48 opsi, ArrowUp di `00:00` yang melompat ke `23:30` terbaca sebagai
  kerusakan. Sorotan juga digulirkan ke dalam pandangan, sebab panelnya `max-height:15rem` dan
  sorotan yang tak terlihat bukan sorotan.
- **`data-id` dan `data-describedby` pada seed timepicker** (`#094`). Keduanya tak terbaca
  sebelumnya, jadi host yang menampilkan teks galat tak punya cara menautkannya. Pemicunya
  `<button>`, yang **bukan** elemen labelable, sehingga `<label for>` memang tak akan pernah
  mengaktifkannya, dan itu kini didokumentasikan.
- **`FreedayTimepicker.setState(root, { disabled, readonly, invalid })`** (`#094`), bentuknya sama
  dengan `FreedayDatepicker.setState`. Tanpa ini, host yang merender seed-nya sekali lalu tidak
  pernah lagi (Blazor, `ShouldRender => false`) memiliki tiga parameter keadaan yang tak ada yang
  membacanya setelah render pertama.

### Fixed
- **`FdyDateRange` membuang kedelapan prop label navigasi kalender** (`#095`), di ketiga stack.
  `FdyDatepicker` menerimanya sejak 2.1.1; rentangnya tidak meneruskannya, sehingga rentang tanggal
  adalah **satu-satunya** kontrol tanggal di kit yang navigasinya tak bisa dinamai dalam bahasa
  halamannya sendiri: aplikasi berbahasa Indonesia mendapat "Previous month" tepat di tempat yang
  tak dapat ia jangkau. Diteruskan apa adanya ke kedua pemilih. Prop datar `xxxLabel`, bukan objek
  `labels`, sebab bentuk itulah yang sudah dipakai setiap komponen lain di kit. Blazor menambah
  `BackToMonthsLabel`, karena seed yang kedua pemilihnya dibangun dari situ punya tombol itu.

## [3.10.0] - 2026-10-26

**Lima rilis dalam satu hari, empat di antaranya menambal satu kelas yang sama, dan pemiliknya
menghentikan polanya.** Setiap cacat Safari hari ini ditemukan oleh sebuah iPhone 7 sesudah
terkirim, satu per satu, karena suite kit berjalan di Chrome saja: `browser/harness.mjs` berbicara
CDP ke `chrome-headless-shell` dan tak ada WebKit di ujung kabel itu. Lantai dukungan di README
adalah prosa yang tak ada yang membacanya. Rilis ini memperbaiki keduanya.

### Added
- **Gerbang lantai fitur** (`#091`), `test/baseline.test.mjs`. Ia **membaca ketiga angka lantai
  dari README** alih-alih mengetiknya ulang, mengenumerasi 41 fitur CSS di kedua stylesheet yang
  dikirim, dan gagal ketika satu di antaranya menuntut rilis yang lantainya tak capai. Pengecualian
  boleh ada tetapi wajib membawa alasan tertulis minimal 160 karakter, DAN fiturnya harus benar-benar
  masih melampaui lantai; kalau tidak gerbangnya menyuruh menghapus entrinya. Daftar pemaafan yang
  tumbuh tanpa alasan adalah penjaga yang berhenti menjaga, dan itu persis kegagalan yang sudah
  terjadi dua kali di hari yang sama.
- **Suite WebKit di gerbang** (`#092`), job CI tersendiri dengan Playwright, terpisah penuh dari
  harness CDP yang menjalankan 206 uji dan tidak menyentuhnya. Sebelas uji menutup apa yang hanya
  WebKit dapat perlihatkan: backdrop dan centang checkbox dan thumb switch harus MENCAPAI keadaan
  akhirnya di bawah Reduce Motion, tap pada backdrop menutup drawer (sintesis klik `#057`), dan
  asap tata letak telepon. Ia menolak lulus diam-diam lewat lima jalur yang semuanya diuji terhadap
  laporan JSON nyata: laporan hilang, nol uji, ada yang dilewati, ada yang goyah, atau uji identitas
  mesin hilang.

### Fixed
- **Tiga fitur melampaui lantai yang kit nyatakan sendiri** (`#091`). `@container` di CFL dipagari
  `@supports` dengan cadangan `@media (max-width:32rem)`, dan angka itu diturunkan dari lebar
  dialognya sendiri bukan dipilih; absennya bukan kosmetik, sebab di Safari 15.4 sampai 15.8 seluruh
  bloknya dibuang dan dialog 372px memakai tabel tiga kolom yang digulir dua arah.
  `overscroll-behavior` dan `text-wrap:balance` jadi pengecualian beralasan. **Lantainya tidak
  dinaikkan:** iPhone 7 yang menemukan empat cacat hari ini berhenti di iOS 15.
- **`user-select` dikirim tanpa pasangan `-webkit-`** di `.fdy-avatar` dan `.fdy-breadcrumb__sep`
  (`#091`). WebKit menuntut prefiks itu sampai Safari 17.
- **Blok durasi-mungil lama di `src/base.css` mengalahkan perlakuan reduced-motion kit sendiri**
  (`#093`). `*,*::before,*::after{animation-duration:.001ms !important}` sebagai `!important` pada
  `*` menang atas `.fdy-spinner{animation-duration:2s}`, `.fdy-skeleton{animation:none}` dan
  `.fdy-progress{animation:none}`, jadi ketiga perlakuan yang ditulis khusus untuk setelan itu tidak
  pernah bekerja. Ketiganya satu-satunya animasi di luar pagar `no-preference`, jadi membuang blok
  lama memulihkan semuanya tanpa membuka apa pun. Penjaga 3.9.4 melewatkannya karena regexnya
  menuntut `0.001ms` berawalan nol sementara berkasnya menulis `.001ms`; sekarang ia menerima
  keduanya dan ikut memeriksa `animation-duration`.

### Docs
- **Meta viewport dinyatakan sebagai syarat**, bukan ditampilkan di contoh. Tanpanya mesin mobile
  menata halaman di lebar bawaan sekitar 980px, `(max-width:720px)` tak pernah cocok, dan seluruh
  lapisan responsif kit absen: shell berdiri dalam bentuk desktopnya di telepon. Itu bukan
  hipotetis. Fixture tanpa tag itu melaporkan `window.innerWidth` 981 pada deskriptor iPhone 7 di
  jalanan pertama suite WebKit, bentuk yang sama persis dengan laporan yang memulai suite itu.

## [3.9.4] - 2026-10-26

**Sembilan dari lima puluh enam, dan empat puluh delapan sisanya ranjau.** Tiga rilis berturut-turut
menambal transisi yang tersangkut di bawah Reduce Motion satu per satu: scrim drawer di 3.9.2, yang
spesifisitasnya salah dan diperbaiki di 3.9.3, lalu centang checkbox yang dilaporkan dari perangkat
yang sama. Yang ketiga itu lolos dari penjaga 3.9.3 karena penjaga itu hanya memeriksa transisi yang
menyentuh `pointer-events`, dan centang checkbox tidak menyentuhnya: ia cuma `transform: scale(0)`
menjadi `scale(1)`. Inputnya benar-benar tercentang selama ini; centangnya yang tidak pernah
digambar.

Hitungannya yang menghentikan pola menambal: kit mentransisikan sesuatu di 56 selektor dan
menetralkan 9.

### Fixed
- **Setiap transisi dinetralkan di bawah `prefers-reduced-motion`** (`#090`), satu aturan di
  `src/base.css` alih-alih daftar yang dipelihara tangan. WebKit menjepit durasi transisi ke
  0.000001s ketika setelan itu menyala, dan pada durasi itu transisinya tidak pernah berjalan:
  propertinya tersangkut di nilai awal. Akibatnya bukan "kurang halus" melainkan keadaan yang salah
  di layar.
- **`transition:none`, bukan durasi mungil.** Reset aksesibilitas yang beredar luas memakai
  `transition-duration: 0.01ms` supaya `transitionend` tetap menyala, dan durasi mungil itu persis
  bentuk yang menyangkut di WebKit; reset itu akan memperburuk cacat ini. Satu-satunya yang pernah
  menunggu `transitionend` di kit ini adalah toast, dan ia sudah punya cadangan
  `setTimeout(finish, 400)`.
- **Animasi sengaja tidak disentuh.** Kit memasangnya lewat `prefers-reduced-motion: no-preference`,
  jadi ia opt-in dan sudah mati di sana, sementara `.fdy-spinner` dan `.fdy-progress` punya
  perlakuan bernuansa sendiri yang memang harus bertahan.
- **Penjaganya menuntut aturan menyeluruhnya ada**, dan menolak bentuk durasi-mungil. Dua penjaga
  sebelumnya hijau untuk kit yang masih punya ranjau; yang ini tidak bisa, sebab ia tidak
  mendaftar selektor.

## [3.9.3] - 2026-10-26

**Perbaikan 3.9.2 tidak pernah bisa bekerja, dan penjaganya hijau untuknya.** Penetralan
`prefers-reduced-motion` yang dikirim kemarin memakai `.fdy-app__backdrop`, spesifisitas `(0,1,0)`,
sementara keadaan terbukanya `.fdy-app--nav-open .fdy-app__backdrop` adalah `(0,2,0)` dan juga
mendeklarasikan transisi. Jadi penetralannya menang saat drawer tertutup dan kalah saat drawer
terbuka, yaitu satu-satunya saat ia penting. Yang menanam bomnya 3.9.1 sendiri: ia yang menambahkan
`transition` ke aturan keadaan terbuka.

Diukur dengan reduced motion diemulasi, bukan disimpulkan: tertutup melaporkan `none`, terbuka
melaporkan `opacity 1e-06s cubic-bezier(0.2, 0, 0, 1), visibility 1e-06s linear`.

### Fixed
- **Keempat selektor yang mendeklarasikan transisi backdrop dinetralkan, bukan yang paling lemah**
  (`#089`). `.fdy-app__backdrop`, keadaan terbukanya, dan kedua padanannya di mode overlay.
- **Penjaganya menuntut selektor yang SAMA PERSIS**, bukan nama elemennya. Versi pertama hanya
  memeriksa apakah nama itu muncul di suatu tempat di dalam blok reduced-motion, dan itulah
  sebabnya ia hijau untuk perbaikan yang mati. Sekarang spesifisitasnya terjaga oleh konstruksi,
  dan merahnya dibuktikan dengan mengembalikan bentuk 3.9.2: ia menyebut ketiga selektor yang
  hilang dengan nama.

### Catatan: kelas bug ini dapat direproduksi di laptop
Sepanjang penyelidikan ini dicatat bahwa hanya perangkat sungguhan yang dapat menemukannya. Untuk
yang satu ini itu tidak benar. Chrome ikut menjepit durasi transisi ke `1e-06s` di bawah
`emulateMedia({ reducedMotion: 'reduce' })`, jadi cacat spesifisitasnya terukur di mesin mana pun.
Yang tetap tidak dapat direproduksi di Chromium adalah akibatnya, yakni properti yang tersangkut di
nilai awal; tetapi kontrak yang mencegahnya, `transition` wajib `none` di kedua keadaan, dapat
diperiksa di mana saja.

## [3.9.2] - 2026-10-26

**Satu setelan aksesibilitas, dan sebuah scrim yang tak terlihat tetapi tetap menangkap tap.**
Pemilik sebuah app konsumen melaporkan dua gejala di iPhone 7 yang tampak terpisah: layar tinggal redup
sesudah drawer ditutup, dan setiap navigasi butuh dua ketukan. Keduanya satu sebab, dan yang
memecahkannya dua foto dari perangkat yang sama, identik kecuali Reduce Motion.

Dengan setelan itu menyala, transisi terhitung melaporkan `opacity 0.000001s` dan backdrop diam di
`opacity 0` serta `visibility hidden` selama tiga detik, dengan kelas `--nav-open` hadir di setiap
sampel. Dengan setelan itu mati, deret yang sama berjalan 0.87 lalu 1.00. WebKit memaksa durasi
transisi ke satu mikrodetik di bawah Reduce Motion, dan pada durasi itu transisinya tidak pernah
berjalan: propertinya tersangkut di nilai awal. Bukan lambat, tidak pernah mulai.

### Fixed
- **`.fdy-app__backdrop` dinetralkan di bawah `prefers-reduced-motion`** (`#088`). Aturan yang sama
  mengatur `pointer-events` bersama `opacity`, jadi yang tersangkut bukan sekadar tampilan: foto
  perangkat merekam `pointer-events: auto` berdampingan dengan `visibility: hidden`, yaitu scrim
  tak terlihat yang tetap menangkap tap. Ketukan pertama pengguna hilang di sana dan ketukan kedua
  yang bekerja. Sidebar sudah dinetralkan sejak lama; backdrop terlewat, dan backdrop yang
  menggerbangi interaksi.
- **`.fdy-chart__tip` ikut dinetralkan.** Bentuk cacat yang sama persis, ditemukan oleh audit yang
  sama: transisi yang juga mengatur `pointer-events`, tanpa pagar reduced-motion. `.fdy-tooltip`
  sudah aman sejak lama.
- **Penjaga yang mengunci pelajarannya, bukan kasusnya.** Setiap aturan yang mentransisikan
  properti sambil mengatur `pointer-events` wajib punya pasangannya di dalam blok
  `prefers-reduced-motion: reduce`. Statis, seperti penjaga `visibility` di 3.9.1, dan karena
  alasan yang sama: mesin yang bisa melihat cacat ini bukan mesin yang menjalankan uji kit, dan di
  sini bahkan bukan mesin mana pun tanpa setelan aksesibilitas itu menyala.

## [3.9.1] - 2026-10-26

**Satu properti yang tidak boleh ditransisikan, dan sebuah HP yang membuktikannya.** Sesudah drawer
ditutup di iPhone 7, scrim-nya tinggal tercat di atas halaman sampai halaman dimuat ulang. Yang
membuat ini terbaca bukan tebakan melainkan halaman diagnostik yang mencetak gaya terhitung di
perangkat itu sendiri: `--nav-open` sudah lepas, sidebar sudah kembali ke luar layar,
`pointer-events` sudah `none`, dan backdrop tetap melaporkan `opacity=1 visibility=visible`. Empat
dari lima nilai berubah dengan benar, dan yang tertinggal hanya dua.

### Fixed
- **`visibility` dijeda, tidak ditransisikan, di `.fdy-app__backdrop`** (`#087`). Mentransisikannya
  sebagai properti beranimasi berdampingan dengan `opacity` membuat Safari kadang tidak pernah
  menjalankan fade yang menyertainya pada arah visible ke hidden, dan elemennya tinggal tercat.
  Tidak selalu, dan ketidakkonsistenan itu yang menunjuk transisi alih-alih keadaan yang salah.
  Polanya kini `visibility 0s linear <durasi>`, yang mengganti nilainya secara diskret: seketika
  saat membuka, sesudah fade selesai saat menutup. Empat aturan, dua di jalur mobile dan dua di
  mode overlay lebar.
- **Penjaga yang menolak `visibility` berdurasi di mana pun di CSS yang dikirim.** Statis dan bukan
  uji peramban, sebab mesin yang bisa melihat cacat ini bukan mesin yang menjalankan uji kit.
  Chromium menjalankan transisi itu dengan benar, jadi keduaratus enam uji peramban kit tidak akan
  pernah menangkapnya. Bentuk cacat yang sama dengan `#057`, dan ia masuk lewat pintu yang sama.

## [3.9.0] - 2026-10-23

**Rilis ini dimulai sebagai tiga penambahan dan berakhir dengan lima cacat, dan yang menemukan
kelimanya adalah penambahan itu sendiri.** Pemiliknya memutuskan batas antara kit dan app yang
memakainya ditentukan oleh satu pertanyaan: apakah sesuatu bisa diadaptasi universal. Di bawah
ukuran itu beberapa hal yang sebelumnya dicatat sebagai "selera pemakai" atau diparkir menunggu
pemanggil kedua ternyata pekerjaan kit, dan menutupnya membuka apa yang ada di belakangnya.

Satu algoritma hidup di **empat salinan**. `#079` di 3.8.0 memperbaiki posisi panel popover di satu
di antaranya, dan tiga butir rilis ini adalah akibat langsungnya: salinan bertipe membawa cacat yang
sama untuk delapan komponen, salinan keempat di enhancer tabel memecah paritas begitu salinan
bertipe dibetulkan, dan memindahkan panel filter ke tempat yang benar membuka dua hal lagi. Satu di
antaranya sudah terkirim ke pengguna sejak lama tanpa ada yang melaporkannya: panel filter pada
tabel di dalam modal terbuka, tergambar, lalu menolak segala masukan.

### Fixed
- **Cacat urutan `#079` ada di salinan bertipe juga** (`#081`), dan di sana ia kena delapan
  komponen: `FdyDatepicker`, `FdyAutocomplete`, `FdyCascade` dan `FdyCombo`, masing-masing di Vue
  dan React. `adapters/vue/usePopover.ts` dan padanannya di React membaca rect pemicu sebagai hal
  pertama, sama seperti jalur mentah sebelum 3.8.0. Terukur: panel mendarat 741 lawan pemicu 756,
  selisih tepat satu lebar scrollbar klasik. `FdyTableFilter` lolos, dan sebabnya menarik:
  `.fdy-filter` satu-satunya panel kit yang `position:fixed`, jadi dokumen tidak pernah tumbuh dan
  pemicunya tidak pernah bergeser.
- **Panel filter pada tabel di dalam modal tidak bisa diisi** (`#082`). `showModal()` membuat
  segalanya di luar subtree dialog `inert`, dan panel jalur mentah menempel ke `document.body`,
  yaitu di luar itu. Panelnya terbuka, tergambar, lalu menolak fokus dan klik: `focus()` milik
  enhancer sendiri jadi no-op dan `elementFromPoint` di tengah panel mengembalikan sel tabel di
  belakangnya. Rect tidak bisa melihat ini, jadi yang menemukannya hit test. Panelnya kini anak
  `<th>`-nya sendiri seperti `FdyTableFilter` bertipe, dan salinan keempat logika posisi yang
  memosisikannya ikut terhapus.
- **Panel filter mewarisi tipografi sel header** (`#083`). Dari sepuluh deklarasi `.fdy-table th`,
  tujuh diwariskan, dan empat sudah ditimpa sejak terbit. Yang lolos: `white-space:nowrap`, yang
  membuat nilai enum panjang melebar sampai `max-width` alih-alih membungkus, plus `font-size` dan
  `text-align`. Sumber kedua dari sel yang sama: `.fdy-table__num` menambahkan
  `font-family:var(--font-mono)`, jadi judul panel tercetak dengan huruf data.
- **Panel filter jalur merosot terkurung konteks penumpukan sel header** (`#084`).
  `.fdy-table--sticky-head thead th` adalah `position:sticky;z-index:2`, yang membuat konteks
  penumpukan, jadi `z-index:130` milik panel diurutkan di dalam angka 2 itu. Jalur popover lolos
  sebab top layer tidak peduli konteks penumpukan, tetapi Popover API baru ada di Chrome 114,
  Safari 17 dan Firefox 125 sementara lantai dukungan kit Chrome 105, Safari 15.4 dan Firefox 121.
  Terukur di jalur merosot: panel tumpang tindih 224x49px dengan `.fdy-bottomnav`, dan 49px itu
  persis tombol Reset dan Close. Panelnya kini dipasang di akar tabel dan diposisikan lewat
  `place()`. Menaikkan angkanya tidak akan menolong, sebab angka 2 itu yang menahan header beku di
  atas sel badan beku dan menaikkannya di atas 50 akan mencetak seluruh baris header di atas pita
  bawah.

### Added
- **`FdyTable` meneruskan keenam prop teks pita kakinya** (`#080`), di ketiga adapter. 3.8.0 memberi
  `FdyTableFooter` prop itu, tetapi tabel merender pita kakinya sendiri tanpa meneruskannya, jadi
  app non-Inggris yang memakai pita kaki bawaan tetap Inggris dan jalan keluarnya satu-satunya
  `pager={false}` plus merender pita kakinya sendiri. Prop datar, bukan objek, sebab penjaga
  dokumentasi membaca nama prop satu per satu dan sebuah objek akan menyembunyikan isinya dari
  penjaga itu.
- **Perataan untuk popover bertipe** (`#081`). `align: 'start' | 'end'`, nama yang sama dengan jalur
  mentah, sebagai argumen posisi keempat `usePopover`. Objek opsi ditolak sebab literal objek di
  `useEffect` React punya identitas baru setiap render sementara primitif masuk ke deps tanpa
  menuntut `useMemo` dari pemanggil. Yang memilih perataan komponennya sendiri, jadi `FdyTable`
  tidak bertambah prop: `FdyTableFilter` menulis `'end'` karena ia memang selalu duduk di header
  kolom.
- **`matchWidth` di jalur bertipe** (`#082`). Adapter selalu menulis `minWidth` selebar pemicu, dan
  untuk corong filter 24px nilai inline itu mengalahkan `min-width:14rem` di stylesheet: panel
  terukur 206px alih-alih 224. Yang lebarnya bergerak hanya `FdyTableFilter`, jadi hanya filter yang
  mengirim `matchWidth:false`. Keempat panel lain memang harus tetap memakai bawaannya, dan
  alasannya mekanisme yang sama dengan `#079`: ketiga listbox `min-width:100%`, dan di top layer
  `100%` itu lebar viewport.
- **`loadingText` di `FdyTable` Vue dan React** (`#085`). Blazor punya `LoadingText` sejak awal,
  kedua adapter lain menulis `Loading…` sebagai literal di templat. Sapuan yang menemukannya juga
  mencatat dua belas string di panel filter kolom dan satu nama aksesibel di `FdyCfl` yang masih
  tertutup di ketiga adapter sekaligus; keduanya tercatat dengan nomor baris untuk rilis berikutnya.
- **`FdyMonthpicker`** (`#086`), di ketiga adapter. 3.8.0 menambahkan `mode="month"` di
  `FdyDatepicker`, dan bentuk itu membuat satu prop membawa dua format dengan prop lain yang memilih
  format mana. Komponen tersendiri menutupnya dengan hitungan prop, bukan dengan alias tipe: tidak
  ada `mode` yang bisa mengubah arti `modelValue`. Gridnya diangkat ke `adapters/core/month-grid.js`
  dan dipakai balik oleh `FdyDatepicker`, jadi implementasi grid bulan di kit tetap dua, bukan tiga;
  kedua datepicker menyusut 87 dan 82 baris. Jalur mentah tidak diubah dan `data-mode="month"` tidak
  ditandai usang, sebab atribut string tidak punya tipe yang bisa berbohong soal isi `data-value`.

### Deprecated
- **`mode` di `FdyDatepicker`** (`#086`), bersama `FdyDatepickerMode.Month` dan parameter `Mode` di
  Blazor. Tetap bekerja persis seperti di 3.8.0, dan ada uji paritas sel demi sel yang menjaga janji
  itu. Dihapus di 4.0. Penandaannya lewat tipe dan bukan prosa, satu mekanisme per stack
  (`@deprecated` di Vue dan React, `[Obsolete]` di Blazor), masing-masing menyebut penggantinya, dan
  ada uji yang menuntut nama pengganti itu tetap ada di sana. Repo ini belum pernah memensiunkan apa
  pun, jadi ini presedennya.

### Catatan: lencana netral sudah ada
Catatan app yang jadi sumber 3.8.0 dan 3.9.0 meminta `fdy-badge--neutral` untuk status yang tidak
boleh terbaca seperti aksi. Kelas itu tidak dibuat, sebab `.fdy-badge--outline` sudah menjawabnya:
tintanya 7.46:1 di tema terang dan 7.28:1 di gelap terhadap permukaan, jadi ia sudah lewat gerbang
kontras pada ambang teks untuk ketiga permukaan. Yang ditambahkan dokumentasi yang mengatakannya,
plus penjaga yang mengikat dokumen itu ke deklarasinya. Separuh usul yang lain, menjadikan netral
sebagai **bawaan** `.fdy-badge`, tetap milik 4.0 sebab ia mengubah tampilan setiap lencana yang
sudah terkirim.

### Catatan: dokumen yang menjelaskan varian yang tidak bekerja
`COMPONENTS.md` menulis bahwa `.fdy-table__num` meratakan ke kanan dan memasangnya di `<th>` pada
dua contoh. Kelas itu berspesifisitas `(0,1,0)` sementara `.fdy-table th` `(0,2,0)`, jadi di sel
header huruf data dan angka tabularnya sampai tetapi `text-align:left` dari aturan header yang
menang. Keduanya lahir di commit yang sama pada Juli dan kalimat dokumennya baru datang pada
Agustus, tidak ada uji yang pernah menegaskan perataan header lewat kelas itu, dan docs hidup kit
mengirim bentuk itu di delapan tempat dengan header rata kiri sejak saat itu. Jadi yang dibetulkan
dokumennya: perilakunya dibiarkan, sebab mengubahnya menggeser setiap header kolom angka yang sudah
terkirim.

## [3.8.0] - 2026-10-23

**Empat penambahan dari catatan yang sama, dan tiga di antaranya ternyata sudah separuh ada di
kit.** Sebuah app konsumen yang menemukan Safari 15 di 3.7.0 menulis delapan butir; dua di antaranya cacat,
dan keduanya sudah terbit. Empat dari yang tersisa penambahan, dan keempatnya lebih murah daripada
tampaknya: satu kelas yang sudah ada sejak lama tetapi kehilangan pengaruhnya, satu jalan keluar
teks yang cuma dipasang di satu jalur, satu grid yang terpasang sejak 1.32.0 tanpa pernah bisa jadi
tujuan, dan satu varian sumbu yang papan tombolnya kurang dua literal.

Yang terakhir membuka cacat yang digambarkan catatan itu tanpa pelapornya tahu ia sedang
menggambarkan kit. Ia menulis bahwa `<input type="month">` menamai bulan menurut bahasa peramban,
bukan `<html lang>`. Kalimat itu berlaku kata per kata untuk `FdyDatepicker` Vue dan React: dokumen
sudah menjanjikan `<html lang>` sejak lama, cuma enhancer vanilla yang betul melakukannya, dan
kedua adapter menyerahkan `props.locale` yang `undefined` langsung ke `Intl`.

### Fixed
- **Popover memposisikan panelnya dari tata letak yang ia batalkan tiga baris kemudian** (`#079`),
  ada sejak 1.4.1 dan kena keenam enhancer yang memakai `attach()`: autocomplete, cascade, combo,
  datepicker, menu dan timepicker. Keenam panel itu `position:absolute` dengan
  `top:calc(100% + var(--space-1))` di stylesheet komponennya, dan aturan author mengalahkan gaya
  UA popover, jadi panel yang baru di-`show()` sudah di top layer sambil masih memakai aturan itu.
  Di top layer `100%` adalah tinggi viewport. Selama satu fungsi sinkron panelnya duduk satu
  viewport di bawah halaman dan overflow dokumen tumbuh mengikutinya, terukur `scrollHeight` 1023
  lawan viewport 900. Di tempat scrollbar memakan ruang tata letak, yakni setiap peramban Windows
  dan Linux, dokumen mendapat scrollbar untuk sesaat, `clientWidth` menyusut selebar scrollbar itu,
  halaman relayout, dan pemicunya bergeser bersamanya. `place()` membaca rect pemicu sebagai hal
  pertama yang ia lakukan, jadi yang ia ukur adalah tata letak sementara itu. Pengukurannya
  sekarang terjadi sesudah panel keluar dari flow.

  macOS memakai scrollbar overlay yang tidak memakan ruang, jadi mesin tempat kit ini ditulis
  secara struktural tidak bisa melihat cacat ini, dan 1.4.1 sampai 3.7.0 mengirimnya tanpa ada yang
  tahu. Yang melihatnya runner Linux di CI, lewat uji perataan `#074` yang kebetulan mengukur
  koordinat di sisi kanan layar. Reproduksinya sekarang ada di suite dan berjalan di macOS juga,
  dengan menata `::-webkit-scrollbar` ke lebar tetap, plus assertion yang menolak lulus kalau
  enginenya ternyata tidak memberi scrollbar ruang tata letak.

### Added
- **`align` di popover, dibacakan dari `.fdy-menu--end`** (`#074`). Kelasnya sudah ada sejak lama
  dan stylesheet selalu menghormatinya lewat `left:auto;right:0`. Jalur popover menggantinya dengan
  koordinat `fixed` inline, jadi kelas itu kehilangan pengaruh persis pada saat menu masuk top
  layer: menu akun di talang kanan melewati avatarnya dan berhenti 4px dari tepi layar. Nol kelas
  baru. `freeday-menu.js` yang membaca kelasnya, sebab popover dipakai enam enhancer dan tidak
  boleh tahu nama kelas satu pun. Jepitan viewport sekarang dua sisi: lantai `GAP` yang lama duduk
  di dalam cabang jepitan kanan dan tak pernah berjalan untuk panel rata-kanan, jadi rata-kanan di
  layar sempit cuma akan menukar luber kanan dengan luber kiri.
- **Enam prop teks di `FdyTableFooter`** (`#075`), di ketiga adapter. `data-fdy-text-<key>` sudah
  lama membuka jalur mentah dan jalur bertipe tidak punya padanannya, jadi app yang tidak berbahasa
  Inggris hanya bisa menulis ulang seluruh pita kakinya. Satu app mengirim 81 baris markup sendiri
  untuk mengganti lima kata. Namanya mengikuti kunci `TEXT` enhancer di mana kuncinya ada (`info`,
  `prev`, `next`), supaya satu teks tidak punya dua nama di dua jalur; tiga sisanya tanpa kembaran
  sebab di jalur mentah markup itu milik app sendiri. Bawaan tetap Inggris di setiap jalur.
  `FdyTable` masih merender pita kakinya sendiri tanpa meneruskan keenamnya; jalan keluarnya
  `pager={false}` lalu render `<FdyTableFooter>` sendiri, dan COMPONENTS.md menuliskannya.
- **`mode="month"` di `FdyDatepicker`** (`#076`), di ketiga adapter dan jalur mentah. Grid bulannya
  sudah dipasang 1.32.0, hanya tak pernah bisa jadi tujuan. Menjawab `YYYY-MM`, menerima `min` dan
  `max` dalam bentuk yang sama, dan berhenti di grid itu alih-alih turun ke hari. Nama acara dan
  `detail.date` tidak berubah.
- **`.fdy-tabs--vertical`, dan sumbu papan tombol dari `aria-orientation`** (`#077`). Kelasnya
  memutuskan tampilan, atributnya memutuskan panah, dan satu penanda cukup: enhancer mengisi
  atribut dari kelas kalau markup belum menulisnya, sementara atribut yang sudah ditulis selalu
  menang. Panah kiri dan kanan tidak dipetakan di tegak, mengikuti APG satu sumbu per tablist, dan
  tombol di luar sumbu jatuh tanpa `preventDefault` sehingga tetap milik halaman. Lebar kolom lewat
  `--fdy-tabs-list-w`, bawaan `auto`. Tabs tidak punya wrapper bertipe di stack mana pun, jadi tidak
  ada prop `orientation` yang bisa ditambahkan dan tidak ada wrapper baru yang dibuat demi punya
  tempat menaruhnya.

### Changed
- **`FdyDatepicker` Vue dan React membaca `<html lang>` kalau `locale` tidak dikirim** (`#078`).
  Ini satu-satunya perubahan perilaku di rilis ini, dan ia kena mode hari juga, bukan cuma mode
  bulan. Sebelumnya `undefined` sampai ke `Intl` apa adanya, yang berarti bahasa peramban: halaman
  Indonesia yang dibuka di peramban Inggris menulis nama bulan Inggris, dan halaman Inggris di
  peramban Indonesia menulis nama bulan Indonesia. Kontrak yang tertulis selalu `<html lang>`, dan
  aturan "Inggris di semua jalur" tidak bisa ditegakkan oleh nilai yang datang dari preferensi
  pembaca. App yang memang menginginkan bahasa peramban mengirim `locale` sendiri. Halaman tanpa
  `lang` jatuh ke `en`, dan `lang=""` ikut ke sana sebab `Intl` melempar `RangeError` atas string
  kosong.

### Catatan dukungan peramban
Floor-nya tetap Chrome 105, Safari 15.4 dan Firefox 121. Tab tegak sengaja tidak memakai `:has()`
walau itu akan memendekkan CSS-nya, sebab `:has()` baru ada di Safari 15.4 sementara lantai yang
pernah dilaporkan dari perangkat nyata adalah iOS 15.0.

### Yang perlu dibuang app saat upgrade
- Tambalan `translate` apa pun yang menggeser menu rata-kanan ke dalam talangnya. Menu itu sekarang
  diposisikan benar, jadi tambalannya menggeser sejauh satu talang ke arah yang salah.
- Markup pita kaki tabel yang ditulis tangan cuma karena teksnya tak bisa diganti, berikut CSS
  lokal yang menemaninya.

### Belum masuk
Butir keempat catatan itu, bawaan `.fdy-badge` yang berwarna primer sehingga status netral terbaca
seperti aksi, menunggu 4.0: mengubah bawaannya mengubah tampilan setiap lencana yang sudah terkirim.
Pilihan yang tidak mematahkan apa pun, `fdy-badge--neutral` sebagai opt-in, masih terbuka lebih awal.

## [3.7.0] - 2026-10-23

**Kit ini tidak bisa dipakai di Safari 15, dan yang menemukannya adalah sebuah HP.** Pemilik sebuah
app konsumen membuka aplikasinya di iPhone 7 dan menulis tiga kata: tampilannya ancur banget. Sebabnya
`color-mix()`, 94 kemunculan tanpa satu pun cadangan, dipakai untuk `box-shadow` (26),
`border-color` (17), `color` (11) dan `background` (5). Safari baru mendukungnya di 16.2; iPhone 7
mentok di iOS 15.

Perbaikan pertama yang dicoba justru membuktikan sebabnya. Pola cadangan yang biasa dipakai orang,
nilai statis dulu lalu `color-mix()` sesudahnya, tidak bekerja ketika deklarasinya memuat `var()`:
deklarasi itu sah saat parse dan baru gagal saat computed-value, dan di jalur itu properti jatuh ke kisaran
nilai initial, bukan ke baris sebelumnya. Untuk `border-color` nilai initial itu `currentColor`,
yaitu hitam. Keluhan tentang garis hitam tebal di mana-mana itulah bukti mekanismenya. Jadi
`color-mix()`-nya yang dibuang.

### Fixed
- **Nol `color-mix()` di seluruh CSS yang dikirim** (`#072`). `rgba(var(--x-rgb), .p)` identik
  dengan `color-mix(in srgb, X p%, transparent)` menurut definisi, jadi 10 token semantik baru
  menutup 84 dari 94 kemunculan; `--color-primary-rgb` sendirian menutup 45. Sisanya yang mencampur
  terhadap permukaan dipipihkan di `tokens/build.mjs`, yang kini menghitung nilai bertulis
  `color-mix(in srgb, {a} p%, {b})` sekali per tema sambil menelusuri rantai `$dark ?? $value`,
  sehingga nilai gelapnya diturunkan alih-alih diketik dua kali.
- **Modifier tone bekerja di Safari 15** (`#072`). Delapan tone kali latar, tinta dan dua garis kini
  33 token terhitung, dan properti privat `--_fdy-{avatar,badge,chip}-tone` hilang seluruhnya.
  Tampilan di peramban modern terbukti tidak berubah: byte yang benar-benar dicat dibandingkan lewat
  tangkapan layar satu piksel, nol selisih di 48 warna kali dua tema.
- **Lima tempat yang mencetak teks dengan `--color-primary` pindah ke `--color-primary-strong`**
  (`#073`). Kontrak kontras hanya pernah menjanjikan peran itu terhadap permukaan pada ambang 3:1,
  yakni ambang WCAG untuk komponen UI, bukan untuk teks. Jadi suite-nya lulus sambil kit mencetak
  tinta di bawah AA pada teal 3.74, cyan 3.68, emerald 3.77 dan lime 3.09. Azure lulus di 6.56, dan
  itu sebabnya tidak ada yang menyadarinya. Yang pindah: tautan, centang combo, ikon dropzone saat
  seret, dan dua panah urut tabel. Sembilan belas tempat lain yang polanya ikut tertangkap sengaja
  tidak disentuh, sebab semuanya batas kontrol dan objek grafis yang memang sah di 3:1.

### Added
- **Penjaga yang membuat ketiganya tidak bisa kembali diam-diam.** Satu uji menegaskan nol
  `color-mix()` di CSS yang dikirim. Satu lagi menegaskan nol properti `color` yang menyebut
  `--color-primary` gundul, membaca nama properti alih-alih substring supaya kesembilan belas isian
  tetap sah. Dan kontrak kontras kini mengukur `--color-primary-strong` terhadap permukaan pada
  ambang teks untuk setiap palet, bukan hanya azure.

### Catatan dukungan peramban
Floor-nya kini Chrome 105, Safari 15.4 dan Firefox 121, ditentukan `:has()`. Angka itu diaudit dari
fitur yang dipakai, bukan dari sesi di perangkat sungguhan. Belum ada yang menjalankan kit ini di
Safari 15.4 nyata.

## [3.6.0] - 2026-10-22

**Tiga belas hal yang dibangun ulang sebuah app back-office karena kit belum punya.** App-nya tidak
memakai Freeday (Vue + PrimeVue), jadi yang diangkat adalah polanya, bukan komponennya: setiap
kandidat dibandingkan dengan kit, dan hanya yang generik dan benar-benar belum ada yang masuk
(`#059`–`#071`). Satu di antaranya cacat yang kit punya juga: submit yang ditolak memfokus field
yang tak terlihat. Satu lagi mengubah tampilan setiap tabel, jadi dikirim sebagai opt-in dan
dijadwalkan jadi default di 4.0 (NEXT-UP #16). Tidak ada tipe publik yang menyempit dan tidak ada
tampilan yang berubah tanpa diminta, jadi ini rilis minor.

### Added
- **`Freeday.confirm()`** (`#060`). Pertanyaan ya/tidak sebelum aksi yang tak bisa diulang, tanpa
  merakit dialog sendiri. Mengembalikan `Promise<boolean>`: `true` saat accept, `false` saat reject,
  Escape atau klik backdrop. `details[]` tampil sebagai daftar di bawah pesan, untuk konfirmasi yang
  harus menyebut temuannya. Fokus awal di tombol reject, teks dipasang sebagai teks (bukan HTML), dan
  kedua tombol punya hook `data-fdy-confirm-accept` / `-reject` untuk test. Tipe ada di
  `freeday.d.ts`; Blazor memanggilnya lewat `JS.InvokeAsync<bool>`.
- **`[data-fdy-search]`** (`#061`, menjawab NEXT-UP #10). `.fdy-input-group` yang mencari saat
  pengetik berhenti sejenak (`data-fdy-search-delay`, default 400 ms), langsung saat Enter, dan
  punya tombol clear. Ketiga jalur berakhir di satu event `fdy-search {term}`. Clear menulis lewat
  setter native dan memicu `input` native, jadi `v-model`, `onChange` React dan `@bind` Blazor ikut.
- **`[data-fdy-copy]`** (`#062`). Tombol yang menyalin nilainya sendiri lalu memberi toast. Tanpa
  Clipboard API (http) pembaca diberi tahu untuk menyalin manual. Listener-nya didelegasikan di
  `document`, jadi tombol yang dirender belakangan tak perlu hidrasi.
- Ketiganya dijaga `browser/confirm-search-copy.mjs` (7 spec), dan tiap spec diverifikasi dengan
  mutasi: delapan mutasi pada kode baru, delapan merah.
- **`settled` pada date range** (`#063`). Vue `@settled`, React `onSettled`, Blazor `Settled`,
  jalur mentah `fdy-daterange-settled`. Terpancar hanya saat kedua ujung terisi atau keduanya
  kosong. Sebelumnya setiap stack memancarkan per ujung, jadi list yang reload saat berubah memuat
  data dengan tanggal awal saja lalu memuat lagi saat tanggal akhir dipilih. `change` dan `v-model`
  tidak berubah. Dijaga `browser/daterange-settled.mjs` (4 spec) + `FdyDateRangeTests` (2 bUnit),
  lima mutasi, lima merah.
- **`.fdy-dl--grid`** (`#066`). Grid fakta: label di atas nilai, kolom sebanyak yang muat di lebar
  list itu SENDIRI, maksimal tiga. Diukur dari elemen, bukan jendela, jadi markup yang sama tiga
  kolom di area utama dan satu kolom di rail sempit tanpa modifier. Semua `.fdy-dl dd` kini
  `overflow-wrap:anywhere`, jadi email atau nomor panjang tidak lagi tercetak di atas kolom sebelah.
- **`.fdy-card__head` + `__action`** (`#070`). Header kartu: tanda, judul yang di-truncate, dan
  satu aksi di kanan, dengan garis selebar kartu. Tandanya `.fdy-avatar --sm --square --tone-N`.
- **`.fdy-avatar--square`** untuk tanda yang bukan orang (logo perusahaan, chip ikon kartu).
- **Hint state switch** (`#068`). Dua baris `[data-fdy-when="on|off"]` di satu `.fdy-help`; kit
  menampilkan yang cocok dengan state sekarang, tanpa JS. `aria-describedby` menunjuk ke
  pembungkusnya, jadi pembaca layar hanya mendengar baris yang tampil (diverifikasi lewat deskripsi
  aksesibel yang dihitung Chrome).
- **`.fdy-state--compact`** (`#069`) untuk state di dalam kartu kecil.
- **Empty state `FdyTable` tahu kenapa ia kosong** (`#069`). Slot Vue `empty` dan fungsi React
  `empty` menerima `{ filtered, clearFilters }`; Blazor punya `EmptyTemplate`
  (`RenderFragment<FdyTableEmptyContext>`). "Tidak ada yang cocok" bisa menawarkan Clear, "belum
  ada data" menawarkan Create.
- **`.fdy-page__columns`** (`#065`, menutup "Form master-detail / 2 kolom" yang ditunda di
  NEXT-UP). Rail `__lead` / `__aside` di samping `__main`; lebar dipilih dari rail mana yang ada
  (8/4, 3/9, 3/6/3). Saat menumpuk, rail ringkasan didahulukan. Mulai `md` rail sticky dan
  scroll sendiri, jadi total dan status tetap terlihat dan rail yang lebih tinggi dari layar tidak
  menggantung. Diadaptasi dari layout yang di app asalnya menahan seluruh halaman; di kit shell-nya
  tetap scroll halaman, jadi tidak ada consumer yang dipaksa mengubah layout-nya. Dijaga
  `browser/page-columns.mjs` (5 spec, 6 mutasi, 6 merah).
- **`.fdy-table--hover-actionable`** (`#064`), prop `hoverActionable` / `HoverActionable` di ketiga
  adapter. Hanya baris yang melakukan sesuatu (`rowActivatable`) yang ber-hover (baris terpilih tetap berwarna terpilih);
  baris inert kembali ke warna istirahatnya sendiri, termasuk stripe, dan sel beku tetap opak.
  Opt-in di 3.x supaya tidak ada tabel yang berubah; direncanakan jadi default di 4.0. Hover dasar
  kini membaca `--_fdy-row-hover` (privat), tampilannya tidak berubah. Dijaga
  `browser/table-hover.mjs` (4 spec, 5 mutasi, 5 merah) + `FdyTableHoverTests` (2 bUnit).
- **Docs: breadcrumb** (`#071 §8`). `aria-current="page"` hanya untuk crumb yang memang halaman ini;
  trail yang berhenti di induknya (form record yang crumb terakhirnya list) membiarkan crumb itu
  tetap link.
- **Docs: Record actions** (`#067`). Urutan tetap untuk aksi form di `.fdy-page__actions`:
  Find | New, maksimal dua aksi inline, sisanya di menu More dengan urutan deklarasi yang sama dan
  warna danger yang tetap terbawa, Save terakhir dan satu-satunya tombol solid.
- Dijaga `browser/display-parts.mjs` (4), `browser/table-empty.mjs` (2) dan `FdyTableEmptyTests`
  (2 bUnit). Setiap perilaku baru diverifikasi dengan mutasi (13 mutasi, 13 merah).
### Fixed
- **Date range jalur mentah: ujung yang dihapus kini diumumkan.** Tanggal awal yang melewati
  tanggal akhir mengosongkan tanggal akhir tanpa event apa pun, jadi `To` di Blazor (yang hanya
  mendengar pilihan) tetap memegang tanggal yang sudah tidak ada. Pengosongan itu sekarang
  memancarkan `fdy-datepicker-change` dengan `value: ''`.
- **Submit yang ditolak kini memperlihatkan field yang ditolaknya** (`#059`). `freeday-form.js`
  memanggil `focus()` pada kontrol invalid pertama dan berhenti di situ. Kalau kontrol itu tidak
  dirender (di dalam `<details>` tertutup, di tab yang tak dipilih, di panel stepper yang sudah
  dilewati), `focus()` tidak melakukan apa pun dan tidak melapor apa pun: field memerah di tempat
  yang tak terlihat, dan tombol Save terbaca mati. Sekarang penghalangnya dibuka dulu lewat kontrol
  milik komponennya sendiri, supaya state komponen itu tetap cocok dengan yang tampil: `<details>`
  di-`open`, tab-nya diklik, tombol step-nya diklik. Step yang **belum dicapai** sengaja tidak
  dilompati, karena itu sama dengan melewati guard `fdy-step-before-change`. Dijaga
  `browser/form-reveal.mjs` (5 spec); empat di antaranya merah sebelum perbaikan.

## [3.5.0] - 2026-09-15

**Sebuah angka yang hanya bisa ditemukan dengan membaca stylesheet kit.** `#058` (dari
dua app konsumen independen, satu sapuan atas dua konsol) datang dari audit yang
hasilnya nyaris bersih: tipografi, spasi dan warna tak menyisakan satu pun nilai mentah. Yang tersisa
cuma media query — dan di situlah dua hal yang sama-sama berakar pada satu kenyataan CSS: `@media`
tak bisa membaca custom property.

Akibatnya angka breakpoint kit hanya hidup sebagai literal, app mengetik ulang literal itu, dan
literal yang diketik ulang hanyut. Dua konsol itu menuliskan satu lebar yang sama dengan tiga cara
(`640px`, `40rem`, `45rem`) untuk satu maksud yang sama.

### Added
- **`@cahyo-dimas/freeday/media`** — berkas `@custom-media` (`dist/freeday.media.css`), jawaban
  sisi-CSS untuk apa yang selama ini hanya dijawab `tokens/breakpoints.mjs` di sisi JS. App menulis
  `@media (--fdy-below-sm)` atau `@media (--fdy-filterbar-stacked)`, bukan literal yang diketik
  ulang, dan karenanya tak bisa hanyut.
  Isinya `--fdy-below-*` / `--fdy-from-*` untuk ramp (`sm`·`md`·`lg`·`xl`), plus `--fdy-nav-drawer`,
  `--fdy-nav-static` dan `--fdy-filterbar-stacked` untuk dua lebar yang bukan anak tangga ramp.
  **Opt-in, dan tak mengubah apa pun bagi yang tidak memakainya:** `@custom-media` adalah transform
  PostCSS (`postcss-custom-media`, sudah termasuk di `postcss-preset-env`), jadi app ber-Vite
  mendapatkannya cuma-cuma dan app tanpa PostCSS tetap menulis literal seperti kemarin. Berkas ini
  **tidak** ikut `freeday.css` maupun `freeday.bundle.css` — at-rule waktu-build tak punya urusan di
  stylesheet yang dimuat tiap app — dan tak membawa satu rule pun, jadi meng-import-nya tak berbiaya
  saat runtime.
  Di-**generate** dari objek yang sama yang diekspor sisi JS, jadi kedua paruh skala itu tak mungkin
  berbeda pendapat; yang menjaganya agar tetap sama dengan CSS yang dideskripsikannya adalah dua tes
  baru di `test/docs.test.mjs`, diverifikasi dengan mutasi.
- **`breakpoints.filterbar` (640)** — lebar tempat `.fdy-filterbar` menumpuk fieldnya jadi selebar
  penuh, kini bernama, bukan cuma tertulis di `filterbar.css:45`.

### Changed
- **640 tetap 640, tapi berhenti jadi angka siluman.** Ia bukan anak tangga ramp (`sm` = 600) dan
  sengaja tidak dipindahkan: 640 adalah lebar telepon-lanskap yang nyata, dan menggesernya akan
  me-reflow setiap filter bar di setiap app. Yang salah bukan angkanya, melainkan bahwa satu-satunya
  cara menemukannya adalah membaca stylesheet kit lalu mempercayai sumber di atas dokumentasi.
  Menyelaraskan rule app ke `sm` — hal yang wajar dilakukan dari dokumentasi saja — merusak
  600–640px: fieldnya sudah ditumpuk kit sementara app masih membatasi lebar field `--w-grow`-nya,
  sehingga field itu terlihat lebih sempit dari tetangganya di tumpukan.
  Header `breakpoints.css`, komentar `filterbar.css`, `COMPONENTS.md` dan kedua README kini menyebut
  `nav` **dan** `filterbar` sebagai dua lebar yang bukan ramp, lengkap dengan pita px yang rusak
  kalau dibulatkan ke anak tangga terdekat.

## [3.4.0] - 2026-09-07

**Tiga hal yang hanya terlihat setelah sebuah app bertemu telepon sungguhan.** `#057` (dari
sebuah app konsumen) datang dari pemilik yang menguji di iPhone X, dan ketiganya punya bentuk yang
sama: tak satu pun dapat ditemukan di Chromium, dan tak satu pun akan pernah ditangkap uji yang
sudah ada — bukan karena ujinya kurang, melainkan karena mesin peramban di laptop tidak berperilaku
seperti Safari di HP, dan laptop tidak punya ibu jari.

Yang pertama mengunci navigasi sepenuhnya: tap di luar drawer tidak menutupnya, layar tetap gelap,
dan satu-satunya jalan keluar adalah memuat ulang halaman.

### Added
- **`.fdy-bottomnav`** — bilah navigasi bawah untuk aplikasi di HP. Kit punya `--horizontal` untuk
  top-nav dan drawer off-canvas untuk sidebar, dan tidak punya apa pun untuk susunan yang justru
  dipakai hampir semua aplikasi telepon. Tampil hanya di `max-width:720px`; di desktop sidebar sudah
  membawa tautan yang sama dan salinan kedua hanya duplikasi.
  Sengaja **bukan** bagian markup `.fdy-app`: ia `position:fixed` sehingga bekerja dari mana pun di
  dalam shell, dan aplikasi yang tidak memakainya tidak membayar apa pun.
  Target minimal 44px — di bawah itu satu tap menjadi satu percobaan ulang, dan bilah ini ditekan
  lebih sering daripada kontrol mana pun. Label tidak opsional: bilah ikon-saja menuntut setiap
  pengguna sudah hafal arti tiap glyph. `env(safe-area-inset-bottom)` masuk ke padding, jadi label
  tidak duduk di bawah home indicator pada HP bernotch.
- **`.fdy-app--has-bottomnav`** menyediakan ruang bawah untuk bilah itu. Tanpanya baris terakhir
  setiap daftar di setiap layar berakhir di bawah bilah — dan baris yang tak bisa digulir ke sana
  adalah baris yang tak seorang pun tahu ada.
- **`.fdy-app--navtoggle-end`** memindahkan tombol nav ke sisi jauh topbar. Ini ergonomi, bukan
  selera: pada HP besar yang dipegang satu tangan, pojok kiri-ATAS adalah tempat tersulit dijangkau
  ibu jari kanan, dan tombol itu yang paling sering ditekan di sana. Opt-in, sebab shell desktop yang
  juga menaruh avatar di kanan punya persoalan sebaliknya.

### Fixed
- **`.fdy-app__backdrop` kini membawa `cursor:pointer`** (`#057`). Ini bukan untuk tetikus. Safari
  iOS hanya mensintesis `click` dari tap pada elemen yang dianggapnya interaktif, dan bentuk kursor
  salah satu penanda yang dipakainya. Backdrop-nya `<div>` polos dengan handler klik — tanpa button,
  tanpa role, tanpa tabindex — sehingga tanpa aturan ini sebuah tap di atasnya sama sekali tidak
  menghasilkan klik: drawer tetap terbuka, scrim tetap gelap, dan memuat ulang halaman adalah
  satu-satunya jalan keluar. Tidak dapat direproduksi di Chromium, baik dengan klik tetikus maupun
  `touchscreen.tap()` — itu sebabnya tidak satu pun uji di kit ini maupun di app yang memakainya
  pernah menangkapnya. Dijaga `browser/bottom-nav.mjs`.

## [3.3.1] - 2026-09-07

**Tautan lewati yang tak punya tujuan, di tiga stack sekaligus.** `#056` (dari sebuah app konsumen)
menunjuk satu kalimat di COMPONENTS.md — *"the markup below is for stacks without an adapter (and is
what the wrapper renders)"* — lalu menunjukkan bahwa untuk `.fdy-app__main` kalimat itu tidak benar.
Markup mentahnya membawa `id="main"`; ketiga wrapper typed tidak membawa apa pun. Jadi `.fdy-skip`
yang didokumentasikan dengan `href="#main"` merender tautan yang menerima fokus lalu tidak
memindahkan siapa pun. Ini bentuk kegagalan yang paling sulit terlihat: tak ada galat, tak ada yang
tampak salah, dan pemeriksaan visual tak akan pernah menangkapnya — app yang melaporkannya memilih
**tidak memasang tautan lewati sama sekali**, karena tak ada yang bisa dituju.

### Fixed
- **`FdyAppShell` merender `<main id="main" tabindex="-1">` di Vue, React dan Blazor** (`#056` §1).
  `id` menyamakan wrapper dengan markup mentah yang sudah didokumentasikan; `tabindex="-1"` diambil
  dari `docs/reference-screen.html`, yang selama ini lebih benar daripada skeleton di COMPONENTS.md —
  tanpa itu tautan fragmen menggulung halaman tanpa memindahkan fokus, sehingga Tab berikutnya
  melanjutkan dari tempat pembaca tadi, bukan dari tempat ia dikirim. Skeleton COMPONENTS.md ikut
  disamakan. Dijaga uji paritas baru di `browser/adapter.mjs` (Vue, React) dan
  `test/blazor/FdyAppShellTests.cs` (Blazor).

### Docs
- **`.fdy-title-page` menyebut level headingnya di dalam shell** (`#056` §2). Tabel tipografi
  menuliskan `<h1>`, "One per screen", sementara `docs/reference-screen.html` memakai
  `<h2 class="fdy-title-page">` karena `.fdy-app__title` di topbar sudah menjadi `<h1>` layar itu.
  Menyusun keduanya persis seperti dokumentasi menghasilkan dua `<h1>` — yang justru dilarang
  kalimat di sebelahnya. Tabelnya kini menyebut kedua kasus; keputusan yang dipakai adalah keputusan
  yang sudah diambil reference screen, bukan keputusan baru.

## [3.3.0] - 2026-08-28

**Tiga kemampuan yang sebenarnya sudah ada di kit ini, dan tak satu pun bisa diminta.** `#054` dan
`#055` datang dari tiga app berbeda dan bermuara pada satu bentuk kegagalan yang sama: kemampuannya
ada — di jalur mentah, di satu container, di satu varian — tapi **kosakata untuk memintanya tidak**.
Itu jenis gap yang paling mahal, karena tak terlihat seperti gap: yang membacanya menyimpulkan kit
tak bisa, lalu membangun ulang. Satu di antaranya membuat dua console menulis 23 override yang sama,
satu lagi membuat sebuah panel menyimpan dialog 420 baris di sebelah komponen yang melakukan hal itu
persis, dan yang ketiga bertahan empat bulan hanya karena satu kalimat dokumentasi salah.

### Added
- **`FdyCfl` bisa dibuka oleh sesuatu yang bukan field-nya sendiri** (`#054`). Enhancer punya `[data-fdy-cfl-open]` — *"opens the dialog
  with no bound field"* — sejak ia terbit, dan COMPONENTS.md mendaftarnya. Ketiga wrapper typed
  adalah **field plus dialog** dengan `openDialog` terkunci di dalam: tak ada ref, tak ada prop, tak
  ada pintu. Jadi jalur mentah bisa melakukan hal yang jalur typed tidak — satu-satunya asimetri yang
  dilarang klaim paritas kit ini. Panel 420px yang melaporkannya memicu picker dari **chip 12px**,
  dua per baris dokumen; ia tak bisa membelanjakan satu readonly input 22rem per pemicu, jadi ia
  menyimpan `CflGridDialog.vue` 420 baris. Sekarang: prop **`dialogOnly`** merender dialog tanpa
  field, dan **`open()`/`close()`** terjangkau — Vue lewat `defineExpose`, React lewat
  `FdyCflHandle` di `ref`, Blazor lewat `OpenAsync()`/`CloseAsync()` yang kini `public`. Host-nya
  `display:contents` (`.fdy-cfl__host`), jadi ia **tak menghasilkan box sama sekali**: div berukuran
  nol pun tetap jadi flex item atau sel grid di tempat pemicunya diletakkan, dan itu persis yang
  akan merusak barisan chip. Blazor tak butuh host — ia memang sudah merender field dan dialog
  sebagai sibling. `disabled`/`readonly` tetap menolak membuka, karena tanpa field tak ada tombol
  disabled yang menahan klik: penjaganya harus ada di `open()` sendiri, dan itu yang diuji.
- **`.fdy-field--full` melepas cap 22rem di mana pun field itu berada** (`#055` §1, dari
  dua consumer independen yang meraih override
  yang sama adalah buktinya, jumlahnya adalah argumennya). Kit sudah mengirim idenya:
  `.fdy-form-grid > .fdy-field { max-width: none }`. Tapi setiap form nyata adalah **flex column**,
  bukan grid itu — `.fdy-form-grid` adalah `repeat(auto-fit,minmax(14rem,1fr))`, yang memasangkan
  field berdua begitu ada ruang. Benar untuk header dokumen, salah untuk settings pane, kartu login,
  atau dialog 420px. Dan di luar grid, modifier-nya bukan sekadar "tak melepas cap": **ia tak
  melakukan apa-apa**, satu-satunya rule-nya ber-scope grid. Jadi form kolom tunggal tak punya cara
  mengatakan maksudnya, dan keduanya mengatakannya di container — 23 blok. Kit ini pun menulisnya
  **empat kali di halaman referensinya sendiri** sebagai `style="max-width:none"`; keempatnya kini
  `fdy-field--full`. Di dalam grid tak ada yang berubah (rule grid sudah mengatakannya), dan
  `grid-column` tetap urusan grid.
- **`--fdy-app-sidebar-w`** (default `15.5rem`) di `.fdy-app__sidebar`. Kedua console meng-override
  `width`-nya ke `16.5rem` — yaitu meng-override rule yang juga menganimasikan collapse.

### Fixed
- **Shell bisa memuat anak yang menggulung** (`#055` §2). `.fdy-app__content` punya `min-width:0`
  dan **tidak** `min-height:0`. Di flex column, sumbu **block**-lah yang menjebak overflow: automatic
  minimum size sebuah flex item adalah kontennya, jadi consumer yang memaku shell ke viewport lalu
  menggulung `.fdy-app__main` mendorong shell-nya terbuka, bukan menggulung. Topbar cerita yang sama
  satu baris di bawah: flex item tanpa `flex`, jadi topbar yang kontennya membungkus melewati
  `min-height` bisa terperas. Kedua console menulis kedua rule itu sendiri-sendiri, di `app.css`,
  sebelum layar kelima mereka. Keduanya kini di kit; tak ada layout yang hari ini benar yang berubah.
- **Kotak pencarian `.fdy-cfl__search` tak lagi ter-cap 22rem.** Empat berkas menulis ini sebagai
  `style="max-width:none"` — kedua adapter typed dan kedua contoh docs — yaitu kosakata yang hilang
  dari `#055` §1, satu class di sebelahnya. Sekarang satu rule, nol inline style.

### Docs
- **`.fdy-nav--flat` akhirnya dijelaskan sebagai dirinya sendiri** (`#055` §3, dan ini temuan yang
  lebih berharga daripada item aslinya). Catatan itu meminta "bentuk resmi untuk nav grup statis".
  Bentuk itu **sudah ada sejak 1.1.0** dan melakukan persis tiga hal yang kedua console tulis
  tangan: caret hilang, `cursor:default`, pemisah antar-grup hilang — plus dukungan markup
  non-`<details>`, yang persis kasus `<p class="fdy-nav__grouplabel">` mereka. Yang menyembunyikannya
  adalah satu kalimat di COMPONENTS.md: *"`--flat` drops the surface"*, yang **tidak benar** —
  `.fdy-nav` tak mengecat surface apa pun untuk dibuang. Deskripsi yang akurat hanya hidup di entri
  CHANGELOG 1.1.0. Dua consumer membaca satu kalimat yang salah, menyimpulkan varian itu bukan
  untuk mereka, lalu membangun ulang sesuatu yang sudah mereka punya, selama empat bulan.
  **Pelajarannya bukan tentang nav:** deskripsi varian yang salah lebih mahal daripada varian yang
  hilang, karena yang hilang menghasilkan laporan dan yang salah menghasilkan pekerjaan diam-diam.
- `COMPONENTS.md`: `.fdy-field--full` kini dijelaskan sebagai pelepas cap (bukan hanya span kolom),
  plus paragraf "single-column form is not a grid"; tabel props `<FdyCfl>` dapat `dialogOnly` dan
  satu bagian tentang membuka picker lewat ref; `--fdy-app-sidebar-w` didaftar di App shell.

### Guarded
- **Empat gerbang baru, semuanya diverifikasi dengan mutasi.** `test/css.test.mjs`: `--full` melepas
  cap **dan** berada setelah `.fdy-field` (spesifisitas sama, jadi urutan sumber adalah seluruh
  mekanismenya); shell punya kedua `min-*` dan topbar punya `flex:none`. `test/docs.test.mjs`:
  paritas `#054` di tiga stack **plus** hook `[data-fdy-cfl-open]` di enhancer — kalau hook itu
  hilang, gerbangnya membandingkan dengan ketiadaan. `browser/cfl-dialog-only.mjs`: 4 test Chrome
  nyata (Vue + React), dibuka lewat **klik sungguhan** pada chip milik app, bukan dengan memanggil
  method — plus satu asersi yang mengukur **akibat** dan bukan CSS: fixture-nya flex row bergap 8px
  dengan komponen di antara dua chip, jadi host yang punya box terbaca sebagai 16px. Asersi itu juga
  yang menangkap kesalahan pertama penulisnya: hitungan `.fdy-input-group` yang naif menghitung
  **kotak pencarian di dalam dialog**, bukan field.

## [3.2.0] - 2026-08-28

**Dua cacat yang tak bisa di-screenshot, dan satu komponen yang akhirnya muat di panel 420px.**
Ketiganya datang dari layar sungguhan. Yang menyatukannya: tak satu pun terlihat di DOM atau di
stylesheet — yang satu hanya bergerak, yang satu hanya terbaca, yang satu hanya muat atau tidak.

### Fixed
- **Strip tab tak lagi menggulung vertikal, dan garis aktifnya kini benar-benar 2px** (`#052`). Dilaporkan pengguna yang bisa merasakannya tapi tak bisa memotretnya:
  *"panel tab ini menggulung vertikal, susah di-screenshot."* Memang begitu — **1px**.
  `overflow-x:auto` tak bisa meminta satu sumbu saja (CSS Overflow §3: sumbu lain yang `visible`
  ikut jadi `auto`), jadi 1px yang digantungkan `margin-bottom:-1px` milik tab — yang ada justru
  untuk mengangkat underline 2px-nya ke atas garis strip — berubah jadi scrollport sungguhan yang
  memakan gestur trackpad. Yang tak dilaporkan siapa pun, dan hanya piksel yang bisa membedakannya:
  scroll container **memotong** keturunannya di padding box, jadi separuh bawah underline itu ikut
  terpotong. Underline aktif terkirim **1px** selama negative margin itu ada — CSS-nya bilang 2px,
  DOM-nya bilang 2px, layarnya bilang 1. Garis strip kini `box-shadow` inset (dicat di kotaknya,
  bukan di konten yang menggulung), dan tab tak lagi menggantung. **Bagi konsumen yang menyembunyikan
  garis itu:** `border-bottom:0` tak lagi menjangkaunya, pakai `box-shadow:none`. Sapuan ke seluruh
  scroller lain (`.fdy-table-scroll`, `.fdy-nav--horizontal`, `.fdy-carousel__viewport`) bersih —
  `.fdy-tabs__list` satu-satunya.
- **`--color-text-subtle` gelap naik ke `slate-450`** (`#053` §2). 4.02:1 di `--color-surface` gelap, di bawah AA, dan yang
  memakainya bukan cuma app: **placeholder kit sendiri** (`.fdy-datepicker__value--placeholder` dan
  sebelas `.fdy-cal__day.is-outside` dalam satu kalender). Yang menarik, tokennya tak melanggar
  kontraknya — gerbang kontras memang menguji tier ini di **3:1 sebagai non-teks**; yang salah
  adalah kit memakai tier dekoratif untuk teks yang berutang AA. Sekarang **4.88:1** di
  `--color-surface`, yaitu permukaan yang dicat setiap `.fdy-input`, jadi placeholder lolos di tempat
  placeholder benar-benar duduk. Light tak disentuh (sudah 4.69). **AA di ketiga permukaan gelap
  sengaja tidak dikejar**: mencapainya butuh nada sejengkal dari `slate-400`, yang *adalah*
  `--color-text-muted`, dan subtle yang sama dengan muted bukan tier lagi.

### Added
- **`FdyCfl` punya layout sempit, tanpa satu pun prop baru** (`#053` §1). Di bawah **30rem**,
  barisnya menata diri sebagai list item: kolom pertama jadi judul, sisanya satu baris detail di
  bawahnya, `<thead>` dilepas. **Container query, bukan media query** — dialog bukan viewport, dan
  komponen yang sama adalah tabel di halaman desktop sekaligus daftar di dalam panel 420px yang
  ditambatkan di SAP Business One. Kontrak datanya tak berubah: `columns` sudah menyebut kolom mana
  yang identitas. Keempat stack dapat sekaligus, karena yang bekerja CSS.
- **`size="cfl"` di `FdyModal`** (`#053` §4), Vue · React · Blazor. `.fdy-modal--cfl` (46rem) sudah
  ada di CSS sejak lama tapi tak terjangkau dari adapter mana pun; `FdyCfl` memasang kelasnya
  sendiri, jadi celah ini hanya muncul bagi yang membangun dialog sendiri selebar itu. **Bukan
  breaking** meski union publiknya melebar: kebijakan 2.1.0 menyasar tipe di posisi *keluaran*
  (handler yang menerima nilai lebih lebar); ini masukan, dan pemanggil yang mengirim nilai lama
  tetap valid.

### Added: guards
- `browser/tabs-strip.mjs` — nol overflow vertikal, underline 2px terbaca dari **piksel** yang
  benar-benar dicat, dan gulir horizontal yang tetap hidup. Diverifikasi mutasi: dengan aturan 3.1.0
  dikembalikan, 2 dari 3 merah.
- `browser/cfl-narrow.mjs` — menjalankan `FdyCfl.vue` sungguhan di viewport **420px**, lebar
  konsumen yang melaporkannya, karena container query menanyakan lebar *dialog* dan hanya dialog
  sungguhan yang punya lebar.
- `test/contrast.test.mjs` dapat pasangan baru khusus placeholder, terpisah dari tier dekoratifnya,
  jadi kedua paruh keputusan itu dijaga: gagal di 4.02 kalau tokennya dikembalikan, dan tetap 3:1
  untuk chevron/separator.

### Docs
- `COMPONENTS.md`: kontrak override garis strip tab, layout sempit `FdyCfl`, dan `size="cfl"`.
- `USAGE.md`: `.fdy-text-subtle` akhirnya masuk tabel peran teks — tabel itu berhenti di "muted",
  padahal kelasnya publik — beserta kontrak kontrasnya di kedua tema.

### Tidak diperbaiki, dan alasannya
- **`--color-text-muted` 3.94:1 di `--color-surface-raised`** (`#053` §3) **tidak reproduksi.** Di
  `soft`, `--color-surface-raised` *identik* dengan `--color-surface` (7.28:1); di `glass`,
  komposit terburuknya 6.70:1; dan muted tak pernah turun di bawah **5.46:1** di mana pun dalam ramp
  gelap. Angka 3.94 itu sendiri nyata: ia persis `slate-400` di atas `slate-700`, yaitu
  `--color-border-strong` — token border yang tak dipakai komponen mana pun sebagai latar. Item ini
  dibiarkan **open** dengan pertanyaan balik ke pelapor, bukan ditutup sebagai withdrawn.

## [3.1.0] - 2026-08-27

**Dua cacat lebar yang dilaporkan dari layar sungguhan, dan keduanya tak kelihatan di DOM.** Markup-nya
benar, class-nya benar, kotaknya cuma berhenti lebih awal. Rilis ini juga membuat satu kalimat
`COMPONENTS.md` jadi benar setelah lama tidak.

### Fixed
- **Kontrol di dalam `.fdy-field` kini selebar field-nya** (`improvement-notes` #051, dari
  dua app konsumen). `.fdy-input-group`, `.fdy-combo`,
  `.fdy-autocomplete` dan `.fdy-cascade` masing-masing di-cap `22rem` — cap untuk kontrol yang
  berdiri sendiri, tanpa field yang bisa memberinya lebar — dan cap itu hanya dilepas **di satu
  container**, `.fdy-filterbar`, yang menyebut dua dari empatnya. Akibatnya baris `--full` di
  `.fdy-form-grid` memegang combo 352px di bawah label 600px, sementara `.fdy-input`
  di sebelahnya (yang tak pernah punya cap) mengisi penuh: satu form terlihat tak sejajar dengan
  dirinya sendiri. Yang paling mahal justru versi yang dilaporkan pengguna tanpa diminta — *"jarak
  search ke filter status agak jauh, ya?"* — pada toolbar dengan field `26rem`: kontrolnya 352px,
  jadi **64px ruang mati ada DI DALAM field**, dan `gap:var(--space-3)` yang ditulis penulisnya
  terbaca 76px di layar. Tak ada satu pun langkah debug yang wajar bisa melihatnya: gap-nya benar,
  flex-nya benar.
  Perbaikannya satu aturan di `input.css`, bukan selector ketiga di samping filterbar, dan bentuknya
  **sudah ada di kit sejak #017** — `.fdy-field>.fdy-datepicker` melepas cap picker dengan komentar
  "a picker fills the field *like every other control*". Kalimat itu tidak benar untuk empat kontrol
  di atas, dan sekarang benar. Cap `22rem` tetap ada **di `.fdy-field`**, jadi field yang tak
  dilebarkan siapa pun tak berubah sedikit pun.
  Ikut terangkat, dan tak ada di laporan mana pun: `.fdy-autocomplete` dan `.fdy-cascade` di field
  `--w-2xl` (25rem) berhenti 48px lebih pendek **di dalam filterbar sendiri** — container yang kit
  kira sudah beres. Aturan lama di `filterbar.css` dihapus, bukan dibiarkan di samping yang baru:
  dua aturan yang mengatakan hal sama persis adalah cara filterbar jadi tahu sesuatu yang tak
  diketahui `input.css`.
- **`.fdy-pagination` akhirnya benar-benar dikirim** (#050 §2). `COMPONENTS.md` menyuruh konsumen
  menulis `<nav class="fdy-pagination" data-fdy-table-pagination>`, dan class blok itu **nol match di
  seluruh paket** — bukan di enhancer, bukan di tiga footer typed. Tak ada yang tampak berbeda,
  karena blok itu memang tak punya rule (`NEXT-UP` #9), tapi selector konsumen atau asersi e2e pada
  blok itu **lulus terhadap markup tulisan tangan dan gagal terhadap keluaran kit sendiri**, padahal
  kedua jalur seharusnya bisa saling menggantikan. Enhancer kini menyetelnya sekali saat init;
  `FdyTableFooter` Vue/React/Blazor merendernya.

### Added
- **`.fdy-stats--inline`** — strip KPI yang **memeluk angkanya** alih-alih membentang, untuk yang
  duduk di samping judul halaman (#050 §1). Ini jawaban atas cacat yang tak bisa diperbaiki dengan
  dokumentasi saja: `.fdy-stat` membawa `container-type:inline-size` (itu yang memberi `__value`
  tipe fluidnya), dan **inline-size containment berarti tile tak menyumbang lebar intrinsik sama
  sekali**. Jadi floor `11rem` bawaan bukan pilihan rasa — ia satu-satunya yang memberi track itu
  ukuran — dan konsumen yang me-retrack grid ke konten mendapat tiga track nol: tiga label saling
  menimpa (`COMPAMEMBERSTA…`) dan halaman meluber ke samping. Terukur dari header
  sebuah app konsumen: strip 40px, seluruhnya gap. `justify-items` lebih tajam lagi — apa pun
  selain `stretch` mengecilkan tile ke sumbangan nol itu **walau track-nya sudah benar lebarnya**.
  `--inline` melepas container-nya, jadi tile-nya berukuran sesuai kontennya sendiri dan `__value`
  memakai `--text-3xl` datar: track yang seukuran kontennya tak pernah jadi track sempit yang
  membuat tipe fluid itu ada. Konsumen tak perlu lagi menebak floor sendiri.

### Docs
- **`COMPONENTS.md` §Stats akhirnya menyebut containment-nya.** `container-type`, `cqw`,
  `inline-size` dan `contain` nol match di seluruh berkas itu sebelum rilis ini, padahal detail
  implementasi tipe `__value` itu bocor langsung ke kontrak layout siapa pun yang me-retrack grid-nya.
  Kini tertulis sebagai batasan: override `grid-template-columns` wajib punya floor eksplisit, dan
  `justify-items` harus tetap `stretch`.
- **§Field menyebut cap-nya.** `22rem` dan `max-width` juga nol match di `COMPONENTS.md` sebelum ini,
  jadi cap maupun pengecualian filterbar-nya hanya bisa ditemukan dengan mengukur form yang sudah
  dirender. Aturannya sekarang satu kalimat: **beri ukuran pada field, jangan pada kontrolnya.**

### Guarded
- `test/css.test.mjs`: bentuk CSS-nya — keempat kontrol dilepas di `.fdy-field`, `.fdy-field`
  mempertahankan cap-nya sendiri, aturan filterbar lama tak boleh kembali, dan `--inline` harus
  keluar dari container maupun clamp `cqw`-nya.
- `browser/field-width.mjs` (6 test, Chrome sungguhan): hasilnya — keduanya adalah **outcome layout**
  yang tak terlihat di stylesheet. Termasuk asersi bahwa gap yang terlihat pembaca sama dengan gap
  yang ditulis penulisnya, dan tile `--inline` diukur terhadap referensi yang berukuran-konten
  secara konstruksi, bukan sekadar "bukan nol": tanpa itu, satu track yang masih memegang floor
  `11rem` lolos karena strip-nya tetap masuk akal.
- `test/docs.test.mjs`: berkas mana pun yang merender `__element` sebuah blok harus menyebut bloknya.
  Dicari **secara struktur**, bukan dari daftar empat berkas yang salah — renderer pager kelima
  adalah yang tak akan diingat siapa pun.

## [3.0.0] - 2026-08-26

**Kenapa MAJOR padahal rilis ini seluruhnya aditif.** Tak ada satu pun perubahan di bawah yang
mematahkan konsumen: prop-nya opsional, class-nya baru, dan `fdy-step-before-change` tanpa listener
berperilaku persis seperti sebelumnya. Secara semver murni ini MINOR. Nomor mayor diambil sebagai
keputusan pemilik untuk **membuka lini adopsi back-office** yang dispesifikasikan di
[`docs/superpowers/specs/2026-08-26-back-office-adoption-design.md`](docs/superpowers/specs/2026-08-26-back-office-adoption-design.md):
delapan item, empat di antaranya terkirim di sini, dan **paruh yang benar-benar breaking masih di
depan** — sumbu `data-style` mengubah arti atribut yang sudah terdokumentasi, `FdyTableColumn`
melebar untuk edit sel, `FdyAppShell` mendapat mode nav baru. Konsumen 2.x bisa naik ke 3.0.0 tanpa
mengubah satu baris pun.

### Added
- **Row selection terkontrol di keempat stack** (`NEXT-UP.md` #3). Enhancer vanilla sudah punya
  `.fdy-table-bulkbar` + kolom pilih sejak awal; adapter typed tidak, jadi tiap layar list yang
  butuh aksi massal merakit kolom checkbox sendiri di samping tabel terkontrol. Kini `selectable` +
  `selectedKeys` di Vue/React/Blazor, ber-key `rowKey` — identitas yang sudah dipakai
  `expandedKeys`, karena sebuah key selamat dari re-fetch yang mengganti seluruh objek baris,
  sedangkan identitas objek tidak. Select-all menyentuh **halaman yang terlihat**, bukan seluruh
  hasil filter: checkbox header yang diam-diam memilih baris yang tak bisa dilihat pembaca adalah
  cara bulk delete jadi bencana. Key dari halaman lain dipertahankan, jadi hitungan di bulk bar
  bisa lebih besar dari jumlah baris di layar — didokumentasikan, karena kalau tidak terbaca
  seperti bug.
- **`.fdy-table--striped`** + prop `striped` di keempat adapter, plus token Tier-3
  `--fdy-table-stripe`. Warnanya **setengah** langkah surface, bukan langkah penuh yang dipakai
  hover: stripe dengan warna hover membuat hover tak terlihat di setiap baris genap. Kolom beku
  ikut dicat ulang, karena sel beku membawa background opak sendiri.
- **`Freeday.busy()` / `Freeday.idle()`** — overlay yang menghalangi layar selama operasi yang tak
  boleh diinterupsi. Imperatif seperti `toast()`, dan alasannya lebih tajam: API komponen mengundang
  dua instans, dan dua scrim dengan dua caption dari dua komponen yang sama-sama merasa memiliki
  layar adalah kegagalan yang komponen ini cegah. Bukan dialog — tak ada yang ditanyakan dan tak ada
  yang bisa ditutup, jadi interaksi dicabut dengan `inert`, bukan dengan focus trap. Jeda default
  120 ms supaya operasi 80 ms tak mengedipkan scrim, dan `idle()` membatalkan tampilan yang masih
  tertunda alih-alih menyembunyikannya setelah terlanjur terlihat.
- **Token semantic `--color-scrim`**, sengaja identik di light dan dark: scrim menggelapkan apa pun
  di belakangnya, jadi ia tak ikut membalik bersama palet.
- **`.fdy-step__badge`** dan status `is-error` stepper yang **sudah ada di CSS tapi tak
  terdokumentasi**, sehingga tak terjangkau siapa pun. Label kini ikut ke danger, dan badge memuat
  jumlahnya — karena cincin merah bilang "ada sesuatu" dan tak mengatakan apa-apa kepada pembaca
  yang tak bisa melihat merah. Badge adalah **saudara** marker, bukan anaknya: enhancer menulis
  ulang `__marker.innerHTML` di tiap render.
- **`fdy-step-before-change`**, event cancelable yang membuat Lanjut bisa ditolak. Event saja tak
  cukup — validasi biasanya sejauh satu round-trip — jadi handler bisa `preventDefault()` **atau**
  menitipkan promise ke `detail.waitFor`. Selama promise itu tertunda kedua tombol nav dinonaktifkan
  dan header membawa `aria-busy`. Menjawab apa pun selain `false` meneruskan (handler yang lupa
  `return` bukan penolakan), dan guard yang **melempar** tak meneruskan apa pun karena ia tak
  memutuskan apa pun. Mundur tak pernah ditanya; lompat maju ke langkah yang sudah dicapai ditanya.
  **Cara validitas diputuskan tetap milik aplikasi** — kit tak berpendapat soal library form, dan
  event inilah batasnya.
- **`FreedayBlazor.setIndeterminate`**, satu helper interop, karena `indeterminate` adalah properti
  DOM tanpa atribut HTML: renderer Blazor tak bisa mengekspresikannya, dan halaman yang separuh
  terpilih akan tampil polos "belum tercentang".
- **Mode nav overlay di layar lebar** — `.fdy-app--nav-overlay`, dan `navMode` di keempat adapter
  (Blazor: enum `FdyNavMode`). Nav mengambang di atas konten alih-alih menggesernya, yaitu pilihan
  yang selama ini hanya bisa terjadi di layar sempit. **Modifier ini mengubah tata letak, bukan
  perilaku**: backdrop, Escape, tutup-saat-link-diikuti, fokus masuk-dan-kembali, `inert`, dan Tab
  trap semuanya jalur kode drawer yang sudah ada — shell kini bertanya pada sebuah class, bukan pada
  media query, sehingga layar lebar tak lagi berarti "kolom". Konsekuensinya melintasi breakpoint
  **tidak** menutup panel yang mengambang di kedua sisi. `FreedayAppShell.refresh(root)` ditambahkan
  untuk jalur mentah yang mengubah class itu sendiri.

- **Sumbu palet primary: `data-primary`, 18 pilihan.** `azure` (default) · `sky` `blue` `indigo`
  `violet` `purple` `fuchsia` `pink` `rose` · `orange` `amber` `yellow` `lime` `green` `emerald`
  `teal` `cyan` · `noir`. Dipasang di mana pun `data-theme` bisa, termasuk di wrapper untuk
  me-rebrand satu region.

  Yang di-redefinisi sebuah palet adalah **ramp alias delapan shade**, bukan token semantic-nya.
  Pemetaan "shade mana yang jadi fill, mana hover, mana wash" ditulis **sekali** di `color.primary*`,
  jadi palet yang salah memetakan salah satunya bukan bentuk yang bisa dihasilkan sistem ini — dan
  `--color-primary`, `-hover`, `-active`, `-soft`, `-border`, `-strong` serta `--focus-ring`
  semuanya ikut, di kedua tema, tanpa apa pun untuk disetel.

  **Ke-18 dijaga gerbang kontras di kedua tema**: label di atas fill (AA 4.5), fill terhadap surface
  dan cincin fokus (1.4.11, 3:1), dan `primary-strong` di atas wash-nya sendiri di atas ketiga
  surface. 36 kombinasi, dan tiga hasilnya **dipaksa oleh pengukuran, bukan selera**: `yellow`
  memakai fill lebih gelap di tema terang (di shade aslinya cuma 2.94:1 di atas putih, di bawah
  ambang untuk sebuah fill UI) dan karena itu berlabel putih sementara semua palet hangat lain
  berlabel gelap; `indigo` dan `violet` bergeser satu langkah lebih terang di tema gelap, karena di
  shade tengahnya tak ada — putih maupun mendekati-hitam — yang mencapai 4.5:1. Ketiganya
  didokumentasikan, karena tanpa penjelasan mereka terlihat seperti kekeliruan.

  `noir` bukan hue: ia mengarahkan ramp alias ke ramp netral, jadi "primary" jadi mendekati hitam di
  terang dan mendekati putih di gelap.

- **Sumbu gaya visual: `data-style="soft | glass"`.** `soft` default dan tampilan kit selama ini;
  `glass` memfrost **permukaan terangkat** — card, modal, drawer, menu, appbar, sidebar & topbar app
  shell. Dipasang di mana pun `data-theme` bisa, dan `[data-style="soft"]` adalah **rule sungguhan**,
  jadi satu region bisa keluar dari root yang kaca. Sumbu ini menyerap toggle glass yang selama ini
  jadi fitur terpisah di app konsumen: satu sumbu dua nilai, bukan empat kombinasi yang dua di
  antaranya tak punya definisi visual.

  Yang difrost adalah `--color-surface-raised`, **bukan `--color-surface`**: token itu juga isian
  input, chip, sel tabel dan **kolom beku**, dan kolom beku yang tembus pandang memperlihatkan baris
  yang menggulung di bawahnya. Komponen tak membawa selector `[data-style]` sama sekali; mereka
  membaca tiga knob yang no-op di `soft` — `--color-surface-raised`, `--surface-filter`,
  `--surface-inset`.

  **Seberapa tembus kaca boleh jadi ditentukan gerbang kontras, bukan selera.** Di bawah `.82`
  (terang) / `.90` (gelap), tinta muted dan `primary-strong` berhenti lolos 4.5:1 begitu panel
  dikomposit di atas latar sembarang. Gerbangnya sengaja diuji terhadap **dua ekstrem — di atas hitam
  dan di atas putih** — bukan terhadap warna halaman kit sendiri: versi pertama memakai warna halaman,
  dan panel empat kali lebih tembus pun lolos, jadi gerbangnya nyaris hampa. Konsekuensinya jujur:
  kaca di sini **halus**, dan frost yang terlihat datang dari blur-nya, bukan dari alpha-nya.

### Fixed
- **`--color-surface-raised` tak ikut saat satu subtree di-gelapkan.** Custom property beralias
  `var(--color-surface)` di-compute di tempat ia dideklarasikan, jadi tanpa nilai `$dark` sendiri ia
  membeku pada permukaan terang dan sebuah `.fdy-card` di dalam panel `data-theme="dark"` tetap
  mengecat terang. Ditangkap spec browser `theme.mjs` yang sudah ada, bukan oleh review.
- **`resolveValue` melewatkan referensi token di dalam ekspresi.** Pola lamanya mengikat seluruh
  string, jadi `{primary.600}` di dalam `color-mix(...)` lolos mentah ke stylesheet sebagai teks
  literal. Ketahuan saat wash `-soft` gelap diturunkan dari alias alih-alih memaku warna azure.
- **Gerbang kontras memipihkan alpha-nya sendiri.** Cabang `color-mix` mengembalikan `a: 1` apa pun
  masukannya, jadi setiap wash `-soft` diuji seolah-olah opak — kekeliruan yang justru merupakan
  hal yang pasangan `-soft` itu ada untuk menangkapnya, bersembunyi di dalam alatnya. Kini
  premultiplied dan alpha-nya dibawa keluar.
- **`--focus-ring` menunjuk ramp brand langsung**, jadi cincin fokus akan tetap biru di aplikasi
  yang memilih palet hijau. Kini ikut alias primary.
- **`CLAUDE.md` mengklaim `data-style` sudah ada.** Grep ke `src/`, `dist/` dan `tokens/`
  mengembalikan nol: kit belum punya sumbu gaya sama sekali, dan `soft` adalah deskripsi tampilan,
  bukan sebuah nilai. Spec `2026-07-21` §6 juga menyebut knob `--blur`/`--sat`/`--inset`
  "dicadangkan, default no-op" — ketiganya tak pernah dibuat. Keduanya kini dikoreksi, karena klaim
  palsu di dokumen menaikkan estimasi pekerjaan yang bergantung padanya.
- **`.fdy-busy__panel` disamakan dengan doktrin elevasi** (`USAGE.md`): panel di atas scrim adalah
  kerabat modal, jadi `--shadow-lift`, bukan `--shadow-3` yang dipakai benda melayang di atas
  halaman.
- **Backdrop app-shell menelan klik selama transisinya.** `visibility` adalah properti yang
  di-transisi, jadi backdrop yang sedang menghilang tetap `visible` sepanjang durasinya dan terus
  menangkap klik yang ditujukan ke topbar di bawahnya — dan masuk ke mode overlay lebih buruk lagi,
  karena elemennya berpindah `display:none` → `display:block` dengan visibility beranimasi dari
  `visible` bawaan, sehingga **sekadar mengganti mode memberi halaman ~200 ms klik mati**. Terukur:
  `elementFromPoint` di atas tombol nav mengembalikan backdrop-nya. Kini `pointer-events:none`
  selama tertutup, di jalur mobile maupun overlay. Spec app-shell yang lama sudah menyebut gejala
  ini dan menyiasatinya dengan menunggu; ini menghapus sebabnya.
- **Backdrop mobile berhenti memakai warna mentah** (`rgba(8,10,20,.45)`), nilai kasar terakhir yang
  tersisa di stylesheet komponen. Kini `--color-scrim`, jadi ia menggelap persis seperti overlay lain.

### Guarded
- **Harness Blazor Server + prerender yang sungguhan** (`test/blazor-server/`, `npm run
  test:blazor-server`) — host Blazor Server betulan, bukan double bUnit, digerakkan lewat CDP. bUnit
  merender in-process dengan JS runtime tiruan, jadi setiap test Blazor selama ini **berangkat dari
  dunia di mana interop sudah bekerja**; justru itu yang tak bisa menjawab `NEXT-UP` #2. **4/4
  hijau**: prerender mengeluarkan markup penuh tanpa satu pun penanda hidrasi, enhancer hidrat begitu
  circuit tersambung, `<dialog>` yang dibuka dari .NET benar-benar terbuka lalu tertutup Escape, dan
  combo yang dipilih dengan mouse asli sampai ke binding .NET.

  **Satu check sempat merah dan sempat dilaporkan sebagai cacat kit. Ia bukan cacat kit.** Enhancer
  auto-init saat `DOMContentLoaded`, jadi mereka menstempel `data-fdy-*-ready` pada markup
  **prerender yang sebentar lagi dibuang** Blazor ketika circuit tersambung. Test yang menunggu
  penanda itu menunggu hal yang salah, dan klik-nya mendarat di node yang akan dilepas — persis
  gejala "node dilepas, bukan fokus berpindah" yang terukur. Menunggu komponen benar-benar interaktif
  membuatnya hijau, 3 dari 3 run. Pelajarannya tetap berlaku meski cacatnya tidak ada: **di bawah
  prerendering, penanda hidrasi bisa benar tentang DOM yang tak punya masa depan.**
- 4 test node baru (invariant urutan stripe + warnanya), 11 test Chrome baru (selection lintas
  halaman & non-aktivasi baris, `inert` yang mendarat **dan dilepas**, operasi cepat yang tak
  melukis apa pun, guard stepper yang menolak), 7 test bUnit baru. **Setiap invariant diverifikasi
  dengan mutasi**, bukan hanya dijalankan sekali.
- node 68 → 113 · browser 83 → 92 · bUnit 14 → 21 · **suite baru** blazor-server 4.

### Fixed: the kit's own suite
- **A coordinate click now reaches its target on a window that is not the author's.** CI went red
  on a **docs-only** commit — five lines of `HANDOFF.md` — with three unrelated specs failing at
  once: the stretched card target, the app shell's wide toggle, and the Vue combo's mouse select.
  All three click at coordinates. The tree that failed differs from the tree that passed by nothing
  a browser can see, so the cause was the runner's window, not the commit: a target below the fold
  is clicked where nobody can see it, `elementFromPoint` there is `null`, the click reaches nothing,
  and the run reports whatever assertion came three lines later. `clickCenter` scrolls the target
  into view before measuring, and refuses an empty point with an error naming the viewport and the
  element's rect. Demonstrated on the real failure mode: with the target pushed below a 420×240
  window the point is provably empty, and the click lands anyway.
- **`browser/harness-contract.mjs`** (2 tests) pins both halves, because a harness that quietly
  stops clicking is the one bug the rest of the suite cannot report.
- An earlier attempt at this also rejected *intercepted* clicks and was reverted: `.fdy-btn--stretch`
  covers its card through an `::after` pseudo-element that `getBoundingClientRect` cannot see, so
  the check fired on two tests that were asserting exactly that behaviour. A check with false
  positives on a documented pattern is worse than no check.

## [2.2.0] - 2026-08-26
### Added
- **The raw path can disable, lock and invalidate a picker** (`NEXT-UP.md` #12). `datepicker.css`
  and `cascade.css` have styled `:disabled`, `[aria-readonly="true"]` and `[aria-invalid="true"]`
  since they were written, and the enhancers never set any of them — so the states existed only in
  the stacks that re-implement the control natively (Vue, React), and a **Blazor** app, whose
  picker *is* the enhancer, could not disable a field at all. Now `data-disabled` /
  `data-readonly` / `data-invalid` on the seed, plus `data-id` and `data-describedby` so the
  trigger the enhancer builds can be labelled and described by a form's own markup.
- **`setState` on four enhancers** — `FreedayDatepicker`, `FreedayCascade`, `FreedayCombo`,
  `FreedayAutocomplete`: `setState(root, { disabled, readonly, invalid })`. Not decoration: every
  Blazor wrapper stops rendering once hydrated (`ShouldRender => !Hydrated`), so a parameter that
  is only *rendered* goes quiet the moment a real form toggles it. The wrappers push through this
  instead.
- **The Blazor pickers reach parity** with their Vue and React twins. `FdyDatepicker` goes from 6
  parameters to 20 (the three states, `Id`, `Describedby`, and the nine calendar navigation
  labels), `FdyAutocomplete` from 6 to 12, `FdyCascade` from 8 to 13, and `FdyCombo` finally has
  `Describedby`. Four exemptions remain, each about the platform rather than effort, and each
  named in `COMPONENTS.md`: `locale` (the enhancer formats through `Intl` from `<html lang>`),
  `clearable`/`clearLabel` (this path builds no clear button), `ariaLabelledby` (the built trigger
  is named by `Label`).
- **`closeLabel` on `FdyModal` and `FdyDrawer`** in Vue and React. Blazor has had `CloseLabel`
  since it shipped; the other two hard-coded `aria-label="Close"`, so the gap ran in both
  directions and this is the half nobody had reported yet.
- **The datepicker's ten labels are overridable**, as `data-fdy-text-prev-month`,
  `-next-month`, `-prev-year`, `-next-year`, `-prev-years`, `-next-years`, `-choose-month`,
  `-choose-year`, `-back-to-months`. Month and weekday NAMES still come from `Intl` via the page's
  `lang`, which is the better hatch; these are the buttons around them.
### Fixed
- **A chart series with no label read `Seri 1`.** Indonesian, in a release train whose 2.0.0
  exists precisely to stop the enhancers mixing languages. It is `Series {n}` now, and
  overridable. The donut's centre caption (`Total`) was hard-coded in the same file and is
  overridable too; it is also built as an element rather than assigned through `innerHTML`, since
  an author-supplied string is not markup.
- **The table's number-range filter offered `Min` and `Maks`.** Same leftover, same fix:
  `filterMin` / `filterMax` in the strings table, English by default.
- **The cascade's own `Select` / `Select…` defaults and the timepicker's `Choose a time`** were
  literals no host could reach. Both tables now carry them.
- **A `readonly` autocomplete opened its suggestion list.** The input carries `readonly` natively
  and the enhancer never read it, so the list dropped over a field nobody could edit.
### Changed
- **The hard-coded-string guard (#016) is inverted.** It used to find the line that writes to the
  DOM and read the literals on it, which cannot see a string passed to a helper —
  `navButton('‹', 'Previous month', fn)` writes its label inside `navButton`, where the value is a
  variable. Ten datepicker labels, the timepicker's, the cascade's two, the table's two and the
  chart's `Seri 1` all hid there, some of them for the whole life of the file. It now reads every
  literal in every enhancer and asks the opposite question — is this prose, and is it in the
  `TEXT` table — dropping non-prose by shape (selectors, CSS custom properties, kebab keys,
  camelCase identifiers, URLs, locale tags) and one short vocabulary of DOM tokens. Verified by
  reintroducing both blind spots and watching it fail.
### Added: guards
- `test/blazor/FdyPickerStateTests.cs`: 7 bUnit tests covering what `dotnet build` cannot see —
  each parameter reaching the markup the enhancer reads, an absent one leaving no empty attribute
  behind, and a state change **after** the first render arriving through interop.
- `browser/picker-states.mjs`: 7 tests in real Chrome with real mouse gestures — a disabled picker
  that will not open, a readonly one that keeps focus and still refuses, both `aria-invalid` and
  the `--error` class, `setState` unlocking a picker, and a nav label overridden per element.
- `test/docs.test.mjs`: the Blazor picker parity guard, Vue's prop surface against the four
  wrappers, with the four exemptions written out with their reasons rather than a bare list.
### Notes on the shape of the fix
- The regression this work caused, and what caught it: naming the new flag `isDisabled` shadowed
  an **existing** `isDisabled(date)` in the datepicker that decides whether a day falls outside
  `min`/`max`, so the day grid threw on every render — while the panel still opened and only its
  cells went missing. Nothing in the node suite noticed; `browser/vanilla.mjs`, which clicks
  through the calendar in a real browser, failed immediately. The flags are named `state*` now,
  with the collision written above them.

## [2.1.0] - 2026-08-25
### Added
- **`singleRow()`, exported from `@cahyo-dimas/freeday/vue` and `/react`** (#045). `FdyCfl` emits
  `Row | Row[] | null` whatever its props are: the array is reachable only under `multiple`, the
  null only under `clearable`, and the type cannot say which. So every single-select screen wrote
  its own narrowing, and each one differently — a cast (which hides the day somebody adds
  `clearable`), a silent ignore, or a throw. One implementation now lives in
  `adapters/core/cfl-value.js` and both adapters re-export it: it returns `Row | null`, and
  **throws** a `TypeError` on an array instead of keeping its first row, because quietly dropping
  the rest is how a `multiple` added later goes unnoticed. Blazor never needed it — multi-select
  there is a separate `Values` / `ValuesChanged` pair.
  ```ts
  import { singleRow } from '@cahyo-dimas/freeday/vue'; // or '@cahyo-dimas/freeday/react'
  // (value: CflRow | CflRow[] | null) => CflRow | null
  const onUpdate = (value: CflRow | CflRow[] | null): void => { picked.value = singleRow(value); };
  ```
### Changed: BREAKING (types)
- **A retroactive entry for 1.29.0 and 1.42.0** (#045) — nothing changed in this release; this is
  the record those two are missing. Both widened `FdyCfl`'s emitted type — `Row` → `Row | null`
  (1.29.0, with `clearable`) → `Row | Row[] | null` (1.42.0, with `multiple`) — and both shipped
  under **Added**, which is honest from the kit's side and useless from the consumer's: the
  combined effect is `vue-tsc` failing in a handler nobody touched. An app upgrading from before
  1.29.0 meets both at once, which is exactly how it was reported. Migration is `singleRow()`
  above. The policy that should stop a third instance is at the top of this file.
### Added: guards
- **The typed column contract is now pinned in both directions** (#040): `test/docs.test.mjs`
  asserts the field list documented in `COMPONENTS.md` matches `FdyTableColumn` in
  `adapters/core/table-model.d.ts` — a field in the type but not the docs fails, and so does a
  field in the docs that the type does not have. Verified by mutation (drop `labelHidden` from the
  table → red; invent a `sticky` row → red), since a guard nobody has watched fail is only a
  green tick.
- `test/cfl-value.test.mjs`: three tests for `singleRow` (row passes through, `null`/`undefined`
  become null, an array throws).
- **Every typed wrapper's props are pinned to their documentation** (`NEXT-UP.md` #11). One guard
  reads all twelve `### Props — <FdyX>` tables and compares them with the Vue and React
  declarations: a prop missing from a table fails, a documented prop neither adapter declares
  fails, and a wrapper exported with no table at all fails. Mutation-verified in all three
  directions, including the case that found a bug in the guard itself — a hyphenated prop name
  (`aria-label`) was invisible to the first version of its parser.
### Docs
- **`COMPONENTS.md` finally states the typed column contract** (#040). §Data table gained
  "Columns — the typed `FdyTableColumn<T>`": all ten fields with their types, the Blazor spelling
  (`PascalCase`, `required` Key/Label, the extra `Cell` slot), and the row-controls example.
  `agent-onboarding.md` tells every consuming agent this file is closed — "if a class is not in
  that file, it does not exist" — while three of the four stacks build a table only through
  `columns`, whose shape appeared nowhere in it. One reporting app shipped `label: ''` on its
  actions column as a result: a `<th>` announced as nothing.
- **Nine enhancers still claimed to be Indonesian.** The comment above every `TEXT` table read
  "User-facing strings. Indonesian by default" — written before 2.0.0 flipped them all to English,
  and shipped in `dist/`, where it is the first thing a consumer reading the source sees. It now
  says English, names `data-fdy-text-<key>` as the override, and gives an Indonesian app on the
  raw path as the example of who overrides.
- **The two docs a consumer actually reads on upgrade now mention the language.** 2.0.0's breaking
  change was documented in `COMPONENTS.md` and this file, but neither `docs/getting-started.md` nor
  the block projects paste into their agent instructions
  (`docs/agent-onboarding.md`) said a word about it. Both now do, with `data-fdy-text-<key>` as the
  whole migration and `<html lang>` for date names.
- **`HANDOFF.md` described a release that had already happened.** It stated npm was on 1.53.0 with
  1.54.0 and 2.0.0 sitting unpushed; npm had been on 2.0.0 since the morning, with the tag, the
  branch and `origin/main` all on the same commit. The file that warns about stale snapshots was
  the stale snapshot. Corrected, with the three commands that check it.
- **`CLAUDE.md` claimed 44 components**, a number matching nothing countable. Now 48 stylesheets in
  `src/components/` and 26 enhancers in `src/freeday-*.js`, both of which anyone can re-count.
- **The typed props of all twelve wrappers are now in `COMPONENTS.md`** (`NEXT-UP.md` #11, the
  general form of #040). A `### Props` table per wrapper: Vue and React names together, what each
  does, and the Blazor differences stated rather than implied. Writing them measured something
  nobody had: **four Blazor pickers are far thinner than their JS twins** — `FdyDatepicker` takes 6
  parameters against 21 Vue props, `FdyAutocomplete` 6 against 11, `FdyCascade` 8 against 12, and
  `FdyCombo` has no `Describedby`. Those wrappers render a seed element and do not splat unmatched
  attributes, so `disabled`, `readonly`, `invalid`, the a11y ids, `clearable` and the datepicker's
  ten navigation labels cannot be reached from a Blazor page at all. It runs the other way too:
  `CloseLabel` exists only in Blazor, so the modal and drawer × is fixed at `Close` in Vue and
  React. Filed as `NEXT-UP.md` #12 with its trigger; documented here as fact in the meantime,
  because a consumer meeting it should find it written down rather than discover it.
- **`FdyAppShell` was missing from every list of the typed wrappers but the two READMEs.** It
  shipped as the eleventh in 1.54.0 and `COMPONENTS.md`, `getting-started.md`, `agent-onboarding.md`
  and `integrations.md` went on naming ten for a whole major version — `agent-onboarding.md`
  saying both "ten" and "eleven" about the same set, in the same file, and `getting-started.md`
  carrying a section heading that still listed the seven of some earlier release. All corrected,
  and a guard now reads any run of six or more wrapper names as an enumeration and fails if it is
  incomplete. It found two of these itself, one of them a list this release had already touched.

## [2.0.0] - 2026-08-25
### Changed: BREAKING
- **The vanilla enhancers now write English by default** (`NEXT-UP.md` #6, owner's decision). Every
  user-facing string they render, 39 of them across 9 enhancers, was Indonesian while the typed
  wrappers were English, so an app that touched both paths read as two products. A Blazor app
  touches both **by construction**: `FreedayBlazor.initAll` runs every enhancer. The report that
  opened this was an English back-office finding `aria-label="Filter kolom"` on its own table.
  Examples: `Menampilkan 1–5 dari 7` → `Showing 1–5 of 7`, `{n} dipilih` → `{n} selected`,
  `Sebelumnya`/`Berikutnya` → `Previous`/`Next`, `Wajib diisi.` → `Required.`,
  `Tampilkan kata sandi` → `Show password`, `Menunggu server…` → `Waiting for the server…`.
- **The datepicker's locale fallback follows.** `document.documentElement.lang || 'id'` is now
  `|| 'en'`. This is the string nobody would have found by grepping for prose: it decides month and
  weekday names through `Intl`, so leaving it would have produced English labels around Indonesian
  months, which is the mixed interface this release exists to remove. The page's own `lang` still
  wins, which makes `<html lang="id">` the whole migration for dates.
- **Migrating an Indonesian app** costs no fork: every string was already overridable per element
  with `data-fdy-text-<key>` (kebab-cased), and `data-fdy-msg-*` for validation messages. That hatch
  shipped in 1.39.0, so the half of `NEXT-UP.md` #6 written as "build an override hook" was already
  done, and only the default was ever in question. `COMPONENTS.md` §Language documents it.
- **Called 2.0.0 rather than 1.55.0 on purpose.** No API changed, but every raw-path screen renders
  different words, and a major version is the only signal npm gives a consumer that an upgrade needs
  looking at. Hiding that behind a minor is the same class of quiet mismatch the last four releases
  have been about.
### Changed
- **Seven messages were translated correctly and still read like a machine.** The flip to English
  produced complete, formal sentences where a product writes short ones: `Value is too small.` /
  `Value is too large.` are now `Too small.` / `Too large.` (matching `Too short.` / `Too long.`
  beside them), `Values do not match.` is `Values don’t match.`, `Does not match the expected
  format.` is `Doesn’t match the required format.`, `Not a valid increment.` drops the jargon for
  `Not a valid step.`, and upload's `File type not supported.` / `Larger than the {max} limit.` are
  `Unsupported file type.` / `Over the {max} limit.` Contractions carry most of it, written with a
  typographic apostrophe so the string needs no escaping.
- **The donut legend separator is `·`, not an em dash.** It rendered `posted — 76%`; the kit uses a
  middot everywhere else it separates two short things, and it is the one place the dash was in
  front of a reader rather than in a comment. The example app's choose-from-list display line
  (`code — name`) follows.

### Added: guards
- The English guard now covers `src/freeday-*.js`, not just the typed adapters, so the promise is
  enforced on every path instead of stated on one. Verified by reverting a single string: it fails.
- **And a word list is not enough, which this release proved twice.** The list missed `Lanjut` and
  `Selesai` in the stepper and `Mengunggah…` in upload, and its own comment already warned that
  `pencarian` hides behind `\bcari\b`. So the complete vocabulary is now pinned: all 39 strings,
  asserted whole, so changing one has to be deliberate and visible in a diff.
- `browser/text-override.mjs` and `browser/upload-states.mjs` assert the new defaults. The override
  half is untouched and still passes, because it is the migration path and had to keep working in the
  same breath as the change that makes it necessary.
### Added: guards
- **The Blazor stack had no behavioural gate at all, and now has one.** Its only check was
  `dotnet build`, which is compilation, across twelve typed components, and `NEXT-UP.md` #5 described a
  manual runtime verification via `drive-*.mjs` + CDP that does not exist in the repository. That
  gap mattered most for the component added the same night: `FdyAppShell` reconciles a nullable
  two-way binding against a JS enhancer, which is precisely the kind of logic a compiler cannot see.
  `test/blazor/` (bUnit + xunit, 7 tests) renders the components for real: who wins on hydrate when
  the caller binds a value versus leaves it null, what the enhancer's `fdy-app-nav` event does to
  the binding, and that the two do not chase each other. Verified by sabotage: removing the echo
  guard fails one test, breaking the hydrate push fails another, one each.
- It is wired into `npm run test:blazor` and into `ci.yml`, so it runs where releases are made
  rather than where someone remembers. Deliberately placed OUTSIDE `adapters/`, which `package.json`
  ships as a whole directory, and a test project has no business in a consumer's `node_modules`.

### Fixed: the kit's own docs
- **The docs site shipped the wrong version number for three releases.** `docs/index.html` said
  `v1.51.0` in its eyebrow and footer through 1.52.0, 1.52.1 and 1.53.0, and
  `docs/getting-started.md` told readers to install `^1.34.0`, eighteen releases stale. `NEXT-UP.md`
  already carried the right instruction (don't work from a memorised list, `git grep` the old
  version) and it was still missed every time, because a runbook step is something a person has to
  remember. The stamps are correct now and a test asserts them against `package.json`, so the next
  miss fails the suite instead of reaching the live site.
- **`HANDOFF.md` was 419 lines of per-version history under a header saying "this is not a
  changelog"**, a duplicate of `CHANGELOG.md` that stopped being updated twenty releases before
  2.0.0. It is a snapshot again: what the kit is now, what the guards cover, how a release goes out,
  and what is known-unfinished. The same cleanup was done once before, in v1.20.0, for the same
  reason: a stale snapshot is worse than none.
### Known
- `docs/index.html` is Indonesian prose with its own ID→EN toggle for authored demo chrome, and that
  toggle does not reach enhancer-rendered strings. In Indonesian mode the demos now show English
  widget text. Left as-is deliberately: the page's job is to show what the kit actually does, and
  putting `data-fdy-text-*` on all 42 enhancer instances would hide the default it documents.

## [1.54.0] - 2026-08-25
### Added
- **`<FdyAppShell>` makes the shell the eleventh typed component**, in Vue, React and Blazor
  (`NEXT-UP.md` #8, stage 2). One model: `navOpen` means *the nav is visible to the reader*, and the
  kit owns the mapping: above the nav breakpoint a hidden nav is `--nav-collapsed`, below it a
  visible nav is `--nav-open`. An app never reasons about the viewport to answer a question about
  its own UI. Vue `v-model:navOpen` · React `navOpen`/`onNavOpenChange` · Blazor `@bind-NavOpen`.
- **The prop is optional in all three, and that is the design.** Unbound, the shell starts from the
  viewport: a column on a wide screen, hidden on a narrow one. A caller cannot express that as a
  single initial value before it knows the viewport, so `undefined` (Vue/React) and `null` (Blazor)
  mean "you decide". Bound, the caller wins and is pushed down on mount.
- **`adapters/core/app-shell.js`** (+ `.d.ts`) holds the Tab trap, `inert` bookkeeping and focus restore
  shared by the Vue and React wrappers, following `adapters/core/table-model.js`. `NAV_QUERY` is
  built from `tokens/breakpoints.mjs` rather than repeating `721`, so the JS and `app-shell.css`
  cannot drift. Blazor does not use it: `freeday-blazor.js` says the enhancers stay the source of
  truth, so the Blazor shell renders `data-fdy-app` and BINDS to `freeday-app-shell.js`. Two
  implementations, not four, and a guard holds them to one contract.
- **`fdy-app-nav`:** the enhancer now emits a bubbling CustomEvent (`detail {visible}`) on every
  real change, and takes `FreedayAppShell.setVisible(root, visible)` / `isVisible(root)` from
  outside. That is what the Blazor binding rides on, and what any vanilla app persisting a collapsed
  preference needed. The event fires for viewport-driven changes too, since narrowing hides a nav that
  was a visible column, and a bound value that stayed `true` would describe a panel nobody can see.
  Setting what is already set announces nothing, so a bound host cannot loop on its own echo.
### Docs
- `COMPONENTS.md` §App shell carries the typed-wrapper line and the `navOpen` contract; `USAGE.md`
  now tells you to take the behaviour, not just the frame. The parity claim moves from 10/10 to
  11/11 in `README.md`, `README.id.md`, `CLAUDE.md`, `docs/agent-onboarding.md` and `NEXT-UP.md`.
- `NEXT-UP.md` #8 is struck through rather than deleted, and its number kept: the CHANGELOG, the
  design spec and two guard headers already say "NEXT-UP #8", so renumbering the rows under it would
  quietly break references that are already written down.
### Added: guards
- `browser/adapter.mjs` runs one description of the shell contract against BOTH typed stacks:
  viewport default, focus into the panel, the Tab cycle, Escape returning focus, `inert`, and a nav
  link closing the overlay. Verified by sabotage: with `applyShellState` and the focus calls stubbed
  out, React fails three of three and Vue two of three, the third being the sidebar click path the
  sabotage did not touch.
- `browser/app-shell.mjs` gains the host-binding pair (`fdy-app-nav` ordering, `setVisible` doing the
  whole job and staying silent on a no-op) and the path only Blazor takes: a shell that does not
  exist at `DOMContentLoaded`, hydrated afterwards by handing `initAll` the component's own root,
  which is the element itself and not a descendant of it.
- `dotnet build` on the Blazor RCL is clean (0 warnings, 0 errors).

## [1.53.0] - 2026-08-24
### Added
- **`freeday-app-shell.js`: the shell finally ships its own behaviour** (`NEXT-UP.md` #8, reported
  twice). `.fdy-app` shipped `__navtoggle`, `__backdrop` and the `--nav-open` / `--nav-collapsed`
  classes with **zero JS**, and `COMPONENTS.md` told every consumer to wire it in two sentences that
  never mentioned Escape, focus, `inert` or focus restore. Follow that exactly and you get an
  off-canvas overlay that cannot be closed from the keyboard and lets Tab wander behind the
  backdrop. Opt in with `data-fdy-app`; the markup is otherwise untouched, so an existing shell
  gains the behaviour by adding one attribute and deleting its own copy.
  Owned now: the toggle in both modes, Escape, backdrop click, closing when a `.fdy-nav__item` is
  followed, focus into the panel and back to `__navtoggle` on close, `inert` on `__content` while
  the overlay is open, and a Tab trap inside the panel.
### Fixed
- **A hidden nav was still a tabbable nav**, in both modes and from the beginning. Collapsed at
  ≥721px is `width:0;overflow:hidden`; off-canvas at ≤720px is `translateX(-100%)`. Both hide the
  panel from the eye and neither hides it from the keyboard, so a nav nobody could see still
  swallowed every Tab on the way into the page. `__sidebar` is now `inert` whenever the nav is not
  visible, one rule for both modes rather than two patches.
- **Crossing the breakpoint with the overlay open stranded the page.** Widening the window left
  `--nav-open` set and `__content` `inert`, so the page underneath could never be clicked or read
  again, the same failure that produced `breakpoints.nav` in v1.20.0. The enhancer clears the
  overlay state on the media-query change, and deliberately does *not* move focus while doing it: a
  resize is not a user asking to go somewhere.
### Changed
- **`docs/index.html` and `docs/reference-screen.html` stopped hand-rolling it**, which is the
  proof rather than a tidy-up. The two copies had drifted: `index.html` handled Escape and
  close-on-nav-click, `reference-screen.html` handled neither, and *neither* trapped focus, marked
  the content `inert`, or restored focus. Two versions in one repository disagreeing is the whole
  argument for the kit owning this.
### Added: guards
- `browser/app-shell.mjs` (5 tests), each verified to fail with the enhancer switched off: collapse
  and its `inert` at ≥721px, the overlay and its `inert` at ≤720px, focus entering the panel and
  cycling inside it under **trusted** Tab presses, Escape returning focus to the toggle, backdrop
  and nav-item dismissal, and the breakpoint crossing. One of the five originally passed against a
  shell with no behaviour at all, because the nav never opened, so "it is closed" was true and
  meaningless. It now asserts it opened first.
- `setViewport()` in the browser harness (`Emulation.setDeviceMetricsOverride`). A responsive
  contract cannot be tested at a fixed window size, and the moment a layout *crosses* a breakpoint
  is exactly where its state gets stranded.

## [1.52.1] - 2026-08-24
### Docs
- **1.51.1's close-watcher caveat named the wrong condition** (#048). It said a `showModal()` with
  no transient activation ("from a timer, or after an `await` that outlived the click") has its
  close watcher grouped with the dialog below, so one Escape closes both. A consumer audited three
  call sites of exactly that shape and could not reproduce it. They were right, and the reason is
  that the line is **sticky** activation, not transient: grouping needs a page that has received no
  user input *at all*. Six seconds after a single click, with transient activation long expired and
  `navigator.userActivation.isActive === false`, two stacked overlays are still independent. So the
  grouping is reachable in a test harness and nowhere else, which is exactly where the kit met it.
- **What the advice was protecting was real, but it is a different failure.** Open either overlay
  from script and the second one's `cancel` event arrives **non-cancelable**: Escape still closes
  only the topmost, but `preventDefault()` on it is ignored, so an "unsaved changes, stay open" guard
  on that dialog silently stops working. Only when both overlays are opened by a real gesture is that
  veto available. The Modal entry now says this instead.
- The note also proposed documenting that the typed wrappers' `@cancel.prevent` makes them immune to
  the grouping. **Measured, they are not.** In a page with no activation the `cancel` event is not
  cancelable at all, so preventing it does nothing and both dialogs close regardless. That claim is
  not in the docs, and this is why.
### Added: guards
- `browser/overlay-stack.mjs` gains the whole matrix as one assertion: four ways to open two
  overlays × what one Escape leaves open × whether it could be refused, so a row changing is
  reported as news about the browser rather than a regression in the kit. Verified identical on
  Chromium 133 (the suite's engine) and Chrome 151.
- The fixture records each `cancel` event's `cancelable` flag; nothing prevents it, so the older
  tests measure what they always did.

### Fixed: the kit's own suite
- **The browser guards did not run where the releases are made.** CI ran the 59 unit tests and
  published; the 58 browser tests across 18 specs (pixel paint order for stacked overlays, chart
  accessible subtrees, the user-activation matrix above) ran only when someone remembered to run
  them locally. Automating the release through OIDC in 1.52.0 removed the someone. `ci.yml` now runs
  both suites on every push and is *called* by `publish.yml` (`needs: test`), so the step list that
  guards a release cannot drift from the one that runs during development, and a tag with red guards
  never reaches npm.
- **A job that merely ran the command would have been green while running nothing.** Every browser
  spec skips itself when no Chrome is found, and a skipped suite still exits 0. So the job checks
  the binary before it starts and then parses its own summary, failing on any skip. "The job was
  green" and "the guards ran" were separate facts, and only one of them was enforceable. Both
  demonstrated on real runs: the assertion green at 58/0, and a deliberately broken `CHROME_BIN`
  red.
- **The harness can now drive any installed Chrome.** `chrome-headless-shell` is headless by
  construction; an ordinary Chrome binary is not and, on a machine with no display, looks for one
  and dies. It now gets `--headless=new` (and `--no-sandbox` only under `CI`), which is what lets
  `CHROME_BIN=<some other Chrome>` compare engines, the manoeuvre that settled #048. CI runs the
  runner's Chrome stable, local runs Chromium 133, so both engines `COMPONENTS.md` names are
  genuinely exercised.
- Spec: `docs/superpowers/specs/2026-08-24-browser-guards-in-ci-design.md`. No shipped file changed:
  `browser/` and `.github/` are not in the published tarball, so there is no release for this.

## [1.52.0] - 2026-08-24
### Fixed
- **A chart's legend, bar values and donut centre were exposed to assistive tech after all** (#047).
  `COMPONENTS.md` explained the a11y contract with the ARIA spec, where `role="img"` is *Children
  Presentational*, therefore "rendered bar values, axis ticks and legends are not exposed". Measured
  against Chrome's accessibility tree, that is not what happens: a donut kept `list` → three
  `listitem` → `StaticText "posted — 76%"` and its centre total `1687`, the legacy `.fdy-bars` kept
  every value and label (`12`, `Jan`, `30`, `Feb`…), and a two-series cartesian kept its legend, all
  live and none ignored. What actually protected the advice was only that AT treats a *named*
  `role="img"` as a leaf and does not descend; the docs presented a habit as a guarantee. Axis ticks
  were the one true claim, and for an unstated reason: the renderer already sets `aria-hidden` on the
  `<svg>` itself.
  `ensureImg()` now marks the rendered children `aria-hidden="true"`, so the author's `aria-label`
  really is the entire text alternative and cannot be double-announced by an AT that does descend.
  Nothing is removed and nothing moves: the legend and the centre are still in the DOM and still
  painted.
- **The hiding requires a name.** A chart with no `aria-label`/`aria-labelledby` keeps its contents
  exposed: pruning the subtree of an unlabelled chart would leave an image with no name *and* no
  text, which is worse than the leak and harder for the author to notice. An element whose author
  set some other `role` is left alone entirely.
### Docs
- The Charts a11y bullet now describes the kit instead of the spec: what is hidden, that `role="img"`
  alone would not have hidden it, and what happens when the label is missing.
### Added: guards
- `browser/chart-a11y.mjs` (5 tests) over donut, legacy bars and cartesian: the accessible subtree
  exposes no text of its own, the author label survives as the name, the legend is still rendered and
  visible (hidden, not deleted), and an unlabelled chart still reads. The first three were verified to
  fail against 1.51.1.
- `axSubtree()` in the browser harness reports every AX node under an element, ignored ones included. The
  DOM cannot answer this class of question: `aria-hidden` changes no markup, so a `querySelector`
  assert passes identically before and after the fix. Same reason the 1.51.0 scaling bug needed a
  real measurement rather than a source read.

## [1.51.1] - 2026-08-24
### Docs
- **`COMPONENTS.md` never said whether two overlays may be open at once** (#046). Modal and Drawer
  were documented in isolation, so "can a confirm modal open over an open drawer?" had no answer in
  the file, and the built CSS does not answer it either: the only overlay `z-index` in the bundle
  belongs to the toast region. Both entries now state the rule, because both components are
  `<dialog>` opened with `showModal()` and therefore enter the **top layer**, where paint order is
  the order they were opened: the later modal is above the drawer with no `z-index` from either,
  Escape closes the topmost first (so cancelling returns to the still-open drawer), and closing them
  out of order leaves the survivor painted and dismissible.
- **The one caveat is the browser's, and it is now written down**: open each overlay from the
  gesture that asked for it. A `showModal()` with no user activation, from a timer or after an
  `await` that outlived the click, has its close watcher GROUPED with the dialog below it, and a
  single Escape then closes both. Measured, not assumed: two untrusted `.click()` opens, one Escape,
  both dialogs shut.
### Added: guards
- `browser/overlay-stack.mjs` (3 tests) proves that paragraph instead of restating it, the #041
  lesson applied to a documentation change. Paint order is asserted in **pixels** at the overlap of
  the two, because a modal dialog makes the rest of the document inert and `elementFromPoint` will
  name the dialog whatever is really on top; the overlays are opened with **trusted** clicks, or the
  close-watcher grouping above would fail the Escape assertion for a reason that is not the kit's.
- **`pressKey` in the browser harness sent every key but Tab with virtual-key code 0**, delivered
  to the page but not acted on by the browser: Escape reached a `keydown` listener yet never closed
  a native `<dialog>`. A dismissal guard written with it would have passed for the wrong reason and
  reported a broken kit as fine. It now carries the real `windowsVirtualKeyCode` /
  `nativeVirtualKeyCode` for the keys the suite presses.

## [1.51.0] - 2026-08-21
### Fixed
- **A cartesian chart's axis text and dots grew with the container** (#042). `renderCartesian` built
  a fixed `viewBox="0 0 320 180"` and let `.fdy-chart-xy__plot` stretch it to `width:100%`, so every
  size the renderer expressed in user units was multiplied by `plotWidth / 320`. `font-size:9px` on
  a tick is not nine screen pixels at any width but 320px: measured on a real console it rendered
  13px at a 350px plot and **81px at a 2232px** one, making the chart's smallest, most secondary
  text the largest type on the page. `r="2.2"` did the same to the dots: 4.8px across at 350px,
  30.7px at 2232px. The chart now measures `__plot` and sizes the `viewBox` to it in CSS pixels, so
  one user unit is one pixel and every declared size means what it says at every width; a
  `ResizeObserver` repaints it when the box changes (a collapsing sidebar moves a plot ~300px at a
  fixed viewport, so this is the common case, not an edge case). A chart that measures 0, whether detached
  or inside `display:none`, falls back to the old box and repaints when it is laid out.
- **A currency y-axis was clipped by a gutter sized for a percent one** (#042). `PL` was a constant
  38 user units, which was ~4 characters at one scale and something else at every other. It is now
  derived from the widest formatted tick the axis will actually draw, capped at 35% of the plot.
### Changed
- **Axis type is a real CSS size**, set by `--fdy-chart-tick-size` on `.fdy-chart-xy` (default
  `var(--text-xs)`). `font-size` moved off `.fdy-chart-xy__tick` / `__xlabel` onto
  `.fdy-chart-xy__plot`, which the SVG text inherits, so one computed read gives the renderer the real
  pixel size it needs for the y-gutter and for the x-label autoskip, so an override flows to the
  text *and* to the geometry around it. Before this, chart text could not be restyled at all: any
  value set was multiplied by a scale the consumer could not see or compute.
  The dot radius went 2.2 → 3 and the bar corner 1.5 → 2, both retuned against a 1:1 scale.
### Docs
- **`COMPONENTS.md` claimed a `<table>` fallback that no rendered chart has** (#041). It said every
  chart is `role="img"` + `aria-label` "with a `<table>` fallback inside the element"; the renderer
  builds no table and wipes the element on every render path. Worse, `role="img"` makes descendants
  presentational, so the bar values, ticks and legend the renderer *does* draw are not exposed
  either, so the author's `aria-label` is the entire text alternative, and the docs now say so and ask
  for one that carries the numbers. The four dead fallback tables in `docs/index.html` and
  `docs/reference-screen.html`, which no reader has ever reached, are gone with it.
- **The kit's own chart sizing is written down** (#041): `.fdy-chart-xy__plot` is
  `aspect-ratio:16/9` + `min-height:8rem`, `.fdy-bars` a fixed `9rem`, `.fdy-sparkline` an
  inline-block `8rem × 2.25rem`, with the note to override those rather than the chart root, since
  a root `height` fights `aspect-ratio` instead of setting it.
### Added: guards
- **`browser/chart-scale.mjs`** measures the axis label box and dot diameter at plot widths of
  350 / 696 / 1400 / 2232px and must not vary by more than a pixel, must stay smaller than body
  text, and the `viewBox` must equal the measured plot. A second spec widens a container and asserts
  the repaint. This class of bug is invisible to a source read: `font-size:9px` and `r="2.2"` look
  like correct sizes, and the one thing in the plot that *was* protected,
  `vector-effect:non-scaling-stroke` on the line, is what made the other three look protected too.
  Only a real layout tells them apart.

## [1.50.0] - 2026-08-20
### Fixed
- **A toast raised from inside a modal was painted behind it** (#027). `.fdy-toast-region` carried
  `z-index: 200`, which can never win: `.fdy-modal` is a native `<dialog>` opened with `showModal()`
  and therefore lives in the **top layer**, above the whole z-index universe. An error raised by an
  action taken inside a dialog was dimmed by that dialog's backdrop and mostly hidden under the
  dialog, so the reader saw a confirmation still asking a question they had already answered, and
  no reason why. The region is now `popover="manual"` and `freeday-toast.js` calls `showPopover()`
  as each toast lands (per toast, not once, because the top layer is ordered by when you joined, so a
  dialog opened after the last toast would otherwise sit above it). Guarded: where `showPopover` is
  unavailable or throws, the region stays exactly what it was.
- **A checkbox shrank when its label was long** (#027). `.fdy-check` is an inline-flex row and its
  box declared a width, but a flex item with a width is still shrinkable, so a label that wrapped
  to three lines squeezed the box from 18px to 13px while leaving it 18px tall. A group of five
  rendered three different sizes, none of them square. `flex: none` on `.fdy-check input`,
  `.fdy-radio input`, the `.fdy-switch` track and the standalone `.fdy-checkbox`. All four are
  flex children somewhere in the kit.
### Added: guards
- **`pixelAt(x, y)` in `browser/harness.mjs`** takes a 1×1 `Page.captureScreenshot`, decoded in-process.
  Stacking above a modal cannot be asserted with `elementFromPoint`: a modal dialog makes the rest
  of the document inert, so a hit test outside it returns the dialog whatever the paint order is,
  reporting a working fix as broken. The new guard measures the colour actually composited at the
  toast's centre. It waits for both fade-ins to finish first, since a screenshot taken mid-animation
  returns a blend of the two elements and flakes in both directions.
- **Selection controls are asserted square and equal** across a group whose labels run one to three
  lines, so a box that shrank in both axes cannot pass a width-only comparison. All four controls
  the fix touched are measured, each in the container it actually ships in: the standalone
  `.fdy-checkbox` inside `.fdy-filter__check`, the flex row all three typed adapters render in a
  filter popover and a CFL option list, and the switch track against a switch of its own, since it
  is the one control that is not square. The first version of this guard held the standalone
  checkbox in a plain block, where it cannot shrink at all, so removing `flex: none` from the one
  box every adapter puts on screen left it passing.

## [1.49.0] - 2026-08-20
### Added
- **`FdyTableColumn.labelHidden`** (#026). A column of row CONTROLS, an edit button or a row menu,
  could be named or quiet, not both: `label` renders as bare text in the `<th>`, so a designer who
  does not want a word above a column of icons was left with an empty header, which assistive tech
  announces as nothing. With `labelHidden: true` the label renders inside `.fdy-visually-hidden`:
  the cell looks empty and the column is still named. The label keeps naming the column's filter
  popover and sort button, so it stays meaningful either way.
  Contract and ALL THREE typed adapters: Vue, React and Blazor. Each renders its own header, so
  each spends the flag itself; Blazor takes `LabelHidden` on `FdyTableColumn<TRow>`.
### Added: guards
- **The column contract now has to reach all three adapters** (#026). Vue and React consume
  `table-model.d.ts` and TypeScript keeps them honest, but Blazor RE-DECLARES the column in C#, a
  hand copy and the surface that can fall behind silently. A test asserts every contract property
  exists on Blazor's `FdyTableColumn<TRow>`; coverage, not equality, so it needs no exemption list.
- **A hidden label is clipped, not dropped**, asserted in a real browser for both JS adapters
  (`browser/adapter.mjs`), because the claim is about computed geometry: a span carrying the class
  with no CSS behind it passes any string match and still prints the word.

## [1.48.1] - 2026-08-20
### Fixed
- **A date column sorted correctly and filtered nothing** (#025). `FdyTable`'s client-mode date
  filter read a cell with `dateOnly`, which **sliced** the string, while its date SORT reads the same
  cell with `toTime`, which **parses**. A date column normally renders a formatted date, which is
  what `value` is for, so `"18 Mar 2024"` sliced to `"18 Mar 202"` and compared as text against an
  ISO bound: every row failed, silently. The working sort is what made the broken filter look
  trustworthy.
- **A `Date` cell was read as its UTC day, not the reader's** (#025). `toISOString()` east of
  Greenwich turns local midnight into the previous day, so at UTC+7 filtering from the 18th dropped
  a row dated the 18th.
- Text that is not a date now yields `''` and is EXCLUDED by an active date filter, rather than
  slicing to something that compares as less than every bound and matching everything.
### Added: guards
- Three tests in `test/table-model.test.mjs`, each verified to fail against the old body: a
  formatted `value`, a `Date` cell at a positive UTC offset, and unparseable text. The existing date
  test only ever filtered a column with no accessor holding an already-ISO string, which is the one
  shape neither bug can affect.

## [1.48.0] - 2026-08-20
### Reverted
- **1.47.0's readonly focus ring (#024) is withdrawn.** The report was measured wrong. The control in
  question, a `CflField`'s readonly display input, sits inside `.fdy-input-group`, and
  `.fdy-input-group:focus-within` already carries the border and the 3px ring for the WHOLE control;
  `.fdy-input-group .fdy-input:focus` clears the inner input deliberately so the two do not nest. The
  audit measured the INPUT, found no shadow on it, and concluded there was no focus indicator.
  Measured on the group, focus shows `--color-primary` at full strength: 6.56:1. 1.47.0 therefore
  painted a muted ring INSIDE the blue one, which is a regression rather than a fix.
### Added: guards
- `test/css.test.mjs` pins the arrangement, the group rings and the inner input does not, so the next
  reader finds the answer instead of repeating the conclusion.

## [1.46.0] - 2026-08-19
The docs site catches up with the components, and writing it out as a consumer found a defect in
#016's own contract.
### Fixed
- **`data-fdy-text-*` could not be written the way HTML allows** (#023). The keys in each enhancer's
  `TEXT` table are camelCase, and `textOf` looked up `'data-fdy-text-' + key`, but **HTML lowercases
  attribute names**, so `data-fdy-text-filterText` becomes `...filtertext` while
  `data-fdy-text-filter-text`, the spelling anybody would actually reach for, is a DIFFERENT
  attribute the enhancer never read. It failed silently, which is the only way an override can fail.
  The key is kebab-cased for the lookup now; the run-together spelling still resolves, so markup
  written against 1.39.0 keeps working. Nine enhancers.
  It survived #016's own guard because all seven overrides that guard asserts use **single-word**
  keys, which have no case to lose, so the guard was not wrong but unrepresentative. The spec now
  overrides `filterText`, reached by clicking a column filter open. Mutation-tested.
### Docs
- **`docs/index.html` was nine releases behind.** It stated v1.34.0 and demoed none of what landed
  after it. Brought level with the components, as live demos rather than a feature list, because
  that is what the rest of the page is:
  - **New section, Tabel beku.** `.fdy-table--sticky` / `--sticky-head`, `.fdy-table__freeze` +
    `--fdy-freeze-left`, `.fdy-table-scroll--frozen` + `--fdy-table-frozen-h` (1.35.0, 1.37.0), with
    a rate matrix you can actually scroll on both axes, and the reason the two axes are separate
    modifiers.
  - **New section, Teks enhancer (i18n).** The `data-fdy-text-*` contract (1.39.0), demoed as the
    same data table rendered entirely in English, the demo that found #023.
  - **Badge tone scale** `--tone-1`…`--tone-8` (1.44.0), with the distinction the note drew: semantic
    variants state a judgement, tones distinguish without implying one.
  - **Date picker** now states the days → months → years drill (1.36.0); **Choose-from-list** states
    `multiple` for the typed wrappers, not only the enhancer's `data-fdy-cfl-multiple` (1.42.0).
- Verified in a browser rather than by reading the markup: the i18n demo renders `Showing 1–3 of 5`
  and a `Previous` pager, and the frozen table computes `border-collapse:separate` with
  `position:sticky` cells.

## [1.45.0] - 2026-08-19
Two defects in 1.42.0's multi-select CFL, found by the app that asked for it (#022).
### Fixed
- **The row tick rendered as the browser's checkbox, not the kit's** (#022), in all three adapters.
  They shipped `class="fdy-check"` on a bare `<input>`; that class styles a wrapping `<label>` and
  its `input` DESCENDANT, so on the input itself it applied `inline-flex` and a cursor and nothing
  else, leaving a raw UA control in the middle of a styled dialog. `COMPONENTS.md` already said which class
  a bare input in a table takes: `.fdy-checkbox`. Every behavioural assertion in `browser/cfl-multi`
  passed while it was wrong, because none of them looked at the rendering.
- **`aria-selected` broke `vue-tsc` in consuming apps** (#022). `String(isPicked(row))` widens to
  `string`, and Vue types the attribute as `Booleanish`, so a strict app type-checking the kit's own
  `.vue` source failed on a file it does not own. Now `'true' : 'false'`.
### Added: guards
- `browser/cfl-multi.mjs` asserts the tick's computed `appearance` is `none`, which is the tell that
  the kit painted the box rather than the UA. Mutation-tested.

## [1.44.0] - 2026-08-19
One note from the back-office app (#021).
### Added
- **`--tone-1`…`--tone-8` on `.fdy-badge`** give a status vocabulary larger than the semantic palette.
  `.fdy-avatar--tone-*` and `.fdy-chip--tone-*` already carried the categorical scale; the badge,
  which is the component that actually renders status, did not. The reporting app's document lists
  carry **ten distinct statuses in one column**: Draft, Submitted, Approved, Completed, Settled,
  Closed, Transferred, InDeclaration, Open, Rejected, against five modifiers, so Approved, Closed
  and Completed came out the same green and Draft, InDeclaration and Transferred the same grey.
  Semantics still come first: a state that IS good, bad or waiting takes `--success` / `--danger` /
  `--warning`, and these are for the rest. Same `--tone-*` tokens and the same 18%/50% mix as the
  other two, so the existing contrast test already measures them.
### Added: guards
- `test/css.test.mjs` asserts all eight bind their own token (a gap silently reuses a colour) and
  that the mix stays identical to the avatar's and the chip's, so one contrast test covers the three,
  so a badge that drifted to its own ratio would be gated by a test measuring something else.
  `test/contrast.test.mjs` renamed from "avatar tones" to "categorical tones" to say so.

## [1.43.0] - 2026-08-19
Three crowding reports from one settlement screen (#020). All three measured in
Chromium rather than read off the CSS, since each is a layout outcome invisible in the stylesheet.
### Fixed
- **A control in a table column collapsed** (#020). `.fdy-input` is `width:100%`, which in an
  auto-layout table contributes **no intrinsic width**: the column shrank to its header text and took
  the control with it. A NOTE box measured **36px**, too narrow to read what you typed into it.
  Controls that are direct children of a `td` now keep a `7rem` floor (112px measured). Per-control
  rather than per-column, because the table cannot know which columns hold controls. `width:100%` was
  never wrong; it is only in a table that 100% of nothing is nothing.
- **A stat value wrapped between the currency and the number** (#020). `.fdy-stat__value` is
  `--text-3xl`; `IDR 300,000.00` needs **224px** at that size and `.fdy-stats` tracks are
  `minmax(11rem,1fr)`, so a three-across row at 660px gave it ~205px and it broke onto two lines.
  It now shrinks **only when its own column cannot hold it**: a 205px track renders 22.7px on one
  line, a 420px track still renders exactly 31px. Shrinking the token instead would have taken 31px
  from every consumer to fix a column that was 19px short. Scoped to a stat inside `.fdy-stats`,
  where the width comes from the grid track: `container-type:inline-size` on a standalone
  `.fdy-stat` would stop it sizing to its own content, and the unconditional rule stays as the
  fallback where `@container` is missing.
- **`.fdy-filelist` claimed space above itself and none below** (#020), so the "Add files" button
  every upload UI puts after it sat flush against the last row, a measured **0px**. Symmetric now,
  with `:last-child` dropping the bottom margin so nothing pays for room it does not need.
### Added: guards
- `browser/crowding.mjs` measures all three. The stat case asserts **both** directions: one line
  when narrow, still exactly `31px` when wide, because a fix that quietly shrank every dashboard
  would pass a "does it wrap?" test.

## [1.42.0] - 2026-08-19
One note from the back-office app (#019), and a string the #009 guard could not see.
### Added
- **`multiple` on the typed `FdyCfl`** (Vue · React · Blazor). The enhancer has offered
  `data-fdy-cfl-multiple` since it shipped and `COMPONENTS.md` documented it; all three wrappers were
  single-valued **at the type level**, so there was nothing to widen from the outside. An app that
  started on the enhancer and later adopted the wrapper silently lost a capability, which is the
  actual defect, more than the missing feature. The settlement screen that reported it gathers six or
  eight approved claims onto one document and was doing six open→search→click cycles.
  Rows tick instead of committing, the footer counts them, and **Confirm** commits the set. Vue and
  React widen their model to `Row[] | null`; Blazor takes `Values` / `ValuesChanged` instead, because
  a nullable union is not a C# shape. New strings: `selectedText` (`{n} selected`), `confirmText`,
  `hintText`, the last one making the single-mode footer overridable too, which it never was.
### Notes on the shape of the fix
- **The ticks are component state, not the model.** Closing without Confirm has to leave the caller's
  value exactly as it was, so the dialog seeds its ticks from the bound value on every open. Binding
  them straight to the model would make Cancel a lie.
- **The field states `{n} selected`.** `display()` takes ONE row: naming one of six would be wrong and
  naming all six does not fit a 22rem control.
- **Blazor gained a modal footer**, which it never had, while Vue and React both commit from one.
- The tick checkbox is `aria-hidden` and inert. `.fdy-cfl__check input` is already
  `pointer-events:none` in the kit's CSS, so the row owns the click and a handler on the box would
  have been unreachable code; `aria-selected` on the row is what carries the state.
### Fixed
- **`FdyCfl`'s second retry button said `Coba lagi`** (Vue · React). The error state inside the
  results branch had a hard-coded Indonesian literal while the button two states above it correctly
  read `retryText ?? 'Try again'`, so the component both had the prop and ignored it. #009's guard
  missed it because **neither `coba` nor `lagi` is in its word list**, which is #015's lesson landing
  a third time: a word list is a floor, not a ceiling. Both now read `retryText`.
### Added: guards
- **The multi flow is driven by real clicks, in both adapters** (#019). `browser/cfl-multi.mjs`
  asserts that a click ticks rather than commits, that the dialog stays open, that `aria-selected`
  and the footer count follow, that a second click unticks, that Confirm hands back an **array** in
  order, and that closing without Confirm discards the ticks *and* does not remember them on re-open.
  Vue and React run the same script, so a divergence between the two fails here instead of in an app.
  A typecheck cannot tell you whether a mode ever renders. Mutation-tested: committing
  `picked[0]` instead of the array fails it by name.

## [1.41.0] - 2026-08-19
One note from the account app (#018), the first raised from that repo.
### Fixed
- **`.fdy-input-group` rendered 1px shorter than every control beside it** (#018). The group
  declares a `1.5px` border and its inner input subtracted `3px` to compensate, so the border box
  should land on `--control-h`. **At `devicePixelRatio: 1` the engine resolves each 1.5px border to
  1px**, the compensation over-subtracts, and a search field beside a button measured 39px against
  40px. At dpr 2 the halves survive and the arithmetic is right, which is why it shipped: it is
  invisible on a retina display and visible on every 1× monitor.
  The group now states `height: var(--control-h)` (it is already `border-box`) and the input
  `height: auto; align-self: stretch`. The group is `align-items: stretch` already, so the input and
  the addons fill whatever the border leaves, at any border width, any rounding, and under
  `data-density="compact"` without a second `calc` to keep in step. The defect was not the number;
  it was compensating in one rule for a value declared in another.
### Added: guards
- **Control heights are measured in a real browser** (#018). No stylesheet assertion could have
  caught this: the CSS reads as correct arithmetic, and the value it is correct about is one the
  engine rounds. `browser/control-heights.mjs` measures `.fdy-input-group` against `.fdy-btn`,
  `.fdy-input` and `.fdy-combo` with `getBoundingClientRect`, at both densities. Written **failing
  first** against 1.40.0, it reproduced 39 vs 40 before the fix landed.
- The note's own sweep is recorded: `calc(var(--control-h)` has five uses in `src/`, and the four in
  `button.css` step a control deliberately by a spacing token. This was the last compensation of its
  kind.

## [1.40.0] - 2026-08-19
One note from the back-office app (#017).
### Fixed
- **A picker inside a `.fdy-field` now fills it.** `.fdy-field`, `.fdy-combo` and
  `.fdy-input-group` all cap at 22rem; `.fdy-datepicker` capped at 14rem and `.fdy-timepicker`
  at 11rem. In a two-column form grid that left a **224px** date box beside a **319px** combo,
  measured rather than eyeballed, and the row read as ragged with no fix available to the consuming
  app, because the cap sits on the component. `.fdy-field > .fdy-datepicker` / `> .fdy-timepicker`
  / `> .fdy-daterange` drop the cap; a picker standing on its own keeps its narrower width, which
  is right for a short value.

### Added: guards
- **The enhancer string contract is asserted in a real browser** (#016). 1.39.0 moved every
  user-facing string in **nine** enhancers into a `TEXT` table read through `textOf()`, and only
  **one of the nine**, upload, had any browser coverage at all. The node guard proves the
  literals *sit* in the table; it reads the source as text and cannot prove the wiring *runs*, so a
  `zone` out of scope or a `getAttribute` on a non-element would have thrown at init with all 51
  node tests still green. `browser/text-override.mjs` initialises table, stepper, mask, carousel,
  cascade, form and toast on real markup and asserts **both halves**: the documented Indonesian
  default still renders, and `data-fdy-text-*` wins. The default is a contract too: an enhancer
  that quietly turned English would be a breaking change wearing a bugfix's clothes.
  Mutation-tested: making `textOf()` ignore the attribute fails it by name and value.

## [1.39.0] - 2026-08-19
The sweep #013 §2 filed and #015 restated: the vanilla enhancers' strings are reachable now.
### Added
- **Every enhancer string is overridable with `data-fdy-text-<key>`** (#016). The defaults stay
  Indonesian, which is documented and deliberate for the raw path, and changing it would break
  every app that adopted it, but they were also *unreachable*, and that is the half that was
  wrong. A Blazor app meets these enhancers through `FreedayBlazor.initAll`, which runs every one
  of them, while COMPONENTS.md promises Blazor is English throughout; both promises can only hold
  if the default stays and the string can be changed. Each enhancer now keeps its strings in one
  `TEXT` table read through `textOf()`. `{n}`, `{from}`, `{to}`, `{total}`, `{name}`, `{max}` and
  `{label}` are substituted where the string supports them. Validation messages take the same shape
  on the `<form>`, narrower than the per-field `data-fdy-msg-<alias>` that still wins;
  `Freeday.toast()` takes `closeLabel`.
- **34 strings across 9 files**, not the 19 across 7 a word-list scan had counted: `carousel`
  (`Slide {n}`), `cascade` (`Kembali satu tingkat`), `mask` (`Tampilkan kata sandi`), `stepper`
  (`Selesai` / `Lanjut`) and four upload status strings were all invisible to it. #015 had just
  finished making this point about `\bcari\b` and `pencarian`; the recount was found by scanning
  by SINK: what lands in a `textContent`, an `aria-label`, a `title` or a `placeholder`, which
  cannot be fooled by an affix.
### Fixed
- **Blazor's `FdyCascade` rendered Indonesian** (#016). `Label` and `Placeholder` were `string?`
  with no default, so an app that did not set them emitted `data-label=""` and the enhancer fell
  back to `Pilih` / `Pilih…`. Vue and React have defaulted to `Select` / `Select…` since #015:
  same drift as #009 and #015, third time, and the parameter existing is what made it invisible.
  They are non-nullable with English defaults now, and `BackLabel` / `SubmenuLabel` reach the two
  strings the enhancer builds itself, which had no route from .NET at all.
- **`Freeday.toast()` from Blazor labelled its close button `Tutup`.** `FreedayBlazor.toast` now
  defaults `closeLabel` to `Close`, in the bridge rather than the enhancer, so a hand-written page still
  gets the documented Indonesian.
### Added: guards
- **An enhancer string is overridable, not hard-coded** (#016). `npm test` asserts that a literal
  reaching a `textContent`, `aria-label`, `title` or `placeholder` lives in that file's `TEXT`
  table. Scoped by SINK rather than by a word list, deliberately: a second word list would have the
  same hole one affix over, and this one is also blind to no language. Mutation-tested: putting
  `'Tutup'` back into the toast fails it by file and line.

## [1.38.0] - 2026-08-19
One note from the back-office app (#015).
### Fixed
- **`FdyCfl`'s trigger said `"Buka pencarian"`** (Vue · React), the accessible name of the button
  that opens the picker, and so the first thing a screen-reader user meets on every
  choose-from-list. #009 replaced twelve strings around it and missed this one. It takes an
  `openLabel` prop defaulting to `'Open search'` now. Blazor was not Indonesian but was using
  `SearchPlaceholder` as that button's `aria-label`, a placeholder doing a label's job, and now
  takes the same `OpenLabel`, so all four stacks name the control identically.
- **`FdyCascade`'s up-one-level button said `"Kembali satu tingkat"`** (Vue · React), new
  `backLabel`, default `'Back one level'`.
### Changed
- **The language guard now lists derived forms, not just roots.** `\bcari\b` cannot match
  *pen·cari·an*, and `kembali` was never listed. Indonesian derives by affix, so a whole-word list
  misses most of the UI vocabulary. Widening it is what surfaced the `FdyCascade` string nobody had
  reported.

### Fixed: the test suite
- **`rules()` read only the last line of a selector**, so a rule written across several lines was
  reported under a fragment of its own name and every guard in `test/css.test.mjs` was blind to it
  (#014). A guard that matches nothing PASSES, which is the worst way for a test to fail: it
  surfaced only because the first draft of the filter-bar rule happened to be wrapped. The helper
  now strips comments from the whole source first (a comment quoting CSS carries braces, and those
  would split a rule in half) and reads the selector whole. Asserted directly rather than left to
  the CSS staying one-rule-per-line: that is a convention, and this is the thing that would quietly
  stop enforcing it. Mutation-tested: restoring the last-line read fails the new test by name.

## [1.37.0] - 2026-08-19
One note from the back-office app (#014).
### Added
- **`.fdy-table__freeze` + `--fdy-freeze-left`** freeze **any number** of columns, not just the
  first. 1.35.0 froze `tbody th` at a hard-coded `left:0`, which suits a rate matrix's single row
  header and cannot express a wide table with two identity columns: they all landed on 0 and
  stacked. Mark every cell of a frozen column and give that column its offset; the offsets belong
  to the caller because they are sums of *rendered* widths, which CSS cannot compute.
  `.fdy-table__freeze--edge` marks where the frozen block ends.
- **A bare control in a `.fdy-filterbar` gets `--control-h`.** The bar aligns `flex-end` so
  labelled fields line up on their inputs; a `.fdy-check` / `.fdy-switch` / `.fdy-radio` / lone
  `.fdy-btn` has no label row, so flex-end left it sitting below the input's centre line. Now its
  box ends where an input's box ends and the control centres on that line.
### Changed
- **BREAKING (from 1.35.0): the header freeze moved to `.fdy-table--sticky-head`.** Freezing a row
  needs a vertical scrollport; a table that only freezes columns scrolls with the **page**, where
  `top:0` sticks the header under the viewport edge, over the consuming app's own top bar.
  `.fdy-table--sticky` is now the enabler (separate borders) and each axis is asked for
  explicitly. `tbody th` no longer freezes implicitly; use `.fdy-table__freeze`. 1.35.0 and 1.36.0
  are unpublished, so no released version carried the old contract.

## [1.36.0] - 2026-08-19
One note from the back-office app (#013).
### Added
- **A year grid in the calendar** (vanilla · Vue · React · Blazor). 1.32.0's month grid killed
  one-click-per-month and left one-click-per-year behind it: the month grid's arrows step a year
  each, so 2026 → 1998 was **28 clicks**. The title now drills twice, days → months → years, with
  the arrows following the level shown, and picking a year drops to that year's months. Every level
  above the day grid stays **navigation**: nothing is committed until a day is picked. Year pages
  are aligned (2016–2027, 2028–2039) rather than centred on the year in view, so the pages tile
  instead of sliding over each other. New classes `.fdy-cal__grid--years` / `.fdy-cal__year`; new
  aria-label props `chooseYearLabel`, `prevYearsLabel`, `nextYearsLabel`.
### Changed
- **The month grid's title now drills UP to years rather than back down to days.** Getting back to
  days is what picking a month already does. Nothing in the kit's own tests or in a consuming app's
  helpers clicked the title from the month grid, so this is not expected to be breaking.
### Fixed
- **`freeday-datepicker.js` spoke Indonesian to the user.** Its placeholder and every nav
  `aria-label` were Indonesian, and because `FdyDatepicker.razor` delegates to the vanilla
  enhancer, **every Blazor app inherited them**, while #009's language guard, which scans
  `adapters/` only, passed. The datepicker is English now. The rest of `src/` is NOT audited: see
  improvement note #013 §2, which lists the enhancers still affected.

## [1.35.0] - 2026-08-19
One note from the back-office app (#012).
### Added
- **`.fdy-table--sticky` + `.fdy-table-scroll--frozen`** freeze a table on one axis or both, for
  a grid read against two axes at once (a rate matrix, a timetable). This is a kit class rather
  than four lines in an app because `position:sticky` on its own produces a **visibly broken**
  table: `.fdy-table` collapses its borders, a collapsed border is painted by the table rather than
  by either cell, and so a frozen cell scrolls out from under its own rule, and the frozen column
  arrives with nothing separating it from the data. The modifier separates the borders and puts
  each one back on the cell that sticks. `<thead>` freezes at the top, `<th scope="row">` at the
  left, the first header cell is the corner, and the row header paints the **body** surface so a
  hovered row stays one band across the freeze line. `.fdy-table-scroll--frozen` is the scrollport
  the freeze resolves against (the base `.fdy-table-scroll` scrolls one axis, so `top:0` never
  engages); size it with `--fdy-table-frozen-h`, default `30rem`.

## [1.34.0] - 2026-08-19
One note from the back-office app (#008), and the second half of #005 it
finally makes answerable.
### Added
- **`pageSizes` on `FdyTable`** (Vue · React · Blazor) and `data-fdy-table-page-size` for the
  enhancer. The footer stated the range and moved the page and stopped there, with no control for **how
  many rows a page holds**, which is the first thing anybody changes on a ninety-row list. The three
  numbers are one object: the component already receives `index`, `size` and `total`, rendered two
  of them, and left the third to the caller, so the caller withheld the whole footer with
  `pager={false}` and rebuilt all three to add the one. Give it `pageSizes` and it grows the control
  between the range and the pager. Server mode reports the pick through the existing
  `update:page` / `onPageChange` / `PageChanged`, carrying a new `size`; client mode applies it
  itself (so it works with nothing wired) and also emits `update:pageSize` / `onPageSizeChange` /
  `PageSizeChanged` for a caller that wants to persist it.
- **`FdyTableFooter`** (Vue · React · Blazor) is the footer as a component of its own. This is the
  half of #005 that `pager={false}` could only get out of the way: a **responsive** list renders one
  page of rows twice, a `.fdy-datatable` at `lg` and a `.fdy-list` below it, and a footer that lives
  inside the table lives inside the half a phone hides. Those screens took the footer over and
  re-implemented it. Now they render the kit's, once, outside both. `FdyTable` uses the same
  component internally, so there is one footer in the kit and not two that drift.
- **`pageIndexForSize(pageIndex, oldSize, newSize)`** in the shared table model. Resizing the page
  has two obvious answers and both are wrong: back to page 1 throws away the reader's place, and
  keeping the same index can land past the end (page 5 of 5 at twenty rows is page 2 of 2 at fifty).
  Anchoring on the first visible row always resolves, and it is what the reader expects: the row
  they were looking at is still on screen.
### Notes on the shape of the fix
- **A footer with a size control stays visible on a single page.** The old rule withheld the whole
  band whenever `totalPages === 1`, which would have made "100 rows" on a ninety-row list a one-way
  door: the control that got you there disappears with the pager. Visibility is now "there is a
  pager **or** there is a size control", and it lives in `FdyTableFooter`: one decision, four
  stacks.
- **No wrapper element.** `.fdy-table-footer__size` takes `margin-left:auto`, so the size control and
  the pager travel together on the right while the range stays left. The footer's DOM is byte-
  identical for every table that does not offer one.
- **`.fdy-combo`, not a native `<select>`.** The first cut of this shipped a native one, reasoning
  that three one-word options do not need a custom listbox. They do: an OS menu is unthemeable, and
  on macOS it drops a dark grey panel into a light page, which is the reason `FdyCombo` exists, and
  its own source header says so. Caught by a consuming app in a screenshot within the hour, before
  the release reached npm. The raw path still accepts either: the enhancer listens for `change` *and*
  for the `fdy-change` a `.fdy-combo` emits.
### Added: guards
- `pageIndexForSize` is unit-tested at the boundaries (first page, both directions, same-size no-op,
  a negative index, a zero size).
- The control is measured in a real browser, on two tables sharing one page state, **driven by real
  clicks on the popup** rather than a synthetic `change`: the server-mode pick must reach the caller
  **with the right index** (page 3 of five-row pages → page 2 of ten), and the client-mode table,
  deliberately wired to nothing, must still grow to 25 rows, because a control that only reports is
  a control that lies. Opening the popup is the half that would have caught the native `<select>`.
### Fixed
- **The typed `FdyCfl` dialog was Indonesian end to end, in every stack but Blazor** (#009).
  COMPONENTS.md promises the Vue/React/Blazor components are English throughout, which is the line an
  English app adopts the wrappers on, and the CFL broke it in **twelve strings** (`Pilih data`,
  `Tutup`, `Cari…`, `Memuat…`, `Coba lagi`, `Tidak ada hasil.`, `Hasil pencarian`, `Muat lebih
  banyak`, `Klik baris untuk memilih`) with **not one prop reaching any of them**. Blazor already had
  the whole set as English-defaulted parameters, so Vue and React now take the same props with the
  same defaults: a parity gap closing, not a translation being chosen. `FdyCascade` (`Pilih` /
  `Pilih…`) and `FdyAutocomplete` (`Tak ada hasil.`) get English defaults too; both were already
  overridable. The enhancers keep their Indonesian: documented, deliberate, a separate decision
  (NEXT-UP #6).

- **A guard for each.** The paragraph margins are checked against the classes the DOCS show on a
  `<p>`, so a new one is covered by documenting it, the step nobody skips. The grid ordering is
  asserted as an ORDER, because a specificity bug is invisible in either rule and only their sequence
  shows it. Both mutation-tested.
- **A guard for it.** `npm test` scans every string literal in `adapters/{vue,react,blazor}` for
  twenty unambiguous Indonesian words. One of the twelve was found by looking at a screen; the other
  eleven by the sweep that one prompted; reading finds the instance, only a mechanical check finds
  the class. Matched by word rather than by a list of components, so a new adapter is covered the day
  it lands.

- **`.fdy-eyebrow` and `.fdy-cfl__empty` never cleared the UA's `<p>` margin** (#010). Every other
  class the kit documents on a paragraph sets `margin:0`; these two did not, so a browser's 1em
  landed as spacing nobody wrote: 12px above the eyebrow and 12px below it. A consuming app reported
  it as two complaints ("the gap from the category to the top bar is too big" and "the gap between
  the title and the record value is too loose"); they were one missing declaration, and it made the
  top of every page 44px against 32px at the sides.
- **The footer's rows control was 4px taller than every other control** (#010). It carried
  `height:2.25rem` to match the pager links beside it, which made the one combobox in a compact app
  disagree with every input and combo on the page. A pager link is a nav button; the thing a
  combobox has to agree with is the form controls, so the height goes back to `--control-h`.
- **`.fdy-list__title` did not set its own type** (#010). The class carries weight, colour and
  truncation but inherited font-size and family, so on the `<span>` the docs show it is 16px body
  text and on an `<h3>`, a legitimate element for a row that names a record, where the UA's 1.17em and
  base.css's display-font rule made it 18.7px Sora. A phone row's name then shouted over its meta,
  and a long one wrapped to two lines instead of ellipsising. A class that names a role owns the type
  for that role.
- **Seven more title classes let the element decide their type** (#011). The fix above was written
  for one class; asserting it as an invariant found the rest. `.fdy-alert__title`,
  `.fdy-dropzone__title` and `.fdy-toast__title` stated no `font-size` and no `margin`;
  `.fdy-state__title`, `.fdy-cal__title`, `.fdy-app__brand-title` and `.fdy-app__brand-subtitle`
  stated no `margin`. On the elements the docs show, all eight rendered correctly and always had,
  a `<span>` brings no margin and no size of its own. On a heading, which is the honest markup for
  an empty state's title or a row that names a record, the UA supplied `1.17em`, `bold` and `1em 0`
  and the kit's type scale simply did not apply. `font-size:inherit` is the fix where the class had
  no size of its own: it is what the documented span already did, and on a heading it declines the
  UA's `em` instead of inheriting it. **No rendering changes for markup that follows the docs.**
### Added: guards
- **A title class must render the same whatever element carries it** (#011). `npm test` asserts
  `margin`, `font-size` and `font-weight` on every `.fdy-*title` rule that sets type and is not a
  flex/grid box. This is #010's guard with the right invariant: that one checks the classes the docs
  show on a `<p>`, so it could only ever see the documented element, and the kit does not own that
  choice, because heading level is the consuming app's semantics. Scoped to title roles deliberately:
  asserted over every class that sets type it fails 53 times on `.fdy-btn--sm`, `.fdy-avatar--xs`
  and friends, and a guard that loud is one somebody silences. It found the eighth class after the
  fix list had been written by eye. Mutation-tested.
- **The month grid rendered seven months across** (#010). `.fdy-cal__grid--months` sets three
  columns and `.fdy-cal__grid` sets seven; both sit on the same element and weigh the same, so
  source order decides, and the modifier was declared *before* the base it modifies, with a comment
  directly above it describing the 3×4 layout it was failing to produce. Moved after. Neither rule is
  wrong on its own, which is why reading them found nothing.

### Fixed: the kit's own suite
- `browser/fixtures/theme-subtree.html` had no explicit theme on `<html>`, so its "light app" probe
  fell to `prefers-color-scheme`. On a machine in dark mode both probes read the dark ink and the
  test failed claiming `data-theme` had gone back to being root-scoped. Pinned; the subtree
  behaviour under test is unchanged.

## [1.33.0] - 2026-08-18
Three notes from the back-office app, four findings, all four executed.
### Added
- **`pager={false}` on `FdyTable`** (Vue · React · Blazor). Server mode rendered its own footer
  unconditionally: `hasPager` was `pageSize > 0 && totalPages > 1` with no way in, so a responsive
  list: a table at `lg`, `.fdy-list` below it, one pager serving both so the views cannot disagree,
  showed the kit's footer *and* the app's, stacked, on every list with more than one page. The only
  workaround was `display:none` on `.fdy-table-footer`, an app reaching into a component's internals.
  Client mode already had its hatch (`pageIndex`); this gives server mode one, and in server mode it
  is the honest shape, since the app owns the page there anyway, it was simply being handed a second
  control.
- **`usePopover` is exported from the Vue adapter.** Every kit dropdown uses it to escape an
  ancestor's overflow clip (`.fdy-card` is `overflow:hidden`, so a panel inside one is cut at the
  card's edge), and a consuming app that had to build a control the kit does not ship had to
  re-implement it: ~70 lines, from the kit's own description, that will not improve when the kit's
  positioning does. *Correction to the report: React has exported it all along; only Vue was missing
  it. Blazor has no composable layer; its panels go through the JS bridge.*
- **Quiet destructive buttons.** `--danger` was the solid treatment and nothing else, so
  `fdy-btn--ghost fdy-btn--danger`, which every reader parses as "quiet destructive", rendered a
  second SOLID button. That is a hierarchy defect: the base class is already the one primary per
  screen, and a solid Delete beside Save is a second primary in all but name.
  `.fdy-menu__item--danger` has always modelled the quiet form; it now reaches `.fdy-btn`.
### Fixed
- **`.fdy-eyebrow` and `.fdy-nav__grouplabel` spend a text ink.** Both set type in
  `--color-text-subtle`, which is gated at 3.0 *by design* (placeholders, separators, decorative
  glyphs) and measures 4.41:1, so axe reports it as a serious `color-contrast` failure. Identical to
  `.fdy-stat__label` in 1.30.0, one release earlier: same ink, same 4.41, same argument.
  The nav group label is the one the report did not know about; the sweep it asked for found it,
  and that rule was *already* brightening to `--color-text-muted` on hover, which is the CSS
  admitting its resting state was too faint.
### Notes on the shape of the fix
- The report proposed scoping the solid danger with `:not(.fdy-btn--ghost):not(.fdy-btn--text)`.
  Shipped without it: the pairing rules are more specific and come later, so they already win,
  the `:not()` would be a second mechanism expressing the same intent, and the mutation run proved
  it changed nothing.
- **A regression written and caught inside this change:** Vue casts an omitted Boolean prop to
  `false`, not `undefined`, so `props.pager !== false` withheld the footer from every table that
  never mentions `pager`. The existing controlled-`pageIndex` guard failed within seconds. `pager`
  now goes through `withDefaults`, the same trap `FdyModal`'s `dismissible` hit in v1.18.0.
### Added: guards
- **The prose-ink invariant** note 007 asked for: any rule that sets a `font-size` *and* spends
  `--color-text-subtle` is typesetting prose in an ink gated for decoration, and fails. Matched by
  shape, not by a list of names, so the third instance cannot arrive the way the second did. Two
  documented exemptions carry their reason.
- `pager={false}` is measured in a real browser with two tables sharing one server page state: the
  footer must be **absent from the DOM**, not hidden (a visually hidden pager is still a tab stop
  and still announced), and the other table's pager must still work.
- Quiet destructive is measured as a rendered `background-image`, the same reason the `aria-pressed`
  fills are: a gradient is a background-*image*, so the CSS reads fine either way and only the engine
  shows which treatment won.

## [1.32.1] - 2026-08-18
Docs only. Asked by a consumer: *"if I upgrade, will the agent in my project know what it gained?"*
The answer was no, and two reasons why.
### Fixed
- **`docs/agent-onboarding.md` never mentioned the changelog.** It is the file a consuming agent
  reads first, and it listed everything in the package except the one file that says what changed
  between the version the project had and the one it now has. It now points at
  `node_modules/@cahyo-dimas/freeday/CHANGELOG.md` explicitly, plus a short *reach for this instead
  of hand-rolling that* table covering the last nine releases, the additions most likely to replace
  something an app already worked around.
- **Three classes existed only in shorthand** in `COMPONENTS.md`: `.fdy-label--required`,
  `.fdy-cal__month` and `.fdy-cal__grid--months` were written as `(+--required)` and `__month`, so
  the full name appeared **zero** times and a grep for the class found nothing. The drift guard
  cannot see this either: it verifies fully-written names and skips shorthand by design, so a class
  introduced only in shorthand is invisible to both the reader and the test.

## [1.32.0] - 2026-08-18
Improvement note 004, both halves: a calendar you could not steer, and a check mark that talked.
### Added
- **The calendar title is a control.** It was a `<div>`, the only thing naming the month, and not
  clickable, so the only pointer route to another month was one click per month: August 2026 to
  March 2022 is **53 clicks**. `Shift`+`PageUp` already jumped a year (APG, correct) but had no
  affordance whatsoever; the reporting repo's own Playwright helper clicked "previous month"
  **twenty-four times** and shipped, which is the strongest possible evidence that nobody finds a
  shortcut nothing mentions.
  Pressing the title now drills to a 12-cell month grid where the arrows step **years**. Same
  journey: **7 clicks**. Picking a month is navigation, not selection, so the day grid comes back with
  the roving cell clamped into the new month and nothing is committed until a day is chosen.
  Shipped in the vanilla enhancer, Vue and React; `FdyDateRange` composes the picker in both
  adapters and the Blazor `FdyDatepicker` wraps the enhancer, so all of them inherit it.
  New classes: `.fdy-cal__grid--months`, `.fdy-cal__month`. The month grid mirrors the day grid's
  keyboard contract (arrows ±1/±3, Home/End, PageUp/PageDown a year, Enter/Space to choose), and
  `COMPONENTS.md` now states the `Shift`+`PageUp` shortcut it never mentioned.
### Fixed
- **A combo option's accessible name no longer changes when it is selected.** The tick lived inside
  `role="option"` as text, so the selected option announced `✓August` while every other announced
  `August`: the state was read twice, once as `aria-selected` and once as decoration, and
  `getByRole('option', { name: 'August' })` stopped matching the one option that was selected. The
  glyph is now painted by CSS with alt text (`content:"✓" / ""`), the same technique
  `.fdy-label--required` uses. The conditional disappears from all four stacks, and the vanilla
  enhancer's `optionLabel` loses the sibling-walk it needed to skip a glyph.
### Notes on the shape of the fix
- **A bug written and caught inside this change:** swapping the calendar head with `v-if`/`v-else`
  destroys the very button the user just pressed, focus falls to `<body>`, and the panel's own
  `focusout` handler closes it mid-navigation. The head is now one element set whose labels and
  handlers switch, and `focusout` ignores a **null** `relatedTarget`, so focus lost because an element
  was removed is not focus leaving the control, and a pointer that really lands outside is handled
  by the mousedown path.
- The report's `aria-hidden` suggestion would also have worked; CSS alt text was chosen because it
  removes the conditional from four implementations instead of adding an attribute to each.
### Added: guards
- `browser/harness.mjs` gains **`axName(selector)`**, the accessible name as the *engine* computes
  it (CDP `Accessibility.getPartialAXTree`). This mattered immediately: the first version of the
  name invariant read `textContent`, which never contains CSS generated content, so it passed with
  the tick back in the accessibility tree. With `axName`, that mutation reports `"✓ Badge"`.
- Real-click drill specs for the vanilla enhancer, Vue and React: the title is a `<button>`, drilling
  shows 12 months and moves focus into the grid, the arrows step years, and picking a month commits
  nothing.

## [1.31.0] - 2026-08-18
Improvement note 002: density was a one-way door.
### Added
- **`[data-density="comfortable"]` is now a real rule.** The kit shipped only the `compact` block,
  and its own comment promised per-subtree density, true in one direction only. These are
  inheriting custom properties, so once `<html>` is compact *every* subtree is compact and a
  `comfortable` wrapper matched nothing at all. An app that is dense overall (a back office where
  most screens are data grids) could not opt its shared chrome back out: measured against a sibling
  product, the logo sat 12px from the edge instead of 16 and the avatar 12 instead of 20: four
  pixels in two places, from `--space-4` and `--control-h`, which reads as sloppiness rather than as
  a token. The workaround, restating the five defaults on a local class, is exactly the copy that
  goes stale when the kit retunes a step.
  Note the kit's own README has been telling people to write `data-density="comfortable"` on `<html>`
  since long before a rule existed for it, harmless there because it matched the defaults by
  accident, and broken the moment anyone needed it on a wrapper.
### Notes on the shape of the fix
- The five values are **derived from the tokens' own defaults** at build time, not written out a
  second time. Same key set by construction, so a token that gains a `$compact` value automatically
  gains its way back out, and a retuned default can never leave the two blocks disagreeing. The
  report's hand-written block was correct in all five values; this only removes the chance for it
  to stop being correct.
### Added: guards
- `test/build.test.mjs` asserts the two density blocks cover the *same* tokens, that every
  comfortable value equals the `:root` default, and that none of them equals its compact counterpart
  (a block that resets nothing is as green as one that works).
- `browser/theme.mjs` measures it in a real engine: a compact root, a `comfortable` island that
  returns to a 40px control and `--space-4: 1rem`, and a `compact` island nested back inside that,
  because the point of the rule is the box that comes out, not the declaration going in.

## [1.30.0] - 2026-08-18
Note 008 (adopting 1.29.0) plus a direct design report: *"the input border looks too dark next to the
card and button-group borders."*
### Fixed
- **The dark theme's contrast has not actually been tested since v1.21.0.** `contrast.test.mjs` looked
  for `:root[data-theme="dark"]`; un-rooting the theme selectors in 1.21.0 changed the emitted
  selector to `[data-theme="dark"]`, so the regex matched nothing, `dark` fell back to the **light**
  values, and every `WCAG contrast, DARK` assertion re-tested the light theme under a dark label,
  54 declarations ignored, all green. Fixed, and the scope now has a guard of its own: a dark scope
  that parses to nothing, or that resolves to the light surface, fails loudly. *No latent dark-theme
  failures were hiding behind it; the theme passes on its own merits.*
- **`--color-control-border` retuned** to a new ramp step `--slate-450` (`#798295`). It was
  `--slate-500`, the same ink as `--color-text-subtle`: a control **boundary** carrying text-level
  contrast (4.69:1 on surface where WCAG 1.4.11 asks 3:1), which is what makes a form look heavier
  than the cards around it. Now ≈3.9/3.6/3.4 across the three light surfaces. The same step
  *strengthens* the dark theme, which was sitting at **3.02:1** on `surface-3`, 0.02 above the
  floor, and unguarded because of the bug above; it is now 3.66:1.
- **`.fdy-stat__label` uses `--color-text-muted`.** It spent `--color-text-subtle`, which is gated at
  3.0 *on purpose* (placeholders, dividers, decorative glyphs) and measures 4.41:1 on `surface-2`,
  under AA for text, on the only thing naming the number above it. Reported in 006 §6 and still
  carried by the app at 1.29.0.
### Added
- **`.fdy-btn--stretch` now works in a `.fdy-list__row`** (note 008 §1). The pattern existed for
  "one card, one primary action, one escape hatch" and had no equivalent for the same sentence with
  *row* in it, so an app rendering both grid and list from one component had to hand-roll the row half.
  The row anchors the overlay itself, opt-in through `:has(.fdy-btn--stretch)` so a plain row is
  untouched and nothing an app pinned inside one starts resolving against a new containing block.
  Measured before the fix: **every** row's overlay covered the whole list and the last one in the DOM
  won, so a click on row one opened row two, under row one's name.
### Notes on the shape of the fix
- **Note 008 §2 is not reproducible** and no code shipped for it. With a positive control to prove
  the measurement works (pointing at the card body *does* put the stretched target in `:hover`),
  pointing at the escape hatch leaves it at rest: the hover chain is `HTML > BODY > card > footer >
  hatch`, and the stretched button is a sibling, not an ancestor. The `pointer-events:none` rule the
  report carries fixes something the kit's own composition does not do.
- The report's contrast figures (4.41 / 4.69) were re-derived from the 1.29 ramp and are exact.
### Added: guards
- `contrast.test.mjs`: the control border is now asserted on **all three** surfaces (`surface-3` was
  missing, and it is the worst case that pinned the dark theme to the floor) and at **3.25**, not
  3.0, and a boundary that clears the floor by 0.02 has no headroom, and the margin is what catches a
  revert to the old ink.
- `css.test.mjs`: a stat label must spend a *text* ink, and a list row hosting a stretched target
  must anchor it; both are class↔token pairings that every token-level assertion passes straight
  through.
- `browser/card-stretch.mjs`: the list case, asserting **row one** (the point that hides the bug is
  row two, which passes even when the overlay belongs to another row).

## [1.29.0] - 2026-08-18
Improvement note 001 from a second consuming app (a 40-screen back office). Eight findings; six
executed, one already documented, one left as an owner decision.
### Added
- **`clearable` on `FdyCfl`** (Vue · React · Blazor). The value type already said `Row | null`, but
  the emit was `Row` only, so a choose-from-list could be **set and never unset**, which breaks every
  *optional* foreign key (a device with no project, an expense with no workflow, a top-level record
  with no parent). A user who picked the wrong row had to reload the form. The clear control is a
  second `.fdy-input-group__btn`, emits `null`, returns focus to the trigger, and never touches the
  dialog.
- **`.fdy-label--required`** paints the marker through `::after` with **CSS alt text**
  (`content:"*" / ""`), so the glyph appears and the accessibility tree gets nothing. The control
  already carries `required`; a `<span>` an app has to remember to mark `aria-hidden` can be
  forgotten, this cannot.
- **`.fdy-icon`** is a `1em` square, `flex:none` box for the icons the kit deliberately does not
  ship. Every icon slot it *does* ship (`.fdy-btn__icon`, `.fdy-nav__icon`, `.fdy-state__icon`)
  already assumed something sensible inside; a standalone icon had no contract.
- **`.fdy-text-success` · `.fdy-text-warning` · `.fdy-text-danger`**: the kit had three
  *de-emphasis* text roles and no *state* role, so a consequential sentence ("Amount changed from X
  to Y", "No approver assigned") had to fall back to `.fdy-text-caption`, which de-emphasises
  exactly the line that should stand out. A badge is wrong (prose, not a status) and an alert is
  wrong (a block, not one line in a row).
### Fixed
- **`.fdy-menu__item:focus-visible` gets a real ring.** It marked focus with the same fill as
  `:hover`, and `freeday-menu.js` moves real DOM focus, so arrowing through a menu was invisible,
  and hover and focus were identical to everyone else. `.fdy-nav__item`, in the same kit, has always
  done it correctly. Reported by two different apps before it was fixed.
- **A grouped `<fieldset>` now has its spacing.** `fieldset.fdy-field` already reset the UA border,
  but the **rendered legend is laid out outside the flex flow**, so `gap` never reached it,
  measured 0px between legend and first control. One declaration on the reset the kit already
  ships, not a new block; `COMPONENTS.md` documents the compose (`.fdy-field` on the fieldset,
  `.fdy-label` on the legend), which is what was actually missing.
### Notes on the shape of the fix
- **§7 (an Indonesian `aria-label`) is not what it looked like.** The report assumed the rest of the
  kit's output is English; it is not. *Every* user-visible string the vanilla enhancers write is
  Indonesian (`Sebelumnya`, `Berikutnya`, `Berisi teks`, `Reset`, `Tutup`, `Menampilkan …`,
  `Bulan berikutnya`, `Format tidak valid.`). Translating one would **create** the mixed interface
  the note objects to. The real choice, an override hook or switching the defaults and breaking
  every Indonesian consumer, is recorded in `NEXT-UP.md` #6 with its trigger; `COMPONENTS.md` now
  states the caveat in full and points English apps at the typed wrappers.
- **§8 needed no code**, only the line it asked for: the filter button and its dialog share an
  accessible name on purpose, so a test suite wants `getByRole`, not `getByLabel`.
- Two traps found by measuring rather than reading: `.fdy-icon` as a bare inline element **ignored
  `width` entirely** (it does not apply to non-replaced inline boxes) and rendered 936px wide until
  it got a `display`; and stacking two colour roles (`.fdy-help.fdy-text-warning`) silently loses to
  whichever rule the bundle happens to emit later. That is documented, and the docs page no longer does it.
### Added: guards
- Adapter specs for `clearable` in both Vue and React (real clicks: emits `null`, empties the field,
  the control disappears with the value it cleared, focus lands on the trigger, dialog stays shut).
- CSS gate: menu focus must render as more than the hover fill; the required marker must keep its
  alt text; `.fdy-icon` must keep a display that accepts a width; the state roles must spend the
  exact inks the contrast gate proves readable, and that last one closes the seam between the two test
  files, where a class could drift to a weaker token while every token assertion stayed green.
- `contrast.test.mjs` now also asserts the state inks on **plain** surfaces, not just over their own
  `-soft` fills.

## [1.28.0] - 2026-08-18
Improvement note 007, written while fixing a workspace picker whose cards showed a pointer cursor
and swallowed every click.
### Added
- **`.fdy-btn--stretch`** is the pattern for **one card, one primary action, one escape hatch**, which
  the kit had no shape for: `--button` is a card that *is* one control, `--interactive` a card that
  merely *has* one, and a card with two actions can be neither (interactive content nested in a
  `<button>` is invalid HTML). The primary control keeps its real `<button>`/`<a>` semantics and
  spreads its hit area over the card with a pseudo-element.
  This is shipped rather than documented because it **cannot be hand-rolled on a `.fdy-btn`**: the
  button nudges itself with a transform on `:hover`/`:active`, a transformed element becomes the
  containing block for its own absolutely positioned descendants, and the overlay therefore
  re-anchors from the card to the button's own box mid-gesture. `mousedown` lands on the button,
  `mouseup` somewhere else, and the browser fires `click` on their common ancestor, so the button never
  gets one. The symptom is identical to the bug being fixed.
  The report found this on `--text`/`--ghost`, which break on press. The kit's **base** rule is
  `.fdy-btn:hover{transform:translateY(-1px)}`, so the default and `--danger` fills break one step
  earlier, on hover: neutralising only `:active`, the obvious half-fix, still leaks.
- **Escape hatches are raised automatically.** Every focusable element in a card holding a stretched
  target sits above the overlay without markup or CSS from the consumer, because forgetting a
  `z-index` here fails silently: the control looks and hovers exactly as before and simply never
  receives the click.
### Fixed
- `--interactive` is now documented as **presentational**: the only affordance in the kit whose
  correctness lives outside it. The CSS cannot know whether a handler exists, so the modifier without
  a control and a control without the modifier both fail silently. It now points at the shape that
  makes the promise true.
### Notes on the shape of the fix
- **Raising the escape hatch must not outweigh the app.** The first version declared
  `position:relative` at normal specificity and *measurably* dragged an absolutely positioned corner
  dismiss button back into the flow, a control the app had pinned itself, moved by the kit, with no
  error. `z-index` still wins, but the `position` it needs is now a zero-specificity `:where()`
  default that any app rule beats. The two rules must stay split; the gate asserts it.
- **Cards only.** The overlay anchors to the nearest *positioned* ancestor. `.fdy-list__row` is not
  positioned (`.fdy-list` is), so a stretched target in a list row would cover the whole list,
  documented, with `.fdy-list__row--button` as the answer for clickable rows.
### Added: guards
- `browser/card-stretch.mjs` drives real presses: the target receives clicks from anywhere on the
  card, the click is dispatched **on the button** rather than on a common ancestor, the secondary
  action and an inline link keep their own clicks, and an app-pinned control keeps its own
  `position`. A synthetic `.click()` never enters `:active` and passes against the broken CSS, which
  is why this spec is worth its weight.
- `test/css.test.mjs` guards all of it at the CI gate. Mutation-checked against six defects,
  including both of the ones written during this change.

## [1.27.0] - 2026-08-14
Improvement note #44, found while building a settings screen whose only numeric field looked like it
belonged to a different application.
### Fixed
- **`.fdy-input[type="number"]` no longer shows the user agent's spin buttons.** They are OS widgets
  in OS colours that no theme reaches, so on a dark surface they read as a light-grey artefact glued
  to an otherwise themed field, the one unthemed control on a page where everything else is themed
  to the last pixel. Both halves ship, because they cover different engines: `appearance: textfield`
  (Firefox) and `::-webkit-outer/inner-spin-button { appearance: none }` (Blink/WebKit).
### Added
- **`[data-fdy-number]` + `freeday-number.js`** put the increment affordance back on the kit's terms,
  since hiding the native buttons removes it. **Not a new block:** it is an `.fdy-input-group` with
  two `__btn`s, so it inherits the shared border, `:focus-within` ring and `:has()` error promotion
  that already existed. The reported `.fdy-number` block would have duplicated all of it.
  - **No custom event.** Stepping dispatches native bubbling `input` + `change` on the input, so
    `v-model` / `onChange` / `@bind` work with no adapter and no new API, because the input stays the source
    of truth. That is also why this needs no typed wrapper in any of the four stacks.
  - `min`/`max`/`step` live on the input and the buttons never redo the arithmetic (`stepUp()`/
    `stepDown()` clamp for free). They go `disabled` at a bound, on a `disabled`/`readonly` field,
    and when `step="any"`, which has no defined increment and makes `stepUp()` throw, so a stepper
    cannot honestly express it.
  - A `MutationObserver` watches `disabled`/`readonly`/`min`/`max`/`step`: a framework changes those
    without firing an event, and a button that still looks enabled while doing nothing is the exact
    lie this state machine exists to prevent. (First observer in the kit; the alternative was a
    button whose appearance silently drifts from its behaviour.)
  - The buttons are **not tab stops** (`tabindex="-1"`): the input is already focusable and ↑/↓
    already step it, so two extra stops per field cost every keyboard user and buy nothing. They keep
    an `aria-label`, and `type="button"` so they cannot submit their form.
- `.fdy-input-group__btn` gains a **leading-position** rule (divider on the correct side when the
  button comes first) and a **`:disabled`** state: dim + `not-allowed`, with `:hover` withdrawn,
  because a disabled button still matches `:hover`.
- `COMPONENTS.md` now answers **which `type` `.fdy-input` covers**, which is the question that would
  have prevented this note: every text-like type themes identically, and the two that keep a native
  widget are named with what to do about each.
### Notes on the shape of the fix
- **`type="search"` deliberately left alone.** Its WebKit clear (×) button is unthemed too, and it
  is on the kit's own docs pages, 10 of them, but it is the only way to empty the field. Stripping
  it removes function, not chrome; the number arrows only removed a mouse-only increment that ↑/↓
  still provides. `type="date"`/`time` likewise keep their picker indicator; the kit ships its own
  datepicker/timepicker and the docs now say to use those instead.
- **Why this was never caught:** `type="number"` appears **zero** times across `docs/index.html`,
  `docs/reference-screen.html` and `examples/` (against `search` ×10, `text` ×12, `date` ×4). The kit
  never used the input it shipped. The docs page now carries a real number field, in the input-group
  section where it belongs.
### Added: guards
- `test/css.test.mjs` asserts both engine halves survive (each is invisible in review and each brings
  the artefact back on one engine only), and states in-file why `search`/`date` are excluded.
- `browser/number.mjs` drives real clicks and a real Tab: stepping fires native `input` + `change`,
  bounds disable the right button, a disabled button changes nothing, `readonly` and `step="any"`
  are inert without throwing, and Tab skips the buttons. Mutation-checked against five defects.
- `browser/harness.mjs` gains `pressKey`, since tab order only moves for a trusted key, so the claim is
  measured rather than read off an attribute.

## [1.26.0] - 2026-08-14
Improvement note #43, found while chasing a "the upload is stuck" report on a 626 KB PDF: the
transfer took about a second, the server then spent nearly a minute reading the document.
### Added
- **`row.waiting(label)`** is the state between `setProgress` and `done`: the bytes are gone, the
  server has not answered. The row's only long-running state was named after the *transfer*, so it
  kept saying "Mengunggah…" for the whole minute of server-side work, and `setProgress(100)` made it
  worse, because a full bar that then sits still is the most convincing "hung" signal a UI can
  produce. There was no way out within the row's API: `done()` claims success, `fail()` claims an
  error, `ready()` walks backwards. Consumers were rendering a second status line outside the row and
  leaving the row to contradict it.
  The bar goes **indeterminate** and drops `aria-valuenow`, and a progressbar with no value is exactly
  what ARIA calls indeterminate, which is the contract `COMPONENTS.md` already stated for
  `.fdy-progress`. The label is the consumer's, because only they know what the server is doing
  (`Membaca PDF…`, `Memindai…`); it falls back to `Menunggu server…`.
- `COMPONENTS.md` gains the state in the row table plus the sentence that would have saved the
  round-trip: **if your request outlives the transfer, drive `waiting()`**.
### Notes on the shape of the fix
- The report's patch would have shipped the symptom it set out to remove. It put the modifier on the
  **bar** (`.fdy-progress--indeterminate` styles `.fdy-progress__bar`, so it belongs on the
  container, so on the bar it matches nothing) and then set an inline `width:100%`, which beats the
  modifier's own width anyway. Both mistakes render a full, frozen bar. The note also hedged that
  `.fdy-progress--indeterminate` might not exist; it has all along.
- **Leaving the state needs more care than entering it.** `.fdy-progress__bar` is a plain block div:
  with no width it fills its track. So `uploading()`/`setProgress()` restore an explicit width when
  they clear the modifier, or a retried row paints a *full* bar while meaning 0%. `done()`, `fail()`
  and `ready()` need no counterpart, since they drop the progress element outright, modifier and all
  (contrary to the note, which expected a line in each).
- **No `.fdy-file--waiting` class.** `uploading` has none either; only `--success`/`--error` do,
  because they carry colour. A documented class with no rule is markup that looks like it does
  something.
- Under `prefers-reduced-motion: reduce` the kit's indeterminate treatment is a dimmed **full** bar
  (no animation left to carry the meaning), pre-existing behaviour for every indeterminate progress,
  not introduced here. For those users the honest signal is the label, not the bar.
### Added: guards
- `browser/upload-states.mjs` gains a third spec, measuring what the **engine renders** rather than
  what the source declares: both ways to get this wrong are invisible in a code read. Mutation-checked
  against five defects, including the report's own two: modifier-on-bar, inline `width:100%`, no
  width restored on return, `aria-valuenow` kept, and label ignored.

## [1.25.0] - 2026-08-13
Improvement note #42, found while adopting 1.24.0, the other half of the same integration.
### Fixed
- **`fdy-upload-remove` now fires on the dropzone**, the same element as `fdy-upload-add`. It was
  dispatched on the *row*, which lives in the file list, and the kit's own markup contract puts that
  list as a **sibling** of the dropzone, so the event never bubbled through the zone. A consumer
  following the documentation got `add` and never got `remove`: no error, right event name, right
  element, and the other event on that element working. Their state kept a file the user had already
  taken away.
  The kit's own header comment was the source of the mistake: it said both events are emitted "on the
  dropzone" while the code dispatched one of them somewhere else. It now states the target for each,
  and why (a row in a sibling list can never reach the zone). `COMPONENTS.md` says it once beside the
  row state table, with the removal listener in the worked example.
### Notes on the shape of the fix
- The report proposed dispatching on **both** the row and the zone, for backward compatibility. Not
  taken, and the guard proves why: when the file list is **nested inside** the dropzone, which
  `data-filelist` permits, the row already bubbles through the zone, so a second dispatch makes a
  plain zone listener fire **twice** per removal. Firing on both also leaves the pair asymmetric (one
  `add`, two `remove`s for anyone delegating on a common ancestor), which is the same class of silent
  bug this note is about. One canonical target is the honest fix.
- Dispatching on the zone also fixes the **listless** case from 1.24.0: a row that was never attached
  to the document bubbles to nothing at all, so its × was previously unobservable.
- *Migration:* a consumer that worked around the old behaviour by listening on the file list must
  move that listener to the dropzone. That position was never documented; it was the bug.
### Added: guards
- `browser/upload-states.mjs` gains a second spec: removal fires on the dropzone **exactly once**, in
  both layouts (list as sibling, list nested inside the zone), and delegation on a shared ancestor
  sees no duplicates. Mutation-checked against *both* rejected designs: reverting to the row target
  fails it, and so does the report's dispatch-on-both.

## [1.24.0] - 2026-08-13
Improvement note #41: the upload row had no "chosen, not yet sent" state, so every consumer-driven
integration showed a transfer that had not started.
### Fixed
- **A dropped file now rests until the consumer starts the transfer.** `handleFiles` called
  `row.uploading()` unconditionally, and *before* dispatching `fdy-upload-add`, so a consumer could
  not pre-empt it. Between the drop and the app's own submit button (which may be a minute, while the
  user fills in the rest of the form) the row claimed to be uploading, with a progress bar that never
  moved. A user watching that reasonably concludes the upload has hung and reports a bug against a
  transfer that was never started. The state machine was missing its start state: `done()` claims
  success, `fail()` claims an error, and `uploading()` was where it already was.
  The demo path is unchanged: with `data-fdy-upload-simulate` the kit *is* performing a transfer, so
  showing one stays correct. That attribute already marks the only place the old default was right,
  which is why this changes the default rather than adding an opt-in: making correct integrations opt
  in to correctness is backwards.
- **`fdy-upload-add` no longer depends on rendering a row.** The guard was `if (!list || !fileList)
  return;`, so a dropzone with no file list lost the event that tells the app a file arrived,
  "bring your own row" silently cost you the notification. Rendering and announcing are now separate:
  no list means no row is attached, and the event still fires with a working `detail.row`.
  Deliberately **no new attribute** for this. The reporter proposed `data-rows="off"`; `list` is used
  in exactly two places, so decoupling covers the same case without growing the API surface, and no
  page can be relying on "no event".
### Added
- **`row.ready()`** is the rest state, and the way back to it (a failed attempt the user will retry).
  It reuses the existing `dropProgress()`, so the bar is removed exactly as `done()`/`fail()` do it.
### Docs
- **`COMPONENTS.md` documents the row state machine at all.** `uploading()` / `setProgress()` /
  `done()` / `fail()` had **zero** mentions anywhere in the shipped docs, so a consumer holding
  `detail.row` had no supported way to know they existed, which is a fair part of why the old default
  went unquestioned. The section now carries the state table, a worked example, the
  bring-your-own-row position, and `data-fdy-upload-simulate` marked demo-only.
  Two corrections to the report while transcribing it: the function is `handleFiles` (not `addFiles`)
  and the attribute is `data-fdy-upload-simulate` (not `data-simulate`), and the latter matters, since
  documenting the wrong name would have consumers set an attribute that does nothing.
### Added: guards
- **`browser/upload-states.mjs`** drops a real `File` and asserts the rest state shows no progress
  bar, that `uploading()` → `setProgress()` → `done()` still chains, that the simulate path is
  untouched, and that a listless dropzone still dispatches. Mutation-checked on both halves.
  The fixture wraps the listless dropzone in its own container **on purpose**: with no
  `data-filelist` the enhancer falls back to `parentNode.querySelector('.fdy-filelist')`, so a bare
  dropzone sharing a parent with another list adopts it; the first version of this guard was
  testing nothing, and the mutation run is what exposed that.

## [1.23.0] - 2026-08-13
Consumption round 6 (`improvement-notes/006`). The reporter filed two of the three as **their own**
bugs rather than the kit's, and they were right about the code, but in both cases the kit had a way
to make the mistake impossible and had not taken it. Those are the two most valuable findings here.
### Fixed
- **`initAll(ctx)` now enhances `ctx` itself, not just its descendants.** `querySelectorAll` never
  matches its own root, so a framework ref placed **on** the widget, `<div ref="menu" data-fdy-menu>`,
  which is the ordinary shape when a component's root element *is* the widget, meant the one element
  that needed enhancing was the only one that could not be found. It failed with **no error, no
  warning, and a UI that looked finished**: the markup rendered and simply never opened. Measured
  before the fix: `data-fdy-menu-ready` stayed `null` and `aria-expanded` stayed `"false"` while
  `initAll` was present and callable the whole time; `initAll(parent)` worked. One `matches()` line
  per selector, in **all 21 enhancers** (`drawer` and `cfl` needed their inline trigger callbacks
  hoisted first). Init was already idempotent via each widget's `-ready` flag, so a root that is also
  matched by the descendant query costs nothing. `useFreeday` (Vue/React) and `FreedayBlazor.initAll`
  delegate to these, so they inherit the fix with no change of their own.
- **The stepper connector no longer draws through the markers when `__btn` is omitted.** The lift now
  lives on `.fdy-step__marker`, the part that must always exist, instead of only on
  `.fdy-step__btn`. The connector is `position:absolute; z-index:0`, and a positioned box paints
  *after* in-flow inline content in the same stacking context, so a marker that was merely inline got
  painted over: not for lack of a z-index, but for lack of being positioned at all. An
  indicator-only stepper (no navigation, so no button) is a reasonable thing to write and it produced
  a visible defect in shipped UI. Measured: hit-testing the marker's centre returned the connector's
  own `.fdy-step` before, the marker after. `__btn` keeps its z-index for the navigable case.
### Added
- **`.fdy-avatar--xs`** (1.5rem, `--text-xs`): an avatar inside a control had nothing to reach for.
  `.fdy-btn--sm` is `calc(var(--control-h) - var(--space-2))` = **2rem**, exactly `--avatar--sm`'s
  size, so the monogram filled a small button edge to edge and the ghost border crossed the circle
  (measured: trigger 32px tall, avatar 32×32). 1.5rem inside 2rem leaves the ~4px the kit's other
  controls give their icons. The report suggested `--text-2xs`; that token does not exist, so `--text-xs`
  is the smallest the kit has, and inventing a type step for one avatar size is not worth it.
### Added: guards
- **`browser/root-init.mjs`** mounts a widget *after* load, initialises it through its own root, and
  drives a **real click** to prove it opens; repeated for a second enhancer so the fix reads as the
  shared pattern rather than a one-off. Mutation-checked on both. Being marked `-ready` is explicitly
  not accepted as passing: an early version of this check reported success against markup the enhancer
  had actually bailed on.
### Docs
- `COMPONENTS.md`: `initAll(root)` documents that the root may be the widget itself; the stepper
  section states that `__btn` is **optional** and shows the read-only indicator markup (the parts list
  never said which parts were optional); avatar gains its size table with the in-control guidance.
- Both `useFreeday` docstrings now show the ref-on-the-widget shape alongside the wrapping one.

## [1.22.0] - 2026-08-12
Two bodies of work. **(a)** three more findings from consumption round 5, where the report grew §5-§7
after 1.21.0 was cut; **(b)** a **routing** failure found in the same adopted project, which had been
built on raw markup + enhancers inside a framework that has typed wrappers because nothing in the
package ever told it otherwise. (b) was prepared as 1.21.1 and folded in here rather than shipped as
a separate patch minutes earlier.
### Added: from consumption round 5 (§5, §6)
- **`.fdy-nav--horizontal`** lays the same navigation links out as a **row**, for a top-nav
  application that puts its primary nav in `.fdy-appbar` / `.fdy-app__topbar` and has no sidebar.
  Deliberately a modifier, not a new block: the item, its states and `aria-current="page"` are
  unchanged. On `.fdy-appbar--primary` the links go on-colour automatically (full on-colour ink in
  every state; the current page is carried by the background wash plus the semibold weight the base
  rule already applies, so no dimmed variant trades away the bar's guaranteed contrast).
  Reported as "there is no horizontal navigation component": `.fdy-nav` was the sidebar's vertical
  menu and `.fdy-appbar` had `__brand`/`__spacer`/`__actions` but nothing to put *links* in, so a
  top-nav app had a component for the bar and none for what the bar is mostly made of.
- **`.fdy-tabs__tab` also honours `aria-current="page"`**, so the tab *look* legitimately serves
  **routed** sub-navigation (`/settings/profile` · `/settings/billing`) built from real links. A link
  cannot be `aria-selected`, which is invalid ARIA on an anchor, so the app that borrowed the class
  had to restate the active style for a second attribute. Keep `role="tab"` + `freeday-tabs.js` for
  **in-page** tabs, where the roving-tabindex / one-panel-per-tab contract is real.
- **Pressed state for toggle buttons:** `aria-pressed="true"` now styles a soft primary fill + strong
  ink on `--ghost`/`--text`, an inverted-gradient sunken look on the solid button, and the same
  treatment in the danger hue. No new class or markup contract, since `aria-pressed` is already the
  correct attribute, and it is what turns `.fdy-btn-group` from a joined row into a **complete**
  segmented control. Previously "which one am I on" was left to each app to hand-tint, which is a
  colour decision the kit should own.
  *Found while building it:* one shared `.fdy-btn[aria-pressed="true"]` rule **cannot** work. A
  gradient is a background-**image**, so the `background` shorthand resets `background-color` to
  transparent, so at equal specificity the later rule won and the ghost segment lost its fill entirely.
  Each fill variant now defines its own pressed look. The CSS read correctly in the file; only a real
  engine showed it, which is why the new guard lives in `browser/`.
### Fixed: from consumption round 5 (§7)
- **Hard rule 1 in `COMPONENTS.md` now records its one exception.** The rule says a modifier is
  always written beside its block class, but `.fdy-input-group__addon--icon` is standalone by design
  Adding the base `__addon` gives a search glyph the grey fill and divider of a `Rp` / `%` prefix.
  An agent following the rule literally produced the wrong control; one following the CSS comment
  broke the stated rule. The exception is now written down, and it is the only one.
### Fixed: the package now routes by stack
- **The paste-block in `docs/agent-onboarding.md` never mentioned the adapters.** That block is the
  only text that lands in a consuming project's agent instructions, so it is the only text an agent
  re-reads on every task, and it opened with "a CSS kit + enhancers, **not a component framework**",
  which actively steers a Vue/React project away from the typed components. It now opens with a
  **step 0 routing table** (Vue → `/vue` · React → `/react` · Blazor → RCL · everything else → raw
  markup), names the ten wrapped components, and states the failure mode: the raw path renders
  correctly the first time and then silently stops hydrating.
- **`COMPONENTS.md` flags the wrapper at each of the ten sections**, so the choice is visible at the
  point of use rather than only on an onboarding page read once, with each component's *real*
  binding (`v-model` / `value`+`onChange` / `@bind-Value` for the six value-bound ones; `open`+`close`
  for modal and drawer; data props for chart; `columns`+`rows`+events for table). Hard rule 7 states
  it up front.
- **Both READMEs lead with the routing table**, above the first import block. Previously the first
  runnable snippet was the vanilla one and the adapter table sat ~130 lines below it.
- **`docs/getting-started.md`** core concept 2 ("the enhancer is the source of truth") is now scoped
  to the raw path, and notes that Vue/React re-implement the ten natively while Blazor wraps the
  enhancer over interop.
### Notes
- Root cause was structural, not editorial: at **v1.18.0** `docs/getting-started.md`, the only
  per-stack router the kit had, was **not in `files`**, so `npm i` delivered a README whose
  "Starting a project? per stack" link pointed at a path that does not exist inside `node_modules`.
  `adapters/` *was* shipped, so the wrappers sat in the install, unused, with nothing pointing at
  them. v1.20.0 started shipping the docs; this release makes them route.

## [1.21.0] - 2026-08-12
Fifth round of real-app consumption feedback, written while that app adopted 1.20.0. Two findings,
and a **withdrawal**: the reporter retracted 1.20's rejected §A themselves after isolating the real
mechanism, which turned out to be a genuine kit bug hiding behind it. Both halves of that rejection
reproduce here, so the rejection stands and the withdrawal is recorded rather than re-litigated.
### Fixed
- **Hidden labels could scroll the whole page.** `.fdy-visually-hidden` is `position:absolute`, and
  `clip` hides *painting*, not *layout*. With no positioned ancestor its containing block is the
  document, and `overflow` clips only what is contained inside the overflow box, so a hidden label in
  a horizontally scrolling table (the kit's own recommended way to name an icon button) parks at its
  static position and drags the document sideways. Measured in Chrome: **1351px** of phantom page
  scroll from 11 spans in one table; `overflow-x:hidden` on the scroller, the shell, `body` and `html`
  each changed it by **0px**; removing the spans took it to 0. Every clipping/scrolling container that
  holds consumer markup now declares `position:relative`: `.fdy-table-scroll`, `.fdy-table-wrap`,
  `.fdy-list`, `.fdy-card`, `.fdy-tabs__list`, `.fdy-carousel__viewport`, `.fdy-accordion`, each
  measured to take its own case to 0 with the scroller still scrolling internally. The rest are
  already inside something the kit positions (`<dialog>`, the sticky sidebar, a fixed popover) and are
  listed with that reason in the new test.
  **`.fdy-accordion` is the one to note:** it was contained only by its panel's reveal *animation*
  (a transform makes a containing block), and that animation sits behind
  `prefers-reduced-motion: no-preference`, so the bug was reachable **only** by readers who asked for
  reduced motion. Measured with the animation off: 2906px → 0.
  *Possible migration:* if you absolutely positioned something inside a card, list or table scroller
  and relied on it escaping, it now anchors to that container. Anchoring is the reason for the change.
- **`--button` rows and cards ignored `:disabled`.** `.fdy-list__row--button` adopts the UA button box
  but not its disabled state, so a row disabled mid-flight kept its hover tint and pointer cursor, a
  control answering the pointer while refusing input. `:disabled` and `[aria-disabled="true"]` now dim
  it and withdraw hover, for `.fdy-list__row--button`, `.fdy-list__row--interactive`,
  `.fdy-card--button` and `.fdy-card--interactive`. The report suggested `cursor:default`; the kit uses
  `opacity:.5` + `cursor:not-allowed` on every other disabled control, and consistency wins.
### Changed
- **`data-theme` is no longer root-scoped**, the same move density made in 1.20.0, and for the same
  reason. The two *explicit* selectors are now bare `[data-theme="dark"]` / `[data-theme="light"]`, so
  a `<section data-theme="dark">` inverts that region and **every component inside it follows**,
  card surfaces, inputs, and text roles like `.fdy-title-page` that set `color: var(--color-text)`
  explicitly and therefore never saw a consumer's hand-rolled override. A dark brand panel beside a
  light sign-in form is an ordinary layout; it should not cost a re-colouring pass. Setting the
  attribute on `<html>` is unchanged, and a `[data-theme="light"]` island nested inside a dark region
  wins in turn.
  **The system default stays root-scoped, deliberately.** The report asked for "the two generated
  selectors", but there are three. Un-rooting `@media (prefers-color-scheme: dark) { :root:not(...) }`
  would make it match every element that does not itself carry `data-theme="light"`, including the
  *children* of a light island, dragging them back to dark. Measured: with the un-rooted variant that
  island renders light ink on a light surface; root-scoped, it stays correct.
### Added: guards
- **`test/css.test.mjs`** holds the containment invariant, CI-gated: a rule that declares `overflow` must
  also be positioned, or be listed with the ancestor that already contains it. Single-line truncation
  (`text-overflow:ellipsis` on a label) is excluded by shape, not by name, so new truncating labels
  don't accumulate in an allowlist. A new clipping container fails the test until someone decides
  which case it is.
- **`browser/layout.mjs`** reproduces the same bug end-to-end in real Chrome (`npm run test:browser`): ten
  hidden labels in a wide table, asserting the page cannot scroll horizontally *and* that the scroller
  still scrolls. A static test cannot see this failure; only a layout engine can. Both guards
  mutation-checked: reverting any single `position:relative` fails them.
- **`browser/state.mjs`** covers pressed toggles and nav orientation in a real engine: the pressed ghost
  segment must keep a flat background-colour (the mutation that reproduces the shorthand bug fails
  it), the solid toggle must read as inset, `--horizontal` must actually be a row with the current
  link marked, on-colour nav ink must stay on-colour in both states, and a routed tab must take its
  underline from `aria-current`. Mutation-checked against all three fixes.
- **`browser/theme.mjs`** covers subtree theming end-to-end: a `.fdy-title-page` and a `.fdy-card` inside
  `<section data-theme="dark">` take the dark tokens, a nested light island goes back, and
  `data-theme` on `<html>` still themes everything. `test/build.test.mjs` guards the selector shape
  (not root-scoped, media block still is, and the block order the cascade depends on); this guards the
  behaviour that shape exists for. Mutation-checked: re-rooting the selectors fails it.
### Notes
- Not adopted from the report, deliberately: `.fdy-datatable`, `.fdy-modal__body`, `.fdy-drawer__body`
  were listed as needing the same fix. Measured: they do not escape, because `<dialog>` is `position:fixed`
  and is already their containing block, and the datatable's own scrolling child now carries it. They
  are in the test's allowlist with that reason instead of carrying a declaration that does nothing.

## [1.20.0] - 2026-08-12
Two bodies of work in one release (1.19.0 was prepared but never committed, tagged or published, so
it is folded in here rather than left as a phantom version):
**(a)** make the kit consumable by an **AI coding agent** in a new or migrating project, and clean the
repo to production level; **(b)** act on the fourth round of real-app consumption feedback: five
confirmed gaps, one rejected premise, and one documentation bug of our own that chasing it exposed.
### Added: from consumption round 4
- **`.fdy-list` / `.fdy-list__row`, the flat row container** (`src/components/list.css`). One bordered
  surface, `--color-border-muted` hairline dividers, **no shadow**; `--interactive` for hover, and
  `--button` for when the row *is* the control (UA box reset without losing the list surface), plus
  `__main` / `__title` / `__meta` / `__aside` internals. `USAGE.md` §3 has always said list rows should
  be flat, but the only container the kit shipped was `.fdy-card`, which carries `--shadow-lift`, a
  real 34px lift, so a responsive table that becomes a list below `md` had to choose between ten
  floating cards or a hand-built box that needs a colour and escapes the token system.
- **`FdyTable`: controlled client-side page index.** `pageIndex` + `update:pageIndex` (Vue) /
  `pageIndex` + `onPageIndexChange` (React) / `PageIndex` + `PageIndexChanged` (Blazor). The table
  still filters/sorts/paginates; only *which page* moves to the parent. This is what makes the
  `process` event from 1.18 pay off on a **responsive** screen: the pager renders inside
  `.fdy-datatable`, so a screen that hides the table below `md` loses it, and in client mode the index
  was a private ref with no prop, no event and no `goTo`. The two available options were "lose
  pagination on mobile" or "own the page index in server mode", where `process` hands back exactly the
  array you passed in. One index can now also span several tables, which is what a grouped list needs.
  Reported after a real rebuild where `process` deleted, by measurement, zero lines.
- **`breakpoints.nav` (721)** in `tokens/breakpoints.mjs` + its type. `.fdy-app` switches the sidebar
  between off-canvas drawer and static column at 721px, a number that was in `app-shell.css` and
  nowhere else, so every consumer of the shell hand-mirrored it. Getting it wrong is not cosmetic:
  aligning to `md` (960) leaves 721–959px with a static sidebar that the script still treats as an
  overlay, so opening the nav makes the page `inert` around a user with no way back out. A new test
  asserts `nav` equals the CSS's `min-width` and that the `max-width` query is `nav - 1`, so the two
  cannot drift.
- **Blazor `FdyTable` gained `Process`** (+ the `FdyTableProcess<TRow>` record); 1.18 added the
  `process` event to Vue and React only, which left Blazor unable to drive a card list from the
  processed set at all.
- **Browser guards for the controlled page index**, Vue and React, in `browser/adapter.mjs`: a table
  whose pager lives *outside* the component, asserting both directions (parent → rows, and internal
  pager → parent event). Mutation-checked: reverting the component to its private index fails them.
### Changed: from consumption round 4
- **`data-density="compact"` is no longer root-scoped.** The generated selector was
  `:root[data-density="compact"]`; it is now a bare `[data-density="compact"]`. These are inheriting
  custom properties, so density can be set on a route wrapper or a single section, which is how it is
  actually decided (per screen), not on `<html>` for the whole app. Setting it on the root still works
  identically. A build test now asserts the selector is not root-scoped.
### Fixed: from consumption round 4
- **`USAGE.md` §3 misdescribed the kit's own elevation scale.** Our bug, found while checking the
  report. It prescribed `--shadow-1` for "a card" and `--shadow-4` for "modal / drawer", but `.fdy-card`
  uses `--shadow-lift` (≈6× heavier than `--shadow-1`) and `.fdy-modal` uses `--shadow-lift-hover`;
  `--shadow-1` is what the *data containers* use. §3 now carries the real component→token map, names
  the two shadow families, and points rows at `.fdy-list`. Exactly the drift the repo's own invariant
  warns about: docs restating a scale the components don't follow.
- **`.fdy-toolbar` vs `.fdy-filterbar` is now documented.** `.fdy-toolbar` is `align-items:center`
  (right for bare controls); a `.fdy-field` with a *visible* label sits half a label-height low in it.
  Labelled fields belong in `.fdy-filterbar` (`align-items:flex-end`, which is why 1.11.2 had to
  arbitrate the composed case). The difference existed but was written down nowhere, so the wrong
  choice was only visible once rendered. Documented in `USAGE.md` §7 and `COMPONENTS.md`; no CSS
  changed, so no existing screen shifts.
### Notes: one report item rejected
- **"`.fdy-page-section` and `.fdy-table-scroll` do not compose" does not reproduce, and the proposed
  `min-width:0` fix is a no-op.** Measured on `docs/reference-screen.html` (the same
  section → datatable → scroller chain) with the table forced to 1400px in a 688px column: page
  overflow **0px**, the datatable held its column, the scroller scrolled internally, and adding
  `min-width:0` changed nothing. Two mechanisms explain it: `.fdy-page-section` is flex **column**, so
  `min-width:auto` (a main-axis rule) cannot cause horizontal growth; and `.fdy-table-scroll` has
  `overflow-x:auto`, which gives it an automatic minimum size of **0**, so no ancestor flex can stretch
  it. The kit also already sets `min-width:0` at the one row-flex boundary it owns
  (`.fdy-app__content`). The 129px overflow the reporter measured is real but originates in their own
  wrapper chain; to locate it, walk the datatable's ancestors at the failing width and find the first
  with `scrollWidth > clientWidth`. Third round in a row where a proposed fix would have changed
  nothing: the premise gets verified before the patch, every time.
### Added
- **`COMPONENTS.md`, the complete public class surface in one flat file.** Every component with its
  block/element/modifier classes, a minimal markup skeleton, its enhancer hook and its a11y contract,
  plus the full enhancer table (markup hook → script → global → events). The gap it closes: 425
  `.fdy-*` classes exist in `src/components/`, but only ~33 appeared as literal strings anywhere in
  the shipped docs; the rest lived in a 2,552-line HTML page and in the CSS source, neither of which
  an agent (or a hurried human) reads.
- **`docs/agent-onboarding.md`** is the entry point for an agent working in a *consuming* project: a
  paste-ready block for that project's `CLAUDE.md`/`AGENTS.md`, what ships in the package and which
  question each file answers, the order to build a new screen in, a **migration mapping table**
  (Bootstrap / MudBlazor / utility-class conventions → Freeday) with a safe conversion order, and a
  pre-completion verification checklist.
- **`docs/reference-screen.html`** is one complete business screen assembled the intended way:
  `.fdy-app` → `.fdy-page` → `.fdy-page__header` → `.fdy-stats` → sections holding a chart and a
  full data table, plus a native-`<dialog>` modal, theme/density toggles and the shell's nav-toggle
  wiring. v1.18.0 shipped the composition primitives but nothing demonstrated them end-to-end.
- **`test/docs.test.mjs`, the drift guard for the agent-facing docs.** Every fully-written `.fdy-*`
  class named in `COMPONENTS.md`, `USAGE.md`, `docs/agent-onboarding.md` and
  `docs/reference-screen.html` must exist in the kit (CSS selectors ∪ classes the enhancers
  query/set), and every stylesheet in `src/components/` must be represented in `COMPONENTS.md`. An
  API doc that names a class the CSS never defines is worse than an omission: it invites markup that
  silently does nothing.
- **`reference/`, the two source assets moved out of the repo root** (`git mv`, so history follows):
  `Foundation Design System.html` → `reference/foundation-design-system.html`, and
  `auth_web_ui_layout_patterns.png` → `reference/layout-patterns.png` (the `auth_` prefix was
  misleading, since the sheet is about app layout archetypes rather than authentication). Neither was ever in the
  tarball and neither is now; the folder name states that. `reference/README.md` carries their
  provenance plus a **15 archetypes → Freeday primitives** table that names, per archetype, what the
  kit covers and which shapes it has **no** component for (kanban columns, calendar month grid, chat
  bubbles, canvas), so those get built as layout instead of as invented `fdy-` classes. The drift
  guard checks this file too.
### Removed
- **`src/*.js` no longer ships.** All 24 enhancers in `src/` were **byte-identical** to their `dist/`
  copies, and no `exports` path points into `src/`, so a bundler-based consumer could never import
  them. `files` now lists `src/base.css` + `src/components` (kept: per-component CSS is genuinely
  easier to read than the 117 kB bundle, and `docs/agent-onboarding.md` points agents at it).
  **−25 files, −196 kB unpacked** per install (the compressed tarball barely moves, since identical files
  deflate to almost nothing, but the install footprint and "what am I even looking at" do).
- **4 completed SDD implementation plans + 1 superseded spec deleted** (`docs/superpowers/plans/*`,
  `specs/2026-07-22-…-polish-design.md`, **−1452 lines**). Cited by nobody, served publicly by Pages,
  and describing work that shipped months of releases ago, when `CHANGELOG.md` plus git history already
  record it. Only the canonical design spec remains.
- **`NEXT-UP.md`: 421 → ~125 lines.** Held 15 `Update …` release-log blocks (v1.8.0–v1.18.0), three
  2026-07-27 post-mortems of resolved items, and a frozen "current condition" snapshot still claiming
  `main` = **v1.7.0** with `npm test` 9/9. A stale snapshot is worse than no snapshot. What's left is
  purely forward-looking: the demand-driven backlog, the deliberate YAGNI list, two durable invariants,
  and the release runbook.
- **`HANDOFF.md`: 134 → 85 lines.** Its "where we are" section was 90 lines re-narrating every release
  back to v1.3.1, a third copy of the changelog. Now: current state, then a pointer.
- `src/components/.gitkeep`, in a directory holding 47 stylesheets.
### Fixed
- **`CLAUDE.md`'s roadmap said "v0.1 (sekarang, token-first)"** at v1.19.0, and listed datepicker,
  data grid, filter bar, pagination, states and wizard as *future* work, all shipped long ago. It is
  the first file every agent session reads, so it was the most expensive stale text in the repo.
  Replaced with the actual status (feature-complete, demand-driven) plus a real structure map that
  distinguishes authored `src/` from generated `dist/`, and names `freeday.bundle.css` as the file to link.
- **The release runbook listed version-reference locations from memory, and was wrong.** It named
  `examples/*/README.md` (no version in them) and claimed `docs/getting-started.md` has 4 (it has 1).
  Replaced the hand-maintained list with the command that derives it:
  `git grep -n '<old-version>' -- . | grep -v CHANGELOG`.
- Stale counts trued up: `node --test` 20/20 → **28/28**, "46 komponen" → 47 stylesheets (44 components
  + composition/breakpoints primitives), and the "one-off harness in the session scratchpad" note now
  points at the permanent `browser/` harness.
- **`CLAUDE.md` claimed the Foundation artifact has base64-embedded fonts that can be re-extracted.**
  It does not: its `@font-face` rules point at dead UUID resources left over from the tool that
  exported it, there is no `data:…;base64` font anywhere in the file, and it renders via the Google
  Fonts CDN it preconnects to. Corrected, so no future session goes looking for fonts that aren't there.
- **`docs/getting-started.md` §5 pointed consumers at `Foundation Design System.html` for component
  markup**, a file that is not in the npm package, which became a dangling reference the moment this
  release started shipping that doc. Now points at `COMPONENTS.md` and `reference-screen.html`.
- **`docs/getting-started.md`'s app-shell snippet was structurally wrong**, and it is the first thing
  a consumer copies. It showed `__topbar` as a direct child *before* `__sidebar`, put `__brand` inside
  the topbar, and nested `__content` *inside* `__main`. `.fdy-app` is a flex **row** of
  `[__sidebar | __content]`, `__content` is the column holding `__topbar` + `__main` (it gives the
  sticky topbar a tall containing block), and `__brand` belongs in the sidebar. Copying the old
  snippet rendered the topbar *below* the content, off-screen. Corrected, and the correct nesting is
  now stated in `COMPONENTS.md` and `USAGE.md` too. Caught by driving
  `docs/reference-screen.html` in real Chrome: the nav toggle sat at y≈1021 in a 900px viewport.
- Same file: "compose the screen inside `__content`" → **`__main`** (which is the padded area).
### Changed
- **`files` now ships the docs an agent needs**: `COMPONENTS.md`, `docs/getting-started.md`,
  `docs/integrations.md`, `docs/agent-onboarding.md`, `docs/reference-screen.html`, listed
  **file-by-file, not as `"docs"`**, so the internal planning docs under `docs/superpowers/` stay out
  of the tarball. (`files` does not honour `.gitignore`; whitelisting a directory ships whatever sits
  inside it, the v1.16.0 `bin/obj` lesson.) Tarball 263.6 kB → 297.9 kB, 177 → 182 files.
  The `examples/` apps are deliberately **not** shipped (127 MB of `node_modules` + 208 MB of .NET
  `bin/obj` live under them); the repo link in `docs/agent-onboarding.md` covers that need.
### Notes
- Documenting the surface surfaced one inconsistency, recorded rather than patched (this release
  touches no CSS): **`.fdy-pagination` has no CSS rule.** The block class on the `<nav>` is a naming
  hook only, its `__list`/`__link`/`__ellipsis` elements carry all the styling, and the data table
  targets `data-fdy-table-pagination`. `COMPONENTS.md` says so, and the drift guard lists it as a
  known structural hook.

## [1.18.0] - 2026-08-11
### Fixed
- **`FdyModal` / `FdyDrawer` (Vue) were non-dismissible when `dismissible` was omitted, an
  accessibility defect.** Vue's boolean-cast delivers an omitted Boolean prop as `false`, not
  `undefined`, so the defensive `props.dismissible !== false` evaluated to `false`: no Escape, no
  backdrop close, and (modal) no close button rendered, the opposite of the documented
  `dismissible: true` default. Both now use `withDefaults(…, { dismissible: true })`. React was
  unaffected (it leaves omitted props `undefined`); `FdyCombo`/`FdyDatepicker` use `=== true`, which
  is correct for an intended-`false` default.
- **`.fdy-card--interactive` hover transform now respects reduced motion.** The `-3px` lift is dropped
  under `prefers-reduced-motion` (the shadow still signals the affordance).
### Added
- **Page-composition primitives + type roles (`src/components/composition.css`).** `.fdy-page`,
  `.fdy-page__header`, `.fdy-page-section`, `.fdy-toolbar`, `.fdy-stats`/`.fdy-stat` (a KPI tile that is
  deliberately *not* a card, so a metric strip doesn't become an identical-card grid), and three title
  roles `.fdy-title-page` / `-section` / `-card` (+ `.fdy-eyebrow`, `.fdy-text-muted`/`-caption`). They
  encode *how a page is assembled* so independently-built screens cohere.
- **`USAGE.md`, the usage doctrine.** Which token/role/shadow to use when: type roles, spacing rhythm,
  elevation, one-primary-per-screen, semantic-vs-categorical colour, density, and the shell-down
  composition order. The line where a component library becomes a design system.
- **General categorical palette `--tone-1`…`--tone-8`** (a chart-neutral alias of the validated,
  theme-aware `--chart-1`…`8`) + **`.fdy-chip--tone-N`** to match `.fdy-avatar--tone-N`, for non-semantic
  category colours (chips, tags, legends), WCAG AA in light & dark (gated).
- **`FdyTable` surfaces its processed rows** through a `process` event (Vue) / `onProcess` callback (React),
  `{ rows, total }`, in **both** client and server modes, so the same filtered/sorted/paged set can
  drive a responsive card list, a selection summary, or CSV export without re-deriving the pipeline.
- **`./table-model` export.** The pure `filterRows`/`sortRows`/`paginate`/`cellValue`/… functions
  (`adapters/core/table-model.js`) are now reachable as `@cahyo-dimas/freeday/table-model`, so a consumer
  can pre-compute exactly what `FdyTable` does instead of re-deriving it and risking drift.
### Changed
- **`data-density="compact"` now steps the mid-range spacing scale** (`--space-3`…`--space-6`) as well as
  `--control-h`, so Freeday components, and a utility theme built on `var(--space-N)`, actually densify;
  previously it changed only control height.
- **Docs:** getting-started leads with the `.fdy-app` shell + a loud "load the fonts yourself" step (the
  package names Sora / IBM Plex Sans / JetBrains Mono but bundles none); README links `USAGE.md`.

Additive except the two bug fixes (which restore documented behaviour). Gate: `node --test` 22/22 ·
`typecheck:react` 0 · `test:browser` 6/6 · new CSS browser-verified in real Chrome. From real-app
consumption feedback (three instalments).

## [1.17.0] - 2026-08-11
### Added
- **Avatar identity tones (`--tone-1`…`--tone-8`).** Decorative tints (from the categorical chart
  palette) with a theme-aware, text-leaning foreground, so same-initial avatars, common where many
  names share a prefix, stay distinguishable. Verified WCAG **AA** (≥4.5:1) in light **and** dark,
  guarded by `test/contrast.test.mjs` (which gained a `color-mix()` evaluator). Hash a stable index
  off the full name, not the initials.
- **Size-matched skeletons (`.fdy-skeleton--avatar` + `--avatar-sm`/`--avatar-lg`).** Reserve the exact
  `.fdy-avatar` box (2 / 2.5 / 3.5rem) so data landing causes no layout shift (a bare `--circle` has no
  dimensions of its own).
- **`.fdy-card--button`.** When the whole card *is* the control, a real `<button>` picker row that is
  keyboard-reachable and announced, this resets the UA button box **without** stripping the card's own
  surface/border.
- **`.fdy-list-reset`.** Opt-in list reset for consumers who pair Freeday with a utility framework run
  preflight-off (`base.css` is intentionally a *light* reset that does not strip `ul`/`ol`/`p` margins).
- **Toast `key` + `Freeday.dismiss()`.** `toast({ …, key })` replaces an existing same-key toast in
  place instead of stacking a duplicate (a burst of identical failures shows one, refreshed);
  `Freeday.dismiss(node | key)` closes one early. `toast()` already returned the element, and both are now
  in the `window.Freeday` type declarations.
### Docs
- State the scope boundary (components + tokens, **not** layout; pair with a utility framework run
  preflight-off) in the README and getting-started; document that `--space-*`/`--radius-*` are public
  tokens to build a utility theme on, and that `data-density` only re-scales control height.
- Input docs now lead with `aria-invalid="true"` as the canonical accessible-field pattern (it does
  both the visual state and the one screen readers act on); `.fdy-input--error` is the fallback.

Additive; no breaking changes. Gate: `node --test` 22/22 (incl. avatar-tone contrast, both themes) ·
`typecheck:react` 0 · new CSS/JS browser-verified in real Chrome. From real-app consumption feedback.

## [1.16.0] - 2026-08-11
### Added
- **Native Blazor component library (`adapters/blazor/`), first release, 10/10 parity.** A Razor
  Class Library (`Freeday.Blazor`, net8.0) so Blazor consumers get typed `<FdyX>` components with
  `@bind`, instead of hand-writing `fdy-*` markup + JS interop. Ten components at parity with the
  Vue/React adapters: `FdyModal`, `FdyDrawer`, `FdyCombo<TValue>`, `FdyDatepicker`, `FdyAutocomplete`,
  `FdyCascade`, `FdyDateRange`, `FdyCfl<TRow>`, `FdyChart`, and `FdyTable<TRow>`. Two patterns:
  *wrapper-over-enhancer* (hydrate the vanilla enhancer once, `ShouldRender() => false` so Blazor
  never fights the enhancer-owned DOM, push external value imperatively) and *controlled*
  (`FdyModal`/`FdyDrawer`/`FdyCfl` render their own DOM; only the `<dialog>` show/close/Esc/backdrop
  go through interop). Shared CRTP base `FreedayComponentBase<TSelf>` types the `DotNetObjectReference`
  so `[JSInvokable]` dispatch resolves. Consumed via `<ProjectReference>`; the host loads
  `dist/freeday.js` + `adapters/blazor/freeday-blazor.js` as `<script>`s.
- **`FdyTable<TRow>`** is a full controlled data table: client mode (sort + four column-filter types
  + pagination over `Rows`) and server mode (set `Page` → the headers/filters/pager only raise
  `SortChanged`/`FiltersChanged`/`PageChanged` intent), plus row activation, expandable detail rows,
  cell templates, and loading/empty states. Its sort/filter/paginate logic is `TableModel`, a pure
  C# port of `adapters/core/table-model.js`.
- **`freeday-blazor.js` bridge**: `chartUpdate` (repaint a chart from its data-* attributes) and a
  generic `onOutside` light-dismiss primitive (outside-pointer / Esc).
- **`src/freeday-select.js`** gained an additive `setValue` (silent programmatic select) so a Blazor
  `@bind-Value` can push an external combo value without the enhancer echoing an `fdy-change` back.

## [1.15.0] - 2026-08-10
### Added
- **Type declarations for every export (#40).** Only `./vue` and `./react` shipped a `types`
  condition; the other eight exports had none. A TypeScript consumer's two side-effect imports,
  `import '@cahyo-dimas/freeday/css'` and `import '@cahyo-dimas/freeday'`, plus `./enhancers/*` and
  `./breakpoints` therefore failed to resolve (TS 5 leaves them untyped / `implicitly any`; TS 6 makes
  it a hard `noUncheckedSideEffectImports` error), and `window.Freeday` was reconstructed by hand in
  every consumer. Now every export names a `types` condition: `dist/asset.d.ts` (a one-line stub for the
  side-effect-only CSS/enhancer imports), `tokens/breakpoints.d.ts` (the breakpoint scale), and
  `dist/freeday.d.ts`, which declares the `window.Freeday` global from the source: `toast(opts?)` with
  all-optional `variant` / `title` / `message` / `timeout`, returning the toast `HTMLElement` (looser and
  more correct than the guesses consumers had been copying). `files` now also ships
  `tokens/breakpoints.d.ts`. Runtime unchanged; purely additive.

## [1.14.0] - 2026-08-01
### Added
- **Read-only state across the form controls (#39).** `input` / `textarea` gain a `[readonly]` rule,
  full-contrast text on a muted surface with a softened border and no focus-ring escalation, distinct
  from `:disabled` (which dims the value to placeholder-grey and drops it from tab order). A new
  `readonly` prop lands on all six controlled select-type adapters: `FdyCombo`, `FdyCascade`,
  `FdyDatepicker`, `FdyDateRange`, `FdyAutocomplete`, `FdyCfl` (Vue + React): the control stays focusable
  and shows its value with `aria-readonly="true"` but can't be opened or changed (`FdyDatepicker`'s clear
  button is suppressed too). Read-only ≠ disabled: it keeps tab order, full contrast, and stays
  selectable / copyable / submittable, so a real value the user may not edit reads as data, not an empty
  placeholder. Verified in-browser (readonly `opacity:1` vs disabled `0.5`; text at full `--color-text`).
- **Interaction-state coverage completed.** Added the missing `disabled` state to `timepicker`, `rating`
  (`.fdy-rating--disabled`), `tree` (`[aria-disabled]` rows), `tabs`, `file-upload`
  (`[aria-disabled]` / `.is-disabled`), and `datepicker`; and the missing `invalid` state to `rating`
  (`.fdy-rating--error`). The vanilla datetime composer now reflects `data-fdy-disabled` /
  `data-fdy-invalid` from its wrapper onto **both** child pickers so a datetime reads as one control
  (applied on a macrotask, so it lands after both child triggers are built; a microtask would run
  before the later-registered timepicker enhancer). All additive; no breaking changes.

## [1.13.1] - 2026-08-01
### Fixed
- **`FdyCombo` can be selected with the mouse again (#38).** Clicking an option did nothing. The
  listbox closed and no `update:modelValue` fired (keyboard select still worked, which is why a
  keyboard-only smoke test missed it). The option `<li>` isn't focusable, so a `mousedown` moved focus
  off the combobox button; the root's `focusout` handler then closed the list, removing the `<li>`,
  *before* `mouseup`, so the browser never generated a `click` and `choose()` was never reached. Added
  `@mousedown.prevent` (Vue) / `onMouseDown` `preventDefault` (React) on the option so focus stays on the
  button and the click lands, the same pattern the sibling `FdyDatepicker` / `FdyAutocomplete` (and the
  vanilla `freeday-select.js`, fixed in v1.6.1) already use. Both adapters; no API change; keyboard and
  hover paths untouched. Verified with trusted CDP mouse events (a synthetic `dispatchEvent` won't
  reproduce it, since untrusted events run no default action and focus never moves).

## [1.13.0] - 2026-07-30
### Added
- **`FdyDatepicker` clear affordance: an optional date can now be unset (#37A).** A new `clearable`
  prop renders a small × button in the trigger (overlaid in the calendar-icon slot) whenever a date is
  set, emitting `''` (`update:modelValue` + `change` in Vue, `onChange('')` in React) to return to
  empty, closing a functional regression against the native `<input type="date">`, which offered a clear
  control. Off by default; both adapters. Verified in-browser: the × is right-aligned in the icon slot,
  vertically centred, hides the calendar icon while shown, and never overlaps the value text (even a
  long, ellipsised one).
- **`FdyDatepicker` month-nav labels are now overridable (#37B).** The previous/next-month `aria-label`s
  were hardcoded, leaking to every screen-reader user with no way to change them; added
  `prevMonthLabel` / `nextMonthLabel` props (plus `clearLabel` for the new × button). Month and weekday
  names already localise via `Intl` + the `locale` prop.
### Changed
- **`FdyDatepicker` default UI strings are now English** (`Select date` placeholder, `Previous month` /
  `Next month` nav labels) instead of Indonesian, matching the kit's English-first public docs. Pass
  `placeholder` / `prevMonthLabel` / `nextMonthLabel` for other languages. Scope is the Vue + React
  `FdyDatepicker` adapters only; the vanilla `freeday-datepicker.js` enhancer (used by the Indonesian
  docs demos) keeps its Indonesian defaults.

## [1.12.0] - 2026-07-29
### Added
- **Chart colour overrides can now name a categorical palette slot (#36).** `data-fdy-colors` (and the
  `<FdyChart colors>` prop) previously resolved every name through the semantic tier
  (`var(--color-<name>)`), so an override could only reach `primary`/`info`/`accent`/…, never the
  validated categorical palette `--chart-1..8`. An app that needs stable *per-category* colours (rather
  than per-array-index) had to override, and overriding then dropped each series onto the nearest
  semantic hue: a three-way split landing on three neighbouring blues, say, contrast-passing but
  unreadable as a comparison. `colorVar` now maps a name of the form `chart-1`..`chart-8` to
  `var(--chart-N)`, so an override can pin a series to the validated palette
  (`colors={['chart-1','chart-2','chart-3']}`). Backward compatible, since no semantic token name starts
  with `chart-`, so semantic overrides are unchanged; the single-series `data-fdy-color` / `color`
  accepts the `chart-N` form too. Verified in-browser: explicit `chart-1..3` now render the exact
  fixed-order palette (blue/orange/green) and equal the default, while `success,warning,danger` still
  resolve to their semantic tokens. (`--chart-1..8` are public tokens in `dist/freeday.tokens.css`, so
  matching swatches/bars elsewhere can reference `var(--chart-N)` directly, with no adapter export needed.)

## [1.11.2] - 2026-07-28
### Fixed
- **A filter bar docked in a table toolbar no longer loses its alignment (#35).** `.fdy-filterbar`
  (`align-items:flex-end`, for labelled fields) and `.fdy-table-toolbar` (`align-items:center`, for
  bare buttons) are both single-class rules of equal specificity, so composing them on one element
  (`<div class="fdy-table-toolbar fdy-filterbar">`) let whichever came later in the bundle win, and the
  toolbar won, centring every control and floating the trailing actions ~13px above the inputs beside
  them. Added a `.fdy-table-toolbar.fdy-filterbar` rule (specificity 0,2,0) that settles it toward the
  filterbar's `flex-end`. Additive, so it only affects elements carrying both classes; standalone toolbars
  and filterbars are untouched. Verified in-browser: the composed bar's controls now share one
  baseline (computed `align-items: flex-end`).

## [1.11.1] - 2026-07-28
### Fixed
- **Tall modals now scroll their body instead of clipping the footer (#34).** `.fdy-modal` had a
  `max-height` + `overflow:hidden` but never established a flex context, so its three children laid out
  as blocks: the body's height was its own content height (nothing for `overflow:auto` to scroll), and
  the dialog's cap clipped whatever stuck out, including `.fdy-modal__footer` and its submit button, on
  a short viewport (a form you could fill but not save). Gave the modal the column-flex treatment the
  sibling `.fdy-drawer` already uses: `display:flex` on `.fdy-modal[open]`, `flex-direction:column` on
  the base, `flex:none` on header/footer, and `flex:1;min-height:0` on the body. Modals that already fit
  are unchanged. Verified in-browser (body scrolls, footer stays inside) including the `.fdy-modal--cfl`
  picker, so no regression.

## [1.11.0] - 2026-07-28
Follow-ups from the doc-ai-automation migration (improvement notes #31–#33). Additive / corrective.

### Fixed
- **Badges no longer wrap and break the pill (#31).** `.fdy-badge` had `line-height:1` but no
  `white-space`, so a two-word label (e.g. "Needs review") wrapped and collided with the pill padding,
  turning the capsule into a cramped lozenge. Added `white-space:nowrap`, matching the sibling
  `.fdy-badge-ov`, which already had it. A too-narrow badge now overflows its column (which
  `.fdy-table-scroll` already handles) instead of wrapping.
- **Donut chart honours `legend="none"` (#33).** `freeday-chart.js` read `data-fdy-legend` only in the
  cartesian renderer; the donut appended its legend unconditionally, so `<FdyChart type="donut"
  legend="none">` still printed the built-in legend even when the caller supplied its own. Gated the
  donut legend on the same attribute (`auto` still shows it, since a donut is unreadable without labels).

### Added
- **`.fdy-filterbar--actions-inline` modifier (#32).** Opt-in: sits the trailing actions inline after
  the last field instead of at the far edge, so a wrapped bar reads as attached to its filters. Also
  **documented** the filterbar's wrap behaviour: a wrapped bar breaks flex lines on each item's
  *flex-basis* (the grow field's `flex:1 1 16rem` reserves 16rem), not its rendered width, so the
  grow basis decides the wrap point; to avoid stranded actions, tune the `--w-grow` basis or drop a
  field. (The note's margin-swap proposal to un-strand the actions was **tested in-browser and does not
  work**, because margins don't change flex line-breaking, so only the modifier + docs were taken.)

## [1.10.0] - 2026-07-28
Follow-ups from the doc-ai-automation migration (improvement notes #27–#30). Additive / corrective;
no breaking changes.

### Fixed
- **`<fieldset class="fdy-field">` no longer leaks native browser chrome (#27).** The kit shipped no
  `fieldset` reset, so a grouped field (a radio/checkbox group with a `<legend>`) showed the UA groove
  border, extra padding, and `min-inline-size:min-content`, the last of which also blocked the
  filterbar column widths from shrinking it. Added a scoped `fieldset.fdy-field` reset so it lays out
  identically to the `<div>` form.
- **Chart x-axis: the last label no longer collides with its neighbour (#29).** `freeday-chart.js`
  force-drew the final label with no spacing check, so on a dense axis (e.g. 24 hourly points) the
  last two labels fused. It now estimates the widest label instead of assuming a fixed 40px slot, and
  drops the penultimate label when the forced-last one would overlap it. Visual only; sparse axes
  render identically.

### Added
- **`FdyTable` expandable detail rows (#30).** A `row-detail` slot (Vue) / `renderRowDetail` prop
  (React) renders a full-width row beneath any expanded row, driven by a **controlled** `expandedKeys`
  (matches the sort/filter/page contract; pairs with `row-activate` as the toggle). Adds a
  `.fdy-table__detailrow` class (muted panel, no hover tint). Removes the last interaction that kept a
  table hand-rolled.
- **`.fdy-field--w-2xl` (25rem) filterbar column (#28).** Wide enough for a two-picker date range, so
  it need not burn the single `--w-grow` slot. The date-range pickers also gained a `min-width` (7rem)
  so a squeezed range compresses and wraps instead of clipping the date (was `min-width:0`).

## [1.9.0] - 2026-07-28
Follow-ups to 1.8.0's `FdyTable` (improvement notes #25/#26). Additive, since the #25 change **widens** a
generic bound, so every call site that compiled before still compiles.

### Fixed
- **`FdyTable` now accepts `interface`-typed rows.** The row generic was constrained to
  `Record<string, unknown>`, to which a TypeScript `interface` is never assignable (interfaces get no
  implicit index signature), so a normally-typed DTO array failed to compile and `FdyTable` was
  effectively unusable in a strict-TS app. Widened the bound to `object` in both adapters; the row type
  now **infers** correctly (`cell-*` slots / `renderCell` are properly typed) and no cast is pushed
  onto consumers. The component never indexes rows directly; all access goes through the
  already-unconstrained core, which is unchanged.

### Added
- **`FdyTable` row activation (opt-in).** `rowActivatable` makes rows focusable and emits
  `row-activate` (Vue) / calls `onRowActivate` (React) on click, or Enter/Space while the row itself is
  focused, and a control inside a cell keeps its own event (the `target !== currentTarget` guard). Adds a
  `rowClass(row)` hook for per-row state (e.g. a selected row) and a `.fdy-table__row--activatable`
  class (pointer + `:focus-visible` ring; hover tint is already inherited from the base row rule).
  Replaces the hand-rolled `<tr tabindex="0" @click @keydown>` + duplicated row CSS consumers were
  each re-writing.

## [1.8.0] - 2026-07-28
Release **1.8: framework-safe data table, modal/drawer wrappers, and a monospace utility**.
Non-breaking, purely additive. No existing selector, markup, or enhancer changed.

### Added
- **`FdyTable` (Vue + React), a controlled data table.** Reads `rows` as the source of truth on
  every render, so it is safe over a `v-for` / `.map()` bound to reactive data, unlike the
  `freeday-table.js` enhancer, which snapshots the DOM and corrupts a framework list on the first
  refetch. Two modes: **client** (component sorts/filters, and paginates when `pageSize` is set,
  over the full `rows`) and **server** (`page` prop present → `rows` render as given and the
  headers/filters/pager only emit `update:sort` / `update:filters` / `update:page`). Type-aware
  column filters (**text / enum / number / date**) in a top-layer popover, sort toggles, and a
  page-window pager, all over the existing `.fdy-table*` / `.fdy-filter*` / `.fdy-pagination__*`
  classes. Column options: `sortable`, `filter`, `align`, `mono`, `sortType`, `value`, `options`.
  Sort/filter/paginate logic lives in a shared, framework-agnostic core (`adapters/core/table-model.js`)
  covered by `node --test` (`test/table-model.test.mjs`).
- **`FdyModal` + `FdyDrawer` (Vue + React), controlled `<dialog>` wrappers.** Reconcile a reactive
  `open` boolean with the native `<dialog>`'s method-driven open/close: guarded
  `showModal()`/`close()`, `@cancel`/`onCancel` + `preventDefault` so Esc routes through app state,
  and backdrop-click via `event.target === dialogEl`. `open` + `close` event/`onClose`, `title`,
  `size`/`side`, `dismissible` (default true), and `footer`. No new modal CSS.
- **`.fdy-mono` utility.** Alignment-neutral monospace (data font + tabular figures) for identifier /
  code / IP / timestamp cells or inline spans, the piece that previously only existed welded into
  the right-aligned `.fdy-table__num`. `FdyTable` applies it for any `mono: true` column.
- **`.fdy-drawer__footer`** is a bottom action bar for drawers (mirrors `.fdy-modal__footer`).

## [1.7.1] - 2026-07-27
Docs & distribution patch. **No component/code changes**: `dist/`, `src/`, `adapters/`, and
`tokens/` are byte-identical to 1.7.0.

### Changed
- **Distributed on public npm as `@cahyo-dimas/freeday`.** Install with `npm i @cahyo-dimas/freeday`
  `npm ci` now works in CI without auth or an SSH key (the old `git+https` workaround is gone).
  Releases publish via GitHub Actions **OIDC Trusted Publishing** (no tokens).
- **Docs are now English-first**: `README.md`, `docs/getting-started.md`, `docs/integrations.md`,
  and the example READMEs. `docs/index.html` stays Indonesian for now.

### Added
- **`README.id.md`** (Bahasa Indonesia) with a language-toggle row on both READMEs; now shipped in
  the published package.

## [1.7.0] - 2026-07-24
Rilis **1.7: tree checkbox, form-grid, & tiga section docs full-width**. Non-breaking, aditif.

### Added
- **Tree checkbox (cascading): `freeday-tree.js` + `.fdy-tree--checkbox`.** Varian tree yang
  bisa dipilih: centang cabang → semua anak ikut; sebagian anak → cabang jadi native
  `:indeterminate`. Checkbox = `<input class="fdy-checkbox">` native (Space toggle, nama lewat
  `aria-label`); klik checkbox `stopPropagation` sehingga memilih **tak pernah** membuka/menutup
  cabang, sedangkan teks summary tetap toggle `<details>`. Opt-in via `data-fdy-tree`; init
  post-order menghitung state cabang dari leaf yang sudah tercentang saat load. Zero-dependency,
  `window.FreedayTree`. Tree dasar tetap tanpa JS.
- **`.fdy-form-grid`, layout header/dokumen.** Pelengkap dua-dimensi dari stack `.fdy-field`
  satu kolom dan baris `.fdy-filterbar`: field tersusun di kolom yang rapi (`auto-fit`, reflow ke
  satu kolom di layar sempit); `.fdy-field--full` membentang penuh (mis. alamat). Zero JS, murni
  layout di atas `.fdy-field`.
- **File upload, layout melebar.** Modifier `.fdy-dropzone--row` (ikon di samping teks, bukan
  bertumpuk) dan `.fdy-filelist--grid` (baris file berdampingan di layar lebar).

### Changed
- **Docs: tiga section jadi full-width & selaras.** Tree (kini menampilkan varian dasar +
  checkbox berdampingan), Form (validasi inline + contoh **header + detail**: `.fdy-form-grid` +
  tabel item), dan File upload semuanya melebar mengisi kolom konten agar lebar semua section rata.
  Terverifikasi lewat gestur mouse asli (headless CDP `Input.dispatchMouseEvent`): cascade
  centang/indeterminate, checkbox tak melipat cabang, teks summary tetap toggle.

## [1.6.2] - 2026-07-24
Rilis **patch untuk lisensi**. Tak ada perubahan kode.

### Changed
- **Lisensi jadi [MIT](LICENSE)** (`Copyright (c) 2026 Cahyo D. Kurnianto`). Sebelumnya
  `"license": "UNLICENSED"` tanpa file `LICENSE`, dan di repo publik itu berarti *all rights
  reserved*, jadi tak ada yang boleh memakainya secara legal. Sekarang bebas dipakai/ubah/
  distribusi asal menyertakan copyright. `package.json`/`package-lock.json` → `"MIT"`, tambah
  file `LICENSE`, catat di README + footer docs. `"private": true` dipertahankan (pengaman
  anti-`npm publish`, tak terkait lisensi).

## [1.6.1] - 2026-07-24
Rilis **patch: perbaikan bug pemilihan combo dengan mouse**. Non-breaking.

### Fixed
- **`freeday-select.js` (combo/select vanilla): memilih opsi dengan mouse tidak berfungsi.**
  Menekan (mousedown) sebuah opsi mem-blur tombol combo; handler `focusout` lalu memanggil
  `close()` yang menyembunyikan listbox **sebelum** event `click` opsi sempat menjalankan
  `choose()`, sehingga pilihan hilang dan nilai tak berubah (hanya terlihat dengan mouse asli;
  navigasi keyboard tak terpengaruh). Perbaikan: `preventDefault` pada `mousedown` listbox agar
  tombol tetap fokus, jadi `click` mendarat normal. Terverifikasi lewat gestur mouse asli
  (headless CDP `Input.dispatchMouseEvent`) pada playground docs dan section Select. Memengaruhi
  konsumen vanilla `freeday/js`; adapter Vue/React punya implementasi sendiri dan tak terdampak.

## [1.6.0] - 2026-07-24
Rilis **1.6: wrapper input ekstra (Vue + React) + filter-bar**. Non-breaking, aditif.

### Added
- **`FdyDateRange` (Vue + React)** adalah rentang tanggal terkontrol `{start, end}` yang menyusun dua
  `FdyDatepicker` di atas layout `.fdy-daterange` yang sudah ada (akhir tak bisa mendahului awal,
  lewat min/max saling terkait). `v-model` di Vue, `value`/`onChange` di React. Tanpa CSS baru.
- **`FdyAutocomplete` (Vue + React)** adalah editable combobox WAI-ARIA APG terkontrol, port dari
  enhancer `freeday-autocomplete.js` di atas CSS `.fdy-autocomplete` yang sama: filter saat
  mengetik (substring case-insensitive pada query ter-trim), ↑/↓ dengan wrap, Enter commit,
  Esc/Tab/klik-luar menutup, `aria-activedescendant` + empty state, dropdown top-layer via
  Popover API. `onSelect`/`select` hanya saat commit, terpisah dari perubahan ketikan, jadi
  options yang sudah difilter server bisa dilempar masuk apa adanya.
- **`FdyCascade` (Vue + React)** adalah picker hierarkis drill-down terkontrol, port dari enhancer
  `freeday-cascade.js` di atas CSS `.fdy-cascade` yang sama: satu level sekaligus, branch masuk,
  kontrol back naik, leaf memilih (value = value leaf, tampilan = path penuh), buka ulang di level
  terpilih. Keyboard: Up/Down/Home/End, ArrowRight/Enter/Space aktifkan, ArrowLeft/Backspace naik,
  Esc tutup; `aria-activedescendant` + crumb live. Model data = **pohon `CascadeNode` bertipe**,
  menggantikan `<ul>` bersarang tersembunyi milik enhancer.
- **`.fdy-filterbar`** adalah layout primitive untuk baris filter yang konsisten, di atas `.fdy-field`:
  ritme lebar kolom (`--w-sm` / default / `--w-lg` / `--w-xl`), satu field `--w-grow` menyerap sisa
  ruang, `__actions` menempel di ujung sejajar kontrol, wrap rapi di layar sempit. Nol JS.
  Menutup gap "filter row ragged" dari adoption backlog #11.

### Changed
- Contoh `react-faktur` kini menggerakkan **Kategori** lewat `FdyCascade`, menghapus jembatan
  event `fdy-cascade-change` manual; ditambah field Periode (`FdyDateRange`) & Kota (`FdyAutocomplete`).
- Contoh `vue-faktur` mendapat demo Vue-native untuk ketiga komponen baru.

Dengan rilis ini adapter **Vue dan React simetris penuh**: tujuh komponen controlled typed yang
sama di kedua sisi: `FdyCombo` · `FdyDatepicker` · `FdyDateRange` · `FdyAutocomplete` ·
`FdyCascade` · `FdyCfl` · `FdyChart`.

## [1.5.0] - 2026-07-24
Rilis **1.5: React adapter parity**. Non-breaking, aditif.
### Added
- **React adapter parity**: komponen controlled typed `FdyCombo` / `FdyDatepicker` / `FdyCfl` /
  `FdyChart` + `usePopover`, di atas CSS kit yang sama (aksesibilitas WAI-ARIA APG, dropdown
  top-layer lewat Popover API). Aplikasi React tak lagi butuh fallback `<select>`/`<input
  type="date">` native. Dikonsumsi lewat `freeday/react`; Vite men-transpile source component
  langsung tanpa config tambahan, konsumen Next.js mungkin butuh
  `transpilePackages: ['freeday']`.

## [1.4.1] - 2026-07-23
Rilis **patch 1.4.1**. Dropdown tak lagi ter-clip di dalam card / scroll container.
### Fixed
- **Dropdown lepas dari clipping ancestor** (`.fdy-card{overflow:hidden}`, scroll container, atau
  ancestor ber-`transform`). Semua dropdown `position:absolute` (**combo/select, datepicker,
  cascade, autocomplete, timepicker, menu**) kini di-render di **top layer** lewat native
  **Popover API** (`popover="manual"`) dan diposisikan `fixed` ke trigger (flip ke atas bila
  sempit di bawah, lebar mengikuti trigger, reposisi saat scroll/resize). Panel tetap DOM child
  komponennya, jadi focus, outside-click, dan ARIA tak berubah. Berlaku untuk enhancer vanilla
  **dan** komponen Vue `FdyCombo`/`FdyDatepicker`. `FdyCfl` sudah aman (berbasis `<dialog>`).
  Degradasi mulus ke perilaku lama pada browser tanpa Popover API. Non-breaking, tanpa perubahan API.
### Internal
- Helper baru `src/freeday-popover.js` (`window.FreedayPopover`) + composable `usePopover` di
  `freeday/vue` (internal, tak diekspor). Panel dropdown kini set `color:var(--color-text)` eksplisit
  (UA `[popover]` default-nya `CanvasText`).

## [1.4.0] - 2026-07-23
Rilis **1.4: motion & native charts**. Dua fitur besar (gerak enter/exit lintas komponen +
chart native yang cukup untuk mem-pensiun-kan Chart.js) plus satu fix layout. Non-breaking.

### Added
- **Chart native, parity untuk drop Chart.js.** Tipe baru **`line`** & **`area`** dan **`bar`
  multi-seri + `data-fdy-stacked`**, semuanya dengan **sumbu ber-tema** (y-gridline + tick,
  x-label autoskip, baseline nol) dari `--chart-grid`/`--chart-tick`. Data multi-seri lewat
  **`data-series`** (JSON `[{label,values}]`); `data-values` tetap jadi shortcut seri-tunggal.
  **`data-fdy-format="number|percent|currency"`** memformat tick + tooltip; **legenda otomatis**
  untuk ≥2 seri (`data-fdy-legend="auto|always|none"`); hover band per-kategori. Warna dari token
  → **chart re-warna otomatis saat `data-theme` berubah** (tak perlu observer/re-paint kanvas).
- **`FreedayChart.update(el)`** me-render ulang secara idempoten saat data berubah (auto-init tetap sekali).
- **`freeday/vue` → `<FdyChart>`** adalah wrapper reaktif & typed di atas renderer (re-render on prop
  change): `type` · `series`/`values` · `labels` · `format` · `stacked` · `legend` · `colors`/`color`
  · `center`; `aria-label` fallthrough. Tipe `FdyChartSeries` diekspor. Diverifikasi `vue-tsc` + `vite build`.

### Changed
- **Motion pass: gerak yang bermakna, semua hormati `prefers-reduced-motion`.**
  - **Drawer & Modal** kini beranimasi **masuk _dan_ keluar** (slide / fade-scale + backdrop blur)
    via `@starting-style` + `allow-discrete` pada `<dialog>` native; sebelumnya hanya masuk.
  - **Sidebar app-shell** collapse/expand desktop kini **meluncur** (animasi `width`); sebelumnya
    `display:none` (snap). Mobile (off-canvas) tak berubah.
  - **Accordion** & **Tabs** me-reveal konten (fade + rise) saat dibuka/diganti.
  - **Baris tabel** transisi `background` halus saat hover.
- **`.fdy-daterange` responsif**: dua picker kini boleh menyusut (`min-width:0`) & wrap, jadi tak
  lagi overflow di row/HP < ~23rem; di lebar cukup tetap hug ~23rem seperti sebelumnya.

### Migrasi konsumen (opsional, aman)
1. Bump pin: `npm i github:cahyo-dimas/freeday-ui-kit#v1.4.0`, lalu rebuild.
2. **Motion & daterange:** otomatis, tanpa perubahan kode.
3. **Drop Chart.js (opsional):** ganti wrapper chart lokal dengan `<FdyChart type="line" :series>`
   (atau bentuk `data-fdy-chart`), hapus folder wrapper chart lokal, dan buang `chart.js` dari
   `package.json`. Machinery tema chart (probe warna + observer) tak lagi perlu, karena token yang urus.

## [1.3.1] - 2026-07-23
Rilis **patch 1.3.1**. Buang rail aksen "eyebrow" di state aktif/terpilih.
### Removed
- **Rail aksen 3px pada state aktif/terpilih** (`box-shadow:inset 3px 0 0 var(--color-primary)`)
  dihapus dari nav app-shell (`[aria-current="page"]`), opsi cascade & autocomplete
  (`[aria-selected="true"]`), dan baris tabel terpilih. State terpilih tetap jelas & aksesibel
  lewat background `--color-primary-soft` + teks `--color-primary-strong` + semibold (tabel:
  soft-bg satu baris penuh). Murni visual, non-breaking; kontras tetap **9/9**.
### Kept
- Indikator fungsional yang **beda motif** sengaja dipertahankan: rail fokus keyboard CFL
  (`:focus-visible`, wajib a11y sebagai pembeda fokus vs terpilih), underline tab aktif, checkmark
  combo, ring highlight combo.

## [1.3.0] - 2026-07-23
Rilis **1.3: accent Azure**. Warna sekunder/aksen berubah dari **teal → biru Microsoft Azure**.
### Changed
- **Accent: teal → sky / Azure blue.** `--color-accent` kini `#0078d4` (light) / `#47a1e6` (dark),
  menggantikan teal `#0d9488`. Ramp primitif `teal` diganti `sky` (biru Azure muda);
  `--color-accent-hover` & `--color-on-accent` ikut disesuaikan (on-accent dark `#06233f` agar
  kontras di atas accent biru-muda dark). Semua konsumen `--color-accent` ikut otomatis: varian
  opt-in `.fdy-fab--accent`/`.fdy-slider--accent`/`.fdy-badge-ov--accent`, chrome docs, swatch
  identitas. Identitas kit kini **Azure** (primary biru-deep + accent biru-muda); teal dibuang.
  Kontras WCAG tetap **9/9** (accent/surface + on-accent/accent lolos light & dark). Non-breaking
  (nilai token berubah; nama token/kelas/API tetap).

## [1.2.2] - 2026-07-23
Rilis **patch 1.2.2**. Polish app-shell + koreksi warna indikator aktif/terpilih.
### Fixed
- **Brand link-safe (#17):** `.fdy-app__brand` kini set `text-decoration:none`; saat brand
  dijadikan link "logo → home", judul/subjudul tak lagi ber-underline default browser.
- **Indikator aktif/terpilih: teal → primary (#18 + extend).** Bar/underline/check pada state
  aktif/terpilih sebelumnya pakai `--color-accent` (teal), yang **clash** dengan bg
  `--color-primary-soft` + teks `--color-primary-strong` pada palet re-theme (accent ≠ primary).
  Kini semua cue "you-are-here / terpilih" seragam di keluarga **primary**: item nav, underline
  tab, rail baris tabel, opsi combo/cascade/autocomplete. Varian aksen opt-in
  (`.fdy-fab--accent`, `.fdy-badge-ov--accent`, `.fdy-slider--accent`) tak berubah. Membalik
  bagian "teal sebagai aksen fungsional" dari v1.1.0. Murni CSS, backward-compatible.

## [1.2.1] - 2026-07-23
Rilis **patch 1.2.1**. Perbaikan CSS ikon depan `.fdy-input-group`.
### Fixed
- **Ikon depan input-group tak ke-center + gap.** `.fdy-input-group__addon--icon` dipakai
  standalone tapi tak set `display`/`align-items`, jadi `<svg>`-nya nempel ke atas kotak flex
  yang ter-stretch (ikon melayang tinggi); dan padding-kiri ikon menumpuk dengan padding-kiri
  `.fdy-input` → gap lebar. Kini `--icon` self-contained (`inline-flex` + center, meniru
  `.fdy-input-group__btn`) dan `.fdy-input` setelah ikon memangkas padding-kirinya. Murni CSS,
  backward-compatible. Kena semua field search/find (topbar search, filter tabel, dialog CFL, dst).

## [1.2.0] - 2026-07-23
Rilis **1.2: Vue input wrappers (native reimpl)**. Komponen Vue idiomatik dengan `v-model`
nyata di atas class CSS kit, supaya form Vue tak perlu fallback ke `<select>`/`<input type=date>`
native. **Non-breaking**: murni tambahan (file `.vue` + export baru); enhancer, `useFreeday`,
dan semua class/token lama tak berubah. `vue` tetap peerDependency opsional.
### Added
- **`FdyCombo`** (`import { FdyCombo } from 'freeday/vue'`) adalah combobox select-only WAI-ARIA APG
  dengan `v-model` (generic `T extends string`), keyboard penuh (↑↓/Home/End/Enter/Esc/typeahead)
  + outside-click; props `options`/`placeholder`/`disabled`/`invalid`/`describedby`/`ariaLabelledby`.
- **`FdyDatepicker`** adalah kalender native di atas `datepicker.css`; `v-model` string ISO
  `YYYY-MM-DD`, `min`/`max`, `locale` (Intl), keyboard grid penuh, `invalid`/`ariaLabelledby`.
- **`FdyCfl`** adalah choose-from-list **controlled + async**: `v-model:Row|null` +
  `fetchPage(query,page) => Promise<{rows,hasMore}>`, `columns`/`display`/`rowKey`. `<dialog>`
  native, search debounced, state loading/empty/error(+retry), pagination append, cache opsional,
  guard respons out-of-order. Ini kontrak integrasi field lookup (map nilai → master data server).
- **Error-state kit:** varian `--error`/`[aria-invalid]` ditambah ke `combo`/`cascade`/
  `datepicker`/`timepicker`, dan `input-group :has()` diperluas menangkap error kontrol, jadi
  validasi vanilla (`freeday-form`) **dan** prop `invalid` wrapper Vue sama-sama ber-styling.
  (Field CFL = `.fdy-input`+input-group, jadi error-nya via `aria-invalid` pada input, bukan
  kelas `.fdy-cfl--error`.)
### Notes
- Komponen Vue di-ship sebagai `.vue` mentah (bundler konsumen yang meng-compile); type-check
  butuh `vue-tsc`/Volar, bukan `tsc` polos. Install: `npm i github:cahyo-dimas/freeday-ui-kit#v1.2.0`.
- QA interaksi runtime (klik/keyboard di browser) = tanggung jawab konsumen; komponen
  terverifikasi type-check + build (`vue-tsc --noEmit` + `vite build`) + review kode.
- Follow-up diketahui (warisan datepicker, non-blocking): grid `role="grid"` datar tanpa `row`;
  hari fokus-awal yang ter-`min`/`max`-disable bisa bikin grid tak ter-fokus keyboard di config tepi.

## [1.1.0] - 2026-07-23
Rilis **1.1: "Precision" visual polish + pengerasan adopsi**. Dua bagian: **(1) penyegaran
visual** token-driven: radius lebih tajam, elevation overlay lebih tegas, hierarki tipografi
heading lebih jelas, teal (`--color-accent`) sebagai indikator fungsional non-teks untuk state
aktif/terpilih; **(2) pengerasan adopsi** dari pemakaian project nyata: palet chart tervalidasi,
ukuran modal, nav statis, brand shell, export breakpoint, drawer `initAll`, dan tokenisasi kontrol.
**Non-breaking**: tak ada rename kelas/token/API (`fdy-` prefix, `--color-*`,
`window.Freeday*` tetap stabil). **AA-gated**: `npm test` tetap hijau (9/9), termasuk 6
assertion kontras baru yang menjaga teal-on-surface ≥3:1 di light & dark.
### Changed
- **Radius ramp lebih tajam.** Skala dirapatkan ke `3/4/6/10/14/999px` (dari nilai lama yang
  lebih membulat), kesan lebih presisi di semua kontrol & container.
- **Motion lebih responsif.** Durasi dasar `--dur-base` 200ms→180ms, `--dur-slow` 320ms→280ms.
- **Elevation overlay dijatah ulang.** Bayangan `--shadow-3` (menu/dropdown/popover) dan
  `--shadow-4` (modal) kini lebih tajam & lebih hadir secara visual; bayangan resting
  (kartu, tombol) tidak berubah.
- **Hierarki heading "Precision".** `h1`–`h4` kini memakai `--font-display` (Sora) / 700 /
  `--tracking-tighter` (token baru, -0.03em) / `--leading-snug`; ukuran font tidak berubah.
- **State interaksi disatukan.** Hover/active/disabled/focus-visible dirapikan lintas
  input/combo/cascade/chip/pagination/selection; memperbaiki bug nyata di mana
  `.fdy-chip--filter` tidak punya focus ring sama sekali.
- **`.fdy-table-scroll` scroll tanpa syarat**, tak lagi hanya berlaku di dalam `.fdy-datatable`
  (`.fdy-table-wrap` untuk shell berbingkai, `.fdy-table-scroll` untuk scroll polos standalone).
- **`selection.css` di-tokenkan.** Nilai mentah (`#fff` thumb switch, inset `rgba`, dimensi
  `1.15`/`2.4`/`1.35rem`) → token (`--color-switch-thumb`, `--color-shadow-inset`, `--control-box`,
  `--control-switch-w/-h`). Nol perubahan visual.
- **Default warna seri donut:** saat `data-fdy-colors` lebih pendek dari jumlah seri, celah kini
  diisi `--chart-N` fixed-order (bukan cycle palet semantik lama). Non-breaking.
### Added
- **Teal sebagai aksen fungsional.** `--color-accent` dipakai sebagai indikator non-teks
  untuk state aktif/terpilih: item nav aktif, underline tab aktif, baris tabel terpilih,
  opsi combo/cascade/autocomplete terpilih. Bukan dekorasi, murni penanda status.
- **Token baru** `--tracking-tighter` (-0.03em) untuk heading Sora.
- **6 assertion kontras WCAG (`AA_UI`, 3:1)** baru di `test/contrast.test.mjs` yang menjaga
  teal-on-surface di light & dark tetap lolos ambang kontrol non-teks.
- **Palet chart kategorikal:** token `--chart-1..8` (+ `--chart-grid`/`--chart-tick`), 8 warna
  colorblind-safe **tervalidasi** (validator dataviz, light & dark di surface Freeday: dark
  all-pass, light lolos + relief rule). Donut menggambar seri **fixed-order** (tanpa cycle).
  Token chart sengaja di luar `contrast.test.mjs` (a11y via validator palet + legend/label).
- **Modal size:** `.fdy-modal--sm/--md/--lg/--wide` (24/32/48/60rem, responsif, anti-overflow).
- **`.fdy-nav--flat`** adalah varian nav grup statis (tanpa caret / garis antar-grup / affordance
  collapse) + dukung markup non-`<details>` yang benar-benar tak bisa dilipat.
- **Brand shell berstruktur:** `.fdy-app__brand-mark`/`-title`/`-subtitle` (ikon + 2 baris di
  header shell); pemakaian teks satu-baris tetap jalan.
- **`FreedayDrawer.initAll`** membuat drawer ter-hydrate `useFreeday` di subtree Vue/React.
- **Export skala breakpoint:** `freeday/breakpoints` (`{ sm:600, md:960, lg:1280, xl:1920 }`)
  untuk `matchMedia` / menyelaraskan `@media` app ke skala kit.
- **Docs:** contoh **product-appbar** siap-copas (breadcrumb + input-group search + menu);
  install `git+https` untuk CI (repo privat tanpa SSH key); klarifikasi `.fdy-btn` = primary,
  `.fdy-table-wrap`, dan density `--control-h` untuk komponen custom.

## [1.0.0] - 2026-07-22
Rilis **1.0, project-ready**, sekaligus **rebrand ke Freeday**. Definisi v1.0 terpenuhi:
kontras WCAG AA lolos audit otomatis · installable via git · integrasi Vue/React/Blazor
terbukti di contoh faktur yang jalan · docs adopsi lengkap.
### Changed
- **Rebrand Foundry → Freeday.** Nama paket `freeday`; export
  `freeday/css | /vue | /react | /blazor | /tokens | /enhancers/*`; API JS
  `window.Freeday*` / `Freeday.toast()` / hook `useFreeday`; artefak dist `freeday.*` + `freeday-*.js`.
  Prefix kelas/token **`fdy-` dipertahankan** (backronym FreeDaY) sehingga markup konsumen
  **tidak** breaking. Repo: `github:cahyo-dimas/freeday-ui-kit`. Filosofi: *"lebih banyak free day
  buat dev karena UI kit-nya sudah siap pakai"*.
- Install: `npm i github:cahyo-dimas/freeday-ui-kit#v1.0.0`.
### Docs
- Root redirect `index.html` → `docs/` untuk GitHub Pages (URL bersih `/freeday-ui-kit/`).

## [0.9.6] - 2026-07-22
### Docs
- **Whole-app language toggle (ID ⇄ EN):** the topbar toggle now switches the entire docs,
  not just the landing: topbar, sidebar labels + group headers, every section heading, and
  every description. Keyed by section id / nav href, round-trips cleanly. (In-demo sample
  labels stay as illustrative content.)
- **Proper state icons:** the empty / error state cards use duotone SVG icons instead of
  emoji (🗂️/⚠️).
- Hero CTA spacing loosened (removed a stale `.doc-hero p` rule that zeroed the gap).
### Changed
- **Icons stay single-tone.** Reverted the date/time picker glyphs to minimalist single-tone
  (duotone is reserved for the larger illustrative icons, meaning states, and the theme toggle).

## [0.9.5] - 2026-07-22
### Added
- **Two-tone (duotone) control icons:** the date/time picker triggers (and the datetime
  composer that reuses them) now render with a low-opacity fill behind the stroke, matching the
  sun/moon theme toggle. A coherent duotone treatment for the control-glyph family.
### Docs
- **Landing language toggle (ID ⇄ EN):** a topbar button swaps the landing copy (hero, stats,
  framework-integration, footer) between Indonesian and English via `[data-i18n]`; inline
  markup (bold/code) is preserved. Version references synced to v0.9.5.

## [0.9.4] - 2026-07-22
### Added
- **Sidebar-menu component:** `.fdy-nav` (App shell) now supports per-node `.fdy-nav__icon`
  and `.fdy-nav__badge` (count), collapsible sections `.fdy-nav__group`/`.fdy-nav__grouplabel`,
  and nested items `.fdy-nav__tree` + `.fdy-nav__sub` (native `<details>`, zero-JS). Any node
  can be icon+text, text-only, or badged. New "Sidebar menu" docs section.
- **Responsive App shell:** on mobile (≤720px) the sidebar becomes an **off-canvas drawer**
  opened by the topbar toggle, with a `.fdy-app__backdrop`; on desktop the toggle collapses it.
### Changed
- **Brand ↔ topbar aligned:** `.fdy-app__brand` is now the same height as the topbar
  (`--space-16`) so the logo and page title sit on the same line. `.fdy-app__title` truncates
  instead of forcing overflow.
### Fixed
- **Awkward Indonesian copy:** dropzone “Jatuhkan …” → “Seret berkas ke sini …”.
### Docs
- Theme toggle is now a two-tone **sun/moon icon** button. Clearer **notification badge** demo
  (bell + count) explaining the overlay badge works on any element. Responsive fixes so nothing
  overflows down to 320px.

## [0.9.3] - 2026-07-22
### Added
- **Chart hover (Chart.js-style):** bar & donut charts now show an interactive tooltip that
  follows the cursor (`label: value`, donut adds `(%)`). Bars dim while one is hovered (the
  hovered bar stays lit); donut gains a transparent SVG sector per slice that pops on hover.
### Changed
- **App shell**: the brand is now a fixed header (only the nav scrolls, so the logo never
  scrolls away). New `.fdy-app__navtoggle` (hamburger) + `.fdy-app--nav-collapsed` to
  collapse/hide the sidebar. Roomier `--space-8` main padding.
### Fixed
- **Anchor buttons underlined:** `.fdy-btn` now sets `text-decoration:none`, so links styled
  as buttons (e.g. hero CTAs) no longer show an underline.
### Docs
- Nav categories are collapsible `<details>` groups with chevrons (PrimeVue-style); more
  section whitespace; topbar hamburger to collapse the sidebar.

## [0.9.2] - 2026-07-22
### Fixed
- **Hover kontrol form tak terlihat.** Sejak border resting jadi `--color-control-border`
  (slate-500) untuk a11y, hover yang menuju `--color-text-subtle` (juga slate-500) tak berubah.
  Semua kontrol (input, textarea, combo, cascade, time/date picker, input-group, dropzone) kini
  hover ke `--color-text-muted` (slate-600) → menggelap terlihat.
- **Split button rusak saat hover.** `translateY(-1px)` per-tombol mengangkat satu paruh saja
  sehingga jahitan tak sejajar. Kini `.fdy-btn-split` menjadi satu unit: tiap paruh tak
  mengangkat/berbayang sendiri; split terangkat & berbayang sebagai satu kesatuan, plus garis
  pemisah tipis antar paruh.

## [0.9.1] - 2026-07-22
### Added
- **Adapter React** (`freeday/react`) memberi hook `useFreeday(rootRef?)` yang meng-*hydrate* enhancer
  di subtree pada mount + tiap commit (idempotent). Tipe `event.detail` di
  `adapters/react/index.d.ts`. Contoh jalan `examples/react-faktur/` (Vite + React 19 + TS).
- **Interop Blazor** (`freeday/blazor`, `adapters/blazor/freeday-blazor.js`) adalah script klasik yang
  mendaftarkan `window.FreedayBlazor` dengan `initAll` / `on` / `off` / `toast` / `toggleTheme`.
  `on(el, event, dotNetRef, method)` meneruskan detail (JSON-safe) ke method `[JSInvokable]` C#.
  Contoh jalan `examples/blazor-faktur/` (Blazor WASM, .NET 10, code-behind `.razor` + `.razor.cs`).
- Ketiga adapter (Vue/React/Blazor) diverifikasi headless dengan layar faktur yang sama:
  hydrate markup framework, validasi men-gate submit, event → state framework, tema light/dark.
### Changed
- `package.json`: export `./react` + `./blazor`, `react` peerDependency opsional (`>=18`).
  `version` 0.9.0 → 0.9.1.

## [0.9.0] - 2026-07-22
### Added
- **Adapter Vue 3** (`freeday/vue`) memberi composable `useFreeday(rootRef?)` yang meng-*hydrate*
  semua enhancer di subtree komponen saat mount + tiap update (idempotent). Tipis: enhancer
  tetap sumber kebenaran, event `fdy-*` mengalir lewat `v-on` native. Tipe `event.detail`
  disertakan (`FdyCascadeChangeDetail`, dst) di `adapters/vue/index.d.ts`.
- **Contoh jalan** `examples/vue-faktur/` adalah layar faktur nyata (Vite + Vue 3 + TS) yang memakai
  form validation + mask + cascade + datepicker + combo + table via adapter. `npm install &&
  npm run dev`. Membuktikan kontrak integrasi end-to-end (diverifikasi headless: hydrate,
  validasi men-gate submit, event → state Vue, tema light/dark).
### Changed
- `package.json`: export `./vue`, `adapters/` masuk `files`, `vue` sebagai peerDependency
  opsional (`^3.4.0`). `version` 0.8.1 → 0.9.0.

## [0.8.1] - 2026-07-22
### Added
- **Form validation** (`freeday-form.js`, `[data-fdy-validate]`) memakai Constraint Validation
  API di-wire ke error inline aksesibel: `aria-invalid` + pesan ter-`aria-describedby`,
  fokus ke field invalid pertama saat submit, re-validasi live tiap blur/input. Pesan
  custom `data-fdy-msg-*`, cocok antar-field `data-fdy-match`. Event `fdy-form-invalid`/
  `fdy-form-valid`, `window.FreedayForm`.
- **Password reveal + input mask** (`freeday-mask.js`): `[data-fdy-password]` tambah
  toggle tampil/sembunyi (memakai ulang chrome tombol input-group); `[data-fdy-mask]`
  format saat mengetik (`#` digit, `A` huruf, `*` alnum, sisanya literal), raw value di
  `dataset.fdyRaw` + event `fdy-mask`. `window.FreedayMask`.
- **Cascade select** (`cascade.css` + `freeday-cascade.js`, `[data-fdy-cascade]`):
  pemilih hierarki drill-down dari `<ul>` bersarang; cabang membuka level berikut, daun
  memilih (nilai = jalur lengkap), back/crumb + keyboard penuh. Event `fdy-cascade-change`,
  `window.FreedayCascade`.
- **Chip choice/filter** (`chip.css` + `freeday-chip.js`): chip interaktif
  (`fdy-chip--choice` / `fdy-chip--filter`, `<button aria-pressed>`) dalam grup
  `[data-fdy-chips]` (`data-single` = pilih-satu), plus wiring hapus untuk
  `.fdy-chip__remove`. Event `fdy-chip-change` / `fdy-chip-remove`, `window.FreedayChip`.
### Changed
- `.fdy-input`/`.fdy-textarea` kini juga menampilkan border error lewat
  `aria-invalid="true"` (bukan cuma kelas `--error`), jadi enhancer cukup toggle satu
  atribut aksesibel.

## [0.8.0] - 2026-07-22
### Added
- **Installable sebagai paket GitHub.** `npm i github:cahyo-dimas/freeday-ui-kit#v0.8.0`.
  `package.json` kini punya `exports`, `files`, `sideEffects`. Jalur import:
  `freeday/css` (token+komponen), `freeday` (semua enhancer), `freeday/tokens`,
  `freeday/css/components`, `freeday/enhancers/<nama>`.
- `dist/freeday.bundle.css` berisi token + komponen dalam satu file (satu import, anti-footgun
  "lupa token").
- Skrip rilis: lifecycle `version` build-ulang + `git add dist`; `prepack` build-ulang.
### Changed
- `version` 0.1.0 → 0.8.0 (mulai semver bersih; komponen baru berikutnya = rilis minor 0.8.x).

## [0.7.0] - 2026-07-22
### Added
- **Time picker** (`freeday-timepicker.js`, `[data-fdy-timepicker]`): trigger + popup daftar
  waktu (listbox WAI-ARIA), 24 jam, `data-step`/`data-min`/`data-max`, keyboard penuh.
- **Datetime picker** (`freeday-datetime.js`, `[data-fdy-datetimepicker]`): komposisi date +
  time, satu event `fdy-datetime-change` (`YYYY-MM-DDTHH:MM`).
- **Konvensi varian ikon**: `data-fdy-no-icon` / `<template data-fdy-icon>` di date/time/datetime
  picker; `fdy-combo--no-icon` + `.fdy-combo__icon` di select; contoh ikon depan di input-group.
- Test regresi kontras WCAG (`test/contrast.test.mjs`): audit graf token (light + dark),
  composite fill `-soft`, tegakkan 4.5:1 teks / 3:1 batas kontrol.
### Fixed
- **A11y (WCAG 1.4.11 & AA):** border kontrol form 1.55:1 → token `--color-control-border`
  (≥3:1); badge danger/info gelap di surface-3 → ramp baru red-300/blue-300; `text-subtle`
  sebagai teks nyata (header hari kalender, timestamp) → `text-muted`.
- **App-shell scroll:** header sticky via natural-scroll (sidebar + topbar `position:sticky`),
  mengganti pendekatan `--fill` yang menyisakan area putih saat scroll ke bawah.
- **Cross-browser:** `-webkit-backdrop-filter` untuk Safari; floor browser didokumentasikan
  (`color-mix()` → Chrome 111 / Safari 16.4 / Firefox 113).

## [0.6.0] dan sebelumnya
Lihat git tag `v0.2`…`v0.6`. Ringkas: pipeline token (`tokens.json` → CSS) + theming 3-sumbu,
app-shell/table/modal, 40+ komponen (form, feedback, navigasi, data, chart), enhancer JS
0-dependency, docs demo-site.
