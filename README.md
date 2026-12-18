# แนวคิดและโครงสร้างของโครงการ Eco Steps

Eco Steps เป็นต้นแบบเว็บแอปพลิเคชัน (Web Application Prototype) ที่มีแนวคิดในการส่งเสริมให้นักเรียนมีส่วนร่วมในการอนุรักษ์สิ่งแวดล้อมผ่านระบบ Gamification หรือการนำรูปแบบของเกมมาประยุกต์ใช้กับการทำกิจกรรมในชีวิตประจำวัน เพื่อสร้างแรงจูงใจให้ผู้ใช้งานเกิดความสนุก ความต่อเนื่อง และความภาคภูมิใจในการทำกิจกรรมรักษ์โลก โดยระบบถูกออกแบบให้ใช้งานง่าย รองรับทั้งคอมพิวเตอร์และอุปกรณ์พกพา และมุ่งเน้นประสบการณ์การใช้งาน (User Experience) ที่ทันสมัย เข้าใจง่าย และเหมาะสำหรับนักเรียน

ผู้ใช้งานเริ่มต้นด้วยการสมัครสมาชิก โดยกรอกข้อมูลเพียงชื่อ–นามสกุล ชั้นเรียน และรหัสนักเรียน จากนั้นสามารถเข้าสู่ระบบ เมื่อเข้าสู่ระบบแล้ว ผู้ใช้งานจะพบกับหน้า Dashboard ซึ่งเป็นหน้าหลักสำหรับแสดงข้อมูลสำคัญ เช่น คะแนนสะสม ระดับ (Level) ความคืบหน้าของการสะสมคะแนน ภารกิจที่ทำสำเร็จ และรางวัลถัดไปที่สามารถปลดล็อกได้ เพื่อให้ผู้ใช้เห็นภาพรวมของความก้าวหน้าของตนเอง

หัวใจสำคัญของระบบคือหน้า Mission ซึ่งรวบรวมภารกิจด้านสิ่งแวดล้อมที่สามารถทำได้จริงในชีวิตประจำวัน เช่น การแยกขยะ การลดการใช้พลาสติก การประหยัดพลังงาน หรือการปลูกต้นไม้ แต่ละภารกิจจะแสดงรายละเอียด คะแนนที่จะได้รับ และปุ่มสำหรับส่งภารกิจ เมื่อผู้ใช้งานทำภารกิจเสร็จแล้ว จะเข้าสู่หน้า Submit Mission เพื่ออัปโหลดรูปภาพก่อนทำและหลังทำ พร้อมเขียนคำอธิบายสั้น ๆ เพื่อใช้เป็นหลักฐานประกอบการส่งภารกิจ

เมื่อภารกิจผ่านการตรวจสอบ ผู้ใช้งานจะได้รับคะแนนสะสมเข้าสู่ระบบ โดยกำหนดให้ทุก ๆ 15 คะแนน จะเพิ่มระดับ (Level) ขึ้น 1 ระดับ พร้อมแสดงแถบความก้าวหน้า (Progress Bar) เพื่อให้ผู้ใช้ทราบว่าต้องสะสมคะแนนอีกเท่าใดจึงจะถึงระดับถัดไป เมื่อเลื่อนระดับ ระบบจะแสดงหน้าต่างแจ้งเตือน (Popup) เพื่อสร้างความรู้สึกถึงความสำเร็จและกระตุ้นให้ผู้ใช้งานกลับมาทำกิจกรรมอย่างต่อเนื่อง

ระบบรางวัลถูกออกแบบให้เป็นการปลดล็อกตามระดับของผู้ใช้งาน โดยไม่ต้องใช้คะแนนแลกซื้อ เมื่อถึงระดับที่กำหนด ผู้ใช้งานจะได้รับรางวัลอัตโนมัติ เช่น อวาตาร์ใหม่ กรอบโปรไฟล์ สิทธิ์ดูดวง หรือเกียรติบัตร เพื่อสร้างแรงจูงใจในระยะยาว ทั้งนี้ผู้ใช้งานสามารถเข้าไปดูรางวัลทั้งหมดที่ปลดล็อกแล้วได้ในหน้า Profile ซึ่งยังสามารถเลือกเปลี่ยนอวาตาร์จากตัวเลือกที่มี และแสดงข้อมูลส่วนตัว คะแนน ระดับ และความก้าวหน้าของตนเองได้อีกด้วย

ภายในระบบยังมีหน้า Eco Marketplace ซึ่งเป็นพื้นที่แสดงสินค้ารักษ์โลก เช่น แก้วน้ำ ถุงผ้า กล่องอาหาร และหลอดสแตนเลส โดยใช้เงินจริงในการซื้อสินค้า ไม่ใช้คะแนนสะสม เพื่อสนับสนุนแนวคิดการใช้ผลิตภัณฑ์ที่เป็นมิตรต่อสิ่งแวดล้อม และสามารถต่อยอดเป็นช่องทางสนับสนุนกิจกรรมด้านสิ่งแวดล้อมของโรงเรียนในอนาคต

อีกหนึ่งองค์ประกอบสำคัญคือหน้า Impact Dashboard ซึ่งทำหน้าที่สรุปผลลัพธ์ภาพรวมของโครงการในระดับโรงเรียน โดยแสดงข้อมูลสถิติ เช่น จำนวนผู้ใช้งาน จำนวนภารกิจที่ทำสำเร็จ คะแนนรวม ปริมาณขยะที่คัดแยกได้ การลดการปล่อยก๊าซคาร์บอนไดออกไซด์ หรือข้อมูลด้านสิ่งแวดล้อมอื่น ๆ ในรูปแบบ Dashboard เพื่อให้ครู ผู้บริหาร หรือผู้เกี่ยวข้องสามารถติดตามผลการดำเนินงานของโครงการได้อย่างชัดเจน

โครงการ Eco Steps จึงเป็นการประยุกต์ใช้เทคโนโลยีดิจิทัลร่วมกับแนวคิดด้านสิ่งแวดล้อมและระบบ Gamification เพื่อสร้างแรงจูงใจให้นักเรียนเกิดการเปลี่ยนแปลงพฤติกรรมด้านการอนุรักษ์สิ่งแวดล้อม พร้อมทั้งช่วยให้โรงเรียนสามารถติดตามและประเมินผลการดำเนินกิจกรรมได้อย่างเป็นระบบ โดยต้นแบบนี้ถูกพัฒนาขึ้นเพื่อแสดงแนวคิด โครงสร้าง และรูปแบบการทำงานของระบบ ก่อนนำไปพัฒนาต่อยอดเป็นระบบที่สามารถใช้งานได้จริงในอนาคต

## Team Missions (Staging rollout)

Team Missions supports both student-created teams and admin-created group activities.

### Student workflow
- Students create a team; its creator becomes the team leader.
- Other students request to join; the leader accepts or rejects each request.
- Only active team leaders can submit a team activity.
- The leader selects the actual participants. The leader is included automatically.
- The participant list is snapshotted when submitted, so later membership changes do not rewrite past participation.

### Admin workflow
- Admins create group activities with a per-participant bonus and minimum/maximum participant counts.
- Admins review 1–3 evidence images and decide each listed participant separately.
- Approved participants receive the activity bonus once; rejected participants receive no bonus.
- The review RPC records each participant decision and updates profile points atomically.

### Database setup
1. Confirm the correct **Staging** Supabase project before running SQL. Do not run this migration on Production.
2. Run `supabase/team-missions-setup.sql` in the Staging Supabase SQL Editor.
3. The migration expects the existing `profiles` table with `id`, `points`, and `role`, and the existing `public.is_admin()` function.
4. It reuses the existing private `mission-evidence` Storage bucket. Team evidence is stored under the submitting leader's user folder as compressed WebP images (1–3 images per submission, max 1 MB each).
5. The migration adds `evidence_images`, updates the team submission RPC to accept an array of image paths, and asks PostgREST to reload its schema cache.
6. Test with separate student and admin accounts: create a team, request/approve membership, create an activity as admin, submit with a selected participant list, and approve/reject individual participants.

The frontend and migration are staged on `feature/email-password-auth` only. They are not a Production release.


## Admin-assisted individual mission submissions

Run `supabase/admin-assisted-submissions-setup.sql` in the **STAGING** Supabase SQL Editor after the core schema, profiles, missions, submissions, `public.is_admin()`, and the private `mission-evidence` Storage bucket/policies are already installed.

In `admin.html`, administrators can select an existing student profile and an existing row from `public.missions`, attach before/after evidence, and submit the record as pending. The RPC stores the student in `submissions.user_id`, the acting administrator in `submissions.submitted_by`, and `submission_source='admin_assisted'`. Mission points are not overridden: the existing approval workflow awards the points configured on the selected mission. The admin uploads evidence under their own Storage folder so existing Storage ownership policies remain intact. A database trigger prevents the submitting administrator from approving their own assisted submission.
