'use strict';

const cfg = require('./config');

const rt = exports;

// ===== สถานะรันไทม์และแคชใน RAM (แชร์ร่วมกันทุกโมดูล) =====
rt.PHONE_CONFIRM_DEADLINES = new Map();
rt.PHONE_CONFIRM_TIMERS = new Map();
rt.LAST_EVENT = { pageId: '', senderId: '', time: '-', text: '-', count: 0 };
rt.LAST_CAPI = { time: '-', status: 'ยังไม่มียอดซื้อส่งไป', value: 0, senderId: '', detail: '-' };
rt.LAST_LINE = { time: '-', status: 'ยังไม่เคยส่งสรุปออเดอร์เข้ากลุ่ม LINE', groupId: cfg.LINE_GROUP_ID || '-', detail: '-' };
rt.LAST_LINE_SLIP = { time: '-', status: 'ยังไม่เคยส่งสลิปเข้ากลุ่ม LINE', groupId: cfg.LINE_SLIP_GROUP_ID || '-', detail: '-' };
rt.LAST_LINE_TRACKING = { time: '-', status: 'ยังไม่เคยส่งแจ้งตามของเข้ากลุ่ม LINE', groupId: cfg.LINE_TRACKING_GROUP_ID || '-', detail: '-' };
rt.LAST_LINE_CANNTANSWERS = { time: '-', status: 'ยังไม่เคยส่งแจ้งคำถามที่ตอบไม่ได้เข้ากลุ่ม LINE', groupId: cfg.LINE_CANNTANSWERS_GROUP_ID || '-', detail: '-' };
rt.LAST_COMMENT = { time: '-', fromName: '-', text: '-', commentId: '-', replyStatus: 'ยังไม่มีคอมเมนต์เข้า', inboxStatus: '-' };
rt.LAST_FEED_RAW = { time: '-', detail: 'ยังไม่เคยได้รับสัญญาณ feed จาก Facebook เลย (เช็คการตั้งค่า Webhooks -> Page -> feed)' };
rt.LAST_CONTROL = { time: '-', action: 'ยังไม่มีคำสั่ง stop / on', customerId: '-' };
rt.LAST_FOLLOWUP = { time: '-', status: 'ยังไม่มีการส่งรีวิวซ้ำ 10 นาที', customerId: '-' };
rt.LAST_IMAGE = { time: '-', status: 'ยังไม่มีการส่งรูป', file: '-', method: '-', detail: '-' };
rt.LAST_PAGE_ID = '';
rt.AUTO_LINE_GROUP_ID = '';
rt.AUTO_LINE_SLIP_GROUP_ID = '';
rt.AUTO_LINE_TRACKING_GROUP_ID = '';
rt.AUTO_LINE_CANNTANSWERS_GROUP_ID = '';
rt.TEMP_SLIP_CACHE = new Map();
rt.FB_NAME_CACHE = new Map();
rt.FB_PAGE_NAME_CACHE = new Map();
rt.STATS = { received: 0, sentImages: 0, skipped: 0, capiSent: 0, followupSent: 0, lineSent: 0, lineSlipSent: 0, lineTrackingSent: 0, lineCanntAnswersSent: 0, commentReplied: 0, commentPrivateSent: 0, commentHidden: 0, commentAddressCopied: 0 };
rt.STARTED_AT = new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' });
rt.STARTED_MS = Date.now();
rt.LAST_BOT_REPLY_AT = new Map();
rt.LAST_USER_MSG_AT = new Map();
rt.readFollowupTimers = new Map();
rt.ADMIN_HANDOVER_NO_FOLLOWUP = new Map();
rt.handledCommentIds = new Set();
rt.IMAGE_ATT_MEM_CACHE = new Map();
rt.STATE_MEM_CACHE = new Map();
rt.PAUSE_MEM_CACHE = new Map();
rt.TRACK_PROFILE_CACHE = new Map();
rt.statsDirty = false;
rt.statsFlushTimer = null;
rt.BOT_SENT_MIDS = new Set();
rt.BOT_SENT_RECENT = [];
rt.PENDING_LINE_ORDERS = new Map();
rt.LINE_ORDER_TIMERS = new Map();
rt.imageTimers = new Map();
rt.chatBatchTimers = new Map();
rt.chatBatchMem = new Map();
rt.chatBatchLock = new Set();

// ===== ฟังก์ชันช่วยพื้นฐาน =====

function sleep(ms){ return new Promise(function(r){ setTimeout(r, ms); }); }

function setBoundedMap(map, key, val, maxSize){
  const limit = maxSize || cfg.MAX_MEM_CACHE_ITEMS;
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
function rememberBotSent(senderId, text, mid){
  const sid = String(senderId || '');
  const now = Date.now();
  if(mid){
    const m = String(mid);
    rt.BOT_SENT_MIDS.add(m);
    if(rt.BOT_SENT_MIDS.size > 400){
      const first = rt.BOT_SENT_MIDS.values().next().value;
      if(first) rt.BOT_SENT_MIDS.delete(first);
    }
  }
  if(sid){
    rt.BOT_SENT_RECENT.push({ sid: sid, text: String(text || '').trim().slice(0, 120), at: now });
    while(rt.BOT_SENT_RECENT.length > 200 || (rt.BOT_SENT_RECENT.length && now - rt.BOT_SENT_RECENT[0].at > 60000)){
      rt.BOT_SENT_RECENT.shift();
    }
  }
}
function isLikelyBotEcho(customerId, echoMid, echoText, hasAtt){
  const sid = String(customerId || '');
  const now = Date.now();
  if(echoMid && rt.BOT_SENT_MIDS.has(String(echoMid))) return true;
  const normTxt = String(echoText || '').trim().slice(0, 120);
  for(let i = rt.BOT_SENT_RECENT.length - 1; i >= 0; i--){
    const item = rt.BOT_SENT_RECENT[i];
    if(now - item.at > 25000) break;
    if(item.sid !== sid) continue;
    if(normTxt && item.text && item.text === normTxt) return true;
    if(!normTxt && hasAtt && item.text === '__IMAGE__') return true;
  }
  return false;
}
function cacheTempSlipBuffer(buf, mimeType){
  try{
    if(!buf || !buf.length) return '';
    const cleanMime = (mimeType && /^image\/(jpeg|jpg|png)$/i.test(mimeType)) ? (mimeType.toLowerCase() === 'image/png' ? 'image/png' : 'image/jpeg') : 'image/jpeg';
    const ext = cleanMime === 'image/png' ? '.png' : '.jpg';
    const id = 's' + Date.now() + '_' + Math.random().toString(36).slice(2, 8) + ext;
    rt.TEMP_SLIP_CACHE.set(id, { buf: buf, mimeType: cleanMime, at: Date.now() });
    // ล้างอัตโนมัติใน 15 นาทีเพื่อให้ LINE ดึงรูปสลิปได้ครบไม่หมดอายุก่อน
    setTimeout(function(){ rt.TEMP_SLIP_CACHE.delete(id); }, 15 * 60 * 1000);
    if(rt.TEMP_SLIP_CACHE.size > 30){
      const oldestKey = rt.TEMP_SLIP_CACHE.keys().next().value;
      if(oldestKey) rt.TEMP_SLIP_CACHE.delete(oldestKey);
    }
    return id;
  } catch(e){ return ''; }
}
function escHtml(s){ return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

Object.assign(exports, {
  sleep,
  setBoundedMap,
  cloneStateObj,
  rememberBotSent,
  isLikelyBotEcho,
  cacheTempSlipBuffer,
  escHtml
});
