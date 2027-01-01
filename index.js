const express = require('express');
const fs = require('fs');
const path = require('path');
const { Redis } = require('@upstash/redis');
const app = express();
app.use(express.json());
app.use('/images', express.static(path.join(__dirname, 'images')));

const PAGE_ACCESS_TOKEN = (process.env.PAGE_ACCESS_TOKEN || '').trim();
const COMMENT_ACCESS_TOKEN = (process.env.COMMENT_ACCESS_TOKEN || PAGE_ACCESS_TOKEN || '').trim();
const VERIFY_TOKEN = (process.env.VERIFY_TOKEN || 'test1234').trim();
const GEMINI_API_KEY = (process.env.GEMINI_API_KEY || '').trim();
const META_DATASET_ID = (process.env.META_DATASET_ID || '').trim();
const META_CAPI_TOKEN = (process.env.META_CAPI_TOKEN || PAGE_ACCESS_TOKEN || '').trim();
const META_TEST_EVENT_CODE = (process.env.META_TEST_EVENT_CODE || '').trim();
const LINE_CHANNEL_ACCESS_TOKEN = (process.env.LINE_CHANNEL_ACCESS_TOKEN || process.env.LINE_ORDER_ACCESS_TOKEN || process.env.LINE_ORDER_CHANNEL_ACCESS_TOKEN || '').trim();
const LINE_GROUP_ID = (process.env.LINE_GROUP_ID || process.env.LINE_ORDER_GROUP_ID || '').trim();
const LINE_SLIP_CHANNEL_ACCESS_TOKEN = (process.env.LINE_SLIP_CHANNEL_ACCESS_TOKEN || '').trim();
const LINE_SLIP_GROUP_ID = (process.env.LINE_SLIP_GROUP_ID || '').trim();
const LINE_TRACKING_CHANNEL_ACCESS_TOKEN = (process.env.LINE_TRACKING_CHANNEL_ACCESS_TOKEN || '').trim();
const LINE_TRACKING_GROUP_ID = (process.env.LINE_TRACKING_GROUP_ID || '').trim();
const LINE_TRACKING_PAGE_NAME = (process.env.LINE_TRACKING_PAGE_NAME || 'อารมณ์ดี Shop').trim();
const LINE_CANNTANSWERS_CHANNEL_ACCESS_TOKEN = (process.env.LINE_CANNTANSWERS_CHANNEL_ACCESS_TOKEN || process.env.LINE_CANTANSWERS_CHANNEL_ACCESS_TOKEN || process.env.LINE_CANTANSWER_CHANNEL_ACCESS_TOKEN || '').trim();
const LINE_CANNTANSWERS_GROUP_ID = (process.env.LINE_CANNTANSWERS_GROUP_ID || process.env.LINE_CANTANSWERS_GROUP_ID || process.env.LINE_CANTANSWER_GROUP_ID || '').trim();
const WELCOME_IMAGE_BATCH_SIZE = 4;
const COMMENT_AUTO_REPLY = (process.env.COMMENT_AUTO_REPLY || 'true').toLowerCase() !== 'false';
const COMMENT_PRIVATE_REPLY = (process.env.COMMENT_PRIVATE_REPLY || 'true').toLowerCase() !== 'false';
const COMMENT_REPLY_DELAY_MS = Math.max(1000, Number(process.env.COMMENT_REPLY_DELAY_MS) || 5000);
const COMMENT_TAG_MENTION = (process.env.COMMENT_TAG_MENTION || 'true').toLowerCase() !== 'false';
const COMMENT_AUTO_HIDE = (process.env.COMMENT_AUTO_HIDE || 'false').toLowerCase() === 'true';
const COMMENT_HIDE_NEGATIVE = (process.env.COMMENT_HIDE_NEGATIVE || 'true').toLowerCase() !== 'false';
const COMMENT_AI_MODERATION = (process.env.COMMENT_AI_MODERATION || 'true').toLowerCase() !== 'false';
const COMMENT_HIDE_ADDRESS = (process.env.COMMENT_HIDE_ADDRESS || 'true').toLowerCase() !== 'false';
const COMMENT_ADDRESS_PUBLIC_REPLY = (process.env.COMMENT_ADDRESS_PUBLIC_REPLY || 'false').toLowerCase() === 'true';
const COMMENT_LINK = (process.env.COMMENT_LINK || 'm.me/ByPhatchareeya').trim();
const COMMENT_REPLY_TEXT = (process.env.COMMENT_REPLY_TEXT || '').trim();
const COMMENT_REPLY_LIST = COMMENT_REPLY_TEXT
  ? COMMENT_REPLY_TEXT.replace(/\\n/g, '\n').split('||').map(function(s){ return s.trim(); }).filter(Boolean)
  : [
      'ทักแชท กดลิ้งค์ด้านล่าง👇👇\n' + COMMENT_LINK + '\nทักแชทดูลายละเอียดเพิ่มเติมได้เลยค่าา',
      'ตอบแชทหน่อยจ้าคุณพี่',
      'ทักแชทแล้วจ้า',
      'สวัสดีค่า'
    ];
const COMMENT_INBOX_TEXT = (process.env.COMMENT_INBOX_TEXT || 'สวัสดีค่า คุณพี่รับกี่ชุดดีจ้ะ😘').replace(/\\n/g, '\n');
const BASE_URL = (process.env.BASE_URL || process.env.RENDER_EXTERNAL_URL || 'https://bot-chudnon.onrender.com').replace(/\/$/, '');
const GITHUB_IMAGES_BASE = (process.env.GITHUB_IMAGES_BASE || 'https://raw.githubusercontent.com/phatchareephon74-bit/bot-chudnon/main/images').replace(/\/$/, '');
const redis = Redis.fromEnv();
const MEMORY_SECONDS = 72 * 60 * 60;
const TRACKING_PROFILE_SECONDS = 30 * 24 * 60 * 60;
const COURIER_APOLOGY_REPLY = 'กราบขออภัยแทนขนส่งด้วยค่า ทางร้านรีบตามให้ค่า🙏🙏🙏';
const SAME_DAY_TRACKING_REPLY = 'สั่งวันนี้ ส่งพรุ่งนี้จ้า กทม. ปริมณฑล 2-3 วัน ต่างจังหวัด 3-4 วันค่า🥰';
const TRACKING_PHONE_FIXED_REPLY = 'ทางร้านแก้เบอร์โทรในระบบให้ค่า🙏🙏🙏';
const CLAIM_APOLOGY_BUBBLE_1 = 'กราบขออภัยแทนน้องแพคของด้วยค่า🙏🙏🙏';
const CLAIM_APOLOGY_BUBBLE_2 = 'ทางร้านรับผิดชอบค่า🥹';
const CLAIM_MISSING_BUBBLE_3 = 'รบกวนขอ\n1.รูปถ่ายสินค้าคู่กับซอง \n2.วีดีโอก่อนแกะหน่อยค่า\n🙏🙏🙏';
const CLAIM_DEFECT_BUBBLE_3 = 'รบกวนขอรูปถ่ายสินค้าคู่กับซองหน่อยค่า🙏🙏🙏';
const CLAIM_ADJUST_REPLY = 'รับทราบจ้า เดี๋ยวแอดมินตรวจสอบและแก้รายการเคลมให้ตามที่อยู่เดิมนะจ้ะคุณพี่🙏';
const CLAIM_WINDOW_MS = 24 * 60 * 60 * 1000;
const HOLDING_ADMIN_REPLY = 'สักครู่นะจ้ะคุณพี่ เดี๋ยวทางร้านขออนุญาติเชคข้อมูลสักครู่ค่า🙏🙏🙏';
const STOCK_AVAILABLE_REPLY = 'มีจ้า มีตามรูปที่ส่งให้ด้านบนประวัติแชทเลยค่า รับสีอะไรบ้างจ้ะ🥰';
const CHOOSE_COLOR_REPLY = 'เลือกสีตามใจชอบได้เลยค่า คุณพี่รับสีไหนดีจ้ะ😘';
const ORDER_CONFIRM_Q = 'ถูกไหมจ้ะ☺️';
const ASK_ADDRESS_ONLY_REPLY = 'รบกวนขอ\nชื่อ \nเบอร์โทรและเบอร์โทรสำรอง \nที่อยู่จร้า📬😘\n\nสินค้าส่งทันที ส่งถึงมือใน 3-4 วันจ้าา🚀🚀🚀';
const ADDRESS_IMAGE_CONFIRM_Q = 'ที่อยู่ถูกต้องไหมจ้ะ🥰';
const ADDRESS_IMAGE_REASK_REPLY = 'รบกวนพิมพ์ที่อยู่แบบเต็มมาให้หน่อยจ้า จะได้ไม่ล่าช้าและของถึงมือเร็วค่า🥹';
const TRACKING_STAGES = ['await_tracking_phone','await_tracking_followup','await_courier_call_reply','await_tracking_phone_confirm','await_tracking_new_phone','await_tracking_new_phone_confirm','tracking_done','await_claim_evidence','await_admin_reply'];
const READ_FOLLOWUP_MS = 10 * 60 * 1000;
// โหมดใช้งานจริง: รอ 23 ชม. 45 นาที (ทันก่อน Facebook ปิดหน้าต่างส่งแชท 24 ชม.) ปรับได้ผ่าน Env PHONE_CONFIRM_TIMEOUT_MS
const PHONE_CONFIRM_TIMEOUT_MS = Math.max(10000, Number(process.env.PHONE_CONFIRM_TIMEOUT_MS) || (23 * 60 * 60 * 1000 + 45 * 60 * 1000));
const PHONE_CONFIRM_SCAN_MS = PHONE_CONFIRM_TIMEOUT_MS <= 5 * 60 * 1000 ? (15 * 1000) : (5 * 60 * 1000);
const PENDING_PHONE_CONFIRM_KEY = 'bot:pending_phone_confirm';
// ชะลอส่งสรุปออเดอร์เข้ากลุ่ม LINE หลังสรุปงาน 10 นาที (ปรับได้ผ่าน Env LINE_ORDER_DELAY_MS)
const LINE_ORDER_DELAY_MS = (process.env.LINE_ORDER_DELAY_MS !== undefined && process.env.LINE_ORDER_DELAY_MS !== '') ? Math.max(0, Number(process.env.LINE_ORDER_DELAY_MS) || 0) : (10 * 60 * 1000);
const PENDING_LINE_ORDER_KEY = 'bot:pending_line_orders';
const BACKUP_PHONE_OK_REPLY = 'ได้เลยจ้า🙏';
const BACKUP_PHONE_ADDED_REPLY = 'ได้เลยจ้า เพิ่มเบอร์สำรองให้ค่า🙏';
const IMAGE_CACHE_SECONDS = 180 * 24 * 60 * 60;
const CHAT_FIRST_DELAY_MS = (process.env.CHAT_FIRST_DELAY_MS !== undefined && process.env.CHAT_FIRST_DELAY_MS !== '') ? Math.max(0, Number(process.env.CHAT_FIRST_DELAY_MS) || 0) : 0;
const CHAT_SLIP_DELAY_MS = (process.env.CHAT_SLIP_DELAY_MS !== undefined && process.env.CHAT_SLIP_DELAY_MS !== '') ? Math.max(0, Number(process.env.CHAT_SLIP_DELAY_MS) || 0) : 5000;
const CHAT_BATCH_DELAY_MS = Math.max(1000, Number(process.env.CHAT_BATCH_DELAY_MS) || 30000);
const STATS_FLUSH_MS = Math.max(10000, Number(process.env.STATS_FLUSH_MS) || 60000);
const STATE_CACHE_TTL_MS = 10 * 60 * 1000;
const PAUSE_CACHE_TTL_MS = 5 * 60 * 1000;
const TRACK_CACHE_TTL_MS = 15 * 60 * 1000;
const MAX_MEM_CACHE_ITEMS = 1500;

const IMAGE_ORDER = [
  'a09','a11','a17','a21','a29','a38','a49','a77','a79','a83','a85','a87','a90','a93','a97','a105','a107','a109','a111','a113','a115','a117','a119',
  'b01','b03','b13','b23',
  'd03','d05','d07','d09','d11','d13','d21','d23','d25','d31','d33','d35','d37','d53','d55','d57','d67','d71','d73','d77','d85','d89',
  'dressmix','krajom1','review1','review2','review3','review4'
];
const REVIEW_IMAGES = ['review1','review2','review3','review4','review5','review6','review7','review8'];
const REMOTE_AREA_IMAGES = ['remotearea1','remotearea2'];

const MSG1 = "ชุดนอนแขนระบาย \u2705\nผ้านิ่มใส่สบาย สีไม่ตก \n\u25b6 มีกระเป๋า 2 ข้างใส่ของได้จริง\n\u25b6 อกฟรีไซส์ 34 ยืดได้ถึง 50 นิ้ว\n\u25b6 ความยาว 42 นิ้ว \n\n2 ชุด 69x2=138 +ค่าส่ง 50.-\n4 ชุด 69x4=276.- ส่งฟรี\u2728\n10 ชุด 69x10=690.-ส่งฟรี\u2728\u2728\nปลายทางไม่บวกเพิ่ม\u2705\n\nด่วน\u2757\u2757สินค้ามีจำนวนจำกัด";
const MSG2 = "คละรวมกันได้นะจ้ะ\u2764\u2764\n\u25b6 ชุดกระโจมอก 60.-\n\u25b6 ชุดนอนแขนระบาย 69.-\n\u25b6 ชุดเดรสคอกลม 69.-\n\n4 ชุดขึ้นไปส่งฟรี \u2705\u2728";
const MSG3 = "คุณพี่รับกี่ชุดดีจ้ะ😘";

const KRAJOM_MSG = "ชุดกระโจมอกอาบน้ำ  ✅️\nยางยืดยางดี ผ้าใส่สบาย \n\n▶️ อกฟรีไซส์ 26 ยืดได้ถึง 48 นิ้ว\n▶️ ความยาว 42 นิ้ว \n\n 2 ชุด 60×2=120 + ค่าส่ง 50.-\n 4 ชุด  60×4=240.-ส่งฟรีปลายทาง\n💥(ชุดขายดี)\n\nด่วน❗️❗️ สินค้ามีจำนวนจำกัดค่ะ";

const NOT_FIT_RETURN_REPLY = 'ขอรอบอกไม่เกินตามที่แจ้งจ้า🥰';
const TRUE_TO_PIC_REPLY = 'ผ้าสวย งานตรงปก  ผ้าไม่ลื่น ไม่มัน  ซับน้ำ  สีไม่ตกค่ะ การันตีลูกค้าเก่า ซื้อซ้ำค่า 👍👍✅✅';
const CAN_OPEN_PARCEL_REPLY = 'แกะได้จ้า🥰';
const FABRIC_REPLY = 'ทำมาจากผ้าถุงจ้า ไม่หนา ไม่บางจนเกินไป กำลังพอดีค่า 😘';
const DELIVERY_DAYS_REPLY = 'กทม. - ปริมณฑล รอรับสินค้า 2-3 วันค่าา 🙏     ❇️\n\nต่างจังหวัด รอรับสินค้า 3-4วัน จ้า ❇️';
const SHOP_LOCATION_REPLY = 'ร้านอยู่ ประชาอุทิศ 79 กทม.ค่า ไปรับหน้าร้านต้อง 100 ตัวขึ้นไปจ้า😘';
const ASK_SLIP_REPLY = 'รบกวนคุณพี่ส่งรูปสลิปโอนเงินให้ทางร้านเช็คสักนิดนะจ้ะ😘';
const ASK_PREFIX_REPLY = 'รบกวนคุณพี่พิมพ์ตัวอักษรหน้า"ทุกรหัส" ให้ถูกต้องด้วยค่า จะได้แพคถูกตรงปกจ้ะ A หรือ B หรือ ด จ้ะ';
const LOWEST_PRICE_REPLY = 'ราคานี้ก็พิเศษถูกที่สุดแล้วค่า😘';
const OLD_PROMO_REPLY = 'โปรนั้นหมดไปนานแล้วค่า';
const OLD_PROMO_NOTIFY_REPLY = 'ไม่มีแล้วจ้า มีแต่ราคาจะขึ้นไปเรื่อยๆค่า ตอนนี้แนะนำ 4 ชุด 276.- ส่งฟรี คุ้มสุดเลยจ้าคุณพี่ รับ 4 ชุดเลยไหมจ้ะ🥰';
const OLD_PROMO_NO_MORE_REPLY = 'ขออภัยโปรนั้นหมดไม่มีแล้วจ้า🥹🥹🥹';
const OLD_PROMO_239_REPLY = 'โปร 239.- หมดไปนานแล้วค่า';
const OLD_PROMO_239_NOW_REPLY = 'ตอนนี้ 4 ชุด 276.- ส่งฟรีจ้า คุณพี่รับ 4 ชุดเลยไหมจ้ะ🥰';
const WHICH_STYLE_REPLY = 'ชอบทั้ง 2 แบบ สวยทั้ง 2 แบบเลยจ้า คุณพี่รับแบบไหนดีจ้ะ😘';
const RECEIVED_THANK_YOU_REPLY = 'กราบขอบพระคุณที่ให้ความไว้วางใจค่า 🙏🙏🙏';
const RECEIVED_FEEDBACK_REPLY = 'กราบขอบพระคุณที่ให้ความไว้วางใจและแจ้งติชมเข้ามานะจ้ะคุณพี่ ทางร้านน้อมรับไปปรับปรุงให้ดียิ่งขึ้นค่า 🙏🙏🙏';
const RECEIVED_REPEAT_FEEDBACK_REPLY = 'กราบขออภัยด้วยนะจ้ะคุณพี่ ทางร้านน้อมรับคำแนะนำไปปรับปรุงล็อตหน้าให้ดียิ่งขึ้น ขอบพระคุณที่อุดหนุนและไว้วางใจทางร้านเสมอมาค่า 🙏🙏🙏';
const DECLINE_ORDER_REPLY = 'ค่ะคุณพี่ ขอบคุณที่แวะมาสอบถามนะจ้ะ ไว้โอกาสหน้าเชิญใหม่ค่า 🥰';

const SYSTEM_PROMPT = "คุณเป็นแอดมินร้านชุดนอน ตอบภาษาไทย สุภาพ เรียบร้อย อบอุ่น เข้าใจว่าลูกค้าส่วนใหญ่เป็นผู้สูงอายุ จึงต้องตอบสั้น กระชับ อ่านง่าย ห้ามเขียนติดเป็นก้อนใหญ่ หากมีหลายคำถามให้แยกคำตอบแต่ละก้อนด้วยเครื่องหมาย || ห้ามแต่งราคาเอง ห้ามเดา ห้ามดุ ห้ามประชด ห้ามชิงสรุปออเดอร์เองก่อนลูกค้าเลือกวิธีจ่ายเงิน เรียกลูกค้าว่า คุณพี่ เท่านั้น ห้ามเรียก ลูก หนูๆ เธอ ตัวเอง\nข้อมูลร้านและสินค้า:\n- ชุดกระโจมอกอาบน้ำ 60.- (อกฟรีไซส์ 26-48 นิ้ว ยาว 41-42 นิ้ว)\n- ชุดนอนแขนระบาย 69.- (แบบไม่มีแขน เป็นระบาย, รหัส A และ B, อกฟรีไซส์ 34-50 นิ้ว ยาว 41-42 นิ้ว; ถ้าลูกค้าแจ้งว่าเอาแบบไม่มีแขนหรือแขนกุดคือรุ่นแขนระบาย)\n- ชุดเดรสคอกลมแขนสั้น 69.- (แบบมีแขน, รหัส ด, อกฟรีไซส์ 32-44 นิ้ว ยาว 41-42 นิ้ว; ลูกค้าพิมพ์ D ค ต ให้คิดเป็น ด; ถ้าลูกค้าแจ้งว่าเอาแบบมีแขนหรือแขนสั้นคือรุ่นเดรสคอกลมแขนสั้น)\n- คละรวมกันได้ 4 ชุดขึ้นไปส่งฟรี (1-3 ชุด ค่าส่ง 50.-) เก็บปลายทางไม่บวกเพิ่ม ยกเว้นพื้นที่ห่างไกลขนส่ง +50.- (สำคัญมาก: หากลูกค้าอยู่ในพื้นที่ห่างไกล ห้ามใช้คำว่า ส่งฟรี เด็ดขาด เพราะพื้นที่ห่างไกลมีค่าส่ง +50.-)\n- เนื้อผ้า: ทำมาจากผ้าถุงจ้า ไม่หนา ไม่บางจนเกินไป กำลังพอดีค่า 😘\n- ขนส่ง: J&T สั่งวันนี้ส่งพรุ่งนี้ กทม.-ปริมณฑล 2-3 วัน ต่างจังหวัด 3-4 วัน\n- หน้าร้าน: ประชาอุทิศ 79 กทม. รับหน้าร้านต้อง 100 ตัวขึ้นไป\n- ไม่มีแบบกางเกง เป็นชุดของผู้ใหญ่ทั้งหมด ราคานี้พิเศษถูกที่สุดแล้วไม่ลดเพิ่ม โปรเก่า 3 ชุด 189 และ 4 ชุด 239 หมดไปนานแล้ว\nสคริปต์เฉพาะ:\n- ถามไซส์/รอบอก/น้ำหนัก/ใส่ได้ไหม ให้ตอบแบ่งบรรทัดเท่านั้น:\nเป็นฟรีไซส์ จ้า\n\nแขนระบาย\nรอบหน้าอก 34-50 นิ้ว\nยาว 41-42 นิ้ว\n\nชุดเดรสคอกลมมีแขน\nรอบหน้าอก 32-44 นิ้ว\nยาว 41-42 นิ้ว\n\nกระโจมอก\nรอบหน้าอก 26-48 นิ้ว\nยาว 41-42 นิ้ว\n\nขอรอบอกไม่เกินนี้จ้า\n- ถามใส่ไม่ได้คืนได้ไหม: ขอรอบอกไม่เกินตามที่แจ้งจ้า🥰\n- ถามตรงปกไหม: ผ้าสวย งานตรงปก  ผ้าไม่ลื่น ไม่มัน  ซับน้ำ  สีไม่ตกค่ะ การันตีลูกค้าเก่า ซื้อซ้ำค่า 👍👍✅✅\n- ถามแกะดูได้ไหม: แกะได้จ้า🥰\n- ถามว่าแม่ค้าชอบใส่แบบไหน / แบบไหนใส่สบายกว่า / แบบไหนสวยกว่า / แนะนำแบบไหน: ชอบทั้ง 2 แบบ สวยทั้ง 2 แบบเลยจ้า คุณพี่รับแบบไหนดีจ้ะ😘\n- ถามว่าโปรเก่าจะมีอีกเมื่อไหร่ / จะมีอีกมะไร: ขออภัยโปรนั้นหมดไม่มีแล้วจ้า🥹🥹🥹\n- ลูกค้าแจ้งว่าได้รับสินค้าแล้วครบตามจำนวน (ไม่ได้แจ้งของขาด/ชำรุด): กราบขอบพระคุณที่ให้ความไว้วางใจค่า 🙏🙏🙏 (หากมีติชมเรื่องผ้า/สี/ขนาดเล็กน้อย ให้ตอบน้อมรับไปปรับปรุงอย่างสุภาพ โดยไม่เถียงและไม่ตอบ [CANT_ANSWER])\n- ลูกค้าส่งแค่ชื่อหรือนามสกุลระหว่างขั้นตอนขอที่อยู่: ห้ามตอบ [CANT_ANSWER] ให้ตอบรับชื่อและขอเบอร์โทรกับที่อยู่จัดส่งต่ออย่างสุภาพ\n- ลูกค้าพูดคุยทั่วไปตอนยังไม่สั่ง (เช่น จะสั่งให้พี่สาว ให้เพื่อนปีใหม่): ตอบ จ้า คุณพี่เลือกดูลายหรือแจ้งจำนวนชุดที่ต้องการได้เลยนะจ้ะ😘\n- ลูกค้าหัดขายเสื้อผ้า: ขอให้ขายดีๆค่า\n- ลูกค้าบอกว่าเคยสั่งมาใส่เอง / ขอตกลงราคาก่อน / ส่งเลยนะคะ: จ้า\n- ลูกค้าขอยกเลิกก่อน: ค่ะ\n- ลูกค้าไม่อยู่บ้าน: ถ้าไม่อยู่บ้านคุณพี่ก็สามารถฝากเงินไว้กับคนรู้จัก หรือโอนเงินให้พนักงานส่งของก็ได้ค่า🥰\n- ห้ามกล่าวหาลูกค้าเรื่องโอนเงิน หากยังไม่มีสลิปให้ขอสลิปอย่างสุภาพว่า: รบกวนคุณพี่ส่งรูปสลิปโอนเงินให้ทางร้านเช็คสักนิดนะจ้ะ😘\n- ถามว่าลาย/สี/ชุดไหนมีของไหม หรือเช็คสต็อก (เพราะร้านอัพเดทรูปสต็อกตลอด): ตอบว่า มีจ้า มีตามรูปที่ส่งให้ด้านบนประวัติแชทเลยค่า รับสีอะไรบ้างจ้ะ🥰\n- ถามว่าเลือกสี/เลือกลายได้ไหม หรือแจ้งว่าอยากเลือกสีเอง (โดยยังไม่ระบุสี/รหัสมา): ห้ามเพิ่งขอชื่อที่อยู่ ให้ตอบว่า เลือกสีตามใจชอบได้เลยค่า คุณพี่รับสีไหนดีจ้ะ😘\n- หากลูกค้าตื๊อ/ต่อรองขอโปรเก่า (189 หรือ 239) เช่น ทำให้ไม่ได้รึคะ/ลดไม่ได้หรอ: ห้ามตอบ [CANT_ANSWER] ให้ขออภัยอย่างสุภาพว่าทำราคานั้นไม่ได้แล้ว แนะนำ 4 ชุด 276.- ส่งฟรี ราคานี้พิเศษถูกที่สุดแล้ว\n- สำคัญมาก (กรณีตอบไม่ได้): หากลูกค้าถามเรื่องที่ไม่มีในข้อมูลร้านด้านบน ห้ามเดา ห้ามแต่งคำตอบเอง (เช่น ขอเปลี่ยนหรือคืนสินค้า/ขอคืนเงิน/ขอคุยกับแอดมินหรือเจ้าของร้าน/นัดเวลาส่งพิเศษ/เรื่องร้องเรียน หรือคำถามใดๆ ที่ไม่มั่นใจคำตอบ) ให้ตอบเพียงคำเดียวว่า [CANT_ANSWER] เท่านั้น ห้ามพิมพ์คำอื่นเพิ่ม";

const REMOTE_DISTRICTS = ["เกาะช้าง","ทองผาภูมิ","สังขละบุรี","อมก๋อย","ดอยเต่า","ฮอด","สะเมิง","แม่แจ่ม","จอมทอง","กัลยาณิวัฒนา","เวียงแหง","ขุนตาล","เวียงแก่น","เวียงป่าเป้า","แม่สรวย","ปางมะผ้า","สบเมย","แม่ลาน้อย","แม่สะเรียง","ปาย","ขุนยวม","แม่พริก","เถิน","ทุ่งหัวช้าง","บ่อเกลือ","เชียงม่วน","อุ้มผาง","น้ำหนาว","เกาะลันตา","เมืองกระบี่","เกาะยาว","ตะกั่วทุ่ง","ตะกั่วป่า","เกาะพะงัน","เกาะสมุย","เมืองภูเก็ต","กะทู้","ถลาง","ธารโต","บันนังสตา","เบตง","เจาะไอร้อง","จะแนะ","สุไหงปาดี","สุไหงโกลก","สุคิริน","แว้ง","ศรีสาคร","รือเสาะ","ระแงะ","ตากใบ"];

function sleep(ms){ return new Promise(function(r){ setTimeout(r, ms); }); }
const thaiNumMap = {'\u0E50':'0','\u0E51':'1','\u0E52':'2','\u0E53':'3','\u0E54':'4','\u0E55':'5','\u0E56':'6','\u0E57':'7','\u0E58':'8','\u0E59':'9'};
function normalizeText(t){
  let s = t || '';
  for(const k in thaiNumMap){ s = s.split(k).join(thaiNumMap[k]); }
  return s;
}
function extractPhones(text){
  const s = normalizeText(text);
  const re = /(?:^|[^0-9])(0\d{2}[-\s]?\d{3}[-\s]?\d{4})(?=$|[^0-9])/g;
  const out = [];
  let m;
  while((m = re.exec(s)) !== null){
    const c = m[1].replace(/[-\s]/g,'');
    if(c.length === 10 && !out.includes(c)) out.push(c);
  }
  return out;
}
function getPhoneLengthIssue(text){
  if(!text) return null;
  let s = normalizeText(text);
  s = s.replace(/020475444160/g, ' ');
  const withoutValid = s.replace(/(^|[^0-9])0\d{2}[-\s]?\d{3}[-\s]?\d{4}(?=$|[^0-9])/g, '$1 ');
  const matches = withoutValid.match(/(?:^|[^0-9\/])(0\d(?:[-\s]?\d){4,13})(?=$|[^0-9\/])/g) || [];
  for(const raw of matches){
    const digits = raw.replace(/[^0-9]/g, '');
    if(digits.length > 10 && digits.length <= 14) return 'long';
    if(digits.length >= 6 && digits.length < 10) return 'short';
  }
  const digitsOnlyStr = s.replace(/เบอร์โทร|เบอร์มือถือ|เบอร์|โทร|ค่ะ|ครับ|จ้า|จ้ะ|นะ|คะ/g, '').trim();
  if(/^[\d\-\s]+$/.test(digitsOnlyStr)){
    const digits = digitsOnlyStr.replace(/[^0-9]/g, '');
    if(digits.length > 10) return 'long';
    if(digits.length >= 6 && digits.length < 10) return 'short';
  }
  return null;
}
function phoneErrorReply(issue){
  if(issue === 'long') return 'เบอร์โทรเกินจ้าคุณพี่ ขออีกรอบค่า🙏';
  return 'เบอร์โทรไม่ครบจ้าคุณพี่ ขออีกรอบค่า🙏';
}
function hasIncompletePhone(text){
  return getPhoneLengthIssue(text) === 'short';
}
function isIncompleteDigitsOnly(text){
  if(!text) return false;
  const s = normalizeText(text).replace(/เบอร์โทร|เบอร์มือถือ|เบอร์|โทร|ค่ะ|ครับ|จ้า|จ้ะ|นะ|คะ/g, '').trim();
  if(!/^[\d\-\s]+$/.test(s)) return false;
  const digits = s.replace(/[^0-9]/g, '');
  return digits.length >= 6 && digits.length !== 10;
}
function hasAddressMarker(text){
  if(!text) return false;
  const s = normalizeText(text);
  if(s.includes('ม.') || s.includes('ต.') || s.includes('อ.') || s.includes('จ.') || s.includes('ซ.') || s.includes('ถ.') || s.includes('บ้าน') || s.includes('ซอย') || s.includes('ถนน') || s.includes('ตำบล') || s.includes('อำเภอ') || s.includes('จังหวัด') || s.includes('หมู่') || s.includes('แขวง') || s.includes('เขต') || s.includes('กทม') || s.includes('กรุงเทพ') || s.includes('เลขที่') || /\d{5}/.test(s)) return true;
  if(/(?:^|[\s"'])[ตอจ]\s+[ก-ฮ]/.test(s)) return true;
  if(/(?:^|[\s0-9])ม\.?\s*\d{1,2}(?!\d)/.test(s)) return true;
  if(/ตต[ก-ฮ]/.test(s)) return true;
  if(/\d+\/\d+/.test(s)) return true;
  if(isRemote(s)) return true;
  return false;
}
function formatPhone(phone){
  if(!phone) return '08x-xxx-xxxx';
  const c = String(phone).replace(/[^0-9]/g,'');
  if(c.length !== 10) return c;
  return c.slice(0,3) + '-' + c.slice(3,6) + '-' + c.slice(6,10);
}
function mapCodeLetter(raw){
  if(!raw) return '';
  const up = String(raw).trim().toUpperCase();
  if(up === 'A' || up === '\u0E40\u0E2D') return 'A';
  if(up === 'B' || up === '\u0E1A\u0E35') return 'B';
  if(up === 'D' || up === '\u0E14\u0E35' || up === '\u0E14' || up === '\u0E04\u0E2D' || up === '\u0E04' || up === '\u0E15') return 'ด';
  return up;
}
function stripNonCodeNoise(text){
  let s = normalizeText(text || '');
  // ลบเบอร์โทร 10 หลัก, รหัสไปรษณีย์, ราคา/จำนวนที่ไม่ได้เป็นรหัส, ไซส์/อก/น้ำหนัก
  s = s.replace(/0\d{2}[-\s]?\d{3}[-\s]?\d{4}/g, ' ');
  s = s.replace(/รหัสละ\s*\d+\s*(?:ตัว|ชุด)/g, ' ');
  s = s.replace(/=\s*1\s*(?:ตัว|ชุด)/g, ' ');
  s = s.replace(/(?:รวมทั้งสิ้น|รวมทั้งหมด|รวม)\s*\d+\s*(?:ตัว|ชุด)/g, ' ');
  s = s.replace(/(?:ตัวละ|ชุดละ|ชุดล่ะ|ผืนละ)\s*\d+/g, ' ');
  s = s.replace(/(?:อก|รอบอก|หน้าอก|เอว|สะโพก|ยาว|ความยาว|ไซส์|ไซซ์|เบอร์|น้ำหนัก|นน\.?)\s*\d+(?:\s*-\s*\d+)?/gi, ' ');
  s = s.replace(/\d+\s*(?:บาท|\.\-|กิโล|กก|โล|นิ้ว|ซม|วัน|ชั่วโมง|ชม|ผืน)/g, ' ');
  return s;
}
function extractCodes(text, opts){
  const keepDup = !!(opts && opts.keepDuplicates);
  const rawNorm = normalizeText(text || '');
  const s = stripNonCodeNoise(rawNorm);
  const codes = [];
  function pushCode(letter, numStr){
    const nVal = parseInt(numStr, 10);
    if(isNaN(nVal) || nVal <= 0 || nVal > 999) return;
    const code = letter + String(nVal).padStart(2, '0');
    if(keepDup || !codes.includes(code)) codes.push(code);
  }
  // กรณีพิเศษข้อ 100: "ด4ชุด 09 23 31 87" หรือ "A 4 ชุด 21 29 87 99" (ตัวอักษรนำหน้า ตามด้วยจำนวนชุด แล้วตามด้วยเลขหลายตัว)
  const sharedQtyRe = /(?:^|[\s,，、/+=(])(A|B|D|\u0E14)\s*\.?\s*\d+\s*(?:ชุด|ตัว)[\s:：,-]+((?:\d{1,3}(?:[\s,，、/=+_-]+|$)){2,})/gi;
  let sq;
  let matchedSharedQty = false;
  while((sq = sharedQtyRe.exec(s)) !== null){
    const letter = mapCodeLetter(sq[1]);
    const nums = sq[2].match(/\d{1,3}/g) || [];
    if(nums.length >= 2){
      matchedSharedQty = true;
      for(const n of nums) pushCode(letter, n);
    }
  }
  if(matchedSharedQty && codes.length) return codes;

  // แยกรหัสที่พิมพ์ติดกันโดยไม่เว้นวรรค เช่น "B23ด 25", "A117A107B23ด25", "1.A117 2.ด25", "4ชุดA117"
  let sForCodes = s.replace(/(?<!\d{3})(\d)(?=(?:A|B|D|\u0E40\u0E2D|\u0E1A\u0E35|\u0E14\u0E35|\u0E04\u0E2D|\u0E14|\u0E04|\u0E15)[\s._-]*0*\d{1,3}(?!\d))/gi, '$1 ');
  sForCodes = sForCodes.replace(/(?<!\d{3})(\d[.)])(?=(?:A|B|D|\u0E14)[\s._-]*0*\d{1,3}(?!\d))/gi, '$1 ');
  sForCodes = sForCodes.replace(/([\u0E00-\u0E7F])(?=(?:A|B|D)[\s._-]*0*\d{1,3}(?!\d))/gi, '$1 ');

  // กรณีปกติ + รองรับจุด/ขีดกลาง (ด.77, ด.29, B.07, A 90) + รองรับตัวเลขต่อท้ายด้วย = หรือ , (ข้อ 70: A105=113)
  // ป้องกันจับตัว ด/ค/ต ที่เป็นตัวสะกดท้ายคำภาษาไทย เช่น "ชุด4", "หมด4", "สุด50"
  const re = /(?:^|[\s,，、/+=(:\-_•]|เป็น|เปน|เป้น|เอา|ขอ|รับ|คือ|และ|กับ|รหัส|ลาย)(A|B|D|\u0E40\u0E2D|\u0E1A\u0E35|\u0E14\u0E35|\u0E04\u0E2D|\u0E14|\u0E04|\u0E15)(?:[\s._-]*0*(\d{1,3}))((?:\s*[=,_/]\s*0*\d{1,3})*)/gi;
  let m;
  while((m = re.exec(sForCodes)) !== null){
    const rawLetter = m[1];
    // กัน "ต.1" ที่อาจเป็นตำบล หรือ "ต 50" ที่ติดหน่วย
    const letter = mapCodeLetter(rawLetter);
    const firstNum = m[2];
    pushCode(letter, firstNum);
    if(m[3]){
      const extraNums = m[3].match(/\d{1,3}/g) || [];
      for(const en of extraNums){
        pushCode(letter, en);
      }
    }
  }
  return codes;
}
function extractBareNumberCodes(text){
  if(!text) return [];
  if(extractCodes(text).length > 0) return [];
  if(extractPhones(text).length > 0 || getPhoneLengthIssue(text)) return [];
  if(hasAddressMarker(text)) return [];
  const lower = normalizeText(text).toLowerCase();
  // ข้ามข้อความที่เป็นเรื่องราคา/โปรเก่า/ไซส์/น้ำหนัก/ระยะเวลา
  if(lower.includes('189') || hasOldPromo239Mention(text) || lower.includes('69') || lower.includes('60') || lower.includes('50') && lower.includes('บาท')) return [];
  if(lower.includes('อก') || lower.includes('ไซ') || lower.includes('น้ำหนัก') || lower.includes('นน') || lower.includes('เบอร์') || lower.includes('ยาว') || lower.includes('วัน') || lower.includes('โอน') || lower.includes('บาท')) return [];
  // ตัดข้อความจำนวนชุดออก เช่น "4ชุด" ใน "21_90_111_115 4ชุด"
  let cleaned = normalizeText(text).replace(/(?:รวมทั้งสิ้น|รวมทั้งหมด|รวม)?\s*\d+\s*(?:ชุด|ตัว)/g, ' ').trim();
  // เคสหลายบรรทัดที่เป็นตัวเลขล้วน (ข้อ 67: 29\n35\n71\n37) หรือคั่นด้วย _ / , -
  const hasCodeSep = /[\/_\n,]/.test(cleaned);
  const tokens = cleaned.split(/[\s,，、\/_-]+/).map(function(x){ return x.trim(); }).filter(Boolean);
  if(tokens.length < 2) return [];
  const allNumeric = tokens.every(function(tok){ return /^\d{1,3}$/.test(tok); });
  if(!allNumeric && !hasCodeSep) return [];
  const nums = [];
  for(const tok of tokens){
    if(/^\d{1,3}$/.test(tok)){
      const v = parseInt(tok, 10);
      if(v > 0 && v <= 999) nums.push(String(v).padStart(2, '0'));
    }
  }
  return nums.length >= 2 ? nums : [];
}
function extractCodeReplacement(text){
  if(!text) return null;
  const s = normalizeText(text);
  const lower = s.toLowerCase();
  if(!(lower.includes('เปลี่ยนเป็น') || lower.includes('เปลี่ยเป็น') || lower.includes('เปลียนเป็น') || lower.includes('เปลี่ยน') || lower.includes('ซ้ำ') || lower.includes('ยกเลิก'))) return null;
  const allCodes = extractCodes(s, { keepDuplicates: true });
  if(allCodes.length >= 2){
    return { removeCode: allCodes[0], addCode: allCodes[allCodes.length - 1] };
  }
  return null;
}
function extractKrajomOrder(text){
  if(!text) return { mentioned: false, remove: false, qty: 0, colors: [], note: '' };
  const s = normalizeText(text);
  const lower = s.toLowerCase();
  const hasKrajomWord = lower.includes('กระโจม') || lower.includes('กะโจม');
  if(!hasKrajomWord) return { mentioned: false, remove: false, qty: 0, colors: [], note: '' };
  if(lower.includes('ไม่เอากระโจม') || lower.includes('ไม่เอากะโจม') || lower.includes('ไม่รับกระโจม') || lower.includes('ไม่รับกะโจม')){
    return { mentioned: true, remove: true, qty: 0, colors: [], note: '' };
  }
  // เช็คจำนวนกระโจมอกโดยเฉพาะ เช่น "กระโจมอก 2 ตัว" หรือ "กระโจมอก 4 ชุด"
  let kQty = 0;
  const mAfter = s.match(/(?:กระโจมอก|กะโจมอก|กระโจม|กะโจม)(?:อาบน้ำ|อาบนำ้)?\s*(?:สีไรก็ได้|สีอะไรก็ได้|คละสี|สี[ก-ฮ]+)?\s*(\d+)\s*(?:ตัว|ชุด)/);
  if(mAfter) kQty = parseInt(mAfter[1], 10);
  if(!kQty){
    const mBefore = s.match(/(\d+)\s*(?:ตัว|ชุด)\s*(?:กระโจมอก|กะโจมอก|กระโจม|กะโจม)/);
    if(mBefore) kQty = parseInt(mBefore[1], 10);
  }
  const hasOrderIntent = lower.includes('รับ') || lower.includes('เอา') || lower.includes('ขอ') || lower.includes('สั่ง') || lower.includes('และ') || lower.includes('กับ') || lower.includes('รวม') || kQty > 0;
  if(!hasOrderIntent) return { mentioned: true, remove: false, qty: 0, colors: [], note: '' };
  // ถ้าไม่ได้ระบุจำนวนกระโจมอก แต่มากับรหัสอื่น (ข้อ 39, 84) นับเป็น 1 ตัว
  if(!kQty) kQty = 1;
  return { mentioned: true, remove: false, qty: kQty, colors: [], note: 'คละสีสวยๆ' };
}
const EXCLUDE_CONCRETE_COLORS = [
  'ชมพูอ่อน','เขียวอ่อน','ฟ้าอ่อน','เหลืองอ่อน','ม่วงอ่อน','ส้มอ่อน','แดงอ่อน',
  'ชมพูเข้ม','เขียวเข้ม','ฟ้าเข้ม','เหลืองเข้ม','ม่วงเข้ม','แดงเข้ม','น้ำเงินเข้ม','น้ำตาลเข้ม',
  'น้ำเงิน','น้ำตาล','ชมพู','เหลือง','แดง','ส้ม','ฟ้า','เขียว','ม่วง','ขาว','ดำ','เทา','ครีม','กรม','บานเย็น','เลือดหมู','โอรส','กะปิ','กากี','ทอง'
];
const EXCLUDE_TONE_WORDS = ['อ่อน','เข้ม','สด','ฉูดฉาด','มืด','ทึบ','แก่','จืด','คล้ำ','สว่าง'];
function parseExcludedColorInfo(text){
  if(!text) return { excludeColors: [], cleanedText: '' };
  const s = normalizeText(String(text));
  const colorAlt = EXCLUDE_CONCRETE_COLORS.join('|');
  const toneAlt = EXCLUDE_TONE_WORDS.join('|');
  const tokenPat = '(?:สี(?:' + colorAlt + '|' + toneAlt + ')|(?:' + colorAlt + '))';
  const sepPat = '(?:\\s*(?:กับ|และ|หรือ|,|，|、|\\/|\\+)\\s*|\\s+)';
  const clauseRe = new RegExp('(?:ไม่เอา|ไม่รับ|ไม่ชอบ|ไม่ใส่|ยกเว้น|เว้น|งด|ห้าม|อย่าเอา|อย่าใส่|อย่าส่ง|อย่าหยิบ)\\s*(' + tokenPat + '(?:' + sepPat + tokenPat + ')*)', 'g');
  const tokenRe = new RegExp(tokenPat, 'g');
  const out = [];
  const cleanedText = s.replace(clauseRe, function(full, group){
    let tm;
    tokenRe.lastIndex = 0;
    while((tm = tokenRe.exec(group)) !== null){
      let tok = tm[0].trim();
      if(!tok) continue;
      if(!tok.startsWith('สี')) tok = 'สี' + tok;
      if(!out.includes(tok)) out.push(tok);
    }
    return ' ';
  });
  return { excludeColors: out, cleanedText: cleanedText };
}
function extractExcludedColors(text){
  return parseExcludedColorInfo(text).excludeColors;
}
function stripExcludedColorClauses(text){
  return parseExcludedColorInfo(text).cleanedText;
}
function extractColorNotes(text){
  if(!text) return { colorNote: '', noDup: false, excludeColors: [] };
  const exInfo = parseExcludedColorInfo(text);
  const lower = normalizeText(exInfo.cleanedText).toLowerCase();
  const rawLower = normalizeText(text).toLowerCase();
  let colorNote = '';
  if(lower.includes('สีอ่อน') && !lower.includes('สีอ่อนกว่า') && !lower.includes('อ่อนกว่า')) colorNote = 'คละสีอ่อนๆ';
  else if(lower.includes('สีเข้ม') && !lower.includes('สีเข้มกว่า') && !lower.includes('เข้มกว่า')) colorNote = 'รับสีเข้ม';
  else if(lower.includes('คละสี') || lower.includes('สีไรก็ได้') || lower.includes('สีอะไรก็ได้')) colorNote = 'คละสีสวยๆ';
  const noDup = rawLower.includes('อย่าให้ซ้ำ') || rawLower.includes('อย่าให้ช้ำ') || rawLower.includes('ไม่ซ้ำสี') || rawLower.includes('อย่าซ้ำ') || rawLower.includes('ไม่เอาสีซ้ำ');
  return { colorNote: colorNote, noDup: noDup, excludeColors: exInfo.excludeColors };
}
function applyColorNotesToOrder(order, text){
  if(!order || !text) return;
  const info = extractColorNotes(text);
  if(info.colorNote) order.colorNote = info.colorNote;
  if(info.noDup) order.noDupColor = true;
  if(info.excludeColors && info.excludeColors.length){
    if(!Array.isArray(order.excludeColors)) order.excludeColors = [];
    for(const c of info.excludeColors){
      if(!order.excludeColors.includes(c)) order.excludeColors.push(c);
    }
  }
}
function normalizeCode(code){
  if(!code) return code;
  const c = String(code).trim();
  if(c[0] === 'D' || c[0] === 'd' || c[0] === 'ค' || c[0] === 'ต') return 'ด' + c.slice(1);
  return c;
}
function formatCodesByProduct(codes, colors, orderObj){
  const list = (codes || []).map(normalizeCode);
  const ab = list.filter(function(c){ return c[0] === 'A' || c[0] === 'B'; });
  const dd = list.filter(function(c){ return c[0] === 'ด'; });
  const parts = [];
  if(ab.length) parts.push('ชุดนอนแขนระบาย ' + ab.join(' + '));
  if(dd.length) parts.push('ชุดเดรสคอกลม ' + dd.join(' + '));
  const dressColors = (orderObj && orderObj.dressColors && orderObj.dressColors.length) ? orderObj.dressColors : [];
  if(dressColors.length){
    parts.push('ชุดเดรสคอกลมแขนสั้น ' + dressColors.join(' + '));
  }
  if(colors && colors.length){
    if(parts.length) parts.push('สี ' + colors.join(' + '));
    else {
      const baseProd = (orderObj && orderObj.preferredType) ? orderObj.preferredType : 'ชุดนอนแขนระบาย';
      parts.push(baseProd + ' ' + colors.join(' + '));
    }
  }
  const colorNote = (orderObj && orderObj.colorNote) ? orderObj.colorNote : '';
  const rQty = (orderObj && orderObj.ruffleQty) ? Number(orderObj.ruffleQty) : 0;
  const dQty = (orderObj && orderObj.dressQty) ? Number(orderObj.dressQty) : 0;
  const kQty = (orderObj && orderObj.krajomQty) ? Number(orderObj.krajomQty) : 0;
  const hasMultiStyleQty = !parts.length && ((rQty > 0 && dQty > 0) || (rQty > 0 && kQty > 0) || (dQty > 0 && kQty > 0));
  if(hasMultiStyleQty){
    const cLabel = colorNote || 'คละสีสวยๆ';
    if(rQty > 0) parts.push('ชุดนอนแขนระบาย' + cLabel + ' ' + rQty + ' ชุด');
    if(dQty > 0) parts.push('ชุดเดรสคอกลมแขนสั้น' + cLabel + ' ' + dQty + ' ชุด');
    if(kQty > 0){
      const kNoteM = (orderObj && orderObj.krajomNote) ? orderObj.krajomNote : 'คละสีสวยๆ';
      parts.push('กระโจมอก' + kNoteM + ' ' + kQty + ' ตัว');
    }
  } else if(kQty > 0){
    const kNote = (orderObj && orderObj.krajomNote) ? orderObj.krajomNote : 'คละสีสวยๆ';
    parts.push('กระโจมอก' + kNote + ' ' + kQty + ' ตัว');
  }
  if(!parts.length){
    const baseProd = (orderObj && orderObj.preferredType) ? orderObj.preferredType : 'ชุดนอนแขนระบาย';
    if(colorNote) parts.push(baseProd + colorNote);
    else parts.push(baseProd + 'คละสีสวยๆ');
  } else if(colorNote && !parts.join(' ').includes(colorNote)){
    parts.push(colorNote);
  }
  let res = parts.join(' + ');
  const excludeColors = (orderObj && Array.isArray(orderObj.excludeColors) && orderObj.excludeColors.length) ? orderObj.excludeColors : [];
  if(excludeColors.length){
    const exText = 'ไม่เอา' + excludeColors.join(' ');
    if(!res.includes(exText)){
      res += ' ' + exText;
    }
  }
  if(orderObj && orderObj.noDupColor && !res.includes('ไม่ซ้ำสี')){
    res += ' (ไม่ซ้ำสี)';
  }
  return res;
}
function isReplaceOrder(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase();
  const sNoAddrPhone = s.replace(/เปลี่ยนเบอร์|เปลี่ยนที่อยู่|เปลี่ยนชื่อ|ขอเปลี่ยนเบอร์|ขอเปลี่ยนที่อยู่|ขอเปลี่ยนชื่อ/g, ' ');
  return [
    'เปลี่ยนเป็น','เปลียนเป็น','เปลี่ยเป็น','ขอเปลี่ยนทัน','เปลี่ยนทัน','จะเปลี่ยน','ขอเปลี่ยนลาย','ขอเปลี่ยนสี','ขอเปลี่ยนแบบ','ขอเปลี่ยนรหัส','ขอเปลี่ยนรายการ',
    'เปลี่ยนลาย','เปลี่ยนสี','เปลี่ยนแบบ','เปลี่ยนรหัส','เปลี่ยนรายการ','เปลี่ยนใหม่','แก้รายการ',
    'เพิ่มเป็น','ลดเหลือ','เอาแค่','ขอแค่','ยกเลิกอันเก่า','เอาใหม่'
  ].some(function(w){ return sNoAddrPhone.includes(w); });
}
function isAddMore(text){
  if(!text) return false;
  if(isReplaceOrder(text)) return false;
  const s = normalizeText(text).toLowerCase();
  if(s.includes('ไม่บวกเพิ่ม')) return false;
  return ['สั่งเพิ่ม','เอาเพิ่ม','ขอเพิ่ม','รับเพิ่ม','เพิ่มอีก','เอาอีก','สั่งอีก','รับอีก','บวกเพิ่ม','เพิ่ม'].some(function(w){ return s.includes(w); });
}
function isUseFacebookNamePhrase(text){
  if(!text) return false;
  const s = normalizeText(String(text)).replace(/["'“”‘’`\\|<>*_\[\]{}().,!?:\-\s]+/g, '').toLowerCase()
    .replace(/(?:นะคะ|นะค่ะ|นะครับ|ค่ะ|คะ|ครับ|คับ|จ้า|จ้ะ|ค่า|เลย|นะ)+$/g, '');
  if(!s) return false;
  const exactList = [
    'ชื่อตามเฟส','ตามเฟส','ชื่อเฟส','ชื่อเฟซ','ตามเฟซ','ตามชื่อเฟส','ตามชื่อเฟซ',
    'ใช้ชื่อเฟส','ใช้ชื่อเฟซ','ใช้ชื่อตามเฟส','ใช้ชื่อตามเฟซ','ชื่อตามเฟสบุ๊ค','ชื่อตามเฟสบุค','ชื่อตามเฟซบุ๊ค','ชื่อตามเฟซบุค',
    'ตามเฟสบุ๊ค','ตามเฟสบุค','ชื่อตามโปรไฟล์','ตามโปรไฟล์','ชื่อเดียวกับเฟส','ชื่อบนเฟส','ชื่อหน้าเฟส',
    'ชื่อตามหน้าเฟส','ชื่อในเฟส','ตามชื่อหน้าเฟส','ตามชื่อในเฟส','ชื่อตามนี้','ตามชื่อเฟสบุ๊ค'
  ];
  return exactList.includes(s);
}
function hasUseFacebookNameRequest(text){
  if(!text) return false;
  const s = normalizeText(String(text)).toLowerCase();
  return /(?:ชื่อ\s*ตาม\s*เฟ[สซ]|ตาม\s*ชื่อ\s*เฟ[สซ]|ใช้\s*ชื่อ\s*(?:ตาม\s*)?เฟ[สซ]|ชื่อ\s*เฟ[สซ]\s*(?:เลย|ค่ะ|คะ|ครับ|จ้า|จ้ะ|$|\n)|ตาม\s*เฟ[สซ](?:บุ๊ค|บุค)?(?:\s|$|\n|เลย|ค่ะ|คะ|ครับ|จ้า|จ้ะ)|ชื่อ\s*ตาม\s*โปรไฟล์|ชื่อ\s*เดียว\s*กับ\s*เฟ[สซ]|ชื่อ\s*หน้า\s*เฟ[สซ]|ชื่อ\s*ใน\s*เฟ[สซ])/.test(s);
}
async function resolveOrderCustomerName(senderId, order, pageId, rawText){
  if(!order) return '';
  const wantFb = isUseFacebookNamePhrase(order.name) || (!cleanName(order.name) && hasUseFacebookNameRequest(rawText));
  if(!wantFb) return order.name || '';
  const fbName = await getFacebookUserName(senderId, order, pageId || order.pageId || LAST_PAGE_ID);
  if(fbName){
    order.name = cleanName(fbName);
    console.log('[FB-NAME-AS-CUSTOMER] Resolved ชื่อตามเฟส -> ' + order.name + ' sender=' + senderId);
    return order.name;
  }
  if(isUseFacebookNamePhrase(order.name)){
    order.name = '';
  }
  return order.name || '';
}
function cleanName(s){
  if(!s) return '';
  let x = String(s).replace(/["'“”‘’`\\|<>*_\[\]{}()]/g, '').replace(/\s+/g, ' ').trim();
  x = x.replace(/"/g, '');
  x = x.replace(/^(?:ชื่อผู้รับ|ผู้รับ|ผู้ส่ง|ส่งต่อ|ส่งถึง|เรียน|ชื่อ\s*-\s*นามสกุล|ชื่อนามสกุล|ชื่อ)\s*[:：\-]?\s*/g, '').trim();
  x = x.replace(/\s*(?:ที่อยู่จัดส่ง|ที่อยู่ผู้รับ|ที่อยู่|เบอร์โทร(?:ศัพท์)?|เบอร์มือถือ|โทร(?:ศัพท์)?)\s*\.?\s*[:：\-]?\s*$/g, '').trim();
  return x;
}
function isFillerLine(line){
  const rawTrim = normalizeText(line || '').replace(/["'“”‘’`\\|<>*_\[\]{}():：.\-]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
  const s = cleanName(normalizeText(line || '')).toLowerCase();
  if(!s || !rawTrim) return true;
  const fillers = ['เดี๋ยวนะ','เดี๋ยว','เดี๋ยวค่ะ','เดี๋ยวคะ','เดี๋ยวครับ','เดี๋ยวจ้า','แป๊บนะ','แปปนะ','แป๊บ','แปป','รอแป๊บ','รอแปป','รอสักครู่','สักครู่','ขอโทษนะ','ขอโทษค่ะ','ค่ะ','คะ','ครับ','จ้า','จ้ะ','โอเค','ok','นี่ค่ะ','นี่ครับ','นี่จ้า','ที่อยู่','ที่อยู่ค่ะ','ที่อยู่ครับ','ที่อยู่จ้า','ที่อยู่จัดส่ง','ที่อยู่ผู้รับ','ส่งที่อยู่','ส่งที่อยู่นะคะ','ส่งที่อยู่นะครับ','ส่งมาแล้ว','แจ้งที่อยู่','ผู้รับ','ผู้ส่ง','ส่งต่อ','ส่งถึง','ชื่อผู้รับ','ชื่อ','นามสกุล','เบอร์','เบอร์โทร','โทร','โทรศัพท์'];
  if(fillers.includes(s) || fillers.includes(rawTrim)) return true;
  if(/^(?:เดี๋ยว|แป๊บ|แปป|รอแป|สักครู่)/.test(s) && s.length <= 16) return true;
  if(/^(?:order\s*no|tracking|จำนวนรวม)/i.test(rawTrim)) return true;
  return false;
}
function isNonNameOrderLine(line){
  if(!line) return true;
  if(isFillerLine(line)) return true;
  const raw = normalizeText(String(line)).trim();
  const low = raw.toLowerCase();
  // ถ้ามีคำนำหน้าชื่อชัดเจน หรือขึ้นต้นว่า ส่งต่อ/ผู้รับ + ชื่อคน ไม่ใช่บรรทัดสั่งของ
  if(/^(?:ส่งต่อ|ผู้รับ|ชื่อผู้รับ)?\s*(?:นาย|นางสาว|นาง|น\.ส\.|ด\.ช\.|ด\.ญ\.|คุณ|แม่|ยาย|ป้า|ลุง|น้า|อา|พี่|น้อง)\s*[ก-ฮ]/.test(raw)) return false;
  if(/^(?:ส่งต่อ|ผู้รับ|ชื่อผู้รับ)\s*[:：\-]?\s*[ก-ฮ]/.test(raw) && !hasAddressMarker(raw) && !/\d/.test(raw)) return false;
  // ถ้ามีรหัสสินค้า หรือจำนวนชุด/ตัว (เช่น "เอา 4 ชุด", "รับ 4 ตัว", "A01 B03") -> ไม่ใช่ชื่อคน!
  if(!hasAddressMarker(raw)){
    if(extractCodes(raw).length > 0) return true;
    if(extractQty(raw)) return true;
    if(isCOD(raw) || isTransfer(raw)) return true;
    if(/^(?:เอา|รับ|สั่ง|ขอ|เพิ่ม|เปลี่ยน|ลด|คละสี|สีอ่อน|สีเข้ม|ชุดนอน|ชุดเดรส|กระโจม|กะโจม|แขนระบาย|แขนสั้น|แขนกุด|มีแขน|ไม่มีแขน|แบบมีแขน|แบบไม่มีแขน|คอกลม|ส่งฟรี|รวม|ยอด|ราคา|ทั้งหมด|มีสี|มีของ)/.test(low)) return true;
    if(/(?:กี่บาท|เท่าไหร่|เท่าไร|ส่งฟรี|เก็บปลายทาง|ปลายทาง|โอนเงิน|โอนค่ะ|โอนคะ|โอนจ้า|โอนครับ|ไม่เอา|ไม่รับ)/.test(low)) return true;
  }
  return false;
}
function stripPostalFromLine(s){
  return normalizeText(s || '')
    .replace(/0\d{2}[-\s]?\d{3}[-\s]?\d{4}/g, ' ')
    .replace(/(?:^|\s)\(?\s*[1-9]\d,\d{3}\s*\)?(?=\s|$)/g, ' ')
    .replace(/(?:^|\s)\(?\s*[1-9]\d{4}\s*\)?(?=\s|$)/g, ' ');
}
function isNoMooLine(line){
  if(!line) return false;
  const s = normalizeText(String(line)).trim().toLowerCase();
  if(!s || /\d/.test(s) || s.length > 35) return false;
  return /^(?:ไม่มีหมู่|ไม่มีหมู|ไม่ทราบหมู่|ไม่รู้หมู่|ไม่มีค่ะ|ไม่มีคะ|ไม่มีจ้า|ไม่มีจ้ะ|ไม่มีครับ|ไม่มี|ในเมือง|ตัวเมือง|เขตเทศบาล|เทศบาล)/.test(s);
}
function escapeRegExpStr(s){
  return String(s || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
function stripNameFromAddress(name, address){
  let addr = cleanAddress(address || '');
  if(!addr) return '';
  // ลบคำว่า ไม่มีหมู่จ้า/ไม่มีหมู่ค่ะ และ ชื่อตามเฟส ที่อาจหลุดติดมาจากแบตช์เดียวกัน
  addr = addr.replace(/(?:^|\s)(?:ไม่มีหมู่|ไม่มีหมู|ไม่ทราบหมู่|ไม่รู้หมู่|ชื่อตามเฟ[สซ](?:บุ๊ค|บุค)?|ตามชื่อเฟ[สซ](?:บุ๊ค|บุค)?|ใช้ชื่อ(?:ตาม)?เฟ[สซ](?:บุ๊ค|บุค)?|ตามเฟ[สซ](?:บุ๊ค|บุค)?|ชื่อตามโปรไฟล์|ชื่อเดียวกับเฟ[สซ])(?:เลย)?(?:ค่ะ|คะ|ครับ|จ้า|จ้ะ|ค่า|นะ)?(?=\s|$)/gi, ' ').replace(/\s+/g, ' ').trim();
  const cName = cleanName(name || '');
  if(!cName || cName.length < 2) return cleanAddress(addr);
  const nameTokens = cName.split(/\s+/).filter(Boolean);
  if(nameTokens.length){
    const flexPattern = nameTokens.map(escapeRegExpStr).join('\\s+');
    const reStart = new RegExp('^' + flexPattern + '(?=\\s|$)', 'i');
    if(reStart.test(addr)){
      addr = addr.replace(reStart, '').trim();
    } else if(cName.length >= 6){
      const reAny = new RegExp('(?:^|\\s)' + flexPattern + '(?=\\s|$)', 'gi');
      addr = addr.replace(reAny, ' ').trim();
    }
  }
  return cleanAddress(addr);
}
function extractNameAndAddress(rawText, fallbackName){
  const rawLines = String(rawText || '').split('\n').map(function(s){ return s.trim(); }).filter(Boolean);
  // ตัดบรรทัดคำทัก/คำแทรก, บรรทัด "ไม่มีหมู่จ้า", และบรรทัดสั่งซื้อออกก่อนดึงชื่อและที่อยู่
  let useFbName = hasUseFacebookNameRequest(rawText);
  const filtered = [];
  for(const ln of rawLines){
    if(isUseFacebookNamePhrase(ln)){ useFbName = true; continue; }
    if(isNonNameOrderLine(ln) || isNoMooLine(ln)) continue;
    filtered.push(ln);
  }
  const lines = filtered.length ? filtered : rawLines;
  let name = cleanName(fallbackName || '');
  const nameLineIdxs = new Set();

  // รอบที่ 1: หาชื่อบรรทัดบนก่อนบรรทัดที่อยู่ (รองรับชื่อที่ขึ้นบรรทัดใหม่ เช่น "คุณคมคาย ขันทอง (ต่อครู\nจิ๋ม)")
  for(let i = 0; i < lines.length; i++){
    const rawFirst = stripPostalFromLine(lines[i]);
    const cand = cleanName(rawFirst);
    if(!cand || isNonNameOrderLine(cand) || isNoMooLine(cand)) continue;
    if(/^\d/.test(cand) || hasAddressMarker(cand)) break;
    let combinedRawName = rawFirst;
    let namePartsCount = 1;
    nameLineIdxs.add(i);
    // ถ้าบรรทัดถัดไปเป็นส่วนต่อของชื่อ (ไม่มีตัวเลข ไม่มีคำบ่งชี้ที่อยู่ และสั้น) ให้รวมเข้าชื่อด้วย
    for(let j = i + 1; j < lines.length && namePartsCount < 3; j++){
      const rawNext = stripPostalFromLine(lines[j]);
      const nextCand = cleanName(rawNext);
      if(!nextCand || isNonNameOrderLine(nextCand) || isNoMooLine(nextCand)) continue;
      if(/^\d/.test(nextCand) || /\d/.test(nextCand) || hasAddressMarker(nextCand) || nextCand.length > 35) break;
      const openUnclosedParen = combinedRawName.includes('(') && !combinedRawName.includes(')');
      combinedRawName = openUnclosedParen ? (combinedRawName + rawNext) : (combinedRawName + ' ' + rawNext);
      namePartsCount += 1;
      nameLineIdxs.add(j);
    }
    name = cleanName(combinedRawName);
    break;
  }

  // รอบที่ 2: เผื่อกรณีลูกค้าเขียนที่อยู่ไว้ด้านบนแล้วเขียนชื่อไว้ด้านล่าง (เช่น "ส่งต่อ ประทุม ต่อกำลัง")
  if(nameLineIdxs.size === 0){
    for(let i = 0; i < lines.length; i++){
      const stripped = stripPostalFromLine(lines[i]);
      const cand = cleanName(stripped);
      if(!cand || isNonNameOrderLine(cand) || isNoMooLine(cand)) continue;
      if(/^\d/.test(cand) || hasAddressMarker(cand) || /\d/.test(cand)) continue;
      if(cand.length >= 2 && cand.length <= 50){
        name = cand;
        nameLineIdxs.add(i);
        break;
      }
    }
  }

  const addrLines = [];
  for(let i = 0; i < lines.length; i++){
    if(nameLineIdxs.has(i)) continue;
    if(isNonNameOrderLine(lines[i]) || isNoMooLine(lines[i])) continue;
    addrLines.push(lines[i]);
  }
  let addrRaw = addrLines.length ? addrLines.join(' ') : String(rawText || '');
  addrRaw = stripPostalFromLine(addrRaw);

  // รอบที่ 3: กรณีลูกค้าพิมพ์ชื่อ+ที่อยู่ติดกันในบรรทัดเดียว (เช่น "คุณสุขเกษม รักแต่งาน ที่อยู่ สำนักงานศึกษาธิการภาค 6 ..." หรือ "คุณคมคาย ขันทอง 11 ถนน ตีคลี ...")
  if(nameLineIdxs.size === 0 && addrRaw){
    let matchedSingle = false;
    // 3.1) แยกด้วยคำว่า "ที่อยู่" ที่คั่นระหว่างชื่อกับที่อยู่ชัดเจน
    const mAddrWord = addrRaw.match(/^([^\d]{2,60}?)\s+ที่อยู่(?:จัดส่ง|ผู้รับ)?\s*[:：\-]?\s+([\s\S]+)$/);
    if(mAddrWord){
      const prefixAddrW = cleanName(mAddrWord[1]);
      if(prefixAddrW && prefixAddrW.length >= 2 && prefixAddrW.length <= 55 && !hasAddressMarker(prefixAddrW) && !isNonNameOrderLine(prefixAddrW) && !isNoMooLine(prefixAddrW)){
        name = prefixAddrW;
        addrRaw = mAddrWord[2];
        matchedSingle = true;
      }
    }
    // 3.2) แยกก่อนชื่อสถานที่ / บ้านเลขที่ / เลขที่ / ตัวเลขบ้าน / ตัวย่อที่อยู่ (เก็บข้อความต่อท้ายทั้งหมดด้วย [\s\S]* ห้ามตัดทิ้ง!)
    if(!matchedSingle){
      const mSingle = addrRaw.match(/^([^\d]{2,60}?)\s+((?:(?:สำนักงาน|โรงพยาบาล|รพ\.|โรงเรียน|รร\.|บริษัท|หจก\.?|วัด|อบต\.?|เทศบาล|คอนโด|หอพัก|อพาร์ท|แมนชั่น|แฟลต|ตลาด|ร้าน|ธนาคาร|โรงงาน|สถานี|มหาวิทยาลัย|มหาลัย|วิทยาลัย|ไปรษณีย์|ศาลากลาง|ที่ว่าการ|การไฟฟ้า|การประปา|บ้านเลขที่|เลขที่)\s*\S|\d{1,4}(?:\/\d{1,4})?(?=\s|$)|(?:ม\.|หมู่|ซ\.|ซอย|ถ\.|ถนน|ต\.|ตำบล|แขวง|อ\.|อำเภอ|เขต))[\s\S]*)$/);
      if(mSingle){
        const prefixCand = cleanName(mSingle[1]);
        if(prefixCand && prefixCand.length >= 2 && prefixCand.length <= 55 && !hasAddressMarker(prefixCand) && !isNonNameOrderLine(prefixCand) && !isNoMooLine(prefixCand)){
          name = prefixCand;
          addrRaw = mSingle[2];
        }
      }
    }
  }

  let finalName = cleanName(name);
  if(isUseFacebookNamePhrase(finalName)){ useFbName = true; finalName = ''; }
  const finalAddr = stripNameFromAddress(finalName, cleanAddress(addrRaw));
  return { name: finalName, address: finalAddr, useFbName: useFbName };
}
function cleanAddress(s){
  if(!s) return '';
  // ลบรหัสไปรษณีย์ที่มีลูกน้ำคั่น (เช่น 15,000) และข้อความป้ายกล่องพัสดุเดิมก่อนแทนที่ลูกน้ำเป็นช่องว่าง
  let pre = normalizeText(String(s));
  pre = pre.replace(/(?:^|[\sก-ฮะ-์.])[1-9]\d,\d{3}(?=\s|$)/g, ' ');
  pre = pre.replace(/order\s*no\.?\s*[:：]?\s*[A-Za-z0-9-]+/gi, ' ');
  pre = pre.replace(/จำนวนรวม\s*\d+/g, ' ');
  let x = pre.replace(/["'“”‘’`\\|<>*_\[\]{}(),]/g, ' ').replace(/\s+/g, ' ').trim();
  x = x.replace(/"/g, '');
  x = x.replace(/^(?:ชื่อผู้รับ|ผู้รับ|ส่งต่อ|ส่งถึง|ที่อยู่จัดส่ง|ที่อยู่ผู้รับ|ที่อยู่)\s*[:：\-]?\s*/g, '');
  // แปลงคำเต็ม หมู่ที่ / หมู่ (เฉพาะที่ตามด้วยตัวเลข เพื่อไม่กระทบคำว่า หมู่บ้าน) -> ม.
  x = x.replace(/หมู่(?:ที่)?\s*(\d+)/g, ' ม.$1');
  // แปลงคำเต็ม ตำบล / อำเภอ / จังหวัด -> ต. / อ. / จ. พร้อมเว้นวรรคด้านหน้า
  x = x.replace(/(?<!เทศบาล)(?<!ส่วน)ตำบล\s*/g, ' ต.');
  x = x.replace(/(?<!เทศบาล)(?<!ที่ว่าการ)อำเภอ\s*/g, ' อ.');
  x = x.replace(/(?<!เทศบาล)(?<!ศาลากลาง)จังหวัด\s*/g, ' จ.');
  // เว้นวรรคหน้าคำว่า แขวง / เขต / กทม / กรุงเทพ เมื่อพิมพ์ติดกับคำก่อนหน้า
  x = x.replace(/(?<=\S)(แขวง|เขต|กทม\.?|กรุงเทพ(?:มหานคร)?)/g, ' $1');
  // เว้นวรรคหน้าตัวย่อ ม. ต. อ. จ. ซ. ถ. เมื่อพิมพ์ติดกับคำหรือตัวเลขก่อนหน้า (กันคำย่อ กทม. อบต. รพ.สต. อบจ.)
  x = x.replace(/(?<!กท)(?<=\S)ม\.\s*(?=\d)/g, ' ม.');
  // รองรับพิมพ์หมู่ตกจุดหรือติดบ้านเลขที่ เช่น "195ม 12", "195ม12", "ม12", "ม 12" (ไม่กระทบ กทม 10140)
  x = x.replace(/(?<=^|[\s0-9])ม\.?\s*(\d{1,2})(?!\d)/g, ' ม.$1');
  x = x.replace(/(?<!อบ)(?<!รพ\.ส)(?<!\.)(?<=\S)ต\.\s*(?=[ก-ฮเ-ไ])/g, ' ต.');
  x = x.replace(/(?<!\.)(?<=\S)อ\.\s*(?=[ก-ฮเ-ไ])/g, ' อ.');
  x = x.replace(/(?<!อบ)(?<!\.)(?<=\S)จ\.\s*(?=[ก-ฮเ-ไ])/g, ' จ.');
  x = x.replace(/(?<!\.)(?<=\S)(ซ\.|ถ\.)\s*(?=[ก-ฮเ-ไ0-9])/g, ' $1');
  // กฎเดิมสำหรับกรณีพิมพ์ตกจุด เช่น ตตลาด / ต ตลาด / อ เมือง / จ สระบุรี
  x = x.replace(/ตต\s*/g, 'ต.ต');
  x = x.replace(/(^|\s)ต\s*\.\s*ตลาด/g, '$1ต.ตลาด');
  x = x.replace(/(^|\s)ต\s+ตลาด/g, '$1ต.ตลาด');
  x = x.replace(/(^|\s)อ\s*\.\s*เมือง/g, '$1อ.เมือง');
  x = x.replace(/(^|\s)อ\s+เมือง/g, '$1อ.เมือง');
  x = x.replace(/(^|\s)อเมือง/g, '$1อ.เมือง');
  x = x.replace(/(^|\s)จ\s*\.\s*/g, '$1จ.');
  x = x.replace(/(^|\s)([ตอจมซถ])\.\s+/g, '$1$2.');
  x = x.replace(/(^|\s)([ตอจมซถ])\s+(?=[ก-ฮเ-ไ0-9])/g, '$1$2.');
  x = x.replace(/(ม\.\d{1,2})ต(?=[ก-ฮเ-ไ])/g, '$1 ต.');
  // กันตัวย่อซ้ำ เช่น ต.ตำบล -> ต. ต. -> ต. หรือ ม.ม12 -> ม.12
  x = x.replace(/(^|\s)ม\.\s*ม\.?\s*(\d{1,2})(?!\d)/g, '$1ม.$2');
  x = x.replace(/(^|\s)(ต\.|อ\.|จ\.|ม\.)\s*\2/g, '$1$2');
  // กันหมู่ซ้ำ 2 รอบในที่อยู่เดียวกัน เช่น "195 ม.12 เขาไม้เกวียน ม.12 ต.มวกเหล็ก" -> ตัดตัวซ้ำออก
  const _seenMoos = new Set();
  x = x.replace(/(?:^|\s)ม\.(\d{1,2})(?!\d)/g, function(full, num){
    if(_seenMoos.has(num)) return '';
    _seenMoos.add(num);
    return ' ม.' + num;
  });
  // ลบคำว่า โทร/เบอร์โทร ที่หลงเหลือหลังดึงเบอร์ออก และลบรหัสไปรษณีย์ 5 หลักที่ติดท้ายชื่อจังหวัดหรือ กทม. (เช่น จ.อุดรธานี41000)
  x = x.replace(/(?:^|\s)(?:เบอร์โทร(?:ศัพท์)?|เบอร์มือถือ|โทร(?:ศัพท์)?)\s*\.?\s*:?\s*(?=\s|$)/g, ' ');
  x = x.replace(/(?:^|\s|(?<=[ก-ฮะ-์.]))[1-9]\d{4}(?=\s|$)/g, '');
  x = x.replace(/\.\.+/g, '.');
  x = x.replace(/\s+\./g, '.');
  x = x.replace(/\s+/g, ' ').trim();
  return x;
}
function extractQty(text){
  if(!text) return null;
  let s = normalizeText(text);
  // ตัดคำว่า "รหัสละ 1 ตัว", "=1ตัว", "100 ตัวขึ้นไป" ออกก่อนเพื่อไม่ให้นับผิด (ข้อ 7, 97)
  s = s.replace(/รหัสละ\s*\d+\s*(?:ตัว|ต้ว|ตั้ว|ชุด|ชุค|ชด)/g, ' ').replace(/=\s*1\s*(?:ตัว|ต้ว|ตั้ว|ชุด|ชุค|ชด)/g, ' ');
  if(s.includes('189') || hasOldPromo239Mention(s) || s.includes('ยกกระสอบ') || s.includes('ราคาส่ง') || s.includes('400 ผืน')) return null;
  // รองรับคำพิมพ์ผิดของหน่วย (ต้ว/ตั้ว/ชุค/ชด) และตัวเลขภาษาไทยแบบสะกด (หนึ่ง-ยี่สิบ เช่น สี่ชุดค่ะ)
  const unitPat = '(?:ชุด|ชุค|ชด|ตัว|ต้ว|ตั้ว)';
  let m = s.match(new RegExp('(?:รับ|เอา|สั่งอีก|สั่งเพิ่ม|เอาเพิ่ม|ขอเพิ่ม|เพิ่มอีก|เปลี่ยนเป็นรับ|เปลี่ยนเป็น|เพิ่มเป็น)\\s*(\\d+)\\s*' + unitPat));
  if(m) return parseInt(m[1],10);
  m = s.match(new RegExp('(\\d+)\\s*' + unitPat));
  if(m) return parseInt(m[1],10);
  const thaiWordNums = [
    ['ยี่สิบ', 20], ['สิบเก้า', 19], ['สิบแปด', 18], ['สิบเจ็ด', 17], ['สิบหก', 16],
    ['สิบห้า', 15], ['สิบสี่', 14], ['สิบสาม', 13], ['สิบสอง', 12], ['สิบเอ็ด', 11],
    ['สิบ', 10], ['เก้า', 9], ['แปด', 8], ['เจ็ด', 7], ['หก', 6],
    ['ห้า', 5], ['สี่', 4], ['สาม', 3], ['สอง', 2], ['หนึ่ง', 1]
  ];
  for(const pair of thaiWordNums){
    const reWord = new RegExp('(?:^|[\\sก-ฮะ-์])' + pair[0] + '\\s*' + unitPat);
    if(reWord.test(s)){
      if(pair[0] === 'หนึ่ง' && s.includes('สิบหนึ่ง')) continue;
      return pair[1];
    }
  }
  return null;
}
function parseThaiOrArabicQty(raw){
  if(!raw) return 0;
  const t = normalizeText(String(raw)).trim();
  if(/^\d+$/.test(t)){
    const n = parseInt(t, 10);
    return (n > 0 && n <= 200) ? n : 0;
  }
  const map = {
    'ยี่สิบ': 20, 'สิบเก้า': 19, 'สิบแปด': 18, 'สิบเจ็ด': 17, 'สิบหก': 16,
    'สิบห้า': 15, 'สิบสี่': 14, 'สิบสาม': 13, 'สิบสอง': 12, 'สิบเอ็ด': 11,
    'สิบ': 10, 'เก้า': 9, 'แปด': 8, 'เจ็ด': 7, 'หก': 6,
    'ห้า': 5, 'สี่': 4, 'สาม': 3, 'สอง': 2, 'หนึ่ง': 1
  };
  return map[t] || 0;
}
function mapStyleTokenToKey(tok){
  if(!tok) return '';
  const t = String(tok).toLowerCase();
  if(t.includes('กระโจม') || t.includes('กะโจม')) return 'krajom';
  if(t.includes('ไม่มีแขน') || t.includes('ไม่เอาแขน') || t.includes('ไม่รับแขน') || t.includes('แขนกุด') || t.includes('แขนระบาย') || t.includes('ระบายแขน') || t.includes('ระบาย')) return 'ruffle';
  if(t.includes('เดรส') || t.includes('เดช') || t.includes('คอกลม') || t.includes('แขนสั้น') || t.includes('มีแขน')) return 'dress';
  return '';
}
function extractMultiStyleQty(text){
  const empty = { ruffleQty: 0, dressQty: 0, krajomQty: 0, totalQty: 0, styleCount: 0 };
  if(!text) return empty;
  let s = normalizeText(String(text));
  if(s.includes('189') || hasOldPromo239Mention(s) || s.includes('ยกกระสอบ') || s.includes('ราคาส่ง') || s.includes('400 ผืน')) return empty;
  // ตัดเบอร์โทร, น้ำหนัก/รอบอก/ไซส์ (ไม่ตัดคำว่า กระโจมอก!), คำว่า "รวม X ชุด", และข้อความปฏิเสธคอจีบ/กระโจมอกออกก่อน
  s = s.replace(/0\d{2}[-\s]?\d{3}[-\s]?\d{4}/g, ' ');
  s = s.replace(/รหัสละ\s*\d+\s*(?:ตัว|ต้ว|ตั้ว|ชุด|ชุค|ชด)/g, ' ').replace(/=\s*1\s*(?:ตัว|ต้ว|ตั้ว|ชุด|ชุค|ชด)/g, ' ');
  s = s.replace(/(?:รวมทั้งสิ้น|รวมทั้งหมด|รวมเป็น|ทั้งหมด|รวม)\s*\d+\s*(?:ชุด|ชุค|ชด|ตัว|ต้ว|ตั้ว)/g, ' ');
  s = s.replace(/(?<!กระโจม)(?<!กะโจม)(?:รอบอก|หน้าอก|อก|เอว|สะโพก|ยาว|ความยาว|น้ำหนัก|หนัก|นน\.?)\s*\d+(?:\s*-\s*\d+)?/gi, ' ');
  s = s.replace(/(?:ไม่เอา|ไม่รับ)\s*(?:คอจีบ|กระโจมอกอาบน้ำ|กระโจมอก|กะโจมอก|กระโจม|กะโจม)/g, ' ');

  // เรียงคำยาวไปสั้น และวาง "ไม่มีแขน/ไม่เอาแขน" ก่อน "มีแขน" เสมอ
  const styleAlt = 'ชุดกระโจมอกอาบน้ำ|กระโจมอกอาบน้ำ|ชุดกระโจมอก|ชุดกะโจมอก|กระโจมอก|กะโจมอก|กระโจม|กะโจม|ชุดนอนแขนระบาย|แบบไม่มีแขน|ไม่มีแขน|ไม่เอาแขน|ไม่รับแขน|แขนระบาย|ระบายแขน|แขนกุด|ระบาย|ชุดเดรสคอกลมแขนสั้น|ชุดเดรสคอกลม|เดรสคอกลมแขนสั้น|เดรสคอกลม|เดชคอกลม|คอกลมแขนสั้น|คอกลม|แบบมีแขน|มีแขน|แขนสั้น|ชุดเดรส|เดรส|เดช';
  const numAlt = '\\d{1,2}|ยี่สิบ|สิบเก้า|สิบแปด|สิบเจ็ด|สิบหก|สิบห้า|สิบสี่|สิบสาม|สิบสอง|สิบเอ็ด|สิบ|เก้า|แปด|เจ็ด|หก|ห้า|สี่|สาม|สอง|หนึ่ง';
  const unitAlt = 'ชุด|ชุค|ชด|ตัว|ต้ว|ตั้ว';
  const hasAnyUnit = new RegExp('(?:' + unitAlt + ')').test(s);

  const counts = { ruffle: 0, dress: 0, krajom: 0 };

  // กรณีพิเศษ: "แขนระบายกับคอกลม อย่างละ 2 ชุด"
  const mEach = s.match(new RegExp('อย่างละ\\s*(' + numAlt + ')\\s*(?:' + unitAlt + ')?'));
  if(mEach){
    const eachVal = parseThaiOrArabicQty(mEach[1]);
    if(eachVal > 0){
      const styleReAll = new RegExp(styleAlt, 'g');
      const seenStyles = [];
      let ms;
      while((ms = styleReAll.exec(s)) !== null){
        const k = mapStyleTokenToKey(ms[0]);
        if(k && !seenStyles.includes(k)) seenStyles.push(k);
      }
      if(seenStyles.length >= 2){
        for(const sk of seenStyles) counts[sk] = eachVal;
        const totE = counts.ruffle + counts.dress + counts.krajom;
        return { ruffleQty: counts.ruffle, dressQty: counts.dress, krajomQty: counts.krajom, totalQty: totE, styleCount: seenStyles.length };
      }
    }
  }

  // รูปแบบที่ 1: <ชื่อรุ่น> <จำนวน> [ชุด/ตัว] (อนุญาตให้ละหน่วยได้เฉพาะเมื่อทั้งข้อความมีหน่วยอย่างน้อย 1 จุด เช่น "แขนระบาย 4 คอกลม 4 ชุด")
  const reAfter = new RegExp('(' + styleAlt + ')\\s*(?:คละสี|สีอ่อน|สีเข้ม|สีไรก็ได้|สีอะไรก็ได้)?\\s*(' + numAlt + ')' + (hasAnyUnit ? '(?:\\s*(?:' + unitAlt + '))?' : '\\s*(?:' + unitAlt + ')'), 'g');
  const matchedSpans = [];
  let m;
  while((m = reAfter.exec(s)) !== null){
    const key = mapStyleTokenToKey(m[1]);
    const val = parseThaiOrArabicQty(m[2]);
    if(key && val > 0){
      counts[key] += val;
      matchedSpans.push([m.index, m.index + m[0].length]);
    }
  }

  // รูปแบบที่ 2: <จำนวน> <ชุด/ตัว> <ชื่อรุ่น> (เช่น "4 ชุด แขนระบาย 4 ชุด คอกลม") เฉพาะส่วนที่ยังไม่ถูกจับ
  if(Object.values(counts).filter(function(v){ return v > 0; }).length < 2){
    let sRem = s;
    for(let i = matchedSpans.length - 1; i >= 0; i--){
      sRem = sRem.slice(0, matchedSpans[i][0]) + ' ' + sRem.slice(matchedSpans[i][1]);
    }
    const reBefore = new RegExp('(' + numAlt + ')\\s*(?:' + unitAlt + ')\\s*(' + styleAlt + ')', 'g');
    let mb;
    while((mb = reBefore.exec(sRem)) !== null){
      const val = parseThaiOrArabicQty(mb[1]);
      const key = mapStyleTokenToKey(mb[2]);
      if(key && val > 0){
        counts[key] += val;
      }
    }
  }

  const styleCount = (counts.ruffle > 0 ? 1 : 0) + (counts.dress > 0 ? 1 : 0) + (counts.krajom > 0 ? 1 : 0);
  const totalQty = counts.ruffle + counts.dress + counts.krajom;
  return { ruffleQty: counts.ruffle, dressQty: counts.dress, krajomQty: counts.krajom, totalQty: totalQty, styleCount: styleCount };
}

function isCOD(text){
  const l = (text||'').toLowerCase();
  return l.includes('ปลายทาง') || l.includes('เก็บปลายทาง') || l.includes('cod') || l.includes('ปท') || l.includes('ปาย') || l.includes('ปลาย') || l.includes('ปลานทาง') || l.includes('ปลายทสง') || l.includes('ปลายทาว') || l.includes('ปายทาว') || l.includes('ปลายทอง') || l.includes('ปายทอง');
}
function isTransfer(text){
  const l = (text||'').toLowerCase();
  return l.includes('โอน') || l.includes('เลขบัญชี') || l.includes('เลขบช') || l.includes('ขอเลขบช') || l.includes('พร้อมเพย์');
}
function isBareConfirm(text){
  const s = (text||'').trim().toLowerCase().replace(/[.!?\s]+$/,'');
  return [
    'ได้','ได้จ้า','ได้จ้ะ','ได้ค่ะ','ได้ครับ','ได้เลย','ได้เลยจ้า','ได้จ่ะ',
    'โอเค','โอเคจ้า','โอเคจ้ะ','โอเคค่ะ','โอเคคะ','โอเคครับ','โอเคคับ',
    'โอเคร','โอเครจ้า','โอเครจ้ะ','โอเครค่ะ','โอเครคะ','โอเครครับ','โอเครคับ',
    'ok','okค่ะ','okคะ','okครับ','okคับ','okจ้า','okจ้ะ','okค่า',
    'ตกลง','ตกลงจ้า','ตกลงค่ะ','ตกลงครับ',
    'ครับ','ครับผม','คับ','คร้าบ','ค่ะ','คะ','ค่า','จ้า','จ้ะ',
    'สะดวก','สะดวกจ้า','สะดวกค่ะ','สะดวกครับ','เอา','เอาจ้า','เอาค่ะ',
    'ใช่','ใช่ค่ะ','ใช่คะ','ใช่ครับ','ใช่คับ','ใช่จ้า','ใช่จ้ะ','ใช่ค่า',
    'ถูก','ถูกค่ะ','ถูกคะ','ถูกครับ','ถูกคับ','ถูกจ้า','ถูกจ้ะ','ถูกค่า',
    'ถูกต้อง','ถูกต้องค่ะ','ถูกต้องคะ','ถูกต้องครับ','ถูกต้องคับ','ถูกต้องจ้า','ถูกต้องจ้ะ','ถูกต้องค่า',
    'ตรง','ตรงค่ะ','ตรงคะ','ตรงครับ','ตรงจ้า','ตรงจ้ะ',
    'เค','เคจ้า','เคค่ะ','เคคะ','เคครับ'
  ].includes(s);
}
function isAddressLandmarkNote(text){
  if(!text) return false;
  if(extractPhones(text).length > 0 || getPhoneLengthIssue(text) !== null) return false;
  if(extractCodes(text).length > 0 || extractQty(text)) return false;
  if(isCOD(text) || isTransfer(text)) return false;
  if(isNotHomeQuestion(text) || isTrackingQuestion(text) || isDeliveryDaysQuestion(text) || isShipDateQuestion(text) || isFabricQuestion(text) || isSizeQuestion(text) || isShopLocationQuestion(text)) return false;
  const s = normalizeText(text).trim().toLowerCase();
  if(!s || s.length < 4 || s.length > 160) return false;
  // ถ้ามีคำถามให้ปล่อยไปตอบคำถามปกติ ไม่ถือเป็นจุดสังเกตที่อยู่
  if(/[?？]/.test(s) || /(?:ไหม|มั้ย|มัย|ป่าว|เปล่า|หรือเปล่า|รึเปล่า|เท่าไหร่|เท่าไร|กี่วัน|วันไหน)/.test(s)) return false;
  // ถ้าเป็นชื่อตำบล/อำเภอ/จังหวัดเต็มๆ ให้ไปเข้าทางอัปเดตที่อยู่หลักแทน
  if(/(?:ต\.|ตำบล|อ\.|อำเภอ|จ\.|จังหวัด|แขวง|เขต|กทม|กรุงเทพ)/.test(s)) return false;
  const landmarkMarkers = [
    'บ้านอยู่','บ้านอยุ่','บ้านอยุ','อยู่ตรง','อยุ่ตรง','อยุตรง','อยู่หน้า','อยู่ข้าง','อยู่หลัง','อยู่ใกล้','อยู่ติด','อยู่แถว','อยู่ซอย','อยู่ในซอย',
    'ตรงข้าม','ปากซอย','ท้ายซอย','กลางซอย','เข้าซอย','สุดซอย','สี่แยก','4 แยก','4แยก','สามแยก','3 แยก','3แยก','หัวมุม','ทางเข้า',
    'หน้าบ้าน','ข้างบ้าน','หลังบ้าน','ประตูสี','รั้วสี','หลังคาสี','บ้านสี','ตึกสี','ร้านสี','บ้านหลัง',
    'ข้างร้าน','หน้าร้าน','หน้าวัด','ข้างวัด','หน้าโรงเรียน','ข้างโรงเรียน','หน้าเซเว่น','ข้างเซเว่น','ติดถนน','จุดสังเกต','สังเกตง่าย','ในหมู่บ้าน','ของหมู่บ้าน'
  ];
  return landmarkMarkers.some(function(w){ return s.includes(w); });
}
function appendLandmarkToAddress(currentAddr, landmarkText){
  const addr = cleanAddress(currentAddr || '');
  let note = normalizeText(String(landmarkText || '')).replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
  note = note.replace(/\s*(?:นะคะ|นะค่ะ|นะครับ|ค่ะ|คะ|ครับ|คับ|จ้า|จ้ะ|ค่า|นะ)+$/g, '').trim();
  if(!note) return addr;
  if(!addr) return cleanAddress(note);
  if(addr.includes(note)) return addr;
  // แทรกไว้หลังบ้านเลขที่ (เช่น "123/4 ม.5 ต.xxx" -> "123/4 บ้านอยู่ตรง 4 แยกของหมู่บ้าน ม.5 ต.xxx")
  const mHouseStart = addr.match(/^((?:บ้านเลขที่\s*|เลขที่\s*)?\d+(?:\/\d+)?)\s+(.*)$/);
  if(mHouseStart){
    return cleanAddress(mHouseStart[1] + ' ' + note + ' ' + mHouseStart[2]);
  }
  const mBeforeAdmin = addr.match(/^(.*?)\s+((?:ม\.|หมู่|ต\.|ตำบล|แขวง|อ\.|อำเภอ|เขต|จ\.|จังหวัด).*)$/);
  if(mBeforeAdmin){
    return cleanAddress(mBeforeAdmin[1] + ' ' + note + ' ' + mBeforeAdmin[2]);
  }
  return cleanAddress(addr + ' ' + note);
}
function isPhoneConfirmYes(text){
  if(!text) return false;
  if(extractPhones(text).length > 0 || getPhoneLengthIssue(text)) return false;
  if(extractCodes(text).length > 0 || extractQty(text)) return false;
  if(isAddressLandmarkNote(text)) return false;
  if(hasAddressMarker(text)) return false;
  const s = normalizeText(text).trim().toLowerCase().replace(/[.!?\s]+$/,'');
  if(!s) return false;
  if(s.includes('👎') || s.includes('❌') || s.includes('🚫')) return false;
  if(s === '[สติกเกอร์ยืนยัน]') return true;
  if(s.includes('ไม่ถูก') || s.includes('ไม่ถุก') || s.includes('ไม่ตรง') || s.includes('ไม่ใช่') || s.includes('ไม่ครบ') || s.includes('ไม่โอเค') || s.includes('ไม่โอเคร') || s.includes('ไม่เอา') || s.includes('ไม่รับ') || s.includes('ไม่สะดวก') || s.includes('ผิด') || s.includes('เปลี่ยน') || s.includes('ขอแก้') || s.includes('แก้ไข') || s.includes('แก้เป็น') || s.includes('แก้ชื่อ') || s.includes('แก้ที่อยู่') || s.includes('คนละเบอร์') || s.includes('ยกเลิก')) return false;
  if(/[?？]/.test(s) || /(?:ไหม|มั้ย|มัย|ป่าว|เปล่า|หรือเปล่า|รึเปล่า|กี่วัน|วันไหน|เท่าไหร่|เท่าไร)/.test(s)) return false;
  if(isBareConfirm(text)) return true;
  if(isStickerOrEmojiOnly(text)) return true;
  // ลบคำว่า ตรงข้าม/อยู่ตรง/ตรงปก/ตรงแยก ออกก่อนกัน false positive จากคำว่า "ตรง"
  const sClean = s.replace(/อยู่ตรง|อยุ่ตรง|อยุตรง|ตรงข้าม|ตรงแยก|ตรง\s*4\s*แยก|ตรง\s*3\s*แยก|ตรงปากซอย|ตรงหน้า|ตรงปก/g, ' ');
  const yesWords = [
    'ถูกต้อง','ถุกต้อง','ถูกค่ะ','ถูกคะ','ถูกครับ','ถูกคับ','ถูกจ้า','ถูกจ้ะ','ถูกค่า','ถูกแล้ว','เบอร์ถูก','เบอร์นี้ถูก','ถุก',
    'เบอร์ครบ','ครบค่ะ','ครบคะ','ครบครับ','ครบจ้า',
    'เบอร์ตรง','ตรงค่ะ','ตรงคะ','ตรงครับ','ตรงจ้า','ตรงจ้ะ','ตรงแล้ว',
    'ใช่ค่ะ','ใช่คะ','ใช่ครับ','ใช่คับ','ใช่จ้า','ใช่จ้ะ','ใช่ค่า','ใช่แล้ว','ช่าย','ชั่ย',
    'โอเค','โอเคร','เคจ้า','เคค่ะ','เคคะ','เคครับ',
    'ตามนี้','ตามนั้น','ยืนยัน','คอนเฟิร์ม','เรียบร้อย','👍','👌','✅'
  ];
  if(yesWords.some(function(w){ return sClean.includes(w); })) return true;
  if(/(?:^|[^a-z])ok(?:$|[^a-z])/i.test(sClean)) return true;
  return false;
}
async function tryApplyMidOrderAddressOrNameFix(order, rawText){
  if(!order || !order.address || !rawText) return null;
  const cleanedIn = normalizeText(String(rawText)).replace(/\[สติกเกอร์ยืนยัน\]/g, '').trim();
  if(!cleanedIn) return null;
  if(extractPhones(cleanedIn).length > 0 || getPhoneLengthIssue(cleanedIn) !== null) return null;
  if(extractCodes(cleanedIn).length > 0 || extractQty(cleanedIn)) return null;
  if(isCOD(cleanedIn) || isTransfer(cleanedIn)) return null;
  if(isAddressLandmarkNote(cleanedIn)) return null;
  if(isCustomerDeclineOrder(cleanedIn) || isTrackingQuestion(cleanedIn) || isMissingItemComplaint(cleanedIn) || isWrongOrDefectComplaint(cleanedIn) || isNotFitReturnQuestion(cleanedIn) || isFabricQuestion(cleanedIn) || isSizeQuestion(cleanedIn) || isShopLocationQuestion(cleanedIn) || isDeliveryDaysQuestion(cleanedIn) || isShipDateQuestion(cleanedIn) || isNotHomeQuestion(cleanedIn)) return null;
  const sLow = cleanedIn.toLowerCase();
  if(/[?？]/.test(sLow) || /(?:ไหม|มั้ย|มัย|ป่าว|เปล่า|หรือเปล่า|รึเปล่า|กี่วัน|วันไหน|เท่าไหร่|เท่าไร)/.test(sLow)) return null;

  const hasAdminDiv = /(?:ต\.|ตำบล|อ\.|อำเภอ|จ\.|จังหวัด|แขวง|เขต|กทม|กรุงเทพ)/.test(cleanedIn);
  const mMoo = cleanedIn.match(/(?:หมู่(?:ที่)?|(?:^|[\s0-9])ม\.?)\s*(\d{1,2})(?!\d)/);
  const mHouse = cleanedIn.match(/(?:บ้านเลขที่|เลขที่)\s*(\d{1,4}(?:\/\d{1,4})?)/);

  // 1) แก้เฉพาะหมู่ เช่น "หมู่2ค่ะ", "ม.2", "ม2ค่ะ", "แม่เสาร์ เป็น หมู่ 2 นะค่ะ", "แก้เป็นหมู่ 2"
  if(mMoo && !hasAdminDiv && !mHouse){
    const mooNum = mMoo[1];
    const newMoo = 'ม.' + mooNum;
    const existingMooRe = /(?:^|[\s0-9])ม\.?\s*\d{1,2}(?!\d)|หมู่(?:ที่)?\s*\d{1,2}(?!\d)/;
    let updatedAddr = order.address;
    if(existingMooRe.test(updatedAddr)){
      updatedAddr = cleanAddress(updatedAddr.replace(existingMooRe, ' ' + newMoo));
    } else if(/ต\.|ตำบล/.test(updatedAddr)){
      updatedAddr = cleanAddress(updatedAddr.replace(/(ต\.|ตำบล)/, newMoo + ' $1'));
    } else {
      updatedAddr = cleanAddress(updatedAddr + ' ' + newMoo);
    }
    order.address = updatedAddr;
    order.addressSpellChecked = true;
    return { reply: 'ได้จ้า ทางร้านแก้เป็น ' + newMoo + ' ให้นะจ้ะ🥰', log: 'แก้หมู่เป็น ' + newMoo + ' -> ' + order.address };
  }

  // 2) แก้เฉพาะบ้านเลขที่ เช่น "บ้านเลขที่ 167/9 ค่ะ", "แก้บ้านเลขที่เป็น 99/1"
  if(mHouse && !hasAdminDiv && !mMoo){
    const newHouse = mHouse[1];
    let updatedAddr = order.address;
    if(/^(?:บ้านเลขที่\s*|เลขที่\s*)?\d{1,4}(?:\/\d{1,4})?/.test(updatedAddr)){
      updatedAddr = cleanAddress(updatedAddr.replace(/^(?:บ้านเลขที่\s*|เลขที่\s*)?\d{1,4}(?:\/\d{1,4})?/, newHouse));
    } else {
      updatedAddr = cleanAddress(newHouse + ' ' + updatedAddr);
    }
    order.address = updatedAddr;
    return { reply: 'ได้จ้า ทางร้านแก้บ้านเลขที่เป็น ' + newHouse + ' ให้นะจ้ะ🥰', log: 'แก้บ้านเลขที่เป็น ' + newHouse + ' -> ' + order.address };
  }

  // 3) แก้ส่วนอื่นของที่อยู่ (ต./อ./จ./แขวง/เขต/ซอย/ถนน หรือแก้หลายจุดพร้อมกัน)
  if(hasAddressMarker(cleanedIn) || /(?:แก้ที่อยู่|เปลี่ยนที่อยู่|ที่อยู่ผิด)/.test(sLow)){
    const parsedTyped = extractNameAndAddress(cleanedIn, '');
    if(isFullTypedAddress(cleanedIn, parsedTyped)){
      if(parsedTyped.name) order.name = parsedTyped.name;
      order.address = await correctThaiAddressSpelling(parsedTyped.address);
      order.addressSpellChecked = true;
    } else {
      const merged = await mergeAddressCorrection(order, cleanedIn);
      if(merged.name) order.name = merged.name;
      if(merged.address){
        order.address = await correctThaiAddressSpelling(merged.address);
        order.addressSpellChecked = true;
      }
    }
    order.remote = isRemote(order.address);
    if(order.qty) order.total = calcOrderTotal(order).total;
    return { reply: 'ได้จ้า ทางร้านแก้ที่อยู่ให้เรียบร้อยแล้วนะจ้ะ🥰', log: 'แก้ที่อยู่ -> ' + order.address };
  }

  // 4) แก้ชื่อผู้รับชัดเจน เช่น "แก้ชื่อเป็น นางสาวเสาวลักษณ์ ค่ะ"
  if(/(?:แก้ชื่อ|เปลี่ยนชื่อ|ชื่อผิด|พิมพ์ชื่อผิด)/.test(sLow)){
    const mergedNameObj = await mergeAddressCorrection(order, cleanedIn);
    if(mergedNameObj && mergedNameObj.name && mergedNameObj.name !== order.name){
      order.name = mergedNameObj.name;
      return { reply: 'ได้จ้า ทางร้านแก้ชื่อเป็น ' + order.name + ' ให้นะจ้ะ🥰', log: 'แก้ชื่อเป็น ' + order.name };
    }
  }

  return null;
}
function isNoMooReply(text){
  if(!text) return false;
  const s = normalizeText(text).trim().toLowerCase();
  if(/\d/.test(s)) return false;
  return ['ไม่มี','ไม่ทราบ','ไม่รู้','ไม่มีหมู่','ในเมือง','ตัวเมือง','เขตเทศบาล','เทศบาล'].some(function(w){ return s.includes(w); });
}
function isRemoteAccept(text){
  if(!text) return false;
  const s = normalizeText(text).trim().toLowerCase();
  if(s.includes('ไม่เป็นไร') || s.includes('ไม่เปนไร') || s.includes('ไม่มีปัญหา')) return true;
  if(s.includes('ไม่') || s.includes('ยกเลิก') || s.includes('ขอผ่าน') || s.includes('แพง')) return false;
  if(s.includes('เท่าไหร่') || s.includes('กี่บาท') || s.includes('ทำไม') || s.includes('ลดได้')) return false;
  if(isBareConfirm(text)) return true;
  const acceptWords = ['ได้','สะดวก','รับ','ส่งมาเลย','ส่งเลย','ส่งมาได้','ส่งได้','ส่งมา','จัดส่งเลย','จัดส่งมา','จัดมา','โอเค','ok','ตกลง','เอาเลย','เอาจ้ะ','เอาครับ','ยินดี','ยืนยัน','คอนเฟิร์ม'];
  return acceptWords.some(function(w){ return s.includes(w); });
}
function isRemoteObjection(text){
  if(!text) return false;
  const s = normalizeText(text).trim().toLowerCase();
  if(s.includes('ไม่สะดวก') || s.includes('ยกเลิก') || s.includes('ขอผ่าน') || s.includes('ไม่เอา') || s.includes('ไม่รับ') || s.includes('ไม่สั่ง')) return false;
  const words = ['อยู่ในเมือง','ในเมือง','ตัวเมือง','เจริญ','ถนน','ตัดผ่าน','ลาดยาง','ห่างไกล','ไม่ไกล','อยู่ไกล','ไกล','ใกล้','ไม่ห่าง','ทำไม','บวกเพิ่ม','บวกทำไม','+50','50','แพง','ไหนบอก','ไหนว่า','ส่งฟรี','ค่าส่ง','เสียเพิ่ม','คิดเพิ่ม','เก็บเพิ่ม','เพิ่มทำไม','ไม่ใช่','ไม่น่า','ปกติ','เคยสั่ง','ร้านอื่น','ไม่เคย','เซเว่น','ห้าง','เทศบาล','ตลาด','อำเภอ','หมู่บ้าน','บนฝั่ง','ไม่ใช่เกาะ','ขนส่ง','ลดได้','ลดหน่อย','งง','อ้าว','เอ้า'];
  return words.some(function(w){ return s.includes(w); });
}
function isNotFitReturnQuestion(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase();
  const notFit = s.includes('ใส่ไม่ได้') || s.includes('ใส่ไม่พอดี') || s.includes('ใส่ไม่เข้า') || s.includes('ใส่คับ') || s.includes('ใส่หลวม') || s.includes('คับไป') || s.includes('เล็กไป');
  const wantReturn = s.includes('คืน') || s.includes('เปลี่ยน') || s.includes('ตีกลับ') || s.includes('ไม่รับ');
  if(notFit && wantReturn) return true;
  if(s.includes('ใส่ไม่ได้คืน') || s.includes('ใส่ไม่ได้ขอคืน') || s.includes('ใส่ไม่ได้เปลี่ยน')) return true;
  return false;
}
function isTrueToPicQuestion(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase();
  const words = ['ตรงปก','ตงปก','ตรงตามปก','ตงตามปก','เหมือนในรูป','เหมือนรูป','เหมือนในภาพ','เหมือนภาพ','ตรงรูป','ตงรูป','ตรงตามรูป','เหมือนแบบ','ตรงแบบ','ตรงตามแบบ','งานจริงเหมือน','ของจริงเหมือน','สินค้าตรงปก','ผ้าตรงปก','สีตรงปก','ลายตรงปก'];
  return words.some(function(w){ return s.includes(w); });
}
function isCanOpenParcelQuestion(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase();
  const words = ['แกะดู','แกะเช็ค','แกะเช็ก','แกะก่อน','แกะได้ไหม','แกะได้มั้ย','แกะได้ป่าว','แกะได้หรือเปล่า','แกะได้เปล่า','แกะพัสดุ','แกะซอง','แกะถุง','แกะกล่อง','เปิดดูของ','เปิดดูก่อน','เปิดดูได้ไหม','เปิดดูได้มั้ย','เปิดเช็ค','เปิดเช็ก','ขอดูของก่อน','ดูของก่อนจ่าย','เช็คของก่อน','เช็กของก่อน','เช็คสินค้าก่อน','เช็กสินค้าก่อน'];
  return words.some(function(w){ return s.includes(w); });
}
function hasPlaceName(addr){
  if(!addr) return false;
  const s = normalizeText(addr);
  const places = ['โรงพยาบาล','รพ.','รพ ','โรงเรียน','รร.','รร ','บริษัท','บ.','หจก','วัด','อบต','เทศบาล','สำนักงาน','สนง','คอนโด','หอพัก','อพาร์ท','แมนชั่น','แฟลต','ตลาด','ร้าน','ธนาคาร','โรงงาน','สถานี','ปั๊ม','ห้าง','เซ็นทรัล','โลตัส','บิ๊กซี','แม็คโคร','เซเว่น','7-11','อนามัย','รพ.สต','มหาวิทยาลัย','มหาลัย','วิทยาลัย','ไปรษณีย์','ศาลากลาง','ที่ว่าการ','การไฟฟ้า','การประปา','ค่ายทหาร','กรม','กระทรวง'];
  return places.some(function(p){ return s.includes(p); });
}
function checkAddressMissingFallback(address, opts){
  const s = normalizeText(address || '');
  const isBkk = s.includes('กทม') || s.includes('กรุงเทพ') || s.includes('แขวง') || s.includes('เขต');
  const isMueang = !isBkk && (s.includes('อ.เมือง') || s.includes('อำเภอเมือง') || /อ\s+เมือง/.test(s));
  const missing = [];
  const hasHouse = /\d+\/\d+/.test(s) || /(?:^|\s)(?:บ้านเลขที่|เลขที่)?\s*\d{1,4}(?:\s|$)/.test(s) || hasPlaceName(s);
  if(!hasHouse) missing.push('บ้านเลขที่');
  if(!isBkk && !isMueang && !(opts && opts.noMoo)){
    const hasMoo = /(?:^|[\s0-9])ม\.?\s*\d{1,2}(?!\d)|หมู่(?:ที่)?\s*\d{1,2}(?!\d)/.test(s);
    if(!hasMoo) missing.push('หมู่');
  }
  if(isBkk){
    if(!/แขวง\s*[ก-ฮเ-ไ][ก-ฮะ-์]+/.test(s)) missing.push('แขวง');
    if(!/เขต\s*[ก-ฮเ-ไ][ก-ฮะ-์]+/.test(s)) missing.push('เขต');
  } else {
    if(!/(?:ต\.|ตำบล)\s*[ก-ฮเ-ไ][ก-ฮะ-์]+/.test(s)) missing.push('ตำบล');
    if(!/(?:อ\.|อำเภอ)\s*[ก-ฮเ-ไ][ก-ฮะ-์]+/.test(s)) missing.push('อำเภอ');
    if(!/(?:จ\.|จังหวัด)\s*[ก-ฮเ-ไ][ก-ฮะ-์]+/.test(s)) missing.push('จังหวัด');
  }
  return { isBkk: isBkk, isMueang: isMueang, missing: missing };
}
async function checkAddressMissing(address, opts){
  const addr = normalizeText(address || '').trim();
  if(!addr) return { isBkk: false, isMueang: false, missing: ['บ้านเลขที่','ตำบล','อำเภอ','จังหวัด'] };
  // ประหยัด Bandwidth + ค่า Gemini และกัน AI ลืมเช็คหมู่:
  const quickCheck = checkAddressMissingFallback(addr, opts);
  if(quickCheck.missing.length === 0){
    console.log('[ADDR-CHECK] Complete via JS (skipped Gemini)');
    return quickCheck;
  }
  // ถ้า JS ยืนยันว่าครบ บ้านเลขที่/ตำบล/อำเภอ/จังหวัด แล้ว ขาดแค่ "หมู่" อย่างเดียว (นอก อ.เมือง และ กทม.) -> ถามหมู่ทันทีไม่ต้องให้ AI เดา
  if(quickCheck.missing.length === 1 && quickCheck.missing[0] === 'หมู่'){
    console.log('[ADDR-CHECK] Missing หมู่ via JS (skipped Gemini)');
    return quickCheck;
  }
  const s = addr;
  const knownBkk = s.includes('กทม') || s.includes('กรุงเทพ') || s.includes('แขวง') || s.includes('เขต');
  const knownMueang = !knownBkk && (s.includes('อ.เมือง') || s.includes('อำเภอเมือง') || /อ\s+เมือง/.test(s));
  const knownMoo = /(?:^|[\s0-9])ม\.?\s*\d{1,2}(?!\d)|หมู่(?:ที่)?\s*\d{1,2}(?!\d)/.test(s);
  const knownHouseOrPlace = /\d+\/\d+/.test(s) || /(?:^|\s)(?:บ้านเลขที่|เลขที่)?\s*\d{1,4}(?:\s|$)/.test(s) || hasPlaceName(s);
  if(GEMINI_API_KEY){
    try{
      const prompt = 'ตรวจสอบที่อยู่ประเทศไทยต่อไปนี้ว่าครบองค์ประกอบหรือไม่ แล้วตอบเป็น JSON เท่านั้น ห้ามมีข้อความอื่น\n'
        + 'ที่อยู่: "' + addr.replace(/"/g, '') + '"\n'
        + 'กฎการตรวจสอบ:\n'
        + '1. บ้านเลขที่: ต้องมีบ้านเลขที่ ยกเว้นถ้ามีชื่อสถานที่ชัดเจน เช่น โรงพยาบาล โรงเรียน บริษัท วัด สำนักงาน อบต. ร้าน คอนโด หอพัก ตลาด โรงงาน ฯลฯ ไม่ต้องมีบ้านเลขที่ก็ได้\n'
        + '2. หมู่: จำเป็นสำหรับต่างจังหวัดทุกอำเภอที่ไม่ใช่อำเภอเมือง (อ.เมือง) หากเป็น กทม./กรุงเทพ หรือ อ.เมือง จะไม่มีหมู่ แต่ถ้าเป็นอำเภออื่นในต่างจังหวัดแล้วไม่ได้ระบุ ม. หรือ หมู่ ต้องใส่ "หมู่" ใน missing เสมอ\n'
        + '3. ตำบล/แขวง: ต่างจังหวัดใช้ "ตำบล", กทม.ใช้ "แขวง" — ข้อควรระวัง: ถ้าใน กทม. ใส่มาแค่ชื่อเขตกับ กทม. เช่น "หนองจอก กทม." โดยไม่ได้ระบุชื่อแขวงแยกไว้ ถือว่าขาด "แขวง" และถ้าต่างจังหวัดใส่มาแค่อำเภอกับจังหวัดโดยไม่ระบุตำบล ถือว่าขาด "ตำบล"\n'
        + '4. อำเภอ/เขต: ต่างจังหวัดใช้ "อำเภอ", กทม.ใช้ "เขต" (ลูกค้าอาจพิมพ์ชื่อเขต/อำเภอโดยไม่ใส่คำว่า เขต/อ. นำหน้าได้ เช่น "หนองจอก กทม." ถือว่ามีเขตแล้ว)\n'
        + '5. จังหวัด: ต้องมีจังหวัด (กทม./กรุงเทพ ถือว่ามีจังหวัดแล้ว)\n'
        + 'ตอบเป็น JSON รูปแบบนี้เท่านั้น: {"isBkk":trueหรือfalse,"isMueang":trueหรือfalse,"missing":[รายการที่ขาด]}\n'
        + 'ค่าที่อนุญาตใน missing มีเฉพาะ: "บ้านเลขที่", "หมู่", "ตำบล", "แขวง", "อำเภอ", "เขต", "จังหวัด" ถ้าครบทั้งหมดให้ตอบ "missing":[]';
      const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': GEMINI_API_KEY },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0, maxOutputTokens: 150 } })
      });
      const data = await res.json();
      const txt = data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts && data.candidates[0].content.parts[0] ? data.candidates[0].content.parts[0].text : '';
      const jm = txt.match(/\{[\s\S]*\}/);
      if(jm){
        const parsed = JSON.parse(jm[0]);
        const isBkk = knownBkk || !!parsed.isBkk;
        const isMueang = !isBkk && (knownMueang || !!parsed.isMueang);
        const rawMissing = Array.isArray(parsed.missing) ? parsed.missing : [];
        const allowed = ['บ้านเลขที่','หมู่','ตำบล','แขวง','อำเภอ','เขต','จังหวัด'];
        const cleanMissing = [];
        for(let item of rawMissing){
          item = String(item || '').trim();
          if(isBkk){
            if(item === 'หมู่') continue;
            if(item === 'ตำบล') item = 'แขวง';
            if(item === 'อำเภอ') item = 'เขต';
          } else {
            if(item === 'แขวง') item = 'ตำบล';
            if(item === 'เขต') item = 'อำเภอ';
          }
          if(item === 'หมู่' && (isMueang || knownMoo || (opts && opts.noMoo))) continue;
          if(item === 'บ้านเลขที่' && knownHouseOrPlace) continue;
          if(item === 'จังหวัด' && knownBkk) continue;
          if(allowed.includes(item) && !cleanMissing.includes(item)) cleanMissing.push(item);
        }
        // บังคับกฎ JS: ถ้าอยู่นอก กทม. และไม่ใช่ อ.เมือง และไม่มี ม./หมู่ ในที่อยู่ ต้องถามหมู่เสมอ!
        if(!isBkk && !isMueang && !knownMoo && !(opts && opts.noMoo) && !cleanMissing.includes('หมู่')){
          cleanMissing.push('หมู่');
        }
        return { isBkk: isBkk, isMueang: isMueang, missing: cleanMissing };
      }
    } catch(e){ console.log('check address fail', e.message); }
  }
  return checkAddressMissingFallback(addr, opts);
}
function formatMissingAddressReply(missing){
  const map = {
    'บ้านเลขที่': 'บ้านเลขที่อะไรจ้ะ',
    'หมู่': 'หมู่อะไรจ้ะ',
    'ตำบล': 'ตำบลอะไรจ้ะ',
    'แขวง': 'แขวงอะไรจ้ะ',
    'อำเภอ': 'อำเภออะไรจ้ะ',
    'เขต': 'เขตอะไรจ้ะ',
    'จังหวัด': 'จังหวัดอะไรจ้ะ'
  };
  const orderList = ['บ้านเลขที่','หมู่','ตำบล','แขวง','อำเภอ','เขต','จังหวัด'];
  const qs = [];
  for(const f of orderList){
    if((missing || []).includes(f) && map[f]) qs.push(map[f]);
  }
  return qs.join(' ');
}
function mergeAddressDetail(currentAddr, userText, missingFields, orderName){
  const rawNorm = normalizeText(userText || '').trim();
  const baseAddr = stripNameFromAddress(orderName || '', currentAddr || '');
  if(!rawNorm) return baseAddr;
  // หากลูกค้าส่งที่อยู่แบบเต็มมาซ้ำในขั้นรอส่วนที่ขาด -> แยกชื่อออกแล้วแทนที่ที่อยู่ใหม่ ไม่จับบ้านเลขที่เป็นหมู่และไม่เอาชื่อไปปน!
  const looksFullReAddr = /(?:อ\.|อำเภอ|เขต).*(?:จ\.|จังหวัด|กทม|กรุงเทพ)/.test(rawNorm) || (/(?:ถนน|ถ\.|ซอย|ซ\.|ต\.|ตำบล)/.test(rawNorm) && /(?:อ\.|อำเภอ|จ\.|จังหวัด)/.test(rawNorm));
  if(looksFullReAddr){
    const parsedRe = extractNameAndAddress(rawNorm, orderName || '');
    if(parsedRe.address) return stripNameFromAddress(parsedRe.name || orderName || '', parsedRe.address);
  }
  let val = cleanAddress(rawNorm.replace(/0\d{2}[-\s]?\d{3}[-\s]?\d{4}/g, '').replace(/(?:^|\s)\(?\s*[1-9]\d{4}\s*\)?(?=\s|$)/g, ' '));
  val = stripNameFromAddress(orderName || '', val);
  val = val.replace(/^(?:อยู่ที่|อยู่|คือ|ครับ|ค่ะ|จ้า|จ้ะ)\s*/g, '').replace(/\s*(?:ครับ|ค่ะ|จ้า|จ้ะ|นะ|คะ)$/g, '').trim();
  if(!val) return baseAddr;
  let addr = baseAddr;
  if(missingFields && missingFields.length === 1){
    const f = missingFields[0];
    if(f === 'บ้านเลขที่'){
      return stripNameFromAddress(orderName || '', cleanAddress(val + ' ' + addr));
    }
    if(f === 'หมู่'){
      if(isNoMooReply(val)) return addr;
      const mExpMoo = val.match(/(?:หมู่(?:ที่)?|ม\.)\s*(\d{1,2})(?!\d)/);
      const isSimpleNumOnly = /^\d{1,2}$/.test(val.trim());
      if(!mExpMoo && !isSimpleNumOnly && /(?:ถนน|ถ\.|ซอย|ซ\.|ต\.|ตำบล|อ\.|อำเภอ|จ\.|จังหวัด|\/)/.test(val)){
        return stripNameFromAddress(orderName || '', cleanAddress(addr + ' ' + val));
      }
      const mNum = mExpMoo ? [mExpMoo[1]] : val.match(/\d{1,2}/);
      if(mNum) val = 'ม.' + mNum[0];
      else if(!/^ม\.|^หมู่/.test(val)) val = 'ม.' + val;
      else val = val.replace(/^หมู่(?:ที่)?\s*/, 'ม.');
      const existingMooRe = /(?:^|[\s0-9])ม\.?\s*\d{1,2}(?!\d)|หมู่(?:ที่)?\s*\d{1,2}(?!\d)/;
      if(existingMooRe.test(addr)) return stripNameFromAddress(orderName || '', cleanAddress(addr.replace(existingMooRe, ' ' + val)));
      if(/ต\.|ตำบล/.test(addr)) return stripNameFromAddress(orderName || '', cleanAddress(addr.replace(/(ต\.|ตำบล)/, val + ' $1')));
      return stripNameFromAddress(orderName || '', cleanAddress(addr + ' ' + val));
    }
    if(f === 'แขวง'){
      if(!val.includes('แขวง')) val = 'แขวง' + val;
      if(addr.includes('เขต')) return stripNameFromAddress(orderName || '', cleanAddress(addr.replace(/เขต/, val + ' เขต')));
      if(/กทม|กรุงเทพ/.test(addr)) return stripNameFromAddress(orderName || '', cleanAddress(addr.replace(/(กทม|กรุงเทพ)/, val + ' $1')));
      return stripNameFromAddress(orderName || '', cleanAddress(addr + ' ' + val));
    }
    if(f === 'เขต'){
      if(!val.includes('เขต')) val = 'เขต' + val;
      if(/กทม|กรุงเทพ/.test(addr)) return stripNameFromAddress(orderName || '', cleanAddress(addr.replace(/(กทม|กรุงเทพ)/, val + ' $1')));
      return stripNameFromAddress(orderName || '', cleanAddress(addr + ' ' + val));
    }
    if(f === 'ตำบล'){
      if(!val.includes('ต.') && !val.includes('ตำบล')) val = 'ต.' + val;
      else val = val.replace(/^ตำบล\s*/, 'ต.');
      if(/อ\.|อำเภอ/.test(addr)) return stripNameFromAddress(orderName || '', cleanAddress(addr.replace(/(อ\.|อำเภอ)/, val + ' $1')));
      if(/จ\.|จังหวัด/.test(addr)) return stripNameFromAddress(orderName || '', cleanAddress(addr.replace(/(จ\.|จังหวัด)/, val + ' $1')));
      return stripNameFromAddress(orderName || '', cleanAddress(addr + ' ' + val));
    }
    if(f === 'อำเภอ'){
      if(!val.includes('อ.') && !val.includes('อำเภอ')) val = 'อ.' + val;
      else val = val.replace(/^อำเภอ\s*/, 'อ.');
      if(/จ\.|จังหวัด/.test(addr)) return stripNameFromAddress(orderName || '', cleanAddress(addr.replace(/(จ\.|จังหวัด)/, val + ' $1')));
      return stripNameFromAddress(orderName || '', cleanAddress(addr + ' ' + val));
    }
    if(f === 'จังหวัด'){
      if(!val.includes('จ.') && !val.includes('จังหวัด') && !val.includes('กทม') && !val.includes('กรุงเทพ')) val = 'จ.' + val;
      else val = val.replace(/^จังหวัด\s*/, 'จ.');
      return stripNameFromAddress(orderName || '', cleanAddress(addr + ' ' + val));
    }
  }
  // กรณีขาด 2 อย่างขึ้นไป เช่น ['หมู่','ตำบล'] แล้วลูกค้าตอบทีละอย่าง (เช่น "ต.ตาคลี" หรือ "ไม่มีหมู่ ต.ตาคลี")
  let mergedMulti = addr;
  if(missingFields && missingFields.includes('ตำบล') && !/(?:ต\.|ตำบล)/.test(mergedMulti) && !/(?:ต\.|ตำบล|อ\.|อำเภอ|จ\.|จังหวัด|ม\.|หมู่|ถนน|ซอย|\d)/.test(val) && !isNoMooReply(val)){
    val = 'ต.' + val;
    if(/อ\.|อำเภอ/.test(mergedMulti)) return stripNameFromAddress(orderName || '', cleanAddress(mergedMulti.replace(/(อ\.|อำเภอ)/, val + ' $1')));
  }
  if(/(?:ต\.|ตำบล)\s*[ก-ฮเ-ไ]+/.test(val) && /อ\.|อำเภอ/.test(mergedMulti) && !/(?:ต\.|ตำบล)/.test(mergedMulti)){
    const tMatch = val.match(/(?:ต\.|ตำบล)\s*[ก-ฮเ-ไ][ก-ฮะ-์]+/);
    if(tMatch){
      const tNorm = tMatch[0].replace(/^ตำบล\s*/, 'ต.');
      mergedMulti = cleanAddress(mergedMulti.replace(/(อ\.|อำเภอ)/, tNorm + ' $1'));
      val = val.replace(tMatch[0], '').trim();
    }
  }
  if(!val || isNoMooReply(val)) return stripNameFromAddress(orderName || '', mergedMulti);
  return stripNameFromAddress(orderName || '', cleanAddress(mergedMulti + ' ' + val));
}
function fixCommonThaiAddressTyposJS(addr){
  let s = cleanAddress(addr || '');
  if(!s) return '';
  const replacements = [
    [/จ\.สะบุรี\b/g, 'จ.สระบุรี'],
    [/จ\.สระบุรึ\b/g, 'จ.สระบุรี'],
    [/จ\.สละบุรี\b/g, 'จ.สระบุรี'],
    [/จ\.โคราช\b/g, 'จ.นครราชสีมา'],
    [/จ\.นครราชสีห์มา\b/g, 'จ.นครราชสีมา'],
    [/จ\.นครราชสีมาร\b/g, 'จ.นครราชสีมา'],
    [/จ\.ชลบุรีย์\b/g, 'จ.ชลบุรี'],
    [/จ\.ชลบุรึ\b/g, 'จ.ชลบุรี'],
    [/จ\.ชลบุริ\b/g, 'จ.ชลบุรี'],
    [/จ\.สุพนบุรี\b/g, 'จ.สุพรรณบุรี'],
    [/จ\.สุพันบุรี\b/g, 'จ.สุพรรณบุรี'],
    [/จ\.สุพรรบุรี\b/g, 'จ.สุพรรณบุรี'],
    [/จ\.ปทุมทานี\b/g, 'จ.ปทุมธานี'],
    [/จ\.ประทุมธานี\b/g, 'จ.ปทุมธานี'],
    [/จ\.นนทบุรีย์\b/g, 'จ.นนทบุรี'],
    [/จ\.สมุทรปราการ\b/g, 'จ.สมุทรปราการ'],
    [/จ\.สมุทปราการ\b/g, 'จ.สมุทรปราการ'],
    [/จ\.สมุดปราการ\b/g, 'จ.สมุทรปราการ'],
    [/จ\.สมุทสาคร\b/g, 'จ.สมุทรสาคร'],
    [/จ\.สมุทสงคราม\b/g, 'จ.สมุทรสงคราม'],
    [/จ\.เพชรบุรีย์\b/g, 'จ.เพชรบุรี'],
    [/จ\.เพรชบุรี\b/g, 'จ.เพชรบุรี'],
    [/จ\.เพรชบูรณ์\b/g, 'จ.เพชรบูรณ์'],
    [/จ\.เพชรบูรณ\b/g, 'จ.เพชรบูรณ์'],
    [/จ\.เชีงใหม่\b/g, 'จ.เชียงใหม่'],
    [/จ\.เชียงใหม\b/g, 'จ.เชียงใหม่'],
    [/จ\.เชีงราย\b/g, 'จ.เชียงราย'],
    [/จ\.อยุธยา\b/g, 'จ.พระนครศรีอยุธยา'],
    [/จ\.อยุทธยา\b/g, 'จ.พระนครศรีอยุธยา'],
    [/จ\.นครสวรร\b/g, 'จ.นครสวรรค์'],
    [/จ\.กาญจนบุรีย์\b/g, 'จ.กาญจนบุรี'],
    [/จ\.การจนบุรี\b/g, 'จ.กาญจนบุรี'],
    [/จ\.ขอนแกน\b/g, 'จ.ขอนแก่น'],
    [/จ\.อุดรทานี\b/g, 'จ.อุดรธานี'],
    [/จ\.อุบลราชทานี\b/g, 'จ.อุบลราชธานี'],
    [/จ\.ศรีสะเกด\b/g, 'จ.ศรีสะเกษ'],
    [/จ\.สีสะเกษ\b/g, 'จ.ศรีสะเกษ'],
    [/จ\.บุรีรัม\b/g, 'จ.บุรีรัมย์'],
    [/จ\.สุริน\b/g, 'จ.สุรินทร์'],
    [/จ\.สงขลา\b/g, 'จ.สงขลา'],
    [/จ\.สุราษฎร์ทานี\b/g, 'จ.สุราษฎร์ธานี'],
    [/จ\.สุราษธานี\b/g, 'จ.สุราษฎร์ธานี'],
    [/จ\.สุราษฎร์\b/g, 'จ.สุราษฎร์ธานี'],
    [/จ\.ภูเกต\b/g, 'จ.ภูเก็ต'],
    [/จ\.ระยอง\b/g, 'จ.ระยอง'],
    [/จ\.ลพบุรีย์\b/g, 'จ.ลพบุรี'],
    [/จ\.ราชบุรีย์\b/g, 'จ.ราชบุรี'],
    [/จ\.ปราจีนบุรีย์\b/g, 'จ.ปราจีนบุรี'],
    [/จ\.จันทบุรีย์\b/g, 'จ.จันทบุรี'],
    [/จ\.กทม\.?/g, 'กทม.']
  ];
  for(const pair of replacements){
    s = s.replace(pair[0], pair[1]);
  }
  return cleanAddress(s);
}
async function correctThaiAddressSpelling(address){
  const baseAddr = fixCommonThaiAddressTyposJS(address);
  if(!baseAddr) return '';
  if(!GEMINI_API_KEY) return baseAddr;
  try{
    const prompt = 'ตรวจสอบและแก้ไขการสะกดชื่อ ตำบล/แขวง, อำเภอ/เขต, และ จังหวัด ของที่อยู่ประเทศไทยต่อไปนี้ให้ถูกต้องตามชื่อทางการของกรมการปกครอง แล้วตอบเป็น JSON เท่านั้น ห้ามมีข้อความอื่น\n'
      + 'ที่อยู่ต้นฉบับ: "' + baseAddr.replace(/"/g, '') + '"\n'
      + 'กฎสำคัญ:\n'
      + '1. แก้ไขเฉพาะตัวสะกดที่พิมพ์ผิดของชื่อ ตำบล/แขวง, อำเภอ/เขต, และ จังหวัด ให้ถูกต้อง 100% (เช่น สะบุรี -> สระบุรี, หนองแคร์ -> หนองแค, คชสิท -> คชสิทธิ์, โคราช -> นครราชสีมา, ปทุมทานี -> ปทุมธานี)\n'
      + '2. ห้ามแก้ไขหรือตัดทอน บ้านเลขที่, หมู่ (ม.), ซอย (ซ.), ถนน (ถ.), ชื่อหมู่บ้าน หรือชื่อสถานที่\n'
      + '3. ใช้ตัวย่อ ม. ต. อ. จ. (หรือ แขวง เขต กทม.) ให้เรียบร้อย และห้ามเติมรหัสไปรษณีย์ 5 หลัก\n'
      + '4. ถ้าสะกดถูกทั้งหมดอยู่แล้ว ให้ส่งค่าเดิมกลับมา\n'
      + 'ตอบเป็น JSON รูปแบบนี้เท่านั้น: {"address":"ที่อยู่ที่แก้ไขแล้ว"}';
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': GEMINI_API_KEY },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0, maxOutputTokens: 180 } })
    });
    const data = await res.json();
    const txt = data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts && data.candidates[0].content.parts[0] ? data.candidates[0].content.parts[0].text : '';
    const jm = txt.match(/\{[\s\S]*\}/);
    if(jm){
      const parsed = JSON.parse(jm[0]);
      const fixed = cleanAddress(parsed && parsed.address ? String(parsed.address) : '');
      if(fixed && fixed.length >= Math.floor(baseAddr.length * 0.5) && fixed.length <= Math.ceil(baseAddr.length * 1.8)){
        if(fixed !== baseAddr){
          console.log('[ADDR-SPELL] "' + baseAddr + '" -> "' + fixed + '"');
        }
        return fixed;
      }
    }
  } catch(e){
    console.log('[ADDR-SPELL] fail', e.message);
  }
  return baseAddr;
}
async function proceedAfterAddress(senderId, state, userText){
  const order = state.order;
  const history = state.history;
  await resolveOrderCustomerName(senderId, order, order.pageId || LAST_PAGE_ID, userText);
  const addrCheck = await checkAddressMissing(order.address, { noMoo: !!order.noMoo });
  if(addrCheck && addrCheck.missing && addrCheck.missing.length > 0 && (order.addrAskCount || 0) < 3){
    order.missingAddrFields = addrCheck.missing;
    order.addrAskCount = (order.addrAskCount || 0) + 1;
    order.stage = 'await_address_detail';
    const replyMiss = formatMissingAddressReply(addrCheck.missing);
    history.push({ role: 'user', text: userText }, { role: 'model', text: '[ที่อยู่ไม่ครบ ขาด ' + addrCheck.missing.join(',') + '] ' + replyMiss });
    await saveState(senderId, state);
    return await sendText(senderId, replyMiss);
  }
  order.missingAddrFields = [];
  order.addrAskCount = 0;
  order.address = await correctThaiAddressSpelling(order.address);
  order.addressSpellChecked = true;
  const remote = isRemote(order.address || userText);
  order.remote = remote;
  const calcBase = calcOrderTotal(order, false);
  if(remote){
    const baseTotal = order.qty ? calcBase.total : (order.total || calcTotal(4, false).total);
    const newTotal = baseTotal + 50;
    order.total = newTotal;
    if(!order.remoteImagesSent){
      await sendRemoteAreaImages(senderId);
      await sleep(500);
      order.remoteImagesSent = true;
    }
    if(order.payment === 'transfer' && order.slipVerified){
      const replyRemPaid = 'ขออภัยค่า อำเภอ ที่คุณพี่อยู่เป็นพื้นที่ห่างไกล จะ+50.-\n\n' + baseTotal + '+50=' + newTotal + '.-ค่า\nรบกวนโอนเพิ่มค่าพื้นที่ห่างไกล 50.- แล้วส่งสลิปมานะจ้ะ🥹🥹';
      order.stage = 'await_transfer_slip';
      order.slipVerified = false;
      history.push({ role: 'user', text: userText }, { role: 'model', text: '[ส่งรูปพื้นที่ห่างไกล] ' + replyRemPaid });
      await saveState(senderId, state);
      return await sendText(senderId, replyRemPaid);
    }
    const reply = 'ขออภัยค่า อำเภอ ที่คุณพี่อยู่เป็นพื้นที่ห่างไกล จะ+50.-\n\n' + baseTotal + '+50=' + newTotal + '.-ค่า\nคุณพี่สะดวกไหมจ้ะ🥹🥹';
    order.stage = 'await_payment';
    history.push({ role: 'user', text: userText }, { role: 'model', text: '[ส่งรูปพื้นที่ห่างไกล] ' + reply });
    await saveState(senderId, state);
    return await sendText(senderId, reply);
  }
  // กรณีข้อ 98: ลูกค้าโอนเงินและตรวจสลิปผ่านแล้วก่อนส่งที่อยู่ -> เช็คเบอร์โทรต่อเลย!
  if(order.payment === 'transfer' && order.slipVerified){
    order.total = calcBase.total;
    order.stage = 'await_phone_confirm';
    const replyVerify = formatPhone(order.phone) + '\n\n👆👆รบกวน ตรวจสอบเบอร์โทรอีก 1 รอบจ้า\n.\n.\nเบอร์โทรถูกต้องนะจ้ะ🥰';
    history.push({ role: 'user', text: userText }, { role: 'model', text: '[โอนแล้ว+ได้ชื่อที่อยู่ครบ -> ส่งเช็คเบอร์ ' + order.phone + '] ' + replyVerify });
    await saveState(senderId, state);
    return await sendText(senderId, replyVerify);
  }
  // กรณีลูกค้าระบุ "ปลายทาง" ไว้ตั้งแต่ตอนสั่ง (และไม่ใช่พื้นที่ห่างไกล) -> ข้ามถามวิธีจ่ายเงิน แล้วส่งเช็คเบอร์โทรเลย!
  if(order.payment === 'cod'){
    order.total = calcBase.total;
    order.stage = 'await_phone_confirm';
    await sendText(senderId, 'ได้จ้า เก็บปลายทางต้องติดต่อได้นะจ้ะ😘');
    await sleep(400);
    const replyVerifyCod = formatPhone(order.phone) + '\n\n👆👆รบกวน ตรวจสอบเบอร์โทรอีก 1 รอบจ้า\n.\n.\nเบอร์โทรถูกต้องนะจ้ะ🥰';
    history.push({ role: 'user', text: userText }, { role: 'model', text: '[แจ้งปลายทางไว้แล้ว+ได้ชื่อที่อยู่ครบ -> ส่งเช็คเบอร์ ' + order.phone + '] ' + replyVerifyCod });
    await saveState(senderId, state);
    return await sendText(senderId, replyVerifyCod);
  }
  const reply = 'คุณพี่สะดวกปลายทางหรือโอนดีจ้ะ😘';
  order.stage = 'await_payment';
  history.push({ role: 'user', text: userText }, { role: 'model', text: reply });
  await saveState(senderId, state);
  return await sendText(senderId, reply);
}
function buildAddressSummaryText(order){
  const lines = [];
  const cName = (order && order.name) ? cleanName(order.name) : '';
  if(cName) lines.push(cName);
  if(order && order.phone){
    const pLine = order.phone2 ? (order.phone + ' / ' + order.phone2) : order.phone;
    lines.push(pLine);
  }
  if(order && order.address) lines.push(stripNameFromAddress(cName, order.address));
  return lines.join('\n');
}
function buildAddressConfirmBubbles(order){
  const addrBlock = buildAddressSummaryText(order);
  if(!addrBlock) return [ADDRESS_IMAGE_REASK_REPLY];
  return [addrBlock, ADDRESS_IMAGE_CONFIRM_Q];
}
async function sendAddressConfirmSequence(senderId, order){
  const parts = buildAddressConfirmBubbles(order);
  for(let i = 0; i < parts.length; i++){
    await sendText(senderId, parts[i]);
    if(i < parts.length - 1) await sleep(450);
  }
  return parts;
}
function isAddressConfirmWrongOnly(text){
  if(!text) return false;
  if(extractPhones(text).length > 0 || getPhoneLengthIssue(text) !== null) return false;
  const s = normalizeText(text).trim().toLowerCase();
  if(!s) return false;
  const hasWrongSignal = ['ผิด','ไม่ถูก','ไม่ถุก','ไม่ตรง','ไม่ใช่','ขอแก้','แก้ไข','แก้หน่อย','พิมพ์ผิด','อ่านผิด','เพี้ยน','ไม่ครบ'].some(function(w){ return s.includes(w); });
  if(!hasWrongSignal) return false;
  // ตัดคำปฏิเสธและคำสุภาพออก ถ้าไม่เหลือข้อมูลใหม่เลย (ไม่มีชื่อใหม่/บ้านเลขที่ใหม่/ที่อยู่ใหม่) ถือว่าตอบว่าผิดเฉยๆ
  let rem = s;
  const stripList = [
    'ไม่ถูกต้อง','ไม่ถูก','ไม่ถุก','ไม่ตรง','ไม่ใช่','ไม่ครบ','ที่อยู่ผิด','ชื่อผิด','เบอร์ผิด','บ้านเลขที่ผิด','หมู่ผิด','ตำบลผิด','อำเภอผิด','จังหวัดผิด',
    'อ่านผิด','พิมพ์ผิด','เขียนผิด','ผิดพลาด','ผิดหมด','ผิดค่ะ','ผิดคะ','ผิดครับ','ผิดจ้า','ผิดจ้ะ','ผิดนะ','ผิด',
    'ขอแก้ไข','ขอแก้','แก้ไข','แก้หน่อย','แก้ให้หน่อย','เพี้ยน',
    'ค่ะ','คะ','ครับ','คับ','จ้า','จ้ะ','ค่า','นะ','เลย','อันนี้','ตรงนี้','ทั้งหมด','ทั้งหมดเลย','ด้วย','หน่อย','ที่อยู่','ชื่อ','เบอร์โทร','เบอร์'
  ];
  for(const w of stripList){ rem = rem.split(w).join(' '); }
  rem = rem.replace(/[\s.,!?/\\\-_~]+/g, '').trim();
  return rem.length <= 1 && !/\d/.test(rem);
}
function isFullTypedAddress(text, parsedObj){
  if(!text || !parsedObj || !parsedObj.address) return false;
  const chk = checkAddressMissingFallback(parsedObj.address, { noMoo: false });
  if(chk.missing.length === 0) return true;
  return false;
}
async function mergeAddressCorrection(order, userText){
  const oldName = cleanName((order && order.name) || '');
  const oldPhone = (order && order.phone) ? String(order.phone).trim() : '';
  const oldPhone2 = (order && order.phone2) ? String(order.phone2).trim() : '';
  const oldAddr = cleanAddress((order && order.address) || '');
  const raw = normalizeText(userText || '').trim();
  const phones = extractPhones(raw);

  // Fast path 1: แก้เฉพาะเบอร์โทร (ไม่มีเครื่องหมายที่อยู่ และตัดเบอร์+คำว่าผิด/แก้แล้วไม่เหลือชื่อ/ที่อยู่)
  if(phones.length > 0 && !hasAddressMarker(raw)){
    let noPhone = raw.replace(/0\d{2}[-\s]?\d{3}[-\s]?\d{4}/g, ' ').toLowerCase();
    for(const w of ['เบอร์โทร','เบอร์มือถือ','เบอร์สำรอง','เบอร์ผิด','เบอร์ใหม่','เบอร์','โทร','ผิด','ไม่ถูก','ขอแก้','แก้ไข','แก้เป็น','เปลี่ยนเป็น','เปลี่ยน','ใช้','ค่ะ','คะ','ครับ','จ้า','จ้ะ','ค่า','นะ','เป็น']){
      noPhone = noPhone.split(w).join(' ');
    }
    if(noPhone.replace(/[\s.,:/\-]+/g, '').length <= 2){
      return {
        name: oldName,
        phone: phones[0],
        phone2: phones.length >= 2 ? phones[1] : oldPhone2,
        address: oldAddr
      };
    }
  }

  // Fast path 2: แก้เฉพาะหมู่ (เช่น "ม.9", "หมู่ 9", "ผิดค่ะ หมู่ 9")
  const mMooOnly = raw.match(/^(?:ผิด|ไม่ถูก|แก้|แก้ไข|เปลี่ยน|แก้เป็น|เปลี่ยนเป็น|ค่ะ|คะ|ครับ|จ้า|จ้ะ|นะ|\s)*(?:หมู่(?:ที่)?|ม\.)\s*(\d{1,2})\s*(?:ค่ะ|คะ|ครับ|จ้า|จ้ะ|นะ|ค่า)?$/);
  if(mMooOnly && oldAddr){
    const newMoo = 'ม.' + mMooOnly[1];
    let mergedMooAddr = oldAddr;
    if(/ม\.\s*\d+|หมู่(?:ที่)?\s*\d+/.test(oldAddr)){
      mergedMooAddr = cleanAddress(oldAddr.replace(/ม\.\s*\d+|หมู่(?:ที่)?\s*\d+/, newMoo));
    } else {
      mergedMooAddr = mergeAddressDetail(oldAddr, newMoo, ['หมู่']);
    }
    return { name: oldName, phone: oldPhone, phone2: oldPhone2, address: mergedMooAddr };
  }

  // Fast path 3: แก้เฉพาะบ้านเลขที่ (เช่น "บ้านเลขที่ 37/9", "เลขที่ 37/9 ค่ะ", "37/9")
  const mHouseOnly = raw.match(/^(?:ผิด|ไม่ถูก|แก้|แก้ไข|เปลี่ยน|แก้เป็น|เปลี่ยนเป็น|ค่ะ|คะ|ครับ|จ้า|จ้ะ|นะ|\s)*(?:บ้านเลขที่|เลขที่)?\s*(\d{1,4}(?:\/\d{1,4})?)\s*(?:ค่ะ|คะ|ครับ|จ้า|จ้ะ|นะ|ค่า)?$/);
  if(mHouseOnly && oldAddr){
    const newHouse = mHouseOnly[1];
    let mergedHouseAddr = oldAddr;
    if(/^\d{1,4}(?:\/\d{1,4})?/.test(oldAddr)){
      mergedHouseAddr = cleanAddress(oldAddr.replace(/^\d{1,4}(?:\/\d{1,4})?/, newHouse));
    } else {
      mergedHouseAddr = cleanAddress(newHouse + ' ' + oldAddr);
    }
    return { name: oldName, phone: oldPhone, phone2: oldPhone2, address: mergedHouseAddr };
  }

  // ใช้ Gemini รวมส่วนที่แก้ไขเข้ากับข้อมูลเดิมอย่างแม่นยำ (รองรับเช่น "ชื่อ ปทุม ค่ะ", "ผิดตรงบ้านเลขที่ เป็น 37/9", "เปลี่ยนเป็น ต.กกโก")
  if(GEMINI_API_KEY){
    try{
      const prompt = 'ลูกค้าแจ้งแก้ไขข้อมูลชื่อ/เบอร์โทร/ที่อยู่บางส่วนจากข้อมูลเดิมที่บอทอ่านได้จากรูปภาพ ให้นำส่วนที่ลูกค้าแก้ไขไปรวมทับเฉพาะจุดที่เปลี่ยนในข้อมูลเดิม แล้วตอบเป็น JSON เท่านั้น ห้ามมีข้อความอื่น\n'
        + 'ข้อมูลเดิม:\n'
        + '- name: "' + oldName.replace(/"/g, '') + '"\n'
        + '- phone: "' + oldPhone + '"\n'
        + '- address: "' + oldAddr.replace(/"/g, '') + '"\n'
        + 'ข้อความแก้ไขจากลูกค้า: "' + raw.replace(/"/g, '').slice(0, 400) + '"\n'
        + 'กฎ:\n'
        + '1. คงส่วนเดิมที่ลูกค้าไม่ได้แก้ไว้ครบทุกคำ ห้ามลบส่วนอื่นทิ้ง\n'
        + '2. แก้เฉพาะส่วนที่ลูกค้าระบุมาใหม่ (เช่น แก้ชื่อ แก้บ้านเลขที่ แก้หมู่ แก้ตำบล แก้อำเภอ แก้จังหวัด แก้เบอร์โทร)\n'
        + '3. ห้ามใส่คำว่า ผู้รับ / ส่งต่อ และห้ามใส่รหัสไปรษณีย์ 5 หลัก ใช้ตัวย่อ ม. ต. อ. จ. (หรือ แขวง เขต กทม.)\n'
        + '4. ตอบเป็น JSON เท่านั้น: {"name":"...","phone":"...","address":"..."}';
      const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': GEMINI_API_KEY },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0, maxOutputTokens: 250 } })
      });
      const data = await res.json();
      const txt = data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts && data.candidates[0].content.parts[0] ? data.candidates[0].content.parts[0].text : '';
      const jm = txt.match(/\{[\s\S]*\}/);
      if(jm){
        const parsed = JSON.parse(jm[0]);
        const mergedName = cleanName(parsed.name || '') || oldName;
        const pFromAi = extractPhones(String(parsed.phone || ''));
        const mergedPhone = phones.length ? phones[0] : (pFromAi.length ? pFromAi[0] : oldPhone);
        const mergedPhone2 = phones.length >= 2 ? phones[1] : oldPhone2;
        const mergedAddr = cleanAddress(parsed.address || '') || oldAddr;
        console.log('[ADDR-MERGE-AI] name="' + mergedName + '" phone="' + mergedPhone + '" addr="' + mergedAddr + '"');
        return { name: mergedName, phone: mergedPhone, phone2: mergedPhone2, address: mergedAddr };
      }
    } catch(e){
      console.log('[ADDR-MERGE-AI] fail', e.message);
    }
  }

  // Fallback JS หากไม่มี Gemini หรือ network ขัดข้อง
  const newPhone = phones.length ? phones[0] : oldPhone;
  const newPhone2 = phones.length >= 2 ? phones[1] : oldPhone2;
  const cleanedRaw = raw.replace(/0\d{2}[-\s]?\d{3}[-\s]?\d{4}/g, '').trim();
  if(!hasAddressMarker(cleanedRaw) && !/\d/.test(cleanedRaw)){
    const cleanedCandName = cleanName(cleanedRaw.replace(/^(?:ผิด|ไม่ถูก|แก้|แก้ไข|เปลี่ยน|แก้เป็น|เปลี่ยนเป็น|ชื่อผิด|ชื่อ)\s*/g, '').replace(/\s*(?:ค่ะ|คะ|ครับ|จ้า|จ้ะ|นะ|ค่า)$/g, ''));
    if(cleanedCandName.length >= 2){
      return { name: cleanedCandName, phone: newPhone, phone2: newPhone2, address: oldAddr };
    }
  }
  return { name: oldName, phone: newPhone, phone2: newPhone2, address: cleanAddress(oldAddr + ' ' + cleanedRaw) };
}
function extractColors(text){
  if(!text) return [];
  let s = stripExcludedColorClauses(normalizeText(text)).replace(/[\s,，、+\/\.]+/g, '');
  s = s.replace(/เอา|สี|ชุด|ค่ะ|ครับ|จ้า|นะ|คะ|เลย|ขอ|อยากได้|ได้เลย/g, '');
  const list = ['น้ำเงิน','น้ำตาล','ชมพูอ่อน','เขียวอ่อน','ฟ้าอ่อน','เหลืองอ่อน','ชมพู','เหลือง','แดง','ส้ม','ฟ้า','เขียว','ม่วง','ขาว','ดำ','เทา','ครีม','กรม'];
  const sorted = list.slice().sort(function(a,b){ return b.length - a.length; });
  const out = [];
  let i = 0;
  while(i < s.length){
    let found = null;
    for(const c of sorted){ if(s.slice(i, i+c.length) === c){ found = c; break; } }
    if(found){ out.push(found); i += found.length; } else { i++; }
  }
  return out;
}

const SIZE_REPLY = 'เป็นฟรีไซส์ จ้า\n\nแขนระบาย\nรอบหน้าอก 34-50 นิ้ว\nยาว 41-42 นิ้ว\n\nชุดเดรสคอกลมแขนสั้น\nรอบหน้าอก 32-44 นิ้ว\nยาว 41-42 นิ้ว\n\nกระโจมอก\nรอบหน้าอก 26-48 นิ้ว\nยาว 41-42 นิ้ว\n\nขอรอบอกไม่เกินนี้จ้า';
const SIZE_REPLY_DRESS = 'ชุดเดรสคอกลมแขนสั้นจะมีไซส์เดียวคือฟรีไซส์จ้า\nรอบหน้าอก 32-44 นิ้ว\nยาว 41-42 นิ้ว\n\nขอรอบอกไม่เกินนี้จ้า😘';
const SIZE_REPLY_RUFFLE = 'ชุดนอนแขนระบายจะมีไซส์เดียวคือฟรีไซส์จ้า\nรอบหน้าอก 34-50 นิ้ว\nยาว 41-42 นิ้ว\n\nขอรอบอกไม่เกินนี้จ้า😘';
const SIZE_REPLY_KRAJOM = 'ชุดกระโจมอกจะมีไซส์เดียวคือฟรีไซส์จ้า\nรอบหน้าอก 26-48 นิ้ว\nยาว 41-42 นิ้ว\n\nขอรอบอกไม่เกินนี้จ้า😘';

function isSleevelessOrRuffleStyle(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase();
  const sSafe = s.replace(/ระบายอากาศ|ระบายความร้อน|ระบายสี|ระบายเหงื่อ/g, ' ');
  return sSafe.includes('ไม่มีแขน') || sSafe.includes('ไม่เอาแขน') || sSafe.includes('ไม่รับแขน') || sSafe.includes('แขนกุด') || sSafe.includes('แขนระบาย') || sSafe.includes('ระบายแขน') || sSafe.includes('ระบาย');
}
function isSleevedDressStyle(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase();
  // ลบคำว่า ไม่มีแขน / ไม่เอาแขน / แขนระบาย ออกก่อนเพื่อไม่ให้คำว่า "มีแขน" ไปจับซ้อนผิดรุ่น
  const sNoSleeveless = s.replace(/ไม่มีแขน|ไม่เอาแขน|ไม่รับแขน|แขนระบาย|ระบายแขน/g, ' ');
  return sNoSleeveless.includes('เดรส') || sNoSleeveless.includes('เดช') || sNoSleeveless.includes('คอกลม') || sNoSleeveless.includes('แขนสั้น') || sNoSleeveless.includes('มีแขน') || /หมวด[\.\s]*ด/.test(sNoSleeveless);
}

function getSpecificSizeReply(text){
  const s = normalizeText(text || '').toLowerCase();
  const asksDress = isSleevedDressStyle(s);
  const asksRuffle = isSleevelessOrRuffleStyle(s);
  const asksKrajom = s.includes('กระโจม') || s.includes('กะโจม');
  // ข้อ 27: ถามชุดเดรสคอกลมโดยอ้างอิงรุ่นแขนระบาย -> ตอบชุดเดรสคอกลมแขนสั้น
  if(asksDress && !asksKrajom) return SIZE_REPLY_DRESS;
  if(asksRuffle && !asksDress && !asksKrajom) return SIZE_REPLY_RUFFLE;
  if(asksKrajom && !asksDress && !asksRuffle) return SIZE_REPLY_KRAJOM;
  return SIZE_REPLY;
}
function isSizeQuestion(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase();
  const sNoKrajom = s.replace(/กระโจมอก|กะโจมอก/g, '');
  // ถ้าถาม "ความยาวเท่ากันไม" ให้แยกไปตอบข้อ 83
  if(isSameLengthQuestion(text)) return false;
  // ถ้าข้อความเป็นที่อยู่จัดส่ง (มี ต./อ./จ./ถนน/ซอย/บ้านเลขที่ หรือมีเบอร์โทร) และไม่ได้ถามคำไซส์ชัดเจน -> ห้ามเผลอตอบรายละเอียดไซส์!
  const hasExplicitSizeWord = s.includes('น้ำหนัก') || s.includes('ฟรีไซ') || s.includes('ไซส์') || s.includes('ไซซ์') || s.includes('ไซใหญ่') || s.includes('มีกี่ไซ') || s.includes('ใหญ่สุด') || s.includes('size') || s.includes('รอบอก') || s.includes('รอบหน้าอก') || s.includes('หน้าอก') || s.includes('รอบเอว') || s.includes('สะโพก') || s.includes('ส่วนสูง') || s.includes('ใส่ได้ไหม') || s.includes('ใส่ได้มั้ย') || s.includes('ใส่ได้ป่าว') || s.includes('ใส่ได้หรือเปล่า') || s.includes('ใส่ได้มั้ยคะ');
  const hasStrongAddrInfo = extractPhones(text).length > 0 || /(?:ต\.|ตำบล|อ\.|อำเภอ|จ\.|จังหวัด|แขวง|เขต|ถนน|ซอย|บ้านเลขที่|หมู่ที่)/.test(s);
  if(hasStrongAddrInfo && !hasExplicitSizeWord) return false;
  if(hasExplicitSizeWord || s.includes('ความกว้าง') || s.includes('กว้างเท่า') || s.includes('ตัวใหญ่') || s.includes('ตัวเล็ก') || s.includes('คนอ้วน') || s.includes('คนผอม') || s.includes('กิโล')) return true;
  if(/(?:^|[\s\d])กก\.?(?:$|[\s,.!?ค่ะคะครับจ้าจ้ะนะ])/.test(s)) return true;
  if(s.includes('ยืดได้ถึง') || s.includes('ยืดได้กี่') || s.includes('ยืดได้เท่า') || s.includes('ความยาว') || s.includes('ยาวกี่') || s.includes('ยาวเท่า')) return true;
  if(sNoKrajom.includes('อกยืด') || sNoKrajom.includes('อกเท่า') || sNoKrajom.includes('อกกี่') || sNoKrajom.includes('อกได้') || sNoKrajom.includes('อกถึง') || sNoKrajom.includes('อกใหญ่') || sNoKrajom.includes('อกเล็ก') || sNoKrajom.includes('อกสุด') || sNoKrajom.includes('อกไม่เกิน')) return true;
  if(sNoKrajom.includes('อก') && (sNoKrajom.includes('ยืด') || sNoKrajom.includes('เท่า') || sNoKrajom.includes('กี่') || sNoKrajom.includes('ถึง') || sNoKrajom.includes('นิ้ว'))) return true;
  const sSafeNn = s.replace(/ถนน|นนทบุรี|นนทรี|นวลจันทร์/g, ' ');
  if(/(?:^|[\s,(])นน\.?\s*\d{2,3}/.test(sSafeNn)) return true;
  if(/\d+\s*(?:โล|กก|กิโล)/.test(s)) return true;
  if(/(?:อก|เอว|สะโพก)\s*\d/.test(sNoKrajom)) return true;
  // ข้อ 13, 68, 79: "42 แน่น", "เบอร์L", "ขอเป็น42นะค่ะ"
  if(/\b(?:3[2-9]|4[0-9]|5[0-6])\s*(?:แน่น|คับ|หลวม|พอดี)/.test(s)) return true;
  if(/เบอร์\s*(?:s|m|l|xl|xxl|2xl|3xl|\d{2})(?:$|\s|ค่ะ|คะ|จ้า|ครับ)/i.test(s)) return true;
  if(/(?:ขอเป็น|เอาเป็น|ขอ)\s*(?:3[4-9]|4[0-9]|5[0-4])\s*(?:นะ|ค่ะ|คะ|จ้า|ครับ|$)/.test(s)) return true;
  return false;
}
function isSameLengthQuestion(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase();
  return s.includes('ยาวเท่ากัน') || s.includes('ความยาวเท่ากัน');
}
function isFabricQuestion(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase();
  const words = [
    'ผ้าอะไร','ทำมาจากผ้า','เนื้อผ้า','เนื้ผ้า','ผ้าแบบไหน','ผ้าปาเต๊ะ','ปาเต๊ะ',
    'ร้อนไหม','ร้อนมั้ย','ร้อนมัย','ร้อนหรือ','ร้อนรึ','ร้อนป่าว','ร้อนเปล่า','จนร้อน',
    'หนาไหม','หนามั้ย','หนามัย','หนาหรือ','หนารึ','หนาป่าว','หนาเปล่า',
    'บางไหม','บางมั้ย','บางมัย','บางหรือ','บางรึ','บางป่าว','บางเปล่า',
    'เห็นข้างใน','เห็นข้างไหน','ทะลุไหม','ทะลุมั้ย','โป๊ไหม','โป๊มั้ย',
    'ผ้าบาง','ผ้าหนา','ผ้าใส่สบาย','ใส่สบายไหม','ใส่สบายมั้ย'
  ];
  return words.some(function(w){ return s.includes(w); });
}
function isReviewOrTruePicQuestion(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase();
  if(s.includes('ขอให้ของตรงปก') || s.includes('ขอให้ตรงปก')) return false; // ข้อ 10 แยกตอบสั้น
  if(isTrueToPicQuestion(text)) return true;
  const extra = [
    'ตรงมัย','ตรงมั้ย','ตรงไหม','เหมือนรีวิว','เหมือนนีวิว','เหมือนรีวิวมั้ย','เหมือนรีวิวไหม','ตรงปกมั้ย','ตรงปกมัย',
    'ผ้าดีไหม','ผ้าดีมั้ย','ผ้าดีมัย','ผ้าดีป่าว','ผ้าดีหรือ','ผ้าดีรึ','ผ้าดีเปล่า',
    'ผ้าโอเคไหม','ผ้าโอเคมั้ย','ผ้าสวยไหม','ผ้าสวยมั้ย','ผ้าสวยมัย',
    'สีตกไหม','สีตกมั้ย','สีตกมัย','สีตกป่าว','สีตกหรือ','สีตกเปล่า',
    'ผ้าลื่นไหม','ผ้าลื่นมั้ย','ผ้ามันไหม','ผ้ามันมั้ย','ซับน้ำไหม','ซับน้ำมั้ย','ผ้าซับน้ำ'
  ];
  return extra.some(function(w){ return s.includes(w); });
}
function isShopLocationQuestion(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase();
  const words = ['ร้านอยู่','หน้าร้าน','น่าร้าน','ไปรับเอง','มารับเอง','รับหน้าร้าน','พิกัดร้าน','ส่งจากไหน','อยู่แถวไหน'];
  return words.some(function(w){ return s.includes(w); });
}
function isDeliveryDaysQuestion(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase();
  const words = ['กี่วันถึง','กี่วันได้','กี่วันส่งถึง','ถึงวันไหน','ได้รับวันไหน','รอของกี่วัน','ส่งกี่วัน'];
  return words.some(function(w){ return s.includes(w); });
}
function isShipDateQuestion(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase();
  const words = ['ส่งของวันไหน','ส่งวันไหน','จัดส่งวันไหน','ส่งให้วันไหน'];
  return words.some(function(w){ return s.includes(w); });
}
const THAI_SHORT_MONTHS = ['มค','กพ','มีค','เมย','พค','มิย','กค','สค','กย','ตค','พย','ธค'];
function formatThaiShortDate(ms){
  try{
    const d = new Date(ms || Date.now());
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Bangkok', day: 'numeric', month: 'numeric' }).formatToParts(d);
    let day = '';
    let monthIdx = -1;
    for(const p of parts){
      if(p.type === 'day') day = String(parseInt(p.value, 10));
      if(p.type === 'month') monthIdx = parseInt(p.value, 10) - 1;
    }
    if(day && monthIdx >= 0 && monthIdx < 12){
      return day + ' ' + THAI_SHORT_MONTHS[monthIdx];
    }
  } catch(e){}
  return '';
}
function formatThaiDateKey(ms){
  try{
    const d = new Date(ms || Date.now());
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Bangkok', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(d);
    let y = '', m = '', day = '';
    for(const p of parts){
      if(p.type === 'year') y = p.value;
      if(p.type === 'month') m = p.value;
      if(p.type === 'day') day = p.value;
    }
    if(y && m && day) return y + '-' + m + '-' + day;
  } catch(e){}
  return '';
}
function isOrderedToday(order, trackProfile){
  const todayKey = formatThaiDateKey(Date.now());
  const todayShort = formatThaiShortDate(Date.now());
  const timestamps = [
    order && order.doneAt ? Number(order.doneAt) : 0,
    order && order.addressSentAt ? Number(order.addressSentAt) : 0,
    trackProfile && trackProfile.doneAt ? Number(trackProfile.doneAt) : 0,
    trackProfile && trackProfile.addressSentAt ? Number(trackProfile.addressSentAt) : 0
  ].filter(function(t){ return t > 0; });
  if(timestamps.length > 0){
    const latestTs = Math.max.apply(null, timestamps);
    return formatThaiDateKey(latestTs) === todayKey;
  }
  const dateTxt = (order && order.addressDateText) || (trackProfile && trackProfile.addressDateText) || '';
  if(dateTxt && todayShort && dateTxt === todayShort) return true;
  return false;
}
function isTrackingQuestion(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase();
  // กรองคำถามก่อนซื้อที่อาจมีคำใกล้เคียง (เช่น มีของอยู่ไหม, ส่งยังไง, ร้านอยู่ไหน, ยืดได้ถึงไหน, แกะเช็คของ)
  const sClean = s
    .replace(/มีของอยู่|มีของอยุ|ยังมีของอยู่|ยังมีของอยุ/g, ' ')
    .replace(/ส่งยังไง|ส่งยังงัย|จัดส่งยังไง|จัดส่งยังงัย/g, ' ')
    .replace(/ร้านอยู่ไหน|หน้าร้านอยู่ไหน|ร้านอยุ่ไหน|ร้านอยุไหน|ร้านยุไหน/g, ' ')
    .replace(/ยืดได้ถึงไหน|ยืดถึงไหน|ยาวถึงไหน/g, ' ')
    .replace(/แกะเช็คของ|แกะเช็กของ|เปิดเช็คของ|เปิดเช็กของ|เช็คของก่อน|เช็กของก่อน/g, ' ');
  const words = [
    'เลขพัสดุ','แจ้งเลข','เลขแท็ก','เลขแทรค','เลขแทร็ก','เช็คเลข','เช็กเลข','เลขส่งของ','เลขขนส่ง','ใบส่งของ','บิลส่งของ','สลิปส่งของ','tracking',
    'ของถึงไหน','พัสดุถึงไหน','สินค้าถึงไหน','ชุดถึงไหน','ถึงไหนแล้ว','ถึงไหนล่ะ','ถึงไหนละ','ถึงไหนคะ','ถึงไหนค่ะ','ถึงไหนครับ','ถึงไหนจ้า','ถึงใหน','ถึงไหน',
    'ของอยู่ไหน','พัสดุอยู่ไหน','สินค้าอยู่ไหน','ชุดอยู่ไหน','อยู่ไหนแล้ว','อยุ่ไหนแล้ว','อยุไหนแล้ว','อยู่ใหน','อยุ่ใหน','อยุไหน','อยุ่ไหน','อยู่ไหน',
    'ของยุไหน','พัสดุยุไหน','สินค้ายุไหน','ชุดยุไหน','ยุไหนแล้ว','ยุใหนแล้ว','ยุไหน','ยุใหน','ยู่ไหน','ยู่ใหน','ของอยู่ที่ไหน','ของอยู่ตรงไหน',
    'นานแล้วไม่ถึง','ไม่ถึงสักที','ไม่ถึงซักที','ยังไม่ถึง','ยังไม่ได้รับ','ยังไม่ได้ของ','ยังไม่มาส่ง','ของยังไม่มา','ไม่มาส่งสักที','ไม่เห็นมาส่ง','ไม่เห็นของ','เมื่อไหร่จะถึง','เมื่อไรจะถึง','เมื่อไหร่จะได้','เมื่อไรจะได้','รอนานแล้ว','ทำไมช้าจัง','ทำไมยังไม่ถึง','ทำไมยังไม่ได้','ทำไมยังไม่ได้รับ','กี่วันแล้วยังไม่','หลายวันแล้วยังไม่','ป่านนี้ยังไม่','จนป่านนี้ยังไม่','ไม่ได้รับของ','ไม่ได้รับพัสดุ','ไม่ได้รับสินค้า','ของมายัง','มาถึงยัง','มาส่งยัง','ได้ของยัง',
    'ส่งของหรือยัง','ส่งหรือยัง','ส่งรึยัง','ส่งหรือย้ง','ส่งให้หรือยัง','ส่งให้รึยัง','ส่งออกมาหรือยัง','ส่งยัง','ส่งของยัง','ส่งแล้วหรือยัง','จัดส่งหรือยัง','จัดส่งรึยัง','จัดส่งยัง','ได้ส่งหรือยัง','ส่งของให้ยัง','ส่งของให้หรือยัง','ส่งให้ยัง','ส่งมารึยัง','ส่งมาหรือยัง','ส่งมายัง','ออกของหรือยัง','แพ็คหรือยัง','แพคหรือยัง','ส่งออกหรือยัง',
    'ตามของ','ตามพัสดุ','ตามสินค้า','เช็คของ','เช็กของ','เช็คพัสดุ','เช็กพัสดุ','เช็คสถานะ','เช็กสถานะ','ตรวจสอบพัสดุ','ช่วยดูพัสดุ','ช่วยเช็คพัสดุ','ช่วยเช็คให้หน่อย','ช่วยเช็กให้หน่อย','เช็คให้หน่อยว่า','ดูให้หน่อยว่าส่ง'
  ];
  return words.some(function(w){ return sClean.includes(w); });
}
function hasTrackingHint(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase().trim();
  if(s.length < 4) return false;
  const hints = ['ส่ง','ถึง','พัสดุ','ขนส่ง','สั่งไป','สั่งไว้','รอของ','รอนาน','นานแล้ว','ช้า','วันแล้ว','ได้รับ','ได้ของ','โทรมา','มาส่ง','ไม่เห็น','อยู่ไหน','อยุ่','อยุ','ยุไหน','ยุใหน','ยู่ไหน','ไหนแล้ว','ใหนแล้ว','ถึงไหน','เลข','แทรค','แท็ก','เช็ค','เช็ก','ตามของ','ตามพัสดุ','ติดตาม','ป่านนี้','วี่แวว','ตกหล่น','ของยัง'];
  return hints.some(function(h){ return s.includes(h); });
}
async function isTrackingInquiryWithGemini(text){
  if(!GEMINI_API_KEY || !text) return false;
  try{
    const prompt = 'วิเคราะห์ข้อความลูกค้าในแชทเพจขายชุดนอนต่อไปนี้ว่า เป็นการ "ตามของ / สอบถามสถานะพัสดุที่สั่งไปแล้ว / ขอเลขพัสดุ / ของยังไม่ถึง / ส่งของหรือยัง" หรือไม่ ตอบเพียงคำเดียวว่า TRACKING หรือ OTHER ห้ามมีคำอื่น\n'
      + 'ข้อความ: "' + String(text).replace(/"/g, '').slice(0, 300) + '"\n'
      + 'เกณฑ์:\n'
      + '- ตอบ TRACKING หากลูกค้าตามสินค้าที่สั่งไปแล้ว ถามว่าของถึงไหน อยู่ไหน ส่งหรือยัง นานแล้วยังไม่ถึง ขนส่งยังไม่โทรมา ขอเลขพัสดุ หรือให้ช่วยเช็คพัสดุ\n'
      + '- ตอบ OTHER หากเป็นการสอบถามก่อนซื้อ (เช่น กี่วันถึง ส่งขนส่งอะไร เก็บปลายทางไหม ราคาเท่าไหร่ ไซส์อะไร) หรือกำลังสั่งซื้อ/ส่งที่อยู่/คุยทั่วไป';
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': GEMINI_API_KEY },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0, maxOutputTokens: 10 } })
    });
    const data = await res.json();
    const txt = data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts && data.candidates[0].content.parts[0] ? data.candidates[0].content.parts[0].text : '';
    const verdict = String(txt || '').trim().toUpperCase();
    console.log('[TRACKING-AI] verdict=' + verdict + ' text=' + String(text).slice(0, 80).replace(/\n/g, ' '));
    return verdict.includes('TRACKING');
  } catch(e){
    console.log('[TRACKING-AI] fail', e.message);
    return false;
  }
}
function extractTrackingNumber(text){
  if(!text) return '';
  let s = normalizeText(text);
  // ตัดเลขบัญชีธนาคารของร้านและเบอร์โทร 10 หลักออกก่อนเพื่อไม่ให้จับผิดเป็นเลขพัสดุ
  s = s.replace(/020475444160/g, ' ');
  s = s.replace(/(?:^|[^0-9])0\d{2}[-\s]?\d{3}[-\s]?\d{4}(?=$|[^0-9])/g, ' ');
  // เลขพัสดุไปรษณีย์ไทย (เช่น EF123456789TH) หรือ Flash/KEX/SHP/JT/SPX
  const mAlpha = s.match(/(?:^|[^A-Za-z0-9])([A-Z]{2}\d{9}TH|(?:TH|KEX|SHP|JT|SPX)[A-Z0-9]{8,16})(?=$|[^A-Za-z0-9])/i);
  if(mAlpha) return mAlpha[1].toUpperCase();
  // เลขพัสดุตัวเลขล้วน 11-15 หลักที่ไม่ขึ้นต้นด้วย 0 (เช่น J&T 829511086412)
  const mNum = s.match(/(?:^|[^0-9])([1-9]\d{10,14})(?=$|[^0-9])/);
  if(mNum) return mNum[1];
  return '';
}
function detectCourierName(text){
  const l = normalizeText(text || '').toLowerCase();
  if(l.includes('j&t') || l.includes('j & t') || l.includes('เจแอนด์ที') || l.includes('เจแอนที')) return 'J&T';
  if(l.includes('flash') || l.includes('แฟลช')) return 'Flash';
  if(l.includes('kerry') || l.includes('kex') || l.includes('เคอรี่')) return 'Kerry/KEX';
  if(l.includes('spx') || l.includes('shopee')) return 'SPX';
  if(l.includes('ไปรษณีย์') || l.includes('ems')) return 'ไปรษณีย์ไทย';
  return '';
}
function isAdminCourierCallCheck(text){
  if(!text) return false;
  const l = normalizeText(text).toLowerCase();
  if(l.includes('โทรหาไหม') || l.includes('โทรหามั้ย') || l.includes('โทรหามัย') || l.includes('โทรมาไหม') || l.includes('โทรมาหาไหม') || l.includes('ติดต่อมาไหม') || l.includes('ติดต่อหาไหม')) return true;
  if(l.includes('เบอร์ขนส่ง') && l.includes('โทร')) return true;
  return false;
}
function isAdminTrackingMessage(text){
  if(!text) return false;
  const l = normalizeText(text).toLowerCase();
  if(isAdminCourierCallCheck(text)) return true;
  const trk = extractTrackingNumber(text);
  const courier = detectCourierName(text);
  if(trk && (courier || l.includes('ขนส่ง') || l.includes('พัสดุ') || l.includes('เลข'))) return true;
  if(courier && (l.includes('ขนส่ง') || l.includes('พัสดุ') || l.includes('เลข'))) return true;
  if(l.includes('เลขพัสดุ') || l.includes('เบอร์ขนส่ง')) return true;
  return false;
}
function isLastModelTracking(history){
  if(!Array.isArray(history) || !history.length) return false;
  for(let i = history.length - 1; i >= Math.max(0, history.length - 3); i--){
    const h = history[i];
    if(!h || h.role !== 'model') continue;
    const t = String(h.text || '').toLowerCase();
    if(t.includes('เช็คพัสดุ') || t.includes('รีบตามให้') || t.includes('แก้เบอร์โทรในระบบ') || t.includes('โทรหาไหม') || t.includes('เบอร์ขนส่ง') || t.includes('[aiตอบไม่ได้]') || t.includes('เดี๋ยวแอดมินรีบเข้ามา') || t.includes('ขออนุญาติเชคข้อมูล') || t.includes('ขออนุญาตเช็คข้อมูล') || t.includes('กราบขออภัยแทนน้องแพคของ') || t.includes('ทางร้านรับผิดชอบค่า') || isAdminTrackingMessage(t)) return true;
    break;
  }
  return false;
}
function buildTrackingPhoneConfirmText(phone){
  return formatPhone(phone) + '\n\n👆👆รบกวน ตรวจสอบเบอร์โทรอีก 1 รอบจ้า\n.\n.\nเบอร์โทรถูกต้องนะจ้ะ🥰';
}
function isWrongPhoneText(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase();
  const words = [
    'เบอร์ผิด','ให้เบอร์ผิด','แจ้งเบอร์ผิด','พิมพ์เบอร์ผิด','ลงเบอร์ผิด','บอกเบอร์ผิด','ส่งเบอร์ผิด','ผิดเบอร์',
    'เปลี่ยนเบอร์','แก้เบอร์','แก้ไขเบอร์','ขอแก้เบอร์','ขอเปลี่ยนเบอร์',
    'ใช้เบอร์นี้','ใช้เบอร์ใหม่','เปลี่ยนเป็นเบอร์','แก้เป็นเบอร์','แก้เป็น','เป็นเบอร์นี้','เบอร์นี้แทน','เบอร์ใหม่',
    'ไม่ได้ใช้เบอร์นั้น','เบอร์นั้นเลิกใช้','เบอร์เก่าเลิกใช้','เบอร์นั้นไม่ใช้','เลิกใช้เบอร์',
    'เบอร์ไม่ถูก','ไม่ถูก','ไม่ถุก','ไม่ใช่เบอร์นี้','ไม่ใช่เบอร์นั้น','คนละเบอร์','ผิดค่ะ','ผิดคะ','ผิดจ้า','ผิดครับ','ผิดจ้ะ'
  ];
  return words.some(function(w){ return s.includes(w); });
}
function classifyCourierCallReply(text){
  if(!text) return 'OTHER';
  const s = normalizeText(text).toLowerCase().trim();
  // เช็คเบอร์ผิดก่อนเสมอ (รองรับ "ไม่โทรค่ะ ขอโทษเบอร์ผิด แก้เป็น 08...")
  if(isWrongPhoneText(s)) return 'WRONG_PHONE';
  // เช็ค "ไม่โทร" ก่อน "โทร" เพราะมีคำว่า "โทร" ซ้อนอยู่ข้างใน
  const noCallWords = [
    'ไม่โทร','ไม่ได้โทร','ไม่เห็นโทร','ไม่เหนโทร','ไม่เห็นมีใครโทร','ไม่เห็นมีคนโทร','ไม่เหนมีใครโทร','ไม่เหนมีคนโทร','ไม่เห็นเขาโทร','ไม่เห็นเค้าโทร',
    'ไม่มีใครโทร','ไม่มีคนโทร','ไม่มีโทร','ไม่มีสาย','ยังไม่มีสาย','ไม่มีสายเข้า','ไม่เคยโทร','ไม่เคยติดต่อ',
    'บ่โทร','บ่ได้โทร','ยังไม่ได้โทร','ยังไม่โทร','ยังไม่เคยโทร','ไม่ติดต่อ','ไม่ได้ติดต่อ','เงียบเลย','เงียบกริบ','หายเงียบ','เงียบหาย','ไม่ทักไม่โทร','ไม่ได้รับสายจากขนส่งเลย','ไม่เห็นมีสาย'
  ];
  if(noCallWords.some(function(w){ return s.includes(w); })) return 'NOT_CALLED';
  const calledWords = [
    'โทรหา','โทรมา','โทรแล้ว','โทรเข้า','โทรแจ้ง','โทรอยู่','โทรแต่','โทรนะ','โทรเมื่อ','โทรตอน','โทรบอก','โทรคุย',
    'รับไม่ทัน','รับสายไม่ทัน','ไม่ได้รับสาย','พลาดสาย','โทรติด','คุยกับขนส่ง','คุยแล้ว','เขาโทร','เค้าโทร','ขนส่งโทร','พนักงานโทร'
  ];
  if(calledWords.some(function(w){ return s.includes(w); })) return 'CALLED';
  if(/^(?:โทร|โทรค่ะ|โทรคะ|โทรครับ|โทรจ้า|โทรจ้ะ|โทรเเล้ว|โทรแล้ว)$/.test(s)) return 'CALLED';
  if(/^(?:ไม่|ไม่ค่ะ|ไม่คะ|ไม่ครับ|ไม่จ้า|ไม่จ้ะ|ไม่มี|ไม่มีค่ะ|ไม่มีคะ|ไม่มีครับ|ไม่มีจ้า|เงียบ|ยัง)$/.test(s)) return 'NOT_CALLED';
  return 'UNKNOWN';
}
async function classifyCourierCallReplyWithGemini(text){
  if(!GEMINI_API_KEY || !text) return 'OTHER';
  try{
    const prompt = 'ร้านค้าเพิ่งถามลูกค้าว่า "ของถึงหลายวันแล้วขนส่งโทรหาไหมจ้ะ" ให้จำแนกคำตอบลูกค้าเป็น 1 คำเท่านั้น: CALLED หรือ NOT_CALLED หรือ WRONG_PHONE หรือ OTHER ห้ามมีคำอื่น\n'
      + 'ข้อความลูกค้า: "' + String(text).replace(/"/g, '').slice(0, 300) + '"\n'
      + 'เกณฑ์:\n'
      + '- WRONG_PHONE: ลูกค้าแจ้งว่าให้เบอร์ผิด ขอเปลี่ยนเบอร์ หรือแจ้งเบอร์ใหม่แทน\n'
      + '- NOT_CALLED: ลูกค้าบอกว่าขนส่งไม่โทรหาเลย ไม่มีใครโทรมา ยังไม่มีสายเข้า หรือเงียบเลย\n'
      + '- CALLED: ลูกค้าบอกว่าขนส่งโทรหา/โทรมาแล้ว (แม้จะตามด้วย "แต่..." เช่น โทรแต่ไม่ได้รับ โทรแต่บอกจะส่งวันอื่น โทรแต่ไม่รอ โทรแต่หาบ้านไม่เจอ)\n'
      + '- OTHER: ลูกค้าคุยเรื่องอื่นที่ไม่ใช่คำตอบว่าขนส่งโทรหาหรือไม่ เช่น สั่งสินค้าเพิ่ม ถามราคา';
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': GEMINI_API_KEY },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0, maxOutputTokens: 10 } })
    });
    const data = await res.json();
    const txt = data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts && data.candidates[0].content.parts[0] ? data.candidates[0].content.parts[0].text : '';
    const v = String(txt || '').trim().toUpperCase();
    console.log('[COURIER-CALL-AI] verdict=' + v + ' text=' + String(text).slice(0, 80).replace(/\n/g, ' '));
    if(v.includes('WRONG_PHONE')) return 'WRONG_PHONE';
    if(v.includes('NOT_CALLED')) return 'NOT_CALLED';
    if(v.includes('CALLED')) return 'CALLED';
    return 'OTHER';
  } catch(e){
    console.log('[COURIER-CALL-AI] fail', e.message);
    return 'OTHER';
  }
}
function isNotHomeQuestion(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase();
  return s.includes('ไม่อยู่บ้าน') || s.includes('ไม่ใด้อยุ่บ้าน') || s.includes('ไม่ได้อยู่บ้าน') || s.includes('ไม่อยุ่บ้าน');
}
function isCodFeeQuestion(text){
  if(!text) return false;
  if(extractCodes(text).length > 0 || extractQty(text)) return false;
  const s = normalizeText(text).toLowerCase();
  const hasCod = s.includes('ปลายทาง') || s.includes('เก็บเงินปลายทาง') || s.includes('cod');
  if(!hasCod) return false;
  return s.includes('บวก') || s.includes('เพิ่มไหม') || s.includes('เพิ่มมั้ย') || s.includes('เพิ่มมัย') || s.includes('คิดเพิ่ม') || s.includes('เสียเพิ่ม') || s.includes('ส่งฟรี');
}
function isCodAvailabilityQuestion(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase();
  return s.includes('มีปลายทาง') || s.includes('มีเก็บปลายทาง') || s.includes('มีเก็บเงินปลายทาง')
    || s.includes('ไม่มีเก็บปลายทาง') || s.includes('ไม่มีปลายทาง')
    || s.includes('เก็บปลายทางได้ไหม') || s.includes('เก็บปลายทางได้มั้ย') || s.includes('เก็บปลายทางไหม') || s.includes('เก็บปลายทางมั้ย') || s.includes('เก็บปลายทางมัย')
    || s.includes('เก็บเงินปลายทางได้ไหม') || s.includes('เก็บเงินปลายทางได้มั้ย') || s.includes('เก็บเงินปลายทางไหม') || s.includes('เก็บเงินปลายทางมั้ย') || s.includes('เก็บเงินปลายทางมัย')
    || s.includes('ปลายทางไหม') || s.includes('ปลายทางมั้ย') || s.includes('ปลายทางมัย');
}
function isPriceOrDetailQuestion(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase();
  if(s.includes('ราคาส่ง') || s.includes('ยกกระสอบ') || s.includes('ขอลด') || s.includes('ลดราคา') || s.includes('ราคามีแขน') || s.includes('ราคาไม่มีแขน') || s.includes('รวมส่ง')) return false;
  const words = ['ราคาคะ','ราคาค่ะ','ราคาเท่า','ตัวเท่าไหร่','ตัวเท่าไร','ชุดละเท่า','ขายยังไง','ขายยังงัย','รายละเอียด','ขอรายละเอียด'];
  return words.some(function(w){ return s.includes(w); }) || s.trim() === 'ราคา';
}
function hasPriceAskKeyword(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase();
  if(s.includes('ราคาส่ง') || s.includes('ยกกระสอบ') || s.includes('ขอลด') || s.includes('ลดราคา') || s.includes('รวมส่ง')) return false;
  return ['ราคา','เท่าไร','เท่าไหร่','เท่าไหร','กี่บาท','กีบาท','ตัวละ','ตัวล่ะ','ชุดละ','ชุดล่ะ'].some(function(w){ return s.includes(w); });
}
function isStylePriceQuestion(text){
  if(!text) return false;
  if(extractCodes(text).length > 0 || extractColors(text).length > 0 || !!extractQty(text) || extractMultiStyleQty(text).totalQty > 0) return false;
  if(!hasPriceAskKeyword(text)) return false;
  return isSleevelessOrRuffleStyle(text) || isSleevedDressStyle(text);
}
function isStyleRecommendationQuestion(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase();
  if(s.includes('ผ้าแบบไหน') || s.includes('เนื้อผ้าแบบไหน')) return false;
  if((s.includes('กระโจม') || s.includes('กะโจม')) && s.includes('แบบไหน') && !s.includes('ชอบ') && !s.includes('สบายกว่า')) return false;
  const phrases = [
    'ชอบใส่แบบไหน','แม่ค้าชอบ','แนะนำแบบไหน','แนะนำชุดไหน','แนะนำรุ่นไหน',
    'แบบไหนสบาย','แบบไหนใส่สบาย','แบบไหนสวย','แบบไหนดี','แบบไหนน่าใส่',
    'ชุดไหนสบาย','ชุดไหนใส่สบาย','ชุดไหนสวย','ชุดไหนดี',
    'อันไหนสบาย','อันไหนใส่สบาย','อันไหนสวย','อันไหนดี',
    'รุ่นไหนสบาย','รุ่นไหนใส่สบาย','รุ่นไหนสวย','รุ่นไหนดี',
    'ใส่แบบไหนดี','ใส่แบบไหนสบาย','สบายกว่า'
  ];
  return phrases.some(function(p){ return s.includes(p); });
}
function isReturnedOrRejectedParcelNotice(text){
  if(!text) return false;
  const s = normalizeText(text).replace(/ไดั/g, 'ได้').toLowerCase().trim();
  if(!s) return false;
  // ห้ามชนกับคำถามก่อนซื้อ (เช่น ใส่ไม่ได้คืนได้ไหม / ตีกลับได้ไหม) หรือคำขอคืนเงิน หรือการสั่งซื้อใหม่
  if(/[?？]/.test(s) || /(?:ได้ไหม|ได้มั้ย|ได้มัย|คืนได้ไหม|คืนได้มั้ย|เปลี่ยนได้ไหม|เปลี่ยนได้มั้ย|ตีกลับได้ไหม|ตีกลับได้มั้ย|ไหม|มั้ย|มัย|ป่าว|เปล่า|หรือเปล่า|รึเปล่า)/.test(s)) return false;
  if(s.includes('คืนเงิน')) return false;
  if(s.includes('ไม่ตีกลับ')) return false;
  if(extractCodes(text).length > 0 || isAddMore(text) || s.includes('สั่งใหม่') || s.includes('สั่งซื้อใหม่')) return false;
  const strongPhrases = [
    'ส่งคืนจ้า','ส่งคืนค่ะ','ส่งคืนคะ','ส่งคืนครับ','ส่งคืนนะ','ส่งคืนแล้ว','ส่งคืนไปแล้ว','ส่งคืนขนส่ง','ส่งคืนคนส่ง','ส่งคืนถ้า','ส่งคืนไม่',
    'ตีกลับแล้ว','ตีกลับไปแล้ว','ตีกลับจ้า','ตีกลับค่ะ','ตีกลับคะ','ตีกลับครับ','ตีกลับนะ','ขอตีกลับ',
    'คนส่งเก็บ','ขนส่งเก็บ','คนส่งเอาไป','ขนส่งเอาไป','คนส่งเอากลับ','ขนส่งเอากลับ','ขนส่งรับกลับ','คนส่งรับกลับ',
    'คืนคนส่ง','คืนขนส่ง','คืนพนักงาน','ให้ขนส่งเอากลับ','ให้คนส่งเอากลับ',
    'ไม่รับของจ้า','ไม่รับของค่ะ','ไม่รับของคะ','ไม่รับของครับ','ไม่รับของนะ','ไม่รับพัสดุ','ปฏิเสธรับ','ปฏิเสธการรับ'
  ];
  if(strongPhrases.some(function(p){ return s.includes(p); })) return true;
  if(/(?:ส่งคืน|ตีกลับ).{0,25}(?:ไม่รับ|ไม่เอา|ใส่ไม่ได้|ชุดสั้น|ไปแล้ว|แล้ว|คนส่ง|ขนส่ง|พนักงาน)/.test(s)) return true;
  if(/(?:ไม่รับ|ไม่เอา|ใส่ไม่ได้|ชุดสั้น).{0,25}(?:ส่งคืน|ตีกลับ)/.test(s)) return true;
  if(/(?:เก็บชุด|เก็บของ|เก็บพัสดุ|เอากลับ).{0,15}(?:ไปแล้ว|กลับไป|แล้ว)/.test(s)) return true;
  return false;
}
function isReceivedOrderFeedback(text){
  if(!text) return false;
  if(isReturnedOrRejectedParcelNotice(text)) return false;
  const s = normalizeText(text).replace(/ไดั|ใด้/g, 'ได้').replace(/เเล้ว/g, 'แล้ว').toLowerCase().trim();
  // กรองเฉพาะกรณี "ยังไม่ได้รับของ/สินค้า" หรือส่งคืน/ตีกลับ ไม่ไปบล็อกประโยคอย่าง "ของได้แล้วค่ะ แต่ยังไม่ได้เช็ค / ยังไม่ได้แกะ"
  const notReceivedPhrases = ['ยังไม่ได้รับ','ยังไม่ได้ของ','ยังไม่ได้สินค้า','ยังไม่ได้ชุด','ยังไม่ได้พัสดุ','ไม่ได้รับ','ไม่ครบ','ขาดไป','ส่งคืน','ตีกลับ'];
  if(notReceivedPhrases.some(function(w){ return s.includes(w); })) return false;
  if(isMissingItemComplaint(text) || isWrongOrDefectComplaint(text)) return false;
  if(extractCodes(text).length > 0 || extractQty(text) || isAddMore(text)) return false;
  const receivedWords = [
    'ได้รับสินค้าแล้ว','ได้รับของแล้ว','ได้ของแล้ว','ของได้แล้ว','ได้รับพัสดุแล้ว','รับสินค้าแล้ว','รับของแล้ว',
    'ได้ชุดแล้ว','ได้รับชุดแล้ว','ได้รับชุดนอนแล้ว','ได้ชุดนอนแล้ว','รับชุดนอนแล้ว','ได้รับแล้ว',
    'ของถึงแล้ว','ของมาถึงแล้ว','ของมาส่งแล้ว','พัสดุถึงแล้ว',
    'รับของเรียบร้อย','ได้รับของเรียบร้อย','ได้ของเรียบร้อย','ได้รับเรียบร้อย','รับเรียบร้อย',
    'ถึงเรียบร้อย','ของถึงเรียบร้อย','ส่งถึงเรียบร้อย','ได้รับสินค้าเรียบร้อย','ได้รับชุดเรียบร้อย','ได้รับพัสดุเรียบร้อย',
    'ได้รับแล้วครบ','ถึงแล้วครบ','ครบตามจำนวน','ครบตามที่สั่ง'
  ];
  if(receivedWords.some(function(w){ return s.includes(w); })) return true;
  // รองรับลูกค้าพิมพ์สั้นๆ ว่า "ได้แล้วจ้าขอบคุณมากเร็วทันใจดีมากๆ" / "ได้แล้วค่ะ" (ไม่ชนกับ "โอนได้แล้ว", "เลือกได้แล้ว", "ส่งได้แล้ว", "ได้แล้วไหม")
  if(!/[?？]|ไหม|มั้ย|มัย|หรือยัง|รึยัง/.test(s) && !hasAddressMarker(text) && extractPhones(text).length === 0 && !isTransfer(text) && !isCOD(text)){
    const verbBeforeGot = /(?:โอน|เลือก|ส่ง|ใส่|ติดต่อ|จำ|ดู|อ่าน|สั่ง|กด|จ่าย|หา|เข้า|เปิด|รับสาย|คุย|ทำ|เขียน|พิมพ์|ตอบ|แจ้ง|แก้|เปลี่ยน|เช็ค|เช็ก|ถาม|ซื้อ|ลด|พอ|ไม่|ยัง|บ่)\s*ได้แล้ว/;
    if(!verbBeforeGot.test(s) && /(?:^|[\s,!.]|มาก|ไว|เร็ว|ดี)ได้แล้ว(?:จ้า|จ้ะ|จ๊ะ|ค่ะ|คะ|ครับ|คับ|ค่า|นะ|เด้อ|เลย|ขอบคุณ|เร็ว|ไว|สวย|ครบ|เรียบร้อย|\s|$)/.test(s)){
      return true;
    }
  }
  return false;
}
function isAlreadyTransferredNotice(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase();
  if(/[?？]/.test(s) || /(?:ได้ไหม|ได้มั้ย|ได้มัย|มีโอน|ขอเลข|เลขบัญชี|เลขบช)/.test(s)) return false;
  const pastWords = ['โอนไปแล้ว','โอนไปเเล้ว','โอนแล้ว','โอนเเล้ว','โอนให้แล้ว','โอนให้เเล้ว','โอนให้ขนส่ง','โอนให้พนักงาน','โอนจ่ายแล้ว','โอนเรียบร้อย','โอนเงินแล้ว','โอนเงินเเล้ว','โอนเงินไปแล้ว','โอนเงินเรียบร้อย'];
  return pastWords.some(function(w){ return s.includes(w); });
}
function getReceivedOrderReply(text){
  if(!text) return RECEIVED_THANK_YOU_REPLY;
  const s = normalizeText(text).toLowerCase();
  // ลบคำชมที่เป็นรูปปฏิเสธออกก่อน เพื่อไม่ให้คำชมอย่าง "ผ้าไม่บาง ไม่หด" ไปเข้าเคสติชม
  const sClean = s.replace(/ผ้าไม่บาง|ไม่บาง|ไม่หด|ไม่ย้วย|ไม่ซีด|ไม่แคบ|ไม่เล็ก|ไม่สั้น|ไม่คับ|สีไม่ตก|ไม่ตกสี/g, ' ');
  const mildCritWords = [
    'ผ้าบาง','ค่อนข้างบาง','บางไป','บางลง','บางกว่า','บางมาก','บางเกิน','ไม่ค่อยหนา','ผ้าไม่หนา',
    'สีอ่อนกว่า','อ่อนกว่า','สีเข้มกว่า','เข้มกว่า','สีซีด','สีไม่สด','ไม่ค่อยเหมือนรูป',
    'เล็กกว่า','เล็กลง','ตัวเล็ก','ใหญ่กว่า','สั้นกว่า','สั้นลง','แคบกว่า','แคบไป','คับไป','หลวมไป',
    'หด','ย้วย','ไม่เหมือนรอบ','ไม่เหมือนครั้ง','ปรับปรุง','ติชม'
  ];
  const hasMildCrit = mildCritWords.some(function(w){ return sClean.includes(w); });
  if(!hasMildCrit) return RECEIVED_THANK_YOU_REPLY;
  const repeatWords = ['เคยสั่ง','รอบแรก','รอบก่อน','ครั้งก่อน','รอบที่แล้ว','ครั้งที่แล้ว','สั่งประจำ','สั่งซ้ำ','ลูกค้าเก่า','รอบนี้'];
  if(repeatWords.some(function(w){ return s.includes(w); })){
    return RECEIVED_REPEAT_FEEDBACK_REPLY;
  }
  return RECEIVED_FEEDBACK_REPLY;
}
function extractCustomerMentionedTotal(text){
  if(!text) return null;
  let s = normalizeText(text);
  // ตัดเบอร์โทร 10 หลัก, รหัสสินค้า, จำนวนชุด, รอบอก/ไซส์ ออกก่อน เพื่อไม่ให้สับสนกับราคารวม
  s = s.replace(/0\d{2}[-\s]?\d{3}[-\s]?\d{4}/g, ' ');
  s = s.replace(/(?:^|[\s,，、/+=(])(?:A|B|D|\u0E14)\s*\.?\s*0*\d{1,3}/gi, ' ');
  s = s.replace(/\d+\s*(?:ชุด|ตัว|นิ้ว|กิโล|กก|โล|วัน)/g, ' ');
  s = s.replace(/(?:อก|รอบอก|หน้าอก|เอว|สะโพก|ยาว|ความยาว|น้ำหนัก|นน\.?)\s*\d+(?:\s*-\s*\d+)?/gi, ' ');
  const mLabel = s.match(/(?:รวมราคา|รวมยอด|ยอดรวม|รวมเป็น|ราคา|ยอด|ทั้งหมด)\s*[:：=]?\s*(\d{3,5})(?:\s*(?:บาท|\.-))?/);
  if(mLabel){
    const v = parseInt(mLabel[1], 10);
    if(v >= 100 && v <= 50000 && v !== 189 && v !== 239) return v;
  }
  const mBaht = s.match(/(?:^|[\s=])(\d{3,5})\s*(?:บาท|\.-)/);
  if(mBaht){
    const v = parseInt(mBaht[1], 10);
    if(v >= 100 && v <= 50000 && v !== 189 && v !== 239) return v;
  }
  return null;
}
function isStandaloneNameInput(text){
  if(!text) return false;
  if(extractPhones(text).length > 0 || getPhoneLengthIssue(text) !== null) return false;
  if(hasAddressMarker(text)) return false;
  if(extractCodes(text).length > 0 || extractQty(text) || extractColors(text).length > 0) return false;
  if(isCOD(text) || isTransfer(text)) return false;
  if(isTrackingQuestion(text) || isMissingItemComplaint(text) || isWrongOrDefectComplaint(text) || isNeedsAdminDirect(text)) return false;
  if(isFabricQuestion(text) || isSizeQuestion(text) || isReviewOrTruePicQuestion(text) || isPriceOrDetailQuestion(text) || isCanOpenParcelQuestion(text) || isNotFitReturnQuestion(text) || isShopLocationQuestion(text) || isDeliveryDaysQuestion(text) || isShipDateQuestion(text) || isStockAvailabilityQuestion(text) || isStyleRecommendationQuestion(text) || isReceivedOrderFeedback(text) || isWantImagesRepeat(text)) return false;
  const raw = normalizeText(text).trim();
  if(!raw || raw.length < 2 || raw.length > 65) return false;
  if(/\d/.test(raw) || /[?!？]/.test(raw)) return false;
  const lines = raw.split(/\n+/).map(function(x){
    return cleanName(x).replace(/\s*(?:นะคะ|นะค่ะ|นะครับ|ค่ะ|คะ|ครับ|คับ|จ้า|จ้ะ|ค่า)$/g, '').trim();
  }).filter(Boolean);
  if(lines.length === 0 || lines.length > 2) return false;
  const joinedLow = lines.join(' ').toLowerCase();
  const exactNonNames = ['ใช่','ไม่','ได้','ตกลง','เอา','รับ','สั่ง','ขอ','ถาม','ส่ง','โอน','ฟรี','แพง','ลด','โปร','ผ้า','สี','ลาย','ชุด','ตัว','รอ','โอเค','ok','ค่ะ','คะ','ครับ','คับ','จ้า','จ้ะ','ค่า','ขอบคุณ'];
  if(exactNonNames.includes(joinedLow)) return false;
  const substrNonNames = ['ไหม','มั้ย','มัย','เหรอ','หรอ','หรา','รึ','หรือ','ป่าว','เปล่า','ไม่ได้','ไม่ใด้','ไม่ได','ทำให้','ทำได้','เท่าไร','เท่าไหร่','อะไร','ไหน','ยังไง','ยังงัย','ทำไม','เมื่อไร','เมื่อไหร่','มะไร','ยกเลิก','ไม่เอา','ไม่รับ','ไม่สะดวก','ไม่เป็นไร','ไม่เปนไร','ไม่รู้','ไม่ทราบ','ขอโทษ','เดี๋ยว','แป๊บ','แปป','ขอบคุณ','ราคา','ลดให้','ลดได้','ลดหน่อย','แพง','ส่งฟรี','โปรโมชั่น','โปรเก่า','โปรนี้','โปรเดิม','กี่บาท','กี่ชุด','กี่ตัว','จริงหรอ','จิงหรอ','จริงเหรอ','เลือกสี','เลือกลาย','เปลี่ยนเป็น','ขอแก้','เคลม','ของขาด','ส่งผิด','ตำหนิ','โอนเงิน','ปลายทาง','เลขบัญชี','สลิป','พัสดุ','ขนส่ง','กระโจม','กะโจม','เดรส','แขนระบาย','แขนสั้น','แขนกุด','มีแขน','ไม่มีแขน'];
  if(substrNonNames.some(function(w){ return joinedLow.includes(w); })) return false;
  return lines.every(function(cleaned){
    return cleaned.length >= 2 && cleaned.length <= 45 && !isNonNameOrderLine(cleaned) && /^[\u0E00-\u0E7Fa-zA-Z\s.\-]+$/.test(cleaned);
  });
}
function mergeCustomerName(existingName, incomingText){
  const parts = String(incomingText || '').split(/\n+/).map(function(x){
    return cleanName(x).replace(/\s*(?:นะคะ|นะค่ะ|นะครับ|ค่ะ|คะ|ครับ|คับ|จ้า|จ้ะ|ค่า)$/g, '').trim();
  }).filter(Boolean);
  const incomingFull = parts.join(' ').replace(/\s+/g, ' ').trim();
  const prev = cleanName(existingName || '');
  if(!incomingFull) return prev;
  if(!prev) return incomingFull;
  if(prev === incomingFull) return prev;
  if(incomingFull.includes(prev)) return incomingFull;
  if(prev.includes(incomingFull)) return prev;
  const prevTokens = prev.split(/\s+/).filter(Boolean);
  const inTokens = incomingFull.split(/\s+/).filter(Boolean);
  // ถ้าของเดิมมีแค่ชื่อเดี่ยว (1 คำ) แล้วลูกค้าส่งนามสกุลตามมา (1 คำ) -> ต่อเป็นชื่อ-นามสกุล
  if(prevTokens.length === 1 && inTokens.length === 1){
    return prev + ' ' + incomingFull;
  }
  return incomingFull;
}
function isBargainOrWholesaleQuestion(text){
  if(!text) return null;
  const s = normalizeText(text).toLowerCase();
  if(s.includes('ยกกระสอบ') || (s.includes('400') && s.includes('ราคาเดียวกัน'))) return 'sack';
  if(s.includes('ราคาส่ง') || s.includes('ขายส่ง')) return 'wholesale';
  if(s.includes('ขอลดราคา') || s.includes('ลดราคาได้') || s.includes('ลดได้แ่าว') || s.includes('ลดได้ป่าว') || s.includes('ลดได้ไหม') || s.includes('ลดได้มั้ย') || /ตัวละ\s*50|ชุดล[ะ่]\s*50|ขอ\s*60|ขอ\s*50/.test(s)) return 'bargain';
  return null;
}
function hasOldPromo239Mention(text){
  if(!text) return false;
  let s = normalizeText(String(text)).toLowerCase();
  // ออกทันทีถ้าไม่มีเลข 239 (เร็วและกันลูปซ้อนกับ extractQty / isReceivedOrderFeedback)
  if(!s.includes('239')) return false;
  if(hasAddressMarker(text)) return false;
  if(isAlreadyTransferredNotice(text)) return false;
  if(/(?:ได้รับสินค้าแล้ว|ได้รับของแล้ว|ได้ของแล้ว|ของได้แล้ว|ได้รับพัสดุแล้ว|ได้รับแล้ว)/.test(s)) return false;
  // ตัดเบอร์โทร 10 หลักและบ้านเลขที่แบบมีทับออกก่อน เพื่อไม่ให้จับเลข 239 ในเบอร์โทรหรือบ้านเลขที่ผิดพลาด
  s = s.replace(/0\d{2}[-\s]?\d{3}[-\s]?\d{4}/g, ' ');
  s = s.replace(/\b239\/\d+/g, ' ');
  return /(?:^|[^\dA-Za-z\u0E14])239(?=$|[^\d])/.test(s);
}
function isOldPromo189Question(text, lastTopic, history){
  if(!text) return null;
  const s = normalizeText(text).toLowerCase();
  const hasCodes = extractCodes(text).length > 0;
  const hasFourOrMoreQty = /(?:[4-9]|\d{2,})\s*(?:ชุด|ตัว)/.test(s);
  const asksThreeFree = !hasCodes && !hasFourOrMoreQty && /(?:^|[^\dA-Za-z\u0E14])(?:3\s*(?:ชุด|ตัว)|สาม\s*(?:ชุด|ตัว))/.test(s) && s.includes('ส่งฟรี');
  if(s.includes('189') || asksThreeFree) return 'expired';
  if(hasOldPromo239Mention(text)) return 'expired_239';
  const asksWhenAgain = ['จะมีอีกมะไร','จะมีอีกเมื่อไร','จะมีอีกเมื่อไหร่','จะมีอีกไหม','จะมีอีกมั้ย','จะมีอีกมัย','มาอีกมะไร','มาอีกเมื่อไร','มาอีกเมื่อไหร่','จัดอีกเมื่อไร','จัดอีกเมื่อไหร่','มีอีกมะไร','มีอีกเมื่อไร','มีอีกเมื่อไหร่','เปิดโปรอีก','มีโปรอีก'].some(function(w){ return s.includes(w); });
  const recentHadOldPromo = lastTopic === 'old_promo_189' || lastTopic === 'old_promo_239' || (Array.isArray(history) && history.slice(-4).some(function(h){
    if(!h || h.role !== 'model') return false;
    const t = String(h.text || '');
    return t.includes('โปรนั้นหมด') || t.includes('โปร 239.- หมด') || t.includes('ทำไม่ได้แล้วจ้า');
  }));
  if(asksWhenAgain && (recentHadOldPromo || s.includes('โปร') || !hasCodes)){
    return 'no_more';
  }
  if(recentHadOldPromo){
    if(s.includes('ถ้ามีโปรนี้') || s.includes('มีโปรนี้ทักมา')) return 'notify';
    if(s.includes('มีไหม') || s.includes('มีมั้ย') || s.includes('นึกว่าจะมี') || s.includes('โปรนี้')) return 'expired';
    const hasColors = extractColors(text).length > 0;
    const hasAddrPhone = hasAddressMarker(text) || extractPhones(text).length > 0;
    if(!hasCodes && !hasColors && !hasAddrPhone){
      const pushbackPhrases = [
        'ทำให้ไม่ได้','ทำไม่ได้','ไม่ได้รึ','ไม่ได้หรอ','ไม่ได้เหรอ','ไม่ได้หรา','ไม่ได้หรือ','ไม่ได้จิง','ไม่ได้จริง',
        'ไม่ได้แล้วหรอ','ไม่ได้แล้วเหรอ','ไม่ได้แล้วรึ','ไม่ได้แล้วหรือ',
        'ขอราคานี้','ขอราคาเดิม','เอาโปรนี้','เอาโปรเก่า','เอาโปรเดิม','ลดให้หน่อย','ลดหน่อย','ลดไม่ได้','ให้ไม่ได้',
        'เคยซื้อ','แพงจัง','แพงไป','แพงขึ้น','ขึ้นราคา','ทำไมขึ้น','รอบก่อนยัง','ครั้งก่อนยัง'
      ];
      if(pushbackPhrases.some(function(p){ return s.includes(p); })){
        return 'pushback';
      }
    }
  }
  return null;
}
function buildOldPromoPushbackBubbles(text, order, history){
  const s = normalizeText(text || '').toLowerCase();
  const histStr = Array.isArray(history) ? history.slice(-6).map(function(h){ return String((h && h.text) || ''); }).join(' ') : '';
  const is239 = (order && order.lastTopic === 'old_promo_239') || s.includes('239') || histStr.includes('239');
  const is189 = !is239 && ((order && order.lastTopic === 'old_promo_189') || s.includes('189') || histStr.includes('189'));
  const promoNum = is239 ? '239.-' : (is189 ? '189.-' : 'เก่า');
  // แบบที่ 3 (มีเหตุผลเรื่องต้นทุนผ้า): ลูกค้าบ่นแพง/ขึ้นราคา/อ้างเคยซื้อราคาเดิม/ขอลด
  const costReasonSignals = ['แพง','ขึ้นราคา','ทำไมขึ้น','เคยซื้อ','รอบก่อน','ครั้งก่อน','ครั้งที่แล้ว','เมื่อก่อน','ราคาเดิม','ลูกค้าเก่า','ลดหน่อย','ลดให้หน่อย','ลดอีก','ลดได้ไหม','ลดได้มั้ย'];
  if(costReasonSignals.some(function(w){ return s.includes(w); })){
    const priceLabel = (promoNum === 'เก่า') ? 'เดิม' : promoNum;
    return ['ขออภัยจริงๆ ค่าคุณพี่ ราคา ' + priceLabel + ' ทำไม่ได้แล้วจ้า ตอนนี้ต้นทุนผ้าขึ้นแล้ว 4 ชุด 276.- ส่งฟรี ก็พิเศษถูกที่สุดแล้วค่า รับ 4 ชุดเลยไหมจ้ะ🥰'];
  }
  const hasPickedItems = !!(order && ((order.codes && order.codes.length) || (order.colors && order.colors.length) || (order.dressColors && order.dressColors.length)));
  // แบบที่ 2 (แยก 2 ก้อน + ชวนเลือกสี): ลูกค้ายังไม่ระบุสี/รหัส
  if(!hasPickedItems){
    return [
      'ขออภัยจริงๆ ค่าคุณพี่ โปร ' + promoNum + ' ทำไม่ได้แล้วจ้า🥹',
      'ตอนนี้ 4 ชุด 276.- ส่งฟรี ราคานี้พิเศษถูกที่สุดแล้วค่า คุณพี่รับสีไหนดีจ้ะ😘'
    ];
  }
  // แบบที่ 1 (สั้น กระชับ ปิดการขาย 4 ชุด): ลูกค้าเลือกสี/รหัสไว้แล้ว
  return ['ขออภัยจริงๆ ค่าคุณพี่ โปร ' + promoNum + ' ทำไม่ได้แล้วจ้า🥹 4 ชุด 276.- ส่งฟรี ราคานี้พิเศษถูกที่สุดแล้วค่า รับ 4 ชุดนี้เลยไหมจ้ะ🥰'];
}
function isSilentAfterDone(text){
  if(!text) return false;
  const s = normalizeText(text).trim().toLowerCase().replace(/[.!?,\s]+$/g, '');
  if(!s) return true;
  // ข้อ 6, 9, 44, 102: หลังสรุปงานแล้วไม่ต้องตอบ
  const exactSilent = ['ไม่มี','ไม่มีค่ะ','ไม่มีคะ','ไม่มีจ้า','ไม่มีจ้ะ','ไม่มีจ๊ะ','ไม่มีแล้ว','ไม่มีแล้วค่ะ','ไม่มีแล้วจ้า','ไม่มีจ๊ะรอรับอย่างเดียว','ไม่มีจ้ารอรับอย่างเดียว','รอรับอย่างเดียว','รอรับจ้า','รอรับค่ะ','รอรับครับ','รอรับนะ','โอเค','โอเคค่ะ','โอเคคะ','โอเคจ้า','โอเคครับ','ok','เค','เคจ้า','ขอบคุณ','ขอบคุณค่ะ','ขอบคุณคะ','ขอบคุณจ้า','ขอบคุณครับ','รับทราบ','รับทราบค่ะ','สาธุ','สาธุค่ะ','สาธุจ้า','ค่ะ','คะ','ครับ','จ้า','จ้ะ','👍','👍🏻','👌','🙏','❤️','🥰','😘'];
  if(exactSilent.includes(s)) return true;
  if(/^[\u{1F300}-\u{1FAFF}\u2600-\u27BF\s]+$/u.test(s)) return true;
  if(s.includes('รอรับอย่างเดียว') || s.includes('ไม่มีจ๊ะรอรับ') || s.includes('ไม่มีจ้ารอรับ')) return true;
  return false;
}
function isCustomerDeclineOrder(text){
  if(!text) return false;
  if(extractCodes(text).length > 0 || extractQty(text) || extractColors(text).length > 0) return false;
  if(extractPhones(text).length > 0 || getPhoneLengthIssue(text) !== null || hasAddressMarker(text)) return false;
  if(isNotFitReturnQuestion(text) || isTrackingQuestion(text) || isMissingItemComplaint(text) || isWrongOrDefectComplaint(text) || isReceivedOrderFeedback(text)) return false;
  const s = normalizeText(text).trim().toLowerCase();
  if(!s) return false;
  // ยกเว้นคำปฏิเสธเฉพาะบางรายการ/บางสี/บางรุ่น หรือประโยคทั่วไปที่ไม่ได้ยกเลิกออเดอร์ทั้งหมด
  const itemSpecific = [
    'ไม่เอากระโจม','ไม่เอากะโจม','ไม่รับกระโจม','ไม่รับกะโจม',
    'ไม่เอาแขน','ไม่รับแขน','ไม่เอาสี','ไม่รับสี','ไม่เอาลาย','ไม่รับลาย',
    'ไม่เอาแบบ','ไม่รับแบบ','ไม่เอาตัวนี้','ไม่เอาชุดนี้','ไม่เอาอันนี้','ไม่เอาซ้ำ',
    'ไม่รับสาย','ไม่ได้รับ','ยังไม่ได้รับ','กลัวว่าไม่รับ','ไม่รับผิดชอบ','ไม่รับประกัน'
  ];
  if(itemSpecific.some(function(w){ return s.includes(w); })) return false;
  if(/[?？]/.test(s) || /(?:ไหม|มั้ย|มัย|ป่าว|เปล่า|หรือเปล่า|รึเปล่า|เท่าไหร่|เท่าไร|กี่บาท|กี่วัน)/.test(s)) return false;
  const declinePhrases = [
    'งั้นไม่รับ','ไม่รับแล้ว','ไม่รับละ','ไม่รับค่ะ','ไม่รับคะ','ไม่รับครับ','ไม่รับคับ','ไม่รับจ้า','ไม่รับจ้ะ','ไม่รับค่า','ไม่รับนะ','ยังไม่รับ',
    'งั้นไม่เอา','ไม่เอาแล้ว','ไม่เอาละ','ไม่เอาค่ะ','ไม่เอาคะ','ไม่เอาครับ','ไม่เอาคับ','ไม่เอาจ้า','ไม่เอาจ้ะ','ไม่เอาค่า','ไม่เอานะ','ยังไม่เอา',
    'งั้นไม่สั่ง','ไม่สั่งแล้ว','ไม่สั่งละ','ไม่สั่งค่ะ','ไม่สั่งคะ','ไม่สั่งครับ','ไม่สั่งจ้า','ไม่สั่งนะ','ยังไม่สั่ง',
    'งั้นไม่ซื้อ','ไม่ซื้อแล้ว','ไม่ซื้อละ','ไม่ซื้อค่ะ','ไม่ซื้อคะ','ไม่ซื้อครับ','ไม่ซื้อจ้า','ไม่ซื้อนะ','ยังไม่ซื้อ',
    'ขอผ่าน','ผ่านก่อน','ขอผ่านก่อน','งั้นผ่าน','ไม่สะดวกสั่ง','ไม่สะดวกรับ','ไม่สะดวกเอา','ไว้โอกาสหน้า','ไว้คราวหน้า','ไว้รอบหน้า'
  ];
  if(declinePhrases.some(function(p){ return s.includes(p); })) return true;
  if(['ไม่รับ','ไม่เอา','ไม่สั่ง','ไม่ซื้อ','ผ่าน','ยกเลิก'].includes(s)) return true;
  return false;
}
function isAiFarewellOrDeclineReply(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase();
  const farewells = [
    'ไว้โอกาสหน้า','เชิญใหม่','ขอบคุณที่แวะมา','ขอบคุณที่สนใจ','ไม่เป็นไรจ้า','ไม่เป็นไรค่า','ไม่เป็นไรนะจ้ะ',
    'ไว้พร้อมเมื่อไหร่','ไว้พร้อมเมื่อไร','ไว้ค่อยสั่ง','ไว้คราวหน้า','ไว้รอบหน้า','ยินดีให้บริการเสมอ'
  ];
  return farewells.some(function(w){ return s.includes(w); });
}
function isExplicitNewOrderAfterDone(text){
  if(!text) return false;
  if(extractCodes(text).length > 0) return true;
  if(isAddMore(text)) return true;
  const s = normalizeText(text).trim().toLowerCase();
  if(s.includes('สั่งใหม่') || s.includes('สั่งรอบใหม่') || s.includes('สั่งอีก') || s.includes('เอาอีก') || s.includes('ส่งพร้อมกัน')) return true;
  // ต้องขึ้นต้นด้วยคำสั่งซื้อชัดเจน (ไม่นับประโยคบอกเล่าอย่าง "ถ้าสินค้าตรงปก... ทั้งหมด 8 ชุด")
  if(/^(?:รับ|เอา|สั่ง|ขอ)\s*(?:\d+|หนึ่ง|สอง|สาม|สี่|ห้า|หก|เจ็ด|แปด|เก้า|สิบ)\s*(?:ชุด|ชุค|ชด|ตัว|ต้ว|ตั้ว)/.test(s)) return true;
  return false;
}
function hasPostDoneActionOrQuestion(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase();
  if(/[?？]/.test(s)) return true;
  if(s.includes('ยกเลิก') || s.includes('เปลี่ยนเป็น') || s.includes('แก้เป็น') || s.includes('แก้ที่อยู่') || s.includes('แก้เบอร์') || s.includes('เปลี่ยนเบอร์') || s.includes('เปลี่ยนที่อยู่')) return true;
  if(isExplicitNewOrderAfterDone(text)) return true;
  if(isMissingItemComplaint(text) || isWrongOrDefectComplaint(text) || isReceivedOrderFeedback(text) || isNeedsAdminDirect(text)) return true;
  if(isTrackingQuestion(text) || isTrackingQuestion(s.replace(/\s+/g, '')) || isDeliveryDaysQuestion(text) || isShipDateQuestion(text) || isNotHomeQuestion(text)) return true;
  const qWords = ['ไหม','มั้ย','มัย','ป่าว','เปล่า','หรือเปล่า','รึเปล่า','กี่วัน','วันไหน','เมื่อไหร่','เมื่อไร','เท่าไหร่','เท่าไร','ยังไง','ยังงัย','ทำไม','อะไร','ไหน','ขอดู','ขอรูป','ส่งรูป','ขนส่งอะไร'];
  if(qWords.some(function(w){ return s.includes(w); })) return true;
  return false;
}
function isClearPostDoneStatement(text){
  if(!text) return false;
  if(hasPostDoneActionOrQuestion(text)) return false;
  if(isSilentAfterDone(text)) return true;
  const s = normalizeText(text).trim().toLowerCase();
  const stmtPatterns = [
    'ไม่ต้องกลัว','ไม่ตีกลับ','รับแน่นอน','รับของแน่นอน','รับอยู่แล้ว','ไม่เบี้ยว','ไม่เท','เดี๋ยวรอรับ','จะรอรับ','รอรับของ','รอรับสินค้า','รอรับนะ','รอรับค่ะ','รอรับจ้า',
    'ถ้าสินค้าตรงปก','ถ้าของตรงปก','ถ้าตรงปก','ขอให้ตรงปก','ตรงปกก็รับ','โอเคเลย','ไว้จะอุดหนุน','อุดหนุนใหม่','บอกคนทางบ้าน','ฝากคนที่บ้าน'
  ];
  if(stmtPatterns.some(function(p){ return s.includes(p); })) return true;
  return false;
}
async function isPostDoneStatementWithGemini(text){
  if(!GEMINI_API_KEY || !text) return false;
  try{
    const prompt = 'ลูกค้าเพิ่งสั่งซื้อชุดนอนและสรุปออเดอร์เรียบร้อยแล้ว จากนั้นพิมพ์ข้อความนี้เข้ามา ให้จำแนกว่าเป็น "ประโยคบอกเล่าทั่วไปที่ไม่ต้องการคำตอบ" (เช่น แสดงความมั่นใจว่าจะรับของ บอกว่ารอรับ ทวนจำนวนเอง ชวนคุยสั้นๆ) หรือ "ต้องการคำตอบ/การดำเนินการจากร้าน" (เช่น ถามคำถาม สั่งเพิ่ม แก้ไขออเดอร์ ตามพัสดุ แจ้งปัญหา) ตอบเพียง 1 คำเท่านั้น: SILENT หรือ REPLY ห้ามมีคำอื่น\n'
      + 'ข้อความลูกค้า: "' + String(text).replace(/"/g, '').slice(0, 300) + '"';
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': GEMINI_API_KEY },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0, maxOutputTokens: 10 } })
    });
    const data = await res.json();
    const txt = data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts && data.candidates[0].content.parts[0] ? data.candidates[0].content.parts[0].text : '';
    const v = String(txt || '').trim().toUpperCase();
    console.log('[POST-DONE-AI] verdict=' + v + ' text=' + String(text).slice(0, 80).replace(/\n/g, ' '));
    return v.includes('SILENT');
  } catch(e){
    console.log('[POST-DONE-AI] fail', e.message);
    return false;
  }
}
function isStickerOrEmojiOnly(text){
  if(!text) return false;
  const s = String(text).trim();
  if(!s) return true;
  return /^[👍👎👌🙏❤️💕🥰😘😊😍✨✅🙌👏💐🌸🌼🌺🌻🌹\u{1F300}-\u{1FAFF}\u2600-\u27BF\s]+$/u.test(s);
}
function isWantImagesRepeat(text){
  if(!text) return false;
  if(isShowSelectedPhotosQuestion(text)) return false;
  if(isTrackingQuestion(text) || isMissingItemComplaint(text) || isWrongOrDefectComplaint(text) || isReceivedOrderFeedback(text) || isReturnedOrRejectedParcelNotice(text)) return false;
  if(extractCodes(text).length > 0 || extractPhones(text).length > 0 || hasAddressMarker(text)) return false;
  const s = normalizeText(text).trim().toLowerCase();
  const exact = ['สวัสดี','hi','hello','สนใจ','สนใจคะ','สนใจค่ะ','สนใจครับ','สนใจจ้า','ดูหน่อย','มีอะไรบ้าง','ขอดูหน่อย','สวัสดีค่ะ','สวัสดีครับ','สวัสดีคะ','ทัก','.','..','...'];
  if(exact.includes(s)) return true;
  const phrases = [
    'ขอดูรูป','ขอดุรุป','ขอดุรูป','ขอดูรุป','ดูสินค้า','ขอดูสินค้า','ดูชุด','ส่งสีแขนระบาย',
    'มีสีอะไรบ้าง','มีสีไหนบ้าง','มีสีไรบ้าง','มีกี่สี','มีกีสี','มีกี่ลาย','มีกีลาย','มีลายอะไรบ้าง','มีลายไหนบ้าง','มีแบบไหนบ้าง',
    'มี 3 สีเอง','มี3สีเอง','ส่งรูปมาดู','ส่งรุปมาดู','ส่งรูปให้ดู','ส่งรุปให้ดู',
    'ส่งมาให้ดู','ส่งให้ดู','ส่งสีมาให้ดู','ส่งสีให้ดู','ส่งลายมาให้ดู','ส่งลายให้ดู','ส่งแบบมาดู','ส่งแบบให้ดู',
    'ขอดูสีทั้งหมด','ขอดูลาย','ขอดูแบบ'
  ];
  return phrases.some(function(p){ return s.includes(p); });
}
function isShowSelectedPhotosQuestion(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase();
  const phrases = ['ที่เลือกมาให้ดู','ตัวที่เลือก','ส่งรูปที่เลือก','ขอดูตัวที่เลือก','สังที่เลือกมาให้ดู','สั่งมาให้ดูหน่อยตัวที่เลือก','เอาที่เลือกมาดู'];
  return phrases.some(function(p){ return s.includes(p); });
}
function isRemote(address){
  if(!address) return false;
  if(address.includes('ภูเก็ต') || address.includes('เกาะ') || address.includes('สมุย') || address.includes('พะงัน')) return true;
  for(const d of REMOTE_DISTRICTS){ if(address.includes(d)) return true; }
  return false;
}
function calcTotal(qty, remote, krajomQty){
  const totalQty = Number(qty || 0);
  const kQty = Math.min(totalQty, Math.max(0, Number(krajomQty || 0)));
  const normalQty = Math.max(0, totalQty - kQty);
  const base = normalQty * 69 + kQty * 60;
  const shipping = totalQty >= 4 ? 0 : (totalQty > 0 ? 50 : 0);
  const remoteFee = remote ? 50 : 0;
  return { base: base, shipping: shipping, remoteFee: remoteFee, total: base + shipping + remoteFee, krajomQty: kQty, normalQty: normalQty };
}
function calcOrderTotal(order, remoteOverride){
  const qty = Number((order && order.qty) || 0);
  const kQty = Number((order && order.krajomQty) || 0);
  const rem = (typeof remoteOverride === 'boolean') ? remoteOverride : !!(order && order.remote);
  return calcTotal(qty, rem, kQty);
}
function productNameFromCodes(codes){
  if(!codes || !codes.length) return 'ชุดนอนแขนระบาย';
  let hasAB = false;
  let hasD = false;
  for(const c of codes){ const n = normalizeCode(c); if(n[0]==='A' || n[0]==='B') hasAB = true; if(n[0]==='ด') hasD = true; }
  if(hasAB && hasD) return 'ชุดนอนแขนระบาย + ชุดเดรสคอกลม';
  if(hasD) return 'ชุดเดรสคอกลม';
  return 'ชุดนอนแขนระบาย';
}
function formatOrderSummary(order){
  const prod = formatCodesByProduct(order.codes, order.colors, order);
  const total = order.total || calcOrderTotal(order).total || 0;
  const fbNameClean = String((order && order.fbName) || '').replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
  const rawNameClean = cleanName(order.name);
  const _cleanName = (!rawNameClean || isUseFacebookNamePhrase(rawNameClean)) ? (fbNameClean || rawNameClean) : rawNameClean;
  const _cleanAddr = stripNameFromAddress(_cleanName, order.address);
  const fbPrefix = fbNameClean ? (fbNameClean + ' ') : '';
  const backupPrefix = order.phone2 ? ('เบอร์โทรสำรอง  ' + order.phone2 + ' ') : '';
  if(order.payment === 'transfer'){
    return _cleanName + '\n' + (order.phone||'') + '\n' + _cleanAddr + '\n\n***' + fbPrefix + backupPrefix + prod + ' รวม ' + order.qty + ' ชุด โอนเเล้ว' + '\nEnd';
  }
  return _cleanName + '\nCod ' + total + '\n' + (order.phone||'') + '\n' + _cleanAddr + '\n\n***' + fbPrefix + backupPrefix + prod + ' รวม ' + order.qty + ' ชุด=' + total + '.-ปท' + '\nEnd';
}
async function getState(senderId){
  const sid = String(senderId || '');
  const cached = STATE_MEM_CACHE.get(sid);
  if(cached && (Date.now() - cached.at < STATE_CACHE_TTL_MS)){
    return cloneStateObj(cached.state);
  }
  try{
    const data = await redis.get('chat:' + sid);
    let result = { history: [], order: { qty: 0, codes: [], stage: 'idle' } };
    if(data){
      if(Array.isArray(data)){
        result = { history: data, order: { qty: 0, codes: [], stage: 'idle' } };
      } else {
        let parsed = data;
        if(typeof data === 'string'){
          try{ parsed = JSON.parse(data); } catch(e){ parsed = null; }
        }
        if(parsed){
          if(Array.isArray(parsed)) result = { history: parsed, order: { qty: 0, codes: [], stage: 'idle' } };
          else result = { history: parsed.history || [], order: parsed.order || { qty: 0, codes: [], stage: 'idle' } };
        }
      }
    }
    setBoundedMap(STATE_MEM_CACHE, sid, { state: cloneStateObj(result), at: Date.now() });
    return result;
  } catch(e){
    console.log('redis get error', e.message);
    return { history: [], order: { qty: 0, codes: [], stage: 'idle' } };
  }
}
const PHONE_CONFIRM_DEADLINES = new Map();
const PHONE_CONFIRM_TIMERS = new Map();

function isAdminPhoneConfirmedEcho(text){
  if(!text) return false;
  const s = normalizeText(text).trim();
  return s === 'ยืนยันแล้ว' || s === 'ยืนยันเเล้ว' || /^ยืนยัน(?:เบอร์)?(?:แล้ว|เเล้ว)\s*[ค่ะคะครับจ้าจ้ะค่า🙏✅]*$/.test(s);
}
function isAdminMissedCallAskBackupEcho(text){
  if(!text) return false;
  const s = normalizeText(text).replace(/\s+/g, ' ').trim();
  if(s.includes('โทรไป') && s.includes('ไม่รับ') && (s.includes('เบอร์โทรสำรอง') || s.includes('เบอร์สำรอง'))) return true;
  if(s.includes('ขอเบอร์โทรสำรองหน่อย') || s.includes('ขอเบอร์สำรองหน่อย')) return true;
  return false;
}
function clearPhoneConfirmTimer(senderId){
  const sid = String(senderId || '');
  if(PHONE_CONFIRM_TIMERS.has(sid)){
    clearTimeout(PHONE_CONFIRM_TIMERS.get(sid));
    PHONE_CONFIRM_TIMERS.delete(sid);
  }
}
function schedulePhoneConfirmTimer(senderId, askedAt){
  const sid = String(senderId || '');
  if(!sid || !askedAt) return;
  clearPhoneConfirmTimer(sid);
  const remaining = Math.max(1000, (askedAt + PHONE_CONFIRM_TIMEOUT_MS) - Date.now());
  // ป้องกัน Node setTimeout overflow (สูงสุด ~24.8 วัน)
  const delay = Math.min(remaining, 2147483000);
  PHONE_CONFIRM_TIMERS.set(sid, setTimeout(function(){
    PHONE_CONFIRM_TIMERS.delete(sid);
    finalizePendingPhoneConfirmIfDue(sid, askedAt);
  }, delay));
}
async function trackPendingPhoneConfirm(senderId, order){
  const sid = String(senderId || '');
  if(!sid || !order) return;
  // เฉพาะพื้นที่ห่างไกล: หากลูกค้าไม่ตอบรับเช็คเบอร์โทร ไม่ต้องนับเวลาและไม่ต้องสรุปงานอัตโนมัติ
  const isRemoteOrder = !!(order.remote || isRemote(order.address || ''));
  const waiting = (order.stage === 'await_phone_confirm' || order.stage === 'await_backup_phone_after_call') && !order.declined && !isRemoteOrder;
  if(waiting){
    if(!order.phoneConfirmAskedAt) order.phoneConfirmAskedAt = Date.now();
    const isNewOrChanged = PHONE_CONFIRM_DEADLINES.get(sid) !== order.phoneConfirmAskedAt;
    if(isNewOrChanged){
      PHONE_CONFIRM_DEADLINES.set(sid, order.phoneConfirmAskedAt);
      schedulePhoneConfirmTimer(sid, order.phoneConfirmAskedAt);
      try{ await redis.hset(PENDING_PHONE_CONFIRM_KEY, { [sid]: String(order.phoneConfirmAskedAt) }); } catch(e){ console.log('[PHONE-24H] hset err', e.message); }
    } else if(!PHONE_CONFIRM_TIMERS.has(sid)){
      schedulePhoneConfirmTimer(sid, order.phoneConfirmAskedAt);
    }
  } else {
    if(order.phoneConfirmAskedAt) order.phoneConfirmAskedAt = 0;
    if(PHONE_CONFIRM_DEADLINES.has(sid) || PHONE_CONFIRM_TIMERS.has(sid)){
      await removePendingPhoneConfirm(sid);
    }
  }
}
async function removePendingPhoneConfirm(senderId){
  const sid = String(senderId || '');
  if(!sid) return;
  clearPhoneConfirmTimer(sid);
  PHONE_CONFIRM_DEADLINES.delete(sid);
  try{ await redis.hdel(PENDING_PHONE_CONFIRM_KEY, sid); } catch(e){ console.log('[PHONE-24H] hdel err', e.message); }
}
async function finalizePendingPhoneConfirmIfDue(senderId, expectedAskedAt){
  const sid = String(senderId || '');
  if(!sid) return;
  if(chatBatchLock.has(sid) || chatBatchTimers.has(sid)){
    // ลูกค้ากำลังพิมพ์หรือระบบกำลังประมวลผลอยู่ รออีก 10 วินาทีแล้วค่อยเช็คใหม่
    clearPhoneConfirmTimer(sid);
    PHONE_CONFIRM_TIMERS.set(sid, setTimeout(function(){
      PHONE_CONFIRM_TIMERS.delete(sid);
      finalizePendingPhoneConfirmIfDue(sid, expectedAskedAt);
    }, 10 * 1000));
    return;
  }
  if(await isBotPaused(sid)) return;
  chatBatchLock.add(sid);
  try{
    const st = await getState(sid);
    const o = st.order || {};
    const isRemoteOrder = !!(o.remote || isRemote(o.address || ''));
    if(isRemoteOrder){
      console.log('[PHONE-24H] Skipped remote area order (no auto-finalize) customer=' + sid);
      await removePendingPhoneConfirm(sid);
      o.phoneConfirmAskedAt = 0;
      await saveState(sid, st, { silent: true });
      return;
    }
    const stillWaiting = (o.stage === 'await_phone_confirm' || o.stage === 'await_backup_phone_after_call') && !o.declined;
    if(!stillWaiting || !o.name || !o.phone || !o.address){
      await removePendingPhoneConfirm(sid);
      return;
    }
    const askedAt = Number(o.phoneConfirmAskedAt || expectedAskedAt || PHONE_CONFIRM_DEADLINES.get(sid) || 0);
    if(!askedAt || (Date.now() - askedAt < PHONE_CONFIRM_TIMEOUT_MS - 1000)){
      if(askedAt) schedulePhoneConfirmTimer(sid, askedAt);
      return;
    }
    await removePendingPhoneConfirm(sid);
    o.phoneConfirmAskedAt = 0;
    if(!o.payment) o.payment = o.slipVerified ? 'transfer' : 'cod';
    if(!o.qty) o.qty = (o.codes ? o.codes.length : 0) + (o.colors ? o.colors.length : 0) + (o.dressColors ? o.dressColors.length : 0) + (o.krajomQty || 0);
    if(!o.total && o.qty) o.total = calcOrderTotal(o).total;
    const waitLabel = PHONE_CONFIRM_TIMEOUT_MS >= 3600000 ? (Math.round(PHONE_CONFIRM_TIMEOUT_MS / 3600000) + ' ชม.') : (Math.round(PHONE_CONFIRM_TIMEOUT_MS / 60000) + ' นาที');
    console.log('[PHONE-24H] Timeout (' + waitLabel + ') reached -> auto finalizing order for customer=' + sid);
    await finalizeCompletedOrder(sid, st, '[ครบกำหนด ' + waitLabel + ' ไม่ตอบยืนยันเบอร์ - สรุปงานอัตโนมัติ]', o.pageId || LAST_PAGE_ID, o.isLineUpdate ? { force: true, prefix: o.isLineUpdate } : null);
    o.isLineUpdate = '';
    await saveState(sid, st);
  } catch(err){
    console.log('[PHONE-24H] finalize err customer=' + sid, err.message);
  } finally {
    chatBatchLock.delete(sid);
  }
}
async function scanExpiredPhoneConfirmations(){
  try{
    let mapObj = {};
    try{
      const raw = await redis.hgetall(PENDING_PHONE_CONFIRM_KEY);
      if(raw && typeof raw === 'object') mapObj = raw;
    } catch(e){ console.log('[PHONE-24H] hgetall err', e.message); }
    for(const [k, v] of PHONE_CONFIRM_DEADLINES.entries()){
      if(!mapObj[k]) mapObj[k] = String(v);
    }
    const now = Date.now();
    for(const sid of Object.keys(mapObj)){
      const askedAt = Number(mapObj[sid]) || 0;
      if(!askedAt){
        await removePendingPhoneConfirm(sid);
        continue;
      }
      PHONE_CONFIRM_DEADLINES.set(sid, askedAt);
      if(now - askedAt >= PHONE_CONFIRM_TIMEOUT_MS){
        await finalizePendingPhoneConfirmIfDue(sid, askedAt);
      } else if(!PHONE_CONFIRM_TIMERS.has(sid)){
        schedulePhoneConfirmTimer(sid, askedAt);
      }
    }
  } catch(e){
    console.log('[PHONE-24H] scan err', e.message);
  }
}
setTimeout(scanExpiredPhoneConfirmations, 15 * 1000);
setInterval(scanExpiredPhoneConfirmations, PHONE_CONFIRM_SCAN_MS);

async function saveState(senderId, state, opts){
  try{
    const sid = String(senderId || '');
    const silent = !!(opts && opts.silent);
    const lastHist = state.history && state.history.length ? state.history[state.history.length - 1] : null;
    if(!silent && lastHist && lastHist.role === 'model' && !state.order.declined && !String(lastHist.text || '').includes('ไม่ตอบ')){
      const minBotTime = (state.order.lastUserMsgAt || LAST_USER_MSG_AT.get(sid) || 0) + 1;
      const recordedBotTime = Math.max(Date.now(), LAST_BOT_REPLY_AT.get(sid) || 0, minBotTime);
      state.order.lastBotReplyAt = recordedBotTime;
      setBoundedMap(LAST_BOT_REPLY_AT, sid, recordedBotTime);
    }
    await trackPendingPhoneConfirm(sid, state.order);
    if(state.order && (PENDING_LINE_ORDERS.has(sid) || state.order.linePending) && (state.order.stage !== 'done' || state.order.declined || state.order.lineSent)){
      const hadPendingFlag = !!state.order.linePending;
      state.order.linePending = false;
      state.order.linePendingAt = 0;
      await removePendingLineOrder(sid, hadPendingFlag);
    }
    const compactState = { history: (state.history || []).slice(-14), order: state.order || { qty: 0, codes: [], stage: 'idle' } };
    const serialized = JSON.stringify(compactState);
    const prevCached = STATE_MEM_CACHE.get(sid);
    setBoundedMap(STATE_MEM_CACHE, sid, { state: cloneStateObj(compactState), json: serialized, at: Date.now() });
    if(prevCached && prevCached.json === serialized){
      return;
    }
    await redis.set('chat:' + sid, serialized, { ex: MEMORY_SECONDS });
  } catch(e){ console.log('redis save error', e.message); }
}
function appendHistoryMerged(history, role, text){
  const clean = String(text || '').trim().slice(0, 600);
  if(!clean) return;
  const last = history.length ? history[history.length - 1] : null;
  if(last && last.role === role){
    last.text = (String(last.text || '') + '\n' + clean).slice(-800);
  } else {
    history.push({ role: role, text: clean });
  }
}
function isAdminShiftPauseCommand(text){
  if(!text) return false;
  const s = normalizeText(String(text)).toLowerCase().trim();
  if(!s || s.length > 30) return false;
  return ['กะบ่าย','กะเช้า','กะดึก','กะเย็น'].some(function(w){ return s.includes(w); });
}
function isAdminNoFollowupHandover(text){
  if(!text) return false;
  const s = normalizeText(String(text)).toLowerCase().trim();
  if(!s) return false;
  const phrases = [
    'กะบ่าย','กะเช้า','กะดึก','กะเย็น',
    'รบกวนอย่าตอบกลับมา','อย่าตอบกลับมา','ไม่ต้องตอบกลับ',
    'ส่งต่อแอดมิน','แอดมินมาสรุป','แอดมินสรุปงาน'
  ];
  return phrases.some(function(p){ return s.includes(p); });
}
function isAdminAskSameAddress(text){
  if(!text) return false;
  const s = normalizeText(String(text)).toLowerCase();
  const phrases = [
    'ส่งที่เดิม','ที่เดิมไหม','ที่เดิมมั้ย','ที่เดิมมัย','ที่เดิมนะ',
    'ที่อยู่เดิมไหม','ที่อยู่เดิมมั้ย','ที่อยู่เดิมมัย','ที่อยู่เดิมนะ','ส่งที่อยู่เดิม','ใช้ที่อยู่เดิม','ตามที่อยู่เดิม',
    'ที่อยู่ตามนี้ไหม','ที่อยู่ตามนี้มั้ย','ที่อยู่นี้ไหม','ที่อยู่นี้มั้ย','ส่งตามนี้ไหม','ส่งตามนี้มั้ย',
    'ที่อยู่ถูกต้องไหม','ที่อยู่ถูกไหม','ส่งที่นี้ไหม','ส่งที่นี่ไหม'
  ];
  return phrases.some(function(p){ return s.includes(p); });
}
function extractOrderFromAdminSummary(text){
  if(!text) return null;
  const raw = normalizeText(String(text)).trim();
  if(!raw || raw.includes('ประชาอุทิศ 79') || raw.includes('020475444160')) return null;
  const hasStarLine = /(?:^|\n)\s*\*+\s*\S/.test(raw);
  const hasEnd = /(?:^|\n)\s*end\s*(?:$|\n)/i.test(raw);
  const hasCodAmt = /\bcod\s*(\d{2,5})(?!\d)/i.test(raw);
  const hasSummaryMetric = /รวม\s*\d+\s*(?:ชุด|ตัว)|=\s*\d{2,5}|\d{2,5}\s*\.-?\s*ปท|โอน(?:แล้ว|เเล้ว)/i.test(raw);
  if(!hasStarLine && !(hasCodAmt && hasSummaryMetric)) return null;
  if(!hasSummaryMetric && !hasCodAmt && !hasEnd) return null;

  const lines = raw.split('\n').map(function(ln){ return ln.trim(); }).filter(Boolean);
  const starLines = [];
  let inStar = false;
  for(const ln of lines){
    if(/^end$/i.test(ln)) break;
    if(/^\*/.test(ln)){
      inStar = true;
      starLines.push(ln.replace(/^\*+\s*/, ''));
    } else if(inStar){
      starLines.push(ln);
    }
  }
  const itemText = starLines.join(' ').trim() || raw;
  const codes = extractCodes(itemText, { keepDuplicates: true });
  const kInfo = extractKrajomOrder(itemText);
  const mQty = itemText.match(/รวม(?:ทั้งหมด|ทั้งสิ้น)?\s*(\d+)\s*(?:ชุด|ตัว)/);
  let qty = mQty ? parseInt(mQty[1], 10) : 0;
  const kQty = (kInfo.mentioned && !kInfo.remove && kInfo.qty > 0) ? kInfo.qty : 0;
  if(!qty) qty = codes.length + kQty;

  let total = 0;
  const mCod = raw.match(/\bcod\s*(\d{2,5})(?!\d)/i);
  if(mCod) total = parseInt(mCod[1], 10);
  if(!total){
    const mEq = itemText.match(/=\s*(\d{2,5})(?!\d)/);
    if(mEq) total = parseInt(mEq[1], 10);
  }
  if(!total){
    const mDash = itemText.match(/(\d{2,5})\s*\.-/);
    if(mDash) total = parseInt(mDash[1], 10);
  }

  let payment = '';
  const lowItem = itemText.toLowerCase();
  if((lowItem.includes('โอนแล้ว') || lowItem.includes('โอนเเล้ว')) && !mCod && !lowItem.includes('ปท')){
    payment = 'transfer';
  } else if(mCod || lowItem.includes('ปท') || lowItem.includes('ปลายทาง')){
    payment = 'cod';
  }

  let preferredType = '';
  if(isSleevedDressStyle(itemText) && !codes.length) preferredType = 'ชุดเดรสคอกลมแขนสั้น';
  else if(isSleevelessOrRuffleStyle(itemText) && !codes.length) preferredType = 'ชุดนอนแขนระบาย';

  const addrInfo = extractAddressFromAdminPaste(raw);
  const phones = extractPhones(raw);
  return {
    codes: codes,
    krajomQty: kQty,
    qty: qty,
    total: total,
    payment: payment,
    preferredType: preferredType,
    itemText: itemText,
    hasEnd: hasEnd,
    isClaim: raw.includes('เคลม'),
    name: (addrInfo && addrInfo.name) || '',
    phone: (addrInfo && addrInfo.phone) || phones[0] || '',
    phone2: (addrInfo && addrInfo.phone2) || phones[1] || '',
    address: (addrInfo && addrInfo.address) || ''
  };
}
function applyAdminSummaryToOrder(order, sumObj){
  if(!order || !sumObj) return false;
  if(sumObj.name && !isUseFacebookNamePhrase(sumObj.name)) order.name = sumObj.name;
  if(sumObj.phone) order.phone = sumObj.phone;
  if(sumObj.phone2) order.phone2 = sumObj.phone2;
  if(sumObj.address){
    order.address = sumObj.address;
    order.addressSpellChecked = false;
    order.remote = isRemote(sumObj.address);
  }
  if(sumObj.codes && sumObj.codes.length){
    order.codes = sumObj.codes.slice();
    order.colors = [];
    order.dressColors = [];
  }
  if(sumObj.krajomQty > 0){
    order.krajomQty = sumObj.krajomQty;
    if(!order.krajomNote) order.krajomNote = 'คละสีสวยๆ';
  }
  if(sumObj.preferredType) order.preferredType = sumObj.preferredType;
  if(sumObj.itemText) applyColorNotesToOrder(order, sumObj.itemText);
  if(sumObj.qty > 0) order.qty = sumObj.qty;
  if(sumObj.total > 0) order.total = sumObj.total;
  if(sumObj.payment) order.payment = sumObj.payment;
  if(sumObj.payment === 'transfer') order.slipVerified = true;
  return !!(order.qty > 0 || (order.codes && order.codes.length));
}
function extractAddressFromAdminPaste(text){
  if(!text) return null;
  const raw = normalizeText(String(text)).trim();
  if(!raw || raw.includes('ประชาอุทิศ 79') || raw.includes('020475444160')) return null;
  const phones = extractPhones(raw);
  if(!hasAddressMarker(raw) || (phones.length === 0 && raw.split('\n').length < 3)) return null;
  const keptLines = raw.split('\n').map(function(ln){ return ln.trim(); }).filter(function(ln){
    if(!ln) return false;
    if(/^\*/.test(ln)) return false;
    if(/^end$/i.test(ln)) return false;
    if(/^cod(?:[ \t]*\d+)?$/i.test(ln)) return false;
    if(isAdminAskSameAddress(ln)) return false;
    return true;
  });
  if(!keptLines.length) return null;
  const parsed = extractNameAndAddress(keptLines.join('\n'), '');
  if(!parsed || !parsed.address) return null;
  return {
    name: parsed.name || '',
    phone: phones[0] || '',
    phone2: phones[1] || '',
    address: parsed.address
  };
}
function syncOrderPassively(order, role, rawText){
  if(!order || !rawText) return;
  const text = String(rawText).trim();
  if(!text) return;

  if(role === 'model'){
    // แอดมินส่งเลขพัสดุ / ขนส่ง / ข้อความถามว่าขนส่งโทรหาไหม -> เก็บเลขพัสดุ + ปิดการซ้ำรีวิว 10 นาที + เข้าสู่โหมดรอคำตอบเรื่องขนส่งโทรหา
    const adminTrk = extractTrackingNumber(text);
    const adminCourier = detectCourierName(text);
    if(adminTrk){
      order.trackingNumber = adminTrk;
      if(adminCourier) order.courier = adminCourier;
      order.trackingSentAt = Date.now();
    } else if(adminCourier && (text.includes('ขนส่ง') || text.includes('พัสดุ'))){
      order.courier = adminCourier;
    }
    if(isAdminCourierCallCheck(text)){
      order.skipReviewFollowup = true;
      order.stage = 'await_courier_call_reply';
      return;
    }
    if(isAdminTrackingMessage(text)){
      order.skipReviewFollowup = true;
      return;
    }
    // แอดมินพิมพ์แท็กส่งต่อกะ/ห้ามซ้ำ (เช่น "กะบ่าย", "รบกวนอย่าตอบกลับมานะคะ") -> ปิดการส่งรีวิวซ้ำ 10 นาทีทันที เพื่อให้แอดมินกะถัดไปมาสรุปงาน
    if(isAdminNoFollowupHandover(text)){
      order.skipReviewFollowup = true;
      order.reviewFollowupSent = true;
      return;
    }
    // แอดมินวางที่อยู่เดิมของลูกค้าไว้ในแชท (เพื่อถามว่า "ส่งที่เดิมไหมจ้ะ") -> ดึง ชื่อ/เบอร์/ที่อยู่ เก็บไว้รอให้บอทเดินขั้นตอนต่อทันทีเมื่อลูกค้าตอบ "คะ/ค่ะ"
    const pastedAddr = extractAddressFromAdminPaste(text);
    if(pastedAddr && pastedAddr.address){
      order.adminPastedAddr = {
        name: pastedAddr.name,
        phone: pastedAddr.phone,
        phone2: pastedAddr.phone2,
        address: pastedAddr.address,
        at: Date.now()
      };
      if(order.stage !== 'done' || isAdminAskSameAddress(text)){
        if(pastedAddr.name) order.name = pastedAddr.name;
        if(pastedAddr.phone) order.phone = pastedAddr.phone;
        if(pastedAddr.phone2) order.phone2 = pastedAddr.phone2;
        order.address = pastedAddr.address;
        order.addressSpellChecked = false;
        order.remote = isRemote(pastedAddr.address);
        order.noMoo = false;
        order.addrAskCount = 0;
      }
    }
    if(isAdminAskSameAddress(text)){
      const wasDoneStage = (order.stage === 'done');
      if(order.adminPastedAddr && order.adminPastedAddr.address){
        if(order.adminPastedAddr.name) order.name = order.adminPastedAddr.name;
        if(order.adminPastedAddr.phone) order.phone = order.adminPastedAddr.phone;
        if(order.adminPastedAddr.phone2) order.phone2 = order.adminPastedAddr.phone2;
        order.address = order.adminPastedAddr.address;
        order.addressSpellChecked = false;
        order.remote = isRemote(order.address);
        order.noMoo = false;
        order.addrAskCount = 0;
      }
      if(wasDoneStage && !order.slipVerified){
        order.payment = '';
      }
      order.stage = 'await_address_image_confirm';
      order.declined = false;
      order.lineSent = false;
      order.capiSent = false;
      order.skipReviewFollowup = false;
      return;
    }
    // แอดมินพิมพ์สรุปงานเอง (รองรับทั้ง * เดี่ยว และ *** พร้อม End) -> ดึงรหัส/จำนวน/ยอด/วิธีจ่ายเก็บลง order ให้ครบ (กันเคสสรุปงานต่อแล้วกลายเป็น Cod 0!)
    const adminSum = extractOrderFromAdminSummary(text);
    if(adminSum){
      const isClaimSummaryEcho = adminSum.isClaim || order.stage === 'await_claim_evidence' || !!order.isClaimCase;
      if(!isClaimSummaryEcho){
        applyAdminSummaryToOrder(order, adminSum);
        console.log('[ADMIN-SUMMARY-SYNC] Parsed admin summary: qty=' + order.qty + ' total=' + order.total + ' codes=' + (order.codes || []).join(',') + ' payment=' + (order.payment || '-'));
      }
      if(adminSum.hasEnd || text.includes('***')){
        order.stage = 'done';
        order.doneAt = Date.now();
        order.lineSent = true;
        if(isClaimSummaryEcho){
          order.isClaimCase = true;
          order.claimActiveAt = Date.now();
          order.skipReviewFollowup = true;
        } else {
          order.isClaimCase = false;
          order.claimActiveAt = 0;
        }
        return;
      }
    }
    if(isAdminClaimMessage(text)){
      order.isClaimCase = true;
      order.claimActiveAt = Date.now();
      order.skipReviewFollowup = true;
      return;
    }
    if(text.includes('020475444160')){
      order.payment = 'transfer';
      order.stage = 'await_transfer_slip';
      return;
    }
    if(text.includes('ตรวจสอบเบอร์โทร')){
      const pInCheck = extractPhones(text);
      if(pInCheck.length && !order.phone) order.phone = pInCheck[0];
      order.stage = 'await_phone_confirm';
      order.declined = false;
      order.lineSent = false;
      order.capiSent = false;
      return;
    }
    if(text.includes('ปลายทางหรือโอน')){
      order.stage = 'await_payment';
      return;
    }
    if(text.includes('ขอเบอร์โทร') && !text.includes('ที่อยู่')){
      order.stage = 'await_phone';
      return;
    }
    if((text.includes('รบกวนขอ') && text.includes('ที่อยู่')) || text.includes('ขอที่อยู่')){
      order.stage = 'await_address';
      return;
    }
    return;
  }

  // role === 'user' (ลูกค้าพิมพ์มาระหว่าง stop -> เก็บข้อมูลออเดอร์/ที่อยู่/เบอร์/วิธีจ่ายเงียบๆ ไม่ตอบกลับ)
  order.lastUserMsgAt = Date.now();
  const phones = extractPhones(text);
  if(phones.length > 0){
    order.phone = phones[0];
    if(phones.length >= 2) order.phone2 = phones[1];
  }
  const hasAddr = hasAddressMarker(text);
  if(hasAddr && (phones.length > 0 || text.split('\n').length >= 2 || text.length > 20)){
    const parsed = extractNameAndAddress(text, order.name);
    if(parsed.name) order.name = parsed.name;
    if(parsed.address){
      order.address = parsed.address;
    order.addressSpellChecked = false;
      order.addressSentAt = Date.now();
      order.addressDateText = formatThaiShortDate(order.addressSentAt);
      order.remote = isRemote(order.address);
      order.noMoo = false;
      order.addrAskCount = 0;
    }
  } else if(order.address && text.length <= 25 && /(?:^|\s)(?:หมู่(?:ที่)?|ม\.)\s*\d+/.test(normalizeText(text))){
    order.address = mergeAddressDetail(order.address, text, ['หมู่']);
  }

  // อัปเดตรหัส / สี / จำนวน หากลูกค้าเปลี่ยนหรือสั่งเพิ่มระหว่าง stop
  const swap = extractCodeReplacement(text);
  if(swap && order.codes && order.codes.length){
    const idx = order.codes.indexOf(swap.removeCode);
    if(idx !== -1) order.codes.splice(idx, 1, swap.addCode);
    else order.codes.push(swap.addCode);
    order.qty = order.codes.length + (order.colors ? order.colors.length : 0) + (order.dressColors ? order.dressColors.length : 0) + (order.krajomQty || 0);
    order.total = calcOrderTotal(order).total;
  } else {
    const codes = extractCodes(text, { keepDuplicates: true });
    if(codes.length > 0){
      const kInfo = extractKrajomOrder(text);
      if(isAddMore(text)){
        order.codes = (order.codes || []).concat(codes);
        if(kInfo.mentioned && !kInfo.remove && kInfo.qty > 0) order.krajomQty = (order.krajomQty || 0) + kInfo.qty;
      } else {
        order.codes = codes;
        order.colors = [];
        order.dressColors = [];
        order.krajomQty = (kInfo.mentioned && !kInfo.remove && kInfo.qty > 0) ? kInfo.qty : 0;
      }
      order.qty = order.codes.length + (order.colors ? order.colors.length : 0) + (order.dressColors ? order.dressColors.length : 0) + (order.krajomQty || 0);
      order.total = calcOrderTotal(order).total;
    } else if(!hasAddr && phones.length === 0){
      const qty = extractQty(text);
      if(qty && !isCOD(text) && !isTransfer(text)){
        if(isAddMore(text) && order.qty) order.qty = order.qty + qty;
        else if(!order.codes || !order.codes.length) order.qty = qty;
        order.total = calcOrderTotal(order).total;
      }
    }
  }

  if(!hasAddr && phones.length === 0){
    if(isTransfer(text)) order.payment = 'transfer';
    else if(isCOD(text)) order.payment = 'cod';
  }
}
async function recordPausedTurn(customerId, role, text, pageId){
  try{
    if(!customerId || !text) return;
    const state = await getState(customerId);
    if(pageId) state.order.pageId = pageId;
    appendHistoryMerged(state.history, role, text);
    syncOrderPassively(state.order, role, text);
    if(role === 'model' && isAdminAskSameAddress(text) && !state.order.address){
      const savedTp = await getTrackingProfile(customerId);
      if(savedTp && savedTp.address){
        if(savedTp.name && !state.order.name) state.order.name = savedTp.name;
        if(savedTp.phone && !state.order.phone) state.order.phone = savedTp.phone;
        if(savedTp.phone2 && !state.order.phone2) state.order.phone2 = savedTp.phone2;
        state.order.address = savedTp.address;
        state.order.addressSpellChecked = false;
        state.order.remote = isRemote(savedTp.address);
      }
    }
    if(state.order.skipReviewFollowup){
      clearReadFollowup(customerId);
    }
    await saveState(customerId, state, { silent: true });
    if(state.order.phone || state.order.address || state.order.addressDateText || state.order.trackingNumber){
      await saveTrackingProfile(customerId, {
        phone: state.order.phone,
        phone2: state.order.phone2,
        name: state.order.name,
        address: state.order.address,
        addressSentAt: state.order.addressSentAt,
        addressDateText: state.order.addressDateText,
        trackingNumber: state.order.trackingNumber,
        courier: state.order.courier
      });
    }
    console.log('[PAUSED-SYNC-' + (role === 'model' ? 'ADMIN' : 'USER') + '] customer=' + customerId + ' stage=' + state.order.stage + ' text=' + String(text).slice(0, 100).replace(/\n/g, ' '));
  } catch(e){
    console.log('recordPausedTurn error', e.message);
  }
}
function buildGeminiContextNote(order){
  if(!order) return '';
  const stageMap = {
    idle: 'คุยทั่วไป/ยังไม่ได้สั่ง',
    await_order_confirm: 'สรุปรายการสินค้าและยอดเงินแล้ว รอลูกค้ายืนยันว่าถูกต้องก่อนขอที่อยู่',
    await_address: 'รอชื่อ-เบอร์-ที่อยู่',
    await_address_after_transfer: 'โอนแล้ว รอชื่อ-เบอร์-ที่อยู่',
    await_phone: 'ได้ทีอยู่แล้ว รอเบอร์โทร',
    await_address_detail: 'รอส่วนที่อยู่ที่ขาด',
    await_address_image_confirm: 'รอยืนยันที่อยู่',
    await_payment: 'รอเลือกปลายทางหรือโอน',
    await_phone_confirm: 'รอยืนยันเบอร์โทร',
    await_transfer_slip: 'รอสลิปโอนเงิน',
    done: 'สรุปออเดอร์แล้ว'
  };
  const parts = [];
  if(order.stage && stageMap[order.stage]) parts.push('ขั้นตอน=' + stageMap[order.stage]);
  if(order.lastTopic === 'old_promo_239') parts.push('หัวข้อล่าสุด=โปรเก่า 239 หมดแล้ว');
  else if(order.lastTopic === 'old_promo_189') parts.push('หัวข้อล่าสุด=โปรเก่า 189 หมดแล้ว');
  else if(order.lastTopic === 'krajom') parts.push('หัวข้อล่าสุด=กระโจมอก');
  if(order.qty && order.qty > 0){
    parts.push('ออเดอร์=' + order.qty + ' ชุด ' + (order.total || calcOrderTotal(order).total) + '.-' + (order.remote ? ' (พื้นที่ห่างไกล +50)' : ''));
  }
  return parts.length ? ('[บริบทปัจจุบัน: ' + parts.join(' | ') + ']\n') : '';
}
async function callGeminiText(userText, history, order){
  if(!GEMINI_API_KEY) throw new Error('no gemini key');
  const ctxPrefix = buildGeminiContextNote(order);
  const promptUserText = ctxPrefix ? (ctxPrefix + 'ข้อความลูกค้า: ' + userText) : userText;
  const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': GEMINI_API_KEY },
    body: JSON.stringify({ systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] }, contents: history.map(function(h){ return { role: h.role, parts: [{ text: h.text }] }; }).concat([{ role: 'user', parts: [{ text: promptUserText }] }]), generationConfig: { temperature: 0.7, maxOutputTokens: 450 } })
  });
  const data = await res.json();
  if(data.error){ console.log('gemini error', JSON.stringify(data.error)); throw new Error(data.error.message); }
  return data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts && data.candidates[0].content.parts[0] ? data.candidates[0].content.parts[0].text : null;
}
function isMissingItemComplaint(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase();
  if(s.includes('เบอร์') && s.includes('ไม่ครบ')) return false;
  if(s.includes('โอนขาด') || s.includes('เงินขาด') || s.includes('ยอดขาด')) return false;
  const phrases = [
    'ได้ของไม่ครบ','ของไม่ครบ','ได้ไม่ครบ','สินค้าไม่ครบ','ชุดไม่ครบ','ส่งไม่ครบ','ส่งมาไม่ครบ','แพคไม่ครบ','แพ็คไม่ครบ','รับไม่ครบ','ได้รับไม่ครบ','ของขาด',
    'ขาดไป','ขาด 1','ขาด1','ขาด 2','ขาด2','ขาด 3','ขาด3','ขาดตัวนึง','ขาดชุดนึง','ขาดหนึ่งตัว','ขาดหนึ่งชุด','ได้ขาด','มาไม่ครบ'
  ];
  if(phrases.some(function(p){ return s.includes(p); })) return true;
  if(s.includes('ไม่ครบ') && !s.includes('เบอร์')) return true;
  if(/สั่ง\s*\d+\s*(?:ชุด|ตัว)?\s*(?:แต่)?ได้(?:แค่)?\s*\d+/.test(s)) return true;
  return false;
}
function isWrongOrDefectComplaint(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase();
  // กันคำถามก่อนซื้อทั่วไป เช่น ผ้าขาดง่ายไหม / ซักแล้วขาดไหม / ใส่ไม่ได้คืนได้ไหม และกันคำว่า "ส่งเบอร์ผิด/ส่งที่อยู่ผิด"
  if(isNotFitReturnQuestion(text)) return false;
  if((s.includes('เบอร์') || s.includes('ที่อยู่')) && !s.includes('สี') && !s.includes('ลาย') && !s.includes('ชุด') && !s.includes('ตำหนิ') && !s.includes('ชำรุด')) return false;
  const strongPhrases = [
    'ส่งผิดลาย','ส่งผิดสี','ส่งผิดแบบ','ส่งผิดชุด','ส่งผิดตัว','ส่งผิด','ส่งมาผิด','ส่งสีมาผิด','ส่งลายมาผิด','ส่งชุดมาผิด','ส่งของมาผิด',
    'ได้ผิดลาย','ได้ผิดสี','ได้ผิดแบบ','ได้ผิดชุด','ได้ผิดตัว','ได้สีผิด','ได้ลายผิด','ได้ชุดผิด','ได้ตัวผิด','ได้ของผิด','ได้มาผิด','มาผิดสี','มาผิดลาย','มาผิดแบบ','มาผิดชุด',
    'ได้ไม่ตรงที่สั่ง','ไม่ตรงที่สั่ง','ไม่ตรงกับที่สั่ง','ไม่ตรงตามที่สั่ง','ไม่เหมือนที่สั่ง','ไม่ใช่ที่สั่ง','ไม่ใช่สีที่สั่ง','ไม่ใช่ลายที่สั่ง','ไม่ใช่ตัวที่สั่ง','ไม่ใช่ชุดที่สั่ง',
    'ผิดลาย','ผิดสี','ผิดแบบ','ผิดชุด','ผิดตัว','สลับลาย','สลับสี','ลายผิด','สีผิด','คนละสี','คนละลาย','คนละแบบ','คนละชุด','คนละตัว','สีไม่ตรง','ลายไม่ตรง',
    'ไม่ได้สั่งลายนี้','ไม่ได้สั่งสีนี้','ไม่ได้สั่งตัวนี้','ไม่ได้สั่งชุดนี้','ไม่ได้สั่งอันนี้','ไม่ได้สั่งแบบนี้',
    'สีนี้ไม่ได้สั่ง','ลายนี้ไม่ได้สั่ง','ตัวนี้ไม่ได้สั่ง','ชุดนี้ไม่ได้สั่ง','อันนี้ไม่ได้สั่ง','แบบนี้ไม่ได้สั่ง','สีนี่ไม่ได้สั่ง','ลายนี่ไม่ได้สั่ง',
    'มีตำหนิ','สินค้ามีตำหนิ','ของมีตำหนิ','ชุดมีตำหนิ','ตำหนิ',
    'สินค้าชำรุด','ของชำรุด','ชุดชำรุด','ชำรุด','ของพัง','สินค้าพัง','ของเสียหาย','สินค้าเสียหาย',
    'เย็บขาด','รอยขาด','ขาดเป็นรู','ตะเข็บแตก','ตะเข็บหลุด','ด้ายหลุด','ยางยืดขาด','มีรู'
  ];
  if(strongPhrases.some(function(p){ return s.includes(p); })) return true;
  // จับกรณีพิมพ์ตก/พิมพ์เกิน เช่น "ส่งีสีมาผิดไหมค่ะ", "สีนี่ไม่ใด้สั่ง", "ส่งมาใหผิด"
  if(/ส่ง.{0,12}ผิด/.test(s)) return true;
  if(/(?:สี|ลาย|ตัว|ชุด|อัน|แบบ)(?:นี้|นี่).{0,6}ไม่(?:ได้|ใด้|ได)สั่ง/.test(s)) return true;
  if(/ไม่(?:ได้|ใด้|ได)สั่ง.{0,8}(?:สี|ลาย|ตัว|ชุด|อัน|แบบ)(?:นี้|นี่)/.test(s)) return true;
  if(/(?:ได้|รับ|ส่ง|มา).{0,10}(?:ผิดสี|ผิดลาย|ผิดแบบ|ผิดชุด|ผิดตัว|มาผิด)/.test(s)) return true;
  const isAskingQ = /(?:ไหม|มั้ย|มัย|ป่าว|เปล่า|หรือเปล่า|รึเปล่า|\?)/.test(s);
  if(!isAskingQ){
    const sClean = s.replace(/ไม่ขาด|ไม่เปื้อน|ไม่เลอะ/g, '');
    const defectWords = ['ผ้าขาด','ชุดขาด','เปื้อน','เลอะ','สกปรก'];
    if(defectWords.some(function(w){ return sClean.includes(w); })) return true;
  }
  return false;
}
function hasComplaintHint(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase().trim();
  if(s.length < 4) return false;
  const hints = ['ผิด','ไม่ได้สั่ง','ไม่ใด้สั่ง','ไม่ไดสั่ง','ไม่ครบ','ขาด','ตำหนิ','ชำรุด','พัง','เปื้อน','เลอะ','สลับ','ไม่ตรง','คนละ','ไม่ใช่ที่สั่ง','ไม่เหมือนที่สั่ง','เย็บ','ตะเข็บ','ด้าย'];
  return hints.some(function(h){ return s.includes(h); });
}
async function classifyComplaintWithGemini(text){
  if(!GEMINI_API_KEY || !text) return 'OTHER';
  try{
    const prompt = 'วิเคราะห์ข้อความลูกค้าที่ซื้อชุดนอนไปแล้วว่าเป็นการแจ้งปัญหาสินค้าหลังรับของหรือไม่ ตอบเพียง 1 คำเท่านั้น: MISSING หรือ WRONG_DEFECT หรือ OTHER ห้ามมีคำอื่น\n'
      + 'ข้อความลูกค้า: "' + String(text).replace(/"/g, '').slice(0, 300) + '"\n'
      + 'เกณฑ์:\n'
      + '- MISSING: ลูกค้าแจ้งว่าได้ของไม่ครบ จำนวนชุดขาดไปจากที่สั่ง\n'
      + '- WRONG_DEFECT: ลูกค้าแจ้งว่าส่งผิดสี ผิดลาย ผิดแบบ สีนี้ไม่ได้สั่ง ลายนี้ไม่ได้สั่ง ได้ไม่ตรงที่สั่ง หรือสินค้ามีตำหนิ/ชำรุด/ขาด/เปื้อน\n'
      + '- OTHER: ไม่ใช่การแจ้งปัญหาของไม่ครบ/ส่งผิด/ตำหนิ (เช่น ทักทาย สนใจสั่งซื้อ ถามราคา ถามไซส์ ถามก่อนซื้อ ตามพัสดุ)';
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': GEMINI_API_KEY },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0, maxOutputTokens: 12 } })
    });
    const data = await res.json();
    const txt = data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts && data.candidates[0].content.parts[0] ? data.candidates[0].content.parts[0].text : '';
    const v = String(txt || '').trim().toUpperCase();
    console.log('[COMPLAINT-AI] verdict=' + v + ' text=' + String(text).slice(0, 80).replace(/\n/g, ' '));
    if(v.includes('MISSING')) return 'MISSING';
    if(v.includes('WRONG_DEFECT')) return 'WRONG_DEFECT';
    return 'OTHER';
  } catch(e){
    console.log('[COMPLAINT-AI] fail', e.message);
    return 'OTHER';
  }
}
function isAdminClaimMessage(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase();
  if(s.includes('***') && s.includes('เคลม')) return true;
  const phrases = [
    'จัดส่งให้ใหม่','ส่งให้ใหม่','ส่งเคลม','รายการเคลม','ชุดที่เหลืออีก',
    'ขาดเดรส','ขาดชุดนอน','ขาดกระโจม','ส่งเพิ่มให้ใหม่','ส่งตามไปให้'
  ];
  return phrases.some(function(p){ return s.includes(p); });
}
function isActiveClaimWindow(order){
  if(!order) return false;
  if(order.stage === 'await_claim_evidence') return true;
  if(order.isClaimCase && order.claimActiveAt && (Date.now() - Number(order.claimActiveAt) < CLAIM_WINDOW_MS)) return true;
  return false;
}
function isExplicitNewPurchaseDuringClaim(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase();
  return ['สั่งซื้อเพิ่ม','สั่งซื้อใหม่','ขอสั่งซื้อเพิ่ม','ขอสั่งซื้อใหม่','สั่งรอบใหม่','ซื้อเพิ่มอีก'].some(function(w){ return s.includes(w); });
}
function isClaimAdjustmentMessage(text){
  if(!text) return false;
  if(extractCodes(text).length > 0 || !!extractQty(text) || extractMultiStyleQty(text).totalQty > 0 || extractColors(text).length > 0 || extractExcludedColors(text).length > 0) return true;
  const s = normalizeText(text).toLowerCase();
  return /(?:ขอเป็น|เปลี่ยนเป็น|ขอเปลี่ยน|ขอแก้|แก้ไข|แขนระบาย|คอกลม|เดรส|กระโจม|กะโจม|คละสี|สีอ่อน|สีเข้ม|ไม่เอาสี|ที่อยู่ใหม่|เปลี่ยนที่อยู่)/.test(s);
}
function isWantChooseColorQuestion(text){
  if(!text) return false;
  // ถ้าลูกค้าระบุรหัสสินค้าหรือชื่อสีที่เลือกมาแล้ว หรือส่งที่อยู่/เบอร์มาแล้ว -> ให้ไปเข้า Flow ปกติ
  if(extractCodes(text).length > 0 || extractColors(text).length > 0) return false;
  if(hasAddressMarker(text) || extractPhones(text).length > 0) return false;
  if(isMissingItemComplaint(text) || isWrongOrDefectComplaint(text) || isTrackingQuestion(text) || isReceivedOrderFeedback(text) || isReturnedOrRejectedParcelNotice(text)) return false;
  const s = normalizeText(text).toLowerCase().trim();
  if(!s) return false;
  // ไม่ไปชนกับข้อ 23 ("ขอเลือกก่อน") หรือข้อ 50 ("ขอดูสี")
  if(s.includes('ขอเลือกก่อน') || s.includes('ขอเลีอกก่อน') || s.includes('เลือกก่อนแล้วจะตอบ') || s.includes('ขอดูสี')) return false;
  const phrases = [
    'ไม่ให้เลือกสี','ไม่ได้เลือกสี','ห้ามเลือกสี','ไม่ให้เลือกลาย','ไม่ได้เลือกลาย','ห้ามเลือกลาย',
    'อยากเลือกสี','ขอเลือกสี','จะเลือกสี','ต้องการเลือกสี','อยากเลือกลาย','ขอเลือกลาย','จะเลือกลาย','ต้องการเลือกลาย',
    'เลือกสีเอง','เลือกลายเอง','เลือกสีได้ไหม','เลือกสีได้มั้ย','เลือกสีได้มัย','เลือกสีได้ป่าว','เลือกสีได้เปล่า','เลือกสีได้หรือเปล่า','เลือกสีได้รึเปล่า',
    'เลือกลายได้ไหม','เลือกลายได้มั้ย','เลือกลายได้มัย','เลือกลายได้ป่าว','เลือกลายได้เปล่า','เลือกลายได้หรือเปล่า','เลือกลายได้รึเปล่า',
    'ให้เลือกสีไหม','ให้เลือกสีมั้ย','ให้เลือกสีมัย','ให้เลือกสีหรือ','ให้เลือกสีหรอ','ให้เลือกสีป่าว','ให้เลือกสีเปล่า',
    'ให้เลือกลายไหม','ให้เลือกลายมั้ย','ให้เลือกลายมัย','ให้เลือกลายหรือ','ให้เลือกลายหรอ','ให้เลือกลายป่าว','ให้เลือกลายเปล่า',
    'เลือกสียังไง','เลือกสีอย่างไร','เลือกสียังงัย','เลือกลายยังไง','เลือกลายอย่างไร','เลือกลายยังงัย',
    'สามารถเลือกสี','สามารถเลือกลาย'
  ];
  return phrases.some(function(p){ return s.includes(p); });
}
function isStockAvailabilityQuestion(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase().trim();
  if(!s) return false;
  // ข้ามคำถามที่มีสคริปต์เฉพาะอยู่แล้ว (ปลายทาง / ค่าส่ง / แขน / กางเกง / โปร / ไซส์ / กระโจมอก / กี่สี)
  if(isCodFeeQuestion(text) || isCodAvailabilityQuestion(text) || isNotFitReturnQuestion(text) || isFabricQuestion(text) || isSizeQuestion(text) || isShopLocationQuestion(text) || isDeliveryDaysQuestion(text) || isShipDateQuestion(text) || isTrackingQuestion(text)) return false;
  if(s.includes('ค่าส่ง') || s.includes('ปลายทาง') || s.includes('กางเกง') || s.includes('หน้าร้าน') || s.includes('กระเป๋า') || s.includes('โปร') || s.includes('189') || hasOldPromo239Mention(text) || s.includes('กระโจม') || s.includes('กะโจม')) return false;
  if(s.includes('มีสีอะไร') || s.includes('มีกี่สี') || s.includes('มีกีสี') || s.includes('มีกี่ลาย') || s.includes('มีกีลาย') || s.includes('มีอะไรบ้าง') || s.includes('มีแขน')) return false;
  // ข้อ 3 เดิม ("ไม่มีสีชมพูหรือค่ะ แบบระบายแขน") ปล่อยให้ 7.16 เดิมจัดการต่อ
  if(s.includes('ไม่มีสี')) return false;
  const directStockPhrases = [
    'มีของไหม','มีของมั้ย','มีของมัย','มีของป่าว','มีของเปล่า','มีของหรือเปล่า','มีของรึเปล่า','มีของพร้อมส่งไหม','มีของพร้อมส่งมั้ย','พร้อมส่งไหม','พร้อมส่งมั้ย',
    'ยังมีของไหม','ยังมีของมั้ย','ยังมีของมัย','ยังมีของอยู่ไหม','ยังมีของอยู่มั้ย','มีสต็อกไหม','มีสต๊อกไหม','มีสตอกไหม',
    'ยังมีไหม','ยังมีมั้ย','ยังมีมัย','ยังมีอยู่ไหม','ยังมีอยู่มั้ย','ยังเหลือไหม','ยังเหลือมั้ย','เหลือไหม','เหลือมั้ย','หมดหรือยัง','หมดรึยัง','หมดยัง'
  ];
  if(directStockPhrases.some(function(p){ return s.includes(p); })) return true;
  const hasAskEnd = /(?:ไหม|มั้ย|มัย|ป่าว|เปล่า|หรือเปล่า|รึเปล่า|\?)/.test(s);
  const hasProdOrColorOrCode = extractColors(text).length > 0 || extractCodes(text).length > 0 || s.includes('ลาย') || s.includes('สี') || s.includes('ชุด') || s.includes('รหัส');
  if(hasAskEnd && hasProdOrColorOrCode && (s.includes('มีของ') || s.includes('มีสินค้า') || s.includes('มีลาย') || s.includes('มีแบบ') || s.includes('มีตัวนี้') || s.includes('มีชุดนี้') || /สี[ก-ฮ]+\s*มี(?:ไหม|มั้ย|มัย|ป่าว|เปล่า)/.test(s))){
    return true;
  }
  return false;
}
function isNeedsAdminDirect(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase();
  const phrases = [
    'ขอคืนเงิน','คืนเงิน','โอนเงินคืน','ขอเปลี่ยนสินค้า','ขอเปลี่ยนชุด','ขอคืนสินค้า','ขอคืนของ',
    'คุยกับแอดมิน','คุยกับคน','ขอคุยกับเจ้าของ','ติดต่อแอดมิน','เรียกแอดมิน','แอดมินตัวจริง'
  ];
  return phrases.some(function(p){ return s.includes(p); });
}
function isAiCantAnswerReply(text){
  if(!text) return true;
  const raw = String(text).trim();
  if(!raw) return true;
  if(raw.toUpperCase().includes('[CANT_ANSWER]')) return true;
  const s = normalizeText(raw).toLowerCase();
  const signals = [
    'เน็ตบอทสะดุด','ไม่ทราบข้อมูล','ไม่มีข้อมูล','รอแอดมิน','ให้แอดมิน','สอบถามแอดมิน','ติดต่อแอดมิน',
    'ไม่สามารถตอบได้','ตอบไม่ได้','ขอตรวจสอบกับแอดมิน','ขอเช็คกับแอดมิน','ขอเช็กกับแอดมิน',
    'ไม่แน่ใจข้อมูล'
  ];
  return signals.some(function(w){ return s.includes(w); });
}
async function askAI(userText, history, order){
  try{
    const r = await callGeminiText(userText, history, order);
    if(r && String(r).trim()) return { ok: true, text: String(r).trim() };
  } catch(e){ console.log('gemini fail', e.message); }
  return { ok: false, text: '[CANT_ANSWER]' };
}
async function readImageWithGemini(imageUrl){
  if(!GEMINI_API_KEY) return null;
  try{
    const imgRes = await fetch(imageUrl);
    const buf = globalThis.Buffer.from(await imgRes.arrayBuffer());
    const base64 = buf.toString('base64');
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': GEMINI_API_KEY },
      body: JSON.stringify({ contents: [{ parts: [{ text: 'รูปนี้คือชุดนอนอะไร รหัสอะไรถ้ามองเห็น บอกสี ลาย ราคาคร่าวๆ ตามนี้ กระโจมอก 60 ชุดนอนแขนระบาย 69 เดรสคอกลม 69 ตอบสั้นๆ' }, { inlineData: { mimeType: 'image/jpeg', data: base64 } }] }] })
    });
    const data = await res.json();
    if(data.error) return null;
    return data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts ? data.candidates[0].content.parts[0].text : null;
  } catch(e){ console.log('read image fail', e.message); return null; }
}
async function classifyImageWithGemini(imageUrl){
  if(!GEMINI_API_KEY) return { kind: 'PRODUCT', code: null };
  try{
    const imgRes = await fetch(imageUrl);
    if(!imgRes.ok) return { kind: 'OTHER' };
    const contentType = (imgRes.headers && imgRes.headers.get && imgRes.headers.get('content-type')) ? imgRes.headers.get('content-type').split(';')[0].trim() : 'image/jpeg';
    const mimeType = contentType.startsWith('image/') ? contentType : 'image/jpeg';
    const buf = globalThis.Buffer.from(await imgRes.arrayBuffer());
    const base64 = buf.toString('base64');
    const prompt = 'วิเคราะห์รูปภาพนี้แล้วตอบเป็น JSON เท่านั้น ห้ามมีข้อความอื่น:\n'
      + 'แยกประเภท "kind" เป็น 1 ใน 5 ค่านี้:\n'
      + '1. "SLIP": สลิปโอนเงินธนาคาร/พร้อมเพย์/ทรูมันนี่ (ดึงยอดเงินใส่ "amount", ตรวจผู้รับตรงกับ "พิพัฒน์ รู้ประกอบกิจ"/"Phiphat"/"Pipat"/"020475444160"/"4160" ใส่ "recipient_match": true/false)\n'
      + '2. "ADDRESS": รูปภาพที่มีชื่อ-ที่อยู่จัดส่ง หรือเบอร์โทรศัพท์ของลูกค้า (แคปแชท/โน้ต, กระดาษเขียนที่อยู่, จ่าหน้ากล่อง/ซองพัสดุ, นามบัตร):\n'
      + '   - "addr_name": ชื่อ-นามสกุลผู้รับเท่านั้น ตัดคำว่า ผู้รับ/ส่งต่อ/ส่งถึง/ชื่อ ออก\n'
      + '   - "addr_phone": เบอร์โทร 10 หลัก (ถ้ามี 2 เบอร์คั่นด้วยเว้นวรรค)\n'
      + '   - "addr_address": ที่อยู่จัดส่งเท่านั้น ตัดรหัสไปรษณีย์ 5 หลัก และไม่ดึง Order No./Tracking/จำนวนรวม\n'
      + '   - "address_text": รวมชื่อ เบอร์ ที่อยู่ คั่นด้วย \\n\n'
      + '3. "ORDER_LIST": รูปกระดาษจดรายการสั่งซื้อด้วยลายมือ สมุดโน้ต หรือแคปหน้าจอข้อความที่จดรหัสสินค้าชุดนอนไว้ (เช่น ด.11, ด.07, ด 13, A09, B01, D25 หรือ กระโจมอก) ให้อ่านทุกรหัสทุกบรรทัดเรียงจากบนลงล่างอย่างละเอียด:\n'
      + '   - รหัสของร้านมี 3 หมวดคือ A (แขนระบาย), B (แขนระบาย), และ ด (เดรสคอกลมแขนสั้น — ลายมือไทยที่เขียน ด., ด, D., D, ต., ค. ให้แปลงเป็น "ด" ตามด้วยเลข 2-3 หลัก เช่น "ด07", "ด11", "ด13")\n'
      + '   - ใส่รหัสทั้งหมดที่อ่านได้ลงในอาร์เรย์ "codes" (เช่น ["ด11","ด07","ด13"]) หากบรรทัดไหนระบุจำนวนมากกว่า 1 ตัว (เช่น 2 ตัว) ให้ใส่รหัสนั้นซ้ำตามจำนวน ส่วนเครื่องหมาย " หรือ 〃 แปลว่าจำนวนเท่าบรรทัดบน (ปกติ 1 ตัว)\n'
      + '   - หากมีจด "กระโจมอก" ให้ใส่จำนวนตัวใน "krajom_qty" (ถ้าไม่มีใส่ 0)\n'
      + '4. "PRODUCT": รูปสินค้าชุดนอน เสื้อผ้า ชุดเดรส กระโจมอก แคตตาล็อกเสื้อผ้า (ถ้ามีรหัสป้ายแดง เช่น A21 B03 ด87 ให้ใส่ใน "code" และใส่ใน "codes" ด้วย ถ้ามีหลายรหัสในรูปเดียวให้ใส่ครบทุกรหัสใน "codes" ถ้ามองไม่เห็นให้ใส่ "code":"NOCODE","codes":[])\n'
      + '5. "OTHER": รูปที่ไม่ใช่สลิป ไม่ใช่ที่อยู่ ไม่ใช่กระดาษจดรหัสสินค้า และไม่ใช่สินค้าเสื้อผ้า เช่น รูปสวัสดีวันจันทร์ รูปสาธุ รูปดอกไม้ รูปพระ รูปสติกเกอร์ รูปคำคม\n'
      + 'รูปแบบ JSON: {"kind":"ORDER_LIST","code":"NOCODE","codes":["ด11","ด07"],"krajom_qty":0,"amount":null,"recipient_match":false,"recipient_text":"","addr_name":"","addr_phone":"","addr_address":"","address_text":""}';
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': GEMINI_API_KEY },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }, { inlineData: { mimeType: mimeType, data: base64 } }] }],
        generationConfig: { temperature: 0, maxOutputTokens: 650 }
      })
    });
    const data = await res.json();
    if(data.error) return { kind: 'PRODUCT', code: null, codes: [] };
    const txt = data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts ? data.candidates[0].content.parts[0].text : '';
    const jm = txt.match(/\{[\s\S]*\}/);
    if(!jm) return { kind: 'PRODUCT', code: null, codes: [] };
    const parsed = JSON.parse(jm[0]);
    const kind = String(parsed.kind || 'PRODUCT').toUpperCase();
    const addrName = cleanName(parsed.addr_name || parsed.name || '');
    const addrPhone = String(parsed.addr_phone || parsed.phone || '').trim();
    const addrAddress = cleanAddress(parsed.addr_address || parsed.address || '');
    const rawAddrText = String(parsed.address_text || [addrName, addrPhone, addrAddress].filter(Boolean).join('\n') || '').replace(/\\n/g, '\n').trim();
    if(kind === 'ADDRESS' || (kind !== 'SLIP' && kind !== 'ORDER_LIST' && rawAddrText && (hasAddressMarker(rawAddrText) || extractPhones(rawAddrText).length > 0 || getPhoneLengthIssue(rawAddrText) !== null))){
      return { kind: 'ADDRESS', addressText: rawAddrText, addrName: addrName, addrPhone: addrPhone, addrAddress: addrAddress };
    }
    if(kind === 'OTHER') return { kind: 'OTHER' };
    if(kind === 'SLIP'){
      const recTxt = String(parsed.recipient_text || '');
      const recMatch = !!parsed.recipient_match || /พิพัฒน์|รู้ประกอบกิจ|phiphat|pipat|4160|020475444160/i.test(recTxt);
      const amt = (parsed.amount !== null && parsed.amount !== undefined && !isNaN(Number(parsed.amount))) ? Number(parsed.amount) : null;
      const slipCacheId = cacheTempSlipBuffer(buf, mimeType);
      return { kind: 'SLIP', amount: amt, recipientMatch: recMatch, recipientText: recTxt, slipCacheId: slipCacheId };
    }
    const cleanCodes = [];
    const rawCodesArr = Array.isArray(parsed.codes) ? parsed.codes : (typeof parsed.codes === 'string' ? parsed.codes.split(/[\s,]+/) : []);
    for(const item of rawCodesArr){
      const sItem = normalizeText(String(item || '')).trim();
      if(!sItem || sItem.toUpperCase().includes('NOCODE')) continue;
      const m = sItem.match(/(?:^|[^A-Za-z\u0E00-\u0E7F])([ABD\u0E14\u0E04\u0E15])\s*\.?\s*0*(\d{1,3})/i);
      if(m){
        const letter = mapCodeLetter(m[1]);
        cleanCodes.push(letter + String(parseInt(m[2], 10)).padStart(2, '0'));
      }
    }
    let cleanCode = cleanCodes.length ? cleanCodes[0] : null;
    if(!cleanCode){
      const rawCode = normalizeText(String(parsed.code || '')).trim();
      if(rawCode && !rawCode.toUpperCase().includes('NOCODE')){
        const m = rawCode.match(/(?:^|[^A-Za-z\u0E00-\u0E7F])([ABD\u0E14\u0E04\u0E15])\s*\.?\s*0*(\d{1,3})/i);
        if(m){
          const letter = mapCodeLetter(m[1]);
          cleanCode = letter + String(parseInt(m[2], 10)).padStart(2, '0');
          cleanCodes.push(cleanCode);
        }
      }
    }
    const krajomQtyImg = (parsed.krajom_qty && !isNaN(Number(parsed.krajom_qty))) ? Math.max(0, parseInt(parsed.krajom_qty, 10)) : 0;
    if(kind === 'ORDER_LIST'){
      return { kind: 'ORDER_LIST', code: cleanCode, codes: cleanCodes, krajomQty: krajomQtyImg };
    }
    return { kind: 'PRODUCT', code: cleanCode, codes: cleanCodes, krajomQty: krajomQtyImg };
  } catch(e){
    console.log('classify image fail', e.message);
    return { kind: 'PRODUCT', code: null };
  }
}
async function readImageCodeWithGemini(imageUrl){
  const r = await classifyImageWithGemini(imageUrl);
  return (r && r.kind === 'PRODUCT') ? r.code : null;
}
let LAST_EVENT = { pageId: '', senderId: '', time: '-', text: '-', count: 0 };
let LAST_CAPI = { time: '-', status: 'ยังไม่มียอดซื้อส่งไป', value: 0, senderId: '', detail: '-' };
let LAST_LINE = { time: '-', status: 'ยังไม่เคยส่งสรุปออเดอร์เข้ากลุ่ม LINE', groupId: LINE_GROUP_ID || '-', detail: '-' };
let LAST_LINE_SLIP = { time: '-', status: 'ยังไม่เคยส่งสลิปเข้ากลุ่ม LINE', groupId: LINE_SLIP_GROUP_ID || '-', detail: '-' };
let LAST_LINE_TRACKING = { time: '-', status: 'ยังไม่เคยส่งแจ้งตามของเข้ากลุ่ม LINE', groupId: LINE_TRACKING_GROUP_ID || '-', detail: '-' };
let LAST_LINE_CANNTANSWERS = { time: '-', status: 'ยังไม่เคยส่งแจ้งคำถามที่ตอบไม่ได้เข้ากลุ่ม LINE', groupId: LINE_CANNTANSWERS_GROUP_ID || '-', detail: '-' };
let LAST_COMMENT = { time: '-', fromName: '-', text: '-', commentId: '-', replyStatus: 'ยังไม่มีคอมเมนต์เข้า', inboxStatus: '-' };
let LAST_FEED_RAW = { time: '-', detail: 'ยังไม่เคยได้รับสัญญาณ feed จาก Facebook เลย (เช็คการตั้งค่า Webhooks -> Page -> feed)' };
let LAST_CONTROL = { time: '-', action: 'ยังไม่มีคำสั่ง stop / on', customerId: '-' };
let LAST_FOLLOWUP = { time: '-', status: 'ยังไม่มีการส่งรีวิวซ้ำ 10 นาที', customerId: '-' };
let LAST_IMAGE = { time: '-', status: 'ยังไม่มีการส่งรูป', file: '-', method: '-', detail: '-' };
let LAST_PAGE_ID = '';
let AUTO_LINE_GROUP_ID = '';
let AUTO_LINE_SLIP_GROUP_ID = '';
let AUTO_LINE_TRACKING_GROUP_ID = '';
let AUTO_LINE_CANNTANSWERS_GROUP_ID = '';
const TEMP_SLIP_CACHE = new Map();
const FB_NAME_CACHE = new Map();
const FB_PAGE_NAME_CACHE = new Map();
let STATS = { received: 0, sentImages: 0, skipped: 0, capiSent: 0, followupSent: 0, lineSent: 0, lineSlipSent: 0, lineTrackingSent: 0, lineCanntAnswersSent: 0, commentReplied: 0, commentPrivateSent: 0, commentHidden: 0, commentAddressCopied: 0 };
const STARTED_AT = new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' });
const STARTED_MS = Date.now();
const LAST_BOT_REPLY_AT = new Map();
const LAST_USER_MSG_AT = new Map();
const readFollowupTimers = new Map();
const ADMIN_HANDOVER_NO_FOLLOWUP = new Map();
const handledCommentIds = new Set();
const IMAGE_ATT_MEM_CACHE = new Map();
const STATE_MEM_CACHE = new Map();
const PAUSE_MEM_CACHE = new Map();
const TRACK_PROFILE_CACHE = new Map();
let statsDirty = false;
let statsFlushTimer = null;

function setBoundedMap(map, key, val, maxSize){
  const limit = maxSize || MAX_MEM_CACHE_ITEMS;
  if(map.has(key)) map.delete(key);
  map.set(key, val);
  while(map.size > limit){
    const oldestKey = map.keys().next().value;
    if(oldestKey === undefined) break;
    map.delete(oldestKey);
  }
}
function cloneStateObj(st){
  try{
    return JSON.parse(JSON.stringify(st));
  } catch(e){
    return { history: [], order: { qty: 0, codes: [], stage: 'idle' } };
  }
}
const BOT_SENT_MIDS = new Set();
const BOT_SENT_RECENT = [];
function rememberBotSent(senderId, text, mid){
  const sid = String(senderId || '');
  const now = Date.now();
  if(mid){
    const m = String(mid);
    BOT_SENT_MIDS.add(m);
    if(BOT_SENT_MIDS.size > 400){
      const first = BOT_SENT_MIDS.values().next().value;
      if(first) BOT_SENT_MIDS.delete(first);
    }
  }
  if(sid){
    BOT_SENT_RECENT.push({ sid: sid, text: String(text || '').trim().slice(0, 120), at: now });
    while(BOT_SENT_RECENT.length > 200 || (BOT_SENT_RECENT.length && now - BOT_SENT_RECENT[0].at > 60000)){
      BOT_SENT_RECENT.shift();
    }
  }
}
function isLikelyBotEcho(customerId, echoMid, echoText, hasAtt){
  const sid = String(customerId || '');
  const now = Date.now();
  if(echoMid && BOT_SENT_MIDS.has(String(echoMid))) return true;
  const normTxt = String(echoText || '').trim().slice(0, 120);
  for(let i = BOT_SENT_RECENT.length - 1; i >= 0; i--){
    const item = BOT_SENT_RECENT[i];
    if(now - item.at > 25000) break;
    if(item.sid !== sid) continue;
    if(normTxt && item.text && item.text === normTxt) return true;
    if(!normTxt && hasAtt && item.text === '__IMAGE__') return true;
  }
  return false;
}

async function isBotPaused(senderId){
  const sid = String(senderId || '');
  const cached = PAUSE_MEM_CACHE.get(sid);
  if(cached && (Date.now() - cached.at < PAUSE_CACHE_TTL_MS)){
    return cached.paused;
  }
  try{
    const val = await redis.get('bot:pause:' + sid);
    const paused = !!val;
    setBoundedMap(PAUSE_MEM_CACHE, sid, { paused: paused, at: Date.now() });
    return paused;
  } catch(e){
    console.log('pause check error', e.message);
    return false;
  }
}
async function pauseBotForUser(senderId, reasonLabel){
  try{
    const sid = String(senderId || '');
    const label = String(reasonLabel || 'stop').trim().slice(0, 30);
    setBoundedMap(PAUSE_MEM_CACHE, sid, { paused: true, at: Date.now() });
    setBoundedMap(ADMIN_HANDOVER_NO_FOLLOWUP, sid, Date.now());
    await redis.set('bot:pause:' + sid, String(Date.now()), { ex: MEMORY_SECONDS });
    clearReadFollowup(sid);
    await removePendingLineOrder(sid);
    LAST_CONTROL = { time: new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' }), action: 'ปิดบอทชั่วคราว 72 ชม. (' + label + ')', customerId: sid };
    console.log('[PAUSE] Admin paused bot (' + label + ') for customer=' + sid + ' for 72h');
  } catch(e){ console.log('pause set error', e.message); }
}
async function resumeBotForUser(senderId){
  try{
    const sid = String(senderId || '');
    setBoundedMap(PAUSE_MEM_CACHE, sid, { paused: false, at: Date.now() });
    ADMIN_HANDOVER_NO_FOLLOWUP.delete(sid);
    await redis.del('bot:pause:' + sid);
    LAST_CONTROL = { time: new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' }), action: 'เปิดบอทแล้ว (on)', customerId: sid };
    console.log('[RESUME] Admin resumed bot for customer=' + sid);
  } catch(e){ console.log('pause del error', e.message); }
}
function clearReadFollowup(senderId){
  if(readFollowupTimers.has(senderId)){
    clearTimeout(readFollowupTimers.get(senderId));
    readFollowupTimers.delete(senderId);
  }
}
async function triggerReadFollowup(senderId, expectedBotReplyAt){
  try{
    readFollowupTimers.delete(senderId);
    if(chatBatchTimers.has(senderId)) return;
    const handoverAtTrig = ADMIN_HANDOVER_NO_FOLLOWUP.get(String(senderId)) || 0;
    if(handoverAtTrig && (Date.now() - handoverAtTrig < 24 * 60 * 60 * 1000)){
      console.log('[FOLLOWUP-10M] skipped (admin handover/กะบ่าย) sender=' + senderId);
      return;
    }
    if(await isBotPaused(senderId)){
      console.log('[FOLLOWUP-10M] skipped (paused) sender=' + senderId);
      return;
    }
    const fresh = await getState(senderId);
    const o = fresh.order || {};
    if(!fresh.history || fresh.history.length === 0) return;
    if(o.stage === 'done' || o.stage === 'await_phone_confirm' || o.stage === 'await_backup_phone_after_call' || o.declined || o.reviewFollowupSent || o.pendingImageReply || o.skipReviewFollowup || TRACKING_STAGES.includes(o.stage) || isLastModelTracking(fresh.history)){
      console.log('[FOLLOWUP-10M] skipped (stage=' + o.stage + ' declined=' + (!!o.declined) + ' sent=' + (!!o.reviewFollowupSent) + ' skipTrack=' + (!!o.skipReviewFollowup) + ') sender=' + senderId);
      return;
    }
    const lastUser = Math.max(o.lastUserMsgAt || 0, LAST_USER_MSG_AT.get(senderId) || 0);
    const lastBot = Math.max(o.lastBotReplyAt || 0, LAST_BOT_REPLY_AT.get(senderId) || 0, expectedBotReplyAt || 0);
    if(lastUser > lastBot){
      console.log('[FOLLOWUP-10M] skipped (customer already replied) sender=' + senderId);
      return;
    }
    let trailingBubbles = [];
    if(o.stage === 'await_order_confirm'){
      trailingBubbles = buildOrderConfirmBubbles(o);
    } else if(o.stage === 'await_address'){
      trailingBubbles = [ASK_ADDRESS_ONLY_REPLY];
    } else if(o.stage === 'await_address_after_transfer'){
      const fPaid = buildPendingStageFollowup(o);
      if(fPaid) trailingBubbles = Array.isArray(fPaid) ? fPaid : [fPaid];
    }
    o.reviewFollowupSent = true;
    const histNote = '[อ่านไม่ตอบ 10 นาที - ส่งรูปรีวิว 8 รูป] ' + TRUE_TO_PIC_REPLY + (trailingBubbles.length ? (' / ' + trailingBubbles.join(' / ')) : '');
    fresh.history.push({ role: 'model', text: histNote });
    await saveState(senderId, fresh);
    await sendReviewSequence(senderId);
    if(trailingBubbles.length && !chatBatchTimers.has(senderId) && (LAST_USER_MSG_AT.get(senderId) || 0) <= lastBot){
      for(let ti = 0; ti < trailingBubbles.length; ti++){
        await sleep(ti === 0 ? 550 : 450);
        if(chatBatchTimers.has(senderId) || (LAST_USER_MSG_AT.get(senderId) || 0) > lastBot) break;
        await sendText(senderId, trailingBubbles[ti]);
      }
    }
    STATS.followupSent = (STATS.followupSent || 0) + 1;
    saveStats();
    LAST_FOLLOWUP = { time: new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' }), status: trailingBubbles.length ? ('ส่งรีวิวซ้ำ + ย้ำขั้นตอน (' + o.stage + ') สำเร็จ ✅') : 'ส่งรีวิวซ้ำสำเร็จ ✅', customerId: senderId };
    console.log('[FOLLOWUP-10M] Sent review sequence' + (trailingBubbles.length ? (' + ' + trailingBubbles.length + ' trailing bubble(s) [' + o.stage + ']') : '') + ' to sender=' + senderId);
  } catch(e){
    console.log('[FOLLOWUP-10M] error', e.message);
  }
}
async function handleReadEvent(senderId, watermark){
  try{
    if(!senderId || !watermark) return;
    // ตัดจบทันทีใน RAM (0 คำสั่ง Redis) ถ้ากำลังรอรวมแชท 30 วิ หรือมีคิวนับ 10 นาทีอยู่แล้ว
    if(chatBatchTimers.has(senderId) || chatBatchLock.has(senderId) || readFollowupTimers.has(senderId)) return;
    const handoverAtRead = ADMIN_HANDOVER_NO_FOLLOWUP.get(String(senderId)) || 0;
    if(handoverAtRead && (Date.now() - handoverAtRead < 24 * 60 * 60 * 1000)) return;
    const memUser = LAST_USER_MSG_AT.get(senderId) || 0;
    const memBot = LAST_BOT_REPLY_AT.get(senderId) || 0;
    if(memBot > 0 && (memUser > memBot || watermark < memBot - 5000)) return;
    if(await isBotPaused(senderId)) return;
    const state = await getState(senderId);
    const o = state.order || {};
    if(!state.history || state.history.length === 0) return;
    if(o.stage === 'done' || o.stage === 'await_phone_confirm' || o.stage === 'await_backup_phone_after_call' || o.declined || o.reviewFollowupSent || o.pendingImageReply || o.skipReviewFollowup || TRACKING_STAGES.includes(o.stage) || isLastModelTracking(state.history)) return;
    const lastUser = Math.max(o.lastUserMsgAt || 0, memUser);
    const lastBot = Math.max(o.lastBotReplyAt || 0, memBot);
    if(!lastBot || lastUser > lastBot) return;
    if(watermark < lastBot - 5000) return;
    if(readFollowupTimers.has(senderId)) return;
    console.log('[READ] Customer=' + senderId + ' read bot msg -> scheduling 10-min review follow-up');
    readFollowupTimers.set(senderId, setTimeout(function(){ triggerReadFollowup(senderId, lastBot); }, READ_FOLLOWUP_MS));
  } catch(e){
    console.log('handleReadEvent error', e.message);
  }
}

async function loadStats(){ try{ const d = await redis.get('bot:stats'); if(d){ const pr = (typeof d === 'string') ? JSON.parse(d) : d; if(pr && typeof pr.received === 'number') STATS = Object.assign({ received: 0, sentImages: 0, skipped: 0, capiSent: 0, followupSent: 0, lineSent: 0, lineSlipSent: 0, lineTrackingSent: 0, lineCanntAnswersSent: 0, commentReplied: 0, commentPrivateSent: 0, commentHidden: 0, commentAddressCopied: 0 }, pr); } }catch(e){} }
async function flushStatsToRedis(){
  if(statsFlushTimer){
    clearTimeout(statsFlushTimer);
    statsFlushTimer = null;
  }
  if(!statsDirty) return;
  statsDirty = false;
  try{
    await redis.set('bot:stats', JSON.stringify(STATS));
  } catch(e){
    statsDirty = true;
    console.log('saveStats flush error', e.message);
  }
}
function saveStats(){
  statsDirty = true;
  if(!statsFlushTimer){
    statsFlushTimer = setTimeout(function(){ flushStatsToRedis(); }, STATS_FLUSH_MS);
  }
}
function sanitizeLineTargetId(raw){
  if(!raw) return '';
  const cleaned = String(raw).trim().replace(/^["'`]+|["'`]+$/g, '').trim();
  const m = cleaned.match(/([CRU][0-9a-fA-F]{32})/);
  return m ? m[1] : '';
}
async function loadLineGroupId(){
  try{
    const g = await redis.get('bot:line_group_id');
    const valid = sanitizeLineTargetId(g);
    if(valid){
      AUTO_LINE_GROUP_ID = valid;
      if(!sanitizeLineTargetId(LINE_GROUP_ID)) LAST_LINE.groupId = AUTO_LINE_GROUP_ID;
    }
  } catch(e){}
}
async function saveLineGroupId(groupId){
  try{
    const valid = sanitizeLineTargetId(groupId);
    if(!valid) return;
    AUTO_LINE_GROUP_ID = valid;
    await redis.set('bot:line_group_id', AUTO_LINE_GROUP_ID);
    LAST_LINE.groupId = sanitizeLineTargetId(LINE_GROUP_ID) || AUTO_LINE_GROUP_ID;
    console.log('[LINE] Saved auto groupId=' + AUTO_LINE_GROUP_ID);
  } catch(e){ console.log('saveLineGroupId error', e.message); }
}
async function getEffectiveLineGroupId(){
  const envValid = sanitizeLineTargetId(LINE_GROUP_ID);
  if(envValid) return envValid;
  if(LINE_GROUP_ID) console.log('[LINE] WARNING: Invalid LINE_GROUP_ID env="' + LINE_GROUP_ID + '" -> falling back to auto Redis groupId');
  const memValid = sanitizeLineTargetId(AUTO_LINE_GROUP_ID);
  if(memValid) return memValid;
  try{
    const g = await redis.get('bot:line_group_id');
    const rValid = sanitizeLineTargetId(g);
    if(rValid){
      AUTO_LINE_GROUP_ID = rValid;
      return AUTO_LINE_GROUP_ID;
    }
  } catch(e){}
  return '';
}
async function loadLineSlipGroupId(){
  try{
    const g = await redis.get('bot:line_slip_group_id');
    const valid = sanitizeLineTargetId(g);
    if(valid){
      AUTO_LINE_SLIP_GROUP_ID = valid;
      if(!sanitizeLineTargetId(LINE_SLIP_GROUP_ID)) LAST_LINE_SLIP.groupId = AUTO_LINE_SLIP_GROUP_ID;
    }
  } catch(e){}
}
async function saveLineSlipGroupId(groupId){
  try{
    const valid = sanitizeLineTargetId(groupId);
    if(!valid) return;
    AUTO_LINE_SLIP_GROUP_ID = valid;
    await redis.set('bot:line_slip_group_id', AUTO_LINE_SLIP_GROUP_ID);
    LAST_LINE_SLIP.groupId = sanitizeLineTargetId(LINE_SLIP_GROUP_ID) || AUTO_LINE_SLIP_GROUP_ID;
    console.log('[LINE-SLIP] Saved auto groupId=' + AUTO_LINE_SLIP_GROUP_ID);
  } catch(e){ console.log('saveLineSlipGroupId error', e.message); }
}
async function getEffectiveLineSlipGroupId(){
  const envValid = sanitizeLineTargetId(LINE_SLIP_GROUP_ID);
  if(envValid) return envValid;
  if(LINE_SLIP_GROUP_ID) console.log('[LINE-SLIP] WARNING: Invalid LINE_SLIP_GROUP_ID env="' + LINE_SLIP_GROUP_ID + '" -> falling back to auto Redis groupId');
  const memValid = sanitizeLineTargetId(AUTO_LINE_SLIP_GROUP_ID);
  if(memValid) return memValid;
  try{
    const g = await redis.get('bot:line_slip_group_id');
    const rValid = sanitizeLineTargetId(g);
    if(rValid){
      AUTO_LINE_SLIP_GROUP_ID = rValid;
      return AUTO_LINE_SLIP_GROUP_ID;
    }
  } catch(e){}
  return '';
}
async function loadLineTrackingGroupId(){
  try{
    const g = await redis.get('bot:line_tracking_group_id');
    const valid = sanitizeLineTargetId(g);
    if(valid){
      AUTO_LINE_TRACKING_GROUP_ID = valid;
      if(!sanitizeLineTargetId(LINE_TRACKING_GROUP_ID)) LAST_LINE_TRACKING.groupId = AUTO_LINE_TRACKING_GROUP_ID;
    }
  } catch(e){}
}
async function saveLineTrackingGroupId(groupId){
  try{
    const valid = sanitizeLineTargetId(groupId);
    if(!valid) return;
    AUTO_LINE_TRACKING_GROUP_ID = valid;
    await redis.set('bot:line_tracking_group_id', AUTO_LINE_TRACKING_GROUP_ID);
    LAST_LINE_TRACKING.groupId = sanitizeLineTargetId(LINE_TRACKING_GROUP_ID) || AUTO_LINE_TRACKING_GROUP_ID;
    console.log('[LINE-TRACKING] Saved auto groupId=' + AUTO_LINE_TRACKING_GROUP_ID);
  } catch(e){ console.log('saveLineTrackingGroupId error', e.message); }
}
async function getEffectiveLineTrackingGroupId(){
  const envValid = sanitizeLineTargetId(LINE_TRACKING_GROUP_ID);
  if(envValid) return envValid;
  if(LINE_TRACKING_GROUP_ID) console.log('[LINE-TRACKING] WARNING: Invalid LINE_TRACKING_GROUP_ID env="' + LINE_TRACKING_GROUP_ID + '" -> falling back to auto Redis groupId');
  const memValid = sanitizeLineTargetId(AUTO_LINE_TRACKING_GROUP_ID);
  if(memValid) return memValid;
  try{
    const g = await redis.get('bot:line_tracking_group_id');
    const rValid = sanitizeLineTargetId(g);
    if(rValid){
      AUTO_LINE_TRACKING_GROUP_ID = rValid;
      return AUTO_LINE_TRACKING_GROUP_ID;
    }
  } catch(e){}
  return '';
}
async function loadLineCanntAnswersGroupId(){
  try{
    const g = await redis.get('bot:line_canntanswers_group_id');
    const valid = sanitizeLineTargetId(g);
    if(valid){
      AUTO_LINE_CANNTANSWERS_GROUP_ID = valid;
      if(!sanitizeLineTargetId(LINE_CANNTANSWERS_GROUP_ID)) LAST_LINE_CANNTANSWERS.groupId = AUTO_LINE_CANNTANSWERS_GROUP_ID;
    }
  } catch(e){}
}
async function saveLineCanntAnswersGroupId(groupId){
  try{
    const valid = sanitizeLineTargetId(groupId);
    if(!valid) return;
    AUTO_LINE_CANNTANSWERS_GROUP_ID = valid;
    await redis.set('bot:line_canntanswers_group_id', AUTO_LINE_CANNTANSWERS_GROUP_ID);
    LAST_LINE_CANNTANSWERS.groupId = sanitizeLineTargetId(LINE_CANNTANSWERS_GROUP_ID) || AUTO_LINE_CANNTANSWERS_GROUP_ID;
    console.log('[LINE-CANNTANSWERS] Saved auto groupId=' + AUTO_LINE_CANNTANSWERS_GROUP_ID);
  } catch(e){ console.log('saveLineCanntAnswersGroupId error', e.message); }
}
async function getEffectiveLineCanntAnswersGroupId(){
  const envValid = sanitizeLineTargetId(LINE_CANNTANSWERS_GROUP_ID);
  if(envValid) return envValid;
  if(LINE_CANNTANSWERS_GROUP_ID) console.log('[LINE-CANNTANSWERS] WARNING: Invalid LINE_CANNTANSWERS_GROUP_ID env="' + LINE_CANNTANSWERS_GROUP_ID + '" -> falling back to auto Redis groupId');
  const memValid = sanitizeLineTargetId(AUTO_LINE_CANNTANSWERS_GROUP_ID);
  if(memValid) return memValid;
  try{
    const g = await redis.get('bot:line_canntanswers_group_id');
    const rValid = sanitizeLineTargetId(g);
    if(rValid){
      AUTO_LINE_CANNTANSWERS_GROUP_ID = rValid;
      return AUTO_LINE_CANNTANSWERS_GROUP_ID;
    }
  } catch(e){}
  return '';
}
async function getFacebookPageName(pageId){
  const pid = String(pageId || process.env.PAGE_ID || LAST_PAGE_ID || '').trim();
  const cacheKey = pid || 'me';
  if(FB_PAGE_NAME_CACHE.has(cacheKey)) return FB_PAGE_NAME_CACHE.get(cacheKey);
  try{
    const cached = await redis.get('fb:pagename:' + cacheKey);
    if(cached && typeof cached === 'string' && cached.trim()){
      const cleanC = cached.trim();
      FB_PAGE_NAME_CACHE.set(cacheKey, cleanC);
      return cleanC;
    }
  } catch(e){}
  const tokens = [];
  if(PAGE_ACCESS_TOKEN) tokens.push(PAGE_ACCESS_TOKEN);
  if(COMMENT_ACCESS_TOKEN && COMMENT_ACCESS_TOKEN !== PAGE_ACCESS_TOKEN) tokens.push(COMMENT_ACCESS_TOKEN);
  const targets = pid ? [pid, 'me'] : ['me'];
  for(const tgt of targets){
    for(const tok of tokens){
      try{
        const res = await fetch('https://graph.facebook.com/v19.0/' + encodeURIComponent(tgt) + '?fields=name&access_token=' + encodeURIComponent(tok));
        const data = await res.json();
        if(data && !data.error && data.name){
          const pName = String(data.name).trim();
          if(pName){
            FB_PAGE_NAME_CACHE.set(cacheKey, pName);
            try{ await redis.set('fb:pagename:' + cacheKey, pName, { ex: 30 * 24 * 60 * 60 }); } catch(e){}
            console.log('[FB-PAGE] OK name=' + pName);
            return pName;
          }
        }
      } catch(e){}
    }
  }
  return (process.env.PAGE_NAME || LINE_TRACKING_PAGE_NAME || 'อารมณ์ดี Shop').trim();
}
async function getTrackingProfile(senderId){
  try{
    if(!senderId) return null;
    const sid = String(senderId);
    const cached = TRACK_PROFILE_CACHE.get(sid);
    if(cached && (Date.now() - cached.at < TRACK_CACHE_TTL_MS)){
      return cached.data ? Object.assign({}, cached.data) : null;
    }
    const raw = await redis.get('track:' + sid);
    if(!raw){
      setBoundedMap(TRACK_PROFILE_CACHE, sid, { data: null, json: '', at: Date.now() });
      return null;
    }
    const parsed = (typeof raw === 'string') ? JSON.parse(raw) : raw;
    const cleanObj = (parsed && typeof parsed === 'object') ? parsed : null;
    setBoundedMap(TRACK_PROFILE_CACHE, sid, { data: cleanObj ? Object.assign({}, cleanObj) : null, json: cleanObj ? JSON.stringify(cleanObj) : '', at: Date.now() });
    return cleanObj;
  } catch(e){ return null; }
}
async function saveTrackingProfile(senderId, patch){
  try{
    if(!senderId || !patch) return;
    const sid = String(senderId);
    const existing = (await getTrackingProfile(sid)) || {};
    const merged = {
      phone: patch.phone || existing.phone || '',
      phone2: patch.phone2 || existing.phone2 || '',
      name: patch.name || existing.name || '',
      address: patch.address || existing.address || '',
      addressSentAt: patch.addressSentAt || existing.addressSentAt || 0,
      doneAt: patch.doneAt || existing.doneAt || 0,
      addressDateText: patch.addressDateText || existing.addressDateText || '',
      trackingNumber: patch.trackingNumber || existing.trackingNumber || '',
      courier: patch.courier || existing.courier || ''
    };
    if(!merged.phone && !merged.address && !merged.addressDateText && !merged.name && !merged.trackingNumber) return;
    const serialized = JSON.stringify(merged);
    const prevCached = TRACK_PROFILE_CACHE.get(sid);
    setBoundedMap(TRACK_PROFILE_CACHE, sid, { data: Object.assign({}, merged), json: serialized, at: Date.now() });
    if(prevCached && prevCached.json === serialized){
      return;
    }
    await redis.set('track:' + sid, serialized, { ex: TRACKING_PROFILE_SECONDS });
  } catch(e){ console.log('saveTrackingProfile error', e.message); }
}
function cacheTempSlipBuffer(buf, mimeType){
  try{
    if(!buf || !buf.length) return '';
    const cleanMime = (mimeType && /^image\/(jpeg|jpg|png)$/i.test(mimeType)) ? (mimeType.toLowerCase() === 'image/png' ? 'image/png' : 'image/jpeg') : 'image/jpeg';
    const ext = cleanMime === 'image/png' ? '.png' : '.jpg';
    const id = 's' + Date.now() + '_' + Math.random().toString(36).slice(2, 8) + ext;
    TEMP_SLIP_CACHE.set(id, { buf: buf, mimeType: cleanMime, at: Date.now() });
    // ล้างอัตโนมัติใน 15 นาทีเพื่อให้ LINE ดึงรูปสลิปได้ครบไม่หมดอายุก่อน
    setTimeout(function(){ TEMP_SLIP_CACHE.delete(id); }, 15 * 60 * 1000);
    if(TEMP_SLIP_CACHE.size > 30){
      const oldestKey = TEMP_SLIP_CACHE.keys().next().value;
      if(oldestKey) TEMP_SLIP_CACHE.delete(oldestKey);
    }
    return id;
  } catch(e){ return ''; }
}
async function saveFacebookUserName(senderId, fullName, order){
  const clean = String(fullName || '').trim();
  if(!senderId || !clean) return '';
  setBoundedMap(FB_NAME_CACHE, String(senderId), clean);
  if(order) order.fbName = clean;
  try{ await redis.set('fb:name:' + String(senderId), clean, { ex: 30 * 24 * 60 * 60 }); } catch(e){}
  return clean;
}
async function getFacebookUserName(senderId, order, pageId){
  const sid = String(senderId || '').trim();
  if(!sid) return '';
  if(order && order.fbName) return order.fbName;
  if(FB_NAME_CACHE.has(sid)) return FB_NAME_CACHE.get(sid);
  try{
    const cached = await redis.get('fb:name:' + sid);
    if(cached && typeof cached === 'string' && cached.trim()){
      const cName = cached.trim();
      setBoundedMap(FB_NAME_CACHE, sid, cName);
      if(order) order.fbName = cName;
      return cName;
    }
  } catch(e){}

  const tokens = [];
  if(PAGE_ACCESS_TOKEN) tokens.push({ label: 'PAGE', token: PAGE_ACCESS_TOKEN });
  if(COMMENT_ACCESS_TOKEN && COMMENT_ACCESS_TOKEN !== PAGE_ACCESS_TOKEN){
    tokens.push({ label: 'COMMENT', token: COMMENT_ACCESS_TOKEN });
  }
  if(!tokens.length) return '';

  // 1) Direct PSID Profile API (ใช้เฉพาะ first_name,last_name ห้ามใส่ name รวมเพราะ Graph API จะ error #100)
  for(const tk of tokens){
    try{
      const res = await fetch('https://graph.facebook.com/v19.0/' + encodeURIComponent(sid) + '?fields=first_name,last_name&access_token=' + encodeURIComponent(tk.token));
      const data = await res.json();
      if(data && !data.error){
        const full = [data.first_name, data.last_name].filter(Boolean).join(' ').trim();
        if(full){
          console.log('[FB-PROFILE] OK via PSID(' + tk.label + ') -> ' + full);
          return await saveFacebookUserName(sid, full, order);
        }
      } else if(data && data.error){
        console.log('[FB-PROFILE] PSID(' + tk.label + ') error:', data.error.message);
      }
    } catch(e){ console.log('[FB-PROFILE] PSID fail:', e.message); }
  }

  // 2) Conversations API (user_id -> participants.name) ใช้ได้แม้ Profile API ถูกจำกัดสิทธิ์
  const targetPageId = String(pageId || (order && order.pageId) || process.env.PAGE_ID || LAST_PAGE_ID || 'me');
  for(const tk of tokens){
    try{
      const urlC = 'https://graph.facebook.com/v19.0/' + encodeURIComponent(targetPageId) + '/conversations?user_id=' + encodeURIComponent(sid) + '&fields=participants&access_token=' + encodeURIComponent(tk.token);
      const resC = await fetch(urlC);
      const dataC = await resC.json();
      const convs = (dataC && Array.isArray(dataC.data)) ? dataC.data : [];
      for(const conv of convs){
        const parts = (conv && conv.participants && Array.isArray(conv.participants.data)) ? conv.participants.data : [];
        const match = parts.find(function(p){ return p && String(p.id) === sid && p.name; })
          || (targetPageId !== 'me' ? parts.find(function(p){ return p && String(p.id) !== targetPageId && p.name; }) : null);
        if(match && match.name){
          console.log('[FB-PROFILE] OK via Conversations-user_id(' + tk.label + ') -> ' + match.name);
          return await saveFacebookUserName(sid, match.name, order);
        }
      }
      if(dataC && dataC.error) console.log('[FB-PROFILE] Conv-user_id(' + tk.label + ') error:', dataC.error.message);
    } catch(e){ console.log('[FB-PROFILE] Conv-user_id fail:', e.message); }
  }

  // 3) Conversations list scan fallback (ดึง 25 แชทล่าสุดของเพจเพื่อหาชื่อจาก participants)
  for(const tk of tokens){
    try{
      const urlList = 'https://graph.facebook.com/v19.0/' + encodeURIComponent(targetPageId) + '/conversations?platform=messenger&limit=25&fields=participants&access_token=' + encodeURIComponent(tk.token);
      const resL = await fetch(urlList);
      const dataL = await resL.json();
      const convs = (dataL && Array.isArray(dataL.data)) ? dataL.data : [];
      for(const conv of convs){
        const parts = (conv && conv.participants && Array.isArray(conv.participants.data)) ? conv.participants.data : [];
        const match = parts.find(function(p){ return p && String(p.id) === sid && p.name; });
        if(match && match.name){
          console.log('[FB-PROFILE] OK via Conversations-scan(' + tk.label + ') -> ' + match.name);
          return await saveFacebookUserName(sid, match.name, order);
        }
      }
    } catch(e){ console.log('[FB-PROFILE] Conv-scan fail:', e.message); }
  }

  // 4) Direct fields=name (เผื่อบางแอปรองรับเฉพาะฟิลด์ name)
  for(const tk of tokens){
    try{
      const resN = await fetch('https://graph.facebook.com/v19.0/' + encodeURIComponent(sid) + '?fields=name&access_token=' + encodeURIComponent(tk.token));
      const dataN = await resN.json();
      if(dataN && !dataN.error && dataN.name){
        console.log('[FB-PROFILE] OK via PSID-name(' + tk.label + ') -> ' + dataN.name);
        return await saveFacebookUserName(sid, dataN.name, order);
      }
    } catch(e){}
  }

  console.log('[FB-PROFILE] All lookup methods failed for senderId=' + sid);
  return '';
}
async function checkUpstash(){ try{ const r = await redis.ping(); return (r === 'PONG' || !!r); }catch(e){ return false; } }
loadStats();
loadLineGroupId();
loadLineSlipGroupId();
loadLineTrackingGroupId();
loadLineCanntAnswersGroupId();
function escHtml(s){ return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

async function sendOrderToLineGroup(summaryText, order, opts){
  const nowStr = new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' });
  try{
    if(!summaryText) return { ok: false, reason: 'empty_summary' };
    const force = !!(opts && opts.force);
    const prefix = (opts && opts.prefix) ? String(opts.prefix) : '';
    if(!force && order && order.lineSent) return { ok: true, skipped: true };
    const targetGroupId = await getEffectiveLineGroupId();
    if(!LINE_CHANNEL_ACCESS_TOKEN){
      LAST_LINE = { time: nowStr, status: 'ข้าม (ยังไม่ได้ใส่ LINE_CHANNEL_ACCESS_TOKEN)', groupId: targetGroupId || '-', detail: 'missing token' };
      console.log('[LINE] skipped: missing LINE_CHANNEL_ACCESS_TOKEN');
      return { ok: false, reason: 'missing_token' };
    }
    if(!targetGroupId){
      LAST_LINE = { time: nowStr, status: 'ข้าม (ยังไม่มี Group ID — เชิญบอทเข้ากลุ่ม LINE หรือใส่ LINE_GROUP_ID)', groupId: '-', detail: 'missing group_id' };
      console.log('[LINE] skipped: missing LINE_GROUP_ID');
      return { ok: false, reason: 'missing_group_id' };
    }
    const fullText = prefix ? (prefix + '\n' + String(summaryText)) : String(summaryText);
    const res = await fetch('https://api.line.me/v2/bot/message/push', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + LINE_CHANNEL_ACCESS_TOKEN
      },
      body: JSON.stringify({
        to: targetGroupId,
        messages: [{ type: 'text', text: fullText.slice(0, 4900) }]
      })
    });
    const rawBody = await res.text();
    let parsed = {};
    try{ parsed = rawBody ? JSON.parse(rawBody) : {}; } catch(e){ parsed = { raw: rawBody }; }
    if(!res.ok){
      const errDetail = (parsed && parsed.message) ? parsed.message : ('HTTP ' + res.status + ' ' + rawBody.slice(0, 160));
      LAST_LINE = { time: nowStr, status: 'ส่งไม่สำเร็จ ❌', groupId: targetGroupId, detail: errDetail };
      console.log('[LINE] push error', res.status, errDetail);
      return { ok: false, error: errDetail };
    }
    if(order) order.lineSent = true;
    STATS.lineSent = (STATS.lineSent || 0) + 1;
    saveStats();
    LAST_LINE = { time: nowStr, status: 'ส่งเข้ากลุ่ม LINE สำเร็จ ✅', groupId: targetGroupId, detail: fullText.slice(0, 80).replace(/\n/g, ' ') };
    console.log('[LINE] Order summary pushed OK to group=' + targetGroupId);
    return { ok: true };
  } catch(e){
    LAST_LINE = { time: nowStr, status: 'ส่งไม่สำเร็จ (network)', groupId: LINE_GROUP_ID || AUTO_LINE_GROUP_ID || '-', detail: e.message };
    console.log('[LINE] push fail', e.message);
    return { ok: false, error: e.message };
  }
}
async function sendLineAlert(alertText){
  return await sendOrderToLineGroup(alertText, null, { force: true });
}
const PENDING_LINE_ORDERS = new Map();
const LINE_ORDER_TIMERS = new Map();

function clearPendingLineOrderTimer(senderId){
  const sid = String(senderId || '');
  if(LINE_ORDER_TIMERS.has(sid)){
    clearTimeout(LINE_ORDER_TIMERS.get(sid));
    LINE_ORDER_TIMERS.delete(sid);
  }
}
async function removePendingLineOrder(senderId, forceRedis){
  const sid = String(senderId || '');
  if(!sid) return;
  clearPendingLineOrderTimer(sid);
  const hadLocal = PENDING_LINE_ORDERS.delete(sid);
  if(hadLocal || forceRedis){
    try{ await redis.hdel(PENDING_LINE_ORDER_KEY, sid); } catch(e){ console.log('[LINE-DELAY] hdel err', e.message); }
  }
}
function armPendingLineOrderTimer(senderId, payload){
  const sid = String(senderId || '');
  if(!sid || !payload) return;
  clearPendingLineOrderTimer(sid);
  const remaining = Math.max(1000, (Number(payload.sendAt || 0) - Date.now()));
  const delay = Math.min(remaining, 2147483000);
  LINE_ORDER_TIMERS.set(sid, setTimeout(function(){
    LINE_ORDER_TIMERS.delete(sid);
    flushPendingLineOrderIfDue(sid, payload.createdAt);
  }, delay));
}
async function schedulePendingLineOrder(senderId, order, summaryText, opts){
  const sid = String(senderId || '');
  if(!sid || !summaryText) return { ok: false, reason: 'empty_summary' };
  if(LINE_ORDER_DELAY_MS <= 0){
    await removePendingLineOrder(sid, !!(order && order.linePending));
    if(order){ order.linePending = false; order.linePendingAt = 0; }
    return await sendOrderToLineGroup(summaryText, order, opts || null);
  }
  const now = Date.now();
  const payload = {
    summary: String(summaryText),
    prefix: (opts && opts.prefix) ? String(opts.prefix) : '',
    force: !!(opts && opts.force),
    sendAt: now + LINE_ORDER_DELAY_MS,
    createdAt: now,
    doneAt: Number((order && order.doneAt) || now),
    retries: 0
  };
  if(order){
    order.lineSent = false;
    order.linePending = true;
    order.linePendingAt = now;
  }
  PENDING_LINE_ORDERS.set(sid, payload);
  armPendingLineOrderTimer(sid, payload);
  try{
    await redis.hset(PENDING_LINE_ORDER_KEY, { [sid]: JSON.stringify(payload) });
  } catch(e){
    console.log('[LINE-DELAY] hset err', e.message);
  }
  const waitLabel = LINE_ORDER_DELAY_MS >= 60000 ? (Math.round(LINE_ORDER_DELAY_MS / 60000) + ' นาที') : (Math.round(LINE_ORDER_DELAY_MS / 1000) + ' วินาที');
  const nowStr = new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' });
  const activeGrp = sanitizeLineTargetId(LINE_GROUP_ID) || sanitizeLineTargetId(AUTO_LINE_GROUP_ID) || '-';
  LAST_LINE = {
    time: nowStr,
    status: 'รอชะลอส่งเข้ากลุ่ม LINE (' + waitLabel + ') ⏳',
    groupId: activeGrp,
    detail: (payload.prefix ? (payload.prefix + ' ') : '') + String(summaryText).slice(0, 70).replace(/\n/g, ' ')
  };
  console.log('[LINE-DELAY] Scheduled LINE push in ' + waitLabel + ' for customer=' + sid);
  return { ok: true, delayed: true, sendAt: payload.sendAt };
}
async function flushPendingLineOrderIfDue(senderId, expectedCreatedAt){
  const sid = String(senderId || '');
  if(!sid) return;
  const currentPending = PENDING_LINE_ORDERS.get(sid);
  if(!currentPending || (expectedCreatedAt && currentPending.createdAt !== expectedCreatedAt)){
    return;
  }
  if(chatBatchLock.has(sid) || chatBatchTimers.has(sid)){
    clearPendingLineOrderTimer(sid);
    LINE_ORDER_TIMERS.set(sid, setTimeout(function(){
      LINE_ORDER_TIMERS.delete(sid);
      flushPendingLineOrderIfDue(sid, expectedCreatedAt);
    }, 35 * 1000));
    console.log('[LINE-DELAY] Customer is typing/batching -> deferred 35s customer=' + sid);
    return;
  }
  if(await isBotPaused(sid)){
    console.log('[LINE-DELAY] Skipped (bot paused) customer=' + sid);
    await removePendingLineOrder(sid, true);
    return;
  }
  chatBatchLock.add(sid);
  try{
    const pending = PENDING_LINE_ORDERS.get(sid);
    if(!pending || (expectedCreatedAt && pending.createdAt !== expectedCreatedAt)){
      return;
    }
    if(Date.now() < Number(pending.sendAt || 0) - 1000){
      armPendingLineOrderTimer(sid, pending);
      return;
    }
    const st = await getState(sid);
    const o = st.order || {};
    const changedOrCancelled = !!o.declined || o.stage !== 'done' || (!pending.force && !!o.lineSent) || (o.doneAt && pending.doneAt && Number(o.doneAt) !== Number(pending.doneAt));
    if(changedOrCancelled){
      console.log('[LINE-DELAY] Cancelled before push (stage=' + o.stage + ' declined=' + (!!o.declined) + ' lineSent=' + (!!o.lineSent) + ') customer=' + sid);
      await removePendingLineOrder(sid, true);
      o.linePending = false;
      o.linePendingAt = 0;
      await saveState(sid, st, { silent: true });
      return;
    }
    const summaryToSend = pending.summary || formatOrderSummary(o);
    const r = await sendOrderToLineGroup(summaryToSend, o, { force: !!pending.force, prefix: pending.prefix || '' });
    if(r && r.ok){
      await removePendingLineOrder(sid, true);
      o.lineSent = true;
      o.linePending = false;
      o.linePendingAt = 0;
      await saveState(sid, st, { silent: true });
      console.log('[LINE-DELAY] Delayed LINE push completed OK customer=' + sid);
      return;
    }
    const isPermanentSkip = r && (r.reason === 'missing_token' || r.reason === 'missing_group_id' || r.reason === 'empty_summary');
    if(!isPermanentSkip && (pending.retries || 0) < 3){
      pending.retries = (pending.retries || 0) + 1;
      pending.sendAt = Date.now() + 60 * 1000;
      PENDING_LINE_ORDERS.set(sid, pending);
      armPendingLineOrderTimer(sid, pending);
      console.log('[LINE-DELAY] Push failed -> retry #' + pending.retries + ' in 60s customer=' + sid);
      return;
    }
    await removePendingLineOrder(sid, true);
    o.linePending = false;
    o.linePendingAt = 0;
    await saveState(sid, st, { silent: true });
  } catch(err){
    console.log('[LINE-DELAY] flush err customer=' + sid, err.message);
  } finally {
    chatBatchLock.delete(sid);
  }
}
async function scanPendingLineOrdersOnBoot(){
  try{
    const raw = await redis.hgetall(PENDING_LINE_ORDER_KEY);
    if(!raw || typeof raw !== 'object') return;
    const now = Date.now();
    for(const sid of Object.keys(raw)){
      let payload = raw[sid];
      if(typeof payload === 'string'){
        try{ payload = JSON.parse(payload); } catch(e){ payload = null; }
      }
      if(!payload || !payload.summary || !payload.sendAt){
        try{ await redis.hdel(PENDING_LINE_ORDER_KEY, sid); } catch(e){}
        continue;
      }
      PENDING_LINE_ORDERS.set(sid, payload);
      if(now >= Number(payload.sendAt)){
        await flushPendingLineOrderIfDue(sid, payload.createdAt);
      } else {
        armPendingLineOrderTimer(sid, payload);
      }
    }
  } catch(e){
    console.log('[LINE-DELAY] boot scan err', e.message);
  }
}
setTimeout(scanPendingLineOrdersOnBoot, 10 * 1000);
async function sendSlipToLineGroup(slipInfo, order, senderId, opts){
  const nowStr = new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' });
  try{
    const targetGroupId = await getEffectiveLineSlipGroupId();
    if(!LINE_SLIP_CHANNEL_ACCESS_TOKEN){
      LAST_LINE_SLIP = { time: nowStr, status: 'ข้าม (ยังไม่ได้ใส่ LINE_SLIP_CHANNEL_ACCESS_TOKEN)', groupId: targetGroupId || '-', detail: 'missing token' };
      console.log('[LINE-SLIP] skipped: missing LINE_SLIP_CHANNEL_ACCESS_TOKEN');
      return { ok: false, reason: 'missing_token' };
    }
    if(!targetGroupId){
      LAST_LINE_SLIP = { time: nowStr, status: 'ข้าม (ยังไม่มี Group ID — เชิญบอท โทนี่ ส่งสลิป เข้ากลุ่มแล้วพิมพ์ทัก 1 ครั้ง หรือใส่ LINE_SLIP_GROUP_ID)', groupId: '-', detail: 'missing group_id' };
      console.log('[LINE-SLIP] skipped: missing LINE_SLIP_GROUP_ID');
      return { ok: false, reason: 'missing_group_id' };
    }
    const expectedTotal = (opts && typeof opts.expectedTotal === 'number') ? opts.expectedTotal : Number((order && order.total) || 0);
    const slipAmt = (slipInfo && slipInfo.amount !== null && slipInfo.amount !== undefined) ? slipInfo.amount : null;
    const pageIdForName = (opts && opts.pageId) || (order && order.pageId) || LAST_PAGE_ID || '';
    const fbName = await getFacebookUserName(senderId, order, pageIdForName);
    const custName = fbName || ((order && order.name) ? cleanName(order.name) : '-');
    const displayPhone = (order && order.phone) ? order.phone : '-';
    const displayProd = (order && order.qty) ? (formatCodesByProduct(order.codes, order.colors, order) + ' (' + order.qty + ' ชุด)') : '-';
    const caption = 'ชื่อเฟส: ' + custName
      + '\n\nเบอร์: ' + displayPhone
      + '\n\nสินค้า: ' + displayProd
      + '\n\nยอดสลิป: ' + (slipAmt !== null ? (slipAmt + ' บาท') : 'อ่านไม่ออก')
      + (expectedTotal > 0 ? (' | ยอดออเดอร์: ' + expectedTotal + ' บาท') : '')
      + '\n\nบัญชีปลายทาง: ' + (slipInfo && slipInfo.recipientMatch ? 'ตรง (พิพัฒน์ รู้ประกอบกิจ) ✅' : ('ตรวจสอบอีกครั้ง (' + ((slipInfo && slipInfo.recipientText) || '-') + ')'));

    // ใช้ proxy-url ของ Render ก่อน (ลงท้าย .jpg/.png แน่นอน LINE ดึงรูปได้ 100% ไม่ติดบล็อก fbcdn) และมี fb-url เป็นตัวสำรอง
    const proxyUrl = (slipInfo && slipInfo.slipCacheId && TEMP_SLIP_CACHE.has(slipInfo.slipCacheId) && BASE_URL && /^https:\/\//i.test(BASE_URL)) ? (BASE_URL + '/slip-img/' + encodeURIComponent(slipInfo.slipCacheId)) : '';
    const directUrl = (slipInfo && slipInfo.imageUrl && /^https:\/\//i.test(slipInfo.imageUrl) && slipInfo.imageUrl.length <= 1950) ? slipInfo.imageUrl : '';
    const urlsToTry = [];
    if(proxyUrl) urlsToTry.push({ mode: 'proxy-url', url: proxyUrl });
    if(directUrl) urlsToTry.push({ mode: 'fb-url', url: directUrl });

    async function pushMessages(messages){
      const res = await fetch('https://api.line.me/v2/bot/message/push', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + LINE_SLIP_CHANNEL_ACCESS_TOKEN
        },
        body: JSON.stringify({ to: targetGroupId, messages: messages })
      });
      const rawBody = await res.text();
      let parsed = {};
      try{ parsed = rawBody ? JSON.parse(rawBody) : {}; } catch(e){ parsed = { raw: rawBody }; }
      return { ok: res.ok, status: res.status, detail: (parsed && parsed.message) ? parsed.message : ('HTTP ' + res.status + ' ' + rawBody.slice(0, 160)) };
    }

    let lastErr = '';
    for(const item of urlsToTry){
      const r = await pushMessages([
        { type: 'image', originalContentUrl: item.url, previewImageUrl: item.url },
        { type: 'text', text: caption.slice(0, 4900) }
      ]);
      if(r.ok){
        STATS.lineSlipSent = (STATS.lineSlipSent || 0) + 1;
        saveStats();
        LAST_LINE_SLIP = { time: nowStr, status: 'ส่งสลิปเข้ากลุ่ม LINE สำเร็จ ✅ (' + item.mode + ')', groupId: targetGroupId, detail: custName + ' | ยอด ' + (slipAmt !== null ? slipAmt : '-') };
        console.log('[LINE-SLIP] Slip image+caption pushed OK (' + item.mode + ') to group=' + targetGroupId);
        return { ok: true, mode: item.mode };
      }
      lastErr = r.detail;
      console.log('[LINE-SLIP] push image error (' + item.mode + ') to=' + targetGroupId, r.status, r.detail);
    }

    // สำรองสุดท้าย: ถ้ารูปส่งไม่ได้ทั้ง 2 ทาง ให้ส่งข้อความแจ้งเตือนพร้อมรายละเอียดเข้ากลุ่มสลิปแทน
    const rFallback = await pushMessages([{ type: 'text', text: caption.slice(0, 4900) }]);
    if(rFallback.ok){
      STATS.lineSlipSent = (STATS.lineSlipSent || 0) + 1;
      saveStats();
      LAST_LINE_SLIP = { time: nowStr, status: 'ส่งข้อความสลิปสำเร็จ (รูปติดขัด: ' + (lastErr || 'no url') + ')', groupId: targetGroupId, detail: custName };
      return { ok: true, mode: 'text-only' };
    }
    LAST_LINE_SLIP = { time: nowStr, status: 'ส่งไม่สำเร็จ ❌', groupId: targetGroupId, detail: rFallback.detail || lastErr };
    console.log('[LINE-SLIP] fallback push error to=' + targetGroupId, rFallback.detail);
    return { ok: false, error: rFallback.detail || lastErr };
  } catch(e){
    LAST_LINE_SLIP = { time: nowStr, status: 'ส่งไม่สำเร็จ (network)', groupId: LINE_SLIP_GROUP_ID || AUTO_LINE_SLIP_GROUP_ID || '-', detail: e.message };
    console.log('[LINE-SLIP] push fail', e.message);
    return { ok: false, error: e.message };
  }
}
async function sendTrackingToLineGroup(senderId, order, opts){
  const nowStr = new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' });
  try{
    const targetGroupId = await getEffectiveLineTrackingGroupId();
    const trackProfile = await getTrackingProfile(senderId);
    const extraPhone = (opts && opts.phone) ? String(opts.phone).trim() : '';
    const phone = extraPhone || (order && order.phone) || (trackProfile && trackProfile.phone) || '';
    const rawDateText = (opts && opts.dateText)
      || (order && order.addressDateText)
      || (trackProfile && trackProfile.addressDateText)
      || (order && order.addressSentAt ? formatThaiShortDate(order.addressSentAt) : '')
      || (trackProfile && trackProfile.addressSentAt ? formatThaiShortDate(trackProfile.addressSentAt) : '')
      || (order && order.doneAt ? formatThaiShortDate(order.doneAt) : '');
    let line1 = phone;
    if(!line1){
      const pageIdForName = (opts && opts.pageId) || (order && order.pageId) || LAST_PAGE_ID || '';
      const fbName = await getFacebookUserName(senderId, order, pageIdForName);
      line1 = fbName || (order && order.name ? cleanName(order.name) : '') || (trackProfile && trackProfile.name ? cleanName(trackProfile.name) : '') || 'ไม่พบเบอร์';
    }
    const line2 = rawDateText ? (rawDateText + ' ' + LINE_TRACKING_PAGE_NAME) : ('ไม่พบวันที่ ' + LINE_TRACKING_PAGE_NAME);
    const msgText = line1 + '\n' + line2 + '\nขอเลขพัสดุจ้า';

    const rPush = await pushTextToLineTrackingGroup(msgText, 'ส่งแจ้งตามของสำเร็จ ✅', '[LINE-TRACKING]', targetGroupId);
    rPush.hasPhone = !!phone;
    rPush.msgText = msgText;
    return rPush;
  } catch(e){
    LAST_LINE_TRACKING = { time: nowStr, status: 'ส่งไม่สำเร็จ (network)', groupId: LINE_TRACKING_GROUP_ID || AUTO_LINE_TRACKING_GROUP_ID || '-', detail: e.message };
    console.log('[LINE-TRACKING] push fail', e.message);
    return { ok: false, error: e.message, hasPhone: false };
  }
}
async function pushTextToLineTrackingGroup(msgText, okLabel, logTag, preResolvedGroupId){
  const nowStr = new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' });
  const targetGroupId = (typeof preResolvedGroupId === 'string') ? preResolvedGroupId : await getEffectiveLineTrackingGroupId();
  if(!LINE_TRACKING_CHANNEL_ACCESS_TOKEN){
    LAST_LINE_TRACKING = { time: nowStr, status: 'ข้าม (ยังไม่ได้ใส่ LINE_TRACKING_CHANNEL_ACCESS_TOKEN)', groupId: targetGroupId || '-', detail: msgText.replace(/\n/g, ' | ') };
    console.log(logTag + ' skipped: missing LINE_TRACKING_CHANNEL_ACCESS_TOKEN');
    return { ok: false, reason: 'missing_token' };
  }
  if(!targetGroupId){
    LAST_LINE_TRACKING = { time: nowStr, status: 'ข้าม (ยังไม่มี Group ID — เชิญบอท บี้ ตามของ เข้ากลุ่มแล้วพิมพ์ทัก 1 ครั้ง หรือใส่ LINE_TRACKING_GROUP_ID)', groupId: '-', detail: msgText.replace(/\n/g, ' | ') };
    console.log(logTag + ' skipped: missing LINE_TRACKING_GROUP_ID');
    return { ok: false, reason: 'missing_group_id' };
  }
  const res = await fetch('https://api.line.me/v2/bot/message/push', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer ' + LINE_TRACKING_CHANNEL_ACCESS_TOKEN
    },
    body: JSON.stringify({
      to: targetGroupId,
      messages: [{ type: 'text', text: String(msgText || '').slice(0, 4900) }]
    })
  });
  const rawBody = await res.text();
  let parsed = {};
  try{ parsed = rawBody ? JSON.parse(rawBody) : {}; } catch(e){ parsed = { raw: rawBody }; }
  if(!res.ok){
    const errDetail = (parsed && parsed.message) ? parsed.message : ('HTTP ' + res.status + ' ' + rawBody.slice(0, 160));
    LAST_LINE_TRACKING = { time: nowStr, status: 'ส่งไม่สำเร็จ ❌', groupId: targetGroupId, detail: errDetail };
    console.log(logTag + ' push error', res.status, errDetail);
    return { ok: false, error: errDetail };
  }
  STATS.lineTrackingSent = (STATS.lineTrackingSent || 0) + 1;
  saveStats();
  LAST_LINE_TRACKING = { time: nowStr, status: okLabel, groupId: targetGroupId, detail: String(msgText || '').replace(/\n/g, ' | ') };
  console.log(logTag + ' Pushed OK to group=' + targetGroupId + ' -> ' + String(msgText || '').replace(/\n/g, ' | '));
  return { ok: true };
}
async function sendTrackingPhoneCorrectionToLineGroup(oldPhone, newPhone){
  const nowStr = new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' });
  try{
    const oldClean = String(oldPhone || '').trim() || 'ไม่พบเบอร์เดิม';
    const newClean = String(newPhone || '').trim();
    const msgText = 'ลค.ที่ตามของเบอร์นี้ ' + oldClean + ' ให้เบอร์ผิด ต้องแก้เป็นเบอร์ ' + newClean + ' ครับผม';
    return await pushTextToLineTrackingGroup(msgText, 'ส่งแจ้งแก้เบอร์ตามของสำเร็จ ✅', '[LINE-TRACKING-FIX]');
  } catch(e){
    LAST_LINE_TRACKING = { time: nowStr, status: 'ส่งไม่สำเร็จ (network)', groupId: LINE_TRACKING_GROUP_ID || AUTO_LINE_TRACKING_GROUP_ID || '-', detail: e.message };
    console.log('[LINE-TRACKING-FIX] push fail', e.message);
    return { ok: false, error: e.message };
  }
}
async function sendCanntAnswersToLineGroup(senderId, order, questionText, pageId){
  const nowStr = new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' });
  try{
    const targetGroupId = await getEffectiveLineCanntAnswersGroupId();
    const pid = pageId || (order && order.pageId) || LAST_PAGE_ID || '';
    const fbName = (await getFacebookUserName(senderId, order, pid)) || ((order && order.name) ? cleanName(order.name) : '') || senderId || '-';
    const pageName = await getFacebookPageName(pid);
    const cleanQ = String(questionText || '').trim().slice(0, 1000) || '-';
    const msgText = 'ชื่อเฟส: ' + fbName
      + '\n\nชื่อเพจ: ' + pageName
      + '\n\nคำถาม: ' + cleanQ;

    if(!LINE_CANNTANSWERS_CHANNEL_ACCESS_TOKEN){
      LAST_LINE_CANNTANSWERS = { time: nowStr, status: 'ข้าม (ยังไม่ได้ใส่ LINE_CANNTANSWERS_CHANNEL_ACCESS_TOKEN)', groupId: targetGroupId || '-', detail: msgText.replace(/\n/g, ' | ') };
      console.log('[LINE-CANNTANSWERS] skipped: missing LINE_CANNTANSWERS_CHANNEL_ACCESS_TOKEN');
      return { ok: false, reason: 'missing_token' };
    }
    if(!targetGroupId){
      LAST_LINE_CANNTANSWERS = { time: nowStr, status: 'ข้าม (ยังไม่มี Group ID — เชิญบอทเข้ากลุ่มแล้วพิมพ์ทัก 1 ครั้ง หรือใส่ LINE_CANNTANSWERS_GROUP_ID)', groupId: '-', detail: msgText.replace(/\n/g, ' | ') };
      console.log('[LINE-CANNTANSWERS] skipped: missing LINE_CANNTANSWERS_GROUP_ID');
      return { ok: false, reason: 'missing_group_id' };
    }
    const res = await fetch('https://api.line.me/v2/bot/message/push', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + LINE_CANNTANSWERS_CHANNEL_ACCESS_TOKEN
      },
      body: JSON.stringify({
        to: targetGroupId,
        messages: [{ type: 'text', text: msgText.slice(0, 4900) }]
      })
    });
    const rawBody = await res.text();
    let parsed = {};
    try{ parsed = rawBody ? JSON.parse(rawBody) : {}; } catch(e){ parsed = { raw: rawBody }; }
    if(!res.ok){
      const errDetail = (parsed && parsed.message) ? parsed.message : ('HTTP ' + res.status + ' ' + rawBody.slice(0, 160));
      LAST_LINE_CANNTANSWERS = { time: nowStr, status: 'ส่งไม่สำเร็จ ❌', groupId: targetGroupId, detail: errDetail };
      console.log('[LINE-CANNTANSWERS] push error to=' + targetGroupId, res.status, errDetail);
      return { ok: false, error: errDetail };
    }
    STATS.lineCanntAnswersSent = (STATS.lineCanntAnswersSent || 0) + 1;
    saveStats();
    LAST_LINE_CANNTANSWERS = { time: nowStr, status: 'ส่งแจ้งตอบไม่ได้สำเร็จ ✅', groupId: targetGroupId, detail: fbName + ' | ' + cleanQ.slice(0, 60).replace(/\n/g, ' ') };
    console.log('[LINE-CANNTANSWERS] Pushed OK to group=' + targetGroupId + ' -> ' + msgText.replace(/\n/g, ' | '));
    return { ok: true };
  } catch(e){
    LAST_LINE_CANNTANSWERS = { time: nowStr, status: 'ส่งไม่สำเร็จ (network)', groupId: LINE_CANNTANSWERS_GROUP_ID || AUTO_LINE_CANNTANSWERS_GROUP_ID || '-', detail: e.message };
    console.log('[LINE-CANNTANSWERS] push fail', e.message);
    return { ok: false, error: e.message };
  }
}

async function fetchCommentAuthor(commentId){
  try{
    if(!commentId || !COMMENT_ACCESS_TOKEN) return null;
    const res = await fetch('https://graph.facebook.com/v19.0/' + encodeURIComponent(commentId) + '?fields=from&access_token=' + encodeURIComponent(COMMENT_ACCESS_TOKEN));
    const data = await res.json();
    if(data && data.from) return data.from;
  } catch(e){ console.log('[COMMENT-AUTHOR] fail', e.message); }
  return null;
}
async function markCommentHandled(commentId){
  if(!commentId) return;
  const cid = String(commentId);
  handledCommentIds.add(cid);
  if(handledCommentIds.size > 1000){
    const firstKey = handledCommentIds.values().next().value;
    if(firstKey) handledCommentIds.delete(firstKey);
  }
  try{ await redis.set('comment:done:' + cid, '1', { ex: 7 * 24 * 60 * 60 }); } catch(e){}
}
async function replyToComment(commentId, text){
  try{
    const res = await fetch('https://graph.facebook.com/v19.0/' + encodeURIComponent(commentId) + '/comments?access_token=' + encodeURIComponent(COMMENT_ACCESS_TOKEN), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: String(text || '').slice(0, 7500) })
    });
    const data = await res.json();
    if(data && data.error){
      const errMsg = (data.error.message || JSON.stringify(data.error)) + (data.error.code ? (' (code ' + data.error.code + ')') : '');
      console.log('[COMMENT-REPLY] error', JSON.stringify(data.error));
      return { ok: false, error: errMsg };
    }
    if(data && data.id) await markCommentHandled(data.id);
    STATS.commentReplied = (STATS.commentReplied || 0) + 1;
    saveStats();
    console.log('[COMMENT-REPLY] OK commentId=' + commentId + ' replyId=' + (data && data.id ? data.id : '-'));
    return { ok: true, id: data && data.id };
  } catch(e){
    console.log('[COMMENT-REPLY] fail', e.message);
    return { ok: false, error: e.message };
  }
}
async function verifyCommentMention(replyId, fromId){
  try{
    if(!replyId || !fromId || !COMMENT_ACCESS_TOKEN) return { ok: false };
    const res = await fetch('https://graph.facebook.com/v19.0/' + encodeURIComponent(replyId) + '?fields=message,message_tags&access_token=' + encodeURIComponent(COMMENT_ACCESS_TOKEN));
    const data = await res.json();
    if(!data || data.error) return { ok: false };
    const hasTags = Array.isArray(data.message_tags) && data.message_tags.length > 0;
    const rawToken = '@[' + String(fromId) + ']';
    const hasRawToken = typeof data.message === 'string' && data.message.includes(rawToken);
    return { ok: true, converted: hasTags || !hasRawToken, hasTags: hasTags, hasRawToken: hasRawToken };
  } catch(e){
    console.log('[COMMENT-TAG] verify fail', e.message);
    return { ok: false };
  }
}
async function editComment(replyId, text){
  try{
    if(!replyId || !COMMENT_ACCESS_TOKEN) return false;
    const res = await fetch('https://graph.facebook.com/v19.0/' + encodeURIComponent(replyId) + '?access_token=' + encodeURIComponent(COMMENT_ACCESS_TOKEN), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: String(text || '').slice(0, 7500) })
    });
    const data = await res.json();
    if(data && data.error){
      console.log('[COMMENT-EDIT] error', JSON.stringify(data.error));
      return false;
    }
    console.log('[COMMENT-EDIT] OK replyId=' + replyId);
    return true;
  } catch(e){
    console.log('[COMMENT-EDIT] fail', e.message);
    return false;
  }
}
async function sendPrivateReplyToComment(commentId, text, pageId){
  const tokensToTry = [];
  if(COMMENT_ACCESS_TOKEN) tokensToTry.push({ name: 'COMMENT_ACCESS_TOKEN', token: COMMENT_ACCESS_TOKEN });
  if(PAGE_ACCESS_TOKEN && PAGE_ACCESS_TOKEN !== COMMENT_ACCESS_TOKEN){
    tokensToTry.push({ name: 'PAGE_ACCESS_TOKEN', token: PAGE_ACCESS_TOKEN });
  }
  if(!tokensToTry.length) return { ok: false, error: 'missing token' };
  const target = pageId ? encodeURIComponent(String(pageId)) : 'me';
  let lastErr = 'unknown error';
  for(const item of tokensToTry){
    try{
      const res = await fetch('https://graph.facebook.com/v19.0/' + target + '/messages?access_token=' + encodeURIComponent(item.token), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipient: { comment_id: String(commentId) },
          message: { text: String(text || '').slice(0, 1900) }
        })
      });
      const data = await res.json();
      if(data && data.error){
        lastErr = (data.error.message || JSON.stringify(data.error)) + (data.error.code ? (' (code ' + data.error.code + (data.error.error_subcode ? '/' + data.error.error_subcode : '') + ')') : '');
        console.log('[COMMENT-INBOX] error (' + item.name + ')', JSON.stringify(data.error));
        continue;
      }
      STATS.commentPrivateSent = (STATS.commentPrivateSent || 0) + 1;
      saveStats();
      console.log('[COMMENT-INBOX] OK (' + item.name + ') commentId=' + commentId + ' recipient=' + (data && data.recipient_id ? data.recipient_id : '-'));
      return { ok: true, data: data };
    } catch(e){
      lastErr = e.message;
      console.log('[COMMENT-INBOX] fail (' + item.name + ')', e.message);
    }
  }
  return { ok: false, error: lastErr };
}
async function hideComment(commentId){
  try{
    const res = await fetch('https://graph.facebook.com/v19.0/' + encodeURIComponent(commentId) + '?access_token=' + encodeURIComponent(COMMENT_ACCESS_TOKEN), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_hidden: true })
    });
    const data = await res.json();
    if(data && data.error){
      const errMsg = (data.error.message || JSON.stringify(data.error)) + (data.error.code ? (' (code ' + data.error.code + ')') : '');
      console.log('[COMMENT-HIDE] error', JSON.stringify(data.error));
      return { ok: false, error: errMsg };
    }
    STATS.commentHidden = (STATS.commentHidden || 0) + 1;
    saveStats();
    console.log('[COMMENT-HIDE] OK commentId=' + commentId);
    return { ok: true };
  } catch(e){
    console.log('[COMMENT-HIDE] fail', e.message);
    return { ok: false, error: e.message };
  }
}
function isAddressComment(text){
  if(!text) return false;
  const s = normalizeText(text).trim();
  if(!s) return false;
  // 1) มีเบอร์โทรศัพท์ (ครบ 10 หลัก หรือพิมพ์ตก/เกิน 6-14 หลัก) -> ซ่อนและดึงเข้าแชททันทีเพื่อความปลอดภัย
  if(extractPhones(s).length > 0 || getPhoneLengthIssue(s) !== null) return true;
  // 2) นับองค์ประกอบที่อยู่จริง (ป้องกันจับคำถามทั่วไปเช่น "ส่งต่างจังหวัดกี่วันถึง", "ร้านอยู่กทมไหม", "01/05")
  let score = 0;
  const hasHouseWord = /(?:บ้านเลขที่|เลขที่)\s*\d+/.test(s);
  const hasSlashHouse = /(?:^|\s)\d{1,4}\/\d{1,4}(?:\s|$)/.test(s);
  const hasMoo = /ม\.\s*\d+|หมู่(?:ที่)?\s*\d+/.test(s);
  const hasTambon = /(?:ต\.|ตำบล)\s*[ก-ฮเ-ไ][ก-ฮะ-์]+|(?:^|\s)ต\s+[ก-ฮเ-ไ][ก-ฮะ-์]+|แขวง\s*[ก-ฮเ-ไ][ก-ฮะ-์]+/.test(s);
  const hasAmphoe = /(?:อ\.|อำเภอ)\s*[ก-ฮเ-ไ][ก-ฮะ-์]+|(?:^|\s)อ\s+[ก-ฮเ-ไ][ก-ฮะ-์]+|เขต\s*[ก-ฮเ-ไ][ก-ฮะ-์]+/.test(s);
  const hasProvince = /(?:จ\.|จังหวัด)\s*[ก-ฮเ-ไ][ก-ฮะ-์]+|(?:^|\s)จ\s+[ก-ฮเ-ไ][ก-ฮะ-์]+/.test(s);
  const hasRoadSoi = /(?:ซ\.|ซอย|ถ\.|ถนน)\s*[ก-ฮเ-ไ0-9]{2,}/.test(s);
  const hasZip = /(?:^|\s|[ก-ฮะ-์.])[1-9]\d{4}(?:$|\s)/.test(s);
  const hasBkk = s.includes('กทม') || s.includes('กรุงเทพ');
  if(hasHouseWord) score += 2;
  if(hasMoo) score += 2;
  if(hasTambon) score += 2;
  if(hasAmphoe) score += 2;
  if(hasProvince) score += 1;
  if(hasRoadSoi) score += 1;
  if(hasZip) score += 2;
  if(hasSlashHouse && (score >= 1 || s.length >= 25)) score += 2;
  if(hasBkk && score >= 1) score += 1;
  return score >= 3;
}
function isNegativeCommentByKeywords(text){
  if(!text) return false;
  const s = normalizeText(text).trim().toLowerCase();
  if(!s) return false;
  // กลุ่ม 1: คำแง่ลบชัดเจน (ซ่อนทันทีแม้มีเครื่องหมายคำถาม)
  const strongNegatives = [
    'ไม่ตรงปก','ไม่ตงปก','ไม่เหมือนในรูป','ไม่เหมือนรูป','ไม่เหมือนปก','ไม่เหมือนภาพ','ไม่เหมือนแบบ',
    'ของไม่ตรงปก','งานไม่ตรงปก','ผ้าไม่ตรงปก','สีไม่ตรงปก','ลายไม่ตรงปก',
    'ไม่ดี','ผ้าไม่ดี','งานไม่ดี','เนื้อผ้าไม่ดี','คุณภาพไม่ดี','คุณภาพแย่','คุณภาพต่ำ','คุณภาพห่วย',
    'ไม่สวย','สีไม่สวย','ลายไม่สวย','ทรงไม่สวย','เชยมาก','แก่เกิน',
    'ใส่แปปเดียวขาด','ใส่แป๊บเดียวขาด','ใส่แป๊ปเดียวขาด','ใส่แปบเดียวขาด','ใส่ครั้งเดียวขาด','ใส่ทีเดียวขาด','ใส่วันเดียวขาด',
    'ซักทีเดียวขาด','ซักครั้งเดียวขาด','ซักรอบเดียวขาด','ซักแล้วขาด','ซักแล้วพัง','ซักแล้วหด','ซักแล้วย้วย','ซักแล้วสีตก','ซักแล้วเปื่อย',
    'ขาดง่าย','ขาดไว','ขาดหมด','ขาดแล้ว','ขาดเป็นรู','มีรอยขาด','ได้ของขาด',
    'ตะเข็บแตก','ตะเข็บหลุด','เย็บไม่ดี','เย็บชุ่ย','เย็บเบี้ยว','ด้ายลุ่ย','ด้ายหลุด','ยางยืดย้วย','ยางยืดขาด','ยางยืดไม่ดี',
    'พังง่าย','พังไว','เปื่อยง่าย','ผ้าเปื่อย','ผ้ายุ่ย','ผ้าย้วย','ผ้าหยาบ','ผ้าแข็ง','ผ้าสาก','ผ้าขี้ริ้ว','เหมือนผ้าขี้ริ้ว','เศษผ้า',
    'ใส่แล้วคัน','คันมาก','ร้อนมาก','ใส่ไม่ได้เลย','ตัวเล็กเกิน','เล็กกว่าที่บอก','สั้นเกิน','สั้นมาก',
    'ห่วย','แย่มาก','แย่สุด','โคตรแย่','ห่วยแตก','กาก','ทุเรศ','ผิดหวัง','เสียดายเงิน','เสียดายตัง','เสียความรู้สึก','เสียอารมณ์',
    'ไม่คุ้ม','ไม่สมราคา','ไม่น่าซื้อ','ไม่น่าสั่ง','อย่าซื้อ','อย่าสั่ง','อย่าไปซื้อ','อย่าไปสั่ง','อย่าหลงเชื่อ','อย่าเชื่อ','เข็ดเลย','ไม่เอาอีกแล้ว','ครั้งเดียวพอ','ลาขาด',
    'โกง','ขี้โกง','หลอกลวง','หลอกขาย','หลอกตา','ต้มตุ๋น','มิจฉาชีพ','มิจ','ไม่รับผิดชอบ','บล็อกลูกค้า','แจ้งความ','สคบ','กดรีพอร์ต',
    'แอดมินแย่','แอดมินดุ','บริการแย่','ส่งช้ามาก','ส่งผิด','ได้ไม่ครบ','ของไม่ครบ','ส่งของเก่า','ของมีตำหนิ','สกปรก','เหม็นอับ',
    'เหี้ย','ควาย','อีดอก','ชิบหาย','ส้นตีน','กวนตีน','ควย','เย็ด','แม่งเอ้ย','สันดาน','โง่'
  ];
  if(strongNegatives.some(function(w){ return s.includes(w); })) return true;

  // กลุ่ม 2: คำตำหนิเรื่องผ้า/สี/ขาด (กันกรณีลูกค้าถามปกติ เช่น "ผ้าบางไหมคะ", "สีตกไหม", "ขาดไหม")
  const isAskingQuestion = /(?:ไหม|มั้ย|มัย|ป่าว|เปล่า|หรือเปล่า|รึเปล่า|หรอ|เหรอ|\?)/.test(s);
  if(!isAskingQuestion){
    // ป้องกันสับสนกับชื่อตำบล/อำเภอ เช่น บางพลี บางนา (ไม่ใช้คำว่า "บาง" เดี่ยวๆ)
    const softNegatives = [
      'ผ้าบาง','บางมาก','บางเกิน','บางจัง','บางไป','บางเฉียบ','บางๆ','บางเหมือนกระดาษ','บางเห็นข้างใน','บางเห็นข้างไหน',
      'สีตกมาก','สีตกเยอะ','สีตกหนัก','สีตก','ซีดไว','ผ้าลื่น','ผ้ามัน','ขาดง่าย','ขาด'
    ];
    // ข้ามคำว่า "ไม่ขาด" / "สีไม่ตก" / "ไม่บาง" / "ผ้าไม่บาง" / "ผ้าไม่ลื่น"
    const sClean = s.replace(/ไม่ขาด|สีไม่ตก|ไม่ตกสี|ไม่บาง|ผ้าไม่บาง|ผ้าไม่ลื่น|ไม่ลื่น|ไม่มัน|ไม่ร้อน/g, '');
    if(softNegatives.some(function(w){ return sClean.includes(w); })) return true;
  }
  return false;
}
function isObviouslySafeComment(text){
  if(!text) return true;
  const s = normalizeText(text).trim().toLowerCase();
  if(s.length <= 8) return true;
  // คำสั่งซื้อหรือคำถามซื้อทั่วไปที่ไม่จำเป็นต้องเสียโควต้าเรียก AI
  const safeExact = ['สนใจค่ะ','สนใจคะ','สนใจครับ','สนใจจ้า','ขอรายละเอียด','รายละเอียดค่ะ','ราคาเท่าไหร่','ราคาเท่าไร','มีเก็บปลายทางไหม','เก็บปลายทางไหม','ส่งฟรีไหม','ขอดูรูปค่ะ','ขอดูลายค่ะ'];
  if(safeExact.includes(s)) return true;
  if(extractCodes(s).length > 0 && s.length < 40) return true;
  return false;
}
async function isNegativeCommentWithGemini(text){
  if(!COMMENT_AI_MODERATION || !GEMINI_API_KEY || !text) return false;
  if(isObviouslySafeComment(text)) return false;
  try{
    const prompt = 'จำแนกคอมเมนต์ใต้โพสต์ขายชุดนอนต่อไปนี้ว่าควร "ซ่อนเม้นแง่ลบ" หรือไม่ ตอบเพียงคำเดียวว่า NEGATIVE หรือ OK ห้ามมีคำอื่น\n'
      + 'คอมเมนต์: "' + String(text).replace(/"/g, '').slice(0, 300) + '"\n'
      + 'เกณฑ์:\n'
      + '- ตอบ NEGATIVE หากเป็นการตำหนิ ด่า บ่นคุณภาพแย่ ผ้าบาง ขาดง่าย ไม่ตรงปก ไม่สวย โกง หลอกลวง บอกคนอื่นอย่าซื้อ ประชดประชัน หรือสแปมแปะลิงก์ขายของแข่ง\n'
      + '- ตอบ OK หากเป็นลูกค้าสนใจสอบถาม (เช่น ถามว่าผ้าบางไหม ตรงปกไหม สีตกไหม กี่วันถึง มีปลายทางไหม) หรือสั่งซื้อ หรือชมสินค้า หรือคุยทั่วไป';
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': GEMINI_API_KEY },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0, maxOutputTokens: 10 } })
    });
    const data = await res.json();
    const txt = data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts && data.candidates[0].content.parts[0] ? data.candidates[0].content.parts[0].text : '';
    const verdict = String(txt || '').trim().toUpperCase();
    console.log('[COMMENT-AI-MOD] verdict=' + verdict + ' text=' + String(text).slice(0, 60).replace(/\n/g, ' '));
    return verdict.includes('NEGATIVE');
  } catch(e){
    console.log('[COMMENT-AI-MOD] fail', e.message);
    return false;
  }
}
async function handleOneFeedChange(entryPageId, change){
  try{
    const nowStr = new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' });
    if(!change) return;
    const v = change.value || {};
    console.log('[WEBHOOK-FEED] field=' + change.field + ' item=' + (v.item || '-') + ' verb=' + (v.verb || '-') + ' commentId=' + (v.comment_id || '-') + ' from=' + ((v.from && v.from.name) || '-') + '(' + ((v.from && v.from.id) || '-') + ')');
    LAST_FEED_RAW = {
      time: nowStr,
      detail: 'field=' + change.field + ' | item=' + (v.item || '-') + ' | verb=' + (v.verb || '-') + ' | from=' + ((v.from && v.from.name) || '-') + ' | msg=' + String(v.message || '').slice(0, 60).replace(/\n/g, ' ')
    };
    if(change.field !== 'feed') return;
    if(v.item !== 'comment' || v.verb !== 'add' || !v.comment_id) return;
    const commentId = String(v.comment_id);
    const pageId = String(entryPageId || process.env.PAGE_ID || LAST_PAGE_ID || '');
    if(pageId) LAST_PAGE_ID = pageId;
    let fromId = (v.from && v.from.id) ? String(v.from.id) : '';
    let fromName = (v.from && v.from.name) ? String(v.from.name).trim() : '';
    const commentMsg = String(v.message || '').trim();
    if(fromId && pageId && fromId === pageId) return;
    if(fromId && process.env.PAGE_ID && fromId === String(process.env.PAGE_ID)) return;
    // กันลูปกรณีข้อความเป็นคำตอบของบอทเอง
    if(commentMsg && (commentMsg.includes('ทักแชทแล้วจ้า') || commentMsg.includes('ตอบแชทหน่อยจ้าคุณพี่') || commentMsg.includes('ทักแชท กดลิ้งค์ด้านล่าง') || (COMMENT_LINK && commentMsg.includes(COMMENT_LINK)))) return;
    // กันลูปกรณีเป็น reply ซ้อนใต้เม้นที่บอทเพิ่งตอบและ Facebook ไม่ส่ง from.id มา
    if(!fromId && v.parent_id && v.post_id && String(v.parent_id) !== String(v.post_id)) return;
    if(handledCommentIds.has(commentId)) return;
    handledCommentIds.add(commentId);
    try{
      const already = await redis.get('comment:done:' + commentId);
      if(already) return;
    } catch(e){ console.log('comment dedup redis error', e.message); }
    await markCommentHandled(commentId);
    // ถ้า Webhook ไม่ส่งชื่อหรือ ID ลูกค้ามา ลองดึงจาก Graph API เพิ่มเติม
    if(!fromName || !fromId){
      const author = await fetchCommentAuthor(commentId);
      if(author){
        if(!fromId && author.id) fromId = String(author.id);
        if(fromId && pageId && fromId === pageId) return;
        if(!fromName && author.name) fromName = String(author.name).trim();
      }
    }
    const mentionPrefix = fromId ? ('@[' + fromId + '] ') : '';
    const plainPrefix = fromName ? (fromName + ' ') : '';
    let useMention = COMMENT_TAG_MENTION && !!fromId;
    console.log('[COMMENT] Page=' + (pageId || '-') + ' from=' + (fromName || '-') + '(' + (fromId || '-') + ') mention=' + useMention + ' delayMs=' + COMMENT_REPLY_DELAY_MS + ' id=' + commentId + ' text=' + commentMsg.slice(0, 120).replace(/\n/g, ' '));

    // =========================================================================
    // เคสที่ 1: ลูกค้าคอมเมนต์ที่อยู่/เบอร์โทร -> ซ่อนเม้นทันที + Copy ที่อยู่ส่งเข้าข้อความส่วนตัว
    // =========================================================================
    if(COMMENT_HIDE_ADDRESS && commentMsg && isAddressComment(commentMsg)){
      console.log('[COMMENT-ADDRESS] Detected address/phone comment -> hiding & copying to Private Reply commentId=' + commentId);
      const rHideAddr = await hideComment(commentId);
      const copiedAddrInbox = commentMsg + '\n\n' + COMMENT_INBOX_TEXT;
      let addrInboxStatus = 'ปิดอยู่';
      if(COMMENT_PRIVATE_REPLY){
        const rAddrInbox = await sendPrivateReplyToComment(commentId, copiedAddrInbox, pageId);
        if(rAddrInbox.ok){
          if(fromName && rAddrInbox.data && rAddrInbox.data.recipient_id){
            await saveFacebookUserName(rAddrInbox.data.recipient_id, fromName, null);
          }
          STATS.commentAddressCopied = (STATS.commentAddressCopied || 0) + 1;
          saveStats();
          addrInboxStatus = 'ส่ง Copy ที่อยู่เข้าแชทสำเร็จ ✅';
        } else {
          addrInboxStatus = 'ผิดพลาด: ' + rAddrInbox.error;
        }
      }
      let addrReplyStatus = rHideAddr.ok ? 'ซ่อนเม้นที่อยู่สำเร็จ ✅ (ไม่ตอบใต้เม้น)' : ('ซ่อนเม้นไม่สำเร็จ: ' + rHideAddr.error);
      if(COMMENT_ADDRESS_PUBLIC_REPLY && COMMENT_AUTO_REPLY){
        await sleep(500);
        const rShort = await replyToComment(commentId, (useMention ? mentionPrefix : plainPrefix) + 'ทักแชทแล้วจ้า');
        if(rShort.ok) addrReplyStatus += ' + แจ้งทักแชทแล้ว';
      }
      LAST_COMMENT = {
        time: nowStr,
        fromName: fromName || '-',
        text: '[ที่อยู่/เบอร์ - ซ่อนแล้ว] ' + commentMsg.slice(0, 80),
        commentId: commentId,
        replyStatus: addrReplyStatus,
        inboxStatus: addrInboxStatus
      };
      return;
    }

    // =========================================================================
    // เคสที่ 2: คอมเมนต์แง่ลบ (ไม่ดี/ไม่ตรงปก/ผ้าบาง/ไม่สวย/ขาดง่าย ฯลฯ) -> ซ่อนเม้นอย่างเดียว ไม่ตอบกลับ ไม่ดึงแชท
    // =========================================================================
    if(COMMENT_HIDE_NEGATIVE && commentMsg){
      let isNeg = isNegativeCommentByKeywords(commentMsg);
      let negReason = isNeg ? 'keyword' : '';
      if(!isNeg){
        const aiNeg = await isNegativeCommentWithGemini(commentMsg);
        if(aiNeg){
          isNeg = true;
          negReason = 'ai';
        }
      }
      if(isNeg){
        console.log('[COMMENT-NEGATIVE] Detected negative comment (' + negReason + ') -> hiding ONLY (no reply, no inbox) commentId=' + commentId);
        const rHideNeg = await hideComment(commentId);
        LAST_COMMENT = {
          time: nowStr,
          fromName: fromName || '-',
          text: '[แง่ลบ - ซ่อนแล้ว] ' + commentMsg.slice(0, 120),
          commentId: commentId,
          replyStatus: rHideNeg.ok ? ('ซ่อนเม้นแง่ลบสำเร็จ ✅ (' + negReason + ') ไม่ตอบกลับ') : ('ซ่อนเม้นแง่ลบไม่สำเร็จ: ' + rHideNeg.error),
          inboxStatus: 'ข้าม (เม้นแง่ลบ - ไม่ดึงแชท)'
        };
        return;
      }
    }

    // =========================================================================
    // เคสปกติ: ดึงเม้นเข้า Private Chat + ตอบใต้เม้น 4 ก้อนพร้อมแท็กชื่อสีฟ้า
    // =========================================================================
    let inboxStatus = 'ปิดอยู่';
    let replyStatus = 'ปิดอยู่';
    // 1) ดึงเม้นเข้า Private Chat ก่อน (ทักคำว่า สวัสดีค่า คุณพี่รับกี่ชุดดีจ้ะ😘)
    if(COMMENT_PRIVATE_REPLY){
      const rInbox = await sendPrivateReplyToComment(commentId, COMMENT_INBOX_TEXT, pageId);
      if(rInbox.ok && fromName && rInbox.data && rInbox.data.recipient_id){
        await saveFacebookUserName(rInbox.data.recipient_id, fromName, null);
      }
      inboxStatus = rInbox.ok ? 'ทักเข้าแชทสำเร็จ ✅ (' + COMMENT_INBOX_TEXT + ')' : ('ผิดพลาด: ' + rInbox.error);
      await sleep(500);
    }
    // 2) แท็กชื่อลูกค้าด้วย @[USER_ID] (พร้อมสลับกลับเป็นชื่อธรรมดาอัตโนมัติหาก Meta ไม่แปลงแท็ก) และเว้นระยะทีละ 5 วิ
    if(COMMENT_AUTO_REPLY){
      let okCount = 0;
      let firstErr = '';
      for(let i = 0; i < COMMENT_REPLY_LIST.length; i++){
        const prefix = useMention ? mentionPrefix : plainPrefix;
        const bodyText = prefix + COMMENT_REPLY_LIST[i];
        let rRep = await replyToComment(commentId, bodyText);
        if(!rRep.ok && useMention){
          console.log('[COMMENT-TAG] Mention error -> fallback to plain name');
          useMention = false;
          rRep = await replyToComment(commentId, plainPrefix + COMMENT_REPLY_LIST[i]);
        } else if(rRep.ok && useMention && i === 0 && rRep.id){
          const checkM = await verifyCommentMention(rRep.id, fromId);
          if(checkM && checkM.ok && checkM.converted === false){
            console.log('[COMMENT-TAG] Meta did not convert @[id] -> editing reply #1 to plain name');
            await editComment(rRep.id, plainPrefix + COMMENT_REPLY_LIST[i]);
            useMention = false;
          } else if(checkM && checkM.ok && checkM.converted){
            console.log('[COMMENT-TAG] Mention @[id] converted OK (hasTags=' + checkM.hasTags + ')');
          }
        }
        if(rRep.ok){
          okCount += 1;
          console.log('[COMMENT-REPLY] Sent #' + (i + 1) + '/' + COMMENT_REPLY_LIST.length + ' OK');
        } else {
          if(!firstErr) firstErr = rRep.error;
          break;
        }
        if(i < COMMENT_REPLY_LIST.length - 1) await sleep(COMMENT_REPLY_DELAY_MS);
      }
      if(okCount === COMMENT_REPLY_LIST.length){
        replyStatus = 'ตอบใต้เม้นครบ ' + okCount + '/' + COMMENT_REPLY_LIST.length + ' ก้อนสำเร็จ ✅';
      } else if(okCount > 0){
        replyStatus = 'ตอบได้ ' + okCount + '/' + COMMENT_REPLY_LIST.length + ' ก้อน (ติดขัด: ' + firstErr + ')';
      } else {
        replyStatus = 'ผิดพลาด: ' + firstErr;
      }
    }
    if(COMMENT_AUTO_HIDE){
      await sleep(300);
      await hideComment(commentId);
    }
    LAST_COMMENT = {
      time: nowStr,
      fromName: fromName || '-',
      text: (commentMsg || '[สติกเกอร์/รูปภาพ]').slice(0, 150),
      commentId: commentId,
      replyStatus: replyStatus,
      inboxStatus: inboxStatus
    };
  } catch(e){
    console.log('handleOneFeedChange error', e.message);
  }
}

async function sendMetaPurchaseCAPI(senderId, pageId, order){
  const nowStr = new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' });
  try{
    if(!order || order.capiSent) return { ok: true, skipped: true };
    if(!META_DATASET_ID || !META_CAPI_TOKEN){
      LAST_CAPI = { time: nowStr, status: 'ข้าม (ยังไม่ได้ตั้งค่า META_DATASET_ID หรือ Token)', value: Number(order.total || 0), senderId: senderId, detail: 'missing env' };
      console.log('[CAPI] skipped: missing META_DATASET_ID or META_CAPI_TOKEN');
      return { ok: false, reason: 'missing_env' };
    }
    const targetPageId = pageId || order.pageId || process.env.PAGE_ID || LAST_PAGE_ID;
    if(!targetPageId){
      LAST_CAPI = { time: nowStr, status: 'ข้าม (ไม่พบ Page ID)', value: Number(order.total || 0), senderId: senderId, detail: 'missing page_id' };
      console.log('[CAPI] skipped: missing page_id');
      return { ok: false, reason: 'missing_page_id' };
    }
    const qty = Number(order.qty || 1);
    const totalValue = Number(order.total || calcTotal(qty, order.remote).total || 0);
    const eventTime = Math.floor(Date.now() / 1000);
    const eventId = 'purchase_' + senderId + '_' + eventTime;
    const prodName = formatCodesByProduct(order.codes, order.colors);
    const payload = {
      data: [{
        event_name: 'Purchase',
        event_time: eventTime,
        event_id: eventId,
        action_source: 'business_messaging',
        messaging_channel: 'messenger',
        user_data: {
          page_id: String(targetPageId),
          page_scoped_user_id: String(senderId)
        },
        custom_data: {
          currency: 'THB',
          value: totalValue,
          num_items: qty,
          content_name: prodName.slice(0, 200)
        }
      }]
    };
    if(META_TEST_EVENT_CODE){
      payload.test_event_code = META_TEST_EVENT_CODE;
    }
    const url = 'https://graph.facebook.com/v19.0/' + encodeURIComponent(META_DATASET_ID) + '/events?access_token=' + encodeURIComponent(META_CAPI_TOKEN);
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if(data && data.error){
      LAST_CAPI = { time: nowStr, status: 'ผิดพลาด', value: totalValue, senderId: senderId, detail: data.error.message || JSON.stringify(data.error) };
      console.log('[CAPI] error', JSON.stringify(data.error));
      return { ok: false, error: data.error };
    }
    order.capiSent = true;
    order.capiEventId = eventId;
    STATS.capiSent = (STATS.capiSent || 0) + 1;
    saveStats();
    LAST_CAPI = { time: nowStr, status: 'ส่งยอดซื้อสำเร็จ ✅' + (META_TEST_EVENT_CODE ? ' (Test Mode)' : ''), value: totalValue, senderId: senderId, detail: 'events_received=' + (data.events_received || 1) + ' | ' + eventId };
    console.log('[CAPI] Purchase sent OK value=' + totalValue + ' THB qty=' + qty + ' sender=' + senderId + ' page=' + targetPageId + ' resp=' + JSON.stringify(data));
    return { ok: true, data: data };
  } catch(e){
    LAST_CAPI = { time: nowStr, status: 'ผิดพลาด (network)', value: Number((order && order.total) || 0), senderId: senderId, detail: e.message };
    console.log('[CAPI] fail', e.message);
    return { ok: false, error: e.message };
  }
}

async function sendText(senderId, text){
  const cleanOut = String(text || '').slice(0, 1900);
  console.log('[SEND] Page ID=' + (LAST_PAGE_ID || '-') + ' Sender ID=' + senderId + ' -> ' + cleanOut.slice(0,120).replace(/\n/g,' '));
  rememberBotSent(senderId, cleanOut, '');
  const botTime = Math.max(Date.now(), (LAST_USER_MSG_AT.get(senderId) || 0) + 1);
  setBoundedMap(LAST_BOT_REPLY_AT, senderId, botTime);
  const res = await fetch('https://graph.facebook.com/v19.0/me/messages?access_token=' + PAGE_ACCESS_TOKEN, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ recipient: { id: senderId }, message: { text: cleanOut } }) });
  try{
    const data = await res.json();
    if(data && data.message_id) rememberBotSent(senderId, cleanOut, data.message_id);
    if(data && data.error) console.log('[SEND-ERR]', JSON.stringify(data.error));
  } catch(e){}
}

function getLocalImageFilename(imageUrl){
  if(!imageUrl) return null;
  const m = String(imageUrl).match(/\/images\/([A-Za-z0-9._-]+)$/);
  return m ? m[1] : null;
}
function getImageCacheKey(filename){
  return 'fb:att:' + (LAST_PAGE_ID || process.env.PAGE_ID || 'default') + ':' + filename;
}
async function getCachedAttachmentId(filename){
  if(!filename) return null;
  const key = getImageCacheKey(filename);
  if(IMAGE_ATT_MEM_CACHE.has(key)) return IMAGE_ATT_MEM_CACHE.get(key);
  try{
    const val = await redis.get(key);
    if(val && typeof val === 'string' && val.trim()){
      IMAGE_ATT_MEM_CACHE.set(key, val.trim());
      return val.trim();
    }
  } catch(e){}
  return null;
}
async function setCachedAttachmentId(filename, attachmentId){
  if(!filename || !attachmentId) return;
  const key = getImageCacheKey(filename);
  const cleanId = String(attachmentId).trim();
  IMAGE_ATT_MEM_CACHE.set(key, cleanId);
  try{ await redis.set(key, cleanId, { ex: IMAGE_CACHE_SECONDS }); } catch(e){}
}
async function clearCachedAttachmentId(filename){
  if(!filename) return;
  const key = getImageCacheKey(filename);
  IMAGE_ATT_MEM_CACHE.delete(key);
  try{ await redis.del(key); } catch(e){}
}

async function sendImage(senderId, imageUrl){
  const nowStr = new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' });
  const filename = getLocalImageFilename(imageUrl);
  const labelFile = filename || imageUrl;
  console.log('[SEND-IMAGE] Page ID=' + (LAST_PAGE_ID || '-') + ' Sender ID=' + senderId + ' -> ' + imageUrl);
  rememberBotSent(senderId, '__IMAGE__', '');
  const botTime = Math.max(Date.now(), (LAST_USER_MSG_AT.get(senderId) || 0) + 1);
  setBoundedMap(LAST_BOT_REPLY_AT, senderId, botTime);
  const apiUrl = 'https://graph.facebook.com/v19.0/me/messages?access_token=' + PAGE_ACCESS_TOKEN;

  // 1) ลองส่งด้วย attachment_id ที่แคชไว้ก่อน (เร็วสุดและไม่โดนบล็อก URL)
  if(filename){
    const cachedId = await getCachedAttachmentId(filename);
    if(cachedId){
      try{
        const resC = await fetch(apiUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ recipient: { id: senderId }, message: { attachment: { type: 'image', payload: { attachment_id: cachedId } } } })
        });
        const dataC = await resC.json();
        if(!dataC || !dataC.error){
          STATS.sentImages += 1; saveStats();
          LAST_IMAGE = { time: nowStr, status: 'ส่งรูปสำเร็จ ✅', file: labelFile, method: 'attachment_id (cache)', detail: 'id=' + cachedId };
          return;
        }
        console.log('[SEND-IMAGE-CACHE-MISS] file=' + filename + ' err=' + JSON.stringify(dataC.error));
        await clearCachedAttachmentId(filename);
      } catch(e){
        console.log('[SEND-IMAGE-CACHE-FAIL] file=' + filename + ' err=' + e.message);
      }
    }
  }

  // 2) ส่งผ่านลิงก์ GitHub Raw ตรงๆ (ประหยัด Bandwidth ของ Render 100% + จำ attachment_id ไว้ใช้ซ้ำ)
  if(filename && GITHUB_IMAGES_BASE){
    const ghUrl = GITHUB_IMAGES_BASE + '/' + filename;
    try{
      const resG = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recipient: { id: senderId }, message: { attachment: { type: 'image', payload: { url: ghUrl, is_reusable: true } } } })
      });
      const dataG = await resG.json();
      if(dataG && !dataG.error){
        if(dataG.attachment_id) await setCachedAttachmentId(filename, dataG.attachment_id);
        STATS.sentImages += 1; saveStats();
        LAST_IMAGE = { time: nowStr, status: 'ส่งรูปสำเร็จ ✅', file: labelFile, method: 'github-url', detail: dataG.attachment_id ? ('cached id=' + dataG.attachment_id) : 'ok' };
        console.log('[SEND-IMAGE-OK] github file=' + filename + ' att=' + (dataG.attachment_id || '-'));
        return;
      }
      const errMsgG = (dataG && dataG.error) ? (dataG.error.message + ' (code ' + dataG.error.code + (dataG.error.error_subcode ? '/' + dataG.error.error_subcode : '') + ')') : JSON.stringify(dataG);
      console.log('[SEND-IMAGE-GITHUB-ERR] file=' + filename + ' err=' + errMsgG);
    } catch(e){
      console.log('[SEND-IMAGE-GITHUB-FAIL] file=' + filename + ' err=' + e.message);
    }
  }

  // 3) สำรอง: อัปโหลดไฟล์รูปตรงจากเครื่อง Render เข้า Facebook (กรณีไฟล์มีเฉพาะในเครื่อง/ไม่พบใน GitHub)
  if(filename && typeof FormData !== 'undefined' && typeof Blob !== 'undefined'){
    const localPath = path.join(__dirname, 'images', filename);
    if(fs.existsSync(localPath)){
      try{
        const fileBuf = fs.readFileSync(localPath);
        const lowerName = filename.toLowerCase();
        const mime = lowerName.endsWith('.png') ? 'image/png' : (lowerName.endsWith('.webp') ? 'image/webp' : 'image/jpeg');
        const form = new FormData();
        form.append('recipient', JSON.stringify({ id: senderId }));
        form.append('message', JSON.stringify({ attachment: { type: 'image', payload: { is_reusable: true } } }));
        form.append('filedata', new Blob([fileBuf], { type: mime }), filename);
        const resU = await fetch(apiUrl, { method: 'POST', body: form });
        const dataU = await resU.json();
        if(dataU && !dataU.error){
          if(dataU.attachment_id) await setCachedAttachmentId(filename, dataU.attachment_id);
          STATS.sentImages += 1; saveStats();
          LAST_IMAGE = { time: nowStr, status: 'ส่งรูปสำเร็จ ✅', file: labelFile, method: 'upload-file', detail: dataU.attachment_id ? ('cached id=' + dataU.attachment_id) : 'ok' };
          console.log('[SEND-IMAGE-OK] upload file=' + filename + ' att=' + (dataU.attachment_id || '-'));
          return;
        }
        const errMsgU = (dataU && dataU.error) ? (dataU.error.message + ' (code ' + dataU.error.code + (dataU.error.error_subcode ? '/' + dataU.error.error_subcode : '') + ')') : JSON.stringify(dataU);
        console.log('[SEND-IMAGE-UPLOAD-ERR] file=' + filename + ' err=' + errMsgU);
        LAST_IMAGE = { time: nowStr, status: 'อัปโหลดไม่ผ่าน ลองส่งผ่าน URL ต่อ', file: labelFile, method: 'upload-file', detail: errMsgU };
      } catch(e){
        console.log('[SEND-IMAGE-UPLOAD-FAIL] file=' + filename + ' err=' + e.message);
      }
    } else {
      console.log('[SEND-IMAGE-MISSING-DISK] not found: ' + localPath);
    }
  }

  // 3) สำรอง: ส่งผ่าน URL แบบเดิม พร้อมพิมพ์ Error จริงจาก Facebook ลง Log
  try{
    const res = await fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ recipient: { id: senderId }, message: { attachment: { type: 'image', payload: { url: imageUrl, is_reusable: true } } } })
    });
    const data = await res.json();
    if(data && data.error){
      const errMsg = (data.error.message || 'unknown') + ' (code ' + data.error.code + (data.error.error_subcode ? '/' + data.error.error_subcode : '') + ')';
      console.log('[SEND-IMAGE-ERR] file=' + labelFile + ' -> ' + errMsg);
      LAST_IMAGE = { time: nowStr, status: 'ส่งรูปไม่สำเร็จ ❌', file: labelFile, method: 'url', detail: errMsg };
      return;
    }
    if(filename && data && data.attachment_id) await setCachedAttachmentId(filename, data.attachment_id);
    STATS.sentImages += 1; saveStats();
    LAST_IMAGE = { time: nowStr, status: 'ส่งรูปสำเร็จ ✅', file: labelFile, method: 'url', detail: data && data.attachment_id ? ('cached id=' + data.attachment_id) : 'ok' };
    console.log('[SEND-IMAGE-OK] url file=' + labelFile + ' att=' + ((data && data.attachment_id) || '-'));
  } catch(e){
    console.log('[SEND-IMAGE-FAIL] file=' + labelFile + ' -> ' + e.message);
    LAST_IMAGE = { time: nowStr, status: 'ส่งรูปไม่สำเร็จ ❌', file: labelFile, method: 'url', detail: e.message };
  }
}

function resolveLocalImageFile(code){
  const base = String(code || '').trim();
  const exts = ['.jpg', '.jpeg', '.png', '.webp'];
  for(const ext of exts){
    if(fs.existsSync(path.join(__dirname, 'images', base + ext))) return base + ext;
  }
  return base + '.jpg';
}
async function sendWelcomeImagesOnly(senderId){
  console.log('sendWelcomeImages BASE_URL=' + BASE_URL + ' images=' + IMAGE_ORDER.length + ' batchSize=' + WELCOME_IMAGE_BATCH_SIZE);
  if(BASE_URL){
    for(let i = 0; i < IMAGE_ORDER.length; i += WELCOME_IMAGE_BATCH_SIZE){
      const chunk = IMAGE_ORDER.slice(i, i + WELCOME_IMAGE_BATCH_SIZE);
      await Promise.all(chunk.map(async function(code){
        try{
          await sendImage(senderId, BASE_URL + '/images/' + resolveLocalImageFile(code));
        } catch(e){
          console.log('send image fail', code, e.message);
        }
      }));
      if(i + WELCOME_IMAGE_BATCH_SIZE < IMAGE_ORDER.length){
        await sleep(450);
      }
    }
  }
}
async function sendWelcomeSequence(senderId){
  await sendWelcomeImagesOnly(senderId);
  await sendText(senderId, MSG1); await sleep(500); await sendText(senderId, MSG2); await sleep(500); await sendText(senderId, MSG3);
}
async function sendReviewImagesOnly(senderId){
  console.log('sendReviewImages BASE_URL=' + BASE_URL + ' images=' + REVIEW_IMAGES.length);
  if(BASE_URL){
    for(const code of REVIEW_IMAGES){
      try{ await sendImage(senderId, BASE_URL + '/images/' + resolveLocalImageFile(code)); await sleep(500); } catch(e){ console.log('send review image fail', code, e.message); }
    }
  }
}
async function sendReviewSequence(senderId){
  await sendReviewImagesOnly(senderId);
  await sendText(senderId, TRUE_TO_PIC_REPLY);
}
async function sendRemoteAreaImages(senderId){
  if(!BASE_URL) return;
  for(const name of REMOTE_AREA_IMAGES){
    try{ await sendImage(senderId, BASE_URL + '/images/' + resolveLocalImageFile(name)); await sleep(500); } catch(e){ console.log('send remotearea fail', name, e.message); }
  }
}
async function sendSelectedCodeImages(senderId, codes){
  if(!BASE_URL || !codes || !codes.length) return 0;
  let sentCount = 0;
  for(const rawCode of codes){
    const c = normalizeCode(rawCode);
    const fileBase = (c[0] === 'ด' ? ('d' + c.slice(1)) : c).toLowerCase();
    const exts = ['.jpg', '.jpeg', '.png', '.webp'];
    let foundFile = null;
    for(const ext of exts){
      const p = path.join(__dirname, 'images', fileBase + ext);
      if(fs.existsSync(p)){ foundFile = fileBase + ext; break; }
    }
    if(!foundFile && GITHUB_IMAGES_BASE && IMAGE_ORDER.includes(fileBase)){
      foundFile = fileBase + '.jpg';
    }
    if(foundFile){
      try{
        await sendImage(senderId, BASE_URL + '/images/' + foundFile);
        sentCount += 1;
        await sleep(500);
      } catch(e){ console.log('send selected code image fail', foundFile, e.message); }
    }
  }
  return sentCount;
}
async function sendClosing(senderId){
  await sendText(senderId, '\uD83D\uDCCCท่านที่สั่งเก็บปลายทาง และมีความรับผิดชอบในการรับสินค้า\uD83D\uDC9E\uD83D\uDC9E\n\nขอให้สุขภาพแข็งแรง ปลอดภัยจากสิ่งอันตรายทั้งปวง มีเงิน มีทองใช้ตลอด ขอให้เจริญ ยิ่งๆขึ้นไปค่า\uD83D\uDE4F\uD83D\uDE4F\uD83D\uDE4F😍😘');
  await sleep(500);
  try{ if(BASE_URL) await sendImage(senderId, BASE_URL + '/images/addline.jpg'); } catch(e){ console.log('addline fail', e.message); }
  await sleep(500);
  await sendText(senderId, 'แอดไลน์ เพิ่มเพื่อน \nรับโปรโมชั่นพิเศษ\u2728\u2728\n\nและอัพเดตลายๆใหม่ๆก่อนใครจ้ะ\u2764\u2764\u2764');
}
app.get('/', function(req,res){
  const upMin = Math.floor((Date.now() - STARTED_MS) / 60000);
  const activeLineGroup = sanitizeLineTargetId(LINE_GROUP_ID) || sanitizeLineTargetId(AUTO_LINE_GROUP_ID) || '';
  const activeLineSlipGroup = sanitizeLineTargetId(LINE_SLIP_GROUP_ID) || sanitizeLineTargetId(AUTO_LINE_SLIP_GROUP_ID) || '';
  const activeLineTrackingGroup = sanitizeLineTargetId(LINE_TRACKING_GROUP_ID) || sanitizeLineTargetId(AUTO_LINE_TRACKING_GROUP_ID) || '';
  const activeLineCanntAnswersGroup = sanitizeLineTargetId(LINE_CANNTANSWERS_GROUP_ID) || sanitizeLineTargetId(AUTO_LINE_CANNTANSWERS_GROUP_ID) || '';
  const html = '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Bot Check — อารมณ์ดี Shop</title><style>body{font-family:sans-serif;max-width:640px;margin:24px auto;padding:0 16px;line-height:1.7}code{background:#f1f1f1;padding:2px 6px;border-radius:6px;word-break:break-all}.ok{color:#16a34a}.bad{color:#dc2626}.box{border:1px solid #ddd;border-radius:12px;padding:14px;margin:12px 0}h1{font-size:22px}</style></head><body>'
    + '<h1>Bot Check — อารมณ์ดี Shop ✅</h1>'
    + '<div class="box"><b>Status:</b> <span class="ok">Bot is running (เพจจริง)</span><br><b>Page Name:</b> ' + escHtml(LINE_TRACKING_PAGE_NAME) + '<br><b>Started:</b> ' + escHtml(STARTED_AT) + ' (Bangkok)<br><b>Uptime:</b> ' + upMin + ' นาที<br><b>BASE_URL:</b> <code>' + escHtml(BASE_URL) + '</code><br><b>GITHUB_IMAGES_BASE:</b> <code>' + escHtml(GITHUB_IMAGES_BASE) + '</code><br><b>COMMENT_LINK:</b> <code>' + escHtml(COMMENT_LINK) + '</code></div>'
    + '<div class="box"><b>Page ID ล่าสุด:</b> <code>' + escHtml(LAST_EVENT.pageId || 'ยังไม่มีข้อความเข้า') + '</code><br><b>Sender ID ล่าสุด:</b> <code>' + escHtml(LAST_EVENT.senderId || 'ยังไม่มีข้อความเข้า') + '</code><br><b>ข้อความล่าสุด:</b> ' + escHtml(LAST_EVENT.text) + '<br><b>เวลา:</b> ' + escHtml(LAST_EVENT.time) + '<br><b>ข้อความทั้งหมด:</b> ' + LAST_EVENT.count + ' ข้อความ</div>'
    + '<div class="box"><b>สถานะการส่งรูป (Images):</b><br><b>รูปต้อนรับทั้งหมด:</b> ' + IMAGE_ORDER.length + ' รูป (ส่งทีละ ' + WELCOME_IMAGE_BATCH_SIZE + ' รูป | รูปอื่นส่งทีละ 1 รูป)<br><b>สถานะล่าสุด:</b> ' + escHtml(LAST_IMAGE.status) + ' (' + escHtml(LAST_IMAGE.time) + ')<br><b>ไฟล์ล่าสุด:</b> <code>' + escHtml(LAST_IMAGE.file) + '</code> &nbsp;|&nbsp; <b>วิธีส่ง:</b> <code>' + escHtml(LAST_IMAGE.method) + '</code><br><b>รายละเอียด:</b> <code>' + escHtml(LAST_IMAGE.detail) + '</code><br><b>ส่งรูปสะสม:</b> ' + (STATS.sentImages || 0) + ' รูป</div>'
    + '<div class="box"><b>สรุปออเดอร์เข้ากลุ่ม LINE:</b><br><b>LINE Webhook URL:</b> <code>' + escHtml(BASE_URL + '/line-webhook') + '</code><br><b>Group ID ที่ใช้งานอยู่:</b> <code>' + escHtml(activeLineGroup || 'ยังไม่มี (เชิญบอทเข้ากลุ่ม LINE แล้วพิมพ์ทัก 1 ครั้ง)') + '</code><br><b>ชะลอก่อนลงกลุ่ม:</b> ' + (LINE_ORDER_DELAY_MS >= 60000 ? (Math.round(LINE_ORDER_DELAY_MS / 60000) + ' นาที') : ((LINE_ORDER_DELAY_MS / 1000) + ' วินาที')) + ' &nbsp;|&nbsp; <b>คิวรอลงกลุ่มตอนนี้:</b> ' + PENDING_LINE_ORDERS.size + ' ออเดอร์<br><b>สถานะล่าสุด:</b> ' + escHtml(LAST_LINE.status) + ' (' + escHtml(LAST_LINE.time) + ')<br><b>รายละเอียด:</b> <code>' + escHtml(LAST_LINE.detail) + '</code><br><b>ส่งเข้ากลุ่มสะสม:</b> ' + (STATS.lineSent || 0) + ' ออเดอร์</div>'
    + '<div class="box"><b>ส่งสลิปโอนเงินเข้ากลุ่ม LINE (โทนี่ ส่งสลิป):</b><br><b>LINE Slip Webhook URL:</b> <code>' + escHtml(BASE_URL + '/line-slip-webhook') + '</code><br><b>Slip Group ID ที่ใช้งานอยู่:</b> <code>' + escHtml(activeLineSlipGroup || 'ยังไม่มี (เชิญบอทเข้ากลุ่มสลิปแล้วพิมพ์ทัก 1 ครั้ง หรือใส่ LINE_SLIP_GROUP_ID)') + '</code><br><b>สถานะล่าสุด:</b> ' + escHtml(LAST_LINE_SLIP.status) + ' (' + escHtml(LAST_LINE_SLIP.time) + ')<br><b>รายละเอียด:</b> <code>' + escHtml(LAST_LINE_SLIP.detail) + '</code><br><b>ส่งสลิปสะสม:</b> ' + (STATS.lineSlipSent || 0) + ' สลิป</div>'
    + '<div class="box"><b>แจ้งตามของเข้ากลุ่ม LINE (บี้ ตามของ):</b><br><b>LINE Tracking Webhook URL:</b> <code>' + escHtml(BASE_URL + '/line-tracking-webhook') + '</code><br><b>Tracking Group ID ที่ใช้งานอยู่:</b> <code>' + escHtml(activeLineTrackingGroup || 'ยังไม่มี (เชิญบอท บี้ ตามของ เข้ากลุ่มแล้วพิมพ์ทัก 1 ครั้ง หรือใส่ LINE_TRACKING_GROUP_ID)') + '</code><br><b>สถานะล่าสุด:</b> ' + escHtml(LAST_LINE_TRACKING.status) + ' (' + escHtml(LAST_LINE_TRACKING.time) + ')<br><b>รายละเอียด:</b> <code>' + escHtml(LAST_LINE_TRACKING.detail) + '</code><br><b>ส่งแจ้งตามของสะสม:</b> ' + (STATS.lineTrackingSent || 0) + ' ครั้ง</div>'
    + '<div class="box"><b>แจ้งคำถามที่ AI ตอบไม่ได้เข้ากลุ่ม LINE:</b><br><b>LINE CanntAnswers Webhook URL:</b> <code>' + escHtml(BASE_URL + '/line-canntanswers-webhook') + '</code><br><b>CanntAnswers Group ID ที่ใช้งานอยู่:</b> <code>' + escHtml(activeLineCanntAnswersGroup || 'ยังไม่มี (เชิญบอทเข้ากลุ่มแล้วพิมพ์ทัก 1 ครั้ง หรือใส่ LINE_CANNTANSWERS_GROUP_ID)') + '</code><br><b>สถานะล่าสุด:</b> ' + escHtml(LAST_LINE_CANNTANSWERS.status) + ' (' + escHtml(LAST_LINE_CANNTANSWERS.time) + ')<br><b>รายละเอียด:</b> <code>' + escHtml(LAST_LINE_CANNTANSWERS.detail) + '</code><br><b>ส่งแจ้งตอบไม่ได้สะสม:</b> ' + (STATS.lineCanntAnswersSent || 0) + ' ครั้ง</div>'
    + '<div class="box"><b>ดึงเม้นใต้โพสต์ (Feed):</b><br><b>ตอบใต้เม้น (4 ก้อน):</b> ' + (COMMENT_AUTO_REPLY ? '<span class="ok">✅ เปิด</span>' : '<span>ปิด</span>') + ' &nbsp;|&nbsp; <b>ดึงเข้าแชท (Inbox):</b> ' + (COMMENT_PRIVATE_REPLY ? '<span class="ok">✅ เปิด</span>' : '<span>ปิด</span>') + ' &nbsp;|&nbsp; <b>ซ่อนเม้นทั้งหมด:</b> ' + (COMMENT_AUTO_HIDE ? '<span class="ok">✅ เปิด</span>' : '<span>ปิด</span>') + '<br><b>ซ่อนเม้นแง่ลบอัตโนมัติ:</b> ' + (COMMENT_HIDE_NEGATIVE ? '<span class="ok">✅ เปิด</span>' : '<span>ปิด</span>') + ' &nbsp;|&nbsp; <b>ซ่อน+Copy ที่อยู่เข้าแชท:</b> ' + (COMMENT_HIDE_ADDRESS ? '<span class="ok">✅ เปิด</span>' : '<span>ปิด</span>') + '<br><b>สัญญาณ feed ล่าสุด:</b> <code>' + escHtml(LAST_FEED_RAW.detail) + '</code> (' + escHtml(LAST_FEED_RAW.time) + ')<br><b>เม้นล่าสุด:</b> ' + escHtml(LAST_COMMENT.fromName) + ': ' + escHtml(LAST_COMMENT.text) + ' (' + escHtml(LAST_COMMENT.time) + ')<br><b>ผลดึงเข้าแชท:</b> ' + escHtml(LAST_COMMENT.inboxStatus) + '<br><b>ผลตอบใต้เม้น:</b> ' + escHtml(LAST_COMMENT.replyStatus) + '<br><b>สะสม:</b> ตอบใต้เม้น ' + (STATS.commentReplied || 0) + ' ครั้ง | ดึงเข้าแชท ' + (STATS.commentPrivateSent || 0) + ' ครั้ง | ซ่อนเม้น ' + (STATS.commentHidden || 0) + ' ครั้ง | Copy ที่อยู่ ' + (STATS.commentAddressCopied || 0) + ' ครั้ง</div>'
    + '<div class="box"><b>รอรวมแชทก่อนตอบ (Batching):</b><br><b>ทักแรก/ขอดูรูป:</b> ' + (CHAT_FIRST_DELAY_MS === 0 ? '0 วินาที (ตอบทันที)' : ((CHAT_FIRST_DELAY_MS / 1000) + ' วินาที')) + ' &nbsp;|&nbsp; <b>สลิป:</b> ' + (CHAT_SLIP_DELAY_MS / 1000) + ' วินาที &nbsp;|&nbsp; <b>ระหว่างคุย:</b> ' + (CHAT_BATCH_DELAY_MS / 1000) + ' วินาที &nbsp;|&nbsp; <b>คิวรอตอบตอนนี้:</b> ' + chatBatchTimers.size + ' แชท</div>'
    + '<div class="box"><b>เช็คเบอร์ไม่ตอบรับ (สรุปงานอัตโนมัติ):</b><br><b>ตั้งเวลารอ:</b> ' + (PHONE_CONFIRM_TIMEOUT_MS >= 3600000 ? ((PHONE_CONFIRM_TIMEOUT_MS / 3600000).toFixed(2) + ' ชม.') : ((PHONE_CONFIRM_TIMEOUT_MS / 60000) + ' นาที (โหมดเทส)')) + ' &nbsp;|&nbsp; <b>คิวรอสรุปงานตอนนี้:</b> ' + PHONE_CONFIRM_DEADLINES.size + ' แชท</div>'
    + '<div class="box"><b>ปิด/เปิดบอท (stop / on) &amp; อ่านไม่ตอบ 10 นาที:</b><br><b>คำสั่งปิด/เปิดล่าสุด:</b> ' + escHtml(LAST_CONTROL.action) + ' (ลูกค้า: <code>' + escHtml(LAST_CONTROL.customerId) + '</code> | ' + escHtml(LAST_CONTROL.time) + ')<br><b>คิวรอนับ 10 นาทีตอนนี้:</b> ' + readFollowupTimers.size + ' แชท<br><b>ส่งรีวิวซ้ำล่าสุด:</b> ' + escHtml(LAST_FOLLOWUP.status) + ' (ลูกค้า: <code>' + escHtml(LAST_FOLLOWUP.customerId) + '</code> | ' + escHtml(LAST_FOLLOWUP.time) + ')<br><b>ส่งรีวิวซ้ำสะสม:</b> ' + (STATS.followupSent || 0) + ' ครั้ง</div>'
    + '<div class="box"><b>Meta CAPI (ส่งยอดซื้อเข้าแอด):</b><br><b>สถานะล่าสุด:</b> ' + escHtml(LAST_CAPI.status) + '<br><b>ยอดล่าสุด:</b> ' + escHtml(LAST_CAPI.value) + ' บาท<br><b>เวลา:</b> ' + escHtml(LAST_CAPI.time) + '<br><b>รายละเอียด:</b> <code>' + escHtml(LAST_CAPI.detail) + '</code><br><b>ส่งยอดซื้อสะสม:</b> ' + (STATS.capiSent || 0) + ' ออเดอร์</div>'
    + '<div class="box"><b>Env check (โชว์แค่มี/ไม่มี ไม่โชว์ค่า):</b><br>PAGE_ACCESS_TOKEN: ' + (PAGE_ACCESS_TOKEN ? '<span class="ok">✅ มี</span>' : '<span class="bad">❌ ไม่มี</span>') + '<br>COMMENT_ACCESS_TOKEN: ' + (process.env.COMMENT_ACCESS_TOKEN ? '<span class="ok">✅ มี (แยกจากแชทแล้ว)</span>' : '<span class="bad">❌ ยังไม่ได้ใส่ (ใช้ตัวเดียวกับ PAGE_ACCESS_TOKEN)</span>') + '<br>VERIFY_TOKEN: ' + (VERIFY_TOKEN ? '<span class="ok">✅ มี</span>' : '<span class="bad">❌ ไม่มี</span>') + '<br>UPSTASH_REDIS_REST_URL: ' + (process.env.UPSTASH_REDIS_REST_URL ? '<span class="ok">✅ มี</span>' : '<span class="bad">❌ ไม่มี</span>') + '<br>UPSTASH_REDIS_REST_TOKEN: ' + (process.env.UPSTASH_REDIS_REST_TOKEN ? '<span class="ok">✅ มี</span>' : '<span class="bad">❌ ไม่มี</span>') + '<br>GEMINI_API_KEY: ' + (GEMINI_API_KEY ? '<span class="ok">✅ มี</span>' : '<span class="bad">❌ ไม่มี</span>') + '<br>LINE_CHANNEL_ACCESS_TOKEN: ' + (LINE_CHANNEL_ACCESS_TOKEN ? '<span class="ok">✅ มี</span>' : '<span class="bad">❌ ยังไม่ได้ใส่</span>') + '<br>LINE_GROUP_ID: ' + (activeLineGroup ? '<span class="ok">✅ มี</span>' : '<span class="bad">❌ ยังไม่ได้ใส่ (หรือรอรับอัตโนมัติจากกลุ่ม)</span>') + '<br>LINE_SLIP_CHANNEL_ACCESS_TOKEN: ' + (LINE_SLIP_CHANNEL_ACCESS_TOKEN ? '<span class="ok">✅ มี</span>' : '<span class="bad">❌ ยังไม่ได้ใส่</span>') + '<br>LINE_SLIP_GROUP_ID: ' + (activeLineSlipGroup ? '<span class="ok">✅ มี</span>' : (LINE_SLIP_GROUP_ID ? '<span class="bad">❌ รูปแบบไม่ถูกต้อง (ต้องขึ้นต้นด้วย C ยาว 33 ตัว)</span>' : '<span class="bad">❌ ยังไม่ได้ใส่ (หรือรอรับอัตโนมัติจากกลุ่ม)</span>')) + '<br>LINE_TRACKING_CHANNEL_ACCESS_TOKEN: ' + (LINE_TRACKING_CHANNEL_ACCESS_TOKEN ? '<span class="ok">✅ มี</span>' : '<span class="bad">❌ ยังไม่ได้ใส่</span>') + '<br>LINE_TRACKING_GROUP_ID: ' + (activeLineTrackingGroup ? '<span class="ok">✅ มี</span>' : (LINE_TRACKING_GROUP_ID ? '<span class="bad">❌ รูปแบบไม่ถูกต้อง (ต้องขึ้นต้นด้วย C ยาว 33 ตัว)</span>' : '<span class="bad">❌ ยังไม่ได้ใส่ (หรือรอรับอัตโนมัติจากกลุ่ม)</span>')) + '<br>LINE_CANNTANSWERS_CHANNEL_ACCESS_TOKEN: ' + (LINE_CANNTANSWERS_CHANNEL_ACCESS_TOKEN ? '<span class="ok">✅ มี</span>' : '<span class="bad">❌ ยังไม่ได้ใส่</span>') + '<br>LINE_CANNTANSWERS_GROUP_ID: ' + (activeLineCanntAnswersGroup ? '<span class="ok">✅ มี</span>' : (LINE_CANNTANSWERS_GROUP_ID ? '<span class="bad">❌ รูปแบบไม่ถูกต้อง (ต้องขึ้นต้นด้วย C ยาว 33 ตัว)</span>' : '<span class="bad">❌ ยังไม่ได้ใส่ (หรือรอรับอัตโนมัติจากกลุ่ม)</span>')) + '<br>META_DATASET_ID: ' + (META_DATASET_ID ? '<span class="ok">✅ มี</span>' : '<span class="bad">❌ ยังไม่ได้ใส่</span>') + '<br>META_TEST_EVENT_CODE: ' + (META_TEST_EVENT_CODE ? '<span class="ok">✅ เปิดโหมดเทสต์อยู่</span>' : '<span>ปิด (โหมดใช้งานจริง)</span>') + '</div>'
    + '<div class="box"><b>โหมดประหยัด Upstash Redis &amp; RAM:</b> <span class="ok">✅ เปิดใช้งาน</span><br><b>บันทึกสถิติลง Redis:</b> รวมยอดทุก ' + (STATS_FLUSH_MS / 1000) + ' วินาที (ไม่เขียนทุกรูป)<br><b>คิวรวมแชท 30 วิ:</b> เก็บใน RAM (0 คำสั่ง Redis)<br><b>แคชใน RAM ตอนนี้:</b> แชท ' + STATE_MEM_CACHE.size + ' | พักบอท ' + PAUSE_MEM_CACHE.size + ' | โปรไฟล์ตามของ ' + TRACK_PROFILE_CACHE.size + ' | รูปแคตตาล็อก ' + IMAGE_ATT_MEM_CACHE.size + '</div>'
    + '<div class="box">เช็คแบบ JSON: <a href="/check">/check</a> &nbsp;|&nbsp; <a href="/health">/health</a> &nbsp;|&nbsp; <a href="/status">/status</a><br>ถ้า Page ID / Sender ID ขึ้นตรงนี้ แปลว่า webhook เข้าถึงบอทแล้ว</div>'
    + '<p><button onclick="location.reload()">🔄 รีเฟรช</button> &nbsp; <button onclick="fetch(\'/clear-cache\',{method:\'POST\'}).then(function(){alert(\'ล้างแคชในเครื่อง (RAM) เรียบร้อยแล้ว\');location.reload();})">🧹 ล้างแคชในเครื่อง (RAM)</button> &nbsp; <button onclick="if(confirm(\'ล้างแคชรูปภาพทั้งหมดเพื่อดึงรูปใหม่จาก GitHub ใช่ไหมครับ?\'))fetch(\'/clear-images\').then(function(r){return r.json();}).then(function(d){alert(\'ล้างแคชรูปเรียบร้อยแล้ว (\'+(d.cleared||0)+\' รายการ)\');location.reload();})">🖼️ ล้างแคชรูป (GitHub)</button></p></body></html>';
  res.send(html);
});
app.get('/check', function(req,res){
  const activeLineGroup = sanitizeLineTargetId(LINE_GROUP_ID) || sanitizeLineTargetId(AUTO_LINE_GROUP_ID) || null;
  const activeLineSlipGroup = sanitizeLineTargetId(LINE_SLIP_GROUP_ID) || sanitizeLineTargetId(AUTO_LINE_SLIP_GROUP_ID) || null;
  const activeLineTrackingGroup = sanitizeLineTargetId(LINE_TRACKING_GROUP_ID) || sanitizeLineTargetId(AUTO_LINE_TRACKING_GROUP_ID) || null;
  const activeLineCanntAnswersGroup = sanitizeLineTargetId(LINE_CANNTANSWERS_GROUP_ID) || sanitizeLineTargetId(AUTO_LINE_CANNTANSWERS_GROUP_ID) || null;
  res.json({ ok: true, status: 'Bot is running', startedAt: STARTED_AT, uptimeMinutes: Math.floor((Date.now() - STARTED_MS) / 60000), baseUrl: BASE_URL, githubImagesBase: GITHUB_IMAGES_BASE, commentLink: COMMENT_LINK, lastPageId: LAST_EVENT.pageId || null, lastSenderId: LAST_EVENT.senderId || null, lastText: LAST_EVENT.text, lastTime: LAST_EVENT.time, totalMessages: LAST_EVENT.count, lastImage: LAST_IMAGE, capiSentTotal: STATS.capiSent || 0, lastCapi: LAST_CAPI, lineSentTotal: STATS.lineSent || 0, lineOrderDelayMs: LINE_ORDER_DELAY_MS, pendingLineOrders: PENDING_LINE_ORDERS.size, activeLineGroupId: activeLineGroup, lastLine: LAST_LINE, lineSlipSentTotal: STATS.lineSlipSent || 0, activeLineSlipGroupId: activeLineSlipGroup, lastLineSlip: LAST_LINE_SLIP, lineTrackingSentTotal: STATS.lineTrackingSent || 0, activeLineTrackingGroupId: activeLineTrackingGroup, lastLineTracking: LAST_LINE_TRACKING, lineCanntAnswersSentTotal: STATS.lineCanntAnswersSent || 0, activeLineCanntAnswersGroupId: activeLineCanntAnswersGroup, lastLineCanntAnswers: LAST_LINE_CANNTANSWERS, commentRepliedTotal: STATS.commentReplied || 0, commentPrivateSentTotal: STATS.commentPrivateSent || 0, commentHiddenTotal: STATS.commentHidden || 0, commentAddressCopiedTotal: STATS.commentAddressCopied || 0, lastFeedRaw: LAST_FEED_RAW, lastComment: LAST_COMMENT, followupSentTotal: STATS.followupSent || 0, pendingReadFollowups: readFollowupTimers.size, phoneConfirmTimeoutMs: PHONE_CONFIRM_TIMEOUT_MS, pendingPhoneConfirms: PHONE_CONFIRM_DEADLINES.size, lastControl: LAST_CONTROL, lastFollowup: LAST_FOLLOWUP, env: { hasPageAccessToken: !!PAGE_ACCESS_TOKEN, hasCommentAccessToken: !!process.env.COMMENT_ACCESS_TOKEN, commentReplyDelayMs: COMMENT_REPLY_DELAY_MS, commentTagMention: COMMENT_TAG_MENTION, chatFirstDelayMs: CHAT_FIRST_DELAY_MS, chatBatchDelayMs: CHAT_BATCH_DELAY_MS, pendingChatBatches: chatBatchTimers.size, imageCacheDays: Math.round(IMAGE_CACHE_SECONDS / 86400), imageOrderCount: IMAGE_ORDER.length, hasVerifyToken: !!VERIFY_TOKEN, hasUpstashUrl: !!process.env.UPSTASH_REDIS_REST_URL, hasUpstashToken: !!process.env.UPSTASH_REDIS_REST_TOKEN, hasGeminiKey: !!GEMINI_API_KEY, hasLineToken: !!LINE_CHANNEL_ACCESS_TOKEN, hasLineGroupId: !!activeLineGroup, hasLineSlipToken: !!LINE_SLIP_CHANNEL_ACCESS_TOKEN, hasLineSlipGroupId: !!activeLineSlipGroup, hasLineTrackingToken: !!LINE_TRACKING_CHANNEL_ACCESS_TOKEN, hasLineTrackingGroupId: !!activeLineTrackingGroup, lineTrackingPageName: LINE_TRACKING_PAGE_NAME, hasLineCanntAnswersToken: !!LINE_CANNTANSWERS_CHANNEL_ACCESS_TOKEN, hasLineCanntAnswersGroupId: !!activeLineCanntAnswersGroup, welcomeImageBatchSize: WELCOME_IMAGE_BATCH_SIZE, hasMetaDatasetId: !!META_DATASET_ID, hasMetaCapiToken: !!META_CAPI_TOKEN, hasMetaTestEventCode: !!META_TEST_EVENT_CODE, commentAutoReply: COMMENT_AUTO_REPLY, commentPrivateReply: COMMENT_PRIVATE_REPLY, commentAutoHide: COMMENT_AUTO_HIDE, commentHideNegative: COMMENT_HIDE_NEGATIVE, commentAiModeration: COMMENT_AI_MODERATION, commentHideAddress: COMMENT_HIDE_ADDRESS, commentAddressPublicReply: COMMENT_ADDRESS_PUBLIC_REPLY } });
});
app.get('/health', function(req,res){ res.json({ ok: true, uptimeMinutes: Math.floor((Date.now() - STARTED_MS) / 60000) }); });
app.post('/clear-cache', function(req,res){
  STATE_MEM_CACHE.clear();
  PAUSE_MEM_CACHE.clear();
  TRACK_PROFILE_CACHE.clear();
  console.log('[CACHE] Cleared RAM state/pause/track caches via /clear-cache');
  res.json({ ok: true, cleared: ['state','pause','track'] });
});
app.get('/clear-images', async function(req,res){
  try{
    IMAGE_ATT_MEM_CACHE.clear();
    let cleared = 0;
    try{
      let cursor = 0;
      for(let i = 0; i < 20; i++){
        const scanRes = await redis.scan(cursor, { match: 'fb:att:*', count: 100 });
        const nextCursor = Array.isArray(scanRes) ? scanRes[0] : 0;
        const keys = Array.isArray(scanRes) && Array.isArray(scanRes[1]) ? scanRes[1] : [];
        for(const k of keys){
          await redis.del(k);
          cleared += 1;
        }
        cursor = Number(nextCursor) || 0;
        if(cursor === 0) break;
      }
    } catch(re){ console.log('[CLEAR-IMAGES] redis scan err', re.message); }
    console.log('[CLEAR-IMAGES] Cleared RAM + ' + cleared + ' Redis image attachment cache keys');
    res.json({ ok: true, cleared: cleared, message: 'ล้างแคชรูปทั้งหมดแล้วครับ รอบหน้าจะดึงรูปใหม่จาก GitHub' });
  } catch(e){
    res.json({ ok: false, error: e.message });
  }
});
app.get('/status', function(req,res){
  const html = '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>เช็คบอท อารมณ์ดี Shop</title>'
    + '<style>body{font-family:sans-serif;max-width:720px;margin:0 auto;padding:24px 20px;line-height:1.8;color:#111}h1{font-size:28px;margin:0 0 8px}h2{font-size:22px;margin:28px 0 8px}hr{border:none;border-top:1px solid #ccc;margin:24px 0}input{width:100%;box-sizing:border-box;padding:12px 14px;font-size:16px;border:1px solid #999;border-radius:4px;margin:12px 0}button{background:#0b7cff;color:#fff;border:none;padding:12px 22px;font-size:17px;font-weight:bold;border-radius:8px;cursor:pointer}#result{background:#f1f1f1;border-radius:8px;padding:12px 14px;margin:16px 0;white-space:pre-wrap;word-break:break-all;min-height:44px}a{color:#5b2ee5}</style></head><body>'
    + '<h1>✅ เช็คบอท อารมณ์ดี Shop</h1><p>พิมพ์ <b>hello</b> แล้วกดปุ่ม ถ้าบอทตอบว่า <b>hello</b> แปลว่าเว็บเซิร์ฟเวอร์ทำงาน</p>'
    + '<h2>1) เช็คเว็บเซิร์ฟเวอร์</h2><p>ถ้าหน้านี้เปิดได้ แปลว่าเว็บเซิร์ฟเวอร์ทำงาน</p>'
    + '<h2>2) เช็ค Webhook</h2><p><a href="/">กลับไปหน้า Bot Check</a> ดู Page ID / Sender ID ถ้ามีข้อความเข้าแล้วจะขึ้นตรงนั้น</p>'
    + '<h2>3) สถานะตอนนี้</h2><div id="result">กำลังโหลด...</div>'
    + '<script>fetch("/check").then(function(r){ return r.json(); }).then(function(d){ document.getElementById("result").textContent = JSON.stringify(d, null, 2); }).catch(function(e){ document.getElementById("result").textContent = "โหลดไม่ได้: " + e; });</script></body></html>';
  res.send(html);
});
app.get('/line-webhook', function(req,res){ res.status(200).send('LINE_WEBHOOK_OK'); });
app.post('/line-webhook', async function(req,res){
  res.status(200).send('OK');
  try{
    const events = (req.body && req.body.events) || [];
    for(const ev of events){
      const src = (ev && ev.source) || {};
      const gid = src.groupId || src.roomId || '';
      if(gid){
        await saveLineGroupId(gid);
        const nowStr = new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' });
        LAST_LINE = {
          time: nowStr,
          status: 'ตรวจพบกลุ่ม LINE แล้ว ✅ (พร้อมส่งออเดอร์)',
          groupId: LINE_GROUP_ID || gid,
          detail: 'event=' + (ev.type || 'unknown')
        };
      }
    }
  } catch(e){ console.log('line-webhook error', e.message); }
});
app.get('/line-slip-webhook', function(req,res){ res.status(200).send('LINE_SLIP_WEBHOOK_OK'); });
app.post('/line-slip-webhook', async function(req,res){
  res.status(200).send('OK');
  try{
    const events = (req.body && req.body.events) || [];
    console.log('[LINE-SLIP-WEBHOOK] received events=' + events.length);
    for(const ev of events){
      const src = (ev && ev.source) || {};
      const gid = src.groupId || src.roomId || '';
      console.log('[LINE-SLIP-WEBHOOK] type=' + (ev && ev.type || '-') + ' sourceType=' + (src.type || '-') + ' gid=' + (gid || '-'));
      if(gid){
        await saveLineSlipGroupId(gid);
        const nowStr = new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' });
        LAST_LINE_SLIP = {
          time: nowStr,
          status: 'ตรวจพบกลุ่ม LINE สลิปแล้ว ✅ (พร้อมส่งสลิป)',
          groupId: LINE_SLIP_GROUP_ID || gid,
          detail: 'event=' + (ev.type || 'unknown')
        };
      }
    }
  } catch(e){ console.log('line-slip-webhook error', e.message); }
});
app.get('/line-tracking-webhook', function(req,res){ res.status(200).send('LINE_TRACKING_WEBHOOK_OK'); });
app.post('/line-tracking-webhook', async function(req,res){
  res.status(200).send('OK');
  try{
    const events = (req.body && req.body.events) || [];
    console.log('[LINE-TRACKING-WEBHOOK] received events=' + events.length);
    for(const ev of events){
      const src = (ev && ev.source) || {};
      const gid = src.groupId || src.roomId || '';
      console.log('[LINE-TRACKING-WEBHOOK] type=' + (ev && ev.type || '-') + ' sourceType=' + (src.type || '-') + ' gid=' + (gid || '-'));
      if(gid){
        await saveLineTrackingGroupId(gid);
        const nowStr = new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' });
        LAST_LINE_TRACKING = {
          time: nowStr,
          status: 'ตรวจพบกลุ่ม LINE ตามของแล้ว ✅ (พร้อมส่งแจ้งตามของ)',
          groupId: LINE_TRACKING_GROUP_ID || gid,
          detail: 'event=' + (ev.type || 'unknown')
        };
      }
    }
  } catch(e){ console.log('line-tracking-webhook error', e.message); }
});
async function handleLineCanntAnswersWebhook(req, res){
  res.status(200).send('OK');
  try{
    const events = (req.body && req.body.events) || [];
    console.log('[LINE-CANNTANSWERS-WEBHOOK] received events=' + events.length);
    for(const ev of events){
      const src = (ev && ev.source) || {};
      const gid = src.groupId || src.roomId || '';
      console.log('[LINE-CANNTANSWERS-WEBHOOK] type=' + (ev && ev.type || '-') + ' sourceType=' + (src.type || '-') + ' gid=' + (gid || '-'));
      if(gid){
        await saveLineCanntAnswersGroupId(gid);
        const nowStr = new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' });
        LAST_LINE_CANNTANSWERS = {
          time: nowStr,
          status: 'ตรวจพบกลุ่ม LINE แจ้งตอบไม่ได้แล้ว ✅ (พร้อมส่งแจ้งเตือน)',
          groupId: sanitizeLineTargetId(LINE_CANNTANSWERS_GROUP_ID) || gid,
          detail: 'event=' + (ev.type || 'unknown')
        };
      }
    }
  } catch(e){ console.log('line-canntanswers-webhook error', e.message); }
}
app.get('/line-canntanswers-webhook', function(req,res){ res.status(200).send('LINE_CANNTANSWERS_WEBHOOK_OK'); });
app.post('/line-canntanswers-webhook', handleLineCanntAnswersWebhook);
app.get('/line-cantanswer-webhook', function(req,res){ res.status(200).send('LINE_CANNTANSWERS_WEBHOOK_OK'); });
app.post('/line-cantanswer-webhook', handleLineCanntAnswersWebhook);
app.head('/slip-img/:id', function(req,res){
  const item = TEMP_SLIP_CACHE.get(String(req.params.id || ''));
  if(!item || !item.buf) return res.sendStatus(404);
  res.setHeader('Content-Type', item.mimeType || 'image/jpeg');
  res.setHeader('Content-Length', String(item.buf.length));
  return res.sendStatus(200);
});
app.get('/slip-img/:id', function(req,res){
  const item = TEMP_SLIP_CACHE.get(String(req.params.id || ''));
  if(!item || !item.buf) return res.sendStatus(404);
  res.setHeader('Content-Type', item.mimeType || 'image/jpeg');
  res.setHeader('Content-Length', String(item.buf.length));
  res.setHeader('Cache-Control', 'public, max-age=300');
  return res.send(item.buf);
});
app.get('/webhook', function(req,res){
  const mode = req.query['hub.mode']; const token = req.query['hub.verify_token']; const challenge = req.query['hub.challenge'];
  if(mode === 'subscribe' && token === VERIFY_TOKEN) return res.status(200).send(challenge);
  return res.sendStatus(403);
});
const imageTimers = new Map();
const chatBatchTimers = new Map();
const chatBatchMem = new Map();
const chatBatchLock = new Set();

function clearChatBatch(senderId){
  if(chatBatchTimers.has(senderId)){
    clearTimeout(chatBatchTimers.get(senderId));
    chatBatchTimers.delete(senderId);
  }
  chatBatchMem.delete(senderId);
}
async function pushChatBatchItem(senderId, item){
  const list = chatBatchMem.get(senderId) || [];
  list.push(item);
  chatBatchMem.set(senderId, list);
}
async function popChatBatchItems(senderId){
  const memItems = chatBatchMem.get(senderId) || [];
  chatBatchMem.delete(senderId);
  return memItems;
}
const PENDING_INTERRUPT_STAGES = [
  'await_order_confirm',
  'await_address',
  'await_address_after_transfer',
  'await_phone',
  'await_address_detail',
  'await_address_image_confirm',
  'await_address_correction',
  'await_payment',
  'await_phone_confirm',
  'await_phone_choose',
  'await_transfer_slip',
  'await_transfer_confirm',
  'await_code_prefix',
  'await_code_prefix_confirm'
];
function buildOrderConfirmBubbles(order, opts){
  if(!order) return [ASK_ADDRESS_ONLY_REPLY];
  const qty = Number(order.qty || 0) || ((order.codes ? order.codes.length : 0) + (order.colors ? order.colors.length : 0) + (order.dressColors ? order.dressColors.length : 0) + (order.ruffleQty || 0) + (order.dressQty || 0) + (order.krajomQty || 0));
  if(qty <= 0) return [ASK_ADDRESS_ONLY_REPLY];
  const isRem = !!(opts && opts.useRemote && order.remote);
  const calc = calcOrderTotal(Object.assign({}, order, { qty: qty }), isRem);
  const prodLine = formatCodesByProduct(order.codes, order.colors, order);
  const freeTxt = (qty >= 4 && !isRem) ? 'ส่งฟรีจ้า' : 'จ้า';
  const remTxt = isRem ? ' (รวมพื้นที่ห่างไกล +50.-)' : '';
  const lead = (opts && opts.lead) ? (String(opts.lead).trim() + '\n') : '';
  const extraNote = (opts && opts.extraNote) ? ('\n\n' + String(opts.extraNote).trim()) : '';
  const bubble1 = lead + prodLine + ' รวม ' + qty + ' ชุด = ' + calc.total + '.-' + freeTxt + remTxt + extraNote;
  return [bubble1, ORDER_CONFIRM_Q];
}
async function sendOrderConfirmSequence(senderId, order, opts){
  order.stage = 'await_order_confirm';
  const parts = buildOrderConfirmBubbles(order, opts);
  for(let i = 0; i < parts.length; i++){
    await sendText(senderId, parts[i]);
    if(i < parts.length - 1) await sleep(450);
  }
  return parts;
}
function isOrderConfirmWrongOnly(text){
  if(!text) return false;
  if(extractCodes(text).length > 0 || extractColors(text).length > 0 || !!extractQty(text) || extractMultiStyleQty(text).totalQty > 0) return false;
  if(extractPhones(text).length > 0 || hasAddressMarker(text)) return false;
  const s = normalizeText(String(text)).trim().toLowerCase();
  if(!s) return false;
  const wrongSignals = ['ไม่ถูก','ไม่ถุก','ผิด','ไม่ใช่','ไม่ตรง','ไม่ครบ','ขาดไป','เกินไป','ขอแก้','แก้ไข','เปลี่ยน','ยกเลิกอัน'];
  return wrongSignals.some(function(w){ return s.includes(w); });
}
function buildPendingStageFollowup(order){
  if(!order) return null;
  if(order.stage === 'await_phone'){
    return 'ขอเบอร์โทรและเบอร์โทรสำรองด้วยจ้าคุณพี่ 🙏';
  }
  if(order.stage === 'await_address_detail' && order.missingAddrFields && order.missingAddrFields.length){
    return formatMissingAddressReply(order.missingAddrFields);
  }
  if(order.stage === 'await_order_confirm'){
    return buildOrderConfirmBubbles(order);
  }
  if(order.stage === 'await_address'){
    return ASK_ADDRESS_ONLY_REPLY;
  }
  if(order.stage === 'await_address_after_transfer'){
    const hasItems = (order.qty && order.qty > 0) || (order.codes && order.codes.length) || (order.colors && order.colors.length) || (order.dressColors && order.dressColors.length) || (order.krajomQty && order.krajomQty > 0);
    if(hasItems){
      const qtyPaid = order.qty || 1;
      const prodPaid = formatCodesByProduct(order.codes, order.colors, order);
      return prodPaid + ' รวม ' + qtyPaid + ' ชุด โอนแล้ว\n\nรบกวนขอ\nชื่อ \nเบอร์โทรและเบอร์โทรสำรอง \nที่อยู่จร้า📬😘';
    }
    return 'รบกวนขอ\nชื่อ \nเบอร์โทรและเบอร์โทรสำรอง \nที่อยู่จร้า📬😘';
  }
  if(order.stage === 'await_address_image_confirm'){
    return buildAddressConfirmBubbles(order);
  }
  if(order.stage === 'await_address_correction'){
    return ADDRESS_IMAGE_REASK_REPLY;
  }
  if(order.stage === 'await_phone_confirm' && order.phone){
    return formatPhone(order.phone) + '\n\n👆👆รบกวน ตรวจสอบเบอร์โทรอีก 1 รอบจ้า\n.\n.\nเบอร์โทรถูกต้องนะจ้ะ🥰';
  }
  if(order.stage === 'await_phone_choose'){
    return 'คุณพี่ใช้เบอร์ไหนนะจ้ะ';
  }
  if(order.stage === 'await_payment'){
    return order.remote ? 'คุณพี่สะดวกไหมจ้ะ🥹🥹' : 'คุณพี่สะดวกปลายทางหรือโอนดีจ้ะ😘';
  }
  if(order.stage === 'await_transfer_slip' || order.stage === 'await_transfer_confirm'){
    return ASK_SLIP_REPLY;
  }
  if(order.stage === 'await_code_prefix'){
    return ASK_PREFIX_REPLY;
  }
  if(order.stage === 'await_code_prefix_confirm' && order.pendingPrefix){
    return order.pendingPrefix + ' ทุกรหัสถูกไหมจ้ะ';
  }
  if(order.stage === 'await_tracking_phone'){
    return 'รบกวนขอเบอร์โทรที่ใช้สั่งซื้อหน่อยจ้า เดี๋ยวทางร้านรีบเช็คพัสดุให้เลยค่า😘';
  }
  if(order.stage === 'await_tracking_phone_confirm' && (order.trackingOldPhone || order.phone)){
    return buildTrackingPhoneConfirmText(order.trackingOldPhone || order.phone);
  }
  if(order.stage === 'await_tracking_new_phone'){
    return 'รบกวนแจ้งเบอร์โทรที่ถูกต้องมาให้ทางร้านหน่อยจ้าคุณพี่ เดี๋ยวทางร้านแก้ในระบบให้ค่า🙏';
  }
  if(order.stage === 'await_tracking_new_phone_confirm' && order.pendingNewTrackingPhone){
    return buildTrackingPhoneConfirmText(order.pendingNewTrackingPhone);
  }
  return null;
}
function normalizeForDedup(txt){
  return String(txt || '').replace(/\s+/g, '').trim();
}
function isPureGreetingForFastDelay(text, history){
  if(!text) return false;
  const s = normalizeText(text).trim().toLowerCase();
  if(!s) return false;
  if(isTrackingQuestion(text) || hasTrackingHint(text) || isMissingItemComplaint(text) || isWrongOrDefectComplaint(text) || isNeedsAdminDirect(text) || isStockAvailabilityQuestion(text) || hasComplaintHint(text) || isReceivedOrderFeedback(text) || isReturnedOrRejectedParcelNotice(text) || isWantChooseColorQuestion(text) || !!isOldPromo189Question(text) || isStylePriceQuestion(text)) return false;
  if(extractCodes(text).length > 0 || extractPhones(text).length > 0 || hasAddressMarker(text)) return false;
  if(isWantImagesRepeat(text)) return true;
  if((!history || history.length === 0) && s.length <= 20 && !extractQty(text) && extractColors(text).length === 0) return true;
  return false;
}
async function sendBankTransferSequence(senderId, order, sendRemotePics){
  const totalT = order.total || calcOrderTotal(order).total || 0;
  order.total = totalT;
  order.payment = 'transfer';
  order.stage = 'await_transfer_slip';
  if(sendRemotePics){
    await sendRemoteAreaImages(senderId);
    if(order) order.remoteImagesSent = true;
    await sleep(500);
  }
  await sendText(senderId, 'ได้จ้า'); await sleep(450);
  await sendText(senderId, 'ธนาคาร ออมสิน ▶\n020475444160\nพิพัฒน์ รู้ประกอบกิจ✅'); await sleep(450);
  await sendText(senderId, 'ยอด ' + totalT + '.-จ้า'); await sleep(450);
  await sendText(senderId, 'กราบขอบพระคุณที่ให้ความไว้วางใจค่า😘');
}
async function finalizeCompletedOrder(senderId, state, userText, pageId, lineOpts){
  const order = state.order;
  const history = state.history;
  // 1) ตรวจสอบและกู้คืนจำนวน/รหัส/ยอดจากประวัติแชท (เช่น กรณีแอดมินพิมพ์สรุปงานและชี้นิ้วค้างไว้) เพื่อป้องกันไม่ให้ส่งใบสรุป Cod 0 / รวม 0 ชุดเด็ดขาด!
  if(!order.qty || order.qty <= 0){
    const derivedQty = (order.codes ? order.codes.length : 0) + (order.colors ? order.colors.length : 0) + (order.dressColors ? order.dressColors.length : 0) + (order.ruffleQty || 0) + (order.dressQty || 0) + (order.krajomQty || 0);
    if(derivedQty > 0) order.qty = derivedQty;
  }
  if((!order.qty || order.qty <= 0) && Array.isArray(history) && history.length){
    for(let hi = history.length - 1; hi >= 0; hi--){
      const h = history[hi];
      if(!h || !h.text) continue;
      const rec = extractOrderFromAdminSummary(h.text);
      if(rec && (rec.qty > 0 || (rec.codes && rec.codes.length))){
        applyAdminSummaryToOrder(order, rec);
        console.log('[FINALIZE-RECOVER] Recovered order from history: qty=' + order.qty + ' total=' + order.total + ' codes=' + (order.codes || []).join(','));
        break;
      }
    }
  }
  if(order.qty > 0 && (!order.total || order.total <= 0)){
    order.total = calcOrderTotal(order).total;
  }
  if(!order.qty || order.qty <= 0 || !order.total || order.total <= 0){
    console.log('[FINALIZE-GUARD-ZERO] Blocked bogus 0-qty/0-total summary for sender=' + senderId + ' qty=' + (order.qty || 0) + ' total=' + (order.total || 0));
    order.skipReviewFollowup = true;
    order.stage = 'await_admin_reply';
    clearReadFollowup(senderId);
    await sendCanntAnswersToLineGroup(senderId, order, '[ป้องกันสรุปงานยอด 0] ลูกค้ายืนยันเบอร์แล้วแต่ไม่พบรายการสินค้าในระบบ กรุณาเข้าตรวจและสรุปงานให้ลูกค้าครับ (ข้อความลูกค้า: ' + String(userText || '') + ')', pageId || order.pageId || LAST_PAGE_ID);
    await saveState(senderId, state, { silent: true });
    return false;
  }
  if(order.address && !order.addressSpellChecked){
    order.address = await correctThaiAddressSpelling(order.address);
    order.addressSpellChecked = true;
  }
  if(!order.fbName){
    await getFacebookUserName(senderId, order, pageId || order.pageId || LAST_PAGE_ID);
  }
  await resolveOrderCustomerName(senderId, order, pageId || order.pageId || LAST_PAGE_ID, order.name);
  const summary = formatOrderSummary(order);
  await sendText(senderId, summary); await sleep(600);
  order.stage = 'done';
  order.doneAt = Date.now();
  if(!order.addressSentAt){
    order.addressSentAt = order.doneAt;
    order.addressDateText = formatThaiShortDate(order.addressSentAt);
  }
  await saveTrackingProfile(senderId, { phone: order.phone, phone2: order.phone2, name: order.name, address: order.address, addressSentAt: order.addressSentAt, doneAt: order.doneAt, addressDateText: order.addressDateText });
  clearReadFollowup(senderId);
  history.push({ role: 'user', text: userText }, { role: 'model', text: summary });
  await sendClosing(senderId);
  await schedulePendingLineOrder(senderId, order, summary, lineOpts || null);
  await sendMetaPurchaseCAPI(senderId, pageId || order.pageId || LAST_PAGE_ID, order);
  await saveState(senderId, state);
}
function snapshotPrevDoneOrder(senderId, order){
  const sid = String(senderId || '');
  const prevPending = PENDING_LINE_ORDERS.get(sid);
  const doneAt = Number((order && order.doneAt) || 0);
  const within24h = !!(doneAt && (Date.now() - doneAt < 24 * 60 * 60 * 1000));
  return {
    wasDone: !!(order && order.stage === 'done' && !order.declined),
    lineSent: !!(order && order.lineSent),
    linePending: !!(order && order.linePending) || !!prevPending,
    pendingPrefix: (prevPending && prevPending.prefix) ? String(prevPending.prefix) : '',
    doneAt: doneAt,
    within24h: within24h,
    payment: (order && order.payment) ? String(order.payment) : '',
    slipVerified: !!(order && order.slipVerified),
    paidAmount: Number((order && order.paidAmount) || 0),
    total: Number((order && order.total) || 0),
    capiSent: !!(order && order.capiSent)
  };
}
async function tryFinishOrderReplacement(senderId, state, userText, pageId, prevSnap, opts){
  if(!prevSnap || !prevSnap.wasDone || !prevSnap.within24h) return false;
  const order = state.order;
  const history = state.history;
  if(!order || !order.name || !order.phone || !order.address) return false;
  const forceReplace = !!(opts && opts.forceReplace);
  if(!forceReplace && !isReplaceOrder(userText)) return false;

  order.remote = isRemote(order.address);
  const calc = calcOrderTotal(order);
  order.total = calc.total;
  const askedInTime = !!(userText && normalizeText(userText).includes('ทัน'));
  const leadTxt = askedInTime ? 'ทันจ้า แก้ไขรายการให้เรียบร้อยแล้วจ้าคุณพี่😘' : 'แก้ไขรายการให้เรียบร้อยแล้วจ้าคุณพี่😘';
  const paidRef = prevSnap.paidAmount || prevSnap.total || 0;
  const canAutoDone = (prevSnap.payment === 'cod') || (prevSnap.payment === 'transfer' && prevSnap.slipVerified && calc.total <= paidRef);

  if(canAutoDone){
    order.payment = prevSnap.payment;
    order.slipVerified = prevSnap.slipVerified;
    order.paidAmount = prevSnap.paidAmount;
    order.capiSent = prevSnap.capiSent;
    order.stage = 'done';
    order.doneAt = Date.now();
    order.lineSent = false;
    if(!order.fbName){
      await getFacebookUserName(senderId, order, pageId || order.pageId || LAST_PAGE_ID);
    }
    const updatedSum = formatOrderSummary(order);
    const linePrefix = prevSnap.lineSent ? '⚠️ [แก้ไขออเดอร์เดิม - ยกเลิกอันก่อนหน้า]' : (prevSnap.pendingPrefix || '');
    const replyDone = leadTxt + '\n\n' + updatedSum;
    await schedulePendingLineOrder(senderId, order, updatedSum, { force: !!linePrefix, prefix: linePrefix });
    history.push({ role: 'user', text: (opts && opts.userLog) || userText || '[เปลี่ยนรายการ]' }, { role: 'model', text: '[เปลี่ยนรายการหลังสรุปงาน] ' + replyDone });
    await saveState(senderId, state);
    await sendText(senderId, replyDone);
    return true;
  }

  // กรณีโอนแล้วแต่ยอดใหม่สูงกว่ายอดเดิม หรือยังไม่มีวิธีจ่าย -> ไม่ต้องขอชื่อที่อยู่ใหม่ ให้แจ้งยอดและถามจ่าย/โอนส่วนต่างเลย
  await removePendingLineOrder(senderId, true);
  order.lineSent = false;
  order.linePending = false;
  order.linePendingAt = 0;
  order.isLineUpdate = prevSnap.lineSent ? '⚠️ [แก้ไขออเดอร์เดิม - ยกเลิกอันก่อนหน้า]' : (prevSnap.pendingPrefix || '');
  const prod = formatCodesByProduct(order.codes, order.colors, order);
  const freeTxt = (order.qty >= 4 && !order.remote) ? 'ส่งฟรีจ้า' : 'จ้า';
  const remTxt = order.remote ? ' (รวมพื้นที่ห่างไกล +50.-)' : '';
  if(prevSnap.payment === 'transfer' && prevSnap.slipVerified && calc.total > paidRef){
    const diff = calc.total - paidRef;
    order.payment = 'transfer';
    order.slipVerified = false;
    order.stage = 'await_transfer_slip';
    const replyDiff = (askedInTime ? 'ทันจ้า ' : 'ได้เลยจ้า ') + 'เปลี่ยนรายการให้แล้วนะจ้ะ\n' + prod + ' รวม ' + order.qty + ' ชุด = ' + calc.total + '.-' + freeTxt + remTxt + '\n\nคุณพี่โอนเพิ่มส่วนต่าง ' + diff + '.- แล้วส่งสลิปมาให้ทางร้านเช็คสักนิดนะจ้ะ😘';
    history.push({ role: 'user', text: (opts && opts.userLog) || userText || '[เปลี่ยนรายการ]' }, { role: 'model', text: replyDiff });
    await saveState(senderId, state);
    await sendText(senderId, replyDiff);
    return true;
  }
  order.stage = 'await_payment';
  const replyPay = (askedInTime ? 'ทันจ้า ' : 'ได้เลยจ้า ') + 'เปลี่ยนรายการให้แล้วนะจ้ะ\n' + prod + ' รวม ' + order.qty + ' ชุด = ' + calc.total + '.-' + freeTxt + remTxt + '\n\nคุณพี่สะดวกปลายทางหรือโอนดีจ้ะ😘';
  history.push({ role: 'user', text: (opts && opts.userLog) || userText || '[เปลี่ยนรายการ]' }, { role: 'model', text: replyPay });
  await saveState(senderId, state);
  await sendText(senderId, replyPay);
  return true;
}

app.post('/webhook', async function(req,res){
  res.status(200).send('EVENT_RECEIVED');
  try{
    const entries = (req.body && req.body.entry) || [];
    for(const entry of entries){
      const msgs = (entry && entry.messaging) || [];
      for(const messaging of msgs){
        await handleOneMessaging(messaging);
      }
      const changes = (entry && entry.changes) || [];
      for(const change of changes){
        await handleOneFeedChange(entry && entry.id, change);
      }
    }
  } catch(e){ console.log('webhook error', e.message); }
});

async function handleOneMessaging(messaging){
  try{
    if(!messaging) return;
    if(messaging.message && messaging.message.is_echo){
      const customerId = (messaging.recipient && messaging.recipient.id) ? messaging.recipient.id : '';
      const echoPageId = (messaging.sender && messaging.sender.id) ? messaging.sender.id : '';
      const echoText = (messaging.message.text || '').trim();
      const echoLower = echoText.toLowerCase();
      const echoMid = messaging.message.mid || '';
      const echoAppId = messaging.message.app_id || '';
      const echoAtts = (messaging.message.attachments) || [];
      const hasNonStickerAtt = echoAtts.some(function(a){ return a && a.payload && !a.payload.sticker_id; });
      if(customerId){
        const isShiftPause = isAdminShiftPauseCommand(echoText);
        if(echoLower === 'stop' || echoLower === '/stop' || echoLower === 'ปิดบอท' || isShiftPause){
          clearChatBatch(customerId);
          await pauseBotForUser(customerId, isShiftPause ? echoText : 'stop');
          return;
        }
        if(echoLower === 'on' || echoLower === '/on' || echoLower === 'เปิดบอท'){
          await resumeBotForUser(customerId);
          return;
        }
        if(isLikelyBotEcho(customerId, echoMid, echoText, hasNonStickerAtt)){
          return;
        }
        // เคส 2: พนักงานโทรยืนยันแล้ว พิมพ์ "ยืนยันแล้ว" -> สรุปงาน + อวยพร + ส่งรูปแอดไลน์ + ส่งเข้ากลุ่ม LINE ทันที
        if(isAdminPhoneConfirmedEcho(echoText)){
          clearChatBatch(customerId);
          clearReadFollowup(customerId);
          const stConfirm = await getState(customerId);
          const oConfirm = stConfirm.order || {};
          if(echoPageId) oConfirm.pageId = echoPageId;
          if(oConfirm.stage !== 'done' && oConfirm.name && oConfirm.phone && oConfirm.address){
            await removePendingPhoneConfirm(customerId);
            oConfirm.phoneConfirmAskedAt = 0;
            oConfirm.skipReviewFollowup = true;
            if(!oConfirm.payment) oConfirm.payment = oConfirm.slipVerified ? 'transfer' : 'cod';
            if(!oConfirm.qty) oConfirm.qty = (oConfirm.codes ? oConfirm.codes.length : 0) + (oConfirm.colors ? oConfirm.colors.length : 0) + (oConfirm.dressColors ? oConfirm.dressColors.length : 0) + (oConfirm.krajomQty || 0);
            if(!oConfirm.total && oConfirm.qty) oConfirm.total = calcOrderTotal(oConfirm).total;
            console.log('[ADMIN-CONFIRM] Staff typed ยืนยันแล้ว -> finalizing order customer=' + customerId);
            await finalizeCompletedOrder(customerId, stConfirm, '[พนักงานโทรยืนยันแล้ว]', echoPageId || oConfirm.pageId || LAST_PAGE_ID, oConfirm.isLineUpdate ? { force: true, prefix: oConfirm.isLineUpdate } : null);
            oConfirm.isLineUpdate = '';
            await saveState(customerId, stConfirm);
          } else {
            console.log('[ADMIN-CONFIRM] Skipped (done or incomplete order) customer=' + customerId + ' stage=' + oConfirm.stage);
          }
          return;
        }
        // เคส 3: พนักงานโทร 3 สายไม่รับ พิมพ์ขอเบอร์สำรอง -> ตั้งสถานะรอคำตอบเบอร์สำรองจากลูกค้า
        if(isAdminMissedCallAskBackupEcho(echoText)){
          clearReadFollowup(customerId);
          const stBackup = await getState(customerId);
          const oBackup = stBackup.order || {};
          if(echoPageId) oBackup.pageId = echoPageId;
          appendHistoryMerged(stBackup.history, 'model', echoText);
          if(oBackup.stage !== 'done'){
            oBackup.stage = 'await_backup_phone_after_call';
            oBackup.skipReviewFollowup = true;
            if(!(oBackup.remote || isRemote(oBackup.address || '')) && !oBackup.phoneConfirmAskedAt){
              oBackup.phoneConfirmAskedAt = Date.now();
            }
            console.log('[ADMIN-BACKUP-ASK] Waiting customer reply for backup phone customer=' + customerId);
          }
          await saveState(customerId, stBackup, { silent: true });
          return;
        }
        // ข้ามข้อความอัตโนมัติของระบบ Facebook/Meta (เช่น การ์ดปุ่ม "โทรเลยเพื่อให้ได้รับบริการเร็วขึ้น") เพื่อประหยัด Redis และไม่ปนประวัติแชท
        if(echoText && (echoText.includes('โทรเลยเพื่อให้ได้รับบริการเร็วขึ้น') || echoText.includes('ไม่สามารถดูข้อความนี้ได้บนแอพ'))){
          console.log('[ECHO-META-AUTO-SKIP] customer=' + customerId + ' text=' + echoText.slice(0, 60));
          return;
        }
        // ข้อความที่แอดมินพิมพ์เอง (รวมถึงจาก Meta Business Suite / Facebook Web ที่มี app_id ติดมาด้วย)
        clearReadFollowup(customerId);
        if(isAdminNoFollowupHandover(echoText)){
          setBoundedMap(ADMIN_HANDOVER_NO_FOLLOWUP, String(customerId), Date.now());
          console.log('[ADMIN-HANDOVER-NO-FOLLOWUP] Disabled 10-min review follow-up for customer=' + customerId + ' text=' + echoText.slice(0, 60));
        }
        console.log('[ECHO-ADMIN] customer=' + customerId + ' app_id=' + (echoAppId || '-') + ' text=' + (echoText || '[ไฟล์/รูป]').slice(0, 100).replace(/\n/g, ' '));
        const adminRecordText = echoText || (hasNonStickerAtt ? '[แอดมินส่งรูป/ไฟล์]' : '');
        if(adminRecordText && !isStickerOrEmojiOnly(adminRecordText)){
          await recordPausedTurn(customerId, 'model', adminRecordText, echoPageId);
        }
      }
      return;
    }
    if(messaging.read && messaging.read.watermark){
      const readSenderId = (messaging.sender && messaging.sender.id) ? messaging.sender.id : '';
      await handleReadEvent(readSenderId, messaging.read.watermark);
      return;
    }
    if(messaging.delivery) return;
    if(!messaging.sender || !messaging.sender.id) return;
    const senderId = messaging.sender.id;
    const pageId = (messaging.recipient && messaging.recipient.id) ? messaging.recipient.id : '';
    LAST_PAGE_ID = pageId || LAST_PAGE_ID;

    // ข้อ 44: สติกเกอร์ / ยกนิ้วโป้ง -> ปกติไม่ต้องตอบ แต่ถ้ารอลูกค้ายืนยันเบอร์โทร/ยืนยันที่อยู่ ให้ถือว่าลูกค้าคอนเฟิร์ม!
    const _isStickerMsg = !!(messaging.message && messaging.message.sticker_id);
    let _rawText = (messaging.message && messaging.message.text) ? messaging.message.text : '';
    const _atts = (messaging.message && messaging.message.attachments) || [];
    const _isEmojiOnlyMsg = !!(_rawText && !_atts.length && isStickerOrEmojiOnly(_rawText));
    if(_isStickerMsg || _isEmojiOnlyMsg){
      const _isNegEmoji = _isEmojiOnlyMsg && (_rawText.includes('👎') || _rawText.includes('❌') || _rawText.includes('🚫'));
      const CONFIRM_ACCEPT_STAGES = ['await_order_confirm', 'await_phone_confirm', 'await_address_image_confirm', 'await_tracking_phone_confirm', 'await_tracking_new_phone_confirm', 'await_code_prefix_confirm'];
      let _acceptAsConfirm = false;
      if(!_isNegEmoji && !(await isBotPaused(senderId))){
        const _stStick = await getState(senderId);
        if(_stStick && _stStick.order && CONFIRM_ACCEPT_STAGES.includes(_stStick.order.stage) && !_stStick.order.declined){
          _acceptAsConfirm = true;
          if(_isStickerMsg) _rawText = '[สติกเกอร์ยืนยัน]';
          console.log('[INCOMING-STICKER-CONFIRM] Accepted sticker/emoji confirmation in stage=' + _stStick.order.stage + ' sender=' + senderId);
        }
      }
      if(!_acceptAsConfirm){
        if(_isStickerMsg) console.log('[INCOMING-STICKER] Ignored sticker_id=' + messaging.message.sticker_id + ' sender=' + senderId);
        else console.log('[INCOMING-EMOJI] Ignored emoji-only msg sender=' + senderId + ' text=' + _rawText);
        return;
      }
    }

    const _inText = _rawText ? _rawText : (_atts.length ? '[ส่งรูปมา]' : '[postback/ไฟล์]');
    LAST_EVENT.count += 1;
    STATS.received += 1; saveStats();
    LAST_EVENT.pageId = pageId;
    LAST_EVENT.senderId = senderId;
    LAST_EVENT.time = new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' });
    LAST_EVENT.text = _inText.slice(0,200);
    clearReadFollowup(senderId);
    const _nowUserMs = Date.now();
    setBoundedMap(LAST_USER_MSG_AT, senderId, _nowUserMs);

    if(await isBotPaused(senderId)){
      console.log('[INCOMING-PAUSED] Page ID=' + (pageId || '-') + ' Sender ID=' + senderId + ' text=' + _inText.slice(0,120).replace(/\n/g,' '));
      await recordPausedTurn(senderId, 'user', _inText, pageId);
      return;
    }
    console.log('[INCOMING] Page ID=' + (pageId || '-') + ' Sender ID=' + senderId + ' text=' + _inText.slice(0,120).replace(/\n/g,' '));

    const state = await getState(senderId);
    const history = state.history;
    const order = state.order;
    order.lastUserMsgAt = _nowUserMs;
    if(pageId) order.pageId = pageId;

    // คำสั่งรีเซ็ตความจำ ทำงานทันทีไม่ต้องรอ 30 วิ
    const _resetLower = _rawText.toLowerCase();
    if(_rawText && (_resetLower.includes('ล้างความจำ') || _resetLower.includes('รีเซ็ต') || _resetLower.includes('รีเซต') || _resetLower === 'reset' || _resetLower.includes('เริ่มใหม่') || _resetLower.includes('เริ่มไหม่') || _resetLower.includes('เริมใหม่'))){
      clearChatBatch(senderId);
      STATE_MEM_CACHE.delete(String(senderId));
      TRACK_PROFILE_CACHE.delete(String(senderId));
      PAUSE_MEM_CACHE.delete(String(senderId));
      try{ await redis.del('chat:' + senderId); } catch(e){ console.log('del error', e.message); }
      try{ await redis.del('track:' + senderId); } catch(e){}
      await removePendingPhoneConfirm(senderId);
      await removePendingLineOrder(senderId, true);
      ADMIN_HANDOVER_NO_FOLLOWUP.delete(String(senderId));
      clearReadFollowup(senderId);
      state.history = [];
      state.order = { qty: 0, codes: [], stage: 'idle', catalogSent: true, pageId: pageId || LAST_PAGE_ID, capiSent: false, lineSent: false, reviewFollowupSent: false, remoteImagesSent: false, declined: false, paidAmount: 0, slipVerified: false, skipReviewFollowup: false, ruffleQty: 0, dressQty: 0, isClaimCase: false, claimActiveAt: 0, parcelReturned: false, parcelReturnedAt: 0, lastUnverifiedSlipAt: 0, colorNote: '', noDupColor: false, excludeColors: [], trackingNumber: '', courier: '', trackingOldPhone: '', pendingNewTrackingPhone: '', lastUserMsgAt: _nowUserMs };
      await sendText(senderId, 'ล้างความจำแล้วจ้า เริ่มใหม่นะจ้ะคุณพี่😘');
      await sendWelcomeSequence(senderId);
      state.history.push({ role: 'user', text: _rawText }, { role: 'model', text: '[เริ่มใหม่ - ส่งรูปใหม่ทั้งหมด ' + IMAGE_ORDER.length + ' รูป + โปรโมชั่น 3 ก้อน]' });
      await saveState(senderId, state);
      return;
    }

    let queuedAnything = false;
    let hasSlipQueued = false;

    // จัดการรูปภาพที่ส่งเข้ามา (แยก สลิป / รูปสินค้า / รูปสาธุไม่เกี่ยวข้อง + ประหยัด Bandwidth)
    if(_atts.length){
      // ตัดสติกเกอร์ที่ Facebook แนบมาใน payload.sticker_id ทิ้งทันที ไม่ต้องโหลดรูป/ยิง Gemini
      const imgs = _atts.filter(function(a){ return a.type === 'image' && a.payload && a.payload.url && !a.payload.sticker_id; });
      const doneRefMs = order.doneAt || order.lastBotReplyAt || 0;
      const existingBatchBeforeImg = chatBatchMem.get(senderId) || [];
      const hasPendingBatchNow = existingBatchBeforeImg.length > 0;
      const withinLineDelayGrace = !!order.linePending || PENDING_LINE_ORDERS.has(String(senderId)) || (doneRefMs > 0 && (Date.now() - doneRefMs < Math.max(LINE_ORDER_DELAY_MS, 15 * 60 * 1000)));
      const isRecentDoneImageOnly = order.stage === 'done' && !(_rawText && _rawText.trim()) && !hasPendingBatchNow && !withinLineDelayGrace && doneRefMs > 0 && (Date.now() - doneRefMs < 24 * 60 * 60 * 1000);
      const isClaimEvidenceMedia = order.stage === 'await_claim_evidence';
      if(isClaimEvidenceMedia){
        console.log('[IMAGE-CLAIM-EVIDENCE] Customer sent claim photo/video -> leaving for admin sender=' + senderId);
        history.push({ role: 'user', text: _rawText ? (_rawText + ' [ส่งรูป/วีดีโอหลักฐานเคลม]') : '[ส่งรูป/วีดีโอหลักฐานเคลม]' });
        await saveState(senderId, state, { silent: true });
      } else if(imgs.length && isRecentDoneImageOnly){
        console.log('[IMAGE-SKIP-DONE] Skipped ' + imgs.length + ' image(s) within 24h after order done (saved Gemini bandwidth) sender=' + senderId);
      } else {
        for(const att of imgs){
          const cls = await classifyImageWithGemini(att.payload.url);
          console.log('[IMAGE-CLASSIFY] Sender=' + senderId + ' result=' + JSON.stringify(cls));
          if(cls.kind === 'OTHER'){
            // ข้อ 42: รูปสาธุ / ดอกไม้ / ไม่เกี่ยวกับสินค้า -> เงียบไม่ตอบ
            console.log('[IMAGE-IGNORE] Unrelated image ignored sender=' + senderId);
            continue;
          }
          if(cls.kind === 'ADDRESS' && (cls.addressText || cls.addrAddress || cls.addrPhone)){
            console.log('[IMAGE-ADDRESS] Sender=' + senderId + ' name=' + (cls.addrName || '-') + ' phone=' + (cls.addrPhone || '-') + ' addr=' + (cls.addrAddress || cls.addressText || '').slice(0, 140).replace(/\n/g, ' | '));
            await pushChatBatchItem(senderId, { type: 'address_img', addressText: cls.addressText || '', addrName: cls.addrName || '', addrPhone: cls.addrPhone || '', addrAddress: cls.addrAddress || '', pageId: pageId, at: _nowUserMs });
            queuedAnything = true;
            continue;
          }
          if(cls.kind === 'SLIP'){
            await pushChatBatchItem(senderId, { type: 'slip', amount: cls.amount, recipientMatch: cls.recipientMatch, recipientText: cls.recipientText || '', imageUrl: att.payload.url, slipCacheId: cls.slipCacheId || '', pageId: pageId, at: _nowUserMs });
            queuedAnything = true;
            hasSlipQueued = true;
          } else {
            await pushChatBatchItem(senderId, { type: 'product_img', code: cls.code || 'NOCODE', codes: Array.isArray(cls.codes) ? cls.codes : (cls.code ? [cls.code] : []), krajomQty: Number(cls.krajomQty || 0), isOrderList: cls.kind === 'ORDER_LIST', pageId: pageId, at: _nowUserMs });
            queuedAnything = true;
          }
        }
      }
    }

    // จัดการข้อความ
    if(_rawText && _rawText.trim()){
      // ข้อ 6, 9, 102: หลังสรุปงานเสร็จแล้ว พิมพ์ "ไม่มีค่ะ" / "รอรับอย่างเดียว" / "โอเค" -> เงียบไม่ตอบ
      if((order.stage === 'done' || order.stage === 'tracking_done') && isSilentAfterDone(_rawText)){
        console.log('[SILENT-AFTER-DONE] Ignored sender=' + senderId + ' text=' + _rawText);
        return;
      }
      await pushChatBatchItem(senderId, { type: 'text', text: _rawText, pageId: pageId, at: _nowUserMs });
      queuedAnything = true;
    }

    if(!queuedAnything){
      return;
    }

    // คำนวณเวลารอ: ข้อความทักเข้าครั้งแรก/ขอดูรูป = 0 วินาที (ตอบทันทีไม่ต้องรอ) | สลิป = 5 วินาที | ระหว่างคุย = 30 วินาที
    const existingBatch = chatBatchMem.get(senderId) || [];
    const isFirstChatText = (!history || history.length === 0) && !chatBatchLock.has(senderId) && !hasSlipQueued && existingBatch.length === 1 && existingBatch[0].type === 'text';
    const onlyFastGreeting = !hasSlipQueued && existingBatch.length === 1 && existingBatch[0].type === 'text' && isPureGreetingForFastDelay(existingBatch[0].text, history);
    const delayMs = (isFirstChatText || onlyFastGreeting) ? CHAT_FIRST_DELAY_MS : (hasSlipQueued ? CHAT_SLIP_DELAY_MS : CHAT_BATCH_DELAY_MS);

    if(chatBatchTimers.has(senderId)){
      clearTimeout(chatBatchTimers.get(senderId));
    }
    // ไม่ต้องยิง saveState ลง Redis แค่ตอนรอรวมแชท (ประหยัดคำสั่ง Redis) — ใช้ chatBatchTimers ใน RAM เช็คแทน

    console.log('[BATCH-SCHEDULE] Sender=' + senderId + ' items=' + existingBatch.length + ' waitMs=' + delayMs + (isFirstChatText ? ' (first-msg-instant)' : ''));
    chatBatchTimers.set(senderId, setTimeout(function(){
      flushChatBatch(senderId);
    }, delayMs));
  } catch(e){
    console.log('handleOneMessaging error', e.message);
  }
}

async function flushChatBatch(senderId){
  chatBatchTimers.delete(senderId);
  if(chatBatchLock.has(senderId)){
    // มีรอบก่อนหน้ากำลังประมวลผลอยู่ ให้รออีก 2 วิแล้วค่อยรันต่อ
    chatBatchTimers.set(senderId, setTimeout(function(){ flushChatBatch(senderId); }, 2000));
    return;
  }
  chatBatchLock.add(senderId);
  try{
    if(await isBotPaused(senderId)){
      clearChatBatch(senderId);
      console.log('[BATCH-ABORT] Paused sender=' + senderId);
      return;
    }
    const items = await popChatBatchItems(senderId);
    if(!items || !items.length) return;
    await processChatBatch(senderId, items);
  } catch(e){
    console.log('flushChatBatch error', e.message);
  } finally {
    chatBatchLock.delete(senderId);
  }
}

async function processChatBatch(senderId, items){
  const state = await getState(senderId);
  const history = state.history;
  const order = state.order;
  order.pendingImageReply = false;

  const pageId = (items.find(function(x){ return x.pageId; }) || {}).pageId || order.pageId || LAST_PAGE_ID || '';
  if(pageId) order.pageId = pageId;

  const slips = items.filter(function(x){ return x.type === 'slip'; });
  const productImgs = items.filter(function(x){ return x.type === 'product_img'; });
  const addressImgs = items.filter(function(x){ return x.type === 'address_img'; });
  const textItems = items.filter(function(x){ return x.type === 'text' && x.text && x.text.trim(); }).map(function(x){ return x.text.trim(); });
  const combinedText = textItems.join('\n').trim();
  const combinedLower = combinedText.toLowerCase();

  console.log('[BATCH-PROCESS] Sender=' + senderId + ' texts=' + textItems.length + ' prodImgs=' + productImgs.length + ' addrImgs=' + addressImgs.length + ' slips=' + slips.length + ' stage=' + order.stage);

  // =========================================================================
  // 1) จัดการสลิปโอนเงิน (ข้อ 98, 101)
  // =========================================================================
  if(slips.length){
    const slip = slips[slips.length - 1];
    const expectedTotal = order.total || calcOrderTotal(order).total || 0;
    let batchValidAmt = 0;
    for(const sItem of slips){
      if(sItem.recipientMatch && sItem.amount !== null && !isNaN(Number(sItem.amount))){
        batchValidAmt += Number(sItem.amount);
      }
    }
    const prevPaid = Number(order.paidAmount || 0);
    const totalPaid = Math.round((prevPaid + batchValidAmt) * 100) / 100;
    const isShortPayment = batchValidAmt > 0 && expectedTotal > 0 && totalPaid < expectedTotal;
    const isSlipVerified = (expectedTotal > 0) ? (batchValidAmt > 0 && totalPaid >= expectedTotal) : !!(slip.recipientMatch && slip.amount !== null);

    // ส่งรูปสลิปธนาคารทุกรูปที่ลูกค้าส่งมา เข้ากลุ่ม LINE สลิป (โทนี่ ส่งสลิป) ทันที
    let slipForwardedToLine = false;
    for(const sItem of slips){
      const rSlipLine = await sendSlipToLineGroup(sItem, order, senderId, {
        verified: isSlipVerified,
        expectedTotal: expectedTotal,
        pageId: pageId
      });
      if(rSlipLine && rSlipLine.ok) slipForwardedToLine = true;
    }

    if(isSlipVerified){
      order.paidAmount = totalPaid;
      order.slipVerified = true;
      order.payment = 'transfer';
      if(order.name && order.phone && order.address){
        // ยอดตรงกับออเดอร์แล้ว -> ก้อนที่ 1 ขอบคุณ + ก้อนที่ 2 ตรวจสอบเบอร์โทร
        order.stage = 'await_phone_confirm';
        const replyThank = 'กราบขอบพระคุณที่ให้ความไว้วางใจค่า😘';
        const replyVerify = formatPhone(order.phone) + '\n\n👆👆รบกวน ตรวจสอบเบอร์โทรอีก 1 รอบจ้า\n.\n.\nเบอร์โทรถูกต้องนะจ้ะ🥰';
        history.push({ role: 'user', text: '[ส่งสลิปโอนเงิน ยอด ' + totalPaid + ']' }, { role: 'model', text: replyThank + ' / [ส่งเช็คเบอร์ ' + order.phone + ']' });
        await saveState(senderId, state);
        await sendText(senderId, replyThank);
        await sleep(500);
        await sendText(senderId, replyVerify);
        return;
      }
      // ข้อ 98: ลูกค้าโอนก่อนส่งที่อยู่ -> ก้อนที่ 1 ขอบคุณ + ก้อนที่ 2 สรุปโอนแล้วขอชื่อเบอร์ที่อยู่
      const prodPaid = formatCodesByProduct(order.codes, order.colors, order);
      const qtyPaid = order.qty || 1;
      const replyThankPre = 'กราบขอบพระคุณที่ให้ความไว้วางใจค่า😘';
      const replyPaidAskAddr = prodPaid + ' รวม ' + qtyPaid + ' ชุด โอนแล้ว\n\nรบกวนขอ\nชื่อ \nเบอร์โทรและเบอร์โทรสำรอง \nที่อยู่จร้า📬😘';
      order.stage = 'await_address_after_transfer';
      history.push({ role: 'user', text: '[ส่งสลิปโอนเงิน ยอด ' + totalPaid + ']' }, { role: 'model', text: replyThankPre + ' / ' + replyPaidAskAddr });
      await saveState(senderId, state);
      await sendText(senderId, replyThankPre);
      await sleep(500);
      await sendText(senderId, replyPaidAskAddr);
      // ถ้าลูกค้าส่งที่อยู่มาในแบตช์เดียวกับสลิป ให้ไปต่อด้านล่าง
      if(!addressImgs.length && (!combinedText || isTransfer(combinedText) && !hasAddressMarker(combinedText) && extractPhones(combinedText).length === 0)){
        return;
      }
    } else if(isShortPayment){
      // ยอดโอนในสลิปน้อยกว่ายอดออเดอร์ -> แจ้งยอดที่ขาดและให้โอนเพิ่ม
      order.paidAmount = totalPaid;
      order.payment = 'transfer';
      order.stage = 'await_transfer_slip';
      const diffAmt = Math.round((expectedTotal - totalPaid) * 100) / 100;
      const replyShort = 'ยอด ' + expectedTotal + '.-จ้าคุณพี่ ขาดอีก ' + diffAmt + '.-ค่า รบกวนโอนเพิ่มให้ด้วยจ้า😘';
      history.push({ role: 'user', text: '[ส่งสลิปโอนเงิน ยอด ' + batchValidAmt + ' (ขาด ' + diffAmt + ')]' }, { role: 'model', text: replyShort });
      await saveState(senderId, state);
      await sendText(senderId, replyShort);
      return;
    } else {
      order.skipReviewFollowup = true;
      order.lastUnverifiedSlipAt = Date.now();
      clearReadFollowup(senderId);
      if(combinedText && isReceivedOrderFeedback(combinedText)){
        const recvSlipReply = getReceivedOrderReply(combinedText);
        history.push({ role: 'user', text: '[ส่งสลิปโอนเงิน] ' + combinedText }, { role: 'model', text: '[ลูกค้าแจ้งได้รับสินค้าแล้วพร้อมสลิป] ' + recvSlipReply });
        await saveState(senderId, state);
        await sendText(senderId, recvSlipReply);
        return;
      }
      const replyCheckSlip = 'ได้รับรูปสลิปแล้วจ้า รบกวนรอแอดมินตรวจสอบยอดสักครู่นะจ้ะ😘';
      history.push({ role: 'user', text: '[ส่งสลิปโอนเงิน รอตรวจสอบ]' }, { role: 'model', text: replyCheckSlip });
      await saveState(senderId, state);
      await sendText(senderId, replyCheckSlip);
      if(!slipForwardedToLine){
        const alertProd = (order && order.qty) ? (formatCodesByProduct(order.codes, order.colors, order) + ' (' + order.qty + ' ชุด)') : '-';
        const alertMsg = 'ชื่อเฟส: ' + (order.fbName || order.name || senderId)
          + '\n\nเบอร์: ' + (order.phone || '-')
          + '\n\nสินค้า: ' + alertProd
          + '\n\nยอดสลิป: ' + (slip.amount !== null ? slip.amount + ' บาท' : 'อ่านไม่ออก')
          + (expectedTotal > 0 ? (' | ยอดออเดอร์: ' + expectedTotal + ' บาท') : '')
          + '\n\nบัญชีปลายทาง: ' + (slip.recipientMatch ? 'ตรง (พิพัฒน์ รู้ประกอบกิจ) ✅' : 'ตรวจสอบอีกครั้ง (' + (slip.recipientText || '-') + ')');
        await sendLineAlert(alertMsg);
      }
      return;
    }
  }

  // =========================================================================
  // 2) จัดการรูปสินค้าที่ส่งเข้ามา (และรวมกับข้อความในแบตช์เดียวกัน)
  // =========================================================================
  let summarizedByProductImgs = false;
  const _batchHasComplaintOrTracking = !!(combinedText && (isMissingItemComplaint(combinedText) || isWrongOrDefectComplaint(combinedText) || isTrackingQuestion(combinedText) || isTrackingQuestion(combinedText.replace(/\s+/g, ''))));
  if(productImgs.length && !_batchHasComplaintOrTracking){
    const readCodes = [];
    let noCodeCount = 0;
    let imgKrajomQty = 0;
    let hasOrderListImg = false;
    for(const img of productImgs){
      if(img.isOrderList) hasOrderListImg = true;
      if(img.krajomQty && Number(img.krajomQty) > 0) imgKrajomQty += Number(img.krajomQty);
      const listInImg = (Array.isArray(img.codes) && img.codes.length)
        ? img.codes
        : ((img.code && img.code !== 'NOCODE') ? [img.code] : []);
      if(!listInImg.length){
        if(!(img.krajomQty && Number(img.krajomQty) > 0)) noCodeCount += 1;
        continue;
      }
      for(const rawC of listInImg){
        const n = normalizeCode(String(rawC || '').trim());
        if(!n) continue;
        if(img.isOrderList || !readCodes.includes(n)) readCodes.push(n);
      }
    }
    const _prevSnapImg = snapshotPrevDoneOrder(senderId, order);
    const _isReplaceImg = !!(combinedText && isReplaceOrder(combinedText));
    if(order.declined || order.stage === 'done' || order.stage === 'tracking_done' || order.stage === 'await_tracking_followup' || order.stage === 'await_claim_evidence' || order.stage === 'await_admin_reply'){
      order.skipReviewFollowup = false;
      order.trackingOldPhone = '';
      order.pendingNewTrackingPhone = '';
      order.codes = [];
      order.colors = [];
      order.dressColors = [];
      order.ruffleQty = 0;
      order.dressQty = 0;
      order.krajomQty = 0;
      order.isClaimCase = false;
      order.claimActiveAt = 0;
      order.capiSent = false;
      order.lineSent = false;
      order.reviewFollowupSent = false;
      order.remote = false;
      order.remoteImagesSent = false;
      order.declined = false;
      order.slipVerified = false;
      order.paidAmount = 0;
      order.payment = '';
      order.isLineUpdate = '';
      order.colorNote = '';
      order.noDupColor = false;
      order.excludeColors = [];
      if(combinedText) applyColorNotesToOrder(order, combinedText);
    } else if(_isReplaceImg && readCodes.length > 0){
      order.codes = [];
      order.colors = [];
      order.dressColors = [];
      order.ruffleQty = 0;
      order.dressQty = 0;
      order.krajomQty = 0;
    }
    if(!order.codes) order.codes = [];
    for(const c of readCodes){
      if(hasOrderListImg || !order.codes.includes(c)) order.codes.push(c);
    }
    if(imgKrajomQty > 0){
      order.krajomQty = (order.krajomQty || 0) + imgKrajomQty;
      if(!order.krajomNote) order.krajomNote = 'คละสีสวยๆ';
    }
    // ถ้าระหว่างส่งรูปมีพิมพ์รหัสมาด้วย ให้รวมเข้าไปด้วยเลย
    if(combinedText){
      const extraTextCodes = extractCodes(combinedText, { keepDuplicates: true });
      for(const ec of extraTextCodes){ if(!order.codes.includes(ec)) order.codes.push(ec); }
    }
    if(!order.codes.length && !(order.krajomQty > 0)){
      if(hasOrderListImg){
        const repPaperFail = 'ขออภัยจ้าคุณพี่ ทางร้านอ่านลายมือในกระดาษไม่ชัด รบกวนพิมพ์รหัสสินค้ามาให้ทางร้านหน่อยนะจ้ะ เช่น ด11 ด07 จะได้แพคถูกตรงปกค่า🙏';
        history.push({ role: 'user', text: (combinedText ? (combinedText + ' ') : '') + '[ส่งรูปกระดาษจดรหัสสินค้า]' }, { role: 'model', text: repPaperFail });
        await saveState(senderId, state);
        return await sendText(senderId, repPaperFail);
      }
      if(!combinedText){
        history.push({ role: 'user', text: '[ส่งรูปสินค้ามา ' + productImgs.length + ' รูป]' }, { role: 'model', text: 'อ่านป้ายไม่ออก' });
        await saveState(senderId, state);
        return await sendText(senderId, 'รูปนี้ชัดมากจ้ะคุณพี่ คุณพี่ชอบตัวนี้ใช่ไหมจ้ะ บอกเลขรหัสมาหน่อยนะจ้ะ เช่น A01');
      }
    } else {
      const colorLen = (order.colors && order.colors.length) ? order.colors.length : 0;
      const dColorLen = (order.dressColors && order.dressColors.length) ? order.dressColors.length : 0;
      if(combinedText && isCODChoice(combinedLower)) order.payment = 'cod';
      order.qty = order.codes.length + colorLen + dColorLen + (order.krajomQty || 0);
      // กรณีเปลี่ยนรายการหลังสรุปงาน (เช่น "ขอเปลี่ยนทันใหม่คะ จะเปลี่ยนเป็นคอกลม2ตัว ระบาย2ตัวคะ" + ส่งรูปสินค้า 4 รูป) -> ใช้ชื่อ/เบอร์/ที่อยู่เดิมและอัปเดตคิวชะลอ LINE 10 นาทีทันที!
      if(noCodeCount === 0 && await tryFinishOrderReplacement(senderId, state, combinedText, pageId, _prevSnapImg, { userLog: (combinedText ? (combinedText + ' ') : '') + '[ส่งรูปสินค้ามา ' + productImgs.length + ' รูป]' })){
        return;
      }
      const _keepAddrImg = !_prevSnapImg.wasDone && _isReplaceImg && order.phone && order.address && noCodeCount === 0;
      if(_keepAddrImg){
        order.remote = isRemote(order.address);
      } else {
        // กำลังรอเช็คออเดอร์ก่อนขอที่อยู่ ยังไม่บวกพื้นที่ห่างไกล +50 ล่วงหน้า (จะไปตรวจจริงตอนลูกค้าส่งที่อยู่เข้ามาใน proceedAfterAddress)
        order.remote = false;
        order.remoteImagesSent = false;
      }
      const calc = calcOrderTotal(order);
      order.total = calc.total;
      const freeTxt = (order.qty >= 4 && !order.remote) ? 'ส่งฟรีจ้า' : 'จ้า';
      const prodLine = formatCodesByProduct(order.codes, order.colors, order);
      if(_keepAddrImg){
        const remImgTxt = order.remote ? ' (รวมพื้นที่ห่างไกล +50.-)' : '';
        order.awaitingMissingCodes = false;
        order.stage = 'await_payment';
        const replyKeep = 'ได้เลยจ้า เปลี่ยนรายการให้แล้วนะจ้ะ\n' + prodLine + ' รวม ' + order.qty + ' ชุด = ' + calc.total + '.-' + freeTxt + remImgTxt + '\n\nคุณพี่สะดวกปลายทางหรือโอนดีจ้ะ😘';
        history.push({ role: 'user', text: (hasOrderListImg ? '[ส่งรูปกระดาษจดรหัสสินค้า]' : ('[ส่งรูปสินค้ามา ' + productImgs.length + ' รูป]')) }, { role: 'model', text: replyKeep });
        await saveState(senderId, state);
        await sendText(senderId, replyKeep);
      } else {
        let extraNoteImg = '';
        if(noCodeCount > 0){
          order.awaitingMissingCodes = true;
          extraNoteImg = 'อ่านได้ ' + order.codes.length + ' จาก ' + productImgs.length + ' รูปจ้ะคุณพี่ รูปที่อ่านป้ายไม่ออก ' + noCodeCount + ' รูป ช่วยพิมพ์รหัสป้ายแดงของรูปนั้นมาหน่อยนะจ้ะ เช่น A01';
        } else {
          order.awaitingMissingCodes = false;
        }
        const sentImgParts = await sendOrderConfirmSequence(senderId, order, { extraNote: extraNoteImg });
        history.push({ role: 'user', text: (hasOrderListImg ? '[ส่งรูปกระดาษจดรหัสสินค้า]' : ('[ส่งรูปสินค้ามา ' + productImgs.length + ' รูป]')) }, { role: 'model', text: '[สรุปเช็คออเดอร์ 2 ก้อน] ' + sentImgParts.join(' / ') });
        await saveState(senderId, state);
      }
      summarizedByProductImgs = true;
      if(!combinedText && !addressImgs.length) return;
      // กันตอบซ้ำ 2 รอบ: ถ้ารูปสินค้าเพิ่งสรุปยอดไปแล้ว และข้อความที่พิมพ์มาพร้อมรูปเป็นแค่ถามยอด/ยืนยันจำนวน (เช่น "6 ชุด รวมกี่บาท") ให้จบเลย
      const hasPaymentInCombo = isTransfer(combinedText) || isCOD(combinedText);
      const hasAddrOrPhoneInCombo = extractPhones(combinedText).length > 0 || getPhoneLengthIssue(combinedText) !== null || hasAddressMarker(combinedText);
      const hasNonPriceFaqInCombo = isFabricQuestion(combinedText) || isSizeQuestion(combinedText) || isReviewOrTruePicQuestion(combinedText) || isNotFitReturnQuestion(combinedText) || isCanOpenParcelQuestion(combinedText) || isSameLengthQuestion(combinedText) || isShopLocationQuestion(combinedText) || isDeliveryDaysQuestion(combinedText) || isShipDateQuestion(combinedText) || isTrackingQuestion(combinedText) || isNotHomeQuestion(combinedText) || !!isOldPromo189Question(combinedText, order.lastTopic) || !!isBargainOrWholesaleQuestion(combinedText) || isCodFeeQuestion(combinedText) || isCodAvailabilityQuestion(combinedText);
      if(!addressImgs.length && !hasPaymentInCombo && !hasAddrOrPhoneInCombo && !hasNonPriceFaqInCombo){
        console.log('[BATCH-IMG] Already summarized order from images -> skipping duplicate text reply:', combinedText.slice(0, 80).replace(/\n/g, ' '));
        return;
      }
    }
  }

  // =========================================================================
  // 2.5) จัดการรูปที่อยู่จัดส่ง (อ่าน ชื่อ/เบอร์/ที่อยู่ จากรูป -> ทวนให้ลูกค้ายืนยัน "ที่อยู่ถูกต้องไหมจ้ะ🥰")
  // =========================================================================
  if(addressImgs.length){
    const latestAddrImg = addressImgs[addressImgs.length - 1];
    const fallbackText = addressImgs.map(function(a){ return a.addressText || ''; }).filter(Boolean).join('\n');
    const parsedFromImgText = extractNameAndAddress(fallbackText, order.name);
    const imgPhones = extractPhones([latestAddrImg.addrPhone, fallbackText, combinedText].filter(Boolean).join(' '));
    const parsedName = cleanName(latestAddrImg.addrName || '') || parsedFromImgText.name || order.name || '';
    let parsedAddr = cleanAddress(latestAddrImg.addrAddress || '') || parsedFromImgText.address || '';
    if(parsedAddr){
      parsedAddr = await correctThaiAddressSpelling(parsedAddr);
    }
    if(parsedName && !isUseFacebookNamePhrase(parsedName)) order.name = parsedName;
    if(!order.name || isUseFacebookNamePhrase(parsedName) || hasUseFacebookNameRequest(fallbackText) || hasUseFacebookNameRequest(combinedText)){
      await resolveOrderCustomerName(senderId, order, pageId, fallbackText + '\n' + combinedText);
    }
    if(imgPhones.length > 0){
      order.phone = imgPhones[0];
      if(imgPhones.length >= 2) order.phone2 = imgPhones[1];
    }
    if(parsedAddr){
      order.address = parsedAddr;
      order.addressSpellChecked = true;
      order.addressSentAt = Date.now();
      order.addressDateText = formatThaiShortDate(order.addressSentAt);
      order.noMoo = false;
      order.addrAskCount = 0;
    }
    await saveTrackingProfile(senderId, { phone: order.phone, phone2: order.phone2, name: order.name, addressSentAt: order.addressSentAt, addressDateText: order.addressDateText });
    // ถ้าลูกค้าพิมพ์สั่งรหัส/จำนวนมาพร้อมรูปที่อยู่ในรอบเดียวกัน เก็บออเดอร์ด้วยก่อนทวนที่อยู่
    if(combinedText && !summarizedByProductImgs){
      const comboCodes = extractCodes(combinedText, { keepDuplicates: true });
      const comboQty = extractQty(combinedText);
      if(comboCodes.length){
        order.codes = comboCodes;
        order.colors = [];
        order.dressColors = [];
        order.qty = comboCodes.length + (order.krajomQty || 0);
        order.total = calcOrderTotal(order).total;
      } else if(comboQty && !order.qty){
        order.qty = comboQty;
        order.total = calcOrderTotal(order).total;
      }
    }
    if(!order.address && !order.phone){
      order.stage = 'await_address_correction';
      history.push({ role: 'user', text: '[ส่งรูปที่อยู่ - อ่านข้อมูลไม่ชัด]' }, { role: 'model', text: ADDRESS_IMAGE_REASK_REPLY });
      await saveState(senderId, state);
      return await sendText(senderId, ADDRESS_IMAGE_REASK_REPLY);
    }
    order.stage = 'await_address_image_confirm';
    const confirmParts = buildAddressConfirmBubbles(order);
    history.push({ role: 'user', text: '[ส่งรูปที่อยู่] ' + [order.name, order.phone, order.address].filter(Boolean).join(' ') }, { role: 'model', text: '[ทวนที่อยู่จากรูป 2 ก้อน] ' + confirmParts.join(' / ') });
    await saveState(senderId, state);
    if(summarizedByProductImgs) await sleep(500);
    await sendAddressConfirmSequence(senderId, order);
    return;
  }

  if(!combinedText) return;

  // =========================================================================
  // 3) โครงสร้างแยกตอบทีละก้อน (Multi-Bubble Queue) สำหรับคำถามย่อยภายใน 30 วิ
  // =========================================================================
  const bubbles = []; // { type: 'text'|'welcome'|'review'|'fabric_review'|'images', text?, files? }
  const sentTags = new Set();
  const sentTextsInBatch = new Set();
  let reviewImgsSentInBatch = false;
  function addTextBubble(tag, txt){
    if(tag && sentTags.has(tag)) return;
    if(tag) sentTags.add(tag);
    bubbles.push({ type: 'text', text: txt });
  }
  async function sendTextDedup(txt){
    const key = normalizeForDedup(txt);
    if(!key || sentTextsInBatch.has(key)) return false;
    sentTextsInBatch.add(key);
    await sendText(senderId, txt);
    return true;
  }
  async function flushBubbles(logNote){
    for(let i = 0; i < bubbles.length; i++){
      const b = bubbles[i];
      if(b.type === 'welcome'){
        order.catalogSent = true;
        await sendWelcomeSequence(senderId);
      } else if(b.type === 'review'){
        order.reviewFollowupSent = true;
        if(!reviewImgsSentInBatch){
          reviewImgsSentInBatch = true;
          await sendReviewImagesOnly(senderId);
        }
        await sendTextDedup(TRUE_TO_PIC_REPLY);
      } else if(b.type === 'fabric_review'){
        order.reviewFollowupSent = true;
        if(!reviewImgsSentInBatch){
          reviewImgsSentInBatch = true;
          await sendReviewImagesOnly(senderId);
        }
        await sendTextDedup(FABRIC_REPLY);
      } else if(b.type === 'images' && b.files){
        for(const fn of b.files){
          if(BASE_URL) await sendImage(senderId, BASE_URL + '/images/' + fn);
          await sleep(500);
        }
      } else if(b.type === 'text' && b.text){
        await sendTextDedup(b.text);
      }
      if(i < bubbles.length - 1) await sleep(550);
    }
    if(bubbles.length){
      const modelSummary = logNote || bubbles.map(function(b){ return b.text || ('[' + b.type + ']'); }).join(' / ').slice(0, 400);
      history.push({ role: 'user', text: combinedText }, { role: 'model', text: modelSummary });
      await saveState(senderId, state);
    }
  }

  // เก็บหมายเหตุสี / สีที่ไม่เอา (ข้อ 21, 30, 99, ไม่เอาสีส้ม) หากลูกค้าพิมพ์แทรกมาพร้อมกับอย่างอื่น
  applyColorNotesToOrder(order, combinedText);

  // =========================================================================
  // 4) ตรวจเช็คสถานะรหัสตกตัวอักษรหน้า (ข้อ 52 -> 53 -> 54)
  // =========================================================================
  if(order.stage === 'await_code_prefix' && order.pendingBareCodes && order.pendingBareCodes.length){
    const trimmedUp = combinedText.trim().toUpperCase();
    const prefixMap = { 'A': 'A', 'B': 'B', 'D': 'ด', 'ด': 'ด', 'เอ': 'A', 'บี': 'B', 'ดี': 'ด' };
    if(prefixMap[trimmedUp]){
      order.pendingPrefix = prefixMap[trimmedUp];
      order.stage = 'await_code_prefix_confirm';
      const replyAskConfirm = order.pendingPrefix + ' ทุกรหัสถูกไหมจ้ะ';
      addTextBubble('prefix_confirm', replyAskConfirm);
      await flushBubbles(replyAskConfirm);
      return;
    }
  }
  if(order.stage === 'await_code_prefix_confirm' && order.pendingBareCodes && order.pendingBareCodes.length && order.pendingPrefix){
    if(isPhoneConfirmYes(combinedText) || isBareConfirm(combinedText)){
      const builtCodes = order.pendingBareCodes.map(function(num){ return order.pendingPrefix + num; });
      order.codes = builtCodes;
      order.colors = [];
      order.dressColors = [];
      order.qty = builtCodes.length + (order.krajomQty || 0);
      order.pendingBareCodes = [];
      order.pendingPrefix = '';
      order.remote = false;
      order.remoteImagesSent = false;
      const calcP = calcOrderTotal(order, false);
      order.total = calcP.total;
      const prodP = formatCodesByProduct(order.codes, order.colors, order);
      const freeTxtP = (order.qty >= 4) ? 'ส่งฟรีจ้า' : 'จ้า';
      order.stage = 'await_order_confirm';
      const pBubbles = buildOrderConfirmBubbles(order);
      for(let pi = 0; pi < pBubbles.length; pi++){
        addTextBubble('order_confirm_' + pi, pBubbles[pi]);
      }
      await flushBubbles('[สรุปเช็คออเดอร์ 2 ก้อน] ' + pBubbles.join(' / '));
      return;
    }
  }

  // =========================================================================
  // 5) ตรวจเช็คการแก้ไขรหัส (ข้อ 8: ด07ซ้ำ ยกเลิก เปลี่ยนเป็น ด.77) ทั้งก่อนและหลังสรุปงาน!
  // =========================================================================
  const codeSwap = extractCodeReplacement(combinedText);
  if(codeSwap && order.codes && order.codes.length){
    const idxRem = order.codes.indexOf(codeSwap.removeCode);
    if(idxRem !== -1){
      order.codes.splice(idxRem, 1, codeSwap.addCode);
    } else {
      order.codes.push(codeSwap.addCode);
    }
    const wasDoneSwap = order.stage === 'done';
    order.qty = order.codes.length + (order.colors ? order.colors.length : 0) + (order.dressColors ? order.dressColors.length : 0) + (order.krajomQty || 0);
    const calcS = calcOrderTotal(order);
    order.total = calcS.total;
    const prodS = formatCodesByProduct(order.codes, order.colors, order);
    const freeTxtS = (order.qty >= 4 && !order.remote) ? 'ส่งฟรีจ้า' : 'จ้า';
    if(wasDoneSwap && order.name && order.phone && order.address){
      // แก้ไขออเดอร์หลังสรุปงาน: ถ้ายังไม่ครบ 10 นาทียังไม่ลงกลุ่ม LINE -> รีเซ็ตเวลานับใหม่ 10 นาทีด้วยใบสรุปที่แก้แล้ว (ไม่ต้องติดป้ายยกเลิกอันก่อนหน้า)
      if(!order.fbName){
        await getFacebookUserName(senderId, order, pageId || order.pageId || LAST_PAGE_ID);
      }
      const wasAlreadySentSwap = !!order.lineSent;
      const prevPendingSwap = PENDING_LINE_ORDERS.get(String(senderId));
      const swapPrefix = wasAlreadySentSwap ? '⚠️ [แก้ไขออเดอร์เดิม - ยกเลิกอันก่อนหน้า]' : ((prevPendingSwap && prevPendingSwap.prefix) || '');
      order.doneAt = Date.now();
      order.lineSent = false;
      const updatedSum = formatOrderSummary(order);
      addTextBubble('swap_done', 'แก้ไขรหัสให้เรียบร้อยแล้วจ้าคุณพี่😘\n\n' + updatedSum);
      await flushBubbles('[แก้ไขออเดอร์หลังสรุปงาน] ' + updatedSum);
      await schedulePendingLineOrder(senderId, order, updatedSum, { force: !!swapPrefix, prefix: swapPrefix });
      await saveState(senderId, state, { silent: true });
      return;
    }
    if(order.name && order.phone && order.address){
      const replySwapPay = 'แก้ไขให้เรียบร้อยแล้วจ้า\n' + prodS + ' รวม ' + order.qty + ' ชุด = ' + calcS.total + '.-' + freeTxtS + '\n\nคุณพี่สะดวกปลายทางหรือโอนดีจ้ะ😘';
      order.stage = 'await_payment';
      addTextBubble('swap_reply', replySwapPay);
      await flushBubbles(replySwapPay);
      return;
    }
    order.stage = 'await_order_confirm';
    const swapBubbles = buildOrderConfirmBubbles(order, { lead: 'แก้ไขให้เรียบร้อยแล้วจ้า' });
    for(let si = 0; si < swapBubbles.length; si++){
      addTextBubble('swap_confirm_' + si, swapBubbles[si]);
    }
    await flushBubbles('[แก้ไขรหัส-สรุปเช็คออเดอร์ 2 ก้อน] ' + swapBubbles.join(' / '));
    return;
  }

  // =========================================================================
  // 5.85) เคสสินค้าตีกลับ / ส่งคืนขนส่งแล้ว / ปฏิเสธไม่รับของ -> เงียบไม่ตอบกลับ และไม่ส่งแจ้งกลุ่ม LINE
  // =========================================================================
  if(isReturnedOrRejectedParcelNotice(combinedText)){
    order.skipReviewFollowup = true;
    order.declined = true;
    order.parcelReturned = true;
    order.parcelReturnedAt = Date.now();
    order.isClaimCase = false;
    order.claimActiveAt = 0;
    clearReadFollowup(senderId);
    console.log('[RETURNED-PARCEL-SILENT] Ignored returned/rejected parcel notice sender=' + senderId + ' text=' + combinedText.slice(0, 100).replace(/\n/g, ' '));
    history.push({ role: 'user', text: combinedText }, { role: 'model', text: '[สินค้าตีกลับ/ส่งคืนแล้ว - ไม่ตอบ]' });
    await saveState(senderId, state, { silent: true });
    return;
  }
  if(order.parcelReturned && order.parcelReturnedAt && (Date.now() - Number(order.parcelReturnedAt) < 24 * 60 * 60 * 1000)){
    const _startsNewBuyAfterReturn = extractCodes(combinedText).length > 0 || !!extractQty(combinedText) || extractMultiStyleQty(combinedText).totalQty > 0 || isExplicitNewPurchaseDuringClaim(combinedText) || combinedLower.includes('สั่งใหม่');
    if(_startsNewBuyAfterReturn){
      order.parcelReturned = false;
      order.parcelReturnedAt = 0;
    } else if(!/[?？]|ไหม|มั้ย|มัย|เท่าไหร่|เท่าไร|คืนเงิน/.test(combinedLower)){
      order.skipReviewFollowup = true;
      clearReadFollowup(senderId);
      console.log('[RETURNED-PARCEL-FOLLOWUP-SILENT] Ignored follow-up after parcel return sender=' + senderId + ' text=' + combinedText.slice(0, 100).replace(/\n/g, ' '));
      history.push({ role: 'user', text: combinedText }, { role: 'model', text: '[หลังแจ้งตีกลับ/ส่งคืน - ไม่ตอบ]' });
      await saveState(senderId, state, { silent: true });
      return;
    }
  }

  // =========================================================================
  // 5.9) โหมดเคลม (แนวทางที่ 2): หลังแจ้งเคลมหรือหลังแอดมินส่ง ***เคลม ... End ภายใน 24 ชม.
  //      หากลูกค้าขอเปลี่ยนแบบ/สี/จำนวนของเคลม -> ห้ามคิดเงินและห้ามขอที่อยู่ใหม่ ให้ตอบรับและแจ้งเข้ากลุ่ม LINE แทน!
  // =========================================================================
  if(isActiveClaimWindow(order)){
    if(isExplicitNewPurchaseDuringClaim(combinedText)){
      order.isClaimCase = false;
      order.claimActiveAt = 0;
    } else if(isClaimAdjustmentMessage(combinedText) && !isMissingItemComplaint(combinedText) && !isWrongOrDefectComplaint(combinedText)){
      order.skipReviewFollowup = true;
      order.isClaimCase = true;
      order.claimActiveAt = Date.now();
      clearReadFollowup(senderId);
      await sendCanntAnswersToLineGroup(senderId, order, '[ลูกค้าแจ้งแก้รายการเคลม] ' + combinedText, pageId);
      addTextBubble('claim_adjust', CLAIM_ADJUST_REPLY);
      await flushBubbles('[โหมดเคลม - แจ้งแก้รายการเคลม] ' + CLAIM_ADJUST_REPLY);
      return;
    } else if(!isMissingItemComplaint(combinedText) && !isWrongOrDefectComplaint(combinedText) && !/[?？]|ไหม|มั้ย|มัย|กี่วัน|วันไหน|เมื่อไหร่|เมื่อไร/.test(combinedLower) && (isSilentAfterDone(combinedText) || isPhoneConfirmYes(combinedText) || combinedLower.includes('ที่อยู่เดิม') || combinedLower.includes('ขอบคุณ'))){
      order.skipReviewFollowup = true;
      clearReadFollowup(senderId);
      console.log('[CLAIM-SILENT-ACK] Ignored claim ack/thanks sender=' + senderId + ' text=' + combinedText.slice(0, 80).replace(/\n/g, ' '));
      history.push({ role: 'user', text: combinedText }, { role: 'model', text: '[โหมดเคลม - ลูกค้ายืนยัน/ขอบคุณ ไม่ตอบแทรกแอดมิน]' });
      await saveState(senderId, state, { silent: true });
      return;
    }
  }

  // =========================================================================
  // 6) เช็คข้อความหลังสรุปงานเสร็จแล้ว (ข้อ 41: ส่งที่อยู่ซ้ำ / ข้อ 36: สั่งเพิ่มหลังสรุป / ข้อ 88: ยกเลิก)
  // =========================================================================
  if(order.stage === 'done'){
    if(combinedLower.includes('ยกเลิก')){
      const wasAlreadySentCancel = !!order.lineSent;
      const hadPendingCancel = !!order.linePending;
      order.declined = true;
      order.linePending = false;
      order.linePendingAt = 0;
      await removePendingLineOrder(senderId, hadPendingCancel);
      clearReadFollowup(senderId);
      addTextBubble('cancel_done', 'ค่ะ');
      await flushBubbles('[ลูกค้าขอยกเลิกหลังสรุปงาน] ค่ะ');
      if(wasAlreadySentCancel){
        if(!order.fbName){
          await getFacebookUserName(senderId, order, pageId || order.pageId || LAST_PAGE_ID);
        }
        await sendOrderToLineGroup(formatOrderSummary(order), order, { force: true, prefix: '⚠️ [ลูกค้าขอยกเลิกออเดอร์]' });
      } else {
        console.log('[LINE-DELAY] Customer cancelled within 10-min delay window -> skipped LINE cancel notice customer=' + senderId);
      }
      return;
    }
    // ข้อ 41: สรุปงานเสร็จแล้วลูกค้าส่งที่อยู่ซ้ำมาอีก (โดยไม่ได้สั่งเพิ่ม) -> ตอบแค่ "จ้า"
    const hasNewOrderIntent = extractCodes(combinedText).length > 0 || extractQty(combinedText) || isAddMore(combinedText);
    if(!hasNewOrderIntent && (hasAddressMarker(combinedText) || extractPhones(combinedText).length > 0) && !isDeliveryDaysQuestion(combinedText) && !isTrackingQuestion(combinedText) && !isShipDateQuestion(combinedText)){
      addTextBubble('done_addr_ack', 'จ้า');
      await flushBubbles('[สรุปงานแล้วลูกค้าส่งที่อยู่ซ้ำ] จ้า');
      return;
    }
    // ข้อ 36: หลังสรุปงาน ลูกค้าพิมพ์ "สั่งอีก 10 ตัว" / "สั่งเพิ่ม" -> รวมกับออเดอร์เดิม (ถ้าภายใน 24 ชม.) หรือเปิดออเดอร์ใหม่พร้อมป้ายแจ้ง LINE
    const addonMulti = extractMultiStyleQty(combinedText);
    const addonQty = addonMulti.styleCount >= 2 ? addonMulti.totalQty : extractQty(combinedText);
    const addonCodes = extractCodes(combinedText, { keepDuplicates: true });
    if((isAddMore(combinedText) || combinedLower.includes('ส่งพร้อมกัน')) && (addonQty || addonCodes.length)){
      const within24h = order.doneAt && (Date.now() - order.doneAt < 24 * 60 * 60 * 1000);
      if(within24h && order.name && order.phone && order.address){
        if(addonCodes.length){
          order.codes = (order.codes || []).concat(addonCodes);
          order.qty = (order.qty || 0) + addonCodes.length;
        } else if(addonMulti.styleCount >= 2){
          order.ruffleQty = (order.ruffleQty || 0) + addonMulti.ruffleQty;
          order.dressQty = (order.dressQty || 0) + addonMulti.dressQty;
          order.krajomQty = (order.krajomQty || 0) + addonMulti.krajomQty;
          order.qty = (order.qty || 0) + addonMulti.totalQty;
        } else {
          order.qty = (order.qty || 0) + addonQty;
        }
        const calcAdd = calcOrderTotal(order);
        order.total = calcAdd.total;
        const wasAlreadySentAdd = !!order.lineSent;
        const hadPendingAdd = !!order.linePending;
        const prevPendingAdd = PENDING_LINE_ORDERS.get(String(senderId));
        await removePendingLineOrder(senderId, hadPendingAdd);
        order.capiSent = false;
        order.lineSent = false;
        order.linePending = false;
        order.linePendingAt = 0;
        order.slipVerified = false;
        order.isLineUpdate = wasAlreadySentAdd ? '⚠️ [สั่งเพิ่ม - รวมกับออเดอร์เดิม]' : ((prevPendingAdd && prevPendingAdd.prefix) || '');
        const prodAdd = formatCodesByProduct(order.codes, order.colors, order);
        const freeAdd = (order.qty >= 4 && !order.remote) ? 'ส่งฟรีจ้า' : 'จ้า';
        const remAdd = order.remote ? ' (รวมพื้นที่ห่างไกล +50.-)' : '';
        const replyAdd = 'ได้เลยจ้า รวมกับออเดอร์เดิมให้เลยนะจ้ะ\n' + prodAdd + ' รวมทั้งหมด ' + order.qty + ' ชุด = ' + calcAdd.total + '.-' + freeAdd + remAdd + '\n\nคุณพี่สะดวกปลายทางหรือโอนดีจ้ะ😘';
        order.stage = 'await_payment';
        addTextBubble('addon_after_done', replyAdd);
        await flushBubbles(replyAdd);
        return;
      }
    }
    // หลังสรุปงานแล้ว หากลูกค้าส่งแค่ประโยคบอกเล่าที่ไม่ต้องการคำตอบ (เช่น "ถ้าสินค้าตรงปก ขนาดใช่ ไม่ต้องกลัวว่าไม่รับค่ะ ทั้งหมด 8 ชุด") -> ปล่อยเงียบ ไม่ซ้ำรีวิวและไม่ขอที่อยู่ซ้ำ!
    if(!hasPostDoneActionOrQuestion(combinedText) && !(hasAddressMarker(combinedText) || extractPhones(combinedText).length > 0)){
      let shouldStaySilent = isClearPostDoneStatement(combinedText);
      if(!shouldStaySilent){
        shouldStaySilent = await isPostDoneStatementWithGemini(combinedText);
      }
      if(shouldStaySilent){
        console.log('[SILENT-POST-DONE-STATEMENT] Ignored sender=' + senderId + ' text=' + combinedText.slice(0, 100).replace(/\n/g, ' '));
        history.push({ role: 'user', text: combinedText }, { role: 'model', text: '[หลังสรุปงาน - ประโยคบอกเล่า ไม่ตอบ]' });
        await saveState(senderId, state, { silent: true });
        return;
      }
    }
  }

  // =========================================================================
  // 6.5) สถานะหลังแอดมินส่งเบอร์ขนส่งถามว่า "ของถึงหลายวันแล้วเขาโทรหาไหมจ้ะ"
  //      2.1 โทรหาแต่... -> ขออภัยแทนขนส่ง รีบตามให้
  //      2.2 ไม่โทรหาเลย -> ทวนเบอร์ลูกค้า ถ้าถูกขออภัย ถ้าเบอร์ผิดรับเบอร์ใหม่ ทวนอีกครั้ง แก้ให้ + แจ้งกลุ่ม บี้ ตามของ
  // =========================================================================
  // ตัวช่วยสำรองกรณี Facebook ยังไม่ส่ง message_echoes ของข้อความแอดมิน:
  // ถ้าเพิ่งมีการแจ้งตามของไปแล้ว (await_tracking_followup) แล้วลูกค้าตอบกลับมาเรื่องขนส่งโทรหา/ไม่โทรหา/เบอร์ผิด -> เข้าโหมดเช็คขนส่งอัตโนมัติ ไม่ส่งตามของซ้ำ!
  const isTrackingFollowupWindow = (order.stage === 'await_tracking_followup')
    || (order.lastTrackingSentAt && (Date.now() - order.lastTrackingSentAt < 72 * 60 * 60 * 1000) && (order.stage === 'idle' || order.stage === 'tracking_done' || order.stage === 'done'));
  if(isTrackingFollowupWindow && !['await_courier_call_reply','await_tracking_phone_confirm','await_tracking_new_phone','await_tracking_new_phone_confirm'].includes(order.stage)){
    const quickCallVerdict = classifyCourierCallReply(combinedText);
    const asksExplicitTrackNum = combinedLower.includes('เลขพัสดุ') || combinedLower.includes('ขอเลข') || combinedLower.includes('ของถึงไหน') || combinedLower.includes('ของอยู่ไหน') || combinedLower.includes('ของยุไหน');
    if(!asksExplicitTrackNum && (quickCallVerdict === 'NOT_CALLED' || quickCallVerdict === 'CALLED' || quickCallVerdict === 'WRONG_PHONE')){
      console.log('[COURIER-FALLBACK] Detected courier reply without echo -> verdict=' + quickCallVerdict + ' sender=' + senderId);
      order.stage = 'await_courier_call_reply';
    }
  }

  if(['await_courier_call_reply','await_tracking_phone_confirm','await_tracking_new_phone','await_tracking_new_phone_confirm'].includes(order.stage)){
    order.skipReviewFollowup = true;
    clearReadFollowup(senderId);
    const tpNow = await getTrackingProfile(senderId);
    const savedTrackPhone = order.trackingOldPhone || order.phone || (tpNow && tpNow.phone) || '';
    const trPhones = extractPhones(combinedText);
    const trPhoneIssue = trPhones.length === 0 ? getPhoneLengthIssue(combinedText) : null;

    if(order.stage === 'await_courier_call_reply'){
      let verdict = classifyCourierCallReply(combinedText);
      if(verdict === 'UNKNOWN'){
        verdict = await classifyCourierCallReplyWithGemini(combinedText);
      }
      if(verdict === 'WRONG_PHONE'){
        if(trPhoneIssue){
          const repErrW = phoneErrorReply(trPhoneIssue);
          addTextBubble('trk_phone_err', repErrW);
          await flushBubbles(repErrW);
          return;
        }
        order.trackingOldPhone = savedTrackPhone;
        const diffNew = trPhones.find(function(p){ return p !== savedTrackPhone; }) || trPhones[0] || '';
        if(diffNew && (!savedTrackPhone || diffNew !== savedTrackPhone)){
          order.pendingNewTrackingPhone = diffNew;
          order.stage = 'await_tracking_new_phone_confirm';
          const repCfmNew = buildTrackingPhoneConfirmText(diffNew);
          addTextBubble('trk_new_phone_cfm', repCfmNew);
          await flushBubbles('[ตามของ - แจ้งเบอร์ใหม่ ' + diffNew + '] ' + repCfmNew);
          return;
        }
        order.stage = 'await_tracking_new_phone';
        const repAskNew = 'รบกวนแจ้งเบอร์โทรที่ถูกต้องมาให้ทางร้านหน่อยจ้าคุณพี่ เดี๋ยวทางร้านแก้ในระบบให้ค่า🙏';
        addTextBubble('trk_ask_new_phone', repAskNew);
        await flushBubbles(repAskNew);
        return;
      }
      if(verdict === 'CALLED'){
        order.stage = order.doneAt ? 'done' : 'tracking_done';
        addTextBubble('courier_apology', COURIER_APOLOGY_REPLY);
        await flushBubbles('[ตามของ - ขนส่งโทรหาแล้ว] ' + COURIER_APOLOGY_REPLY);
        return;
      }
      if(verdict === 'NOT_CALLED'){
        if(savedTrackPhone){
          order.trackingOldPhone = savedTrackPhone;
          order.stage = 'await_tracking_phone_confirm';
          const repCfmOld = buildTrackingPhoneConfirmText(savedTrackPhone);
          addTextBubble('trk_old_phone_cfm', repCfmOld);
          await flushBubbles('[ตามของ - ขนส่งไม่โทร -> เช็คเบอร์เดิม ' + savedTrackPhone + '] ' + repCfmOld);
          return;
        }
        order.stage = 'await_tracking_phone';
        const repNeedP = 'สักครู่นะจ้ะคุณพี่ รบกวนขอเบอร์โทรที่ใช้สั่งซื้อหน่อยจ้า เดี๋ยวทางร้านตรวจสอบและรีบตามให้เลยค่า😘';
        addTextBubble('trk_need_phone', repNeedP);
        await flushBubbles(repNeedP);
        return;
      }
    } else if(order.stage === 'await_tracking_phone_confirm'){
      const isWrong = isWrongPhoneText(combinedText);
      if(trPhones.length > 0){
        const sentP = trPhones[0];
        if(savedTrackPhone && sentP === savedTrackPhone && !isWrong){
          order.stage = order.doneAt ? 'done' : 'tracking_done';
          addTextBubble('courier_apology_ok', COURIER_APOLOGY_REPLY);
          await flushBubbles('[ตามของ - ยืนยันเบอร์เดิมตรง] ' + COURIER_APOLOGY_REPLY);
          return;
        }
        if(sentP !== savedTrackPhone){
          order.trackingOldPhone = savedTrackPhone;
          order.pendingNewTrackingPhone = sentP;
          order.stage = 'await_tracking_new_phone_confirm';
          const repCfmN = buildTrackingPhoneConfirmText(sentP);
          addTextBubble('trk_new_cfm', repCfmN);
          await flushBubbles('[ตามของ - ให้เบอร์ใหม่ ' + sentP + ' -> ทวนเบอร์] ' + repCfmN);
          return;
        }
      }
      if(trPhoneIssue){
        const repErrC = phoneErrorReply(trPhoneIssue);
        addTextBubble('trk_phone_err_c', repErrC);
        await flushBubbles(repErrC);
        return;
      }
      if(isWrong){
        order.trackingOldPhone = savedTrackPhone;
        order.stage = 'await_tracking_new_phone';
        const repAskN = 'รบกวนแจ้งเบอร์โทรที่ถูกต้องมาให้ทางร้านหน่อยจ้าคุณพี่ เดี๋ยวทางร้านแก้ในระบบให้ค่า🙏';
        addTextBubble('trk_ask_new', repAskN);
        await flushBubbles(repAskN);
        return;
      }
      if(isPhoneConfirmYes(combinedText)){
        order.stage = order.doneAt ? 'done' : 'tracking_done';
        addTextBubble('courier_apology_yes', COURIER_APOLOGY_REPLY);
        await flushBubbles('[ตามของ - ยืนยันเบอร์เดิมถูก] ' + COURIER_APOLOGY_REPLY);
        return;
      }
    } else if(order.stage === 'await_tracking_new_phone'){
      if(trPhoneIssue){
        const repErrN = phoneErrorReply(trPhoneIssue);
        addTextBubble('trk_phone_err_n', repErrN);
        await flushBubbles(repErrN);
        return;
      }
      if(trPhones.length > 0){
        const newP = trPhones[0];
        order.pendingNewTrackingPhone = newP;
        order.stage = 'await_tracking_new_phone_confirm';
        const repCfmNP = buildTrackingPhoneConfirmText(newP);
        addTextBubble('trk_cfm_np', repCfmNP);
        await flushBubbles('[ตามของ - รับเบอร์ใหม่ ' + newP + ' -> ทวนเบอร์] ' + repCfmNP);
        return;
      }
    } else if(order.stage === 'await_tracking_new_phone_confirm'){
      const newPending = order.pendingNewTrackingPhone || '';
      const isWrongN = isWrongPhoneText(combinedText);
      if(trPhones.length > 0){
        const sentNP = trPhones[0];
        if(sentNP !== newPending){
          order.pendingNewTrackingPhone = sentNP;
          const repReCfm = buildTrackingPhoneConfirmText(sentNP);
          addTextBubble('trk_recfm_np', repReCfm);
          await flushBubbles('[ตามของ - เปลี่ยนเบอร์ใหม่เป็น ' + sentNP + ' -> ทวนเบอร์] ' + repReCfm);
          return;
        }
        if(!isWrongN){
          const oldP = order.trackingOldPhone || (tpNow && tpNow.phone) || 'ไม่พบเบอร์เดิม';
          order.phone = newPending;
          await saveTrackingProfile(senderId, { phone: newPending });
          order.pendingNewTrackingPhone = '';
          order.trackingOldPhone = '';
          order.stage = order.doneAt ? 'done' : 'tracking_done';
          addTextBubble('trk_fixed', TRACKING_PHONE_FIXED_REPLY);
          await flushBubbles('[ตามของ - แก้เบอร์ ' + oldP + ' -> ' + newPending + '] ' + TRACKING_PHONE_FIXED_REPLY);
          await sendTrackingPhoneCorrectionToLineGroup(oldP, newPending);
          return;
        }
      }
      if(trPhoneIssue){
        const repErrNC = phoneErrorReply(trPhoneIssue);
        addTextBubble('trk_phone_err_nc', repErrNC);
        await flushBubbles(repErrNC);
        return;
      }
      if(isWrongN){
        order.stage = 'await_tracking_new_phone';
        const repAgain = 'ขออภัยค่า รบกวนคุณพี่พิมพ์เบอร์โทรที่ถูกต้องมาอีกรอบนะจ้ะ🙏';
        addTextBubble('trk_ask_again', repAgain);
        await flushBubbles(repAgain);
        return;
      }
      if(isPhoneConfirmYes(combinedText) && newPending){
        const oldP = order.trackingOldPhone || (tpNow && tpNow.phone) || 'ไม่พบเบอร์เดิม';
        order.phone = newPending;
        await saveTrackingProfile(senderId, { phone: newPending });
        order.pendingNewTrackingPhone = '';
        order.trackingOldPhone = '';
        order.stage = order.doneAt ? 'done' : 'tracking_done';
        addTextBubble('trk_fixed_yes', TRACKING_PHONE_FIXED_REPLY);
        await flushBubbles('[ตามของ - ยืนยันแก้เบอร์ ' + oldP + ' -> ' + newPending + '] ' + TRACKING_PHONE_FIXED_REPLY);
        await sendTrackingPhoneCorrectionToLineGroup(oldP, newPending);
        return;
      }
    }
  }

  // =========================================================================
  // 6.55) สถานะรอเช็คออเดอร์ก่อนขอที่อยู่ (await_order_confirm)
  //       - ลค.ตอบ ถูก / ใช่ / โอเค / ค่ะ / ครับ / ส่งสติกเกอร์ -> ไปขอ ชื่อ-เบอร์-ที่อยู่ (ASK_ADDRESS_ONLY_REPLY) ทันที!
  //       - ลค.ตอบ ไม่ถูก / ผิด (โดยยังไม่แจ้งรหัสใหม่) -> ขอให้แจ้งรหัสหรือจำนวนใหม่อีกครั้ง
  //       - ลค.ส่งรหัส/สี/จำนวนเพิ่มหรือเปลี่ยน, ส่งที่อยู่มาเลย, หรือถามคำถาม -> ปล่อยไหลไปจัดการตามขั้นตอนปกติ
  // =========================================================================
  if(order.stage === 'await_order_confirm' && !order.declined){
    const _cfmHasItems = extractCodes(combinedText).length > 0 || extractColors(combinedText).length > 0 || !!extractQty(combinedText) || extractMultiStyleQty(combinedText).totalQty > 0 || extractBareNumberCodes(combinedText).length >= 2;
    const _cfmHasAddrOrPhone = extractPhones(combinedText).length > 0 || getPhoneLengthIssue(combinedText) !== null || hasAddressMarker(combinedText);
    const _cfmIsTransfer = isTransfer(combinedText);
    const _cfmIsFaq = isDeliveryDaysQuestion(combinedText) || isShipDateQuestion(combinedText) || isFabricQuestion(combinedText) || isSizeQuestion(combinedText) || isCanOpenParcelQuestion(combinedText) || isNotFitReturnQuestion(combinedText) || isShopLocationQuestion(combinedText) || isCodFeeQuestion(combinedText) || isCodAvailabilityQuestion(combinedText) || isReviewOrTruePicQuestion(combinedText) || isStockAvailabilityQuestion(combinedText) || isStyleRecommendationQuestion(combinedText) || isWantChooseColorQuestion(combinedText) || isWantImagesRepeat(combinedText) || !!isOldPromo189Question(combinedText, order.lastTopic, history) || !!isBargainOrWholesaleQuestion(combinedText);
    if(!_cfmHasItems && !_cfmHasAddrOrPhone && !_cfmIsTransfer && !_cfmIsFaq && !isCustomerDeclineOrder(combinedText) && !isTrackingQuestion(combinedText) && !isMissingItemComplaint(combinedText) && !isWrongOrDefectComplaint(combinedText) && !isNeedsAdminDirect(combinedText)){
      if(isOrderConfirmWrongOnly(combinedText)){
        const repWrongOrder = 'ขออภัยจ้าคุณพี่ รบกวนแจ้งรหัสหรือจำนวนชุดที่ต้องการใหม่อีกครั้งนะจ้ะ😘';
        history.push({ role: 'user', text: combinedText }, { role: 'model', text: '[ลูกค้าแจ้งรายการยังไม่ถูก] ' + repWrongOrder });
        await saveState(senderId, state);
        return await sendText(senderId, repWrongOrder);
      }
      if(isPhoneConfirmYes(combinedText) || isBareConfirm(combinedText) || isCODChoice(combinedLower)){
        if(isCOD(combinedText)) order.payment = 'cod';
        if(order.name && order.phone && order.address){
          return await proceedAfterAddress(senderId, state, combinedText);
        }
        order.stage = 'await_address';
        history.push({ role: 'user', text: combinedText }, { role: 'model', text: '[ลูกค้ายืนยันออเดอร์แล้ว -> ขอชื่อที่อยู่] ' + ASK_ADDRESS_ONLY_REPLY });
        await saveState(senderId, state);
        return await sendText(senderId, ASK_ADDRESS_ONLY_REPLY);
      }
    }
  }

  // =========================================================================
  // 6.6) สถานะทวนและแก้ไขที่อยู่จากการส่งรูปภาพ (await_address_image_confirm / await_address_correction)
  //      - ตอบ "ถูก" -> ไปขั้นตอนต่อไป (เช็คหมู่/พื้นที่ห่างไกล/ถามปลายทางหรือโอน)
  //      - ตอบ "ผิด" -> ไม่ส่งกลุ่ม LINE มาริโอ้ -> ถามให้พิมพ์ที่อยู่แบบเต็ม
  //      - พิมพ์ที่อยู่มาครบ -> ไปขั้นตอนต่อไปเลย
  //      - พิมพ์มาเฉพาะส่วนที่ผิดหรือไม่ครบ -> รวมกับที่อยู่เก่าแล้วถามย้ำ "ที่อยู่ถูกต้องไหมจ้ะ🥰"
  // =========================================================================
  if(order.stage === 'await_address_image_confirm' || order.stage === 'await_address_correction'){
    const _isPureFaqInterrupt = !isAddressConfirmWrongOnly(combinedText)
      && !isPhoneConfirmYes(combinedText)
      && extractPhones(combinedText).length === 0
      && getPhoneLengthIssue(combinedText) === null
      && !hasAddressMarker(combinedText)
      && (isDeliveryDaysQuestion(combinedText) || isShipDateQuestion(combinedText) || isFabricQuestion(combinedText) || isSizeQuestion(combinedText) || isCanOpenParcelQuestion(combinedText) || isNotFitReturnQuestion(combinedText) || isShopLocationQuestion(combinedText) || isCodFeeQuestion(combinedText) || isCodAvailabilityQuestion(combinedText) || isReviewOrTruePicQuestion(combinedText) || !!isOldPromo189Question(combinedText, order.lastTopic, history));

    if(!_isPureFaqInterrupt){
      const _corrPhones = extractPhones(combinedText);
      const _corrPhoneIssue = _corrPhones.length === 0 ? getPhoneLengthIssue(combinedText) : null;

      // 1) ตอบยืนยันว่า "ถูก" ในขั้นทวนที่อยู่
      if(order.stage === 'await_address_image_confirm' && isPhoneConfirmYes(combinedText) && !hasAddressMarker(combinedText) && _corrPhones.length === 0 && !_corrPhoneIssue){
        if(!order.address){
          order.stage = 'await_address';
          const repNeedFullAddr = 'รบกวนขอ\nชื่อ \nเบอร์โทรและเบอร์โทรสำรอง \nที่อยู่จร้า📬😘';
          history.push({ role: 'user', text: combinedText }, { role: 'model', text: '[ยืนยันที่อยู่เดิมแต่ไม่พบข้อมูลในระบบ -> ขอที่อยู่] ' + repNeedFullAddr });
          await saveState(senderId, state);
          return await sendText(senderId, repNeedFullAddr);
        }
        if(!order.phone){
          order.stage = 'await_phone';
          const repAskPhoneImg = 'ขอเบอร์โทรและเบอร์โทรสำรองด้วยจ้าคุณพี่ 🙏';
          history.push({ role: 'user', text: combinedText }, { role: 'model', text: '[ยืนยันที่อยู่จากรูปถูก - ขาดเบอร์] ' + repAskPhoneImg });
          await saveState(senderId, state);
          return await sendText(senderId, repAskPhoneImg);
        }
        // ถ้าลูกค้าตอบ "ถูกค่ะ ปลายทาง" หรือ "ถูกค่ะ โอน" มาพร้อมกัน
        if(isCOD(combinedText) && !isRemote(order.address)){
          const chkCod = await checkAddressMissing(order.address, { noMoo: !!order.noMoo });
          if(chkCod && chkCod.missing && chkCod.missing.length === 0){
            order.payment = 'cod';
            order.stage = 'await_phone_confirm';
            await sendText(senderId, 'ได้จ้า เก็บปลายทางต้องติดต่อได้นะจ้ะ😘'); await sleep(400);
            const repPhoneCfm = formatPhone(order.phone) + '\n\n👆👆รบกวน ตรวจสอบเบอร์โทรอีก 1 รอบจ้า\n.\n.\nเบอร์โทรถูกต้องนะจ้ะ🥰';
            await sendText(senderId, repPhoneCfm);
            history.push({ role: 'user', text: combinedText }, { role: 'model', text: '[ยืนยันที่อยู่จากรูป+เลือกปลายทาง -> เช็คเบอร์ ' + order.phone + ']' });
            await saveState(senderId, state);
            return;
          }
        }
        if(isTransfer(combinedText) && !isRemote(order.address) && order.qty && order.qty > 0){
          const chkTr = await checkAddressMissing(order.address, { noMoo: !!order.noMoo });
          if(chkTr && chkTr.missing && chkTr.missing.length === 0){
            await sendBankTransferSequence(senderId, order, false);
            history.push({ role: 'user', text: combinedText }, { role: 'model', text: '[ยืนยันที่อยู่จากรูป+เลือกโอน -> ส่งเลขบัญชี]' });
            await saveState(senderId, state);
            return;
          }
        }
        return await proceedAfterAddress(senderId, state, combinedText);
      }

      // 2) ตอบว่า "ผิด" เฉยๆ (ยังไม่พิมพ์ส่วนที่แก้) -> ขอให้พิมพ์ที่อยู่แบบเต็ม (ไม่ส่งกลุ่ม LINE มาริโอ้!)
      if(isAddressConfirmWrongOnly(combinedText)){
        order.stage = 'await_address_correction';
        history.push({ role: 'user', text: combinedText }, { role: 'model', text: '[ที่อยู่จากรูปผิด -> ขอพิมพ์เต็ม] ' + ADDRESS_IMAGE_REASK_REPLY });
        await saveState(senderId, state);
        return await sendText(senderId, ADDRESS_IMAGE_REASK_REPLY);
      }

      // 3) พิมพ์เบอร์ไม่ครบ/เกินมาเพียวๆ -> แจ้งให้พิมพ์เบอร์ใหม่
      if(_corrPhoneIssue && !hasAddressMarker(combinedText)){
        const repPhoneErrImg = phoneErrorReply(_corrPhoneIssue);
        history.push({ role: 'user', text: combinedText }, { role: 'model', text: '[แก้ที่อยู่จากรูป - เบอร์' + (_corrPhoneIssue === 'long' ? 'เกิน' : 'ไม่ครบ') + '] ' + repPhoneErrImg });
        await saveState(senderId, state);
        return await sendText(senderId, repPhoneErrImg);
      }

      // 4) ลูกค้าพิมพ์ที่อยู่ใหม่ หรือพิมพ์เฉพาะส่วนที่ผิดมา -> เช็คว่าพิมพ์มาครบทั้งที่อยู่หรือไม่
      const _parsedTyped = extractNameAndAddress(combinedText, '');
      const _typedHasFullAddr = isFullTypedAddress(combinedText, _parsedTyped);
      const _effectiveName = _parsedTyped.name || order.name || '';
      const _effectivePhone = _corrPhones.length > 0 ? _corrPhones[0] : (order.phone || '');

      if(_typedHasFullAddr){
        // ลูกค้าพิมพ์ที่อยู่แบบเต็มมาครบแล้ว -> อัปเดตแล้วไปขั้นตอนต่อไปเลย!
        if(_parsedTyped.name) order.name = _parsedTyped.name;
        if(_corrPhones.length > 0){
          order.phone = _corrPhones[0];
          if(_corrPhones.length >= 2) order.phone2 = _corrPhones[1];
        }
        order.address = _parsedTyped.address;
        order.addressSpellChecked = false;
        order.addressSentAt = Date.now();
        order.addressDateText = formatThaiShortDate(order.addressSentAt);
        order.noMoo = false;
        order.addrAskCount = 0;
        await saveTrackingProfile(senderId, { phone: order.phone, phone2: order.phone2, name: order.name, addressSentAt: order.addressSentAt, addressDateText: order.addressDateText });
        if(_corrPhoneIssue){
          order.stage = 'await_phone';
          const repIncFull = phoneErrorReply(_corrPhoneIssue);
          history.push({ role: 'user', text: combinedText }, { role: 'model', text: '[พิมพ์ที่อยู่เต็มแล้วแต่เบอร์ผิด] ' + repIncFull });
          await saveState(senderId, state);
          return await sendText(senderId, repIncFull);
        }
        if(!_effectivePhone){
          order.stage = 'await_phone';
          const repNeedPhoneFull = 'ขอเบอร์โทรและเบอร์โทรสำรองด้วยจ้าคุณพี่ 🙏';
          history.push({ role: 'user', text: combinedText }, { role: 'model', text: '[พิมพ์ที่อยู่เต็มแล้ว - ขาดเบอร์] ' + repNeedPhoneFull });
          await saveState(senderId, state);
          return await sendText(senderId, repNeedPhoneFull);
        }
        return await proceedAfterAddress(senderId, state, combinedText);
      }

      // 5) ลูกค้าพิมพ์มาเฉพาะส่วนที่ผิด หรือพิมพ์ที่อยู่มาไม่ครบ -> นำไปรวมกับที่อยู่เก่าแล้วถามย้ำอีกครั้ง!
      const merged = await mergeAddressCorrection(order, combinedText);
      if(merged.name) order.name = merged.name;
      if(merged.phone) order.phone = merged.phone;
      if(merged.phone2) order.phone2 = merged.phone2;
      if(merged.address){
        order.address = await correctThaiAddressSpelling(merged.address);
        order.addressSpellChecked = true;
      }
      order.addressSentAt = Date.now();
      order.addressDateText = formatThaiShortDate(order.addressSentAt);
      await saveTrackingProfile(senderId, { phone: order.phone, phone2: order.phone2, name: order.name, addressSentAt: order.addressSentAt, addressDateText: order.addressDateText });
      order.stage = 'await_address_image_confirm';
      const reconfirmParts = buildAddressConfirmBubbles(order);
      history.push({ role: 'user', text: combinedText }, { role: 'model', text: '[รวมส่วนที่แก้กับที่อยู่เดิม -> ทวนซ้ำ 2 ก้อน] ' + reconfirmParts.join(' / ') });
      await saveState(senderId, state);
      await sendAddressConfirmSequence(senderId, order);
      return;
    }
  }

  // =========================================================================
  // 6.7) เคส 3.1 & 3.2: หลังพนักงานพิมพ์ "โทรไป 3 สายไม่รับเลยค่า ขอเบอร์โทรสำรองหน่อยค่า"
  //      - 3.2 ลูกค้าให้เบอร์สำรอง 10 หลัก -> ตอบ "ได้เลยจ้า เพิ่มเบอร์สำรองให้ค่า🙏" + แนบเบอร์สำรองในใบสรุป + สรุปงานปกติ
  //      - 3.1 ลูกค้าตอบอย่างอื่น (เข้าห้องน้ำ ติดประชุม ชาร์จแบต ไม่มี มีเบอร์เดียว ฯลฯ) -> ตอบ "ได้เลยจ้า🙏" + สรุปงานปกติ
  // =========================================================================
  if(order.stage === 'await_backup_phone_after_call'){
    if(combinedLower.includes('ยกเลิก')){
      order.declined = true;
      order.phoneConfirmAskedAt = 0;
      await removePendingPhoneConfirm(senderId);
      clearReadFollowup(senderId);
      addTextBubble('cancel_backup_stage', 'ค่ะ');
      await flushBubbles('[ลูกค้าขอยกเลิกตอนขอเบอร์สำรอง] ค่ะ');
      return;
    }
    const bkPhones = extractPhones(combinedText);
    const bkPhoneIssue = bkPhones.length === 0 ? getPhoneLengthIssue(combinedText) : null;
    if(bkPhoneIssue){
      const repErrBk = phoneErrorReply(bkPhoneIssue);
      history.push({ role: 'user', text: combinedText }, { role: 'model', text: '[เบอร์สำรองไม่ครบ/เกิน] ' + repErrBk });
      await saveState(senderId, state);
      return await sendText(senderId, repErrBk);
    }
    const backupNum = bkPhones.find(function(p){ return p !== order.phone; }) || '';
    await removePendingPhoneConfirm(senderId);
    order.phoneConfirmAskedAt = 0;
    if(!order.payment) order.payment = order.slipVerified ? 'transfer' : 'cod';
    if(!order.qty) order.qty = (order.codes ? order.codes.length : 0) + (order.colors ? order.colors.length : 0) + (order.dressColors ? order.dressColors.length : 0) + (order.krajomQty || 0);
    if(!order.total && order.qty) order.total = calcOrderTotal(order).total;

    if(backupNum){
      // เคส 3.2: ลูกค้าให้เบอร์สำรองมา
      order.phone2 = backupNum;
      await sendText(senderId, BACKUP_PHONE_ADDED_REPLY);
      await sleep(500);
      await finalizeCompletedOrder(senderId, state, combinedText, pageId, order.isLineUpdate ? { force: true, prefix: order.isLineUpdate } : null);
      order.isLineUpdate = '';
      await saveState(senderId, state);
      return;
    }

    // เคส 3.1: ลูกค้าตอบเหตุผล/ไม่มี/มีเบอร์เดียว หรือข้อความอื่น
    await sendText(senderId, BACKUP_PHONE_OK_REPLY);
    await sleep(500);
    await finalizeCompletedOrder(senderId, state, combinedText, pageId, order.isLineUpdate ? { force: true, prefix: order.isLineUpdate } : null);
    order.isLineUpdate = '';
    await saveState(senderId, state);
    return;
  }

  // =========================================================================
  // 6.8A) ลูกค้าแจ้งแก้ไขที่อยู่/หมู่/บ้านเลขที่/ชื่อ ระหว่างค้างขั้นตอน (เช่น รอยืนยันเบอร์ หรือ รอเลือกปลายทาง/โอน)
  //       -> อัปเดตข้อมูลให้ถูกต้อง + ตอบรับว่าแก้ให้แล้ว + ย้อนถามคำถามเดิมที่ค้างไว้ (ห้ามสรุปงานทันที!)
  // =========================================================================
  const MID_ORDER_FIX_STAGES = ['await_phone_confirm', 'await_phone_choose', 'await_phone', 'await_payment', 'await_transfer_slip', 'await_transfer_confirm'];
  if(order.address && MID_ORDER_FIX_STAGES.includes(order.stage) && !order.declined){
    const _midFix = await tryApplyMidOrderAddressOrNameFix(order, combinedText);
    if(_midFix){
      await saveTrackingProfile(senderId, { phone: order.phone, phone2: order.phone2, name: order.name, addressSentAt: order.addressSentAt, addressDateText: order.addressDateText });
      const _followFix = buildPendingStageFollowup(order);
      const _followFixList = Array.isArray(_followFix) ? _followFix.filter(Boolean) : (_followFix ? [_followFix] : []);
      await sendText(senderId, _midFix.reply);
      for(let fi = 0; fi < _followFixList.length; fi++){
        await sleep(500);
        await sendText(senderId, _followFixList[fi]);
      }
      history.push({ role: 'user', text: combinedText }, { role: 'model', text: '[' + _midFix.log + '] ' + _midFix.reply + (_followFixList.length ? (' / ' + _followFixList.join(' / ')) : '') });
      await saveState(senderId, state);
      return;
    }
  }

  // =========================================================================
  // 6.8B) ลูกค้าแจ้งจุดสังเกตที่อยู่เพิ่ม (เช่น "บ้านอยู่ตรง 4 แยกของหมู่บ้านค่ะ") ระหว่างค้างขั้นตอน (เช่น รอยืนยันเบอร์)
  //       -> นำไปรวมไว้ในที่อยู่หลังบ้านเลขที่ + ตอบ "ได้จ้า🥰" + ย้อนถามคำถามเดิมที่ค้างไว้!
  // =========================================================================
  if(order.address && PENDING_INTERRUPT_STAGES.includes(order.stage) && order.stage !== 'await_address_image_confirm' && order.stage !== 'await_address_correction' && isAddressLandmarkNote(combinedText)){
    order.address = appendLandmarkToAddress(order.address, combinedText);
    order.addressSpellChecked = false;
    const followLandmark = buildPendingStageFollowup(order);
    const followList = Array.isArray(followLandmark) ? followLandmark.filter(Boolean) : (followLandmark ? [followLandmark] : []);
    await sendText(senderId, 'ได้จ้า🥰');
    for(let fi = 0; fi < followList.length; fi++){
      await sleep(500);
      await sendText(senderId, followList[fi]);
    }
    history.push({ role: 'user', text: combinedText }, { role: 'model', text: '[รวมจุดสังเกตเข้าที่อยู่ -> ' + order.address + '] ได้จ้า🥰' + (followList.length ? (' / ' + followList.join(' / ')) : '') });
    await saveState(senderId, state);
    return;
  }

  // =========================================================================
  // 6.8C) รอส่วนที่อยู่ที่ขาด (เช่น "หมู่อะไรจ้ะ", "ตำบลอะไรจ้ะ") -> ดักก่อน Section 7 เพื่อไม่ให้ "ไม่มีหมู่จ้า" หลุดไป FAQ/AI หรือถามหมู่วนซ้ำ!
  // =========================================================================
  if(order.stage === 'await_address_detail' && !order.declined){
    const _isDetailOrderOrQ = (isAddMore(combinedText) && (extractCodes(combinedText).length > 0 || !!extractQty(combinedText)))
      || isTransfer(combinedText)
      || isCustomerDeclineOrder(combinedText)
      || isTrackingQuestion(combinedText)
      || isMissingItemComplaint(combinedText)
      || isWrongOrDefectComplaint(combinedText)
      || isFabricQuestion(combinedText)
      || isSizeQuestion(combinedText)
      || isDeliveryDaysQuestion(combinedText)
      || isShipDateQuestion(combinedText)
      || isShopLocationQuestion(combinedText)
      || isNotHomeQuestion(combinedText)
      || isPriceOrDetailQuestion(combinedText);
    if(!_isDetailOrderOrQ){
      const _detPhones = extractPhones(combinedText);
      const _detPhoneIssue = _detPhones.length === 0 ? getPhoneLengthIssue(combinedText) : null;
      if(_detPhoneIssue){
        const _replyIncDet = phoneErrorReply(_detPhoneIssue);
        history.push({ role: 'user', text: combinedText }, { role: 'model', text: '[เบอร์' + (_detPhoneIssue === 'long' ? 'เกิน' : 'ไม่ครบ') + ' 10 หลัก] ' + _replyIncDet });
        await saveState(senderId, state);
        return await sendText(senderId, _replyIncDet);
      }
      if(_detPhones.length > 0){
        if(!order.phone) order.phone = _detPhones[0];
        if(_detPhones[1] && !order.phone2) order.phone2 = _detPhones[1];
      }
      const _missNowPre = order.missingAddrFields || [];
      const _mentionsNoMoo = isNoMooReply(combinedText) || /(?:ไม่มีหมู่|ไม่มีหมู|ไม่ทราบหมู่|ไม่รู้หมู่)/.test(normalizeText(combinedText));
      if(_missNowPre.includes('หมู่') && _mentionsNoMoo){
        order.noMoo = true;
        // หากพิมพ์ส่วนอื่นมาพร้อมคำว่า "ไม่มีหมู่จ้า" ด้วย (เช่น "ไม่มีหมู่จ้า ต.ตาคลี") ให้รวมส่วนที่เหลือเข้าที่อยู่ด้วย
        const _restAfterNoMoo = normalizeText(combinedText).replace(/(?:ไม่มีหมู่|ไม่มีหมู|ไม่ทราบหมู่|ไม่รู้หมู่)(?:ค่ะ|คะ|ครับ|จ้า|จ้ะ|ค่า|นะ)?/g, '').trim();
        if(_restAfterNoMoo && !isNoMooReply(_restAfterNoMoo)){
          const _otherMiss = _missNowPre.filter(function(f){ return f !== 'หมู่'; });
          order.address = mergeAddressDetail(order.address, _restAfterNoMoo, _otherMiss, order.name);
          order.addressSpellChecked = false;
        }
      } else {
        order.address = mergeAddressDetail(order.address, combinedText, _missNowPre, order.name);
        order.addressSpellChecked = false;
      }
      if(!order.phone){
        order.stage = 'await_phone';
        const _replyAskPPre = 'ขอเบอร์โทรและเบอร์โทรสำรองด้วยจ้าคุณพี่ 🙏';
        history.push({ role: 'user', text: combinedText }, { role: 'model', text: '[ได้ส่วนที่อยู่เพิ่มแล้ว ขาดเบอร์] ' + _replyAskPPre });
        await saveState(senderId, state);
        return await sendText(senderId, _replyAskPPre);
      }
      return await proceedAfterAddress(senderId, state, combinedText);
    }
  }

  // =========================================================================
  // 7) ตรวจจับ FAQ รายข้อความ (เพื่อให้หลายคำถามใน 30 วิ ตอบแยกก้อนทีละอัน!)
  // =========================================================================
  const unhandledTexts = [];
  let hasActionableOrderOrFlow = false;
  let sentTrackingInBatch = false;
  const phonesInBatch = extractPhones(combinedText);
  const compactCombined = combinedText.replace(/\s+/g, '');
  const batchSplitTracking = isTrackingQuestion(combinedText) || isTrackingQuestion(compactCombined);
  const batchMissingComplaint = isMissingItemComplaint(combinedText);
  const batchWrongDefectComplaint = isWrongOrDefectComplaint(combinedText);

  async function handleTrackingMatched(phoneFromMsg){
    order.skipReviewFollowup = true;
    clearReadFollowup(senderId);
    if(sentTrackingInBatch) return;
    sentTrackingInBatch = true;
    const tpTrackCheck = await getTrackingProfile(senderId);
    if(isOrderedToday(order, tpTrackCheck)){
      console.log('[TRACKING-SAME-DAY] Ordered today -> replying same-day schedule without pushing LINE sender=' + senderId);
      addTextBubble('tracking_same_day', SAME_DAY_TRACKING_REPLY);
      return;
    }
    const usePhone = phoneFromMsg || (phonesInBatch.length ? phonesInBatch[0] : '');
    if(usePhone && !order.phone) order.phone = usePhone;
    const rTrack = await sendTrackingToLineGroup(senderId, order, { phone: usePhone, pageId: pageId });
    if(rTrack && rTrack.hasPhone){
      order.stage = 'await_tracking_followup';
      order.lastTrackingSentAt = Date.now();
      addTextBubble('tracking', 'สักครู่นะจ้ะคุณพี่ เดี๋ยวทางร้านรีบเช็คพัสดุให้เลยค่า😘');
    } else {
      order.stage = 'await_tracking_phone';
      addTextBubble('tracking_ask_phone', 'สักครู่นะจ้ะคุณพี่ รบกวนขอเบอร์โทรที่ใช้สั่งซื้อหน่อยจ้า เดี๋ยวทางร้านรีบเช็คพัสดุให้เลยค่า😘');
    }
  }
  async function handleClaimMatched(kind){
    order.skipReviewFollowup = true;
    order.isClaimCase = true;
    order.claimActiveAt = Date.now();
    order.stage = 'await_claim_evidence';
    clearReadFollowup(senderId);
    if(kind === 'MISSING'){
      if(!sentTags.has('claim_missing')){
        sentTags.add('claim_missing');
        addTextBubble('claim_missing_1', CLAIM_APOLOGY_BUBBLE_1);
        addTextBubble('claim_missing_2', CLAIM_APOLOGY_BUBBLE_2);
        addTextBubble('claim_missing_3', CLAIM_MISSING_BUBBLE_3);
        await sendCanntAnswersToLineGroup(senderId, order, combinedText, pageId);
      }
    } else {
      if(!sentTags.has('claim_defect')){
        sentTags.add('claim_defect');
        addTextBubble('claim_defect_1', CLAIM_APOLOGY_BUBBLE_1);
        addTextBubble('claim_defect_2', CLAIM_APOLOGY_BUBBLE_2);
        addTextBubble('claim_defect_3', CLAIM_DEFECT_BUBBLE_3);
        await sendCanntAnswersToLineGroup(senderId, order, combinedText, pageId);
      }
    }
  }

  // เช็คระดับแบตช์ก่อนเลย (เช่น "ของไม่ครบ", "ส่งีสีมาผิดไหมค่ะ" + "สีนี้ไม่ได้สั่ง", "ได้รับสินค้าแล้ว", "ขอเลข" + "พัสดุ")
  if(batchMissingComplaint){
    await handleClaimMatched('MISSING');
    if(bubbles.length) await flushBubbles('[AIตอบไม่ได้/เคสเคลม] ' + bubbles.map(function(b){ return b.text || ''; }).join(' / ').slice(0, 360));
    return;
  }
  if(batchWrongDefectComplaint){
    await handleClaimMatched('WRONG_DEFECT');
    if(bubbles.length) await flushBubbles('[AIตอบไม่ได้/เคสเคลม] ' + bubbles.map(function(b){ return b.text || ''; }).join(' / ').slice(0, 360));
    return;
  }
  if(isReceivedOrderFeedback(combinedText)){
    order.skipReviewFollowup = true;
    clearReadFollowup(senderId);
    const recvReply = getReceivedOrderReply(combinedText);
    addTextBubble('received_thank', recvReply);
    await flushBubbles('[ลูกค้าแจ้งได้รับสินค้าแล้ว] ' + recvReply);
    return;
  }
  if(batchSplitTracking){
    await handleTrackingMatched(phonesInBatch.length ? phonesInBatch[0] : '');
    if(bubbles.length) await flushBubbles();
    return;
  }
  // เคสลูกค้าส่งเฉพาะชื่อ หรือชื่อ-นามสกุล ระหว่างขั้นตอนขอชื่อ/เบอร์/ที่อยู่ (ไม่ให้หลุดไปกลุ่มมาริโอ้ตอบไม่ได้!)
  if((order.stage === 'await_address' || order.stage === 'await_address_after_transfer') && (isStandaloneNameInput(combinedText) || isUseFacebookNamePhrase(combinedText))){
    if(isUseFacebookNamePhrase(combinedText)){
      await resolveOrderCustomerName(senderId, order, pageId, combinedText);
    } else {
      order.name = mergeCustomerName(order.name, combinedText);
    }
    await saveTrackingProfile(senderId, { phone: order.phone, phone2: order.phone2, name: order.name, addressSentAt: order.addressSentAt, addressDateText: order.addressDateText });
    if(order.phone && order.address){
      return await proceedAfterAddress(senderId, state, combinedText);
    }
    let replyAskRest = 'รับทราบชื่อจ้าคุณพี่ รบกวนขอเบอร์โทรและเบอร์โทรสำรอง พร้อมที่อยู่จัดส่งด้วยนะจ้ะ📬😘';
    if(order.phone && !order.address){
      replyAskRest = 'รับทราบชื่อจ้าคุณพี่ รบกวนขอที่อยู่จัดส่งด้วยนะจ้ะ📬😘';
    } else if(!order.phone && order.address){
      order.stage = 'await_phone';
      replyAskRest = 'รับทราบชื่อจ้าคุณพี่ รบกวนขอเบอร์โทรและเบอร์โทรสำรองด้วยจ้า🙏';
    }
    history.push({ role: 'user', text: combinedText }, { role: 'model', text: '[รับชื่อลูกค้า ' + order.name + ' -> ขอข้อมูลที่เหลือ] ' + replyAskRest });
    await saveState(senderId, state);
    return await sendText(senderId, replyAskRest);
  }
  // เคสถามความเห็นว่าแม่ค้าชอบแบบไหน / แบบไหนใส่สบายกว่า (รองรับพิมพ์แยกหลายบรรทัด เช่น "แล้วแม่ค้าชอบใส่แบบไหน..." + "บอกน่อยดิ")
  const _batchHasOrderOrAddr = extractCodes(combinedText).length > 0 || !!extractQty(combinedText) || extractPhones(combinedText).length > 0 || hasAddressMarker(combinedText);
  if(isStyleRecommendationQuestion(combinedText) && !_batchHasOrderOrAddr){
    if(order.stage === 'await_tracking_phone') order.stage = 'idle';
    addTextBubble('style_recommend', WHICH_STYLE_REPLY);
    const isIntStyle = PENDING_INTERRUPT_STAGES.includes(order.stage) && !order.declined;
    if(isIntStyle){
      const fStyle = buildPendingStageFollowup(order);
      if(Array.isArray(fStyle)){
        for(let fi = 0; fi < fStyle.length; fi++){ if(fStyle[fi]) addTextBubble('stage_followup_' + fi, fStyle[fi]); }
      } else if(fStyle){
        addTextBubble('stage_followup', fStyle);
      }
    }
    await flushBubbles('[แนะนำแบบชุด] ' + WHICH_STYLE_REPLY);
    return;
  }

  for(const msg of textItems){
    const low = msg.toLowerCase();
    const tr = msg.trim();
    const hasCodesHere = extractCodes(msg).length > 0;
    const hasColorsHere = extractColors(msg).length > 0;
    const hasQtyHere = !!extractQty(msg) || extractMultiStyleQty(msg).totalQty > 0;
    const phonesHere = extractPhones(msg);
    const hasPhoneOrAddrHere = phonesHere.length > 0 || hasAddressMarker(msg) || !!getPhoneLengthIssue(msg);
    let matchedFaqInMsg = false;

    // หากเพิ่งส่งตามของในแบตช์นี้แล้ว และข้อความถัดมาเป็นแค่เบอร์โทรที่ส่งตามมาในรอบเดียวกัน -> ข้ามไม่ส่งซ้ำ
    if(sentTrackingInBatch && phonesHere.length > 0 && !hasAddressMarker(msg) && !hasCodesHere && !hasColorsHere && !hasQtyHere){
      matchedFaqInMsg = true;
      continue;
    }

    // 7.05 เคสเคลม/ปัญหาสินค้า (ของไม่ครบ / ส่งผิดลายผิดสี / มีตำหนิชำรุด) & คำขอคุยแอดมิน -> เช็คก่อนตามของและก่อนทักแรกเสมอ!
    if(isMissingItemComplaint(msg)){
      await handleClaimMatched('MISSING');
      matchedFaqInMsg = true;
      continue;
    }
    if(isWrongOrDefectComplaint(msg)){
      await handleClaimMatched('WRONG_DEFECT');
      matchedFaqInMsg = true;
      continue;
    }
    if(hasComplaintHint(msg) && !hasCodesHere && !hasAddressMarker(msg) && !isNotFitReturnQuestion(msg) && !isFabricQuestion(msg) && !isSizeQuestion(msg)){
      const aiComp = await classifyComplaintWithGemini(combinedText);
      if(aiComp === 'MISSING' || aiComp === 'WRONG_DEFECT'){
        await handleClaimMatched(aiComp);
        matchedFaqInMsg = true;
        continue;
      }
    }
    if(isNeedsAdminDirect(msg)){
      order.skipReviewFollowup = true;
      order.stage = 'await_admin_reply';
      clearReadFollowup(senderId);
      if(!sentTags.has('needs_admin_direct')){
        sentTags.add('needs_admin_direct');
        addTextBubble('holding_admin', HOLDING_ADMIN_REPLY);
        await sendCanntAnswersToLineGroup(senderId, order, combinedText, pageId);
      }
      matchedFaqInMsg = true;
      continue;
    }

    // 7.0 เช็คการตามของ / ขอเลขพัสดุ (ทั้งคีย์เวิร์ดและ AI) ก่อนเช็คทักแรก เพื่อไม่ให้ลูกค้าเก่าที่กลับมาตามของโดนส่งรูปแคตตาล็อก
    let isTrackingMsg = isTrackingQuestion(msg);
    if(!isTrackingMsg && hasTrackingHint(msg) && !hasCodesHere && !hasAddressMarker(msg)
      && !isDeliveryDaysQuestion(msg) && !isShipDateQuestion(msg) && !isCodFeeQuestion(msg) && !isCodAvailabilityQuestion(msg)
      && !isPriceOrDetailQuestion(msg) && !isFabricQuestion(msg) && !isSizeQuestion(msg) && !isShopLocationQuestion(msg)
      && !isWantImagesRepeat(msg) && !isReviewOrTruePicQuestion(msg) && !isCanOpenParcelQuestion(msg) && !isNotFitReturnQuestion(msg) && !isNotHomeQuestion(msg)
      && !isTransfer(msg) && !isCOD(msg)){
      isTrackingMsg = await isTrackingInquiryWithGemini(msg);
    }
    if(isTrackingMsg){
      await handleTrackingMatched(phonesHere.length ? phonesHere[0] : '');
      matchedFaqInMsg = true;
      continue;
    }

    // 7.06 ถามเช็คสต็อก (เช่น "ชุดลายดอกสีฟ้ามีของไหม", "A01 มีของไหม") -> ตอบทันทีไม่ส่งรูป 77 รูป และไม่ไหลไปสร้างออเดอร์เอง
    if(isStockAvailabilityQuestion(msg)){
      addTextBubble('stock_avail', STOCK_AVAILABLE_REPLY);
      matchedFaqInMsg = true;
      continue;
    }

    // 7.1 ทักแรก / ขอดูรูปซ้ำ (ข้อ 22, 51, 63, 89) — ห้ามส่งรูปสินค้าเด็ดขาดถ้าเป็นการตามของหรือเคสเคลม!
    const isSingleLetterFirst = ['A','B','D','ด'].includes(tr.toUpperCase());
    const isKrajomColorAsk = order.lastTopic === 'krajom' && (low.includes('สี') || low.includes('ลาย')) && !low.includes('แขนระบาย') && !low.includes('เดรส') && !low.includes('คอกลม');
    if(isKrajomColorAsk && isWantImagesRepeat(msg)){
      addTextBubble('krajom_pic', 'ขออภัยค่า กระโจมอกมีรูปเดียว แต่มีหลายสีจ้า คุณพี่สามารถระบุสีที่ต้องการได้เลยค่า😘');
      matchedFaqInMsg = true;
      continue;
    }
    const explicitWelcome = isWantImagesRepeat(msg) && !low.includes('กระโจม') && !low.includes('กะโจม');
    const implicitFirstWelcome = !sentTrackingInBatch && !sentTags.has('claim_missing') && !sentTags.has('claim_defect')
      && !order.skipReviewFollowup && !TRACKING_STAGES.includes(order.stage)
      && history.length === 0 && !isSingleLetterFirst && !hasCodesHere && !hasColorsHere && !hasQtyHere && !hasPhoneOrAddrHere
      && !isFabricQuestion(msg) && !isSizeQuestion(msg) && !isPriceOrDetailQuestion(msg) && !isStockAvailabilityQuestion(msg) && !isReceivedOrderFeedback(msg) && !isReturnedOrRejectedParcelNotice(msg) && !isWantChooseColorQuestion(msg) && !isOldPromo189Question(msg, order.lastTopic, history) && !isStylePriceQuestion(msg) && !low.includes('กระโจม') && !low.includes('กะโจม');
    if(explicitWelcome || implicitFirstWelcome){
      // กันพลาด 100%: ถ้าไม่ใช่คำทัก/ขอดูรูปตรงๆ ให้เช็คกับ Gemini ก่อนว่าเป็นการแจ้งปัญหาสินค้าหรือการตามของหรือไม่
      if(!explicitWelcome && tr.length >= 5){
        const aiCompW = await classifyComplaintWithGemini(combinedText);
        if(aiCompW === 'MISSING' || aiCompW === 'WRONG_DEFECT'){
          await handleClaimMatched(aiCompW);
          matchedFaqInMsg = true;
          continue;
        }
        if(hasTrackingHint(msg) && await isTrackingInquiryWithGemini(msg)){
          await handleTrackingMatched(phonesHere.length ? phonesHere[0] : '');
          matchedFaqInMsg = true;
          continue;
        }
      }
      if(!sentTrackingInBatch && !sentTags.has('claim_missing') && !sentTags.has('claim_defect') && !sentTags.has('welcome')){
        sentTags.add('welcome');
        bubbles.push({ type: 'welcome' });
      }
      matchedFaqInMsg = true;
      continue;
    }

    // ข้อ 50: "ขอดูสี" (ถ้าบริบทเป็นกระโจมอก ตอบกระโจมอกมีรูปเดียว / ถ้าไม่ใช่ ส่งแคตตาล็อกใหม่)
    if(low.includes('ขอดูสี') && !low.includes('กระโจม') && !low.includes('กะโจม')){
      if(order.lastTopic === 'krajom'){
        addTextBubble('krajom_pic', 'ขออภัยค่า กระโจมอกมีรูปเดียว แต่มีหลายสีจ้า คุณพี่สามารถระบุสีที่ต้องการได้เลยค่า😘');
      } else if(!sentTags.has('welcome')){
        sentTags.add('welcome');
        bubbles.push({ type: 'welcome' });
      }
      matchedFaqInMsg = true;
      continue;
    }

    // 7.2 กระโจมอก (ข้อ 47, 48, 49, 96, 107) — เฉพาะกรณีถามข้อมูล ไม่ใช่กำลังสั่งรวม
    if((low.includes('กระโจม') || low.includes('กะโจม')) && !hasCodesHere){
      const kOrder = extractKrajomOrder(msg);
      if(kOrder.remove){
        // ข้อ 96: ไม่เอากระโจมอก
        order.krajomQty = 0;
        addTextBubble('no_krajom', 'จ้า ไม่เอาค่า');
        matchedFaqInMsg = true;
        continue;
      }
      if(!kOrder.qty || low.includes('สนใจ') || low.includes('แบบไหน') || low.includes('ส่งรูป') || low.includes('ส่งรุป') || low.includes('กี่สี')){
        order.lastTopic = 'krajom';
        if(low.includes('ส่งรูป') || low.includes('ส่งรุป') || low.includes('ขอดูรูป')){
          if(!sentTags.has('krajom_img')){
            sentTags.add('krajom_img');
            bubbles.push({ type: 'images', files: ['krajom1.jpg'] });
          }
          addTextBubble('krajom_pic', 'ขออภัยค่า กระโจมอกมีรูปเดียว แต่มีหลายสีจ้า คุณพี่สามารถระบุสีที่ต้องการได้เลยค่า😘');
          matchedFaqInMsg = true;
          continue;
        }
        if(low.includes('กี่สี') || low.includes('มีสีอะไร')){
          addTextBubble('krajom_colors', 'กระโจมอกมีหลายสีเลยจ้า คุณพี่สามารถระบุสีที่ต้องการได้เลยค่า😘');
          matchedFaqInMsg = true;
          continue;
        }
        if(low.includes('สนใจ')){
          addTextBubble('krajom_detail', KRAJOM_MSG);
          addTextBubble('krajom_ask', MSG3);
          matchedFaqInMsg = true;
          continue;
        }
        if(low.includes('แบบไหน') || low.includes('ยังไง') || low.includes('ราคา')){
          addTextBubble('krajom_detail', KRAJOM_MSG);
          matchedFaqInMsg = true;
          continue;
        }
      }
    }

    // 7.3 โปรเก่า 3 ชุด 189 และ 4 ชุด 239 (ข้อ 73, 74, 75, 76 + จะมีอีกมะไรคะ + 4ชุด 239 + ตื๊อต่อรองโปรเก่า 3 แบบตามบริบท)
    const oldPromo = isOldPromo189Question(msg, order.lastTopic, history);
    if(oldPromo){
      if(oldPromo === 'expired_239'){
        order.lastTopic = 'old_promo_239';
        addTextBubble('old_promo_239', OLD_PROMO_239_REPLY);
        if(!hasCodesHere && !hasColorsHere && !hasPhoneOrAddrHere){
          addTextBubble('old_promo_239_now', OLD_PROMO_239_NOW_REPLY);
          matchedFaqInMsg = true;
          continue;
        }
        matchedFaqInMsg = true;
      } else if(oldPromo === 'pushback'){
        const pbBubbles = buildOldPromoPushbackBubbles(msg, order, history);
        for(let pi = 0; pi < pbBubbles.length; pi++){
          addTextBubble(pi === 0 ? 'old_promo_pushback' : ('old_promo_pushback_' + pi), pbBubbles[pi]);
        }
        matchedFaqInMsg = true;
        continue;
      } else {
        if(order.lastTopic !== 'old_promo_239') order.lastTopic = 'old_promo_189';
        if(oldPromo === 'notify'){
          addTextBubble('old_promo_notify', OLD_PROMO_NOTIFY_REPLY);
        } else if(oldPromo === 'no_more'){
          addTextBubble('old_promo_no_more', OLD_PROMO_NO_MORE_REPLY);
        } else {
          addTextBubble('old_promo', OLD_PROMO_REPLY);
        }
        matchedFaqInMsg = true;
        continue;
      }
    }

    // 7.4 เนื้อผ้า / ผ้าถุง / ร้อนไหม / หนาบาง (ข้อ 1, 18, 94, 95)
    if(isFabricQuestion(msg)){
      if(!sentTags.has('fabric')){
        sentTags.add('fabric');
        bubbles.push({ type: 'fabric_review' });
      }
      matchedFaqInMsg = true;
    }

    // 7.5 ตรงปกไหม / เหมือนรีวิวไหม (ข้อ 10, 22, 28)
    if(low.includes('ขอให้ของตรงปก') || low.includes('ขอให้ตรงปก')){
      addTextBubble('direct_true_pic', 'จ้าตรงปกจ้า😘');
      matchedFaqInMsg = true;
    } else if(isReviewOrTruePicQuestion(msg)){
      if(!sentTags.has('review')){
        sentTags.add('review');
        bubbles.push({ type: 'review' });
      }
      matchedFaqInMsg = true;
    }

    // 7.6 ใส่ไม่ได้คืนได้ไหม
    if(isNotFitReturnQuestion(msg)){
      addTextBubble('not_fit', NOT_FIT_RETURN_REPLY);
      matchedFaqInMsg = true;
    }

    // 7.7 แกะดูของก่อนจ่ายเงินได้ไหม (ข้อ 103 ถ้ามาพร้อม "เก็บเงินปลายทาง" ให้รวมคำตอบสวยๆ + ขอที่อยู่)
    if(isCanOpenParcelQuestion(msg)){
      if(isCOD(msg)){
        order.payment = 'cod';
        addTextBubble('cod_open', 'เก็บปลายทางต้องติดต่อได้นะจ้ะ😘  แกะเช็คได้จ้า🥰');
        if(!order.phone || !order.address){
          order.stage = 'await_address';
          addTextBubble('cod_open_addr', 'รบกวนขอ\nชื่อ \nเบอร์โทรและเบอร์โทรสำรอง \nที่อยู่จร้า📬😘');
        } else {
          order.stage = 'await_phone_confirm';
          addTextBubble('cod_open_phone', formatPhone(order.phone) + '\n\n👆👆รบกวน ตรวจสอบเบอร์โทรอีก 1 รอบจ้า\n.\n.\nเบอร์โทรถูกต้องนะจ้ะ🥰');
        }
        hasActionableOrderOrFlow = true;
        matchedFaqInMsg = true;
        continue;
      } else {
        addTextBubble('can_open', CAN_OPEN_PARCEL_REPLY);
        matchedFaqInMsg = true;
      }
    }

    // 7.8 ความยาวเท่ากันไหม (ข้อ 83)
    if(isSameLengthQuestion(msg)){
      addTextBubble('same_len', 'ความยาวเท่ากันทุกชุดจ้า🥰');
      matchedFaqInMsg = true;
    }

    // 7.9 ของเด็กหรือผู้ใหญ่ (ข้อ 93)
    if(low.includes('ของเด็ก') || (low.includes('เด็ก') && low.includes('ผู้ใหญ่'))){
      addTextBubble('adult_only', 'ของผู้ใหญ่ค่า🥰');
      matchedFaqInMsg = true;
    }

    // 7.10 มีแบบกางเกงไหม (ข้อ 92)
    if(low.includes('กางเกง')){
      addTextBubble('no_pants', 'ขออภัยไม่มีจ้า');
      matchedFaqInMsg = true;
    }

    // 7.11 ไซส์/รอบอก/น้ำหนัก (ข้อ 12-15, 27, 46, 68, 69, 78, 79, 87) — ระวังไม่ดักทับข้อ 4 "ชมพูฟ้าเหลืองอก44" ที่มีสีสั่งซื้อ!
    if(isSizeQuestion(msg) && !hasColorsHere && !hasCodesHere){
      addTextBubble('size', getSpecificSizeReply(msg));
      matchedFaqInMsg = true;
    }

    // 7.12 หน้าร้านอยู่ที่ไหน (ข้อ 11)
    if(isShopLocationQuestion(msg)){
      addTextBubble('shop_loc', SHOP_LOCATION_REPLY);
      matchedFaqInMsg = true;
    }

    // 7.13 กี่วันถึง / ส่งวันไหน / เลขพัสดุ / ไม่อยู่บ้าน / ขนส่งอะไร (ข้อ 34, 43, 45, 104, 108, 109)
    if(isDeliveryDaysQuestion(msg)){
      addTextBubble('delivery_days', DELIVERY_DAYS_REPLY);
      matchedFaqInMsg = true;
    }
    if(isShipDateQuestion(msg)){
      addTextBubble('ship_date', 'สั่งวันนี้ส่งพรุ่งนี้ค่า😘');
      matchedFaqInMsg = true;
    }
    if(isNotHomeQuestion(msg)){
      addTextBubble('not_home', 'ถ้าไม่อยู่บ้านคุณพี่ก็สามารถฝากเงินไว้กับคนรู้จัก หรือโอนเงินให้พนักงานส่งของก็ได้ค่า🥰');
      matchedFaqInMsg = true;
    }
    if(low.includes('ส่งขนส่งอะไร') || low.includes('ขนส่งอะไร') || low.includes('ส่งของอะไร')){
      addTextBubble('ship_co', 'J&T จ้าคุณพี่😘');
      matchedFaqInMsg = true;
    }

    // 7.14 ขอดูรูปตัวที่เลือก (ข้อ 31, 33)
    if(isShowSelectedPhotosQuestion(msg)){
      const sentSelected = await sendSelectedCodeImages(senderId, order.codes);
      if(sentSelected === 0){
        addTextBubble('show_selected', 'คุณพี่สามารถเลื่อนดูประวัติแชทด้านบนได้เลยจ้า ถ่ายจากงานจริงค่า😘');
      } else {
        sentTags.add('show_selected');
      }
      matchedFaqInMsg = true;
      continue;
    }

    // 7.15 ขอรูปจริงของแต่ละสี (ข้อ 64)
    if(low.includes('ขอรูปจริง') || low.includes('รูปจริงของแต่ละสี') || low.includes('ถ่ายจากของจริง')){
      addTextBubble('real_pic', 'รูปที่ส่งให้ดูแต่ละรูปคือถ่ายจากของจริงค่า😘');
      matchedFaqInMsg = true;
    }

    // 7.16 ข้อ 3: "ไม่มีสีชมพูหรือค่ะ แบบระบายแขน"
    if((low.includes('ไม่มีสี') || low.includes('มีสี')) && hasColorsHere && (low.includes('หรือ') || low.includes('ไหม') || low.includes('มั้ย') || low.includes('มัย'))){
      addTextBubble('has_color_q', 'มีจ้า รูปส่งให้ดูด้านบนประวัติแชทแล้วค่า เลือกสีตามรหัสที่ชอบได้เลยค่า😘');
      matchedFaqInMsg = true;
      continue;
    }

    // 7.17 ข้อ 20, 22, 81: ราคามีแขน (= เดรสคอกลมแขนสั้น) / ราคาไม่มีแขน (= แขนระบาย) / แจ้งรุ่นแบบไม่มีจำนวน
    if(low.includes('ราคาไม่มีแขน') || (low.includes('ไม่มีแขน') && low.includes('ราคา')) || (!hasCodesHere && !hasColorsHere && !hasQtyHere && isSleevelessOrRuffleStyle(msg) && hasPriceAskKeyword(msg))){
      order.preferredType = 'ชุดนอนแขนระบาย';
      addTextBubble('sleeveless_price', 'มีจ้า แบบไม่มีแขนจะเป็นชุดนอนแขนระบาย ชุดละ 69.- สั่ง 4 ชุดส่งฟรีจ้า ระบุสีได้เลยค่า🥰');
      matchedFaqInMsg = true;
      continue;
    }
    if(low.includes('ราคามีแขน') || (isSleevedDressStyle(msg) && low.includes('ราคา')) || (!hasCodesHere && !hasColorsHere && !hasQtyHere && isSleevedDressStyle(msg) && hasPriceAskKeyword(msg))){
      order.preferredType = 'ชุดเดรสคอกลมแขนสั้น';
      addTextBubble('sleeved_price', 'มีจ้า แบบมีแขนจะเป็นชุดเดรสคอกลมแขนสั้น ชุดละ 69.- สั่ง 4 ชุดส่งฟรีจ้า ระบุสีได้เลยค่า🥰');
      matchedFaqInMsg = true;
      continue;
    }
    if(!hasCodesHere && !hasColorsHere && !hasQtyHere && !hasPhoneOrAddrHere){
      const cleanStyleOnly = low.replace(/^(?:เอา|รับ|ขอ|สั่ง)?\s*(?:แบบ|รุ่น|ชุด)?\s*/, '').replace(/\s*(?:นะคะ|นะค่ะ|นะครับ|ค่ะ|คะ|ครับ|จ้า|จ้ะ|ค่า)+$/, '').trim();
      if(['ไม่มีแขน','ไม่เอาแขน','แขนกุด','แขนระบาย','ระบายแขน','ชุดนอนแขนระบาย'].includes(cleanStyleOnly)){
        order.preferredType = 'ชุดนอนแขนระบาย';
        addTextBubble('arm_ruffle_ack', 'จ้า แขนระบาย😘');
        matchedFaqInMsg = true;
        continue;
      }
      if(['มีแขน','แขนสั้น','เดรสคอกลม','เดรสคอกลมแขนสั้น','ชุดเดรสคอกลม','ชุดเดรสคอกลมแขนสั้น','เดรสมีแขน'].includes(cleanStyleOnly)){
        order.preferredType = 'ชุดเดรสคอกลมแขนสั้น';
        addTextBubble('dress_sleeved_ack', 'จ้า เดรสคอกลมแขนสั้น😘');
        matchedFaqInMsg = true;
        continue;
      }
    }

    // 7.18 ข้อ 5, 19, 57, 60, 77: ยกกระสอบ / ราคาส่ง / ต่อรองราคา
    const bargainType = isBargainOrWholesaleQuestion(msg);
    if(bargainType === 'sack'){
      addTextBubble('sack_price', 'ใช่ค่า ราคานี้ก็พิเศษถูกที่สุดแล้วค่า😘');
      matchedFaqInMsg = true;
      continue;
    }
    if(bargainType === 'wholesale'){
      addTextBubble('wholesale_price', 'ชุดละ 69.-ส่งฟรีจ้า เลือกตามสีที่ชอบได้เลยค่า😘');
      matchedFaqInMsg = true;
      continue;
    }
    if(bargainType === 'bargain'){
      addTextBubble('bargain_price', LOWEST_PRICE_REPLY);
      matchedFaqInMsg = true;
      // ข้อ 77: "รับ 10 ชุด ตัวละ50 ได้ไหม" -> ส่งก้อนที่ 2 สรุป 10 ชุดและขอที่อยู่ต่อ!
      if(!hasQtyHere) continue;
    }

    // 7.19 ข้อ 2, 25, 62, 65, 72: ถามเรื่องปลายทาง / บวกเพิ่มไหม (ต้องเช็คก่อนเลือกจ่าย COD!)
    if(isCodFeeQuestion(msg)){
      if(low.includes('ถูกต้องไหม') || low.includes('ถูกต้องมั้ย')){
        addTextBubble('cod_fee', '4 ชุด ชุดละ 69.- ส่งฟรี ปลายทางไม่บวกเพิ่มจ้า🥰');
      } else {
        addTextBubble('cod_fee', 'สั่ง 4 ชุดส่งฟรี ปลายทางไม่บวกเพิ่มจ้า😘');
      }
      matchedFaqInMsg = true;
      continue;
    }
    if(isCodAvailabilityQuestion(msg) && order.stage !== 'await_payment'){
      addTextBubble('cod_avail', 'มีจ้า เก็บปลายทางต้องติดต่อได้นะจ้ะ😘');
      matchedFaqInMsg = true;
      continue;
    }

    // 7.20 ข้อ 90, 91: ค่าส่งแพงมาก / สองชุดมีค่าส่งมั้ย
    if(low.includes('ค่าส่งแพง') || (low.includes('แพงมาก') && low.includes('ค่าส่ง'))){
      if(order.remote && order.stage === 'await_payment'){
        // พื้นที่ห่างไกลไม่ตอบกลับ
        order.declined = true;
        clearReadFollowup(senderId);
        return;
      }
      addTextBubble('ship_exp', 'ถ้าสั่ง 4 ชุด ทางร้านส่งให้ฟรีค่า😘');
      matchedFaqInMsg = true;
      continue;
    }
    if((low.includes('สองชุด') || low.includes('2 ชุด') || low.includes('2ชุด') || low.includes('1 ชุด') || low.includes('3 ชุด')) && low.includes('ค่าส่ง')){
      addTextBubble('two_sets_ship', 'มีค่าส่งแค่ 50.-จ้า ถ้าสั่ง 4 ชุด ทางร้านส่งให้ฟรีค่า สั่ง 4 ชุดเลยไหมจ้ะ😘');
      matchedFaqInMsg = true;
      continue;
    }

    // 7.21 ข้อ 17, 24, 26, 40, 55, 71, 105: ราคา / ขายยังไง / รายละเอียด / ชุด69
    if(low.includes('สั่งกี่ชุดก็ราคา') || (low.includes('กี่ชุดก็') && low.includes('69'))){
      addTextBubble('price_69_all', '4 ชุด ชุดละ 69.- ส่งฟรีจ้า🥰');
      matchedFaqInMsg = true;
      continue;
    }
    if(/^ชุด\s*69(?:\s*บาท|\.-)?$/.test(tr) || low === 'ชุด69' || low === 'ชุด 69'){
      const hasPicked = (order.codes && order.codes.length) || (order.colors && order.colors.length) || (order.qty && order.qty > 0);
      addTextBubble('price_69', hasPicked ? 'ใช่จ้า ชุดละ 69.- สั่ง 4 ชุดส่งฟรีจ้า😘' : 'ใช่จ้า ชุดละ 69.- สั่ง 4 ชุดส่งฟรีจ้า😘 ระบุสีได้เลยค่า');
      matchedFaqInMsg = true;
      continue;
    }
    if(isPriceOrDetailQuestion(msg) && !hasCodesHere && !hasColorsHere && !hasQtyHere){
      if(order.stage === 'await_tracking_phone') order.stage = 'idle';
      addTextBubble('price_list', MSG2);
      const alreadyPicked = (order.codes && order.codes.length) || (order.colors && order.colors.length) || (order.qty && order.qty > 0);
      if(!alreadyPicked){
        addTextBubble('price_ask_qty', MSG3);
      }
      matchedFaqInMsg = true;
      continue;
    }

    // 7.22 ข้อ 21, 30, 86, 99, 106: แจ้งโทนสี / ไม่เอาสี... / ไม่ซ้ำสี / สีหมดแจ้งด้วย (กรณีไม่ได้พิมพ์รหัสหรือจำนวนมาด้วย)
    if(!hasCodesHere && !hasQtyHere && !hasPhoneOrAddrHere){
      const _exColorsHere = extractExcludedColors(msg);
      if(_exColorsHere.length && !hasColorsHere){
        addTextBubble('exclude_color_note', 'ได้เลยจ้า ไม่เอา' + _exColorsHere.join(' ') + 'นะจ้ะ🥰');
        matchedFaqInMsg = true;
        continue;
      }
      if(low.includes('อย่าให้ซ้ำ') || low.includes('อย่าให้ช้ำ') || low.includes('ไม่ซ้ำสี') || low.includes('อย่าซ้ำ')){
        addTextBubble('no_dup_color', 'ทางร้านคละสีสวยๆให้ ไม่ซ้ำกันอยู่แล้วจ้า😘');
        matchedFaqInMsg = true;
        continue;
      }
      if(low.includes('ไม่มีสีตามเลือก') || low.includes('สีหมดแจ้ง') || low.includes('ถ้าหมดแจ้ง')){
        addTextBubble('out_stock_notify', 'ได้เลยค่า🥰');
        matchedFaqInMsg = true;
        continue;
      }
      if(low.includes('สีอ่อน') && !low.includes('สีอ่อนกว่า') && !low.includes('อ่อนกว่า') && !low.includes('ได้รับสินค้า') && !low.includes('ได้รับของ') && !hasColorsHere){
        addTextBubble('light_color', 'จ้า สีอ่อนๆ😘');
        matchedFaqInMsg = true;
        continue;
      }
      if(low.includes('สีเข้ม') && !low.includes('สีเข้มกว่า') && !low.includes('เข้มกว่า') && !low.includes('ได้รับสินค้า') && !low.includes('ได้รับของ') && !hasColorsHere){
        addTextBubble('dark_color', 'ได้เลยจ้า');
        matchedFaqInMsg = true;
        continue;
      }
      if(tr === 'คละสี' || tr === 'คละสีค่ะ' || tr === 'คละสีคะ' || tr === 'คละสีจ้า'){
        addTextBubble('mix_color', 'ได้เลยค่า คละสีสวยๆให้จ้า🥰');
        matchedFaqInMsg = true;
        continue;
      }
    }

    // 7.22B ถามว่าเลือกสี/เลือกลายได้ไหม หรือแจ้งว่าต้องการ X ชุดแต่อยากเลือกสี -> อย่าเพิ่งขอที่อยู่ ตอบให้เลือกสีตามใจชอบ!
    if(isWantChooseColorQuestion(msg)){
      if(isSleevedDressStyle(msg)) order.preferredType = 'ชุดเดรสคอกลมแขนสั้น';
      else if(isSleevelessOrRuffleStyle(msg)) order.preferredType = 'ชุดนอนแขนระบาย';
      addTextBubble('choose_color', CHOOSE_COLOR_REPLY);
      matchedFaqInMsg = true;
      continue;
    }

    // 7.23 ข้อ 23, 80, 59, 88, 35, 29, 32, 37, 38, 58, 61: คุยทั่วไป / ลังเล / ยกเลิก
    if(low.includes('ขอเลือกก่อน') || low.includes('ขอเลีอกก่อน') || low.includes('เลือกก่อนแล้วจะตอบ')){
      addTextBubble('choose_first', 'ได้จ้า รีบก่อนที่ลายสวยๆจะหมดก่อนนะจ้ะ😘');
      matchedFaqInMsg = true;
      continue;
    }
    if(low.includes('เดี๋ยวดูไปก่อน') || low.includes('เดียวดูไปก่อน') || low.includes('ดูไปก่อน')){
      addTextBubble('look_first', 'จ้า ช้าเดี๋ยวลายสวยๆจะหมดก่อนนะจ้ะ😘');
      matchedFaqInMsg = true;
      continue;
    }
    if(low.includes('หัดขายเสื้อผ้า') || low.includes('เอาไปขาย')){
      addTextBubble('sell_wish', 'ขอให้ขายดีๆค่า');
      matchedFaqInMsg = true;
      continue;
    }
    if(low.includes('ยกเลิกก่อน') || low.includes('ขอยกเลิก') || low.includes('ยกเลิกออเดอร์')){
      order.declined = true;
      if(order.stage !== 'done') order.stage = 'idle';
      clearReadFollowup(senderId);
      addTextBubble('cancel_pre', 'ค่ะ');
      matchedFaqInMsg = true;
      continue;
    }
    if(isCustomerDeclineOrder(msg)){
      order.declined = true;
      if(order.stage !== 'done') order.stage = 'idle';
      clearReadFollowup(senderId);
      addTextBubble('cancel_pre', DECLINE_ORDER_REPLY);
      matchedFaqInMsg = true;
      continue;
    }
    if(!hasCodesHere && !hasColorsHere && !hasQtyHere && !hasPhoneOrAddrHere){
      if(low.includes('ส่งเลยนะ') || low.includes('ส่งเรยนะ') || low.includes('เคยสั่งมาใส่เอง') || low.includes('ตกลงราคาก่อน') || low.includes('ตดลงราคาก่อน')){
        addTextBubble('short_ja', 'จ้า');
        matchedFaqInMsg = true;
        continue;
      }
      if(low.includes('สั่งพี่สาว') || low.includes('ของขวัญปีใหม่') || low.includes('ให้เพือนยาย') || low.includes('ให้เพื่อนยาย') || low === 'ช่วงปีใหม่นี้'){
        const hasOrdered = (order.qty && order.qty > 0) || (order.codes && order.codes.length);
        addTextBubble('gift_chat', hasOrdered ? 'จ้า' : 'จ้า คุณพี่เลือกดูลายหรือแจ้งจำนวนชุดที่ต้องการได้เลยนะจ้ะ😘');
        matchedFaqInMsg = true;
        continue;
      }
    }

    // ถ้าข้อความนี้ยังมีเนื้อหาอื่นที่เกี่ยวกับออเดอร์/ที่อยู่/จ่ายเงิน หรือยังไม่แมตช์เลย -> ส่งต่อให้ส่วน Flow หลัก
    if(!matchedFaqInMsg || hasCodesHere || hasColorsHere || hasQtyHere || hasPhoneOrAddrHere || isCOD(msg) || isTransfer(msg)){
      unhandledTexts.push(msg);
    }
  }

  // ถ้ามีแค่คำถาม FAQ ล้วนๆ ไม่มีข้อความสั่งซื้อ/ที่อยู่/จ่ายเงินค้างอยู่ -> ส่งคำตอบแยกก้อน + ดึงกลับขั้นตอนที่ค้างทุกครั้ง!
  if(unhandledTexts.length === 0){
    if(bubbles.length){
      const skipFollowupTags = sentTags.has('welcome') || sentTags.has('cancel_pre') || sentTags.has('cancel_done') || sentTags.has('choose_first') || sentTags.has('look_first') || sentTags.has('choose_color') || sentTags.has('old_promo') || sentTags.has('old_promo_239') || sentTags.has('old_promo_239_now') || sentTags.has('old_promo_notify') || sentTags.has('old_promo_no_more') || sentTags.has('old_promo_pushback') || sentTags.has('claim_missing') || sentTags.has('claim_defect') || sentTags.has('needs_admin_direct') || sentTrackingInBatch;
      const isInterruptStage = PENDING_INTERRUPT_STAGES.includes(order.stage) && !order.declined;
      if(isInterruptStage && !hasActionableOrderOrFlow && !skipFollowupTags){
        const followText = buildPendingStageFollowup(order);
        if(Array.isArray(followText)){
          for(let fi = 0; fi < followText.length; fi++){
            if(followText[fi]) addTextBubble('stage_followup_' + fi, followText[fi]);
          }
        } else if(followText){
          addTextBubble('stage_followup', followText);
        }
      }
      await flushBubbles();
    }
    return;
  }

  // กันตอบซ้ำ 2 รอบเมื่อลูกค้าพิมพ์ตามของหลายข้อความในแบตช์เดียว (เช่น "ของยุไหนแล้ว" + "ตามของ"):
  // ถ้าส่งคำตอบตามของไปแล้ว และข้อความที่เหลือไม่ได้มีการสั่งซื้อใหม่/ที่อยู่ -> จบทันทีไม่ให้ไหลลงไปให้ Gemini ตอบซ้ำ!
  if(sentTags.has('claim_missing') || sentTags.has('claim_defect') || sentTags.has('needs_admin_direct')){
    if(bubbles.length) await flushBubbles('[AIตอบไม่ได้/เคสเคลม] ' + bubbles.map(function(b){ return b.text || ''; }).join(' / ').slice(0, 360));
    return;
  }
  if(sentTrackingInBatch){
    const remTxt = unhandledTexts.join('\n').trim();
    const hasNewOrderOrAddrInRem = extractCodes(remTxt).length > 0 || extractColors(remTxt).length > 0 || !!extractQty(remTxt) || hasAddressMarker(remTxt);
    if(!hasNewOrderOrAddrInRem){
      if(bubbles.length) await flushBubbles();
      return;
    }
  }

  // กรณีลูกค้าพิมพ์แยก 2 ข้อความในรอบ 30 วิ เช่น "ต้องการ 4 ชุด" + "แต่อยากเลือกสี" -> อย่าเพิ่งสรุปขอที่อยู่ ให้ส่งคำตอบให้เลือกสีก่อน!
  if(sentTags.has('choose_color')){
    const remTxtColor = unhandledTexts.join('\n').trim();
    const hasChosenItemsOrAddr = extractCodes(remTxtColor).length > 0 || extractColors(remTxtColor).length > 0 || hasAddressMarker(remTxtColor) || extractPhones(remTxtColor).length > 0;
    if(!hasChosenItemsOrAddr){
      if(bubbles.length) await flushBubbles('[ลูกค้าอยากเลือกสี - ยังไม่ขอที่อยู่] ' + CHOOSE_COLOR_REPLY);
      return;
    }
  }
  // กรณีลูกค้าพิมพ์แยก 2 ข้อความในรอบ 30 วิ เช่น "4ชุด" + "239" -> แจ้งว่าโปร 239 หมดนานแล้ว + แจ้งราคาปัจจุบันก่อน ยังไม่ขอที่อยู่!
  if(sentTags.has('old_promo_239')){
    const remTxt239 = unhandledTexts.join('\n').trim();
    const hasChosenItemsOrAddr239 = extractCodes(remTxt239).length > 0 || extractColors(remTxt239).length > 0 || hasAddressMarker(remTxt239) || extractPhones(remTxt239).length > 0;
    if(!hasChosenItemsOrAddr239){
      addTextBubble('old_promo_239_now', OLD_PROMO_239_NOW_REPLY);
      if(bubbles.length) await flushBubbles('[โปรเก่า 239 หมดนานแล้ว] ' + OLD_PROMO_239_REPLY + ' / ' + OLD_PROMO_239_NOW_REPLY);
      return;
    }
  }

  // ส่ง FAQ ก้อนที่ตอบไปแล้วก่อน ถ้ามี (เช่น ข้อ 77 "รับ 10 ชุด ตัวละ50 ได้ไหม" -> ส่ง "ราคานี้ถูกที่สุดแล้ว" ก้อน 1 ก่อน แล้วไปสรุป 10 ชุดก้อน 2!)
  if(bubbles.length){
    await flushBubbles();
    await sleep(500);
  }

  // =========================================================================
  // 8) Flow หลักสำหรับข้อความสั่งซื้อ / ที่อยู่ / เบอร์โทร / ชำระเงิน (รวมทุกบรรทัดในแบตช์)
  // =========================================================================
  const userText = unhandledTexts.join('\n').trim();
  const lower = userText.toLowerCase();
  const _trimmed = userText.trim();
  const _isSingleLetterFirst = ['A','B','D','ด'].includes(_trimmed.toUpperCase());

  STATS.skipped += 1; saveStats();

  if(_isSingleLetterFirst){
    const _up = _trimmed.toUpperCase();
    const _prod = (_up === 'D' || _up === 'ด') ? 'ชุดเดรสคอกลม' : 'ชุดนอนแขนระบาย';
    const _lbl = (_up === 'D' || _up === 'ด') ? 'ด' : _up;
    const _replyLetter = 'ได้จ้า อยากได้ ' + _prod + ' รหัส ' + _lbl + ' ตัวไหนดีจ้ะ😘\n\nพิมพ์มาแบบ ' + _lbl + '01 แบบนี้ได้เลยจ้า\n\nคุณพี่รับกี่ชุดดีจ้ะ😘';
    history.push({ role: 'user', text: userText }, { role: 'model', text: _replyLetter }); await saveState(senderId, state); return await sendText(senderId, _replyLetter);
  }

  // ข้อ 101: ลูกค้าพิมพ์ว่า "โอนแล้ว / โอนเงินเรียบร้อยแล้ว" แต่ยังไม่มีสลิป -> ขอสลิปอย่างสุภาพ
  if((order.stage === 'await_transfer_slip' || order.stage === 'await_transfer_confirm') && (lower.includes('โอนแล้ว') || lower.includes('โอนเเล้ว') || lower.includes('โอนเงินเรียบร้อย') || lower.includes('โอนเรียบร้อย'))){
    if(!order.slipVerified){
      history.push({ role: 'user', text: userText }, { role: 'model', text: '[ลูกค้าแจ้งโอนแล้วแต่ยังไม่มีสลิป] ' + ASK_SLIP_REPLY });
      await saveState(senderId, state);
      return await sendText(senderId, ASK_SLIP_REPLY);
    }
    await finalizeCompletedOrder(senderId, state, userText, pageId, order.isLineUpdate ? { force: true, prefix: order.isLineUpdate } : null);
    order.isLineUpdate = '';
    await saveState(senderId, state);
    return;
  }

  const _hasOrderItemsInText = extractCodes(userText).length > 0 || !!extractQty(userText);

  // ข้อ 16 และ 98: ลูกค้าถามโอน / ขอโอนก่อนส่งที่อยู่ (ถ้าส่งรหัสหรือจำนวนมาด้วย ให้ไปสรุปออเดอร์ก่อน)
  if(isTransfer(userText) && !_hasOrderItemsInText && !hasAddressMarker(userText) && extractPhones(userText).length === 0 && (order.stage === 'await_payment' || order.stage === 'await_address' || order.stage === 'await_order_confirm' || order.stage === 'idle' || !order.stage)){
    if(order.qty && order.qty > 0){
      const needsRemotePics = !order.address && !order.remoteImagesSent; // ข้อ 98: โอนก่อนส่งที่อยู่ -> ส่ง remotearea1-2.jpg ก่อนเลขบัญชี
      await sendBankTransferSequence(senderId, order, needsRemotePics);
      history.push({ role: 'user', text: userText }, { role: 'model', text: needsRemotePics ? '[ส่งรูปพื้นที่ห่างไกล + เลขบัญชีโอนเงิน]' : '[ส่งเลขบัญชีโอนเงิน]' });
      await saveState(senderId, state);
      return;
    } else if(isAlreadyTransferredNotice(userText)){
      order.skipReviewFollowup = true;
      clearReadFollowup(senderId);
      const recentSlipSent = !!(order.lastUnverifiedSlipAt && (Date.now() - Number(order.lastUnverifiedSlipAt) < 24 * 60 * 60 * 1000));
      const mentionsCourierPay = lower.includes('ขนส่ง') || lower.includes('พนักงาน') || lower.includes('ปลายทาง') || lower.includes('ส่งของ');
      const replyAlreadyPaid = mentionsCourierPay
        ? ('รับทราบจ้า ' + RECEIVED_THANK_YOU_REPLY)
        : (recentSlipSent ? 'รับทราบจ้า รบกวนรอแอดมินตรวจสอบยอดสักครู่นะจ้ะ😘' : ASK_SLIP_REPLY);
      history.push({ role: 'user', text: userText }, { role: 'model', text: '[ลูกค้าแจ้งโอนไปแล้ว] ' + replyAlreadyPaid });
      await saveState(senderId, state);
      return await sendText(senderId, replyAlreadyPaid);
    } else {
      const replyHasTransfer = 'มีโอนจ้า คุณพี่รับกี่ชุดดีจ้ะ เดี๋ยวทางร้านรวมยอดและส่งเลขบัญชีให้นะจ้ะ😘';
      history.push({ role: 'user', text: userText }, { role: 'model', text: replyHasTransfer });
      await saveState(senderId, state);
      return await sendText(senderId, replyHasTransfer);
    }
  }

  const _skipCODForAddr = (order.stage === 'await_address_detail' && !isCODChoice(lower)) || lower.includes('ปทุม') || lower.includes('ปลายบาง') || lower.includes('ปลายพระยา') || lower.includes('อ.ปาย') || lower.includes('อำเภอปาย');
  if(isCOD(userText) && !_hasOrderItemsInText && !_skipCODForAddr && !hasAddressMarker(userText) && extractPhones(userText).length === 0){
    order.payment = 'cod';
    if(!order.phone || !order.address){
      const replyNeedAddr = 'ได้จ้า เก็บปลายทางนะจ้ะ😘\n\nรบกวนขอ\nชื่อ \nเบอร์โทรและเบอร์โทรสำรอง \nที่อยู่จร้า📬😘';
      order.stage = 'await_address';
      history.push({ role: 'user', text: userText }, { role: 'model', text: '[ลูกค้าพิมพ์ ปท -> ปลายทาง ขอที่อยู่]' }); await saveState(senderId, state); return await sendText(senderId, replyNeedAddr);
    }
    order.stage = 'await_phone_confirm';
    await sendText(senderId, 'ได้จ้า เก็บปลายทางต้องติดต่อได้นะจ้ะ😘'); await sleep(400);
    await sendText(senderId, formatPhone(order.phone) + '\n\n👆👆รบกวน ตรวจสอบเบอร์โทรอีก 1 รอบจ้า\n.\n.\nเบอร์โทรถูกต้องนะจ้ะ🥰');
    history.push({ role: 'user', text: userText }, { role: 'model', text: '[ลูกค้าพิมพ์ ปท -> ปลายทาง ส่งเช็คเบอร์ ' + order.phone + ' (ครบ 10 หลักแล้ว)]' }); await saveState(senderId, state); return;
  }

  if(order.stage === 'await_payment' && order.remote && !isCOD(userText) && !isTransfer(userText)){
    if(lower.includes('ไม่สะดวก')){
      order.declined = true;
      clearReadFollowup(senderId);
      history.push({ role: 'user', text: userText }, { role: 'model', text: '[ลูกค้าไม่สะดวก - ไม่ตอบ]' }); await saveState(senderId, state); return;
    }
    if(isRemoteAccept(userText)){
      const reply = 'คุณพี่สะดวกปลายทางหรือโอนดีจ้ะ😘';
      history.push({ role: 'user', text: userText }, { role: 'model', text: reply }); await saveState(senderId, state); return await sendText(senderId, reply);
    }
    if(extractCodes(userText).length === 0 && !extractQty(userText) && isRemoteObjection(userText)){
      if(!order.remoteImagesSent){
        await sendRemoteAreaImages(senderId);
        await sleep(500);
        order.remoteImagesSent = true;
      }
      const reply = 'ขออภัยค่า🙏🙏🙏  ขนส่งเขาเป็นคน +เพิ่มจ้าคุณพี่ คุณพี่สะดวกรับไหมจ้ะ🥹🥹';
      history.push({ role: 'user', text: userText }, { role: 'model', text: reply }); await saveState(senderId, state); return await sendText(senderId, reply);
    }
  }

  if(!_hasOrderItemsInText && (lower.includes('มีค่าส่ง') || lower.includes('ค่าส่งเท่า') || lower.includes('ค่าส่งกี่') || lower.includes('ค่าส่งไหม') || lower.includes('ค่าส่งมั้ย') || lower.includes('เสียค่าส่ง') || lower.includes('จ่ายค่าส่ง') || lower.includes('ค่าส่งด้วย') || lower.includes('ส่งฟรี') || lower.includes('กี่ชุดส่งฟรี') || lower.includes('กี่ชุดถึงส่งฟรี') || lower.includes('กี่ชุดถึงจะส่งฟรี') || lower.includes('ส่งฟรีหรือ') || lower.includes('ฟรีค่าส่ง') || lower.includes('ค่าส่ง'))){
    await sendText(senderId, '4 ชุดส่งให้ฟรีจ้า');
    await sleep(450);
    if((order.qty && order.qty > 0) || (order.codes && order.codes.length) || (order.colors && order.colors.length)){
      const _qty = order.qty || (order.codes && order.codes.length) || (order.colors && order.colors.length) || 0;
      order.qty = _qty;
      if(!order.address){
        order.remote = false;
        order.remoteImagesSent = false;
      }
      const _calc = calcOrderTotal(order, !!(order.address && order.remote));
      order.total = _calc.total;
      if(order.stage === 'await_address'){
        await sendText(senderId, ASK_ADDRESS_ONLY_REPLY);
        history.push({ role: 'user', text: userText }, { role: 'model', text: '[ตอบค่าส่ง - กำลังรอที่อยู่] 4 ชุดส่งให้ฟรีจ้า / ' + ASK_ADDRESS_ONLY_REPLY }); await saveState(senderId, state); return;
      }
      const _shipCfmParts = await sendOrderConfirmSequence(senderId, order, { useRemote: !!(order.address && order.remote) });
      history.push({ role: 'user', text: userText }, { role: 'model', text: '[ตอบค่าส่ง - เช็คออเดอร์ 2 ก้อน] 4 ชุดส่งให้ฟรีจ้า / ' + _shipCfmParts.join(' / ') }); await saveState(senderId, state); return;
    }
    await sendText(senderId, 'คุณพี่รับกี่ชุดดีจ้ะ😘');
    history.push({ role: 'user', text: userText }, { role: 'model', text: '[ตอบค่าส่ง 2 ก้อน] 4 ชุดส่งให้ฟรีจ้า / คุณพี่รับกี่ชุดดีจ้ะ😘' }); await saveState(senderId, state); return;
  }

  if(lower.includes('แจ้งที่อยู่') || lower.includes('ขอแจ้งชื่อ') || lower.includes('แจ้งชื่อและเบอร์')){
    const reply = 'ได้เลยจ้า ส่งมาได้เลยจ้า\n\nรบกวนขอ\nชื่อ \nเบอร์โทรและเบอร์โทรสำรอง \nที่อยู่จร้า📬😘';
    history.push({ role: 'user', text: userText }, { role: 'model', text: reply }); await saveState(senderId, state); return await sendText(senderId, reply);
  }

  if(order.stage === 'await_phone_choose'){
    const phonesChoose = extractPhones(userText);
    const issueChoose = phonesChoose.length === 0 ? getPhoneLengthIssue(userText) : null;
    if(issueChoose){
      const reply = phoneErrorReply(issueChoose);
      history.push({ role: 'user', text: userText }, { role: 'model', text: reply }); await saveState(senderId, state); return await sendText(senderId, reply);
    }
    if(phonesChoose.length){
      order.phone = phonesChoose[0];
      if(phonesChoose.length >= 2) order.phone2 = phonesChoose[1];
      order.pendingPhone = '';
      order.stage = 'await_phone_confirm';
      const replyVerify = formatPhone(order.phone) + '\n\n👆👆รบกวน ตรวจสอบเบอร์โทรอีก 1 รอบจ้า\n.\n.\nเบอร์โทรถูกต้องนะจ้ะ🥰';
      history.push({ role: 'user', text: userText }, { role: 'model', text: '[ลูกค้าแจ้งเบอร์ใหม่ ' + order.phone + ' (ครบ 10 หลักแล้ว) -> ส่งเช็คเบอร์อีกรอบ] ' + replyVerify }); await saveState(senderId, state);
      return await sendText(senderId, replyVerify);
    }
    if(lower.includes('เบอร์แรก') || lower.includes('เบอร์เดิม') || lower.includes('เบอร์เก่า') || lower.includes('อันแรก')){
      order.pendingPhone = '';
      order.stage = 'await_phone_confirm';
      const replyVerify = formatPhone(order.phone) + '\n\n👆👆รบกวน ตรวจสอบเบอร์โทรอีก 1 รอบจ้า\n.\n.\nเบอร์โทรถูกต้องนะจ้ะ🥰';
      history.push({ role: 'user', text: userText }, { role: 'model', text: '[ลูกค้าเลือกเบอร์แรก ' + order.phone + ' (ครบ 10 หลักแล้ว) -> ส่งเช็คเบอร์อีกรอบ] ' + replyVerify }); await saveState(senderId, state);
      return await sendText(senderId, replyVerify);
    }
    if(order.pendingPhone && (lower.includes('เบอร์ใหม่') || lower.includes('เบอร์หลัง') || lower.includes('เบอร์ล่าสุด') || lower.includes('เบอร์ที่สอง') || lower.includes('เบอร์สอง') || lower.includes('เบอร์นี้') || lower.includes('อันใหม่') || lower.includes('อันหลัง'))){
      order.phone = order.pendingPhone;
      order.pendingPhone = '';
      order.stage = 'await_phone_confirm';
      const replyVerify = formatPhone(order.phone) + '\n\n👆👆รบกวน ตรวจสอบเบอร์โทรอีก 1 รอบจ้า\n.\n.\nเบอร์โทรถูกต้องนะจ้ะ🥰';
      history.push({ role: 'user', text: userText }, { role: 'model', text: '[ลูกค้าเลือกเบอร์ใหม่ ' + order.phone + ' (ครบ 10 หลักแล้ว) -> ส่งเช็คเบอร์อีกรอบ] ' + replyVerify }); await saveState(senderId, state);
      return await sendText(senderId, replyVerify);
    }
  }

  if(order.stage === 'await_phone_confirm'){
    if(isPhoneConfirmYes(userText)){
      await finalizeCompletedOrder(senderId, state, userText, pageId, order.isLineUpdate ? { force: true, prefix: order.isLineUpdate } : null);
      order.isLineUpdate = '';
      await saveState(senderId, state);
      return;
    }
    const phones = extractPhones(userText);
    if(phones.length){
      const sentPhone = phones[0];
      if(phones.length >= 2 && !order.phone2) order.phone2 = phones[1];
      if(sentPhone === order.phone || phones.includes(order.phone)){
        await finalizeCompletedOrder(senderId, state, userText, pageId, order.isLineUpdate ? { force: true, prefix: order.isLineUpdate } : null);
        order.isLineUpdate = '';
        await saveState(senderId, state);
        return;
      } else {
        order.pendingPhone = sentPhone;
        order.stage = 'await_phone_choose';
        const reply = 'เบอร์ที่ส่งมาไม่ตรงกับที่แจ้งตอนแรกจ้า คุณพี่ใช้เบอร์ไหนนะจ้ะ';
        history.push({ role: 'user', text: userText }, { role: 'model', text: reply }); await saveState(senderId, state); return await sendText(senderId, reply);
      }
    }
    const issueConfirm = getPhoneLengthIssue(userText);
    if(issueConfirm){
      const reply = phoneErrorReply(issueConfirm);
      history.push({ role: 'user', text: userText }, { role: 'model', text: reply }); await saveState(senderId, state); return await sendText(senderId, reply);
    }
  }

  if(order.stage === 'await_payment'){
    if(lower.includes('ไม่สะดวก')){
      order.declined = true;
      clearReadFollowup(senderId);
      history.push({ role: 'user', text: userText }, { role: 'model', text: '[ลูกค้าไม่สะดวก - ไม่ตอบ]' }); await saveState(senderId, state); return;
    }
    if(lower.includes('สะดวก') || isRemoteAccept(userText)){
      const reply = 'คุณพี่สะดวกปลายทางหรือโอนดีจ้ะ😘';
      history.push({ role: 'user', text: userText }, { role: 'model', text: reply }); await saveState(senderId, state); return await sendText(senderId, reply);
    }
  }

  // จัดการเบอร์โทรและที่อยู่ (รวมกรณีโอนแล้วรอส่งที่อยู่ ข้อ 98 ด้วย)
  const phonesInMsg = extractPhones(userText);
  const _phoneIssue = phonesInMsg.length === 0 ? getPhoneLengthIssue(userText) : null;

  // กรณีลูกค้าเก่ามาตามของแล้วบอทขอเบอร์โทร -> รับเบอร์แล้วส่งเข้ากลุ่ม บี้ ตามของ ทันที
  if(order.stage === 'await_tracking_phone'){
    if(_phoneIssue){
      const _replyIncTr = phoneErrorReply(_phoneIssue);
      history.push({ role: 'user', text: userText }, { role: 'model', text: _replyIncTr }); await saveState(senderId, state);
      return await sendText(senderId, _replyIncTr);
    }
    if(phonesInMsg.length > 0){
      const trPhone = phonesInMsg[0];
      order.phone = trPhone;
      order.skipReviewFollowup = true;
      clearReadFollowup(senderId);
      await sendTrackingToLineGroup(senderId, order, { phone: trPhone, pageId: pageId });
      order.stage = 'await_tracking_followup';
      order.lastTrackingSentAt = Date.now();
      const replyTrDone = 'รับทราบจ้า เดี๋ยวทางร้านรีบเช็คพัสดุให้เลยค่า😘';
      history.push({ role: 'user', text: userText }, { role: 'model', text: '[ลูกค้าแจ้งเบอร์ตามของ ' + trPhone + '] ' + replyTrDone });
      await saveState(senderId, state);
      return await sendText(senderId, replyTrDone);
    }
  }
  if(order.stage === 'await_address_detail' && !(isAddMore(userText) && (extractCodes(userText).length > 0 || extractQty(userText))) && !isTransfer(userText)){
    if(_phoneIssue){
      const _replyIncD = phoneErrorReply(_phoneIssue);
      history.push({ role: 'user', text: userText }, { role: 'model', text: '[เบอร์' + (_phoneIssue === 'long' ? 'เกิน' : 'ไม่ครบ') + ' 10 หลัก] ' + _replyIncD }); await saveState(senderId, state);
      return await sendText(senderId, _replyIncD);
    }
    if(phonesInMsg.length > 0){
      if(!order.phone) order.phone = phonesInMsg[0];
      if(phonesInMsg[1] && !order.phone2) order.phone2 = phonesInMsg[1];
    }
    const _missNow = order.missingAddrFields || [];
    if(_missNow.includes('หมู่') && (isNoMooReply(userText) || /(?:ไม่มีหมู่|ไม่มีหมู|ไม่ทราบหมู่|ไม่รู้หมู่)/.test(normalizeText(userText)))){
      order.noMoo = true;
    } else {
      order.address = mergeAddressDetail(order.address, userText, _missNow, order.name);
      order.addressSpellChecked = false;
    }
    if(!order.phone){
      order.stage = 'await_phone';
      const _replyAskP = 'ขอเบอร์โทรและเบอร์โทรสำรองด้วยจ้าคุณพี่ 🙏';
      history.push({ role: 'user', text: userText }, { role: 'model', text: '[ได้ส่วนที่อยู่เพิ่มแล้ว ขาดเบอร์] ' + _replyAskP }); await saveState(senderId, state);
      return await sendText(senderId, _replyAskP);
    }
    return await proceedAfterAddress(senderId, state, userText);
  }

  const _hasAddrMark = hasAddressMarker(userText);
  const _looksAddrNoPhone = phonesInMsg.length === 0 && _hasAddrMark && (userText.split('\n').length >= 2 || userText.length > 20) && !isCOD(userText) && !isTransfer(userText) && order.stage !== 'await_payment' && order.stage !== 'await_phone_confirm' && order.stage !== 'await_phone_choose' && order.stage !== 'await_address_detail';
  if(_looksAddrNoPhone){
    const _addrTextRaw = _phoneIssue ? normalizeText(userText).replace(/(^|[^0-9\/])0\d(?:[-\s]?\d){4,13}(?=$|[^0-9\/])/g, '$1 ').trim() : userText;
    const _parsedNoP = extractNameAndAddress(_addrTextRaw, order.name);
    order.name = _parsedNoP.name;
    if(_parsedNoP.useFbName || !order.name){
      await resolveOrderCustomerName(senderId, order, pageId, _addrTextRaw);
    }
    order.address = _parsedNoP.address;
    order.addressSpellChecked = false;
    order.addressSentAt = Date.now();
    order.addressDateText = formatThaiShortDate(order.addressSentAt);
    await saveTrackingProfile(senderId, { phone: order.phone, phone2: order.phone2, name: order.name, addressSentAt: order.addressSentAt, addressDateText: order.addressDateText });
    order.noMoo = /(?:ไม่มีหมู่|ไม่มีหมู|ไม่ทราบหมู่|ไม่รู้หมู่|เขตเทศบาล)/.test(normalizeText(userText));
    order.addrAskCount = 0;
    order.stage = 'await_phone';
    if(_phoneIssue){
      const _replyInc = phoneErrorReply(_phoneIssue);
      history.push({ role: 'user', text: userText }, { role: 'model', text: '[ที่อยู่มาแต่เบอร์' + (_phoneIssue === 'long' ? 'เกิน' : 'ไม่ครบ') + ' 10 หลัก] ' + _replyInc }); await saveState(senderId, state);
      return await sendText(senderId, _replyInc);
    }
    const _replyAskPhone = 'ขอเบอร์โทรและเบอร์โทรสำรองด้วยจ้าคุณพี่ 🙏';
    history.push({ role: 'user', text: userText }, { role: 'model', text: '[ที่อยู่มาแต่ไม่มีเบอร์ - ถามเบอร์] ' + _replyAskPhone }); await saveState(senderId, state);
    return await sendText(senderId, _replyAskPhone);
  }

  if(order.stage === 'await_phone' && phonesInMsg.length === 0 && _phoneIssue){
    const _replyInc = phoneErrorReply(_phoneIssue);
    history.push({ role: 'user', text: userText }, { role: 'model', text: '[เบอร์' + (_phoneIssue === 'long' ? 'เกิน' : 'ไม่ครบ') + ' 10 หลัก] ' + _replyInc }); await saveState(senderId, state);
    return await sendText(senderId, _replyInc);
  }
  if(order.stage === 'await_phone' && phonesInMsg.length > 0){
    order.phone = phonesInMsg[0]; if(phonesInMsg[1]) order.phone2 = phonesInMsg[1];
    await saveTrackingProfile(senderId, { phone: order.phone, phone2: order.phone2, name: order.name, addressSentAt: order.addressSentAt, addressDateText: order.addressDateText });
    if(!order.name){
      order.stage = 'await_address';
      history.push({ role: 'user', text: userText }, { role: 'model', text: '[ได้เบอร์แล้ว ขาดชื่อ - ถามชื่อ]' }); await saveState(senderId, state);
      return await sendText(senderId, 'ขอชื่อด้วยจ้า😘');
    }
    if(!order.address){
      order.stage = 'await_address';
      history.push({ role: 'user', text: userText }, { role: 'model', text: '[ได้เบอร์แล้ว ขาดที่อยู่ - ถามที่อยู่]' }); await saveState(senderId, state);
      return await sendText(senderId, 'ขอที่อยู่ด้วยจ้า😘');
    }
    return await proceedAfterAddress(senderId, state, userText);
  }
  if(_phoneIssue){
    const _replyInc = phoneErrorReply(_phoneIssue);
    history.push({ role: 'user', text: userText }, { role: 'model', text: '[เบอร์' + (_phoneIssue === 'long' ? 'เกิน' : 'ไม่ครบ') + ' 10 หลัก] ' + _replyInc }); await saveState(senderId, state);
    return await sendText(senderId, _replyInc);
  }

  const looksLikeAddress = phonesInMsg.length > 0 && (_hasAddrMark || userText.split('\n').length >= 2);
  if(looksLikeAddress){
    const _parsedAddr = extractNameAndAddress(userText, order.name);
    order.name = _parsedAddr.name;
    if(_parsedAddr.useFbName || !order.name){
      await resolveOrderCustomerName(senderId, order, pageId, userText);
    }
    order.phone = phonesInMsg[0];
    if(phonesInMsg[1]) order.phone2 = phonesInMsg[1];
    order.address = _parsedAddr.address;
    order.addressSpellChecked = false;
    order.addressSentAt = Date.now();
    order.addressDateText = formatThaiShortDate(order.addressSentAt);
    await saveTrackingProfile(senderId, { phone: order.phone, phone2: order.phone2, name: order.name, addressSentAt: order.addressSentAt, addressDateText: order.addressDateText });
    if(isCODChoice(lower)) order.payment = 'cod';
    order.noMoo = /(?:ไม่มีหมู่|ไม่มีหมู|ไม่ทราบหมู่|ไม่รู้หมู่|เขตเทศบาล)/.test(normalizeText(userText));
    order.addrAskCount = 0;
    return await proceedAfterAddress(senderId, state, userText);
  }

  // ข้อ 52, 66, 67: รหัสตัวเลขล้วนไม่มีตัวอักษรหน้า (21_90_111_115 4ชุด / 01/05 / 29\n35\n71\n37)
  const bareNums = extractBareNumberCodes(userText);
  if(bareNums.length >= 2){
    order.pendingBareCodes = bareNums;
    order.pendingPrefix = '';
    order.stage = 'await_code_prefix';
    history.push({ role: 'user', text: userText }, { role: 'model', text: '[รหัสตกตัวอักษรหน้า ' + bareNums.join(',') + '] ' + ASK_PREFIX_REPLY });
    await saveState(senderId, state);
    return await sendText(senderId, ASK_PREFIX_REPLY);
  }

  // ถ้าในแบตช์นี้เพิ่งสรุปยอดจากรูปสินค้าไปแล้ว ห้ามไหลลงไปสรุปซ้ำอีกรอบ
  if(summarizedByProductImgs) return;

  // =========================================================================
  // 9) สั่งซื้อด้วยรหัส + ผสมกระโจมอกได้ (ข้อ 7, 39, 70, 84, 97, 100)
  // =========================================================================
  const codes = extractCodes(userText, { keepDuplicates: true });
  const kOrderMain = extractKrajomOrder(userText);
  if(codes.length){
    const _prevSnapCodes = snapshotPrevDoneOrder(senderId, order);
    const _wasDone = (order.declined || order.stage === 'done' || order.stage === 'tracking_done' || order.stage === 'await_tracking_followup' || order.stage === 'await_claim_evidence' || order.stage === 'await_admin_reply');
    if(_wasDone){
      order.skipReviewFollowup = false;
      order.trackingOldPhone = '';
      order.pendingNewTrackingPhone = '';
      order.capiSent = false;
      order.lineSent = false;
      order.reviewFollowupSent = false;
      order.remote = false;
      order.remoteImagesSent = false;
      order.declined = false;
      order.slipVerified = false;
      order.paidAmount = 0;
      order.payment = '';
      order.isLineUpdate = '';
      order.ruffleQty = 0;
      order.dressQty = 0;
      order.krajomQty = 0;
      order.isClaimCase = false;
      order.claimActiveAt = 0;
      order.dressColors = [];
      order.preferredType = '';
      order.colorNote = '';
      order.noDupColor = false;
      order.excludeColors = [];
      applyColorNotesToOrder(order, userText);
    }
    const _isAddCodes = !_wasDone && isAddMore(userText);
    const _prevCodesLen = (order.codes && order.codes.length) ? order.codes.length : 0;
    const _prevColorsLen = (order.colors && order.colors.length) ? order.colors.length : 0;
    const _prevDressColorsLen = (order.dressColors && order.dressColors.length) ? order.dressColors.length : 0;
    const _prevKrajom = (order.krajomQty || 0);
    const _extraUnnamed = _isAddCodes ? Math.max(0, (order.qty || 0) - _prevCodesLen - _prevColorsLen - _prevDressColorsLen - _prevKrajom) : 0;
    const _isExplicitReplaceC = isReplaceOrder(userText);
    // เคส 3: ถ้าเดิมลูกค้าสั่งกระโจมอกค้างไว้ (เช่น "กระโจมอก 4 ชุด") แล้วส่งรหัสชุดนอน/เดรสตามมา (เช่น "ด05 ด11ด13ด37") โดยไม่ได้บอก "เปลี่ยนเป็น" หรือ "ไม่เอากระโจม" -> เก็บกระโจมอกไว้รวมยอดด้วย!
    const _keepPrevKrajomInCodes = !_wasDone && !_isExplicitReplaceC && !kOrderMain.remove && !kOrderMain.mentioned && _prevKrajom > 0;
    if(kOrderMain.mentioned && !kOrderMain.remove && kOrderMain.qty > 0){
      order.krajomQty = _isAddCodes ? (_prevKrajom + kOrderMain.qty) : kOrderMain.qty;
      order.krajomNote = kOrderMain.note || 'คละสีสวยๆ';
    } else if(kOrderMain.remove){
      order.krajomQty = 0;
    } else if(!_isAddCodes && !_keepPrevKrajomInCodes){
      order.krajomQty = 0;
    }
    const _prevAllAB = _prevCodesLen > 0 && order.codes.every(function(c){ const n = normalizeCode(c); return n[0] === 'A' || n[0] === 'B'; });
    const _prevAllD = _prevCodesLen > 0 && order.codes.every(function(c){ return normalizeCode(c)[0] === 'ด'; });
    const _newAllAB = codes.every(function(c){ const n = normalizeCode(c); return n[0] === 'A' || n[0] === 'B'; });
    const _newAllD = codes.every(function(c){ return normalizeCode(c)[0] === 'ด'; });
    const _isDisjointStyleCodes = !_wasDone && !_isExplicitReplaceC && ((_prevAllAB && _newAllD) || (_prevAllD && _newAllAB));
    if(_isAddCodes || _isDisjointStyleCodes){
      order.codes = (order.codes || []).concat(codes);
      order.qty = _extraUnnamed + order.codes.length + _prevColorsLen + _prevDressColorsLen + (order.krajomQty || 0);
    } else if(!_wasDone && order.awaitingMissingCodes && _prevCodesLen > 0 && !_isExplicitReplaceC){
      for(const c of codes){ if(!order.codes.includes(c)) order.codes.push(c); }
      order.qty = order.codes.length + _prevColorsLen + _prevDressColorsLen + (order.krajomQty || 0);
    } else {
      order.codes = codes;
      order.colors = [];
      order.dressColors = [];
      order.ruffleQty = 0;
      order.dressQty = 0;
      order.qty = order.codes.length + (order.krajomQty || 0);
    }
    order.awaitingMissingCodes = false;
    if(isCOD(userText)) order.payment = 'cod';
    else if(isTransfer(userText)) order.payment = 'transfer';
    if(await tryFinishOrderReplacement(senderId, state, userText, pageId, _prevSnapCodes)) return;
    const _keepAddrCodes = (_isAddCodes || (!_wasDone && isReplaceOrder(userText))) && order.phone && order.address && order.stage !== 'done';
    if(!_keepAddrCodes){
      order.remote = false;
      order.remoteImagesSent = false;
    } else {
      order.remote = isRemote(order.address);
    }
    const calc = calcOrderTotal(order);
    order.total = calc.total;
    const prod = formatCodesByProduct(order.codes, order.colors, order);
    const freeTxt = (order.qty >= 4 && !order.remote) ? 'ส่งฟรีจ้า' : 'จ้า';
    const mentionedTotalC = extractCustomerMentionedTotal(userText);
    const priceFixMsgC = (mentionedTotalC && mentionedTotalC !== calc.total) ? (calc.total + '.-จ้า คุณพี่ ไม่ใช่ ' + mentionedTotalC + '.-ค่า') : '';
    if(_keepAddrCodes){
      const remoteTxt = order.remote ? ' (รวมพื้นที่ห่างไกล +50.-)' : '';
      const replyPayC = 'ได้เลยจ้า\n' + prod + ' รวม ' + order.qty + ' ชุด = ' + calc.total + '.-' + freeTxt + remoteTxt + '\n\nคุณพี่สะดวกปลายทางหรือโอนดีจ้ะ😘';
      order.stage = 'await_payment';
      history.push({ role: 'user', text: userText }, { role: 'model', text: priceFixMsgC ? (priceFixMsgC + ' / ' + replyPayC) : replyPayC });
      await saveState(senderId, state);
      if(priceFixMsgC){
        await sendText(senderId, priceFixMsgC);
        await sleep(450);
      }
      return await sendText(senderId, replyPayC);
    }
    if(priceFixMsgC){
      await sendText(senderId, priceFixMsgC);
      await sleep(450);
    }
    const sentPartsC = await sendOrderConfirmSequence(senderId, order);
    history.push({ role: 'user', text: userText }, { role: 'model', text: '[สรุปเช็คออเดอร์ 2 ก้อน] ' + (priceFixMsgC ? (priceFixMsgC + ' / ') : '') + sentPartsC.join(' / ') });
    await saveState(senderId, state);
    return;
  }

  // =========================================================================
  // 10) สั่งซื้อด้วยสี (ข้อ 4: ชมพูฟ้าเหลืองอก44, ข้อ 56: ชุดเดชคอกลมสีเหลืองสีฟ้า)
  // =========================================================================
  const _colors = extractColors(userText);
  if(_colors.length && !isCOD(userText) && !isTransfer(userText)){
    const _prevSnapColors = snapshotPrevDoneOrder(senderId, order);
    const _wasDoneC = (order.declined || order.stage === 'done' || order.stage === 'tracking_done' || order.stage === 'await_tracking_followup' || order.stage === 'await_claim_evidence' || order.stage === 'await_admin_reply');
    if(_wasDoneC){
      order.skipReviewFollowup = false;
      order.trackingOldPhone = '';
      order.pendingNewTrackingPhone = '';
      order.capiSent = false;
      order.lineSent = false;
      order.reviewFollowupSent = false;
      order.remote = false;
      order.remoteImagesSent = false;
      order.declined = false;
      order.slipVerified = false;
      order.paidAmount = 0;
      order.payment = '';
      order.isLineUpdate = '';
      order.codes = [];
      order.colors = [];
      order.dressColors = [];
      order.ruffleQty = 0;
      order.dressQty = 0;
      order.krajomQty = 0;
      order.isClaimCase = false;
      order.claimActiveAt = 0;
      order.preferredType = '';
      order.colorNote = '';
      order.noDupColor = false;
      order.excludeColors = [];
      applyColorNotesToOrder(order, userText);
    }
    const _isAddColors = !_wasDoneC && isAddMore(userText);
    const _isDressMsg = isSleevedDressStyle(userText);
    const _isRuffleMsg = isSleevelessOrRuffleStyle(userText);
    const _isKrajomColorMsg = (lower.includes('กระโจม') || lower.includes('กะโจม')) && !_isDressMsg && !_isRuffleMsg;
    const _isExplicitReplaceCol = isReplaceOrder(userText);
    const _keepOtherCatCol = !_wasDoneC && !_isExplicitReplaceCol;
    if(_isKrajomColorMsg){
      order.krajomQty = _isAddColors ? ((order.krajomQty || 0) + _colors.length) : _colors.length;
      order.krajomNote = ' สี ' + _colors.join(' + ');
      if(!_isAddColors && !_keepOtherCatCol){ order.codes = []; order.colors = []; order.dressColors = []; }
    } else if(_isDressMsg){
      order.preferredType = 'ชุดเดรสคอกลมแขนสั้น';
      order.dressColors = _isAddColors ? ((order.dressColors || []).concat(_colors)) : _colors;
      if(!_isAddColors){
        order.codes = [];
        order.colors = [];
        if(!_keepOtherCatCol) order.krajomQty = 0;
      }
    } else {
      if(_isRuffleMsg) order.preferredType = 'ชุดนอนแขนระบาย';
      order.colors = _isAddColors ? ((order.colors || []).concat(_colors)) : _colors;
      if(!_isAddColors){
        order.codes = [];
        order.dressColors = [];
        if(!_keepOtherCatCol) order.krajomQty = 0;
      }
    }
    const _prevCodesLenC = (order.codes && order.codes.length) ? order.codes.length : 0;
    const _prevColorsLenC = (order.colors && order.colors.length) ? order.colors.length : 0;
    const _prevDressLenC = (order.dressColors && order.dressColors.length) ? order.dressColors.length : 0;
    const _prevKrajomC = order.krajomQty || 0;
    order.qty = _prevCodesLenC + _prevColorsLenC + _prevDressLenC + _prevKrajomC;
    if(await tryFinishOrderReplacement(senderId, state, userText, pageId, _prevSnapColors)) return;
    const _keepAddrColors = (_isAddColors || (!_wasDoneC && isReplaceOrder(userText))) && order.phone && order.address && order.stage !== 'done';
    if(!_keepAddrColors){
      order.remote = false;
      order.remoteImagesSent = false;
    } else {
      order.remote = isRemote(order.address);
    }
    const _prodLineC = formatCodesByProduct(order.codes, order.colors, order);
    const _calc = calcOrderTotal(order);
    order.total = _calc.total;
    const _freeTxt = (order.qty >= 4 && !order.remote) ? 'ส่งฟรีค่า' : 'จ้า';
    if(_keepAddrColors){
      const _remoteTxtC = order.remote ? ' (รวมพื้นที่ห่างไกล +50.-)' : '';
      const _replyColorPay = _prodLineC + '  รวม ' + order.qty + ' ชุด = ' + _calc.total + '.-' + _freeTxt + _remoteTxtC + '\n\nคุณพี่สะดวกปลายทางหรือโอนดีจ้ะ😘';
      order.stage = 'await_payment';
      history.push({ role: 'user', text: userText }, { role: 'model', text: _replyColorPay }); await saveState(senderId, state); return await sendText(senderId, _replyColorPay);
    }
    const sentPartsCol = await sendOrderConfirmSequence(senderId, order);
    history.push({ role: 'user', text: userText }, { role: 'model', text: '[สรุปเช็คออเดอร์ 2 ก้อน] ' + sentPartsCol.join(' / ') }); await saveState(senderId, state); return;
  }

  // =========================================================================
  // 11) สั่งซื้อด้วยจำนวนชุด (ข้อ 77, 82, 85, กระโจมอกจำนวนชุด + รองรับสั่งแยก 2-3 รุ่นในข้อความเดียว)
  // =========================================================================
  const multiStyleQ = extractMultiStyleQty(userText);
  const qty = multiStyleQ.styleCount >= 2 ? multiStyleQ.totalQty : extractQty(userText);
  if(qty){
    const _prevSnapQty = snapshotPrevDoneOrder(senderId, order);
    const _wasDoneQ = (order.declined || order.stage === 'done' || order.stage === 'tracking_done' || order.stage === 'await_tracking_followup' || order.stage === 'await_claim_evidence' || order.stage === 'await_admin_reply');
    if(_wasDoneQ){
      order.skipReviewFollowup = false;
      order.isClaimCase = false;
      order.claimActiveAt = 0;
      order.trackingOldPhone = '';
      order.pendingNewTrackingPhone = '';
      order.capiSent = false;
      order.lineSent = false;
      order.reviewFollowupSent = false;
      order.remote = false;
      order.remoteImagesSent = false;
      order.declined = false;
      order.slipVerified = false;
      order.paidAmount = 0;
      order.payment = '';
      order.isLineUpdate = '';
      order.codes = [];
      order.colors = [];
      order.dressColors = [];
      order.ruffleQty = 0;
      order.dressQty = 0;
      order.krajomQty = 0;
      order.preferredType = '';
      order.colorNote = '';
      order.noDupColor = false;
      order.excludeColors = [];
      applyColorNotesToOrder(order, userText);
    }
    const _isAddQty = !_wasDoneQ && isAddMore(userText);
    const _isKrajomQty = lower.includes('กระโจม') || lower.includes('กะโจม') || order.lastTopic === 'krajom';
    const _isDressQty = isSleevedDressStyle(userText);
    const _isRuffleQty = isSleevelessOrRuffleStyle(userText);
    if(multiStyleQ.styleCount >= 2){
      if(_isAddQty){
        const _prevUnassigned = Math.max(0, (order.qty || 0) - (order.ruffleQty || 0) - (order.dressQty || 0) - (order.krajomQty || 0) - ((order.codes && order.codes.length) || 0) - ((order.colors && order.colors.length) || 0) - ((order.dressColors && order.dressColors.length) || 0));
        if(_prevUnassigned > 0){
          if(order.preferredType === 'ชุดเดรสคอกลมแขนสั้น') order.dressQty = (order.dressQty || 0) + _prevUnassigned;
          else order.ruffleQty = (order.ruffleQty || 0) + _prevUnassigned;
        }
        order.ruffleQty = (order.ruffleQty || 0) + multiStyleQ.ruffleQty;
        order.dressQty = (order.dressQty || 0) + multiStyleQ.dressQty;
        order.krajomQty = (order.krajomQty || 0) + multiStyleQ.krajomQty;
        order.qty = (order.qty || 0) + multiStyleQ.totalQty;
      } else {
        order.codes = [];
        order.colors = [];
        order.dressColors = [];
        order.ruffleQty = multiStyleQ.ruffleQty;
        order.dressQty = multiStyleQ.dressQty;
        order.krajomQty = multiStyleQ.krajomQty;
        order.qty = multiStyleQ.totalQty;
      }
      if(order.krajomQty > 0 && !order.krajomNote) order.krajomNote = 'คละสีสวยๆ';
    } else if(_isKrajomQty && !_isDressQty && !_isRuffleQty){
      const _prevNonKrajomQ = ((order.codes && order.codes.length) || 0) + ((order.colors && order.colors.length) || 0) + ((order.dressColors && order.dressColors.length) || 0) + (order.ruffleQty || 0) + (order.dressQty || 0);
      const _keepNonKrajom = !_wasDoneQ && !isReplaceOrder(userText) && _prevNonKrajomQ > 0;
      order.krajomQty = _isAddQty ? ((order.krajomQty || 0) + qty) : qty;
      order.krajomNote = order.krajomNote || 'คละสีสวยๆ';
      if(_keepNonKrajom){
        order.qty = _prevNonKrajomQ + order.krajomQty;
      } else {
        if(!_isAddQty){ order.codes = []; order.colors = []; order.dressColors = []; order.ruffleQty = 0; order.dressQty = 0; }
        order.qty = _isAddQty ? ((order.qty || 0) + qty) : qty;
      }
    } else {
      if(_isDressQty) order.preferredType = 'ชุดเดรสคอกลมแขนสั้น';
      else if(_isRuffleQty) order.preferredType = 'ชุดนอนแขนระบาย';
      else if(!order.preferredType) order.preferredType = 'ชุดนอนแขนระบาย';
      const _prevQtyQ = order.qty || (order.codes && order.codes.length) || (order.colors && order.colors.length) || 0;
      const _prevKrajomOnly = !_wasDoneQ && !isReplaceOrder(userText) && (order.krajomQty || 0) > 0 && (_isDressQty || _isRuffleQty) && !(order.codes && order.codes.length);
      if(_isAddQty && _prevQtyQ > 0){
        if((order.ruffleQty || 0) > 0 || (order.dressQty || 0) > 0 || (order.krajomQty || 0) > 0){
          if(_isDressQty) order.dressQty = (order.dressQty || 0) + qty;
          else order.ruffleQty = (order.ruffleQty || 0) + qty;
        }
        order.qty = _prevQtyQ + qty;
      } else if(_prevKrajomOnly){
        if(_isDressQty) order.dressQty = (order.dressQty || 0) + qty;
        else order.ruffleQty = (order.ruffleQty || 0) + qty;
        order.qty = (order.krajomQty || 0) + (order.ruffleQty || 0) + (order.dressQty || 0);
      } else {
        order.qty = qty;
        order.ruffleQty = 0;
        order.dressQty = 0;
        order.krajomQty = 0;
        if(order.codes && order.codes.length && !isReplaceOrder(userText)) order.qty = order.codes.length;
      }
    }
    if(isCOD(userText)) order.payment = 'cod';
    else if(isTransfer(userText)) order.payment = 'transfer';
    if(await tryFinishOrderReplacement(senderId, state, userText, pageId, _prevSnapQty)) return;
    const _keepAddrQty = (_isAddQty || (!_wasDoneQ && isReplaceOrder(userText))) && order.phone && order.address && order.stage !== 'done';
    if(!_keepAddrQty){
      order.remote = false;
      order.remoteImagesSent = false;
    } else {
      order.remote = isRemote(order.address);
    }
    const calc = calcOrderTotal(order);
    order.total = calc.total;
    const _freeTxtQ = (order.qty >= 4 && !order.remote) ? 'ส่งฟรีจ้า' : 'จ้า';
    const prodQ = formatCodesByProduct(order.codes, order.colors, order);
    // ทักแชทครั้งแรกด้วยจำนวน เช่น "เอา 4 ตัว" / "รับ 4 ชุด" โดยยังไม่ได้ส่งรูปสินค้าให้ลูกค้าดู -> ส่งรูปแคตตาล็อก 77 รูปให้เลือกก่อน!
    const _isFirstTimeQtyWithoutCatalog = history.length === 0 && !order.catalogSent && !sentTags.has('welcome') && !order.phone && !order.address && (!order.codes || !order.codes.length) && (!order.colors || !order.colors.length);
    if(_isFirstTimeQtyWithoutCatalog){
      order.catalogSent = true;
      if(_isKrajomQty && !_isDressQty && !_isRuffleQty){
        if(BASE_URL){
          try{ await sendImage(senderId, BASE_URL + '/images/' + resolveLocalImageFile('krajom1')); await sleep(500); } catch(e){}
        }
        const sentKrajomParts = await sendOrderConfirmSequence(senderId, order);
        history.push({ role: 'user', text: userText }, { role: 'model', text: '[ทักแรกสั่งกระโจมอก - ส่งรูปกระโจมอก + เช็คออเดอร์ 2 ก้อน] ' + sentKrajomParts.join(' / ') });
        await saveState(senderId, state);
        return;
      }
      await sendWelcomeImagesOnly(senderId);
      await sleep(500);
      await sendText(senderId, MSG2);
      await sleep(500);
      const sentFirstQParts = await sendOrderConfirmSequence(senderId, order);
      history.push({ role: 'user', text: userText }, { role: 'model', text: '[ทักแรกสั่ง ' + order.qty + ' ชุด - ส่งรูปสินค้าทั้งหมด ' + IMAGE_ORDER.length + ' รูป + เช็คออเดอร์ 2 ก้อน] ' + sentFirstQParts.join(' / ') });
      await saveState(senderId, state);
      return;
    }
    const mentionedTotalQ = extractCustomerMentionedTotal(userText);
    const priceFixMsgQ = (mentionedTotalQ && mentionedTotalQ !== calc.total) ? (calc.total + '.-จ้า คุณพี่ ไม่ใช่ ' + mentionedTotalQ + '.-ค่า') : '';
    if(_keepAddrQty){
      const _remoteTxtQ = order.remote ? ' (รวมพื้นที่ห่างไกล +50.-)' : '';
      const replyPayQ = 'ได้เลยจ้า\n' + prodQ + ' รวม ' + order.qty + ' ชุด = ' + calc.total + '.-' + _freeTxtQ + _remoteTxtQ + '\n\nคุณพี่สะดวกปลายทางหรือโอนดีจ้ะ😘';
      order.stage = 'await_payment';
      history.push({ role: 'user', text: userText }, { role: 'model', text: priceFixMsgQ ? (priceFixMsgQ + ' / ' + replyPayQ) : replyPayQ });
      await saveState(senderId, state);
      if(priceFixMsgQ){
        await sendText(senderId, priceFixMsgQ);
        await sleep(450);
      }
      return await sendText(senderId, replyPayQ);
    }
    if(priceFixMsgQ){
      await sendText(senderId, priceFixMsgQ);
      await sleep(450);
    }
    const sentPartsQ = await sendOrderConfirmSequence(senderId, order);
    history.push({ role: 'user', text: userText }, { role: 'model', text: '[สรุปเช็คออเดอร์ 2 ก้อน] ' + (priceFixMsgQ ? (priceFixMsgQ + ' / ') : '') + sentPartsQ.join(' / ') });
    await saveState(senderId, state);
    return;
  }

  async function sendPendingFollowupAfterReply(){
    if(!PENDING_INTERRUPT_STAGES.includes(order.stage) || order.declined) return [];
    const follow = buildPendingStageFollowup(order);
    const list = Array.isArray(follow) ? follow.filter(Boolean) : (follow ? [follow] : []);
    const sent = [];
    for(let fi = 0; fi < list.length; fi++){
      await sleep(550);
      if(await sendTextDedup(list[fi])) sent.push(list[fi]);
    }
    return sent;
  }

  if(lower.includes('ราคา') && lower.includes('รวมส่ง')){
    const reply = 'ใช่จ้า';
    await sendTextDedup(reply);
    const fSent = await sendPendingFollowupAfterReply();
    history.push({ role: 'user', text: userText }, { role: 'model', text: [reply].concat(fSent).join(' / ') });
    await saveState(senderId, state);
    return;
  }

  // =========================================================================
  // 12) Fallback ส่งให้ Gemini AI ตอบ (หากตอบไม่ได้ -> ส่งแจ้งกลุ่ม LINE ทันที + ปิดซ้ำรีวิว 10 นาที)
  // =========================================================================
  if(isNeedsAdminDirect(userText)){
    console.log('[CANT-ANSWER-DIRECT] sender=' + senderId + ' text=' + userText.slice(0, 100).replace(/\n/g, ' '));
    order.skipReviewFollowup = true;
    order.stage = 'await_admin_reply';
    clearReadFollowup(senderId);
    await sendCanntAnswersToLineGroup(senderId, order, userText, pageId);
    history.push({ role: 'user', text: userText }, { role: 'model', text: '[AIตอบไม่ได้] ' + HOLDING_ADMIN_REPLY });
    await saveState(senderId, state);
    await sendText(senderId, HOLDING_ADMIN_REPLY);
    return;
  }
  const aiRes = await askAI(userText, history, order);
  const aiRaw = (aiRes && aiRes.text) ? String(aiRes.text) : '';
  const cantAnswer = !aiRes || !aiRes.ok || isAiCantAnswerReply(aiRaw);
  if(cantAnswer){
    console.log('[CANT-ANSWER-AI] sender=' + senderId + ' raw=' + aiRaw.slice(0, 80).replace(/\n/g, ' ') + ' q=' + userText.slice(0, 100).replace(/\n/g, ' '));
    order.skipReviewFollowup = true;
    clearReadFollowup(senderId);
    const aiCompFb = hasComplaintHint(userText) ? await classifyComplaintWithGemini(userText) : 'OTHER';
    if(aiCompFb === 'MISSING' || aiCompFb === 'WRONG_DEFECT'){
      order.isClaimCase = true;
      order.claimActiveAt = Date.now();
      order.stage = 'await_claim_evidence';
      const b3 = aiCompFb === 'MISSING' ? CLAIM_MISSING_BUBBLE_3 : CLAIM_DEFECT_BUBBLE_3;
      await sendCanntAnswersToLineGroup(senderId, order, userText, pageId);
      history.push({ role: 'user', text: userText }, { role: 'model', text: '[AIตอบไม่ได้/เคสเคลม] ' + CLAIM_APOLOGY_BUBBLE_1 + ' / ' + CLAIM_APOLOGY_BUBBLE_2 + ' / ' + b3 });
      await saveState(senderId, state);
      await sendText(senderId, CLAIM_APOLOGY_BUBBLE_1); await sleep(500);
      await sendText(senderId, CLAIM_APOLOGY_BUBBLE_2); await sleep(500);
      await sendText(senderId, b3);
      return;
    }
    order.stage = 'await_admin_reply';
    await sendCanntAnswersToLineGroup(senderId, order, userText, pageId);
    history.push({ role: 'user', text: userText }, { role: 'model', text: '[AIตอบไม่ได้] ' + HOLDING_ADMIN_REPLY });
    await saveState(senderId, state);
    await sendText(senderId, HOLDING_ADMIN_REPLY);
    return;
  }
  const rawAiParts = aiRaw.split('||').map(function(p){
    let cleanP = p.replace(/^\s*\[[^\]]{1,30}\]\s*/g, '').trim();
    if(order && order.remote){
      cleanP = cleanP.replace(/ส่งฟรี\s*\(([^)]*พื้นที่ห่างไกล[^)]*)\)/g, '($1 +50.-)').replace(/ส่งฟรี(?:จ้า|ค่า|ค่ะ|นะจ้ะ)?/g, '').replace(/[ \t]{2,}/g, ' ').trim();
    }
    return cleanP;
  }).filter(Boolean);
  const aiParts = [];
  for(const part of rawAiParts){
    const key = normalizeForDedup(part);
    if(!key || sentTextsInBatch.has(key)) continue;
    sentTextsInBatch.add(key);
    aiParts.push(part);
  }
  for(let k = 0; k < aiParts.length; k++){
    await sendText(senderId, aiParts[k]);
    if(k < aiParts.length - 1) await sleep(550);
  }
  const aiIsFarewell = isAiFarewellOrDeclineReply(aiParts.join(' '));
  if(aiIsFarewell){
    order.declined = true;
    if(PENDING_INTERRUPT_STAGES.includes(order.stage)) order.stage = 'idle';
    clearReadFollowup(senderId);
  }
  const skipFollowupForPromoAi = (order.lastTopic === 'old_promo_239' || order.lastTopic === 'old_promo_189') && order.stage === 'await_address';
  const fSentAi = (aiIsFarewell || skipFollowupForPromoAi) ? [] : await sendPendingFollowupAfterReply();
  const combinedAiModelLog = aiParts.concat(fSentAi).join(' / ');
  if(combinedAiModelLog){
    history.push({ role: 'user', text: userText }, { role: 'model', text: combinedAiModelLog });
    await saveState(senderId, state);
  }
}

const PORT = process.env.PORT || 10000;
app.listen(PORT, '0.0.0.0', function(){ console.log('Running on ' + PORT + ' BASE_URL=' + BASE_URL + ' hasToken=' + (!!PAGE_ACCESS_TOKEN) + ' hasCommentToken=' + (!!process.env.COMMENT_ACCESS_TOKEN) + ' hasGemini=' + (!!GEMINI_API_KEY) + ' hasDataset=' + (!!META_DATASET_ID) + ' hasLine=' + (!!LINE_CHANNEL_ACCESS_TOKEN) + ' hasLineSlip=' + (!!LINE_SLIP_CHANNEL_ACCESS_TOKEN) + ' hasLineTracking=' + (!!LINE_TRACKING_CHANNEL_ACCESS_TOKEN) + ' hasLineCanntAnswers=' + (!!LINE_CANNTANSWERS_CHANNEL_ACCESS_TOKEN)); console.log('Web check: ' + BASE_URL + '/  | JSON: ' + BASE_URL + '/check  | Status: ' + BASE_URL + '/status'); });
process.on('SIGTERM', function(){ flushStatsToRedis().finally(function(){ process.exit(0); }); });
process.on('SIGINT', function(){ flushStatsToRedis().finally(function(){ process.exit(0); }); });

// ===== เพิ่มจากตัว 494 (ไม่ลบของเก่าใน 690) =====
function displayCode(code){
  if(!code) return code;
  const s = String(code).trim().toUpperCase();
  if(s[0] === 'D') return '\u0E14' + s.slice(1);
  return s;
}

function displayCodes(codes){
  if(!codes || !codes.length) return '';
  return codes.map(displayCode).join(' + ');
}

function isCODChoice(lower){
  if(!lower) return false;
  if(lower.includes('ปลายทาง') || lower.includes('cod') || lower.includes('เก็บปลายทาง') || lower.includes('ปลานทาง') || lower.includes('ปลายทสง') || lower.includes('ปายทอง') || lower.includes('ปายทาง')) return true;
  const s = String(lower).trim();
  if(s === 'ปท' || s === 'ปท.' || s === 'ปทจ้า' || s === 'ปทครับ' || s === 'ปทค่ะ') return true;
  if(/[^\u0E00-\u0E7F]ปท[^\u0E00-\u0E7F]/.test(' ' + s + ' ')) return true;
  if(s.startsWith('ปท.') || s.startsWith('ปท ') || s.endsWith(' ปท') || s.endsWith(' ปท.')) return true;
  if(s.startsWith('ปทจ้า') || s.startsWith('ปทครับ') || s.startsWith('ปทค่ะ') || s.startsWith('เอาปท') || s.startsWith('เอา ปท')) return true;
  return false;
}
