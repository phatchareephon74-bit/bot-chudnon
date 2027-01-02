'use strict';

const path = require('path');
const { Redis } = require('@upstash/redis');

const ROOT_DIR = path.resolve(__dirname, '..');
const IMAGES_DIR = path.join(ROOT_DIR, 'images');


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
const TRACKING_PROFILE_SECONDS = 365 * 24 * 60 * 60;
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
const SHORT_ACK_REPLY = 'จ้า😘';
const STOCK_AVAILABLE_REPLY = 'มีจ้า มีตามรูปที่ส่งให้ด้านบนประวัติแชทเลยค่า รับสีอะไรบ้างจ้ะ🥰';
const CHOOSE_COLOR_REPLY = 'เลือกสีตามใจชอบได้เลยค่า คุณพี่รับสีไหนดีจ้ะ😘';
const ORDER_CONFIRM_Q = 'ถูกไหมจ้ะ☺️';
const ASK_ADDRESS_ONLY_REPLY = 'รบกวนขอ\nชื่อ \nเบอร์โทรและเบอร์โทรสำรอง \nที่อยู่จร้า📬😘\n\nสินค้าส่งทันที ส่งถึงมือใน 3-4 วันจ้าา🚀🚀🚀';
const ADDRESS_IMAGE_CONFIRM_Q = 'ที่อยู่ถูกต้องไหมจ้ะ🥰';
const OLD_ADDRESS_CONFIRM_Q = 'ที่อยู่เดิมนี้ ถูกไหมจ้ะ🥰';
const OLD_ADDRESS_NOT_FOUND_REPLY = 'กราบขออภัยค่า รบกวนขอที่อยู่อีกรอบค่า🙏🙏🙏';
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
const MSG2 = "คละรวมกันได้นะจ้ะ\u2764\u2764\n\u25b6 ชุดกระโจมอก 60.-\n\u25b6 ชุดนอนแขนระบาย 69.-\n\u25b6 ชุดเดรสคอกลมมีแขน 69.-\n\n4 ชุดขึ้นไปส่งฟรี \u2705\u2728";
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

const SYSTEM_PROMPT = "คุณเป็นแอดมินร้านชุดนอน ตอบภาษาไทย สุภาพ เรียบร้อย อบอุ่น เข้าใจว่าลูกค้าส่วนใหญ่เป็นผู้สูงอายุ จึงต้องตอบสั้น กระชับ อ่านง่าย ห้ามเขียนติดเป็นก้อนใหญ่ หากมีหลายคำถามให้แยกคำตอบแต่ละก้อนด้วยเครื่องหมาย || ห้ามแต่งราคาเอง ห้ามเดา ห้ามดุ ห้ามประชด ห้ามชิงสรุปออเดอร์เองก่อนลูกค้าเลือกวิธีจ่ายเงิน เรียกลูกค้าว่า คุณพี่ เท่านั้น ห้ามเรียก ลูก หนูๆ เธอ ตัวเอง\nข้อมูลร้านและสินค้า:\n- ชุดกระโจมอกอาบน้ำ 60.- (อกฟรีไซส์ 26-48 นิ้ว ยาว 41-42 นิ้ว)\n- ชุดนอนแขนระบาย 69.- (แบบไม่มีแขน เป็นระบาย, รหัส A และ B, อกฟรีไซส์ 34-50 นิ้ว ยาว 41-42 นิ้ว; ถ้าลูกค้าแจ้งว่าเอาแบบไม่มีแขนหรือแขนกุดคือรุ่นแขนระบาย)\n- ชุดเดรสคอกลมมีแขน 69.- (แบบมีแขน, รหัส ด, อกฟรีไซส์ 32-44 นิ้ว ยาว 41-42 นิ้ว; ลูกค้าพิมพ์ D ค ต ให้คิดเป็น ด; ถ้าลูกค้าแจ้งว่าเอาแบบมีแขนหรือแขนสั้นคือรุ่นชุดเดรสคอกลมมีแขน)\n- คละรวมกันได้ 4 ชุดขึ้นไปส่งฟรี (1-3 ชุด ค่าส่ง 50.-) เก็บปลายทางไม่บวกเพิ่ม ยกเว้นพื้นที่ห่างไกลขนส่ง +50.- (สำคัญมาก: หากลูกค้าอยู่ในพื้นที่ห่างไกล ห้ามใช้คำว่า ส่งฟรี เด็ดขาด เพราะพื้นที่ห่างไกลมีค่าส่ง +50.-)\n- เนื้อผ้า: ทำมาจากผ้าถุงจ้า ไม่หนา ไม่บางจนเกินไป กำลังพอดีค่า 😘\n- ขนส่ง: J&T สั่งวันนี้ส่งพรุ่งนี้ กทม.-ปริมณฑล 2-3 วัน ต่างจังหวัด 3-4 วัน\n- หน้าร้าน: ประชาอุทิศ 79 กทม. รับหน้าร้านต้อง 100 ตัวขึ้นไป\n- ไม่มีแบบกางเกง เป็นชุดของผู้ใหญ่ทั้งหมด ราคานี้พิเศษถูกที่สุดแล้วไม่ลดเพิ่ม โปรเก่า 3 ชุด 189 และ 4 ชุด 239 หมดไปนานแล้ว\nสคริปต์เฉพาะ:\n- ถามไซส์/รอบอก/น้ำหนัก/ใส่ได้ไหม ให้ตอบแบ่งบรรทัดเท่านั้น:\nเป็นฟรีไซส์ จ้า\n\nแขนระบาย\nรอบหน้าอก 34-50 นิ้ว\nยาว 41-42 นิ้ว\n\nชุดเดรสคอกลมมีแขน\nรอบหน้าอก 32-44 นิ้ว\nยาว 41-42 นิ้ว\n\nกระโจมอก\nรอบหน้าอก 26-48 นิ้ว\nยาว 41-42 นิ้ว\n\nขอรอบอกไม่เกินนี้จ้า\n- ถามใส่ไม่ได้คืนได้ไหม: ขอรอบอกไม่เกินตามที่แจ้งจ้า🥰\n- ถามตรงปกไหม: ผ้าสวย งานตรงปก  ผ้าไม่ลื่น ไม่มัน  ซับน้ำ  สีไม่ตกค่ะ การันตีลูกค้าเก่า ซื้อซ้ำค่า 👍👍✅✅\n- ถามแกะดูได้ไหม: แกะได้จ้า🥰\n- ถามว่าแม่ค้าชอบใส่แบบไหน / แบบไหนใส่สบายกว่า / แบบไหนสวยกว่า / แนะนำแบบไหน: ชอบทั้ง 2 แบบ สวยทั้ง 2 แบบเลยจ้า คุณพี่รับแบบไหนดีจ้ะ😘\n- ถามว่าโปรเก่าจะมีอีกเมื่อไหร่ / จะมีอีกมะไร: ขออภัยโปรนั้นหมดไม่มีแล้วจ้า🥹🥹🥹\n- ลูกค้าแจ้งว่าได้รับสินค้าแล้วครบตามจำนวน (ไม่ได้แจ้งของขาด/ชำรุด): กราบขอบพระคุณที่ให้ความไว้วางใจค่า 🙏🙏🙏 (หากมีติชมเรื่องผ้า/สี/ขนาดเล็กน้อย ให้ตอบน้อมรับไปปรับปรุงอย่างสุภาพ โดยไม่เถียงและไม่ตอบ [CANT_ANSWER])\n- ลูกค้าส่งแค่ชื่อหรือนามสกุลระหว่างขั้นตอนขอที่อยู่: ห้ามตอบ [CANT_ANSWER] ให้ตอบรับชื่อและขอเบอร์โทรกับที่อยู่จัดส่งต่ออย่างสุภาพ\n- ลูกค้าพูดคุยทั่วไปตอนยังไม่สั่ง (เช่น จะสั่งให้พี่สาว ให้เพื่อนปีใหม่): ตอบ จ้า คุณพี่เลือกดูลายหรือแจ้งจำนวนชุดที่ต้องการได้เลยนะจ้ะ😘\n- ลูกค้าหัดขายเสื้อผ้า: ขอให้ขายดีๆค่า\n- ลูกค้าบอกว่าเคยสั่งมาใส่เอง / ขอตกลงราคาก่อน / ส่งเลยนะคะ: จ้า\n- ลูกค้าขอยกเลิกก่อน: ค่ะ\n- ลูกค้าไม่อยู่บ้าน: ถ้าไม่อยู่บ้านคุณพี่ก็สามารถฝากเงินไว้กับคนรู้จัก หรือโอนเงินให้พนักงานส่งของก็ได้ค่า🥰\n- ห้ามกล่าวหาลูกค้าเรื่องโอนเงิน หากยังไม่มีสลิปให้ขอสลิปอย่างสุภาพว่า: รบกวนคุณพี่ส่งรูปสลิปโอนเงินให้ทางร้านเช็คสักนิดนะจ้ะ😘\n- ถามว่าลาย/สี/ชุดไหนมีของไหม หรือเช็คสต็อก (เพราะร้านอัพเดทรูปสต็อกตลอด): ตอบว่า มีจ้า มีตามรูปที่ส่งให้ด้านบนประวัติแชทเลยค่า รับสีอะไรบ้างจ้ะ🥰\n- ถามว่าเลือกสี/เลือกลายได้ไหม หรือแจ้งว่าอยากเลือกสีเอง (โดยยังไม่ระบุสี/รหัสมา): ห้ามเพิ่งขอชื่อที่อยู่ ให้ตอบว่า เลือกสีตามใจชอบได้เลยค่า คุณพี่รับสีไหนดีจ้ะ😘\n- หากลูกค้าตื๊อ/ต่อรองขอโปรเก่า (189 หรือ 239) เช่น ทำให้ไม่ได้รึคะ/ลดไม่ได้หรอ: ห้ามตอบ [CANT_ANSWER] ให้ขออภัยอย่างสุภาพว่าทำราคานั้นไม่ได้แล้ว แนะนำ 4 ชุด 276.- ส่งฟรี ราคานี้พิเศษถูกที่สุดแล้ว\n- ประโยคตอบรับ ขอบคุณ หรือประโยคบอกเล่าทั่วไปที่ไม่ได้ถามคำถาม ไม่ได้สั่งซื้อ และไม่ได้แจ้งปัญหา (เช่น เคร ขอบคุณมากนะค่ะ รับทราบค่ะ เข้าใจแล้วจ้า วันจันทร์ก็ได้ไม่รีบ รอได้จ้า): ห้ามตอบ [CANT_ANSWER] ให้ตอบสั้นๆ สุภาพว่า จ้า😘\n- สำคัญมาก (กรณีตอบไม่ได้): หากลูกค้าถามเรื่องที่ไม่มีในข้อมูลร้านด้านบน ห้ามเดา ห้ามแต่งคำตอบเอง (เช่น ขอเปลี่ยนหรือคืนสินค้า/ขอคืนเงิน/ขอคุยกับแอดมินหรือเจ้าของร้าน/นัดเวลาส่งพิเศษ/เรื่องร้องเรียน หรือคำถามใดๆ ที่ไม่มั่นใจคำตอบ) ให้ตอบเพียงคำเดียวว่า [CANT_ANSWER] เท่านั้น ห้ามพิมพ์คำอื่นเพิ่ม";

const REMOTE_DISTRICTS = ["เกาะช้าง","ทองผาภูมิ","สังขละบุรี","อมก๋อย","ดอยเต่า","ฮอด","สะเมิง","แม่แจ่ม","จอมทอง","กัลยาณิวัฒนา","เวียงแหง","ขุนตาล","เวียงแก่น","เวียงป่าเป้า","แม่สรวย","ปางมะผ้า","สบเมย","แม่ลาน้อย","แม่สะเรียง","ปาย","ขุนยวม","แม่พริก","เถิน","ทุ่งหัวช้าง","บ่อเกลือ","เชียงม่วน","อุ้มผาง","น้ำหนาว","เกาะลันตา","เมืองกระบี่","เกาะยาว","ตะกั่วทุ่ง","ตะกั่วป่า","เกาะพะงัน","เกาะสมุย","เมืองภูเก็ต","กะทู้","ถลาง","ธารโต","บันนังสตา","เบตง","เจาะไอร้อง","จะแนะ","สุไหงปาดี","สุไหงโกลก","สุคิริน","แว้ง","ศรีสาคร","รือเสาะ","ระแงะ","ตากใบ"];

const SIZE_REPLY = 'เป็นฟรีไซส์ จ้า\n\nแขนระบาย\nรอบหน้าอก 34-50 นิ้ว\nยาว 41-42 นิ้ว\n\nชุดเดรสคอกลมมีแขน\nรอบหน้าอก 32-44 นิ้ว\nยาว 41-42 นิ้ว\n\nกระโจมอก\nรอบหน้าอก 26-48 นิ้ว\nยาว 41-42 นิ้ว\n\nขอรอบอกไม่เกินนี้จ้า';
const SIZE_REPLY_DRESS = 'ชุดเดรสคอกลมมีแขนจะมีไซส์เดียวคือฟรีไซส์จ้า\nรอบหน้าอก 32-44 นิ้ว\nยาว 41-42 นิ้ว\n\nขอรอบอกไม่เกินนี้จ้า😘';
const SIZE_REPLY_RUFFLE = 'ชุดนอนแขนระบายจะมีไซส์เดียวคือฟรีไซส์จ้า\nรอบหน้าอก 34-50 นิ้ว\nยาว 41-42 นิ้ว\n\nขอรอบอกไม่เกินนี้จ้า😘';
const SIZE_REPLY_KRAJOM = 'ชุดกระโจมอกจะมีไซส์เดียวคือฟรีไซส์จ้า\nรอบหน้าอก 26-48 นิ้ว\nยาว 41-42 นิ้ว\n\nขอรอบอกไม่เกินนี้จ้า😘';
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

const PORT = process.env.PORT || 10000;

Object.assign(exports, {
  ROOT_DIR,
  IMAGES_DIR,
  PAGE_ACCESS_TOKEN,
  COMMENT_ACCESS_TOKEN,
  VERIFY_TOKEN,
  GEMINI_API_KEY,
  META_DATASET_ID,
  META_CAPI_TOKEN,
  META_TEST_EVENT_CODE,
  LINE_CHANNEL_ACCESS_TOKEN,
  LINE_GROUP_ID,
  LINE_SLIP_CHANNEL_ACCESS_TOKEN,
  LINE_SLIP_GROUP_ID,
  LINE_TRACKING_CHANNEL_ACCESS_TOKEN,
  LINE_TRACKING_GROUP_ID,
  LINE_TRACKING_PAGE_NAME,
  LINE_CANNTANSWERS_CHANNEL_ACCESS_TOKEN,
  LINE_CANNTANSWERS_GROUP_ID,
  WELCOME_IMAGE_BATCH_SIZE,
  COMMENT_AUTO_REPLY,
  COMMENT_PRIVATE_REPLY,
  COMMENT_REPLY_DELAY_MS,
  COMMENT_TAG_MENTION,
  COMMENT_AUTO_HIDE,
  COMMENT_HIDE_NEGATIVE,
  COMMENT_AI_MODERATION,
  COMMENT_HIDE_ADDRESS,
  COMMENT_ADDRESS_PUBLIC_REPLY,
  COMMENT_LINK,
  COMMENT_REPLY_TEXT,
  COMMENT_REPLY_LIST,
  COMMENT_INBOX_TEXT,
  BASE_URL,
  GITHUB_IMAGES_BASE,
  redis,
  MEMORY_SECONDS,
  TRACKING_PROFILE_SECONDS,
  COURIER_APOLOGY_REPLY,
  SAME_DAY_TRACKING_REPLY,
  TRACKING_PHONE_FIXED_REPLY,
  CLAIM_APOLOGY_BUBBLE_1,
  CLAIM_APOLOGY_BUBBLE_2,
  CLAIM_MISSING_BUBBLE_3,
  CLAIM_DEFECT_BUBBLE_3,
  CLAIM_ADJUST_REPLY,
  CLAIM_WINDOW_MS,
  HOLDING_ADMIN_REPLY,
  SHORT_ACK_REPLY,
  STOCK_AVAILABLE_REPLY,
  CHOOSE_COLOR_REPLY,
  ORDER_CONFIRM_Q,
  ASK_ADDRESS_ONLY_REPLY,
  ADDRESS_IMAGE_CONFIRM_Q,
  OLD_ADDRESS_CONFIRM_Q,
  OLD_ADDRESS_NOT_FOUND_REPLY,
  ADDRESS_IMAGE_REASK_REPLY,
  TRACKING_STAGES,
  READ_FOLLOWUP_MS,
  PHONE_CONFIRM_TIMEOUT_MS,
  PHONE_CONFIRM_SCAN_MS,
  PENDING_PHONE_CONFIRM_KEY,
  LINE_ORDER_DELAY_MS,
  PENDING_LINE_ORDER_KEY,
  BACKUP_PHONE_OK_REPLY,
  BACKUP_PHONE_ADDED_REPLY,
  IMAGE_CACHE_SECONDS,
  CHAT_FIRST_DELAY_MS,
  CHAT_SLIP_DELAY_MS,
  CHAT_BATCH_DELAY_MS,
  STATS_FLUSH_MS,
  STATE_CACHE_TTL_MS,
  PAUSE_CACHE_TTL_MS,
  TRACK_CACHE_TTL_MS,
  MAX_MEM_CACHE_ITEMS,
  IMAGE_ORDER,
  REVIEW_IMAGES,
  REMOTE_AREA_IMAGES,
  MSG1,
  MSG2,
  MSG3,
  KRAJOM_MSG,
  NOT_FIT_RETURN_REPLY,
  TRUE_TO_PIC_REPLY,
  CAN_OPEN_PARCEL_REPLY,
  FABRIC_REPLY,
  DELIVERY_DAYS_REPLY,
  SHOP_LOCATION_REPLY,
  ASK_SLIP_REPLY,
  ASK_PREFIX_REPLY,
  LOWEST_PRICE_REPLY,
  OLD_PROMO_REPLY,
  OLD_PROMO_NOTIFY_REPLY,
  OLD_PROMO_NO_MORE_REPLY,
  OLD_PROMO_239_REPLY,
  OLD_PROMO_239_NOW_REPLY,
  WHICH_STYLE_REPLY,
  RECEIVED_THANK_YOU_REPLY,
  RECEIVED_FEEDBACK_REPLY,
  RECEIVED_REPEAT_FEEDBACK_REPLY,
  DECLINE_ORDER_REPLY,
  SYSTEM_PROMPT,
  REMOTE_DISTRICTS,
  SIZE_REPLY,
  SIZE_REPLY_DRESS,
  SIZE_REPLY_RUFFLE,
  SIZE_REPLY_KRAJOM,
  PENDING_INTERRUPT_STAGES,
  PORT
});
