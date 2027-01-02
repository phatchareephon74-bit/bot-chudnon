'use strict';

const fs = require('fs');
const path = require('path');
const cfg = require('./config');
const rt = require('./runtime');
const parsers = require('./parsers');
const stateMod = require('./state');

async function getFacebookPageName(pageId){
  const pid = String(pageId || process.env.PAGE_ID || rt.LAST_PAGE_ID || '').trim();
  const cacheKey = pid || 'me';
  if(rt.FB_PAGE_NAME_CACHE.has(cacheKey)) return rt.FB_PAGE_NAME_CACHE.get(cacheKey);
  try{
    const cached = await cfg.redis.get('fb:pagename:' + cacheKey);
    if(cached && typeof cached === 'string' && cached.trim()){
      const cleanC = cached.trim();
      rt.FB_PAGE_NAME_CACHE.set(cacheKey, cleanC);
      return cleanC;
    }
  } catch(e){}
  const tokens = [];
  if(cfg.PAGE_ACCESS_TOKEN) tokens.push(cfg.PAGE_ACCESS_TOKEN);
  if(cfg.COMMENT_ACCESS_TOKEN && cfg.COMMENT_ACCESS_TOKEN !== cfg.PAGE_ACCESS_TOKEN) tokens.push(cfg.COMMENT_ACCESS_TOKEN);
  const targets = pid ? [pid, 'me'] : ['me'];
  for(const tgt of targets){
    for(const tok of tokens){
      try{
        const res = await fetch('https://graph.facebook.com/v19.0/' + encodeURIComponent(tgt) + '?fields=name&access_token=' + encodeURIComponent(tok));
        const data = await res.json();
        if(data && !data.error && data.name){
          const pName = String(data.name).trim();
          if(pName){
            rt.FB_PAGE_NAME_CACHE.set(cacheKey, pName);
            try{ await cfg.redis.set('fb:pagename:' + cacheKey, pName, { ex: 30 * 24 * 60 * 60 }); } catch(e){}
            console.log('[FB-PAGE] OK name=' + pName);
            return pName;
          }
        }
      } catch(e){}
    }
  }
  return (process.env.PAGE_NAME || cfg.LINE_TRACKING_PAGE_NAME || 'อารมณ์ดี Shop').trim();
}
async function saveFacebookUserName(senderId, fullName, order){
  const clean = String(fullName || '').trim();
  if(!senderId || !clean) return '';
  rt.setBoundedMap(rt.FB_NAME_CACHE, String(senderId), clean);
  if(order) order.fbName = clean;
  try{ await cfg.redis.set('fb:name:' + String(senderId), clean, { ex: 30 * 24 * 60 * 60 }); } catch(e){}
  return clean;
}
async function getFacebookUserName(senderId, order, pageId){
  const sid = String(senderId || '').trim();
  if(!sid) return '';
  if(order && order.fbName) return order.fbName;
  if(rt.FB_NAME_CACHE.has(sid)) return rt.FB_NAME_CACHE.get(sid);
  try{
    const cached = await cfg.redis.get('fb:name:' + sid);
    if(cached && typeof cached === 'string' && cached.trim()){
      const cName = cached.trim();
      rt.setBoundedMap(rt.FB_NAME_CACHE, sid, cName);
      if(order) order.fbName = cName;
      return cName;
    }
  } catch(e){}

  const tokens = [];
  if(cfg.PAGE_ACCESS_TOKEN) tokens.push({ label: 'PAGE', token: cfg.PAGE_ACCESS_TOKEN });
  if(cfg.COMMENT_ACCESS_TOKEN && cfg.COMMENT_ACCESS_TOKEN !== cfg.PAGE_ACCESS_TOKEN){
    tokens.push({ label: 'COMMENT', token: cfg.COMMENT_ACCESS_TOKEN });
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
  const targetPageId = String(pageId || (order && order.pageId) || process.env.PAGE_ID || rt.LAST_PAGE_ID || 'me');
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

async function sendMetaPurchaseCAPI(senderId, pageId, order){
  const nowStr = new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' });
  try{
    if(!order || order.capiSent) return { ok: true, skipped: true };
    if(!cfg.META_DATASET_ID || !cfg.META_CAPI_TOKEN){
      rt.LAST_CAPI = { time: nowStr, status: 'ข้าม (ยังไม่ได้ตั้งค่า META_DATASET_ID หรือ Token)', value: Number(order.total || 0), senderId: senderId, detail: 'missing env' };
      console.log('[CAPI] skipped: missing META_DATASET_ID or META_CAPI_TOKEN');
      return { ok: false, reason: 'missing_env' };
    }
    const targetPageId = pageId || order.pageId || process.env.PAGE_ID || rt.LAST_PAGE_ID;
    if(!targetPageId){
      rt.LAST_CAPI = { time: nowStr, status: 'ข้าม (ไม่พบ Page ID)', value: Number(order.total || 0), senderId: senderId, detail: 'missing page_id' };
      console.log('[CAPI] skipped: missing page_id');
      return { ok: false, reason: 'missing_page_id' };
    }
    const qty = Number(order.qty || 1);
    const totalValue = Number(order.total || parsers.calcTotal(qty, order.remote).total || 0);
    const eventTime = Math.floor(Date.now() / 1000);
    const eventId = 'purchase_' + senderId + '_' + eventTime;
    const prodName = parsers.formatCodesByProduct(order.codes, order.colors);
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
    if(cfg.META_TEST_EVENT_CODE){
      payload.test_event_code = cfg.META_TEST_EVENT_CODE;
    }
    const url = 'https://graph.facebook.com/v19.0/' + encodeURIComponent(cfg.META_DATASET_ID) + '/events?access_token=' + encodeURIComponent(cfg.META_CAPI_TOKEN);
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if(data && data.error){
      rt.LAST_CAPI = { time: nowStr, status: 'ผิดพลาด', value: totalValue, senderId: senderId, detail: data.error.message || JSON.stringify(data.error) };
      console.log('[CAPI] error', JSON.stringify(data.error));
      return { ok: false, error: data.error };
    }
    order.capiSent = true;
    order.capiEventId = eventId;
    rt.STATS.capiSent = (rt.STATS.capiSent || 0) + 1;
    stateMod.saveStats();
    rt.LAST_CAPI = { time: nowStr, status: 'ส่งยอดซื้อสำเร็จ ✅' + (cfg.META_TEST_EVENT_CODE ? ' (Test Mode)' : ''), value: totalValue, senderId: senderId, detail: 'events_received=' + (data.events_received || 1) + ' | ' + eventId };
    console.log('[CAPI] Purchase sent OK value=' + totalValue + ' THB qty=' + qty + ' sender=' + senderId + ' page=' + targetPageId + ' resp=' + JSON.stringify(data));
    return { ok: true, data: data };
  } catch(e){
    rt.LAST_CAPI = { time: nowStr, status: 'ผิดพลาด (network)', value: Number((order && order.total) || 0), senderId: senderId, detail: e.message };
    console.log('[CAPI] fail', e.message);
    return { ok: false, error: e.message };
  }
}

async function sendText(senderId, text){
  const cleanOut = String(text || '').slice(0, 1900);
  console.log('[SEND] Page ID=' + (rt.LAST_PAGE_ID || '-') + ' Sender ID=' + senderId + ' -> ' + cleanOut.slice(0,120).replace(/\n/g,' '));
  rt.rememberBotSent(senderId, cleanOut, '');
  const botTime = Math.max(Date.now(), (rt.LAST_USER_MSG_AT.get(senderId) || 0) + 1);
  rt.setBoundedMap(rt.LAST_BOT_REPLY_AT, senderId, botTime);
  const res = await fetch('https://graph.facebook.com/v19.0/me/messages?access_token=' + cfg.PAGE_ACCESS_TOKEN, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ recipient: { id: senderId }, message: { text: cleanOut } }) });
  try{
    const data = await res.json();
    if(data && data.message_id) rt.rememberBotSent(senderId, cleanOut, data.message_id);
    if(data && data.error) console.log('[SEND-ERR]', JSON.stringify(data.error));
  } catch(e){}
}

function getLocalImageFilename(imageUrl){
  if(!imageUrl) return null;
  const m = String(imageUrl).match(/\/images\/([A-Za-z0-9._-]+)$/);
  return m ? m[1] : null;
}
function getImageCacheKey(filename){
  return 'fb:att:' + (rt.LAST_PAGE_ID || process.env.PAGE_ID || 'default') + ':' + filename;
}
async function getCachedAttachmentId(filename){
  if(!filename) return null;
  const key = getImageCacheKey(filename);
  if(rt.IMAGE_ATT_MEM_CACHE.has(key)) return rt.IMAGE_ATT_MEM_CACHE.get(key);
  try{
    const val = await cfg.redis.get(key);
    if(val && typeof val === 'string' && val.trim()){
      rt.IMAGE_ATT_MEM_CACHE.set(key, val.trim());
      return val.trim();
    }
  } catch(e){}
  return null;
}
async function setCachedAttachmentId(filename, attachmentId){
  if(!filename || !attachmentId) return;
  const key = getImageCacheKey(filename);
  const cleanId = String(attachmentId).trim();
  rt.IMAGE_ATT_MEM_CACHE.set(key, cleanId);
  try{ await cfg.redis.set(key, cleanId, { ex: cfg.IMAGE_CACHE_SECONDS }); } catch(e){}
}
async function clearCachedAttachmentId(filename){
  if(!filename) return;
  const key = getImageCacheKey(filename);
  rt.IMAGE_ATT_MEM_CACHE.delete(key);
  try{ await cfg.redis.del(key); } catch(e){}
}

async function sendImage(senderId, imageUrl){
  const nowStr = new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' });
  const filename = getLocalImageFilename(imageUrl);
  const labelFile = filename || imageUrl;
  console.log('[SEND-IMAGE] Page ID=' + (rt.LAST_PAGE_ID || '-') + ' Sender ID=' + senderId + ' -> ' + imageUrl);
  rt.rememberBotSent(senderId, '__IMAGE__', '');
  const botTime = Math.max(Date.now(), (rt.LAST_USER_MSG_AT.get(senderId) || 0) + 1);
  rt.setBoundedMap(rt.LAST_BOT_REPLY_AT, senderId, botTime);
  const apiUrl = 'https://graph.facebook.com/v19.0/me/messages?access_token=' + cfg.PAGE_ACCESS_TOKEN;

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
          rt.STATS.sentImages += 1; stateMod.saveStats();
          rt.LAST_IMAGE = { time: nowStr, status: 'ส่งรูปสำเร็จ ✅', file: labelFile, method: 'attachment_id (cache)', detail: 'id=' + cachedId };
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
  if(filename && cfg.GITHUB_IMAGES_BASE){
    const ghUrl = cfg.GITHUB_IMAGES_BASE + '/' + filename;
    try{
      const resG = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recipient: { id: senderId }, message: { attachment: { type: 'image', payload: { url: ghUrl, is_reusable: true } } } })
      });
      const dataG = await resG.json();
      if(dataG && !dataG.error){
        if(dataG.attachment_id) await setCachedAttachmentId(filename, dataG.attachment_id);
        rt.STATS.sentImages += 1; stateMod.saveStats();
        rt.LAST_IMAGE = { time: nowStr, status: 'ส่งรูปสำเร็จ ✅', file: labelFile, method: 'github-url', detail: dataG.attachment_id ? ('cached id=' + dataG.attachment_id) : 'ok' };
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
    const localPath = path.join(cfg.IMAGES_DIR, filename);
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
          rt.STATS.sentImages += 1; stateMod.saveStats();
          rt.LAST_IMAGE = { time: nowStr, status: 'ส่งรูปสำเร็จ ✅', file: labelFile, method: 'upload-file', detail: dataU.attachment_id ? ('cached id=' + dataU.attachment_id) : 'ok' };
          console.log('[SEND-IMAGE-OK] upload file=' + filename + ' att=' + (dataU.attachment_id || '-'));
          return;
        }
        const errMsgU = (dataU && dataU.error) ? (dataU.error.message + ' (code ' + dataU.error.code + (dataU.error.error_subcode ? '/' + dataU.error.error_subcode : '') + ')') : JSON.stringify(dataU);
        console.log('[SEND-IMAGE-UPLOAD-ERR] file=' + filename + ' err=' + errMsgU);
        rt.LAST_IMAGE = { time: nowStr, status: 'อัปโหลดไม่ผ่าน ลองส่งผ่าน URL ต่อ', file: labelFile, method: 'upload-file', detail: errMsgU };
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
      rt.LAST_IMAGE = { time: nowStr, status: 'ส่งรูปไม่สำเร็จ ❌', file: labelFile, method: 'url', detail: errMsg };
      return;
    }
    if(filename && data && data.attachment_id) await setCachedAttachmentId(filename, data.attachment_id);
    rt.STATS.sentImages += 1; stateMod.saveStats();
    rt.LAST_IMAGE = { time: nowStr, status: 'ส่งรูปสำเร็จ ✅', file: labelFile, method: 'url', detail: data && data.attachment_id ? ('cached id=' + data.attachment_id) : 'ok' };
    console.log('[SEND-IMAGE-OK] url file=' + labelFile + ' att=' + ((data && data.attachment_id) || '-'));
  } catch(e){
    console.log('[SEND-IMAGE-FAIL] file=' + labelFile + ' -> ' + e.message);
    rt.LAST_IMAGE = { time: nowStr, status: 'ส่งรูปไม่สำเร็จ ❌', file: labelFile, method: 'url', detail: e.message };
  }
}

function resolveLocalImageFile(code){
  const base = String(code || '').trim();
  const exts = ['.jpg', '.jpeg', '.png', '.webp'];
  for(const ext of exts){
    if(fs.existsSync(path.join(cfg.IMAGES_DIR, base + ext))) return base + ext;
  }
  return base + '.jpg';
}
async function sendWelcomeImagesOnly(senderId){
  console.log('sendWelcomeImages BASE_URL=' + cfg.BASE_URL + ' images=' + cfg.IMAGE_ORDER.length + ' batchSize=' + cfg.WELCOME_IMAGE_BATCH_SIZE);
  if(cfg.BASE_URL){
    for(let i = 0; i < cfg.IMAGE_ORDER.length; i += cfg.WELCOME_IMAGE_BATCH_SIZE){
      const chunk = cfg.IMAGE_ORDER.slice(i, i + cfg.WELCOME_IMAGE_BATCH_SIZE);
      await Promise.all(chunk.map(async function(code){
        try{
          await sendImage(senderId, cfg.BASE_URL + '/images/' + resolveLocalImageFile(code));
        } catch(e){
          console.log('send image fail', code, e.message);
        }
      }));
      if(i + cfg.WELCOME_IMAGE_BATCH_SIZE < cfg.IMAGE_ORDER.length){
        await rt.sleep(450);
      }
    }
  }
}
async function sendWelcomeSequence(senderId){
  await sendWelcomeImagesOnly(senderId);
  await sendText(senderId, cfg.MSG1); await rt.sleep(500); await sendText(senderId, cfg.MSG2); await rt.sleep(500); await sendText(senderId, cfg.MSG3);
}
async function sendStyleImagesSequence(senderId, styleKey){
  if(styleKey !== 'dress' && styleKey !== 'ruffle'){
    return await sendWelcomeSequence(senderId);
  }
  const list = (styleKey === 'dress')
    ? cfg.IMAGE_ORDER.filter(function(code){ return /^d\d+/i.test(code) || code === 'dressmix'; })
    : cfg.IMAGE_ORDER.filter(function(code){ return /^[ab]\d+/i.test(code); });
  console.log('sendStyleImages style=' + styleKey + ' images=' + list.length + ' batchSize=' + cfg.WELCOME_IMAGE_BATCH_SIZE);
  if(cfg.BASE_URL && list.length){
    for(let i = 0; i < list.length; i += cfg.WELCOME_IMAGE_BATCH_SIZE){
      const chunk = list.slice(i, i + cfg.WELCOME_IMAGE_BATCH_SIZE);
      await Promise.all(chunk.map(async function(code){
        try{
          await sendImage(senderId, cfg.BASE_URL + '/images/' + resolveLocalImageFile(code));
        } catch(e){
          console.log('send style image fail', code, e.message);
        }
      }));
      if(i + cfg.WELCOME_IMAGE_BATCH_SIZE < list.length){
        await rt.sleep(450);
      }
    }
  }
  const caption = (styleKey === 'dress')
    ? 'ชุดเดรสคอกลมแขนสั้น (รหัส ด) ชุดละ 69.- สั่ง 4 ชุดส่งฟรีจ้า คุณพี่รับรหัสไหนดีจ้ะ😘'
    : 'ชุดนอนแขนระบาย (รหัส A, B) ชุดละ 69.- สั่ง 4 ชุดส่งฟรีจ้า คุณพี่รับรหัสไหนดีจ้ะ😘';
  await sendText(senderId, caption);
}
async function sendReviewImagesOnly(senderId){
  console.log('sendReviewImages BASE_URL=' + cfg.BASE_URL + ' images=' + cfg.REVIEW_IMAGES.length);
  if(cfg.BASE_URL){
    for(const code of cfg.REVIEW_IMAGES){
      try{ await sendImage(senderId, cfg.BASE_URL + '/images/' + resolveLocalImageFile(code)); await rt.sleep(500); } catch(e){ console.log('send review image fail', code, e.message); }
    }
  }
}
async function sendReviewSequence(senderId){
  await sendReviewImagesOnly(senderId);
  await sendText(senderId, cfg.TRUE_TO_PIC_REPLY);
}
async function sendRemoteAreaImages(senderId){
  if(!cfg.BASE_URL) return;
  for(const name of cfg.REMOTE_AREA_IMAGES){
    try{ await sendImage(senderId, cfg.BASE_URL + '/images/' + resolveLocalImageFile(name)); await rt.sleep(500); } catch(e){ console.log('send remotearea fail', name, e.message); }
  }
}
async function sendSelectedCodeImages(senderId, codes){
  if(!cfg.BASE_URL || !codes || !codes.length) return 0;
  let sentCount = 0;
  for(const rawCode of codes){
    const c = parsers.normalizeCode(rawCode);
    const fileBase = (c[0] === 'ด' ? ('d' + c.slice(1)) : c).toLowerCase();
    const exts = ['.jpg', '.jpeg', '.png', '.webp'];
    let foundFile = null;
    for(const ext of exts){
      const p = path.join(cfg.IMAGES_DIR, fileBase + ext);
      if(fs.existsSync(p)){ foundFile = fileBase + ext; break; }
    }
    if(!foundFile && cfg.GITHUB_IMAGES_BASE && cfg.IMAGE_ORDER.includes(fileBase)){
      foundFile = fileBase + '.jpg';
    }
    if(foundFile){
      try{
        await sendImage(senderId, cfg.BASE_URL + '/images/' + foundFile);
        sentCount += 1;
        await rt.sleep(500);
      } catch(e){ console.log('send selected code image fail', foundFile, e.message); }
    }
  }
  return sentCount;
}
async function sendClosing(senderId){
  await sendText(senderId, '\uD83D\uDCCCท่านที่สั่งเก็บปลายทาง และมีความรับผิดชอบในการรับสินค้า\uD83D\uDC9E\uD83D\uDC9E\n\nขอให้สุขภาพแข็งแรง ปลอดภัยจากสิ่งอันตรายทั้งปวง มีเงิน มีทองใช้ตลอด ขอให้เจริญ ยิ่งๆขึ้นไปค่า\uD83D\uDE4F\uD83D\uDE4F\uD83D\uDE4F😍😘');
  await rt.sleep(500);
  try{ if(cfg.BASE_URL) await sendImage(senderId, cfg.BASE_URL + '/images/addline.jpg'); } catch(e){ console.log('addline fail', e.message); }
  await rt.sleep(500);
  await sendText(senderId, 'แอดไลน์ เพิ่มเพื่อน \nรับโปรโมชั่นพิเศษ\u2728\u2728\n\nและอัพเดตลายๆใหม่ๆก่อนใครจ้ะ\u2764\u2764\u2764');
}
async function sendOrderConfirmSequence(senderId, order, opts){
  order.stage = 'await_order_confirm';
  const parts = parsers.buildOrderConfirmBubbles(order, opts);
  for(let i = 0; i < parts.length; i++){
    await sendText(senderId, parts[i]);
    if(i < parts.length - 1) await rt.sleep(450);
  }
  return parts;
}
async function sendBankTransferSequence(senderId, order, sendRemotePics){
  const totalT = order.total || parsers.calcOrderTotal(order).total || 0;
  order.total = totalT;
  order.payment = 'transfer';
  order.stage = 'await_transfer_slip';
  if(sendRemotePics){
    await sendRemoteAreaImages(senderId);
    if(order) order.remoteImagesSent = true;
    await rt.sleep(500);
  }
  await sendText(senderId, 'ได้จ้า'); await rt.sleep(450);
  await sendText(senderId, 'ธนาคาร ออมสิน ▶\n020475444160\nพิพัฒน์ รู้ประกอบกิจ✅'); await rt.sleep(450);
  await sendText(senderId, 'ยอด ' + totalT + '.-จ้า'); await rt.sleep(450);
  await sendText(senderId, 'กราบขอบพระคุณที่ให้ความไว้วางใจค่า😘');
}

async function fetchRecentConversationMessages(senderId, pageId, opts){
  const sid = String(senderId || '').trim();
  if(!sid) return [];
  const limit = Math.min(50, Math.max(10, Number((opts && opts.limit) || 50)));
  const maxPages = Math.min(3, Math.max(1, Number((opts && opts.maxPages) || 2)));
  const tokens = [];
  if(cfg.PAGE_ACCESS_TOKEN) tokens.push({ label: 'PAGE', token: cfg.PAGE_ACCESS_TOKEN });
  if(cfg.COMMENT_ACCESS_TOKEN && cfg.COMMENT_ACCESS_TOKEN !== cfg.PAGE_ACCESS_TOKEN){
    tokens.push({ label: 'COMMENT', token: cfg.COMMENT_ACCESS_TOKEN });
  }
  if(!tokens.length) return [];
  const targetPageId = String(pageId || process.env.PAGE_ID || rt.LAST_PAGE_ID || 'me');

  for(const tk of tokens){
    try{
      const url1 = 'https://graph.facebook.com/v19.0/' + encodeURIComponent(targetPageId)
        + '/conversations?user_id=' + encodeURIComponent(sid)
        + '&fields=id,messages.limit(' + limit + '){message,from,created_time}'
        + '&access_token=' + encodeURIComponent(tk.token);
      const res1 = await Promise.race([
        fetch(url1),
        new Promise(function(_, rej){ setTimeout(function(){ rej(new Error('FB conv timeout')); }, 6000); })
      ]);
      const data1 = await res1.json();
      if(data1 && data1.error){
        console.log('[FB-HISTORY] Conv(' + tk.label + ') error:', data1.error.message);
        continue;
      }
      const conv = (data1 && Array.isArray(data1.data) && data1.data.length) ? data1.data[0] : null;
      const msgBlock = conv && conv.messages ? conv.messages : null;
      if(!msgBlock || !Array.isArray(msgBlock.data)) continue;

      const collected = [];
      function pushBatch(arr){
        for(const m of (arr || [])){
          if(!m || typeof m.message !== 'string' || !m.message.trim()) continue;
          collected.push({
            text: m.message.trim(),
            fromId: (m.from && m.from.id) ? String(m.from.id) : '',
            createdTime: m.created_time || ''
          });
        }
      }
      pushBatch(msgBlock.data);

      // ถ้ามี finder callback และเจอผลลัพธ์ตั้งแต่หน้าแรกแล้ว ไม่ต้องโหลดหน้า 2 (ประหยัดเวลา & Bandwidth)
      const finder = (opts && typeof opts.finder === 'function') ? opts.finder : null;
      if(finder && finder(collected)) {
        console.log('[FB-HISTORY] Matched in page 1 (' + collected.length + ' msgs) sender=' + sid);
        return collected;
      }

      let nextUrl = (msgBlock.paging && msgBlock.paging.next) ? msgBlock.paging.next : '';
      let pageNum = 1;
      while(nextUrl && pageNum < maxPages){
        pageNum += 1;
        try{
          const resN = await Promise.race([
            fetch(nextUrl),
            new Promise(function(_, rej){ setTimeout(function(){ rej(new Error('FB conv page timeout')); }, 5000); })
          ]);
          const dataN = await resN.json();
          if(!dataN || dataN.error || !Array.isArray(dataN.data) || !dataN.data.length) break;
          pushBatch(dataN.data);
          if(finder && finder(collected)){
            console.log('[FB-HISTORY] Matched in page ' + pageNum + ' (' + collected.length + ' msgs) sender=' + sid);
            return collected;
          }
          nextUrl = (dataN.paging && dataN.paging.next) ? dataN.paging.next : '';
        } catch(ep){
          console.log('[FB-HISTORY] page ' + pageNum + ' fail:', ep.message);
          break;
        }
      }
      console.log('[FB-HISTORY] Fetched ' + collected.length + ' msg(s) via ' + tk.label + ' sender=' + sid);
      return collected;
    } catch(e){
      console.log('[FB-HISTORY] Conv(' + tk.label + ') fail:', e.message);
    }
  }
  return [];
}

Object.assign(exports, {
  getFacebookPageName,
  fetchRecentConversationMessages,
  saveFacebookUserName,
  getFacebookUserName,
  sendMetaPurchaseCAPI,
  sendText,
  getLocalImageFilename,
  getImageCacheKey,
  getCachedAttachmentId,
  setCachedAttachmentId,
  clearCachedAttachmentId,
  sendImage,
  resolveLocalImageFile,
  sendWelcomeImagesOnly,
  sendWelcomeSequence,
  sendStyleImagesSequence,
  sendReviewImagesOnly,
  sendReviewSequence,
  sendRemoteAreaImages,
  sendSelectedCodeImages,
  sendClosing,
  sendOrderConfirmSequence,
  sendBankTransferSequence
});
