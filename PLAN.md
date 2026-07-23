# PLAN.md — สรุปโน้ต Dashboard Redesign

แผนรื้อ note-online เป็น **dashboard shell** (ตาม mockup 2026-07-22) + เพิ่ม 4 ฟีเจอร์:
Tags, Favorites/Archive/Trash, Dark mode, Command palette (Ctrl+K)

> หลักการ: ทำเป็นเฟส แต่ละเฟส build ผ่าน + ใช้งานได้จริงก่อนไปเฟสถัดไป
> ของเดิม (การ์ด, สี, ปักหมุด, done, due, รูป, แชร์, ขยาย modal, density) เอามาใช้ต่อทั้งหมด

---

## Phase 0 — DB migration (`supabase/006_dashboard.sql`)  ✅ โค้ดเสร็จ · ⚠️ รอรันบน Supabase

- [x] `notes` เพิ่มคอลัมน์: `favorite`, `archived`, `deleted_at` (+ index)
- [x] ตาราง `tags`: `id, user_id, name, color, created_at` + unique(user_id, lower(name)) + RLS
- [x] ตาราง `note_tags`: `note_id, tag_id` (PK คู่) + RLS ผ่านความเป็นเจ้าของ note
- [x] TS types: `Note` เพิ่ม 3 ฟิลด์ + `Tag`/`TagColor`/`TAG_COLORS` ใน `lib/types.ts`
- [ ] **รัน `supabase/006_dashboard.sql` บน Supabase SQL Editor** (ผมรันแทนไม่ได้ — มีแค่ anon key)
- [ ] หมายเหตุ: query โน้ตปกติต้อง `deleted_at is null` เสมอ (จะทำใน Phase 1/2)

---

## Phase 1 — App Shell (sidebar + topbar)  ✅ เสร็จ (build ผ่าน)

- [x] `components/shell/Sidebar.tsx` — เมนู All/Favorites/Today/Pinned/Archive/Trash (นับเลข) + กลุ่ม "มุมมอง" (ปฏิทิน/แชร์กับฉัน/ฉันแชร์ไป) + Tags placeholder + storage meter + โปรไฟล์+logout + ยุบได้บนมือถือ (drawer)
- [x] `components/shell/TopBar.tsx` — ค้นหากลาง (hint Ctrl+K) + theme toggle (placeholder) + กระดิ่ง (placeholder) + ปุ่ม **งานใหม่** (เปิด composer modal)
- [x] `components/shell/StatCards.tsx` — All/Pinned/Today/Archived/Favorites (คลิกนำทาง)
- [x] `components/shell/SortMenu.tsx` — อัปเดต/สร้างล่าสุด/ใกล้ครบกำหนด/ชื่อ
- [x] รื้อ `NoteBoard` → shell layout (sidebar คงที่ + main scroll), `view`→`section` (9 sections), เพิ่ม sort + compose modal + empty states, คงฟีเจอร์เดิมครบ (แชร์/ขยาย/รูป/density/calendar)
- [~] FilterChips (This Week/Images/Passwords) — **ยกไป Phase 2** (Phase 1 ใช้ color filter เดิมไปก่อน)
- [ ] หมายเหตุ: Favorites/Archive/Trash ยังว่าง (ต้องมี action ใน Phase 2 ถึงจะมีข้อมูล)

---

## Phase 2 — Favorites / Archive / Trash + มุมมอง/ฟิลเตอร์  ✅ เสร็จ (build ผ่าน)

- [x] Card: ปุ่มดาว (favorite) + เมนู `⋮` (kebab) = เก็บถาวร/เอาออกจากคลัง + ลบ(→trash); โหมด trash = badge + กู้คืน/ลบถาวร, content ล็อก
- [x] Action: `toggleFavorite`, `archiveNote`, `trashNote` (set deleted_at), `restoreNote`, `deleteForever` (hard+confirm), `emptyTrash`
- [x] มุมมองตาม sidebar ทำงานจริง (All/Favorites/Today/Pinned/Archive/Trash) — ล็อกกรอง deleted/archived ถูกต้อง
- [x] Stat cards + ตัวเลข sidebar นับตามสถานะจริง
- [x] Sort menu ทำงาน + quick chips: **รูปภาพ / สัปดาห์นี้** (Passwords ข้ามเพราะไม่มี type)
- [x] wire actions เข้า NoteCard/CalendarView/detail modal/sharedby ครบ
- [ ] (ตัวเลือก) auto-purge trash > 30 วัน — ไว้ทีหลัง

---

## Phase 3 — Tags 🏷️  ✅ เสร็จ (build ผ่าน)

- [x] `components/TagPicker.tsx` — popover ติด/ถอด tag บนโน้ต + สร้างแท็กเร็ว (ในการ์ด + detail modal)
- [x] `components/TagManager.tsx` — modal สร้าง (ชื่อ+สี 8 สี), rename (inline), เปลี่ยนสี (คลิก dot วน), ลบ (confirm inline)
- [x] ชิป tag บนการ์ด (สีตาม TAG_COLORS) + ปุ่มเอาออก
- [x] กรองด้วย tag จาก sidebar (คลิก tag → section=all + filter, title โชว์ชื่อแท็ก)
- [x] นับจำนวนโน้ตต่อ tag (sidebar + TagManager)
- [x] โหลด tags + note_tags ใน `page.tsx`; state + handlers (create/rename/setColor/delete/toggleNoteTag) optimistic ใน NoteBoard

---

## Phase 4 — Dark mode 🌙  ✅ เสร็จ (build ผ่าน)

- [x] Tailwind v4 `@custom-variant dark` (class strategy) + `.dark` vars ใน globals.css
- [x] toggle (light/dark) ใน TopBar (moon/sun) + persist `note-theme` + respect system + **inline script กัน FOUC** ใน layout.tsx
- [x] ไล่เติม `dark:` ทั่ว chrome: Sidebar/TopBar/StatCards/SortMenu/NoteBoard(shell,toolbar,empty states,modals)/CalendarView/ConfirmDialog/ShareDialog/TagManager/TagPicker/NoteCard(kebab menu)/login
- [x] การ์ดโน้ตคงสีพาสเทล (ตั้งใจ — สติกเกอร์เรืองบนพื้นมืด, ตัวอักษร slate เข้มอ่านได้)
- [~] ปรับพาสเทลเข้มพิเศษสำหรับ dark — ข้าม (พาสเทลเดิมอ่านได้ดี); ตรวจ contrast เพิ่มได้ภายหลัง

---

## Phase 5 — Command palette (Ctrl+K) ⌨️  ✅ เสร็จ (build ผ่าน)

- [x] `components/CommandPalette.tsx` — modal Spotlight (จัดกลุ่ม การกระทำ/ไปที่/แท็ก/โน้ต)
- [x] global `Ctrl/⌘+K` toggle, Esc ปิด, ลูกศร↑↓ + Enter เลือก, hover sync
- [x] ค้นโน้ต (substring, top 8) → เปิด detail modal
- [x] Quick actions: สร้างงานใหม่, สลับธีม, ไปทุกมุมมอง, ไปแท็ก
- [x] wire เข้า NoteBoard (theme/notes/tags/handlers)

---

## 🎉 สรุป: Dashboard redesign เสร็จครบ Phase 0–5
+ rebrand เป็น **MindKeep** (โลโก้ `public/logo-icon.png`). เหลือแค่ push (ยังไม่ push เลยตั้งแต่ Phase 1)

---

## Phase 6 — Polish  ✅ เสร็จ (build ผ่าน)

- [x] กระดิ่งแจ้งเตือน = นับโน้ตที่แชร์ให้เรา (badge สีชมพู) + คลิกไปแท็บ "แชร์กับฉัน"
- [x] Storage meter = ค่าจริงจาก Supabase Storage (list ไฟล์ในโฟลเดอร์ user รวม bytes → MB / 1 GB) + bar transition
- [x] empty states ทุกมุมมอง (ทำใน Phase 1-2 แล้ว)
- [~] Animation/responsive — ครอบคลุมพื้นฐานแล้ว (sidebar collapse, transitions, มือถือ drawer); ปรับละเอียดเพิ่มได้ภายหลัง

---

## ✅ Dashboard redesign — เสร็จครบทุกเฟส (0–6) + rebrand MindKeep
ยังไม่ push (ตั้งแต่ Phase 1)

---

## ลำดับที่แนะนำ
**0 → 1 → 2 → 3 → 4 → 5** (DB ก่อน, แล้ว shell ให้เห็นหน้าตาใหม่, ต่อด้วยสถานะ/tags ที่คุ้มค่าใช้งาน, ปิดท้าย dark mode + palette)

แต่ละเฟส push แยก commit ได้ เพื่อ deploy ทีละส่วนบน Vercel
