'use strict';

const cfg = require('./config');
const rt = require('./runtime');
const parsers = require('./parsers');
const geminiMod = require('./gemini');
const fbMod = require('./facebook');
const stateMod = require('./state');


async function fetchCommentAuthor(commentId){
  try{
    if(!commentId || !cfg.COMMENT_ACCESS_TOKEN) return null;
    const res = await fetch('https://graph.facebook.com/v19.0/' + encodeURIComponent(commentId) + '?fields=from&access_token=' + encodeURIComponent(cfg.COMMENT_ACCESS_TOKEN));
    const data = await res.json();
    if(data && data.from) return data.from;
  } catch(e){ console.log('[COMMENT-AUTHOR] fail', e.message); }
  return null;
}
async function markCommentHandled(commentId){
  if(!commentId) return;
  const cid = String(commentId);
  rt.handledCommentIds.add(cid);
  if(rt.handledCommentIds.size > 1000){
    const firstKey = rt.handledCommentIds.values().next().value;
    if(firstKey) rt.handledCommentIds.delete(firstKey);
  }
  try{ await cfg.redis.set('comment:done:' + cid, '1', { ex: 7 * 24 * 60 * 60 }); } catch(e){}
}
async function replyToComment(commentId, text){
  try{
    const res = await fetch('https://graph.facebook.com/v19.0/' + encodeURIComponent(commentId) + '/comments?access_token=' + encodeURIComponent(cfg.COMMENT_ACCESS_TOKEN), {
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
    rt.STATS.commentReplied = (rt.STATS.commentReplied || 0) + 1;
    stateMod.saveStats();
    console.log('[COMMENT-REPLY] OK commentId=' + commentId + ' replyId=' + (data && data.id ? data.id : '-'));
    return { ok: true, id: data && data.id };
  } catch(e){
    console.log('[COMMENT-REPLY] fail', e.message);
    return { ok: false, error: e.message };
  }
}
async function verifyCommentMention(replyId, fromId){
  try{
    if(!replyId || !fromId || !cfg.COMMENT_ACCESS_TOKEN) return { ok: false };
    const res = await fetch('https://graph.facebook.com/v19.0/' + encodeURIComponent(replyId) + '?fields=message,message_tags&access_token=' + encodeURIComponent(cfg.COMMENT_ACCESS_TOKEN));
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
    if(!replyId || !cfg.COMMENT_ACCESS_TOKEN) return false;
    const res = await fetch('https://graph.facebook.com/v19.0/' + encodeURIComponent(replyId) + '?access_token=' + encodeURIComponent(cfg.COMMENT_ACCESS_TOKEN), {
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
  if(cfg.COMMENT_ACCESS_TOKEN) tokensToTry.push({ name: 'COMMENT_ACCESS_TOKEN', token: cfg.COMMENT_ACCESS_TOKEN });
  if(cfg.PAGE_ACCESS_TOKEN && cfg.PAGE_ACCESS_TOKEN !== cfg.COMMENT_ACCESS_TOKEN){
    tokensToTry.push({ name: 'PAGE_ACCESS_TOKEN', token: cfg.PAGE_ACCESS_TOKEN });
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
      rt.STATS.commentPrivateSent = (rt.STATS.commentPrivateSent || 0) + 1;
      stateMod.saveStats();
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
    const res = await fetch('https://graph.facebook.com/v19.0/' + encodeURIComponent(commentId) + '?access_token=' + encodeURIComponent(cfg.COMMENT_ACCESS_TOKEN), {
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
    rt.STATS.commentHidden = (rt.STATS.commentHidden || 0) + 1;
    stateMod.saveStats();
    console.log('[COMMENT-HIDE] OK commentId=' + commentId);
    return { ok: true };
  } catch(e){
    console.log('[COMMENT-HIDE] fail', e.message);
    return { ok: false, error: e.message };
  }
}
function isAddressComment(text){
  if(!text) return false;
  const s = parsers.normalizeText(text).trim();
  if(!s) return false;
  // 1) มีเบอร์โทรศัพท์ (ครบ 10 หลัก หรือพิมพ์ตก/เกิน 6-14 หลัก) -> ซ่อนและดึงเข้าแชททันทีเพื่อความปลอดภัย
  if(parsers.extractPhones(s).length > 0 || parsers.getPhoneLengthIssue(s) !== null) return true;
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
  const s = parsers.normalizeText(text).trim().toLowerCase();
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
  const s = parsers.normalizeText(text).trim().toLowerCase();
  if(s.length <= 8) return true;
  // คำสั่งซื้อหรือคำถามซื้อทั่วไปที่ไม่จำเป็นต้องเสียโควต้าเรียก AI
  const safeExact = ['สนใจค่ะ','สนใจคะ','สนใจครับ','สนใจจ้า','ขอรายละเอียด','รายละเอียดค่ะ','ราคาเท่าไหร่','ราคาเท่าไร','มีเก็บปลายทางไหม','เก็บปลายทางไหม','ส่งฟรีไหม','ขอดูรูปค่ะ','ขอดูลายค่ะ'];
  if(safeExact.includes(s)) return true;
  if(parsers.extractCodes(s).length > 0 && s.length < 40) return true;
  return false;
}
async function handleOneFeedChange(entryPageId, change){
  try{
    const nowStr = new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' });
    if(!change) return;
    const v = change.value || {};
    console.log('[WEBHOOK-FEED] field=' + change.field + ' item=' + (v.item || '-') + ' verb=' + (v.verb || '-') + ' commentId=' + (v.comment_id || '-') + ' from=' + ((v.from && v.from.name) || '-') + '(' + ((v.from && v.from.id) || '-') + ')');
    rt.LAST_FEED_RAW = {
      time: nowStr,
      detail: 'field=' + change.field + ' | item=' + (v.item || '-') + ' | verb=' + (v.verb || '-') + ' | from=' + ((v.from && v.from.name) || '-') + ' | msg=' + String(v.message || '').slice(0, 60).replace(/\n/g, ' ')
    };
    if(change.field !== 'feed') return;
    if(v.item !== 'comment' || v.verb !== 'add' || !v.comment_id) return;
    const commentId = String(v.comment_id);
    const pageId = String(entryPageId || process.env.PAGE_ID || rt.LAST_PAGE_ID || '');
    if(pageId) rt.LAST_PAGE_ID = pageId;
    let fromId = (v.from && v.from.id) ? String(v.from.id) : '';
    let fromName = (v.from && v.from.name) ? String(v.from.name).trim() : '';
    const commentMsg = String(v.message || '').trim();
    if(fromId && pageId && fromId === pageId) return;
    if(fromId && process.env.PAGE_ID && fromId === String(process.env.PAGE_ID)) return;
    // กันลูปกรณีข้อความเป็นคำตอบของบอทเอง
    if(commentMsg && (commentMsg.includes('ทักแชทแล้วจ้า') || commentMsg.includes('ตอบแชทหน่อยจ้าคุณพี่') || commentMsg.includes('ทักแชท กดลิ้งค์ด้านล่าง') || (cfg.COMMENT_LINK && commentMsg.includes(cfg.COMMENT_LINK)))) return;
    // กันลูปกรณีเป็น reply ซ้อนใต้เม้นที่บอทเพิ่งตอบและ Facebook ไม่ส่ง from.id มา
    if(!fromId && v.parent_id && v.post_id && String(v.parent_id) !== String(v.post_id)) return;
    if(rt.handledCommentIds.has(commentId)) return;
    rt.handledCommentIds.add(commentId);
    try{
      const already = await cfg.redis.get('comment:done:' + commentId);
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
    let useMention = cfg.COMMENT_TAG_MENTION && !!fromId;
    console.log('[COMMENT] Page=' + (pageId || '-') + ' from=' + (fromName || '-') + '(' + (fromId || '-') + ') mention=' + useMention + ' delayMs=' + cfg.COMMENT_REPLY_DELAY_MS + ' id=' + commentId + ' text=' + commentMsg.slice(0, 120).replace(/\n/g, ' '));

    // =========================================================================
    // เคสที่ 1: ลูกค้าคอมเมนต์ที่อยู่/เบอร์โทร -> ซ่อนเม้นทันที + Copy ที่อยู่ส่งเข้าข้อความส่วนตัว
    // =========================================================================
    if(cfg.COMMENT_HIDE_ADDRESS && commentMsg && isAddressComment(commentMsg)){
      console.log('[COMMENT-ADDRESS] Detected address/phone comment -> hiding & copying to Private Reply commentId=' + commentId);
      const rHideAddr = await hideComment(commentId);
      const copiedAddrInbox = commentMsg + '\n\n' + cfg.COMMENT_INBOX_TEXT;
      let addrInboxStatus = 'ปิดอยู่';
      if(cfg.COMMENT_PRIVATE_REPLY){
        const rAddrInbox = await sendPrivateReplyToComment(commentId, copiedAddrInbox, pageId);
        if(rAddrInbox.ok){
          if(fromName && rAddrInbox.data && rAddrInbox.data.recipient_id){
            await fbMod.saveFacebookUserName(rAddrInbox.data.recipient_id, fromName, null);
          }
          rt.STATS.commentAddressCopied = (rt.STATS.commentAddressCopied || 0) + 1;
          stateMod.saveStats();
          addrInboxStatus = 'ส่ง Copy ที่อยู่เข้าแชทสำเร็จ ✅';
        } else {
          addrInboxStatus = 'ผิดพลาด: ' + rAddrInbox.error;
        }
      }
      let addrReplyStatus = rHideAddr.ok ? 'ซ่อนเม้นที่อยู่สำเร็จ ✅ (ไม่ตอบใต้เม้น)' : ('ซ่อนเม้นไม่สำเร็จ: ' + rHideAddr.error);
      if(cfg.COMMENT_ADDRESS_PUBLIC_REPLY && cfg.COMMENT_AUTO_REPLY){
        await rt.sleep(500);
        const rShort = await replyToComment(commentId, (useMention ? mentionPrefix : plainPrefix) + 'ทักแชทแล้วจ้า');
        if(rShort.ok) addrReplyStatus += ' + แจ้งทักแชทแล้ว';
      }
      rt.LAST_COMMENT = {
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
    if(cfg.COMMENT_HIDE_NEGATIVE && commentMsg){
      let isNeg = isNegativeCommentByKeywords(commentMsg);
      let negReason = isNeg ? 'keyword' : '';
      if(!isNeg){
        const aiNeg = await geminiMod.isNegativeCommentWithGemini(commentMsg);
        if(aiNeg){
          isNeg = true;
          negReason = 'ai';
        }
      }
      if(isNeg){
        console.log('[COMMENT-NEGATIVE] Detected negative comment (' + negReason + ') -> hiding ONLY (no reply, no inbox) commentId=' + commentId);
        const rHideNeg = await hideComment(commentId);
        rt.LAST_COMMENT = {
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
    if(cfg.COMMENT_PRIVATE_REPLY){
      const rInbox = await sendPrivateReplyToComment(commentId, cfg.COMMENT_INBOX_TEXT, pageId);
      if(rInbox.ok && fromName && rInbox.data && rInbox.data.recipient_id){
        await fbMod.saveFacebookUserName(rInbox.data.recipient_id, fromName, null);
      }
      inboxStatus = rInbox.ok ? 'ทักเข้าแชทสำเร็จ ✅ (' + cfg.COMMENT_INBOX_TEXT + ')' : ('ผิดพลาด: ' + rInbox.error);
      await rt.sleep(500);
    }
    // 2) แท็กชื่อลูกค้าด้วย @[USER_ID] (พร้อมสลับกลับเป็นชื่อธรรมดาอัตโนมัติหาก Meta ไม่แปลงแท็ก) และเว้นระยะทีละ 5 วิ
    if(cfg.COMMENT_AUTO_REPLY){
      let okCount = 0;
      let firstErr = '';
      for(let i = 0; i < cfg.COMMENT_REPLY_LIST.length; i++){
        const prefix = useMention ? mentionPrefix : plainPrefix;
        const bodyText = prefix + cfg.COMMENT_REPLY_LIST[i];
        let rRep = await replyToComment(commentId, bodyText);
        if(!rRep.ok && useMention){
          console.log('[COMMENT-TAG] Mention error -> fallback to plain name');
          useMention = false;
          rRep = await replyToComment(commentId, plainPrefix + cfg.COMMENT_REPLY_LIST[i]);
        } else if(rRep.ok && useMention && i === 0 && rRep.id){
          const checkM = await verifyCommentMention(rRep.id, fromId);
          if(checkM && checkM.ok && checkM.converted === false){
            console.log('[COMMENT-TAG] Meta did not convert @[id] -> editing reply #1 to plain name');
            await editComment(rRep.id, plainPrefix + cfg.COMMENT_REPLY_LIST[i]);
            useMention = false;
          } else if(checkM && checkM.ok && checkM.converted){
            console.log('[COMMENT-TAG] Mention @[id] converted OK (hasTags=' + checkM.hasTags + ')');
          }
        }
        if(rRep.ok){
          okCount += 1;
          console.log('[COMMENT-REPLY] Sent #' + (i + 1) + '/' + cfg.COMMENT_REPLY_LIST.length + ' OK');
        } else {
          if(!firstErr) firstErr = rRep.error;
          break;
        }
        if(i < cfg.COMMENT_REPLY_LIST.length - 1) await rt.sleep(cfg.COMMENT_REPLY_DELAY_MS);
      }
      if(okCount === cfg.COMMENT_REPLY_LIST.length){
        replyStatus = 'ตอบใต้เม้นครบ ' + okCount + '/' + cfg.COMMENT_REPLY_LIST.length + ' ก้อนสำเร็จ ✅';
      } else if(okCount > 0){
        replyStatus = 'ตอบได้ ' + okCount + '/' + cfg.COMMENT_REPLY_LIST.length + ' ก้อน (ติดขัด: ' + firstErr + ')';
      } else {
        replyStatus = 'ผิดพลาด: ' + firstErr;
      }
    }
    if(cfg.COMMENT_AUTO_HIDE){
      await rt.sleep(300);
      await hideComment(commentId);
    }
    rt.LAST_COMMENT = {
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

Object.assign(exports, {
  fetchCommentAuthor,
  markCommentHandled,
  replyToComment,
  verifyCommentMention,
  editComment,
  sendPrivateReplyToComment,
  hideComment,
  isAddressComment,
  isNegativeCommentByKeywords,
  isObviouslySafeComment,
  handleOneFeedChange
});
