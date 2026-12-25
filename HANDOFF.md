# Freeday — Status

Snapshot kondisi terkini repo. **Ini bukan changelog.** Riwayat per-versi ada di
[`CHANGELOG.md`](CHANGELOG.md); sumber-kebenaran desain (nilai token, keputusan, roadmap)
ada di [`docs/superpowers/specs/2026-07-21-freeday-ui-kit-design.md`](docs/superpowers/specs/2026-07-21-freeday-ui-kit-design.md).

> Berkas ini sempat mengingkari kalimat di atas: 419 barisnya berisi riwayat per-versi v1.24.0–v1.34.0,
> duplikat CHANGELOG, dan berhenti diperbarui 20 rilis sebelum 2.0.0. Snapshot basi lebih berbahaya
> daripada tak ada snapshot. Riwayat itu dibuang (2026-08-25), seperti yang sudah pernah dilakukan
> di v1.20.0 untuk alasan yang sama. Yang tersisa di sini hanya **keadaan sekarang**.

## Di mana kita sekarang

**`4.8.0`, preset identitas pertama `ledger`** (2026-12-25). Tanpa catatan app yang memicunya; owner memintanya.
`presets/ledger/` adalah layar buku besar lengkap untuk disalin, dengan identitasnya sendiri: violet di atas slate,
Plus Jakarta Sans yang di-host sendiri, ikon Lucide, dan ringkasan berbentuk persamaan buku besar. Layar yang sama
ada untuk Vue, React dan Blazor di `examples/*-presets`. Celah kit yang ditemukannya diperbaiki di rilis ini
(baris current tabel, kolom `nowrap` dan beku, bottom nav opsional di `FdyAppShell`, rail tersembunyi di
`.fdy-page__columns`, Escape di `FdyModal`, warna kategori di `.fdy-icon-chip`); sisanya dicatat di `NEXT-UP.md` §2.

**`4.7.2`, angka lebar rentang tanggal di `COMPONENTS.md`** (2026-12-18). Tanpa catatan app, hanya dokumentasi.
Lebar rentang tanggal satu field kini hasil ukur di Chrome, dan saran `--w-xl` di filterbar tetap.

**`4.7.1`, docs dan contoh tanpa error** (2026-12-18). Tanpa catatan app. Docs live kosong sejak 4.6.0 karena satu
script gagal di-parse, dan contoh Vue dan React tak bisa dipasang. Setelah perbaikannya, setiap halaman docs
harus tergambar tanpa error di Chrome sungguhan, setiap tautan docs harus menunjuk ke tempat yang ada, dan CI membangun
ketiga contoh.

**`4.7.0`, tanggal mengikuti `lang` terdekat** (2026-12-17). Catatan app: region dengan `lang` sendiri kini mendapat
tanggal dalam bahasanya. Timeline, kalender dan datepicker membaca `lang` setiap kali menggambar dan menggambar ulang
sendiri saat `lang` berubah, jadi app bisa mengganti bahasa tanpa memuat ulang. Baris `LOCALE` di `NEXT-UP.md` §5
sudah ditutup.

**`4.6.2`, perbaikan bridge `FdyTimeline` Blazor** (2026-12-17). Tanpa catatan app. Error app dari filter remote
yang datang setelah abort kini sampai ke kit; pembatalan lewat token `Cancellation` milik panggilan itu sendiri
selesai tanpa error.

**`4.6.1`, perbaikan `FdyTimeline`** (2026-12-17). Tanpa catatan app. Seleksi yang disimpan wrapper sendiri tidak
lagi melempar saat app membuang tipe yang sedang ditekan; seleksi yang dikirim parent tetap divalidasi.

**`4.6.0`, wrapper timeline aktivitas** (2026-12-17). Catatan app: hari di feed bukan lagi landmark, chip saringan
mati selama load more, `onFilter` remote menerima `AbortSignal`, dan di Blazor pembatalan yang bukan dari token
`Cancellation` harus dilempar ulang sebagai exception lain. `FdyTimeline` kini ada untuk Vue, React dan Blazor, dan
promise-nya baru selesai setelah framework menggambar jawaban. Pegangan resize yang terangkat memakai tampilan fokus di
setiap input, `--fdy-resizer-ring` mengatur cincinnya, dan `FdyResizer` serta `FdyAppShell` Blazor kini bisa mengganti
kalimat lift. Baris `LOCALE` di `NEXT-UP.md` §5 masih terbuka.

**`4.5.0`, timeline aktivitas** (2026-12-15). Tanpa catatan app yang wajib. `.fdy-timeline-feed` dengan
`freeday-timeline.js` menggambar riwayat record atau feed aktivitas: satu daftar per hari, saringan jenis event lokal
atau remote, dan "Load more" yang mengurus status sibuk, fokus dan live region untuk app.
`@cahyo-dimas/freeday/timeline-layout` (`groupByDay`) mengelompokkan per hari di stack mana pun. Wrapper Vue, React dan
Blazor menyusul di 4.6.0; tiga keputusan yang harus diambil sebelum itu ada di `NEXT-UP.md` §5.

**`4.4.0`, ubah ukuran tanpa seret** (2026-12-14). Catatan app terpenting: halaman yang memuat enhancer satu per satu
dengan `data-fdy-app-resizable` kini juga butuh `freeday-resizer.js`. Kedua pegangan resize lolos WCAG 2.5.7: klik
pegangan untuk mengangkatnya, lalu klik tempat tepinya harus berada. Escape atau fokus yang pindah membatalkan, dan
live region mengumumkan setiap langkahnya. Pegangan sidebar shell kini berjalan di atas `FreedayResizer` dan
`bindPaneResizer`, jadi aturan resize ditulis sekali per lapis. Blazor belum bisa mengganti kalimat lift, dan pegangan
yang terangkat di layar sentuh belum tampil beda; keduanya ada di `NEXT-UP.md` §2.

**`4.3.0`, pegangan resize 24px, noir terang, card sebagai kontrol, sapuan modifier** (2026-12-14). Tanpa catatan
app. Hit area `.fdy-resizer` dan `.fdy-app__resizer` kini `--target-min` (24px, token baru), memanjang hanya ke sisi
sesudah garis supaya scrollbar panel sebelumnya tetap bisa diklik. Noir terang punya wash terpilih sendiri (`soft` di
`$primaries`), jadi opsi terpilih tidak lagi sewarna dengan highlight `surface-3`. `.fdy-card--button` me-reset
padding peramban, dan `.fdy-card--interactive` yang `disabled` ikut meredup. Sapuan `#15` membetulkan tujuh belas
deskripsi modifier di `COMPONENTS.md`. Yang belum dikerjakan dicatat di `NEXT-UP.md` §2.

**`4.2.0`, header menu, pengubah ukuran panel, chart dan daftar untuk panel** (2026-12-08). Catatan `#149` sampai
`#154`. `FdyMenu` punya header berisi konten bebas di atas item dan grup berlabel untuk beberapa set radio;
`triggerDisabled` ada di `FdyMenu` dan `FdyPopover`. Handle resize punya knob tampilan dan varian aksen, dan
`.fdy-resizer` dengan `freeday-resizer.js` melebarkan panel mana pun, dengan `FdyResizer` bertipe untuk Vue, React dan
Blazor. Chart XY membaca `--fdy-chart-plot-ratio` dan `--fdy-chart-plot-max-h`, `format="count"` membuat tick bilangan
bulat, dan `neutral` jadi nama warna untuk kategori yang bukan kabar baik atau buruk. `.fdy-list--flush` dan grup baris
dipakai untuk daftar yang mengisi panel. Tombol number field ikut menyesuaikan saat nilainya diisi kode. Sisa review
yang tidak memblokir dicatat di `NEXT-UP.md` §2.

**`4.1.0`, region shell, header halaman, peran item menu** (2026-12-08). Catatan `#146`, `#147` dan `#148`, ditambah
knob scrim atas permintaan owner. `FdyAppShell` bisa tanpa judul, tanpa topbar (tombol nav milik app lewat
`data-fdy-app-toggle`), dengan banner dan main tanpa padding, dan sidebar-nya bisa dilebarkan: handle `separator`
milik kit, lebar disimpan app lewat `sidebarWidth` atau `FreedayAppShell.setWidth`, dilaporkan sekali saat berhenti.
`.fdy-page__header` membungkus di `--fdy-page-heading-min`. Enhancer menu mengenal `menuitemradio` dan
`menuitemcheckbox`, mengirim permintaan yang bisa dibatalkan (`fdy-menu-open`, `-close`, `-select`) dan punya
`FreedayMenu.open/close`; di atasnya ada `FdyMenu` bertipe untuk Vue, React dan Blazor, dengan `triggerLabel` seperti
`FdyPopover`. Modal dan drawer membaca `--fdy-modal-scrim` dan `--fdy-modal-scrim-blur`; tanpa keduanya scrim sama
seperti 4.0. Sisa review yang tidak memblokir dicatat di `NEXT-UP.md` §2.

**`4.0.0`, bawaan yang tenang** (2026-12-08). Catatan `#145` dan isi `NEXT-UP.md` §4. Aksen kini hanya muncul di
yang memang ditekan atau penting: `.fdy-btn--ghost`, `.fdy-badge` dan `.fdy-avatar` tanpa modifier jadi netral, dan
`--primary` di ketiganya mengembalikan tampilan 3.x. `.fdy-table` hanya memberi hover pada baris
`.fdy-table__row--activatable` (`#16`); `--hover-all` / `hoverAll` / `HoverAll` mengembalikan hover di semua baris, dan
baris CFL tetap punya hover sendiri. Month mode `FdyDatepicker` (`mode`, `Mode`, `FdyDatepickerMode`) dihapus dari
ketiga wrapper; `FdyMonthpicker` penggantinya. `--chart-1` tetap lepas dari `data-primary`, alasannya di `USAGE.md`.
Ghost di `.fdy-appbar--primary` kini memegang tinta dan hover-nya sendiri, termasuk dengan `--primary`.

Konvensi usang, ditulis di sini karena uji yang dulu memuatnya ikut terhapus bersama month mode: API yang akan
dibuang ditandai di type, `@deprecated` di JSDoc prop (Vue, React) dan `[Obsolete]` di member (Blazor), dengan
pesan yang menyebut penggantinya. Ia tetap berjalan sampai major berikutnya, lalu dihapus dengan baris "Untuk app"
di CHANGELOG yang menyebut efeknya saat runtime.

**`3.39.1`, dua perbaikan dari app konsumen** (2026-12-07). `FdyCalendar.vue` lolos `vue-tsc` dengan `strict: true`
(`#144`), dan `<img>` di `.fdy-app__brand-mark` setinggi 1.5rem dengan lebar mengikuti gambarnya (`#143`). CI kini
menjalankan `npm run typecheck:vue` dari `tools/vue-strict/`, dengan TypeScript 5.9 sendiri.

**`3.39.0`, memindah acara di kalender** (2026-12-07). Fitur 2 dari daftar owner, bagian ketiga dan terakhir, jadi
kalender acara selesai. Acara dipindah ke tanggal lain lewat seret (600px ke atas), tombol Pindah dengan papan ketik,
atau ketukan, dengan veto app lewat `fdy-calendar-lift`, `fdy-calendar-move-check` dan `fdy-calendar-move`. Inti
`shiftCalendarDates`/`applyCalendarMove` punya cermin C# di atas fixture yang sama, dan wrapper Vue, React dan Blazor
memakai `movable`/`canMove`/`move` (`Movable`/`CanMove`/`OnMove`). Ikut juga penanda limit di meter (`#142`) dan
sapuan nama app konsumen dari berkas publik. Fitur 3 dan 4 menunggu kebutuhan dari app.

**`3.38.0`, tombol netral dan tombol sukses** (2026-12-07). Empat catatan dari app konsumen (`#138` sampai `#141`),
CSS dan token saja: `.fdy-btn--neutral`, `.fdy-btn--success` dengan tokennya, `<img>` di `.fdy-appbar__brand`, dan
veil tombol primary yang mengikuti tintanya (`--color-primary-veil-rgb`), karena veil hitam di bawah tinta gelap
menurunkan label sepuluh pasangan palet dan tema ke bawah AA. Gerbang kontras kini mengukur tepi gradien.
`Freeday.confirm()` kini memakai `--neutral` untuk tombol tolaknya. Uji `browser/button-tones.mjs` membandingkan warna
hasil hitung dengan tokennya di bawah `amber` dan fill `deep`. Memindah acara bergeser ke 3.39.0.

**`3.37.0`, wrapper `FdyCalendar`** (2026-12-06). Fitur 2 dari daftar owner, bagian kedua dari tiga.
`FdyCalendar<T>` di Vue, React dan Blazor merender markup kalender 3.36.0 dari props lewat inti layout yang sama.
`month` dan `view` terkendali, event `open` dan `day`, dan "hari ini" di Blazor dibaca dari browser lewat
`FreedayBlazor.today()`. Uji paritas `browser/calendar-wrappers.mjs` membandingkan DOM wrapper dengan `render`.
Berikutnya memindah acara (3.39.0).

**`3.36.0`, kalender acara, jalur vanilla** (2026-12-05). Fitur 2 dari daftar owner, bagian pertama dari tiga.
`.fdy-calendar` dengan tampilan Bulan dan Agenda, `FreedayCalendar.render`/`init`/`openDay`, inti layout
`@cahyo-dimas/freeday/calendar-layout` dengan cermin C# `FdyCalendarLayout` di atas fixture yang sama, dan
`FreedayBlazor.calendarOn`/`today()`. Semua tanggal berupa jam dinding tanpa zona. Berikutnya wrapper
`FdyCalendar` (3.37.0), lalu memindah acara (3.38.0).

**`3.35.0`, kosakata level** (2026-12-05), `#134` dari app konsumen yang sama. `.fdy-status` (titik dan teks),
`.fdy-icon-chip` (glyph di lingkaran soft), `.fdy-meter` (bar bertumpuk), serta slot `.fdy-stat__status` dan
`.fdy-stat__meter`. Ketiganya memakai modifier badge (`--success`, `--warning`, `--danger`, `--info`, tanpa
modifier berarti netral). Hanya CSS, tanpa wrapper.

**`3.34.0`, swimlane dan kolom yang bisa dilipat** (2026-12-05). Papan kanban kini punya lajur (baris
"Unassigned", kunci lajur, grup lajur di menu, pemilih lajur di HP) dan kolom yang bisa dilipat, di
keempat stack. `applyBoardMove` kini melempar error untuk perpindahan berlajur tanpa `laneOf`. Fitur 1 dari
daftar owner selesai; berikutnya fitur 2, kalender acara.

**`3.33.0`, tiga catatan lagi dari app yang sama** (2026-12-04), `#135`–`#137`. Token
`--fdy-stat-value-size` untuk ukuran nilai stat, `.fdy-link` pada `<button>`, dan koreksi dokumentasi
`--fdy-frame-max` (lebar konten tanpa gutter; saran 92rem di 3.32.0 seharusnya 89rem). Catatan status dot
dan chip ikon level terkirim di 3.35.0.

**`3.32.0`, catatan dari sebuah app konsumen** (2026-12-04). Tujuh catatan, `#127`–`#133`, dikirim app
sebagai #103–#109. Ada panel popover baru (`.fdy-popover` dan `FdyPopover` di Vue, React, dan Blazor) yang
tetap terbuka selama pilihan diubah, dan pasangan `.fdy-frame` / `.fdy-appbar--framed` yang menyejajarkan
app bar dengan konten berlebar maksimum. Baris daftar yang sedang dibuka memakai `aria-current`. Hook
MSBuild Blazor di getting-started kini menyajikan CSS kit sejak build bersih dan publish pertama. Soft gelap
noir kini wash 16%, terpisah dari highlight `surface-3`.

**`3.31.0`, catatan dari sebuah app konsumen** (2026-12-03). Tiga catatan, `#124`–`#126`.
`usePopover` Vue mengukur ulang panel yang disembunyikan dengan `v-show`. Ada `.fdy-nav--fit` untuk nav
pendek di atas nav yang menggulir. Kotak ikon (`.fdy-nav__icon`, `.fdy-bottomnav__icon`, dan
`.fdy-icon` sebagai pembungkus) sekarang menengahkan isinya.

**`3.30.1`, tambalan** (2026-12-01). `FdyKanban.vue` mengimpor `useFreeday.js` tanpa tipe, dan
`vue-tsc` app yang ketat menolaknya (TS7016). Deklarasinya kini punya berkas sendiri, dan
`test/wrapper-imports.test.mjs` menjaga agar setiap impor relatif wrapper bertipe.

**`3.30.0`, terbit** (2026-12-01). `FdyKanban<T>` di Vue, React dan Blazor di atas
papan 3.29, `applyBoardMove` (dan `FdyBoard.ApplyMove`) untuk hitungan posisi, aturan alur status
`data-transitions`, dan `canMove` per kartu.

**`3.29.0`, terbit** (2026-11-29). Papan kanban, fitur 1 dari permintaan owner:
`freeday-board.js` di atas sortable bergrup. Kartu diseret utuh dengan mouse maupun tekan-tahan di layar
sentuh, kolom punya hitungan dan batas WIP, ada menu "Move to…" dan isian cepat tambah kartu, plus
`FreedayBlazor.boardOn`. Wrapper bertipe `FdyKanban` menyusul di 3.30, swimlane dan lipat kolom di 3.31.

**`3.28.0`, terbit** (2026-11-27). Sortable bergrup, fitur 0 dari permintaan owner:
butir pindah antar-daftar lewat seret, papan ketik (angkat-lalu-jatuhkan) dan `move()`, dengan veto
sebelum dijatuhkan, gulir otomatis, dan `FreedayBlazor.sortOn` untuk Blazor. Berikutnya: kanban.

**`3.27.0`, terbit** (2026-11-27). Carousel: dua tekanan cepat berpindah dua
slide, autoplay menghormati fokus dan reduced motion. Audit state machine `#123` selesai.

**`3.26.0`, terbit** (2026-11-27). Pohon `FdyCascade` Blazor didorong lewat
`FreedayCascade.setNodes`; kelas "nilai dan opsi dari host" dari audit `#123` kini tertutup.

**`3.25.0`, terbit** (2026-11-27). Nilai dari host di enam wrapper Blazor
lewat `setValue`/`setRange`/`setOptions` yang senyap di enhancer, teks bebas autocomplete Blazor,
dan opsi autocomplete mentah yang dibaca ulang. Sisa kelasnya: pohon `FdyCascade` (`NEXT-UP.md` §1).

**`3.24.0`, terbit** (2026-11-27). Hasil audit state machine implisit:
`useLoad` baru di Vue/React, dan sembilan cacat dari kelas yang sama (CFL tiga stack, tabel yang
berputar me-render, modal/drawer yang menyimpang dari `<dialog>`, Escape datepicker, stepper,
upload, reset form, Escape filter tabel). Sisanya di `NEXT-UP.md`.

**`3.23.0`, terbit** (2026-11-26). Empat catatan dari sebuah app konsumen: `useFreeday`
kini mengamati subtree-nya, jadi formulir yang dipasang komponen anak ikut tervalidasi (§29);
`.fdy-link` dan `--muted` (§30); tab yang berganti menjadi pemilih di wadah 40rem ke bawah
lewat `.fdy-tabs--picker-narrow` (§31); dan `<h1>` layar rujukan yang tidak lagi hilang di HP.
Pembungkus bertipe `FdyTabs` sengaja belum dibuat, alasannya di CHANGELOG.

**`3.22.0`, terbit** (2026-11-24). Tiga tambahan untuk app yang dipakai di HP:
`data-density="touch"` (kontrol 44px), `data-primary-fill="deep"` (isian shade 700 dengan label putih,
hanya tema terang) dan `.fdy-actionbar` (aksi di atas navigasi bawah), ditambah `USAGE.md` §8 Mobile.
Satu perbaikan ikut: tujuh palet bertinta gelap menampilkan label putih di bawah pengaturan gelap OS.
Tanpa atribut baru keluarannya sama dengan 3.21.0, dijaga `test/token-snapshot.test.mjs` (yang kini
mengizinkan satu kunci tambahan, `--primary-700-rgb`, di blok palet). Rencana berikutnya ada di `NEXT-UP.md`.

**`3.21.0`, terbit** (2026-11-20). Sebuah app kini memutuskan tampilannya sendiri. Sumbu kelima `data-neutral` (`slate` bawaan, `grey`, `stone`)
berdampingan dengan `data-primary`, `data-style`, `data-density`, dan `data-theme`. Kontrak
identitas, apa yang dimiliki app dan brief yang diisi sebelum layar pertama, ada di `USAGE.md` §0;
tabel komposisi 15 arketipe ada di `USAGE.md` §7b. Tanpa `data-neutral` keluarannya sama dengan
3.20.0, dijaga `test/token-snapshot.test.mjs`. Rencana kerja berikutnya ada di `NEXT-UP.md`.

Bagian di bawah ini adalah catatan rilis lama dan belum disapu; yang berlaku hanya paragraf ini.

**`3.10.0`, disiapkan dan menunggu tag** (2026-10-26). Isi 3.9.4: setiap transisi dinetralkan di bawah Reduce Motion lewat satu aturan di base.css, sesudah tiga rilis menambalnya satu per satu dan hitungan 9 dari 56 menghentikan polanya. Belum terbit saat baris ini ditulis; yang
sudah ada di `main` adalah commit versinya. 3.9.0 sudah terbit, 2026-10-26T02:42:52Z.

Isi 3.9.3 dalam satu kalimat: **perbaikan 3.9.2 kalah spesifisitas dan penjaganya hijau untuknya**
(`#089`). Penetralan reduced-motion memakai `.fdy-app__backdrop` (0,1,0) sementara keadaan
terbukanya (0,2,0) juga mendeklarasikan transisi, jadi ia menang saat tertutup dan kalah saat
terbuka. Keempat selektor kini dinetralkan, dan penjaganya menuntut selektor yang SAMA PERSIS
sehingga spesifisitasnya terjaga oleh konstruksi.

**Pelajaran yang mahal:** kelas bug ini ternyata dapat direproduksi di laptop. Chrome ikut menjepit
durasi ke 1e-06s di bawah `emulateMedia({ reducedMotion: 'reduce' })`. Sepanjang penyelidikan ini
dicatat sebaliknya, dan andai emulasinya dicoba lebih awal, dua rilis yang gagal tidak perlu
terjadi.

Isi 3.9.2 dalam satu kalimat: **satu setelan aksesibilitas, dan sebuah scrim yang tak terlihat
tetapi tetap menangkap tap** (`#088`). WebKit memaksa durasi transisi ke satu mikrodetik di bawah
Reduce Motion, dan pada durasi itu transisinya tidak pernah berjalan: propertinya tersangkut di
nilai awal. Backdrop mengatur `pointer-events` di aturan yang sama, jadi yang tersisa scrim tak
terlihat yang menangkap tap. Layar yang tinggal redup dan navigasi yang butuh dua ketukan ternyata
satu sebab. Sidebar sudah dinetralkan sejak lama; backdrop dan `.fdy-chart__tip` terlewat.

**Yang perlu diingat dari cara ini ditemukan:** tiga hipotesis gugur karena diukur, bukan karena
berubah pikiran, dan yang menyelesaikannya halaman diagnostik yang dideploy ke perangkat pemilik
lalu dibaca lewat foto. Tak satu pun dari ini dapat ditemukan dari laptop, dan tak satu pun uji kit
akan pernah menangkapnya tanpa setelan aksesibilitas itu menyala.

Isi 3.9.1 dalam satu kalimat: **satu properti yang tidak boleh ditransisikan, dan sebuah HP yang
membuktikannya** (`#087`). Scrim drawer tinggal tercat di iPhone 7 sesudah drawer ditutup, sampai
halaman dimuat ulang. Yang membuatnya terbaca bukan penalaran melainkan halaman diagnostik yang
mencetak gaya terhitung di perangkat itu: `--nav-open` sudah lepas, sidebar sudah di luar layar,
`pointer-events` sudah `none`, dan backdrop tetap `opacity=1 visibility=visible`. Sebabnya
`visibility` ditransisikan sebagai properti beranimasi; Safari kadang tidak pernah menjalankan fade
`opacity` yang menyertainya. Diganti pola jeda. Penjaganya statis, sebab mesin yang bisa melihat
cacat ini bukan mesin yang menjalankan uji kit.

**Pelajaran yang terulang:** ini bentuk cacat yang sama dengan `#057`, masuk lewat pintu yang sama,
dan lolos karena alasan yang sama. Dua kali sekarang, dan dua-duanya ditemukan sebuah HP milik
pemilik app, bukan suite. Uji peramban kit berjalan di Chromium saja; `playwright` dengan WebKit ada
di CI app konsumen tetapi tidak di repo ini.

Isi 3.9.0 dalam satu kalimat: **tiga penambahan dari ukuran universal, dan lima cacat yang ditemukan
oleh penambahan itu** (`#080`–`#086`). Pemiliknya memutuskan batas kit lawan app ditentukan oleh
apakah sesuatu bisa diadaptasi universal, bukan oleh jumlah pemanggil hari ini, dan di bawah ukuran
itu beberapa hal yang tadinya dicatat sebagai selera pemakai ternyata pekerjaan kit.

Yang membuatnya tumbuh dari tiga jadi tujuh: satu algoritma posisi panel hidup di **empat salinan**,
dan `#079` di 3.8.0 memperbaiki satu di antaranya. Salinan bertipe membawa cacat yang sama untuk
delapan komponen. Salinan keempat di enhancer tabel memecah paritas begitu salinan bertipe
dibetulkan. Memindahkan panel filter ke tempat yang benar membuka dua hal lagi, dan satu di antaranya
sudah terkirim ke pengguna sejak lama tanpa pernah dilaporkan: panel filter pada tabel di dalam modal
terbuka, tergambar, lalu menolak segala masukan, sebab `showModal()` membuat segalanya di luar
subtree dialog `inert` dan panel itu menempel ke `document.body`.

Satu keputusan dibalik satu jam sesudah terbit. `mode="month"` dari 3.8.0 membuat satu prop membawa
dua format dengan prop LAIN yang memilih format mana, jadi `FdyMonthpicker` lahir dan `mode` ditandai
usang, tetap bekerja sampai 4.0 dengan uji paritas sel demi sel yang menjaga janji itu. Repo ini
belum pernah memensiunkan apa pun, jadi mekanismenya ditetapkan di sini: tipe dan bukan prosa, satu
per stack, masing-masing wajib menyebut penggantinya, dijaga uji. Detail di CHANGELOG.

**Yang paling penting dibawa ke rilis berikutnya.** Pemiliknya memilih menyatukan **ketiga** salinan
`place()` yang kini identik baris per baris, termasuk jalur mentah. Dua adapter saja setengah hari
dan risiko rendah lewat `adapters/core/popover.js`; jalur mentah menuntut merombak kontrak "src
ditulis tangan, dist salinannya" plus tahap inline di `tokens/build.mjs`, satu sampai dua hari dan
risiko menengah, sebab `src/freeday-popover.js` IIFE yang menugaskan `window.FreedayPopover`,
`src/*.js` sengaja tak ada di `files`, dan satu baris `import` akan tersalin ke `dist/` lalu meledak
di 40-an fixture bertag `<script src>`. Dikerjakan sebagai cabang tersendiri sesudah 3.9.0 terbit,
supaya rilis berisi tujuh butir tidak jadi rilis yang mustahil di-bisect.

Dua lubang teks yang tercatat lengkap dengan nomor baris, keduanya tertutup di ketiga adapter
sekaligus sehingga bukan asimetri melainkan permukaan API baru: **dua belas string di panel filter
kolom** (`Contains text`, `Show values`, `Value range`, `Min`, `Max`, `Date range`, `From`, `To`,
`Reset`, `Close`, plus dua aria), yang menutupnya mendorong prop `FdyTable` melewati 50 dan menuntut
keputusan bentuk prop datar lawan objek `filterText`; dan **`aria-label="Search results"`** di
`FdyCfl` Vue dan React, di mana Blazor memakai `@Title`, sehingga kedua jalan keluarnya melanggar
sesuatu.

Utang yang dibawa rilis ini. Yang lama: floor dukungan di README diaudit dari fitur yang dipakai dan
belum pernah dijalankan di Safari 15.4 sungguhan; dan
`examples/blazor-faktur/wwwroot/freeday/freeday.bundle.css` masih memuat 86 `color-mix()` sebab ia
salinan vendored yang tidak dilacak git.

**Utang yang lunas di 3.9.1:** suite peramban tidak lagi goyah. `setViewport` di
`browser/harness.mjs` menunggu `sleep(120)` sesudah mengubah metrik perangkat, dan 120ms cukup di
laptop menganggur tetapi tidak selalu cukup di runner CI. Pengukuran yang terlalu cepat membaca
media query LAMA, jadi yang jatuh adalah assertion mana pun yang kebetulan kalah balapan, berbeda
tiap jalanan. Itu menahan rilis 3.9.1 dua kali, dengan dua uji berbeda di berkas yang sama, sebelum
sebabnya dicari alih-alih diulang. Sekarang ia menunggu `window.innerWidth` dan `innerHeight`
benar-benar sama dengan yang diminta, lalu dua `requestAnimationFrame` supaya satu frame dicat
terhadap gaya baru, dan melempar kalau ukurannya tak pernah datang. Sebelas berkas uji memakai
`setViewport`, jadi keempat berkas yang dulu goyah ikut sembuh.

Yang baru:

- **Skill `/humanizer:humanizer` tidak tersedia sebagai tool di sesi subagen.** Tiga agen
  melaporkannya terpisah. Pluginnya ada di disk tetapi tak ada tool untuk memanggilnya, jadi aturan
  CLAUDE.md repo ini secara harfiah tidak bisa dipenuhi subagen; ketiganya membaca `SKILL.md`
  langsung dan menerapkannya tangan.
- **`grep $'[—–]'` di zsh mencocokkan per BYTE**, jadi ia salah menuduh `‹` dan `›` (U+2039/203A)
  sebagai en dash. Verifikasi dash harus membaca UTF-8, misalnya lewat Python.
- **`parseISOMonth` menerima `YYYY-MM-DD` di prop nilai**, bukan cuma di batas, jadi
  `FdyMonthpicker` yang diberi `'2026-10-21'` menampilkan Oktober 2026 dan diam. Diwarisi dari
  `mode="month"`, yang dihapus di 4.0.0 bersama uji paritasnya, jadi mengetatkannya kini murni
  keputusan perilaku dan butuh catatan "Untuk app".
- **`FdyMonthpicker` tidak punya uji peramban Blazor.** Empat bUnit membuktikan seed dan binding,
  dan jalur render sesungguhnya enhancer yang sudah diuji, tetapi `FdyMonthpicker.razor` tak pernah
  dijalankan di peramban sungguhan walau `browser/blazor-server.mjs` ada.
- **Tidak ada penjaga yang menuntut penerusan prop teks pita kaki tetap lengkap** kalau
  `FdyTableFooter` menambah prop kedelapan. Penjaganya harus memaafkan `page`, `pageSizes` dan
  `onPageChange`, dan daftar pemaafan yang tumbuh adalah penjaga yang berhenti menjaga.


Gerbang untuk 3.9.2, lokal: `node --test` **133/133**, `npm run test:browser` **206/206**,
`npm run typecheck:react` bersih, `npm run test:blazor` **39/39**. Setiap perilaku baru diverifikasi
dengan mutasi. Satu pelajaran harness: mutasi pada file Blazor yang dipulihkan dengan mtime lamanya
membuat MSBuild menganggap DLL mutan masih terbaru, jadi bUnit merah setelah pemulihan. File yang
dipulihkan harus disentuh (`touch`) sebelum build berikutnya.

Docs live sempat tertinggal satu rilis: Pages masih menyajikan 3.4.0 sampai 22 Okt, karena push 3.5.0
tidak memicu build Pages (build terakhir dari `eff5134`, 7 Sep). Cek situs live setelah setiap rilis,
jangan anggap push sudah cukup.

---

Isi 3.5.0 dalam satu kalimat: **satu angka yang hanya bisa ditemukan dengan membaca stylesheet
kit, dan tak ada cara membagi angka itu ke app lewat CSS** (`#058`, dari
dua app konsumen independen). Keduanya berakar pada satu kenyataan: `@media` tak bisa membaca custom
property, jadi breakpoint kit hanya hidup sebagai literal dan app mengetik ulang literal itu.
`.fdy-filterbar` menumpuk di **640** — bukan anak tangga ramp, dan sengaja **tidak** dipindahkan
karena 640 adalah lebar telepon-lanskap yang nyata; ia **dinamai** (`breakpoints.filterbar`), sebab
menyelaraskan rule app ke `sm` merusak 600–640px. Dan `@cahyo-dimas/freeday/media` kini membagi
seluruh skala sebagai `@custom-media`, **di-generate** dari `tokens/breakpoints.mjs` supaya kedua
paruhnya tak mungkin berbeda pendapat. Opt-in, nol rule, tidak ikut bundle. Detail di CHANGELOG.

Gerbang untuk 3.5.0, lokal: `node --test` **122/122**, `npm run test:browser` **116/116** (25 spec),
`npm run typecheck:react` bersih, `npm run test:blazor` **22/22**. Tiga gerbang baru diverifikasi
dengan **mutasi**: 640 digeser di `filterbar.css`, 599.98 digeser di `breakpoints.css`, dan
`dist/freeday.media.css` dibiarkan basi — ketiganya merah, lalu hijau lagi setelah dipulihkan.
Bundle tak berubah satu rule pun (hanya komentar), jadi tak ada perilaku terender yang bergeser.

---

Isi 3.4.0 dalam satu kalimat: **tiga hal yang hanya terlihat setelah sebuah app bertemu telepon
sungguhan** (`#057`, dari sebuah app konsumen) — backdrop yang tak menerima tap di Safari iOS
sehingga drawer tak bisa ditutup sama sekali, bilah navigasi bawah yang tak pernah ada padahal
hampir semua aplikasi telepon memakainya, dan tombol nav yang selalu di pojok tersulit dijangkau
ibu jari. Ketiganya **tidak dapat direproduksi di Chromium** — bukan karena ujinya kurang,
melainkan karena mesin peramban di laptop tidak berperilaku seperti Safari di HP, dan laptop tidak
punya ibu jari. Detail di CHANGELOG.

Gerbang untuk 3.4.0, lokal: `node --test` **119/119**, `npm run test:browser` **116/116** (25 spec,
`browser/bottom-nav.mjs` baru). Uji backdrop diverifikasi dengan mutasi: `cursor:pointer` dilepas,
ujinya merah.

---

Isi 3.3.0 dalam satu kalimat: **tiga kemampuan yang sudah ada di kit dan tak ada yang bisa
memintanya** — `FdyCfl` yang hanya bisa dibuka oleh field-nya sendiri (`#054`), cap `.fdy-field`
yang hanya bisa dilepas oleh `.fdy-form-grid` (`#055` §1), dan `.fdy-nav--flat` yang ada sejak 1.1.0
tapi dijelaskan salah di COMPONENTS.md (`#055` §3). Detail di CHANGELOG.

Gerbang untuk 3.3.0, lokal **dan** di runner: `node --test` **119/119**, `npm run test:browser`
**108/108** (24 spec), `npm run typecheck:react` bersih, `npm run test:blazor` **21/21**. Empat
gerbang baru diverifikasi dengan **mutasi**, satu per satu.

---

Snapshot rilis sebelumnya, `3.2.0` (2026-08-28), disimpan karena catatan kegagalan gerbangnya
masih berlaku. Waktu itu ketiga perintah yang sama dijalankan dan menjawab `3.2.0`; isi tarballnya
diperiksa dari registry, dan keempat perubahan 3.2.0 ada di dalamnya — `box-shadow` inset di `.fdy-tabs__list`, blok
`@container fdy-cfl`, `--color-text-subtle: var(--slate-450)` di scope gelap, dan `'wide' | 'cfl'`
di `FdyModal`. Sebelum ini `latest` = `3.1.0`.

Catatan kecil pada perintah ketiga: **sertakan `/docs/`**. Root Pages hanya stub 301-byte dengan
`<meta http-equiv="refresh">`, dan meta refresh bukan redirect HTTP, jadi `curl -L` pada root ikut
berhenti di sana dan grep versinya pulang kosong — yang terbaca persis seperti Pages belum terbit.

**3.1.0 ditolak gerbangnya tiga kali sebelum lolos, dan tak satu pun menerbitkan apa pun.**
Layak dicatat karena dua di antaranya bukan cacat kit: (1) guard baru menjumlahkan piksel yang sudah
dibulatkan sendiri-sendiri, `302` lawan `301` — hanya terlihat di runner, karena Chrome stable di
mesin dev berbagi font dengan Chromium-nya; (2) race stepper yang sudah merah sejak `3817482`;
(3) Chrome tak pernah hidup di runner. Nomor 1 diperbaiki, nomor 3 kini di-retry oleh harness, dan
nomor 2 **masih terbuka** — lihat §Yang diketahui dan belum diselesaikan.

Rilis terakhir, dan apa artinya bagi konsumen:

- **3.2.0: dua cacat yang tak bisa dipotret, dan satu komponen yang akhirnya muat di 420px.**
  `improvement-notes` #052 dan #053. Strip tab menggulung 1px karena `overflow-x:auto` tak bisa
  meminta satu sumbu saja — dan scrollport yang sama **memotong** separuh bawah underline tab aktif,
  jadi garis 2px itu selama ini terkirim 1px; keduanya hilang begitu garis strip jadi `box-shadow`
  inset. `--color-text-subtle` gelap naik ke `slate-450` (4.02 → **4.88:1** di `--color-surface`),
  karena tier dekoratif itu dipakai untuk placeholder kit sendiri. `FdyCfl` menata barisnya sebagai
  list di bawah container 30rem — **container query, nol prop baru**, jadi keempat stack dapat
  sekaligus. Plus `size="cfl"` di `FdyModal`. Aditif seluruhnya untuk konsumen 3.1.x, kecuali satu
  hal yang perlu dibaca: konsumen yang menyembunyikan garis strip tab dengan `border-bottom:0`
  sekarang harus memakai `box-shadow:none`.
- **3.1.0: lebar yang tak kelihatan di DOM.** Dua cacat dari layar sungguhan
  (`improvement-notes` #050, #051). Kontrol di dalam `.fdy-field` kini selebar field-nya — cap
  `22rem`-nya dulu hanya dilepas di `.fdy-filterbar`, untuk dua dari empat kontrol, jadi toolbar
  dengan field `26rem` menyembunyikan **64px ruang mati di dalam field** dan `gap:var(--space-3)`
  terbaca 76px. Plus `.fdy-stats--inline`, strip KPI yang memeluk angkanya: `.fdy-stat` bawaan
  `container-type:inline-size`, jadi ia **tak menyumbang lebar intrinsik**, dan header yang
  me-retrack grid-nya ke konten dapat tiga track nol. Keduanya aditif untuk konsumen 3.0.x.
- **3.0.0: adopsi back-office.** Tujuh item dari spec `2026-08-26`: row selection terkontrol di 4
  stack · `.fdy-table--striped` · `Freeday.busy()` · stepper `is-error` + Lanjut yang bisa ditolak ·
  mode nav overlay di layar lebar · **sumbu palet primary 18 pilihan** · **sumbu gaya
  `soft`/`glass`**. Seluruhnya **aditif** — konsumen 2.x naik tanpa mengubah satu baris; nomor mayor
  diambil sebagai keputusan pemilik untuk membuka lini ini, dan alasannya tertulis di CHANGELOG.
  Suite baru: `npm run test:blazor-server`, host Blazor Server sungguhan, yang menutup `NEXT-UP` #2.
- **2.0.0: enhancer vanilla berbahasa Inggris.** 39 string di 9 enhancer, plus fallback locale
  datepicker (`lang || 'en'`) yang menentukan nama bulan/hari. **Breaking** untuk app Indonesia di
  jalur mentah; migrasinya atribut, bukan fork: `data-fdy-text-<key>` (dan `<html lang="id">` untuk
  tanggal).
- **2.1.0: permukaan typed akhirnya terdokumentasi, dan dijaga.** `singleRow()` (narrowing
  `FdyCfl` untuk Vue/React), 12 tabel `### Props — <FdyX>` di COMPONENTS.md, kontrak
  `FdyTableColumn`, plus kebijakan "tipe publik yang melebar = breaking" di kepala CHANGELOG.
  Empat guard baru menahan semuanya, dan dua di antaranya menemukan kebasian yang sudah berumur
  satu rilis mayor: `FdyAppShell` absen dari empat daftar wrapper.
- **2.2.0: jalur mentah menyusul apa yang Vue/React implementasi sendiri.** `disabled`/`readonly`/
  `invalid` di datepicker & cascade (CSS-nya sudah menata ketiganya sejak awal, enhancer-nya tak
  pernah menyetel), `setState()` di empat enhancer, label kalender jadi overridable, dan paritas
  prop Blazor untuk empat picker. Ikut terangkat: `Seri 1` dan `Maks`, dua string Indonesia yang
  masih terbit setelah 2.0.0, ketahuan saat guard string dibalik dari "cari baris yang menulis ke
  DOM" jadi "baca setiap literal".

## Yang terjaga, dan seberapa

```
npm test                 119 test  · node --test, gerbang default, tanpa browser
npm run test:browser     108 test  · 24 spec, Chrome sungguhan (fokus/pointer/piksel/AX tree)
npm run typecheck:react  tsc --noEmit
npm run test:blazor      21 test  · bUnit, komponen Blazor dirender sungguhan
npm run test:blazor-server 4 test  · Blazor Server SUNGGUHAN + prerender, lewat CDP
```

- **Blazor akhirnya punya gerbang perilaku** (2026-08-25). Sebelumnya hanya `dotnet build`, yaitu
  kompilasi, untuk 12 komponen, termasuk `FdyAppShell` yang merekonsiliasi binding dua arah dengan
  enhancer JS. `test/blazor/` sengaja di luar `adapters/`, yang ikut terkirim ke npm.
- **Test browser kini jalan di CI** (`.github/workflows/ci.yml`, sejak 2026-08-24) di tiap push, dan
  `publish.yml` memanggilnya sebagai gerbang, jadi tag dengan guard merah tak pernah sampai ke npm.
  Job-nya **mengasersikan jumlahnya sendiri**: `node --test` keluar 0 untuk suite yang mem-skip
  semuanya, jadi "hijau" dan "guard-nya jalan" adalah dua fakta berbeda.
- **Kalau CI merah, baca anotasinya, bukan lognya.** `ci.yml` mengubah tiap baris `not ok` jadi
  `::error::`, dan anotasi terbaca **tanpa autentikasi**:
  `curl .../actions/runs/<id>/jobs` → ambil `check_run_url` → `curl <check_run_url>/annotations`.
  Unduhan log mentah butuh hak admin dan akan menjawab 403. Satu putaran penuh 2026-08-26 hilang
  karena menduga-duga alih-alih memanggil endpoint itu.
- **Engine sengaja berbeda**: CI memakai Chrome stable bawaan runner (yang dipakai konsumen), lokal
  memakai Chromium 133 dari cache puppeteer. `CHROME_BIN=<Chrome mana pun>` bisa dipakai langsung.
- **CI menjalankan Chrome berjendela di bawah Xvfb** (`CHROME_HEADFUL=1`) sejak 3.37.0, dalam tiga shard
  `--test-shard` yang masing-masing punya display `xvfb-run` sendiri. Alasannya: Chrome 158.0.8127.108 dalam mode
  headless kehilangan event `close` dialog setelah satu Escape, sedangkan mode berjendela tidak. Jangan kembalikan ke
  satu display: tanpa window manager, Chrome yang berbagi display saling merebut fokus, dan percobaan pertama gagal
  42 dari 609 tes, dengan tes yang berbeda tiap kali. Di Mac, `CHROME_HEADFUL=1` bisa gagal sesekali di
  `modal-locked.mjs` karena jendela yang tertutup jendela lain menunda event `close` sampai sekitar 330 ms, lebih
  lama dari jeda 150 ms di spec itu.
- Paralelisme suite dibatasi `--test-concurrency=3`: delapan Chrome tidak lebih cepat dari tiga
  (terukur 66s vs 64s), hanya lebih goyah.

## Rilis

```bash
npm version patch|minor|major   # bump + build + git add dist, bikin tag
git push --follow-tags          # CI jalan; publish.yml menerbitkan lewat OIDC
```

Tanpa token, tanpa OTP, dengan provenance SLSA. Token 2FA-bypass **tidak** dipakai lagi, karena npm sedang
membatasinya ([gh.io/npm-gat-bypass2fa-deprecation](https://gh.io/npm-gat-bypass2fa-deprecation)).

## Lihat hasilnya

- **Live:** [cahyo-dimas.github.io/freeday-ui-kit](https://cahyo-dimas.github.io/freeday-ui-kit/)
- **Lokal:** buka `docs/index.html` langsung di browser (font Google via internet; ada fallback)
- **Pakai di project:** `npm i @cahyo-dimas/freeday`, panduan di
  [`README.md`](README.md) & [`docs/getting-started.md`](docs/getting-started.md)

## Lokasi

- `tokens/tokens.json` · `tokens/build.mjs` · pipeline token (Tier-1/2/3)
- `src/components/*.css` (49) + `src/freeday-*.js` (27 enhancer) authored · `dist/` hasil build (di-commit)
- `adapters/{vue,react,blazor}/` integrasi framework · `adapters/core/` logika lintas-adapter
  (`table-model.js`, `app-shell.js`) · `examples/*-faktur/` bukti pakai
- `browser/` spec + fixture + harness CDP (tak ikut di-ship; jumlahnya ada di blok gerbang di atas, satu tempat saja)
- `COMPONENTS.md` seluruh class publik · `USAGE.md` doktrin · `docs/agent-onboarding.md` untuk AI agent
- `docs/index.html` demo-site · `docs/reference-screen.html` 1 layar utuh · `getting-started.md` · `integrations.md`
- `docs/superpowers/specs/` spec/blueprint (sumber-kebenaran desain)
- `improvement-notes/` friksi dari app nyata; **tak pernah di-commit** (hook pre-commit memblokir)
- `reference/` material input, tak pernah di-ship

## Yang diketahui dan belum diselesaikan

- `docs/index.html` berprosa Indonesia dengan toggle ID→EN untuk chrome demo-nya sendiri; toggle itu
  tak menjangkau string enhancer, jadi sejak 2.0.0 mode Indonesia mencampur. Sengaja dibiarkan, karena
  halaman itu bertugas menunjukkan default kit yang sebenarnya.
- **Job browser di CI kadang gagal karena Chrome-nya tak pernah hidup**, bukan karena kodenya:
  `error: 'Chrome never wrote DevToolsActivePort'`, lalu lima sampai enam test berkoordinat ikut
  merah sebagai korban. Terlihat 2026-08-26: run `CI` di `main` merah karena ini, sementara run
  `Publish` menjalankan suite yang sama pada commit yang sama dan hijau, beberapa menit berselang.
  **Cara membedakannya cuma satu: baca anotasinya.** `ci.yml` menganotasikan baris
  `error:`/`expected`/`actual` dari diagnostik TAP, bukan cuma nama test — persis supaya kegagalan
  peluncuran browser tak lagi terbaca seperti regresi.
  **Sejak 3.1.0 saran "jalankan ulang job-nya" tak lagi jadi langkah pertama:** `browser/harness.mjs`
  mencoba peluncuran tiga kali, masing-masing dengan profil sendiri (profil setengah jadi adalah
  alasan peluncuran berikutnya ikut gagal), dan `stdio` stderr Chrome tak lagi dibuang — kalau ketiga
  percobaan habis, errornya menyebut `(attempt 3 of 3), chrome said: …`. Diuji dua arah dengan binary
  tiruan yang bisa disuruh gagal. Peluncuran bukan asersi; mengulanginya tak melemahkan apa pun.
  Kalau tetap merah setelah tiga percobaan, itu bukan lagi flake — baca apa kata Chrome.
- **Anotasi CI pernah menyebut angka tanpa menyebut asersinya.** `error:` TAP adalah block scalar
  begitu pesannya multi-baris, dan `assert.equal` selalu menambahkan `\n\n2 !== 1`, jadi setiap pesan
  asersi nyata datang sebagai `error: |-` dengan teksnya di bawah — dan teks itu dulu dibuang. Sebuah
  run bisa bilang `expected 1, actual 2` untuk test yang punya empat asersi `=== 1`. Diperbaiki di
  3.1.0; kalau menambah ekstraksi baru, uji terhadap TAP sungguhan dari kegagalan yang dipaksa, bukan
  terhadap TAP yang dibayangkan.
- **`stepper: a refused guard leaves the panel exactly where it was` masih bisa merah di runner.**
  `expected 1, actual 2` — panelnya maju padahal guard menolak. Sudah merah di `3817482` dan sekali
  lagi saat memotong 3.1.0, jadi `1549278` (yang mengejar race `settle`) belum menutupnya. **Tidak
  tereproduksi** di mesin dev: tidak di kedua engine, tidak di `--test-concurrency=3`, tidak di 4 run
  paralel, dan tidak dengan stylesheet digelembungkan ke 20MB untuk melebarkan jendela sebelum script
  inline fixture jalan — di percobaan terakhir itu `window.mode` justru sudah tersetel saat kondisi
  tunggu lama terpenuhi, jadi hipotesis "mode ditimpa" **tidak berlaku**. Yang sudah dilakukan:
  kedua spec stepper berhenti menunggu `.fdy-step.is-active` (markup statis, benar sejak parser
  melewatinya, membuktikan nol) dan kini menunggu `fdyStepperReady` + `window.asked`. Itu bukan
  perbaikan yang terbukti — run hijau berikutnya bukan bukti. Kalau muncul lagi, anotasinya sekarang
  akan menyebut asersi yang mana; mulai dari situ.

## Selanjutnya

Backlog aktif ada di **[`NEXT-UP.md`](NEXT-UP.md)**. Dua item yang pemicunya sudah datang, #8
(perilaku app-shell) dan #6 (bahasa default), **selesai** di 1.53.0/1.54.0/2.0.0. Dua catatan
friksi yang masih terbuka, `improvement-notes` #040 (kontrak kolom typed tak ada di COMPONENTS.md)
dan #045 (tipe emit `FdyCfl` melebar tanpa diumumkan), ditutup 2026-08-25 dan menunggu 2.1.0.

`improvement-notes` #050 dan #051 ditutup 2026-08-27 dan **terbit di 3.1.0**.

Sikap default tetap: **tunggu demand**. Tapi malam 24–25 Agustus 2026 memberi satu pelajaran yang
layak dibawa: **NEXT-UP sendiri bisa basi**. #6 menuliskan "bikin hook override" sebagai pilihan,
padahal hook itu sudah dikirim di 1.39.0; #8 menyebut label datepicker Indonesia yang ternyata sudah
Inggris. Verifikasi ulang klaim sebuah item sebelum menjadikannya alasan bekerja.
