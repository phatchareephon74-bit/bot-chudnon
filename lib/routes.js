'use strict';

const cfg = require('./config');
const rt = require('./runtime');
const lineMod = require('./line');
const commentsMod = require('./comments');
const chatFlowMod = require('./chatFlow');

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
        await lineMod.saveLineCanntAnswersGroupId(gid);
        const nowStr = new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' });
        rt.LAST_LINE_CANNTANSWERS = {
          time: nowStr,
          status: 'ตรวจพบกลุ่ม LINE แจ้งตอบไม่ได้แล้ว ✅ (พร้อมส่งแจ้งเตือน)',
          groupId: lineMod.sanitizeLineTargetId(cfg.LINE_CANNTANSWERS_GROUP_ID) || gid,
          detail: 'event=' + (ev.type || 'unknown')
        };
      }
    }
  } catch(e){ console.log('line-canntanswers-webhook error', e.message); }
}

function registerRoutes(app){
  app.get('/', function(req,res){
    const upMin = Math.floor((Date.now() - rt.STARTED_MS) / 60000);
    const activeLineGroup = lineMod.sanitizeLineTargetId(cfg.LINE_GROUP_ID) || lineMod.sanitizeLineTargetId(rt.AUTO_LINE_GROUP_ID) || '';
    const activeLineSlipGroup = lineMod.sanitizeLineTargetId(cfg.LINE_SLIP_GROUP_ID) || lineMod.sanitizeLineTargetId(rt.AUTO_LINE_SLIP_GROUP_ID) || '';
    const activeLineTrackingGroup = lineMod.sanitizeLineTargetId(cfg.LINE_TRACKING_GROUP_ID) || lineMod.sanitizeLineTargetId(rt.AUTO_LINE_TRACKING_GROUP_ID) || '';
    const activeLineCanntAnswersGroup = lineMod.sanitizeLineTargetId(cfg.LINE_CANNTANSWERS_GROUP_ID) || lineMod.sanitizeLineTargetId(rt.AUTO_LINE_CANNTANSWERS_GROUP_ID) || '';
    const html = '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Bot Check — อารมณ์ดี Shop</title><style>body{font-family:sans-serif;max-width:640px;margin:24px auto;padding:0 16px;line-height:1.7}code{background:#f1f1f1;padding:2px 6px;border-radius:6px;word-break:break-all}.ok{color:#16a34a}.bad{color:#dc2626}.box{border:1px solid #ddd;border-radius:12px;padding:14px;margin:12px 0}h1{font-size:22px}</style></head><body>'
      + '<h1>Bot Check — อารมณ์ดี Shop ✅</h1>'
      + '<div class="box"><b>Status:</b> <span class="ok">Bot is running (เพจจริง)</span><br><b>Page Name:</b> ' + rt.escHtml(cfg.LINE_TRACKING_PAGE_NAME) + '<br><b>Started:</b> ' + rt.escHtml(rt.STARTED_AT) + ' (Bangkok)<br><b>Uptime:</b> ' + upMin + ' นาที<br><b>BASE_URL:</b> <code>' + rt.escHtml(cfg.BASE_URL) + '</code><br><b>GITHUB_IMAGES_BASE:</b> <code>' + rt.escHtml(cfg.GITHUB_IMAGES_BASE) + '</code><br><b>COMMENT_LINK:</b> <code>' + rt.escHtml(cfg.COMMENT_LINK) + '</code></div>'
      + '<div class="box"><b>Page ID ล่าสุด:</b> <code>' + rt.escHtml(rt.LAST_EVENT.pageId || 'ยังไม่มีข้อความเข้า') + '</code><br><b>Sender ID ล่าสุด:</b> <code>' + rt.escHtml(rt.LAST_EVENT.senderId || 'ยังไม่มีข้อความเข้า') + '</code><br><b>ข้อความล่าสุด:</b> ' + rt.escHtml(rt.LAST_EVENT.text) + '<br><b>เวลา:</b> ' + rt.escHtml(rt.LAST_EVENT.time) + '<br><b>ข้อความทั้งหมด:</b> ' + rt.LAST_EVENT.count + ' ข้อความ</div>'
      + '<div class="box"><b>สถานะการส่งรูป (Images):</b><br><b>รูปต้อนรับทั้งหมด:</b> ' + cfg.IMAGE_ORDER.length + ' รูป (ส่งทีละ ' + cfg.WELCOME_IMAGE_BATCH_SIZE + ' รูป | รูปอื่นส่งทีละ 1 รูป)<br><b>สถานะล่าสุด:</b> ' + rt.escHtml(rt.LAST_IMAGE.status) + ' (' + rt.escHtml(rt.LAST_IMAGE.time) + ')<br><b>ไฟล์ล่าสุด:</b> <code>' + rt.escHtml(rt.LAST_IMAGE.file) + '</code> &nbsp;|&nbsp; <b>วิธีส่ง:</b> <code>' + rt.escHtml(rt.LAST_IMAGE.method) + '</code><br><b>รายละเอียด:</b> <code>' + rt.escHtml(rt.LAST_IMAGE.detail) + '</code><br><b>ส่งรูปสะสม:</b> ' + (rt.STATS.sentImages || 0) + ' รูป</div>'
      + '<div class="box"><b>สรุปออเดอร์เข้ากลุ่ม LINE:</b><br><b>LINE Webhook URL:</b> <code>' + rt.escHtml(cfg.BASE_URL + '/line-webhook') + '</code><br><b>Group ID ที่ใช้งานอยู่:</b> <code>' + rt.escHtml(activeLineGroup || 'ยังไม่มี (เชิญบอทเข้ากลุ่ม LINE แล้วพิมพ์ทัก 1 ครั้ง)') + '</code><br><b>ชะลอก่อนลงกลุ่ม:</b> ' + (cfg.LINE_ORDER_DELAY_MS >= 60000 ? (Math.round(cfg.LINE_ORDER_DELAY_MS / 60000) + ' นาที') : ((cfg.LINE_ORDER_DELAY_MS / 1000) + ' วินาที')) + ' &nbsp;|&nbsp; <b>คิวรอลงกลุ่มตอนนี้:</b> ' + rt.PENDING_LINE_ORDERS.size + ' ออเดอร์<br><b>สถานะล่าสุด:</b> ' + rt.escHtml(rt.LAST_LINE.status) + ' (' + rt.escHtml(rt.LAST_LINE.time) + ')<br><b>รายละเอียด:</b> <code>' + rt.escHtml(rt.LAST_LINE.detail) + '</code><br><b>ส่งเข้ากลุ่มสะสม:</b> ' + (rt.STATS.lineSent || 0) + ' ออเดอร์</div>'
      + '<div class="box"><b>ส่งสลิปโอนเงินเข้ากลุ่ม LINE (โทนี่ ส่งสลิป):</b><br><b>LINE Slip Webhook URL:</b> <code>' + rt.escHtml(cfg.BASE_URL + '/line-slip-webhook') + '</code><br><b>Slip Group ID ที่ใช้งานอยู่:</b> <code>' + rt.escHtml(activeLineSlipGroup || 'ยังไม่มี (เชิญบอทเข้ากลุ่มสลิปแล้วพิมพ์ทัก 1 ครั้ง หรือใส่ LINE_SLIP_GROUP_ID)') + '</code><br><b>สถานะล่าสุด:</b> ' + rt.escHtml(rt.LAST_LINE_SLIP.status) + ' (' + rt.escHtml(rt.LAST_LINE_SLIP.time) + ')<br><b>รายละเอียด:</b> <code>' + rt.escHtml(rt.LAST_LINE_SLIP.detail) + '</code><br><b>ส่งสลิปสะสม:</b> ' + (rt.STATS.lineSlipSent || 0) + ' สลิป</div>'
      + '<div class="box"><b>แจ้งตามของเข้ากลุ่ม LINE (บี้ ตามของ):</b><br><b>LINE Tracking Webhook URL:</b> <code>' + rt.escHtml(cfg.BASE_URL + '/line-tracking-webhook') + '</code><br><b>Tracking Group ID ที่ใช้งานอยู่:</b> <code>' + rt.escHtml(activeLineTrackingGroup || 'ยังไม่มี (เชิญบอท บี้ ตามของ เข้ากลุ่มแล้วพิมพ์ทัก 1 ครั้ง หรือใส่ LINE_TRACKING_GROUP_ID)') + '</code><br><b>สถานะล่าสุด:</b> ' + rt.escHtml(rt.LAST_LINE_TRACKING.status) + ' (' + rt.escHtml(rt.LAST_LINE_TRACKING.time) + ')<br><b>รายละเอียด:</b> <code>' + rt.escHtml(rt.LAST_LINE_TRACKING.detail) + '</code><br><b>ส่งแจ้งตามของสะสม:</b> ' + (rt.STATS.lineTrackingSent || 0) + ' ครั้ง</div>'
      + '<div class="box"><b>แจ้งคำถามที่ AI ตอบไม่ได้เข้ากลุ่ม LINE:</b><br><b>LINE CanntAnswers Webhook URL:</b> <code>' + rt.escHtml(cfg.BASE_URL + '/line-canntanswers-webhook') + '</code><br><b>CanntAnswers Group ID ที่ใช้งานอยู่:</b> <code>' + rt.escHtml(activeLineCanntAnswersGroup || 'ยังไม่มี (เชิญบอทเข้ากลุ่มแล้วพิมพ์ทัก 1 ครั้ง หรือใส่ LINE_CANNTANSWERS_GROUP_ID)') + '</code><br><b>สถานะล่าสุด:</b> ' + rt.escHtml(rt.LAST_LINE_CANNTANSWERS.status) + ' (' + rt.escHtml(rt.LAST_LINE_CANNTANSWERS.time) + ')<br><b>รายละเอียด:</b> <code>' + rt.escHtml(rt.LAST_LINE_CANNTANSWERS.detail) + '</code><br><b>ส่งแจ้งตอบไม่ได้สะสม:</b> ' + (rt.STATS.lineCanntAnswersSent || 0) + ' ครั้ง</div>'
      + '<div class="box"><b>ดึงเม้นใต้โพสต์ (Feed):</b><br><b>ตอบใต้เม้น (4 ก้อน):</b> ' + (cfg.COMMENT_AUTO_REPLY ? '<span class="ok">✅ เปิด</span>' : '<span>ปิด</span>') + ' &nbsp;|&nbsp; <b>ดึงเข้าแชท (Inbox):</b> ' + (cfg.COMMENT_PRIVATE_REPLY ? '<span class="ok">✅ เปิด</span>' : '<span>ปิด</span>') + ' &nbsp;|&nbsp; <b>ซ่อนเม้นทั้งหมด:</b> ' + (cfg.COMMENT_AUTO_HIDE ? '<span class="ok">✅ เปิด</span>' : '<span>ปิด</span>') + '<br><b>ซ่อนเม้นแง่ลบอัตโนมัติ:</b> ' + (cfg.COMMENT_HIDE_NEGATIVE ? '<span class="ok">✅ เปิด</span>' : '<span>ปิด</span>') + ' &nbsp;|&nbsp; <b>ซ่อน+Copy ที่อยู่เข้าแชท:</b> ' + (cfg.COMMENT_HIDE_ADDRESS ? '<span class="ok">✅ เปิด</span>' : '<span>ปิด</span>') + '<br><b>สัญญาณ feed ล่าสุด:</b> <code>' + rt.escHtml(rt.LAST_FEED_RAW.detail) + '</code> (' + rt.escHtml(rt.LAST_FEED_RAW.time) + ')<br><b>เม้นล่าสุด:</b> ' + rt.escHtml(rt.LAST_COMMENT.fromName) + ': ' + rt.escHtml(rt.LAST_COMMENT.text) + ' (' + rt.escHtml(rt.LAST_COMMENT.time) + ')<br><b>ผลดึงเข้าแชท:</b> ' + rt.escHtml(rt.LAST_COMMENT.inboxStatus) + '<br><b>ผลตอบใต้เม้น:</b> ' + rt.escHtml(rt.LAST_COMMENT.replyStatus) + '<br><b>สะสม:</b> ตอบใต้เม้น ' + (rt.STATS.commentReplied || 0) + ' ครั้ง | ดึงเข้าแชท ' + (rt.STATS.commentPrivateSent || 0) + ' ครั้ง | ซ่อนเม้น ' + (rt.STATS.commentHidden || 0) + ' ครั้ง | Copy ที่อยู่ ' + (rt.STATS.commentAddressCopied || 0) + ' ครั้ง</div>'
      + '<div class="box"><b>รอรวมแชทก่อนตอบ (Batching):</b><br><b>ทักแรก/ขอดูรูป:</b> ' + (cfg.CHAT_FIRST_DELAY_MS === 0 ? '0 วินาที (ตอบทันที)' : ((cfg.CHAT_FIRST_DELAY_MS / 1000) + ' วินาที')) + ' &nbsp;|&nbsp; <b>สลิป:</b> ' + (cfg.CHAT_SLIP_DELAY_MS / 1000) + ' วินาที &nbsp;|&nbsp; <b>ระหว่างคุย:</b> ' + (cfg.CHAT_BATCH_DELAY_MS / 1000) + ' วินาที &nbsp;|&nbsp; <b>คิวรอตอบตอนนี้:</b> ' + rt.chatBatchTimers.size + ' แชท</div>'
      + '<div class="box"><b>เช็คเบอร์ไม่ตอบรับ (สรุปงานอัตโนมัติ):</b><br><b>ตั้งเวลารอ:</b> ' + (cfg.PHONE_CONFIRM_TIMEOUT_MS >= 3600000 ? ((cfg.PHONE_CONFIRM_TIMEOUT_MS / 3600000).toFixed(2) + ' ชม.') : ((cfg.PHONE_CONFIRM_TIMEOUT_MS / 60000) + ' นาที (โหมดเทส)')) + ' &nbsp;|&nbsp; <b>คิวรอสรุปงานตอนนี้:</b> ' + rt.PHONE_CONFIRM_DEADLINES.size + ' แชท</div>'
      + '<div class="box"><b>ปิด/เปิดบอท (stop / on) &amp; อ่านไม่ตอบ 10 นาที:</b><br><b>คำสั่งปิด/เปิดล่าสุด:</b> ' + rt.escHtml(rt.LAST_CONTROL.action) + ' (ลูกค้า: <code>' + rt.escHtml(rt.LAST_CONTROL.customerId) + '</code> | ' + rt.escHtml(rt.LAST_CONTROL.time) + ')<br><b>คิวรอนับ 10 นาทีตอนนี้:</b> ' + rt.readFollowupTimers.size + ' แชท<br><b>ส่งรีวิวซ้ำล่าสุด:</b> ' + rt.escHtml(rt.LAST_FOLLOWUP.status) + ' (ลูกค้า: <code>' + rt.escHtml(rt.LAST_FOLLOWUP.customerId) + '</code> | ' + rt.escHtml(rt.LAST_FOLLOWUP.time) + ')<br><b>ส่งรีวิวซ้ำสะสม:</b> ' + (rt.STATS.followupSent || 0) + ' ครั้ง</div>'
      + '<div class="box"><b>Meta CAPI (ส่งยอดซื้อเข้าแอด):</b><br><b>สถานะล่าสุด:</b> ' + rt.escHtml(rt.LAST_CAPI.status) + '<br><b>ยอดล่าสุด:</b> ' + rt.escHtml(rt.LAST_CAPI.value) + ' บาท<br><b>เวลา:</b> ' + rt.escHtml(rt.LAST_CAPI.time) + '<br><b>รายละเอียด:</b> <code>' + rt.escHtml(rt.LAST_CAPI.detail) + '</code><br><b>ส่งยอดซื้อสะสม:</b> ' + (rt.STATS.capiSent || 0) + ' ออเดอร์</div>'
      + '<div class="box"><b>Env check (โชว์แค่มี/ไม่มี ไม่โชว์ค่า):</b><br>PAGE_ACCESS_TOKEN: ' + (cfg.PAGE_ACCESS_TOKEN ? '<span class="ok">✅ มี</span>' : '<span class="bad">❌ ไม่มี</span>') + '<br>COMMENT_ACCESS_TOKEN: ' + (process.env.COMMENT_ACCESS_TOKEN ? '<span class="ok">✅ มี (แยกจากแชทแล้ว)</span>' : '<span class="bad">❌ ยังไม่ได้ใส่ (ใช้ตัวเดียวกับ PAGE_ACCESS_TOKEN)</span>') + '<br>VERIFY_TOKEN: ' + (cfg.VERIFY_TOKEN ? '<span class="ok">✅ มี</span>' : '<span class="bad">❌ ไม่มี</span>') + '<br>UPSTASH_REDIS_REST_URL: ' + (process.env.UPSTASH_REDIS_REST_URL ? '<span class="ok">✅ มี</span>' : '<span class="bad">❌ ไม่มี</span>') + '<br>UPSTASH_REDIS_REST_TOKEN: ' + (process.env.UPSTASH_REDIS_REST_TOKEN ? '<span class="ok">✅ มี</span>' : '<span class="bad">❌ ไม่มี</span>') + '<br>GEMINI_API_KEY: ' + (cfg.GEMINI_API_KEY ? '<span class="ok">✅ มี</span>' : '<span class="bad">❌ ไม่มี</span>') + '<br>LINE_CHANNEL_ACCESS_TOKEN: ' + (cfg.LINE_CHANNEL_ACCESS_TOKEN ? '<span class="ok">✅ มี</span>' : '<span class="bad">❌ ยังไม่ได้ใส่</span>') + '<br>LINE_GROUP_ID: ' + (activeLineGroup ? '<span class="ok">✅ มี</span>' : '<span class="bad">❌ ยังไม่ได้ใส่ (หรือรอรับอัตโนมัติจากกลุ่ม)</span>') + '<br>LINE_SLIP_CHANNEL_ACCESS_TOKEN: ' + (cfg.LINE_SLIP_CHANNEL_ACCESS_TOKEN ? '<span class="ok">✅ มี</span>' : '<span class="bad">❌ ยังไม่ได้ใส่</span>') + '<br>LINE_SLIP_GROUP_ID: ' + (activeLineSlipGroup ? '<span class="ok">✅ มี</span>' : (cfg.LINE_SLIP_GROUP_ID ? '<span class="bad">❌ รูปแบบไม่ถูกต้อง (ต้องขึ้นต้นด้วย C ยาว 33 ตัว)</span>' : '<span class="bad">❌ ยังไม่ได้ใส่ (หรือรอรับอัตโนมัติจากกลุ่ม)</span>')) + '<br>LINE_TRACKING_CHANNEL_ACCESS_TOKEN: ' + (cfg.LINE_TRACKING_CHANNEL_ACCESS_TOKEN ? '<span class="ok">✅ มี</span>' : '<span class="bad">❌ ยังไม่ได้ใส่</span>') + '<br>LINE_TRACKING_GROUP_ID: ' + (activeLineTrackingGroup ? '<span class="ok">✅ มี</span>' : (cfg.LINE_TRACKING_GROUP_ID ? '<span class="bad">❌ รูปแบบไม่ถูกต้อง (ต้องขึ้นต้นด้วย C ยาว 33 ตัว)</span>' : '<span class="bad">❌ ยังไม่ได้ใส่ (หรือรอรับอัตโนมัติจากกลุ่ม)</span>')) + '<br>LINE_CANNTANSWERS_CHANNEL_ACCESS_TOKEN: ' + (cfg.LINE_CANNTANSWERS_CHANNEL_ACCESS_TOKEN ? '<span class="ok">✅ มี</span>' : '<span class="bad">❌ ยังไม่ได้ใส่</span>') + '<br>LINE_CANNTANSWERS_GROUP_ID: ' + (activeLineCanntAnswersGroup ? '<span class="ok">✅ มี</span>' : (cfg.LINE_CANNTANSWERS_GROUP_ID ? '<span class="bad">❌ รูปแบบไม่ถูกต้อง (ต้องขึ้นต้นด้วย C ยาว 33 ตัว)</span>' : '<span class="bad">❌ ยังไม่ได้ใส่ (หรือรอรับอัตโนมัติจากกลุ่ม)</span>')) + '<br>META_DATASET_ID: ' + (cfg.META_DATASET_ID ? '<span class="ok">✅ มี</span>' : '<span class="bad">❌ ยังไม่ได้ใส่</span>') + '<br>META_TEST_EVENT_CODE: ' + (cfg.META_TEST_EVENT_CODE ? '<span class="ok">✅ เปิดโหมดเทสต์อยู่</span>' : '<span>ปิด (โหมดใช้งานจริง)</span>') + '</div>'
      + '<div class="box"><b>โหมดประหยัด Upstash Redis &amp; RAM:</b> <span class="ok">✅ เปิดใช้งาน</span><br><b>บันทึกสถิติลง Redis:</b> รวมยอดทุก ' + (cfg.STATS_FLUSH_MS / 1000) + ' วินาที (ไม่เขียนทุกรูป)<br><b>คิวรวมแชท 30 วิ:</b> เก็บใน RAM (0 คำสั่ง Redis)<br><b>แคชใน RAM ตอนนี้:</b> แชท ' + rt.STATE_MEM_CACHE.size + ' | พักบอท ' + rt.PAUSE_MEM_CACHE.size + ' | โปรไฟล์ตามของ ' + rt.TRACK_PROFILE_CACHE.size + ' | รูปแคตตาล็อก ' + rt.IMAGE_ATT_MEM_CACHE.size + '</div>'
      + '<div class="box">เช็คแบบ JSON: <a href="/check">/check</a> &nbsp;|&nbsp; <a href="/health">/health</a> &nbsp;|&nbsp; <a href="/status">/status</a><br>ถ้า Page ID / Sender ID ขึ้นตรงนี้ แปลว่า webhook เข้าถึงบอทแล้ว</div>'
      + '<p><button onclick="location.reload()">🔄 รีเฟรช</button> &nbsp; <button onclick="fetch(\'/clear-cache\',{method:\'POST\'}).then(function(){alert(\'ล้างแคชในเครื่อง (RAM) เรียบร้อยแล้ว\');location.reload();})">🧹 ล้างแคชในเครื่อง (RAM)</button> &nbsp; <button onclick="if(confirm(\'ล้างแคชรูปภาพทั้งหมดเพื่อดึงรูปใหม่จาก GitHub ใช่ไหมครับ?\'))fetch(\'/clear-images\').then(function(r){return r.json();}).then(function(d){alert(\'ล้างแคชรูปเรียบร้อยแล้ว (\'+(d.cleared||0)+\' รายการ)\');location.reload();})">🖼️ ล้างแคชรูป (GitHub)</button></p></body></html>';
    res.send(html);
  });
  app.get('/check', function(req,res){
    const activeLineGroup = lineMod.sanitizeLineTargetId(cfg.LINE_GROUP_ID) || lineMod.sanitizeLineTargetId(rt.AUTO_LINE_GROUP_ID) || null;
    const activeLineSlipGroup = lineMod.sanitizeLineTargetId(cfg.LINE_SLIP_GROUP_ID) || lineMod.sanitizeLineTargetId(rt.AUTO_LINE_SLIP_GROUP_ID) || null;
    const activeLineTrackingGroup = lineMod.sanitizeLineTargetId(cfg.LINE_TRACKING_GROUP_ID) || lineMod.sanitizeLineTargetId(rt.AUTO_LINE_TRACKING_GROUP_ID) || null;
    const activeLineCanntAnswersGroup = lineMod.sanitizeLineTargetId(cfg.LINE_CANNTANSWERS_GROUP_ID) || lineMod.sanitizeLineTargetId(rt.AUTO_LINE_CANNTANSWERS_GROUP_ID) || null;
    res.json({ ok: true, status: 'Bot is running', startedAt: rt.STARTED_AT, uptimeMinutes: Math.floor((Date.now() - rt.STARTED_MS) / 60000), baseUrl: cfg.BASE_URL, githubImagesBase: cfg.GITHUB_IMAGES_BASE, commentLink: cfg.COMMENT_LINK, lastPageId: rt.LAST_EVENT.pageId || null, lastSenderId: rt.LAST_EVENT.senderId || null, lastText: rt.LAST_EVENT.text, lastTime: rt.LAST_EVENT.time, totalMessages: rt.LAST_EVENT.count, lastImage: rt.LAST_IMAGE, capiSentTotal: rt.STATS.capiSent || 0, lastCapi: rt.LAST_CAPI, lineSentTotal: rt.STATS.lineSent || 0, lineOrderDelayMs: cfg.LINE_ORDER_DELAY_MS, pendingLineOrders: rt.PENDING_LINE_ORDERS.size, activeLineGroupId: activeLineGroup, lastLine: rt.LAST_LINE, lineSlipSentTotal: rt.STATS.lineSlipSent || 0, activeLineSlipGroupId: activeLineSlipGroup, lastLineSlip: rt.LAST_LINE_SLIP, lineTrackingSentTotal: rt.STATS.lineTrackingSent || 0, activeLineTrackingGroupId: activeLineTrackingGroup, lastLineTracking: rt.LAST_LINE_TRACKING, lineCanntAnswersSentTotal: rt.STATS.lineCanntAnswersSent || 0, activeLineCanntAnswersGroupId: activeLineCanntAnswersGroup, lastLineCanntAnswers: rt.LAST_LINE_CANNTANSWERS, commentRepliedTotal: rt.STATS.commentReplied || 0, commentPrivateSentTotal: rt.STATS.commentPrivateSent || 0, commentHiddenTotal: rt.STATS.commentHidden || 0, commentAddressCopiedTotal: rt.STATS.commentAddressCopied || 0, lastFeedRaw: rt.LAST_FEED_RAW, lastComment: rt.LAST_COMMENT, followupSentTotal: rt.STATS.followupSent || 0, pendingReadFollowups: rt.readFollowupTimers.size, phoneConfirmTimeoutMs: cfg.PHONE_CONFIRM_TIMEOUT_MS, pendingPhoneConfirms: rt.PHONE_CONFIRM_DEADLINES.size, lastControl: rt.LAST_CONTROL, lastFollowup: rt.LAST_FOLLOWUP, env: { hasPageAccessToken: !!cfg.PAGE_ACCESS_TOKEN, hasCommentAccessToken: !!process.env.COMMENT_ACCESS_TOKEN, commentReplyDelayMs: cfg.COMMENT_REPLY_DELAY_MS, commentTagMention: cfg.COMMENT_TAG_MENTION, chatFirstDelayMs: cfg.CHAT_FIRST_DELAY_MS, chatBatchDelayMs: cfg.CHAT_BATCH_DELAY_MS, pendingChatBatches: rt.chatBatchTimers.size, imageCacheDays: Math.round(cfg.IMAGE_CACHE_SECONDS / 86400), imageOrderCount: cfg.IMAGE_ORDER.length, hasVerifyToken: !!cfg.VERIFY_TOKEN, hasUpstashUrl: !!process.env.UPSTASH_REDIS_REST_URL, hasUpstashToken: !!process.env.UPSTASH_REDIS_REST_TOKEN, hasGeminiKey: !!cfg.GEMINI_API_KEY, hasLineToken: !!cfg.LINE_CHANNEL_ACCESS_TOKEN, hasLineGroupId: !!activeLineGroup, hasLineSlipToken: !!cfg.LINE_SLIP_CHANNEL_ACCESS_TOKEN, hasLineSlipGroupId: !!activeLineSlipGroup, hasLineTrackingToken: !!cfg.LINE_TRACKING_CHANNEL_ACCESS_TOKEN, hasLineTrackingGroupId: !!activeLineTrackingGroup, lineTrackingPageName: cfg.LINE_TRACKING_PAGE_NAME, hasLineCanntAnswersToken: !!cfg.LINE_CANNTANSWERS_CHANNEL_ACCESS_TOKEN, hasLineCanntAnswersGroupId: !!activeLineCanntAnswersGroup, welcomeImageBatchSize: cfg.WELCOME_IMAGE_BATCH_SIZE, hasMetaDatasetId: !!cfg.META_DATASET_ID, hasMetaCapiToken: !!cfg.META_CAPI_TOKEN, hasMetaTestEventCode: !!cfg.META_TEST_EVENT_CODE, commentAutoReply: cfg.COMMENT_AUTO_REPLY, commentPrivateReply: cfg.COMMENT_PRIVATE_REPLY, commentAutoHide: cfg.COMMENT_AUTO_HIDE, commentHideNegative: cfg.COMMENT_HIDE_NEGATIVE, commentAiModeration: cfg.COMMENT_AI_MODERATION, commentHideAddress: cfg.COMMENT_HIDE_ADDRESS, commentAddressPublicReply: cfg.COMMENT_ADDRESS_PUBLIC_REPLY } });
  });
  app.get('/health', function(req,res){ res.json({ ok: true, uptimeMinutes: Math.floor((Date.now() - rt.STARTED_MS) / 60000) }); });
  app.post('/clear-cache', function(req,res){
    rt.STATE_MEM_CACHE.clear();
    rt.PAUSE_MEM_CACHE.clear();
    rt.TRACK_PROFILE_CACHE.clear();
    console.log('[CACHE] Cleared RAM state/pause/track caches via /clear-cache');
    res.json({ ok: true, cleared: ['state','pause','track'] });
  });
  app.get('/clear-images', async function(req,res){
    try{
      rt.IMAGE_ATT_MEM_CACHE.clear();
      let cleared = 0;
      try{
        let cursor = 0;
        for(let i = 0; i < 20; i++){
          const scanRes = await cfg.redis.scan(cursor, { match: 'fb:att:*', count: 100 });
          const nextCursor = Array.isArray(scanRes) ? scanRes[0] : 0;
          const keys = Array.isArray(scanRes) && Array.isArray(scanRes[1]) ? scanRes[1] : [];
          for(const k of keys){
            await cfg.redis.del(k);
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
          await lineMod.saveLineGroupId(gid);
          const nowStr = new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' });
          rt.LAST_LINE = {
            time: nowStr,
            status: 'ตรวจพบกลุ่ม LINE แล้ว ✅ (พร้อมส่งออเดอร์)',
            groupId: cfg.LINE_GROUP_ID || gid,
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
          await lineMod.saveLineSlipGroupId(gid);
          const nowStr = new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' });
          rt.LAST_LINE_SLIP = {
            time: nowStr,
            status: 'ตรวจพบกลุ่ม LINE สลิปแล้ว ✅ (พร้อมส่งสลิป)',
            groupId: cfg.LINE_SLIP_GROUP_ID || gid,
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
          await lineMod.saveLineTrackingGroupId(gid);
          const nowStr = new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' });
          rt.LAST_LINE_TRACKING = {
            time: nowStr,
            status: 'ตรวจพบกลุ่ม LINE ตามของแล้ว ✅ (พร้อมส่งแจ้งตามของ)',
            groupId: cfg.LINE_TRACKING_GROUP_ID || gid,
            detail: 'event=' + (ev.type || 'unknown')
          };
        }
      }
    } catch(e){ console.log('line-tracking-webhook error', e.message); }
  });
  app.get('/line-canntanswers-webhook', function(req,res){ res.status(200).send('LINE_CANNTANSWERS_WEBHOOK_OK'); });
  app.post('/line-canntanswers-webhook', handleLineCanntAnswersWebhook);
  app.get('/line-cantanswer-webhook', function(req,res){ res.status(200).send('LINE_CANNTANSWERS_WEBHOOK_OK'); });
  app.post('/line-cantanswer-webhook', handleLineCanntAnswersWebhook);
  app.head('/slip-img/:id', function(req,res){
    const item = rt.TEMP_SLIP_CACHE.get(String(req.params.id || ''));
    if(!item || !item.buf) return res.sendStatus(404);
    res.setHeader('Content-Type', item.mimeType || 'image/jpeg');
    res.setHeader('Content-Length', String(item.buf.length));
    return res.sendStatus(200);
  });
  app.get('/slip-img/:id', function(req,res){
    const item = rt.TEMP_SLIP_CACHE.get(String(req.params.id || ''));
    if(!item || !item.buf) return res.sendStatus(404);
    res.setHeader('Content-Type', item.mimeType || 'image/jpeg');
    res.setHeader('Content-Length', String(item.buf.length));
    res.setHeader('Cache-Control', 'public, max-age=300');
    return res.send(item.buf);
  });
  app.get('/webhook', function(req,res){
    const mode = req.query['hub.mode']; const token = req.query['hub.verify_token']; const challenge = req.query['hub.challenge'];
    if(mode === 'subscribe' && token === cfg.VERIFY_TOKEN) return res.status(200).send(challenge);
    return res.sendStatus(403);
  });

  app.post('/webhook', async function(req,res){
    res.status(200).send('EVENT_RECEIVED');
    try{
      const entries = (req.body && req.body.entry) || [];
      for(const entry of entries){
        const msgs = (entry && entry.messaging) || [];
        for(const messaging of msgs){
          await chatFlowMod.handleOneMessaging(messaging);
        }
        const changes = (entry && entry.changes) || [];
        for(const change of changes){
          await commentsMod.handleOneFeedChange(entry && entry.id, change);
        }
      }
    } catch(e){ console.log('webhook error', e.message); }
  });
}

Object.assign(exports, {
  registerRoutes,
  handleLineCanntAnswersWebhook
});
