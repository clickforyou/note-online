# สมุดโน้ต (note-online)

แอปจดโน้ตออนไลน์ — การ์ดหลายสี, มุมมองรายวัน + ปฏิทิน, ล็อกอินด้วย Supabase Auth
สร้างด้วย **Next.js 16 (App Router) + React 19 + Tailwind v4 + Supabase**

## ฟีเจอร์

- เพิ่ม / แก้ไข / ลบ / คัดลอกโน้ต
- เลือกสีการ์ด 5 สี (เหลือง เขียว ชมพู ฟ้า ม่วง)
- แสดงเวลา "แก้ไขล่าสุด" แบบไทย
- มุมมอง **รายวัน** (การ์ด grid) และ **ปฏิทิน** (จัดโน้ตตามวันที่แก้ไข)
- ล็อกอิน / สมัครสมาชิกด้วยอีเมล + รหัสผ่าน (Supabase Auth)
- Row Level Security — ผู้ใช้เห็นเฉพาะโน้ตของตัวเอง

## ตั้งค่า (ทำครั้งเดียว)

### 1) ตัวแปรแวดล้อม

คัดลอก `.env.example` เป็น `.env.local` แล้วใส่ค่า (โปรเจกต์นี้ตั้งค่าไว้แล้วใน `.env.local`)

```
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon key>
```

### 2) สร้างตารางบน Supabase  ⚠️ ต้องทำก่อนใช้งาน

เปิด Supabase Dashboard → **SQL Editor** → New query → วางเนื้อหาไฟล์
[`supabase/schema.sql`](supabase/schema.sql) → **Run**

### 3) (แนะนำ) ปิดยืนยันอีเมลตอนพัฒนา

Dashboard → **Authentication → Providers → Email** → ปิด *Confirm email*
เพื่อให้สมัครแล้วเข้าใช้งานได้ทันทีโดยไม่ต้องยืนยันอีเมล

## รัน

```bash
npm install
npm run dev      # http://localhost:3000
```

เปิดเว็บ → สมัครสมาชิก → เริ่มจดโน้ตได้เลย

## โครงสร้าง

```
app/
  layout.tsx          ฟอนต์ไทย + metadata
  page.tsx            หน้าหลัก (server) ตรวจ auth + โหลดโน้ต
  login/page.tsx      หน้า login / สมัครสมาชิก
components/
  NoteBoard.tsx       ตัวหลัก: header, สลับมุมมอง, CRUD
  NewNoteCard.tsx     กล่องเพิ่มโน้ตใหม่
  NoteCard.tsx        การ์ดโน้ต (แก้ไข/สี/คัดลอก/ลบ)
  CalendarView.tsx    มุมมองปฏิทิน
  ColorDots.tsx       ตัวเลือกสี
lib/
  supabase/           client / server / proxy (auth)
  types.ts            Note type + พาเลตต์สี
  date.ts             ฟอร์แมตวันที่ไทย
proxy.ts              รีเฟรช session + guard เส้นทาง
supabase/schema.sql   ตาราง notes + RLS
```
