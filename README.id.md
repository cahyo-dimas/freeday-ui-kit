# Freeday

[English](README.md) · **Bahasa Indonesia**

> **Lebih banyak _free day_ buat dev. UI kit-nya sudah siap pakai.**

[![Live docs](https://img.shields.io/badge/docs-live-2050d8?style=flat-square)](https://cahyo-dimas.github.io/freeday-ui-kit/)
[![Release](https://img.shields.io/badge/release-v4.8.0-0078d4?style=flat-square)](https://github.com/cahyo-dimas/freeday-ui-kit/tree/v4.8.0)

UI KIT yang token-driven & framework-agnostic. Satu sumber kebenaran untuk warna, tipografi,
spasi, dan komponen. Blueprint: `docs/superpowers/specs/2026-07-21-freeday-ui-kit-design.md`.
**Referensi hidup:** **[cahyo-dimas.github.io/freeday-ui-kit](https://cahyo-dimas.github.io/freeday-ui-kit/)**, atau buka `docs/index.html` langsung di browser.

> 🚀 **Baru mau pakai di project?** Langkah demi langkah per stack (HTML · Vue · React · Blazor): **[`docs/getting-started.md`](docs/getting-started.md)**.
>
> 📘 **Class apa saja yang ada, dan markup-nya?** Seluruh permukaan publik dalam satu file:
> **[`COMPONENTS.md`](COMPONENTS.md)**. **Kapan pakai yang mana:** **[`USAGE.md`](USAGE.md)**.
> Satu layar utuh yang sudah dirakit: **[`docs/reference-screen.html`](docs/reference-screen.html)**.
> Layar utuh dengan identitasnya sendiri, untuk disalin: **[`presets/`](presets/README.md)**, mulai dari `ledger`.
>
> 🤖 **Ngoding pakai AI agent (atau vibe code)?** Tak ada model yang tahu Freeday dari training, jadi
> berikan **[`docs/agent-onboarding.md`](docs/agent-onboarding.md)** (blok instruksi siap-tempel +
> tabel mapping migrasi).

## Build
```bash
node tokens/build.mjs   # tokens.json -> dist/freeday.tokens.css; bundel dist/freeday.css;
                        #   dist/freeday.bundle.css (token+komponen); salin dist/*.js + dist/freeday.js
npm test                # tes transformasi build + kontras WCAG (node:test)
```
`dist/` di-commit, jadi konsumen tak perlu build sendiri.

## Pakai di project

### Pertama: pintu masuk mana yang kamu pakai?

Sebagian besar Freeday itu markup + kelas `fdy-*` dan sama di mana pun. **Sebagian komponen
interaktif juga punya wrapper typed.** Di stack berikut, pakai wrapper-nya, bukan markup mentah +
enhancer:

| Stack-mu | Impor wrapper-nya dari | Binding |
|---|---|---|
| **Vue 3** | `@cahyo-dimas/freeday/vue` | `v-model` |
| **React 18/19** | `@cahyo-dimas/freeday/react` | `value` + `onChange` |
| **Blazor (net8.0)** | RCL `Freeday.Blazor` | `@bind-Value` |
| HTML statis · Svelte · template server-rendered | *(tanpa wrapper)* markup mentah + enhancer, di bawah | event `fdy-*` |

Wrapper-nya: `FdyCombo` · `FdyDatepicker` · `FdyMonthpicker` · `FdyDateRange` ·
`FdyTimepicker` · `FdyAutocomplete` · `FdyCascade` · `FdyCfl` · `FdyChart` · `FdyKanban` · `FdyCalendar` · `FdyTimeline` · `FdyTable` · `FdyModal` · `FdyDrawer` · `FdyPopover` · `FdyMenu` · `FdyResizer` ·
`FdyAppShell`. Menulis markup mentah untuk komponen-komponen ini di dalam Vue/React/Blazor *kelihatan* baik-baik saja pada mulanya, karena render
pertamanya memang benar. Setelah itu ia rusak diam-diam: DOM yang di-render framework belakangan tak pernah ter-hydrate, dan state widget
berakhir di DOM alih-alih di state framework-mu. Selebihnya (button, card, badge, alert, markup
tabel, layout, dan komponen interaktif yang tak punya wrapper) sama persis di semua stack. Untuk
yang terakhir, hydrate dengan `useFreeday` (Vue/React) atau `FreedayBlazor.initAll` (Blazor).
Panduan lengkap per stack: [`docs/getting-started.md`](docs/getting-started.md).

**Sebagai paket (Vue/React/Blazor/Vite, atau project apa pun yang punya bundler):**
```bash
npm i @cahyo-dimas/freeday
```
```js
import '@cahyo-dimas/freeday/css';   // token + komponen (satu file)
import '@cahyo-dimas/freeday';       // semua enhancer JS (auto-init [data-fdy-*])
// granular bila perlu: '@cahyo-dimas/freeday/tokens' · '@cahyo-dimas/freeday/css/components' · '@cahyo-dimas/freeday/enhancers/<nama>' · '@cahyo-dimas/freeday/media' (breakpoint @custom-media)
```
Set tema di root app: `<html data-theme="light" data-density="comfortable">`. `dist/` di-commit &
ter-publish → install tanpa build step; minify diserahkan ke bundler konsumen. Karena terbit di
**npm publik**, `npm ci` di CI jalan tanpa auth atau SSH key.

> **Dari source (tanpa registry):** `npm i github:cahyo-dimas/freeday-ui-kit`.

**Atau link file langsung (tanpa build):**

### 1. Sertakan CSS (wajib)
```html
<html lang="id" data-theme="light" data-density="comfortable">
<link rel="stylesheet" href="dist/freeday.tokens.css">  <!-- token: warna, spasi, dst -->
<link rel="stylesheet" href="dist/freeday.css">          <!-- komponen fdy-* -->
```
Kelas komponen berprefix `fdy-` (mis. `fdy-btn`, `fdy-card`, `fdy-badge`). Pakai langsung di
markup framework apa pun: Vue, React, Blazor, atau HTML polos.

> **⚠️ Muat font-nya sendiri. Paket ini tidak.** Token tipe menamai **Sora** / **IBM Plex Sans** /
> **JetBrains Mono** tapi Freeday tak membundel file font. Muat (mis. `@import '@fontsource/sora/700.css'`
> …) atau override `--font-display`/`--font-body`/`--font-mono`. Kalau tidak, kit jatuh ke fallback
> sistem dan terlihat "belum jadi". Detail: [`docs/getting-started.md`](docs/getting-started.md).

> **Token/role mana dipakai kapan → [`USAGE.md`](USAGE.md).** Freeday menjaga konsistensi *nilai*;
> `USAGE.md` = doktrin yang menjaga konsistensi *keputusan*: role tipe (`.fdy-title-page/-section/-card`),
> ritme spasi, elevasi, satu-primary-per-layar, palet kategorikal `--tone-1…8`, dan primitif komposisi
> halaman (`.fdy-page`, `.fdy-page-section`, `.fdy-stats`). Tiap app mulai di `.fdy-app`.

> **Scope: komponen + token, bukan layout.** Freeday punya komponen & design token; helper layout
> cuma `.fdy-hidden` / `.fdy-visually-hidden` plus primitif komposisi di atas. Layout grid dari layer-mu sendiri.
> Pasangkan dengan utility framework (Tailwind, UnoCSS…) mode **utilities-only, preflight OFF**
> (`base.css` Freeday = reset-nya). `base.css` itu reset *ringan* (tak me-reset margin `ul`/`ol`/`p`,
> jadi pakai `.fdy-list-reset` atau komponen list Freeday), dan skala spacing/radius/durasi adalah custom
> property publik (`--space-0`…`--space-24`, …) yang bisa jadi dasar theme utility-mu. Detail:
> [`docs/getting-started.md` §Core concepts](docs/getting-started.md).

> `.fdy-btn` **sudah** tombol primary. `.fdy-btn--primary` hanya dipakai bersama `--ghost`, untuk
> garis aksen; di tombol solid ia tidak mengubah apa pun. Modifier untuk varian lain: `--ghost`,
> `--danger`, `--text`, `--sm`, `--lg`, `--icon` (lihat `docs/index.html`).

### 2. Sertakan JS enhancer (opsional, 0 dependency)
Komponen interaktif (dropdown, tabs, tabel, choose-from-list, datepicker, upload, toast) butuh
JS. Dua cara:
```html
<!-- a) satu bundel semua enhancer -->
<script src="dist/freeday.js" defer></script>

<!-- b) atau pilih per-file yang dipakai saja -->
<script src="dist/freeday-select.js"     defer></script>  <!-- [data-fdy-combo] -->
<script src="dist/freeday-tabs.js"       defer></script>  <!-- [data-fdy-tabs] -->
<script src="dist/freeday-table.js"      defer></script>  <!-- [data-fdy-table] -->
<script src="dist/freeday-cfl.js"        defer></script>  <!-- [data-fdy-cfl] + <dialog> -->
<script src="dist/freeday-datepicker.js" defer></script>  <!-- [data-fdy-datepicker] -->
<script src="dist/freeday-upload.js"     defer></script>  <!-- [data-fdy-dropzone] -->
<script src="dist/freeday-toast.js"      defer></script>  <!-- Freeday.toast({...}) -->
```
Semua auto-init `[data-fdy-*]` saat `DOMContentLoaded`. Semuanya idempotent, dan tetap jadi markup
biasa kalau script-nya tak pernah dimuat.

| Enhancer | Hook markup | Event / API |
|---|---|---|
| `freeday-select` | `[data-fdy-combo]` | `fdy-change` `{value}` · `window.FreedayCombo` |
| `freeday-tabs` | `[data-fdy-tabs]` | `window.FreedayTabs` |
| `freeday-table` | `[data-fdy-table]` (+ `[data-fdy-filter]`, `[data-fdy-table-bulk]`) | `fdy-table-change` · `window.FreedayTable` |
| `freeday-cfl` | `[data-fdy-cfl]` → `<dialog>` | `fdy-cfl-select` `{row}`/`{rows}` · `window.FreedayCfl` |
| `freeday-datepicker` | `[data-fdy-datepicker]`, `[data-fdy-daterange]` | `fdy-datepicker-change` `{value,date}` · `window.FreedayDatepicker` |
| `freeday-timepicker` | `[data-fdy-timepicker]` | `fdy-time-select` `{value}` · `window.FreedayTimepicker` |
| `freeday-datetime` | `[data-fdy-datetimepicker]` | `fdy-datetime-change` `{date,time,value}` · `window.FreedayDatetime` |
| `freeday-cascade` | `[data-fdy-cascade]` (model `<ul>` bersarang) | `fdy-cascade-change` `{value,path,labels}` · `window.FreedayCascade` |
| `freeday-mask` | `[data-fdy-mask]`, `[data-fdy-password]` | `fdy-mask` `{value,raw}` · `window.FreedayMask` |
| `freeday-number` | `[data-fdy-number]` | — (native `input`/`change`) · `window.FreedayNumber` |
| `freeday-form` | `[data-fdy-validate]` (form) | `fdy-form-invalid`/`-valid` · `window.FreedayForm` |
| `freeday-chip` | `[data-fdy-chips]`, `.fdy-chip__remove` | `fdy-chip-change`/`fdy-chip-remove` · `window.FreedayChip` |
| `freeday-upload` | `[data-fdy-dropzone]` | `fdy-upload-add`/`-remove` · `window.FreedayUpload` |
| `freeday-toast` | — | `Freeday.toast({variant,title,message,timeout})` |

Tabel lebar (banyak kolom) butuh wrapper untuk scroll horizontal: bungkus `.fdy-table` dengan
`.fdy-table-wrap` (tabel biasa, sudah termasuk shell border + shadow) atau `.fdy-table-scroll`
(scroll polos tanpa shell, jadi jalan standalone maupun di dalam `.fdy-datatable` yang shell
border/shadow-nya sudah ada sendiri). Tanpa salah satu wrapper ini, tabel lebar akan overflow
container-nya, bukan scroll sendiri.

### 3. Theming: 5 sumbu lewat `data-*` di root
- `data-theme="light|dark"` me-redefinisi token semantic (bind ke state tema app-mu).
  Berlaku di **ancestor mana pun**, tak harus root: `<section data-theme="dark">` membalik region itu
  dan semua komponen di dalamnya ikut (lihat [`USAGE.md`](USAGE.md) §5b).
- `data-density="comfortable|compact|touch"` mengatur tinggi kontrol (`--control-h`): `compact` untuk layar padat data, `touch` (44px) untuk app yang dipakai di HP.
  Ini auto-apply hanya ke kontrol bawaan Freeday (button, input, combo, dst); komponen
  custom/hand-built harus baca `--control-h` sendiri (mis. `height: var(--control-h)`) supaya ikut
  menyusut/melebar saat `data-density` berubah.
- `data-style="soft|glass"` memilih gaya visual, `data-primary` satu dari 18 palet primary, dan
  `data-neutral="slate|grey|stone"` keluarga semua abu-abu. Pasang dua yang terakhir di `<html>`;
  di sebuah region hanya bersama `data-theme` (lihat [`USAGE.md`](USAGE.md) §0 dan §5b).
- Skala breakpoint (`sm`/`md`/`lg`/`xl` = 600/960/1280/1920px, sama dengan utilitas
  `src/components/breakpoints.css`) tersedia untuk app-mu dalam dua bahasa: `import { breakpoints }
  from '@cahyo-dimas/freeday/breakpoints'` untuk JS (`matchMedia`, varian utility), dan `@import
  '@cahyo-dimas/freeday/media'` untuk CSS, yang mendeklarasikan tiap lebar sebagai `@custom-media`
  sehingga sebuah rule ditulis `@media (--fdy-below-sm)`, bukan literal yang diketik ulang (butuh
  PostCSS; opt-in). Objeknya juga membawa dua lebar yang **bukan** anak tangga ramp dan tak boleh
  dibulatkan ke salah satunya: `nav` (721, saklar drawer↔sidebar milik shell) dan `filterbar` (640,
  tempat `.fdy-filterbar` menumpuk). Lihat [`COMPONENTS.md`](COMPONENTS.md) untuk apa yang diaturnya.

## Integrasi framework (SPA)
> **Peta library lengkap:** [`docs/integrations.md`](docs/integrations.md). Tiap area
> (form/validasi, chart, tabel, tanggal, overlay, dst) dipetakan ke library ekosistem yang biasa
> dipasang (Zod/Yup, Chart.js, TanStack Table, date-fns, Floating UI, …), plus cara
> menjembataninya + binding Vue/React/Blazor. Buka saat mulai project baru.

**Adapter siap pakai untuk Vue, React, dan Blazor.** Semua tipis: enhancer tetap sumber kebenaran,
adapter hanya hydrate + jembatani event. Tiap punya contoh layar **faktur** yang jalan:

```ts
// Vue 3: @cahyo-dimas/freeday/vue
import { useFreeday } from '@cahyo-dimas/freeday/vue';
const root = ref<HTMLElement | null>(null);
useFreeday(root);                     // @fdy-cascade-change="…" (detail bertipe)
```
```tsx
// React: @cahyo-dimas/freeday/react
import { useFreeday } from '@cahyo-dimas/freeday/react';
const root = useRef<HTMLDivElement>(null);
useFreeday(root);                     // event fdy-* bubbling → listen di root
```
```razor
@* Blazor: RCL Freeday.Blazor (net8.0), komponen native typed <FdyX> dengan @bind, 11/11 parity *@
@using Freeday.Blazor
<FdyCombo TValue="string" @bind-Value="_status" Options="_statusOptions" AriaLabelledby="lbl" />
<FdyTable TRow="Invoice" Columns="_cols" Rows="_rows" RowKey="@(i => i.Code)" PageSize="10" />
@* Fallback untuk markup mentah: interop window.FreedayBlazor.initAll / .on *@
```

| Framework | Adapter | Contoh jalan |
|---|---|---|
| Vue 3 | `@cahyo-dimas/freeday/vue` (`useFreeday` + komponen `v-model`) | [`examples/vue-faktur/`](examples/vue-faktur/) (`npm install && npm run dev`) |
| React 19 | `@cahyo-dimas/freeday/react` (`useFreeday` + komponen `value`/`onChange`) | [`examples/react-faktur/`](examples/react-faktur/) (`npm install && npm run dev`) |
| Blazor WASM (net8.0) | RCL `Freeday.Blazor` (`<FdyX>` + `@bind`) · interop `/blazor` | [`examples/blazor-faktur/`](examples/blazor-faktur/) (`dotnet run`) |

Peta library & pola lengkap: [`docs/integrations.md`](docs/integrations.md).

Enhancer auto-init sekali saat load. Untuk DOM yang dirender dinamis (Vue/React/Blazor):
- **Reuse enhancer:** setelah mount/route change, panggil `window.FreedayTable.initAll(el)` (atau
  `initAll()` global). Aman diulang, karena tiap init dijaga flag idempotent. Jembatani ke state framework
  lewat event yang dipancarkan (mis. dengarkan `fdy-cfl-select`, `fdy-datepicker-change`).
- **Atau re-implement:** tulis komponen framework sendiri, pertahankan **markup + kontrak ARIA +
  kelas `fdy-*`** yang sama (lihat `docs/index.html`). Enhancer adalah implementasi rujukan, bukan
  keharusan. Untuk choose-from-list, jadikan komponen terkontrol (`fetchPage` callback + server
  cache), jangan mirror ke store global.

## Aturan token: 3 lapis (jangan dilanggar)
```
Tier 1 PRIMITIVE  ramp mentah (--azure-600…), TAK PERNAH dipakai di komponen
Tier 2 SEMANTIC   peran (--color-primary, --color-surface…), berubah saat theme & re-brand
Tier 3 COMPONENT  --fdy-<komponen>-<prop>, opsional, override lokal
```
Komponen hanya menyentuh Tier 2/3. Butuh nilai baru → compose → extend modifier → baru create.

## Struktur repo
```
tokens/tokens.json     sumber sejati (edit di sini)
tokens/build.mjs       generator (Node murni, 0 dependency)
src/base.css           reset + utilitas
src/components/*.css    satu file per komponen (fdy-*)
src/*.js               enhancer JS opsional (rujukan, vanilla)
dist/                  hasil build (DI-COMMIT):
  freeday.tokens.css   token semantic (light/dark/compact)
  freeday.css          bundel semua komponen
  freeday.js           bundel semua enhancer (satu <script>)
  freeday-*.js         enhancer per-file
docs/index.html        referensi hidup / demo-site
```

## Inventaris komponen
- **Fondasi:** warna semantic, tipografi (Sora/IBM Plex Sans/JetBrains Mono), skala spasi 4px,
  radius & elevasi, motion, checklist aksesibilitas.
- **Aksi & form:** button, input (+error), input-group (mata uang/%/ikon), checkbox/radio/switch,
  **select `fdy-combo`** (APG), **autocomplete**, **cascade select** (hierarki drill-down),
  **choose-from-list** (field + dialog single/multi), **date / time / datetime picker**,
  **file upload** (dropzone + state per-berkas), **password reveal + input mask**,
  **form validation** (Constraint Validation API → error aksesibel).
- **Data:** table, **data table** (cari · sort · **filter per-kolom** teks/enum/angka · **bulk
  actions** · paginasi · seleksi), states (empty/loading/error).
- **Feedback:** alert, toast, tooltip. **Navigasi:** tabs, breadcrumb, pagination.
- **Tampilan:** card, badge, avatar, chip (default/hapus · choice · filter), description-list,
  progress, spinner, skeleton.
- **Layout:** app shell, accordion (native `<details>`), modal (native `<dialog>`), divider, kbd.

## Aksesibilitas
Kontras WCAG AA (terang & gelap), diaudit otomatis oleh `test/contrast.test.mjs`: menyelesaikan
graf token, meng-*composite* fill `-soft` semi-transparan di atas surface-nya, dan menegakkan tiap
pasangan (teks 4.5:1; border kontrol / ikon 3:1, WCAG 1.4.11). Border kontrol form pakai
`--color-control-border` (≥3:1); border dekoratif sengaja tetap terang. `:focus-visible` selalu
terlihat, HTML native dulu sebelum ARIA, komponen interaktif ikut pola WAI-ARIA APG, dan
`prefers-reduced-motion` dihormati. Status tak hanya lewat warna. Lihat section "Aksesibilitas" di
`docs/index.html`.

## Dukungan browser
**Chrome 105 · Safari 15.4 · Firefox 121.** Floor-nya ditentukan `:has()`, dan oleh generasi Safari
15.4 untuk native `<dialog>`/`::backdrop` dan `accent-color`. `conic-gradient` dan `scroll-snap`
lebih tua lagi.

`test/baseline.test.mjs` membaca tiga angka itu dari baris di atas, mengenumerasi fitur CSS yang
dipakai kedua stylesheet yang dikirim, dan gagal kalau salah satunya butuh rilis yang tak dijangkau
floor itu. Sebelum uji itu ada, floor-nya cuma kalimat yang tak bisa ditegakkan siapa pun, dan di
hari uji ini ditulis sudah ada lima rilis keluar dalam satu hari, empat di antaranya menambal cacat
Safari yang ketemu di iPhone 7 sesudah terkirim.

Dulu floor itu ditentukan `color-mix()` di Safari 16.4, dan sekarang tidak lagi. Harganya memang tak
pernah pantas: deklarasi yang mencampur sebuah token membawa `var()`, jadi ia dianggap sah saat
parse dan baru gagal saat computed-value, dan di jalur itu properti jatuh ke nilai *initial*-nya,
bukan ke baris cadangan di atasnya. Di iPhone yang mentok di iOS 15, 17 deklarasi `border-color`
berubah jadi `currentColor`, yaitu garis hitam tebal di hampir segalanya. Semua alpha di kit ini
sekarang ditulis `rgba(var(--color-primary-rgb), .26)`, warnanya sama dan sudah bisa diparse sejak
Safari 9; empat aturan yang memang tak bisa dijawab secara statis membawa pasangan `@supports` yang
sungguhan. `test/color-mix.test.mjs` menjaga agar yang berikutnya tetap jujur.

Yang paling baru dipakai kit ini memang melewati floor itu, dengan sengaja, dan tiap satunya
terdaftar di `test/baseline.test.mjs` beserta apa yang hilang di browser di bawah floor:

- `@container` di dialog choose-from-list dipagari `@supports`, dan satu media query lebar viewport
  menumpuk barisnya di bawahnya. Yang tak bisa dilihat cadangan itu adalah dialog sempit di dalam
  viewport lebar, yaitu panel yang didok di desktop, dan di situ dialognya tetap memakai tabel yang
  digulir seperti selama ini.
- `@starting-style` dan transisi `allow-discrete` menganimasikan modal dan drawer. Di bawah floor
  at-rule-nya dilewati dan shorthand-nya dibuang saat parse, jadi keduanya buka dan tutup tanpa
  animasi, selalu di keadaan akhirnya dan tak pernah separuh jalan.
- `text-wrap: balance` menyeimbangkan dua kelas judul. Tanpa itu judulnya patah di tempat ia patah
  sebelumnya.
- `overscroll-behavior: contain` menghentikan gulir di ujung nav dan di dua rail halaman yang
  sticky. Tanpa itu gulirnya lanjut ke halaman di belakangnya, seperti sebelum properti ini ada.
  Tidak ada gantinya di CSS di bawah Safari 16; pilihan lainnya scroll lock di JS, dan shell ini
  sengaja tidak melakukannya.
- `scrollbar-width: none` menyembunyikan scrollbar carousel, dengan `::-webkit-scrollbar` di
  sebelahnya yang mengerjakan hal sama untuk setiap WebKit di dalam floor.
- `100dvh` membatasi tinggi rail sticky di layar dari 960px. Safari sudah punya unit itu sejak rilis
  floor-nya sendiri, jadi satu-satunya mesin di dalam floor yang belum punya adalah tiga rilis
  Chrome sebelum unit itu mendarat di sana, dan di situ batasnya hilang dan aside yang panjang
  tumbuh melewati viewport alih-alih digulir di dalam dirinya.

Blur backdrop pakai `-webkit-backdrop-filter` + `backdrop-filter`, dan `user-select` membawa kembar
`-webkit-`-nya dengan cara yang sama. Uji yang sama menegaskan kedua pasangan itu aturan per aturan,
jadi properti standarnya tak pernah dikirim sendirian. Belum ada CSS build/autoprefixer, jadi
dukungan di bawah floor itu jadi tanggung jawab konsumen.

## Lisensi
[MIT](LICENSE) © 2026 Cahyo D. Kurnianto. Bebas dipakai, diubah, dan didistribusikan asal
menyertakan baris copyright + teks lisensi.
