# ผลการแก้ไขตามรายงานตรวจสอบความปลอดภัย OWASP (ธันวาคม 2569)

- รายงานต้นทาง: `owasp-security-audit-2026-12-23.md`
- โค้ดก่อนแก้: commit `f2f074d`
- ขอบเขตของเอกสารนี้: **โค้ดในโครงการ** ส่วนงานที่ต้องทำบนเซิร์ฟเวอร์จริงแยกไว้ในหัวข้อ "งานบนเซิร์ฟเวอร์ที่ยังไม่ทำ"

ความหมายของสถานะ: **แก้แล้ว** คือโค้ดเปลี่ยนแล้วและมีเทสยืนยัน · **แก้แล้ว รอเซิร์ฟเวอร์** คือโค้ดพร้อม แต่จะมีผลครบเมื่อทำงานบนเซิร์ฟเวอร์ด้วย · **มีแผน** คือยังไม่แก้ในรอบนี้ พร้อมเหตุผล

## วิธีรันเทสซ้ำ

```bash
cd backend  && npm ci && npx jest --runInBand --forceExit
cd frontend && npm ci --ignore-scripts && npm run test:unit
cd backend  && npm audit --omit=dev
cd frontend && node scripts/audit.js
```

เทสใช้ฐานข้อมูลชั่วคราวในหน่วยความจำเท่านั้น (`backend/tests/blockRealDatabase.js` กันไม่ให้ต่อฐานข้อมูลใน `.env`)

## ข้อค้นพบ F-01 ถึง F-18

| ข้อ | สถานะ | สิ่งที่แก้ | แก้ที่ไหน | เทส |
|---|---|---|---|---|
| F-01 | แก้แล้ว | `/dashboard/stats` ต้องมีสิทธิ์ `overview:view` นับด้วยคำสั่งของฐานข้อมูล และไม่ส่งข้อมูลติดต่อของศิลปิน · หน้าเว็บไม่ขอตัวเลขนี้เมื่อบัญชีไม่มีสิทธิ์ | `backend/server/Project/Dashboard/dashboard.routes.js`, `backend/server/Project/Dashboard/service/dashboard.js`, `frontend/src/store/modules/Dashboard/index.js` | `backend/tests/security.access.test.js`, `frontend/tests/unit/utils/securitySession.spec.js` |
| F-02 | แก้แล้ว | การเขียน `message`, `verification` และ `storage` ต้องมี `settings:edit` และรับเฉพาะฟิลด์ที่กำหนด · ปิด `/verification/explorers` | `backend/server/Project/Settings/settings.routes.js`, `backend/server/Project/Settings/service/verification.js`, `backend/helpers/requestFields.js` | `backend/tests/security.access.test.js` |
| F-03 | แก้แล้ว | ตรวจบัญชีกับฐานข้อมูลทุกคำขอ · เพิ่ม `isActive`, `tokenVersion` และ `POST /api/v1/user/logout` · ระบุ `HS256` | `backend/helpers/session.js`, `backend/middleware/authMiddleware.js`, `backend/server/Project/User/models/user.model.js` | `backend/tests/security.session.test.js` |
| F-04 | แก้แล้ว | Socket.IO ตรวจ token จำกัด origin ส่งเหตุการณ์เฉพาะผู้มีสิทธิ์หลังบ้าน และตัดการเชื่อมต่อเมื่อ token ใช้ไม่ได้ | `backend/server/routes/socket.js`, `backend/middleware/realtime.js`, `frontend/src/store/modules/Realtime/index.js` | `backend/tests/security.session.test.js`, `frontend/tests/unit/utils/securitySession.spec.js` |
| F-05 | แก้แล้ว | ผู้ซื้อเห็นศิลปินแค่ `_id`, `name`, `image`, `bio` · รายชื่อผู้ใช้แบบเต็มต้องมี `users:view` | `backend/helpers/accountPrivacy.js`, `backend/middleware/orderAccessMiddleware.js`, `backend/server/Project/User/service/user.js` | `backend/tests/security.access.test.js` |
| F-06 | แก้แล้ว | ผู้เรียกกำหนด `invoiceFile` และ `image` ไม่ได้ · ไฟล์แนบอีเมลต้องอยู่ในโฟลเดอร์ของระบบเสมอ | `backend/helpers/publicFiles.js`, `backend/server/Project/Order/service/order.js`, `backend/helpers/google/Mail.js` | `backend/tests/security.files.test.js` |
| F-07 | แก้แล้ว | ที่อยู่รูปรับเฉพาะไฟล์ของระบบ Google Drive และ MFU Drive ที่ตั้งค่าไว้ · PDF ใช้รูปที่ฝังเท่านั้นและยกเลิกคำขอเครือข่ายทุกตัว | `backend/helpers/imageSource.js`, `backend/helpers/pdf.service.js`, `backend/helpers/mfuDrive.js` | `backend/tests/security.files.test.js` |
| F-08 | แก้แล้ว รอเซิร์ฟเวอร์ | ปิดการเปิดไฟล์ตรง · ใช้ลิงก์เซ็นกำกับที่ `/api/v1/media/` (ไฟล์ส่วนตัวอายุ 15 นาที) ซึ่งออกให้เฉพาะช่องรูป ไม่ออกให้ที่อยู่ที่ผู้ใช้พิมพ์ในช่องข้อความ · หน้าเว็บไม่เห็น token ของ MFU Drive · ที่อยู่สลิปที่เคยบันทึกไว้ในผลงาน ข่าว หรือบัญชีไม่ได้รับลิงก์ · nginx และ backend ไม่เขียนลิงก์เซ็นลงบันทึก ทั้งจากที่อยู่ที่สะกดผิด, `Referer` และตอน backend ล่ม | `backend/helpers/mediaLinks.js`, `backend/server/Project/Media/media.routes.js`, `backend/middleware/middlewares.js`, `frontend/src/utils/mediaLinks.js`, `frontend/nginx.conf` | `backend/tests/security.files.test.js`, `backend/tests/security.config.test.js`, `backend/tests/security.session.test.js`, `frontend/tests/unit/utils/securityFiles.spec.js` |
| F-09 | แก้แล้ว | แยกไลบรารีที่ใช้จริงกับที่ใช้พัฒนา ลบตัวที่ไม่ใช้ และติดตั้งจาก `package-lock.json` ด้วย `npm ci` · SheetJS 0.20.3 เก็บในโครงการ · จำกัด Excel ที่ 50 MB และ 300 MB หลังแตกไฟล์ก่อนอ่าน | `backend/package.json`, `backend/package-lock.json`, `frontend/package.json`, `frontend/package-lock.json`, `frontend/vendor/xlsx-0.20.3.tgz`, `frontend/src/utils/excelFile.js` | `backend/tests/security.config.test.js`, `frontend/tests/unit/utils/securityPackages.spec.js` |
| F-10 | แก้แล้ว | เฉพาะ Admin จัดการบัญชีและ role Admin ได้ ห้ามแก้ role ของตัวเอง และต้องเหลือ Admin อย่างน้อย 1 คน | `backend/server/Project/User/service/adminGuard.js`, `backend/server/Project/Settings/service/role.js`, `backend/server/Project/User/service/user.js` | `backend/tests/security.access.test.js`, `frontend/tests/unit/views/SecurityPermissionButtons.spec.js` |
| F-11 | แก้แล้ว | การค้น role และ storage ไม่ส่งข้อมูลจากผู้เรียกเข้าฐานข้อมูล · การแก้กลุ่ม สถานะ และหมวดหมู่รับเฉพาะรหัสของรายการ | `backend/server/Project/Settings/service/role.js`, `backend/server/Project/Settings/service/storage.js`, `backend/server/Project/Settings/service/adminSettings.js` | `backend/tests/security.access.test.js` |
| F-12 | แก้แล้ว | ไม่มี `GOOGLE_CLIENT_ID` จะปฏิเสธการล็อกอิน · ต้องยืนยันอีเมลแล้ว · รหัสนักศึกษาจับคู่เฉพาะโดเมน `lamduan.mfu.ac.th` · ยกเลิกการตั้ง Admin อัตโนมัติ | `backend/helpers/google/oAuth2.js`, `backend/scripts/ensureAdminUser.js` | `backend/tests/security.session.test.js`, `backend/tests/googleAuth.test.js` |
| F-13 | แก้แล้ว | การอัปเดตคำสั่งซื้อระบุสถานะเดิม ชนกันได้ 409 · จองงานที่รอตรวจ (`needsReview`) ไม่ได้ | `backend/server/Project/Order/service/order.js` | `backend/tests/security.orders.test.js` |
| F-14 | แก้แล้ว | ทุกตัวแปรในอีเมลผ่าน `escapeHtml` และลิงก์ใช้ `appBaseUrl()` · Excel ใช้ลิงก์จริงแทน `HYPERLINK()` และข้อความที่ขึ้นต้นด้วยอักขระสูตรเป็นข้อความธรรมดา | `backend/helpers/escapeHtml.js`, `backend/helpers/appBaseUrl.js`, `backend/server/Project/Mail/index.js`, `frontend/src/utils/excelFile.js` | `backend/tests/security.orders.test.js`, `frontend/tests/unit/views/securityExcel.spec.js` |
| F-15 | แก้แล้ว รอเซิร์ฟเวอร์ | container ไม่รันเป็น root · ปิด `/api-docs` ใน production · CORS รับเฉพาะ `CLIENT_URL` · `.dockerignore` กันไฟล์ `.env` · nginx ส่ง security headers และซ่อนรุ่น | `backend/Dockerfile`, `backend/Dockerfile.render`, `frontend/Dockerfile`, `frontend/nginx.conf`, `frontend/security-headers.conf`, `backend/config/corsAndIP.js`, `backend/config/express.js`, `deploy/nginx/bas.beta.mfu.ac.th.conf.example` | `backend/tests/security.config.test.js` |
| F-16 | แก้แล้ว | เขียนรูปขึ้นใหม่ก่อนเก็บ · ชื่อโฟลเดอร์ออกนอกที่กำหนดไม่ได้ · จำกัด Excel ทั้งก่อนและหลังแตกไฟล์ · URL ไม่ใช้ `Host` ของผู้เรียก | `backend/helpers/safeImage.js`, `backend/middleware/uploadMiddleware.js`, `backend/middleware/excelUploadMiddleware.js`, `backend/server/Project/Submission/service/excelImport.js` | `backend/tests/security.files.test.js` |
| F-17 | แก้แล้ว รอเซิร์ฟเวอร์ | ตัวจำกัดคำขอทำงานเสมอ ไม่ขึ้นกับ `DISABLE_IP_BLOCKING` · เตือนตอนเริ่มระบบเมื่อ `TRUSTED_PROXIES` ว่าง | `backend/middleware/middlewares.js`, `backend/config/rateLimit.js`, `backend/.env.example` | `backend/tests/security.config.test.js`, `backend/tests/ipBlocking.test.js` |
| F-18 | แก้แล้ว | บันทึกล็อกอิน 401, 403, 429 และการเปลี่ยน role ผู้ใช้ หรือการตั้งค่า เป็น JSON ที่ไม่มี token รหัสผ่าน หรือข้อมูลส่วนบุคคล | `backend/helpers/auditLog.js`, `backend/helpers/logError.js` | `backend/tests/security.session.test.js` |

## ข้อเสนอเพื่อเพิ่มความแข็งแรง H-01 ถึง H-11

| ข้อ | สถานะ | สิ่งที่แก้ | แก้ที่ไหน | เทส |
|---|---|---|---|---|
| H-01 | แก้แล้ว | ปุ่มในหน้า Admin แสดงตามสิทธิ์จริง | `frontend/src/views/Admin/Overview.vue`, `frontend/src/views/Admin/components/PendingApproval.vue`, `frontend/src/views/Admin/components/table/UsersTable.vue` | `frontend/tests/unit/views/SecurityPermissionButtons.spec.js` |
| H-02 | แก้แล้ว | หน้าเว็บตรวจชนิดและขนาดรูปเท่ากับ backend (10 MB) | `frontend/src/utils/imageFile.js` | `frontend/tests/unit/utils/securityFiles.spec.js` |
| H-03 | แก้แล้ว | บันทึกราคาติดลบไม่ได้ | `backend/server/Project/Artwork/models/artwork.model.js`, `backend/server/Project/Submission/models/submission.model.js` | `backend/tests/security.orders.test.js` |
| H-04 | แก้แล้ว | session อยู่ใน cookie `__Host-bas_session` แบบ `HttpOnly; Secure; SameSite=Strict` สคริปต์ในหน้าเว็บอ่านไม่ได้ และ API ไม่ส่ง token ในคำตอบ · API กับ Socket.IO รับ session จาก cookie เท่านั้น · คำขอที่เปลี่ยนข้อมูลต้องมาจากเว็บนี้ เว็บอื่นได้ 403 · หน้าเว็บเก็บได้แค่ `accounts`, `role`, `permissions` และเลขรอบล็อกอินที่ไม่เป็นความลับ และลบ token ที่รุ่นก่อนทิ้งไว้ใน `localStorage` · ออกจากระบบจุดเดียว · จัดการ 403 · ไม่มีหน้าใดเรียก API ด้วย `fetch()` ตรง | `backend/helpers/session.js`, `backend/middleware/authMiddleware.js`, `backend/server/routes/socket.js`, `frontend/src/store/modules/Authentication/index.js`, `frontend/src/service/api.js` | `backend/tests/security.cookie.test.js`, `frontend/tests/unit/utils/securitySession.spec.js` |
| H-05 | แก้แล้ว | ลิงก์ภายนอกเปิดผ่านตัวช่วยเดียวที่ใส่ `noopener,noreferrer` | `frontend/src/utils/externalUrl.js` | `frontend/tests/unit/utils/securityFiles.spec.js` |
| H-06 | แก้แล้ว | ผู้เรียนเห็นเฉพาะงานของตัวเองกับงานที่อนุมัติแล้ว | `backend/middleware/submissionAccessMiddleware.js`, `backend/server/Project/Submission/service/image.js` | `backend/tests/security.files.test.js`, `backend/tests/submissionAuthorization.test.js` |
| H-07 | แก้แล้ว | ค้นชื่อย่อในฐานข้อมูลโดยตรง · `replace-slip`, `upload-cover` และ PDF มีกลุ่มจำกัดของตัวเอง · `GET /submission` ไม่เขียนข้อมูล · ลบรายการที่จองอยู่ไม่ได้ | `backend/server/Project/User/service/user.js`, `backend/config/rateLimit.js`, `backend/server/Project/Submission/service/submission.js`, `backend/server/crons/submissionDeadline.js` | `backend/tests/security.orders.test.js`, `backend/tests/submissionTransition.test.js` |
| H-08 | แก้แล้ว | การอัปเดตตรวจตาม schema และรับเฉพาะฟิลด์ที่กำหนด | `backend/helpers/base.service.js`, `backend/server/Project/New/service/new.js`, `backend/server/Project/Settings/service/group.js`, `backend/server/Project/Settings/service/status.js`, `backend/server/Project/Settings/service/adminSettings.js`, `backend/server/Project/Settings/service/role.js` | `backend/tests/security.orders.test.js` |
| H-09 | แก้แล้ว | backend ส่ง CSP และ `X-Frame-Options` · ปิดไฟล์ที่ขึ้นต้นด้วยจุด · `/healthz` ตรวจฐานข้อมูลจริง · ลบ log ใน console, `TwoFA.vue`, การแจ้งเตือนตัวอย่าง และรูปจาก `via.placeholder.com` | `backend/middleware/middlewares.js`, `backend/config/express.js`, `backend/helpers/initialize.js`, `frontend/src/containers/admin/TheContainer.vue` | `backend/tests/security.config.test.js` |
| H-10 | แก้แล้ว | ลบโค้ดและไลบรารีที่ไม่มีใครเรียก · `seedCategories.js` ไม่รันใน production · ไฟล์สำรองอ่านได้เฉพาะเจ้าของ · CI รันเทส build และ audit · หน้าเว็บไม่มีตัวแปล template ตอนรัน และเซิร์ฟเวอร์พัฒนาตรวจชื่อเครื่อง · พอร์ต SMTP ใน `render.yaml` เป็น 587 | `.gitlab-ci.yml`, `backend/scripts/seedCategories.js`, `backend/scripts/migrateLocalToProduction.js`, `frontend/vite.config.mjs`, `render.yaml` | `backend/tests/security.config.test.js` |
| H-11 | แก้แล้ว | ย้ายไป Vue 3.5 และแทนไลบรารีที่ไม่มีคนดูแลแล้วทั้งหมด (ดูหัวข้อ "ไลบรารี") · `npm audit` รวมเครื่องมือพัฒนา ไม่มี Critical หรือ High · มีเทสกันไม่ให้โค้ดและแพ็กเกจของ Vue 2 กลับมา | `frontend/package.json`, `frontend/src/coreui/`, `frontend/scripts/audit-exceptions.json` | `frontend/tests/unit/utils/securityPackages.spec.js`, `frontend/tests/unit/utils/vue3Only.spec.js` |

## ไลบรารี

ฝั่ง backend `npm audit --omit=dev` ไม่พบช่องโหว่ โดยเปลี่ยนรุ่นหลักดังนี้: `mongoose` 5 → 9, `mongodb` 6 → 7, `multer` 1 → 2, `jsonwebtoken` 8 → 9, `nodemailer` 6 → 11, `puppeteer` 22 → 26, `sharp` 0.34 → 0.35, `node-cron` 3 → 4 และ `swagger-ui-express` 4 → 5

- ต้องใช้ Node.js 22.12 ขึ้นไป (Dockerfile ใช้ Node 24)
- `mongodb` รุ่น 7 ต้องใช้ **MongoDB Server 4.2 ขึ้นไป** ให้ตรวจรุ่นบนเซิร์ฟเวอร์ก่อนขึ้นระบบ
- `exceljs` ยังเรียก `unzipper` และ `uuid` รุ่นเก่า จึงกำหนดรุ่นที่แก้แล้วไว้ใน `overrides` ของ `backend/package.json`

ฝั่ง frontend `npm audit --omit=dev` ไม่พบช่องโหว่ และไม่มีข้อยกเว้นใน `frontend/scripts/audit-exceptions.json` แล้ว เครื่องมือพัฒนาเหลือระดับ Moderate จาก `@vue/test-utils` ซึ่งไม่อยู่ในหน้าเว็บที่ build

| เดิม | ตอนนี้ | หมายเหตุ |
|---|---|---|
| `vue` 2.6 | `vue` 3.5 | โค้ดยังเป็นแบบ Options API |
| `vue-router` 3, `vuex` 3, `vue-i18n` 8 | `vue-router` 4, `vuex` 4, `vue-i18n` 11 | `vue-i18n` ใช้แบบ Legacy API จึงมีคำเตือน 1 บรรทัดใน console เฉพาะตอนพัฒนา ต้องเปลี่ยนก่อนขึ้นรุ่น 12 |
| `@coreui/vue-pro` 3, `@coreui/vue-chartjs` | `frontend/src/coreui/` | เขียนใหม่จาก `@coreui/vue` 3.2.12 (MIT) เฉพาะตัวที่เว็บใช้ · CSS ยังมาจาก `@coreui/coreui-pro` เดิม |
| `vue-quill-editor` กับ `quill` 1 | `@vueup/vue-quill` กับ `quill` 2.0.2 | บันทึกเป็น HTML แบบเดิม และผ่าน `dompurify` ก่อนแสดงผล |
| `vue-multiselect` 2, `vue-konva` 2, `vue-qrcode-component` | `vue-multiselect` 3, `vue-konva` 3, `qrcode.vue` | |
| Vue CLI 4 กับ webpack 4 | Vite 8 | คำสั่ง `serve`, `build`, `test:unit`, โฟลเดอร์ `dist` และชื่อ `VUE_APP_*` คงเดิม |

- เครื่องที่ build หน้าเว็บต้องใช้ Node.js 22.12 ขึ้นไป (Dockerfile และ CI ใช้ Node 24)

## งานบนเซิร์ฟเวอร์ที่ยังไม่ทำ

งานในโค้ดยังไม่ได้ commit หรือขึ้นเซิร์ฟเวอร์ ก่อนและหลังขึ้นรุ่นใหม่ต้องทำตามลำดับนี้

**ก่อนขึ้นรุ่นใหม่**

0. แจ้งผู้ใช้ว่าทุกคนต้องล็อกอินใหม่ 1 ครั้งหลังขึ้นรุ่นนี้ เพราะ session ย้ายไปอยู่ใน cookie · เว็บต้องเปิดผ่าน HTTPS เท่านั้น ถ้าเปิดผ่าน `http://` เบราว์เซอร์จะไม่เก็บ cookie และล็อกอินไม่ได้ · เว็บกับ API ต้องอยู่ที่อยู่เดียวกัน แบบแยกที่อยู่ (Vercel หรือ Render) ล็อกอินไม่ได้
1. สำรองฐานข้อมูลและ volume ของไฟล์ที่ผู้ใช้อัปโหลด
2. ตรวจว่า MongoDB Server เป็นรุ่น 4.2 ขึ้นไป
3. หา IP หรือช่วง IP ของ proxy ทุกชั้น (nginx ตัวนอกและ container ของหน้าเว็บ) แล้วตั้ง `TRUSTED_PROXIES` ใน `backend/.env.production` ถ้าเว้นว่าง ผู้ใช้ทุกคนจะถูกนับเป็นคนเดียวและได้ 429 ทั้งระบบ
4. เดิมเซิร์ฟเวอร์ปิดตัวจำกัดคำขอไว้ รุ่นใหม่เปิดเสมอและนับตาม IP ผู้ใช้ในมหาวิทยาลัยอาจออกอินเทอร์เน็ตด้วย IP เดียวกัน ให้ตั้ง `RATE_LIMIT_READ_MAX`, `RATE_LIMIT_WRITE_MAX`, `RATE_LIMIT_UPLOAD_MAX`, `RATE_LIMIT_MEDIA_MAX` และ `RATE_LIMIT_AUTH_MAX` ให้พอกับจำนวนผู้ใช้ต่อ IP แล้วดูจำนวน 429 ใน log
5. ตั้ง `CLIENT_URL` ให้มีที่อยู่ของเว็บทุกชื่อที่ผู้ใช้เปิด เช่น `https://bas.beta.mfu.ac.th` ที่อยู่อื่นจะได้ 403
6. ตรวจว่ามี `BASE_SERVER_URL`, `JWT_SECRET` และ `GOOGLE_CLIENT_ID`
7. ตรวจว่ามีบัญชี Admin ในฐานข้อมูลอย่างน้อย 1 คน เพราะระบบไม่ตั้ง Admin ให้เองแล้ว
8. ปรับสิทธิ์ volume เดิมให้ผู้ใช้ `node` (UID 1000) เขียนได้ เพราะ container ไม่รันเป็น root แล้ว: `docker compose run --rm --user root backend chown -R node:node public/account public/system`
9. ตรวจ nginx ตัวนอกว่าไม่มีกฎ `location ~* \.(png|jpg|…)$` ที่ดัก `/api/v1/media/` แล้วเทียบกับ `deploy/nginx/bas.beta.mfu.ac.th.conf.example` โดยเฉพาะ `Strict-Transport-Security`, `server_tokens off`, `client_max_body_size 60m` และกฎ `map`, `log_format`, `access_log` กับ `error_log` ที่กันไม่ให้ลิงก์เซ็นลงบันทึก
10. ถ้ายังใช้ Render ให้ตั้ง `TRUSTED_PROXIES` และ `BASE_SERVER_URL` ในหน้าตั้งค่าของ Render ด้วย และยืนยันกับผู้ดูแลอีเมลของมหาวิทยาลัยว่า `enoti.mfu.ac.th` รับพอร์ต 587

**หลังขึ้นรุ่นใหม่**

1. ออกลิงก์แชร์ MFU Drive ใหม่แล้วปิดลิงก์เก่า เพราะที่อยู่เดิมที่เคยส่งออกไปยังเปิดไฟล์ได้
2. ล็อกอินด้วยบัญชีจริง 1 บัญชี แล้วตรวจในเครื่องมือของเบราว์เซอร์ว่า cookie `__Host-bas_session` มี `HttpOnly`, `Secure` และ `SameSite=Strict` และการแจ้งเตือนแบบทันทีในหน้า Admin ยังทำงาน
3. ตรวจ header ของเว็บจริง และตรวจว่า `/api-docs` กับไฟล์ใต้ `/account` เปิดไม่ได้

## สิ่งที่เหลือและข้อจำกัด

- **cookie ของ session (H-04):** ถ้าออกจากระบบตอนที่ติดต่อเซิร์ฟเวอร์ไม่ได้ หน้าเว็บจะล้างข้อมูลในเครื่องทันที และเพิกถอน session ที่เซิร์ฟเวอร์เมื่อเปิดเว็บครั้งถัดไป
- **รูปผลงานในหน้าคำสั่งซื้อ:** ใช้ลิงก์ส่วนตัวอายุ 15 นาทีแม้งานอนุมัติแล้ว ต่างจากหน้าอื่นที่ลิงก์คงเดิมทั้งวัน รูปแสดงได้ตามปกติ แต่เบราว์เซอร์เก็บ cache ไม่ได้
- **บัญชีที่ไม่มีทั้ง role, รหัสนักศึกษา, อีเมล, ประวัติ และหลักสูตร:** ผู้มีสิทธิ์หลังบ้านที่ไม่มี `users:view` ยังเห็นเบอร์โทรและที่อยู่ เกิดได้เฉพาะเมื่อเพิ่มข้อมูลลงฐานข้อมูลโดยตรง
- **รอบส่งงานเก่าที่มีราคาติดลบ (H-03):** บันทึกรอบส่งงานไม่ได้จนกว่าจะแก้ราคานั้น ระบบแจ้งเหตุผลให้
- **บันทึกข้อผิดพลาดของ nginx (F-08):** บรรทัด error ของ nginx ยกที่อยู่ของคำขอมาทั้งหมดและเปลี่ยนรูปแบบไม่ได้ เว็บนี้จึงปิด error log ระดับคำขอ ถ้า backend ล่ม ให้ดู `upstream=502` หรือ `upstream=504` ใน access log ส่วนปัญหาตอนเริ่ม nginx ยังอยู่ใน error log หลัก
- **`POST /submission/explore` (H-07):** ยังเปลี่ยนสถานะผู้เรียนเป็นผู้เรียนเก่าเมื่อเลยกำหนด เหมือนงานตั้งเวลาที่รันทุกนาที รายงานระบุให้แก้เฉพาะ `GET /submission`
- **ชื่อไฟล์ในลิงก์:** ลิงก์แสดงตำแหน่งไฟล์ แต่การรู้ตำแหน่งอย่างเดียวเปิดไฟล์หรือขอลิงก์ใหม่ไม่ได้
- **CSP ยังมี `style-src 'unsafe-inline'`:** หน้าเว็บและ CoreUI ใช้ style ในแท็ก
- **ลิงก์เซ็นกำกับ:** ผู้ที่ได้ลิงก์ไปเปิดไฟล์ได้จนกว่าลิงก์จะหมดอายุ
- **Excel จากหน้า Analytics:** ใช้ `IMAGE()` กับลิงก์ที่หมดอายุ รูปอาจไม่แสดงเมื่อเปิดไฟล์เก่า แต่ลิงก์ไปหน้าเว็บยังใช้ได้
- **ตัวจำกัดคำขอเก็บในหน่วยความจำ:** ถ้ารัน backend หลายตัว แต่ละตัวจะนับแยกกัน
- **Chromium ใน container ยังใช้ `--no-sandbox`:** PDF สร้างจาก HTML ของระบบเอง ข้อความผู้ใช้ผ่านการ escape และคำขอเครือข่ายทุกตัวถูกยกเลิก
- **base image:** ระบุรุ่นหลัก (`node:24`, `nginx:stable`) แต่ยังไม่ตรึง digest เพื่อให้ได้แพตช์ความปลอดภัยทุกครั้งที่ build
- **ลบคำสั่งซื้อที่ Reserved หรือ Pending ไม่ได้แล้ว (H-07):** ต้องยกเลิกหรือปฏิเสธก่อน

## เทสเดิมที่แก้ และเหตุผล

ไม่มีเทสเดิมที่ถูกลบหรือปิด

| เทส | สิ่งที่เปลี่ยน | เหตุผล |
|---|---|---|
| `artworkCode`, `learnerImportStatus`, `newsAuthorization`, `orderPaymentDeadline`, `postTermSale`, `rolePermissions`, `systemSettings`, `userBulkImport` | ล็อกอินด้วยบัญชีที่มีในฐานข้อมูลทดสอบ (`signInAs`) | F-03: token ของบัญชีที่ไม่มีอยู่ใช้ไม่ได้แล้ว |
| `googleAuth` | ไม่คาดว่าจะได้ Admin เอง และ token ทดสอบระบุ `email_verified` กับ `hd` | F-12 |
| `orderLifecycle`, `orderAuthorization` | ใช้รูปจริงเป็นสลิป · ไฟล์แนบอีเมลเป็นเนื้อไฟล์แทน path | F-16, F-06 |
| `artworkAuthorization` | เทียบชื่อไฟล์แทน URL ทั้งเส้น | F-08: URL เป็นลิงก์เซ็นกำกับ |
| `orderDocumentPrivacy` | เปิด URL ตรงได้ 404 และเปิดด้วยลิงก์เซ็นได้ 200 | F-08 |
| `submissionAuthorization` | เพื่อนร่วมชั้นเห็นเฉพาะงานที่อนุมัติ | H-06 |
| `submissionTransition` | `GET /submission` ไม่เปลี่ยนข้อมูล | H-07 |
| `orderCertificate`, `pdfFeedback` | เพิ่ม mock ของคำสั่งที่โค้ดใหม่เรียก ผลที่คาดคงเดิม | F-06, F-07 |
| `ipBlocking` | `DISABLE_IP_BLOCKING=true` ปิดเฉพาะรายการ IP ที่อนุญาต ตัวจำกัดคำขอยังทำงาน | F-17 |
| `AdminOrderCreate.spec.js` | เพดานรูปเป็น 10 MB | H-02 |
| `SubmissionArtworkImport.spec.js` | ใช้ที่อยู่รูปจาก Google Drive | F-07 |
| `appHelper.js`, `jest.config.js`, `jestSupport/`, `blockRealDatabase.js` (ตัวช่วย ไม่ใช่เทส) | ใช้ฐานข้อมูลชั่วคราวเท่านั้น ยกเพดานจำกัดคำขอระหว่างเทส และช่วย Jest โหลด `puppeteer` กับ `mongodb` รุ่นใหม่ | F-09, F-17 |

## ไฟล์ที่ลบ

ไม่มีโค้ดเรียกไฟล์เหล่านี้ และกู้คืนได้จาก Git

`backend/config/logger.js` · `backend/helpers/redis.js` · `backend/helpers/utils.js` · `backend/helpers/document/composite.js` · `backend/middleware/cacheMiddleware.js` · `backend/pnpm-lock.yaml` · `backend/pnpm-workspace.yaml` · `frontend/src/projects/components/dialog/TwoFA.vue` · `frontend/src/projects/views/dashboards/`
