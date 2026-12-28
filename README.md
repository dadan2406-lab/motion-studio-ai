# Motion Studio AI

Aplikasi Next.js untuk menyimpan dan mengelola prompt motion dengan autentikasi Supabase.

## Menjalankan aplikasi

1. Pasang dependensi dengan `npm install`.
2. Salin `.env.example` menjadi `.env.local`, lalu isi URL project Supabase, publishable/anon key, `SUPABASE_SERVICE_ROLE_KEY`, `OPENAI_API_KEY`, Midtrans Sandbox Server Key, Signature Secret Key, dan Client Key. Pastikan service role key berasal dari project yang sama dengan URL Supabase. Simpan semua key rahasia tanpa prefix `NEXT_PUBLIC_`; hanya Client Key Midtrans yang menggunakan prefix tersebut.
3. Untuk database baru, jalankan `supabase/schema.sql` melalui **Supabase Dashboard → SQL Editor**. Schema dasar mengaktifkan RLS dan memasang guard database untuk batas project Free serta `visual_prompt`. Untuk database yang sudah ada, terapkan file migration yang belum dijalankan secara berurutan; jangan menjalankan ulang seluruh `schema.sql`. Tabel `subscriptions` diperbarui oleh webhook setelah pembayaran terverifikasi.
4. Di **Authentication → URL Configuration**, tambahkan `http://localhost:3000/auth/callback` ke daftar Redirect URLs. Tambahkan URL deployment Vercel saat deploy.
5. Jalankan `npm run dev`, lalu buka [http://localhost:3000](http://localhost:3000).

Login memakai tautan email (OTP/magic link). Row Level Security memastikan setiap pengguna hanya dapat mengakses project miliknya sendiri. Paket Free mendapat storyboard template dan export JSON; OpenAI Storyboard, Visual Prompt Generator, dan export PDF memerlukan subscription `pro` berstatus `active`. API memeriksa sesi, kepemilikan project, serta subscription di server. Trigger database pada schema baru dan migration `supabase/migrations/20261226000000_pro_visual_prompt_guard.sql` mencegah pengguna Free menambah, mengubah, atau menghapus nilai `visual_prompt` melalui update langsung ke Supabase. Tabel `profiles` dibuat otomatis saat pengguna baru mendaftar.

Untuk menerima notifikasi pembayaran, daftarkan URL deployment `/api/midtrans/webhook` sebagai **Payment Notification URL** pada pengaturan Midtrans Sandbox. Endpoint memverifikasi signature menggunakan `MIDTRANS_SIGNATURE_SECRET_KEY` (SHA-512 dari `order_id + status_code + gross_amount + Signature Secret Key`) sebelum mengubah status payment log atau mengaktifkan paket Pro. `MIDTRANS_SERVER_KEY` digunakan untuk autentikasi API Midtrans; key tersebut berbeda dari Signature Secret Key.

Jika webhook tidak tersinkron, administrator dengan email Supabase Auth terverifikasi yang tercantum pada `MIDTRANS_SYNC_ADMIN_EMAILS` (pisahkan beberapa email dengan koma) dapat mengirim `POST /api/admin/midtrans/sync` dengan body `{ "order_id": "..." }`. Endpoint ini mengambil status dari Midtrans Sandbox Status API, memverifikasi order ID, nominal, status, dan fraud status sebelum mengubah payment log atau subscription. Endpoint tidak menerima status pembayaran dari klien. Simpan daftar email dan semua key rahasia hanya di environment server.

## Pemeriksaan

Gunakan `npm run lint`, `npx tsc --noEmit`, dan `npm run build`.

### Pengujian keamanan production

Runner terpisah tersedia melalui `npm run test:production-security`. Runner hanya menargetkan `https://motion-studio-ai-sandy.vercel.app` dan meminta `RUN_PRODUCTION_SECURITY_TESTS=1` sebagai pengaman. Tanpa sesi, runner menguji status 401 untuk ketiga endpoint. Dengan sesi akun uji dan ID project yang diizinkan, runner juga menguji GET export PDF untuk Free (403), project milik akun lain (404 atau 403), dan Pro Active (200). Runner tidak mencetak cookie atau isi response.

Atur variabel berikut melalui secret manager atau environment shell sementara; jangan simpan session cookie di repository, file `.env`, log, atau command history:

- `SECURITY_TEST_FREE_COOKIE`: header Cookie sesi akun Free yang aktif.
- `SECURITY_TEST_FREE_PROJECT_ID`: UUID project milik akun Free.
- `SECURITY_TEST_PRO_COOKIE`: header Cookie sesi akun Pro Active.
- `SECURITY_TEST_PRO_PROJECT_ID`: UUID project milik akun Pro.
- `SECURITY_TEST_OTHER_PROJECT_ID`: UUID project uji yang memang diizinkan tetapi dimiliki akun lain.

Di PowerShell, setelah variabel sesi disediakan secara aman, jalankan:

```powershell
$env:RUN_PRODUCTION_SECURITY_TESTS = '1'
npm.cmd run test:production-security
```

Request POST terautentikasi ke AI Storyboard dan Visual Prompt tidak pernah dikirim ke production: Storyboard dapat memanggil OpenAI berbayar dan menyimpan perubahan, sedangkan Visual Prompt mengubah storyboard. Test runner melaporkan kasus-kasus ini sebagai `BLOCKED`; gunakan mock pada Vitest atau staging dengan provider dan penyimpanan yang di-mock untuk mengujinya. Batas jumlah project Free/Pro dan export JSON juga tidak diuji oleh runner ini karena memerlukan operasi data atau berada di luar tiga route yang diaudit.
