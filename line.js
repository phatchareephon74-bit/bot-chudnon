'use strict';

const cfg = require('./config');
const rt = require('./runtime');
const parsers = require('./parsers');
const addrMod = require('./address');
const fbMod = require('./facebook');
const stateMod = require('./state');

function sanitizeLineTargetId(raw){
  if(!raw) return '';
  const cleaned = String(raw).trim().replace(/^["'`]+|["'`]+$/g, '').trim();
  const m = cleaned.match(/([CRU][0-9a-fA-F]{32})/);
  return m ? m[1] : '';
}
async function loadLineGroupId(){
  try{
    const g = await cfg.redis.get('bot:line_group_id');
    const valid = sanitizeLineTargetId(g);
    if(valid){
      rt.AUTO_LINE_GROUP_ID = valid;
      if(!sanitizeLineTargetId(cfg.LINE_GROUP_ID)) rt.LAST_LINE.groupId = rt.AUTO_LINE_GROUP_ID;
    }
  } catch(e){}
}
async function saveLineGroupId(groupId){
  try{
    const valid = sanitizeLineTargetId(groupId);
    if(!valid) return;
    rt.AUTO_LINE_GROUP_ID = valid;
    await cfg.redis.set('bot:line_group_id', rt.AUTO_LINE_GROUP_ID);
    rt.LAST_LINE.groupId = sanitizeLineTargetId(cfg.LINE_GROUP_ID) || rt.AUTO_LINE_GROUP_ID;
    console.log('[LINE] Saved auto groupId=' + rt.AUTO_LINE_GROUP_ID);
  } catch(e){ console.log('saveLineGroupId error', e.message); }
}
async function getEffectiveLineGroupId(){
  const envValid = sanitizeLineTargetId(cfg.LINE_GROUP_ID);
  if(envValid) return envValid;
  if(cfg.LINE_GROUP_ID) console.log('[LINE] WARNING: Invalid LINE_GROUP_ID env="' + cfg.LINE_GROUP_ID + '" -> falling back to auto Redis groupId');
  const memValid = sanitizeLineTargetId(rt.AUTO_LINE_GROUP_ID);
  if(memValid) return memValid;
  try{
    const g = await cfg.redis.get('bot:line_group_id');
    const rValid = sanitizeLineTargetId(g);
    if(rValid){
      rt.AUTO_LINE_GROUP_ID = rValid;
      return rt.AUTO_LINE_GROUP_ID;
    }
  } catch(e){}
  return '';
}
async function loadLineSlipGroupId(){
  try{
    const g = await cfg.redis.get('bot:line_slip_group_id');
    const valid = sanitizeLineTargetId(g);
    if(valid){
      rt.AUTO_LINE_SLIP_GROUP_ID = valid;
      if(!sanitizeLineTargetId(cfg.LINE_SLIP_GROUP_ID)) rt.LAST_LINE_SLIP.groupId = rt.AUTO_LINE_SLIP_GROUP_ID;
    }
  } catch(e){}
}
async function saveLineSlipGroupId(groupId){
  try{
    const valid = sanitizeLineTargetId(groupId);
    if(!valid) return;
    rt.AUTO_LINE_SLIP_GROUP_ID = valid;
    await cfg.redis.set('bot:line_slip_group_id', rt.AUTO_LINE_SLIP_GROUP_ID);
    rt.LAST_LINE_SLIP.groupId = sanitizeLineTargetId(cfg.LINE_SLIP_GROUP_ID) || rt.AUTO_LINE_SLIP_GROUP_ID;
    console.log('[LINE-SLIP] Saved auto groupId=' + rt.AUTO_LINE_SLIP_GROUP_ID);
  } catch(e){ console.log('saveLineSlipGroupId error', e.message); }
}
async function getEffectiveLineSlipGroupId(){
  const envValid = sanitizeLineTargetId(cfg.LINE_SLIP_GROUP_ID);
  if(envValid) return envValid;
  if(cfg.LINE_SLIP_GROUP_ID) console.log('[LINE-SLIP] WARNING: Invalid LINE_SLIP_GROUP_ID env="' + cfg.LINE_SLIP_GROUP_ID + '" -> falling back to auto Redis groupId');
  const memValid = sanitizeLineTargetId(rt.AUTO_LINE_SLIP_GROUP_ID);
  if(memValid) return memValid;
  try{
    const g = await cfg.redis.get('bot:line_slip_group_id');
    const rValid = sanitizeLineTargetId(g);
    if(rValid){
      rt.AUTO_LINE_SLIP_GROUP_ID = rValid;
      return rt.AUTO_LINE_SLIP_GROUP_ID;
    }
  } catch(e){}
  return '';
}
async function loadLineTrackingGroupId(){
  try{
    const g = await cfg.redis.get('bot:line_tracking_group_id');
    const valid = sanitizeLineTargetId(g);
    if(valid){
      rt.AUTO_LINE_TRACKING_GROUP_ID = valid;
      if(!sanitizeLineTargetId(cfg.LINE_TRACKING_GROUP_ID)) rt.LAST_LINE_TRACKING.groupId = rt.AUTO_LINE_TRACKING_GROUP_ID;
    }
  } catch(e){}
}
async function saveLineTrackingGroupId(groupId){
  try{
    const valid = sanitizeLineTargetId(groupId);
    if(!valid) return;
    rt.AUTO_LINE_TRACKING_GROUP_ID = valid;
    await cfg.redis.set('bot:line_tracking_group_id', rt.AUTO_LINE_TRACKING_GROUP_ID);
    rt.LAST_LINE_TRACKING.groupId = sanitizeLineTargetId(cfg.LINE_TRACKING_GROUP_ID) || rt.AUTO_LINE_TRACKING_GROUP_ID;
    console.log('[LINE-TRACKING] Saved auto groupId=' + rt.AUTO_LINE_TRACKING_GROUP_ID);
  } catch(e){ console.log('saveLineTrackingGroupId error', e.message); }
}
async function getEffectiveLineTrackingGroupId(){
  const envValid = sanitizeLineTargetId(cfg.LINE_TRACKING_GROUP_ID);
  if(envValid) return envValid;
  if(cfg.LINE_TRACKING_GROUP_ID) console.log('[LINE-TRACKING] WARNING: Invalid LINE_TRACKING_GROUP_ID env="' + cfg.LINE_TRACKING_GROUP_ID + '" -> falling back to auto Redis groupId');
  const memValid = sanitizeLineTargetId(rt.AUTO_LINE_TRACKING_GROUP_ID);
  if(memValid) return memValid;
  try{
    const g = await cfg.redis.get('bot:line_tracking_group_id');
    const rValid = sanitizeLineTargetId(g);
    if(rValid){
      rt.AUTO_LINE_TRACKING_GROUP_ID = rValid;
      return rt.AUTO_LINE_TRACKING_GROUP_ID;
    }
  } catch(e){}
  return '';
}
async function loadLineCanntAnswersGroupId(){
  try{
    const g = await cfg.redis.get('bot:line_canntanswers_group_id');
    const valid = sanitizeLineTargetId(g);
    if(valid){
      rt.AUTO_LINE_CANNTANSWERS_GROUP_ID = valid;
      if(!sanitizeLineTargetId(cfg.LINE_CANNTANSWERS_GROUP_ID)) rt.LAST_LINE_CANNTANSWERS.groupId = rt.AUTO_LINE_CANNTANSWERS_GROUP_ID;
    }
  } catch(e){}
}
async function saveLineCanntAnswersGroupId(groupId){
  try{
    const valid = sanitizeLineTargetId(groupId);
    if(!valid) return;
    rt.AUTO_LINE_CANNTANSWERS_GROUP_ID = valid;
    await cfg.redis.set('bot:line_canntanswers_group_id', rt.AUTO_LINE_CANNTANSWERS_GROUP_ID);
    rt.LAST_LINE_CANNTANSWERS.groupId = sanitizeLineTargetId(cfg.LINE_CANNTANSWERS_GROUP_ID) || rt.AUTO_LINE_CANNTANSWERS_GROUP_ID;
    console.log('[LINE-CANNTANSWERS] Saved auto groupId=' + rt.AUTO_LINE_CANNTANSWERS_GROUP_ID);
  } catch(e){ console.log('saveLineCanntAnswersGroupId error', e.message); }
}
async function getEffectiveLineCanntAnswersGroupId(){
  const envValid = sanitizeLineTargetId(cfg.LINE_CANNTANSWERS_GROUP_ID);
  if(envValid) return envValid;
  if(cfg.LINE_CANNTANSWERS_GROUP_ID) console.log('[LINE-CANNTANSWERS] WARNING: Invalid LINE_CANNTANSWERS_GROUP_ID env="' + cfg.LINE_CANNTANSWERS_GROUP_ID + '" -> falling back to auto Redis groupId');
  const memValid = sanitizeLineTargetId(rt.AUTO_LINE_CANNTANSWERS_GROUP_ID);
  if(memValid) return memValid;
  try{
    const g = await cfg.redis.get('bot:line_canntanswers_group_id');
    const rValid = sanitizeLineTargetId(g);
    if(rValid){
      rt.AUTO_LINE_CANNTANSWERS_GROUP_ID = rValid;
      return rt.AUTO_LINE_CANNTANSWERS_GROUP_ID;
    }
  } catch(e){}
  return '';
}

async function sendOrderToLineGroup(summaryText, order, opts){
  const nowStr = new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' });
  try{
    if(!summaryText) return { ok: false, reason: 'empty_summary' };
    const force = !!(opts && opts.force);
    const prefix = (opts && opts.prefix) ? String(opts.prefix) : '';
    if(!force && order && order.lineSent) return { ok: true, skipped: true };
    const targetGroupId = await getEffectiveLineGroupId();
    if(!cfg.LINE_CHANNEL_ACCESS_TOKEN){
      rt.LAST_LINE = { time: nowStr, status: 'ข้าม (ยังไม่ได้ใส่ LINE_CHANNEL_ACCESS_TOKEN)', groupId: targetGroupId || '-', detail: 'missing token' };
      console.log('[LINE] skipped: missing LINE_CHANNEL_ACCESS_TOKEN');
      return { ok: false, reason: 'missing_token' };
    }
    if(!targetGroupId){
      rt.LAST_LINE = { time: nowStr, status: 'ข้าม (ยังไม่มี Group ID — เชิญบอทเข้ากลุ่ม LINE หรือใส่ LINE_GROUP_ID)', groupId: '-', detail: 'missing group_id' };
      console.log('[LINE] skipped: missing LINE_GROUP_ID');
      return { ok: false, reason: 'missing_group_id' };
    }
    const fullText = prefix ? (prefix + '\n' + String(summaryText)) : String(summaryText);
    const res = await fetch('https://api.line.me/v2/bot/message/push', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + cfg.LINE_CHANNEL_ACCESS_TOKEN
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
      rt.LAST_LINE = { time: nowStr, status: 'ส่งไม่สำเร็จ ❌', groupId: targetGroupId, detail: errDetail };
      console.log('[LINE] push error', res.status, errDetail);
      return { ok: false, error: errDetail };
    }
    if(order) order.lineSent = true;
    rt.STATS.lineSent = (rt.STATS.lineSent || 0) + 1;
    stateMod.saveStats();
    rt.LAST_LINE = { time: nowStr, status: 'ส่งเข้ากลุ่ม LINE สำเร็จ ✅', groupId: targetGroupId, detail: fullText.slice(0, 80).replace(/\n/g, ' ') };
    console.log('[LINE] Order summary pushed OK to group=' + targetGroupId);
    return { ok: true };
  } catch(e){
    rt.LAST_LINE = { time: nowStr, status: 'ส่งไม่สำเร็จ (network)', groupId: cfg.LINE_GROUP_ID || rt.AUTO_LINE_GROUP_ID || '-', detail: e.message };
    console.log('[LINE] push fail', e.message);
    return { ok: false, error: e.message };
  }
}
async function sendLineAlert(alertText){
  return await sendOrderToLineGroup(alertText, null, { force: true });
}

function clearPendingLineOrderTimer(senderId){
  const sid = String(senderId || '');
  if(rt.LINE_ORDER_TIMERS.has(sid)){
    clearTimeout(rt.LINE_ORDER_TIMERS.get(sid));
    rt.LINE_ORDER_TIMERS.delete(sid);
  }
}
async function removePendingLineOrder(senderId, forceRedis){
  const sid = String(senderId || '');
  if(!sid) return;
  clearPendingLineOrderTimer(sid);
  const hadLocal = rt.PENDING_LINE_ORDERS.delete(sid);
  if(hadLocal || forceRedis){
    try{ await cfg.redis.hdel(cfg.PENDING_LINE_ORDER_KEY, sid); } catch(e){ console.log('[LINE-DELAY] hdel err', e.message); }
  }
}
function armPendingLineOrderTimer(senderId, payload){
  const sid = String(senderId || '');
  if(!sid || !payload) return;
  clearPendingLineOrderTimer(sid);
  const remaining = Math.max(1000, (Number(payload.sendAt || 0) - Date.now()));
  const delay = Math.min(remaining, 2147483000);
  rt.LINE_ORDER_TIMERS.set(sid, setTimeout(function(){
    rt.LINE_ORDER_TIMERS.delete(sid);
    flushPendingLineOrderIfDue(sid, payload.createdAt);
  }, delay));
}
async function schedulePendingLineOrder(senderId, order, summaryText, opts){
  const sid = String(senderId || '');
  if(!sid || !summaryText) return { ok: false, reason: 'empty_summary' };
  if(cfg.LINE_ORDER_DELAY_MS <= 0){
    await removePendingLineOrder(sid, !!(order && order.linePending));
    if(order){ order.linePending = false; order.linePendingAt = 0; }
    return await sendOrderToLineGroup(summaryText, order, opts || null);
  }
  const now = Date.now();
  const payload = {
    summary: String(summaryText),
    prefix: (opts && opts.prefix) ? String(opts.prefix) : '',
    force: !!(opts && opts.force),
    sendAt: now + cfg.LINE_ORDER_DELAY_MS,
    createdAt: now,
    doneAt: Number((order && order.doneAt) || now),
    retries: 0
  };
  if(order){
    order.lineSent = false;
    order.linePending = true;
    order.linePendingAt = now;
  }
  rt.PENDING_LINE_ORDERS.set(sid, payload);
  armPendingLineOrderTimer(sid, payload);
  try{
    await cfg.redis.hset(cfg.PENDING_LINE_ORDER_KEY, { [sid]: JSON.stringify(payload) });
  } catch(e){
    console.log('[LINE-DELAY] hset err', e.message);
  }
  const waitLabel = cfg.LINE_ORDER_DELAY_MS >= 60000 ? (Math.round(cfg.LINE_ORDER_DELAY_MS / 60000) + ' นาที') : (Math.round(cfg.LINE_ORDER_DELAY_MS / 1000) + ' วินาที');
  const nowStr = new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' });
  const activeGrp = sanitizeLineTargetId(cfg.LINE_GROUP_ID) || sanitizeLineTargetId(rt.AUTO_LINE_GROUP_ID) || '-';
  rt.LAST_LINE = {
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
  const currentPending = rt.PENDING_LINE_ORDERS.get(sid);
  if(!currentPending || (expectedCreatedAt && currentPending.createdAt !== expectedCreatedAt)){
    return;
  }
  if(rt.chatBatchLock.has(sid) || rt.chatBatchTimers.has(sid)){
    clearPendingLineOrderTimer(sid);
    rt.LINE_ORDER_TIMERS.set(sid, setTimeout(function(){
      rt.LINE_ORDER_TIMERS.delete(sid);
      flushPendingLineOrderIfDue(sid, expectedCreatedAt);
    }, 35 * 1000));
    console.log('[LINE-DELAY] Customer is typing/batching -> deferred 35s customer=' + sid);
    return;
  }
  if(await stateMod.isBotPaused(sid)){
    console.log('[LINE-DELAY] Skipped (bot paused) customer=' + sid);
    await removePendingLineOrder(sid, true);
    return;
  }
  rt.chatBatchLock.add(sid);
  try{
    const pending = rt.PENDING_LINE_ORDERS.get(sid);
    if(!pending || (expectedCreatedAt && pending.createdAt !== expectedCreatedAt)){
      return;
    }
    if(Date.now() < Number(pending.sendAt || 0) - 1000){
      armPendingLineOrderTimer(sid, pending);
      return;
    }
    const st = await stateMod.getState(sid);
    const o = st.order || {};
    const changedOrCancelled = !!o.declined || o.stage !== 'done' || (!pending.force && !!o.lineSent) || (o.doneAt && pending.doneAt && Number(o.doneAt) !== Number(pending.doneAt));
    if(changedOrCancelled){
      console.log('[LINE-DELAY] Cancelled before push (stage=' + o.stage + ' declined=' + (!!o.declined) + ' lineSent=' + (!!o.lineSent) + ') customer=' + sid);
      await removePendingLineOrder(sid, true);
      o.linePending = false;
      o.linePendingAt = 0;
      await stateMod.saveState(sid, st, { silent: true });
      return;
    }
    const summaryToSend = pending.summary || parsers.formatOrderSummary(o);
    const r = await sendOrderToLineGroup(summaryToSend, o, { force: !!pending.force, prefix: pending.prefix || '' });
    if(r && r.ok){
      await removePendingLineOrder(sid, true);
      o.lineSent = true;
      o.linePending = false;
      o.linePendingAt = 0;
      await stateMod.saveState(sid, st, { silent: true });
      console.log('[LINE-DELAY] Delayed LINE push completed OK customer=' + sid);
      return;
    }
    const isPermanentSkip = r && (r.reason === 'missing_token' || r.reason === 'missing_group_id' || r.reason === 'empty_summary');
    if(!isPermanentSkip && (pending.retries || 0) < 3){
      pending.retries = (pending.retries || 0) + 1;
      pending.sendAt = Date.now() + 60 * 1000;
      rt.PENDING_LINE_ORDERS.set(sid, pending);
      armPendingLineOrderTimer(sid, pending);
      console.log('[LINE-DELAY] Push failed -> retry #' + pending.retries + ' in 60s customer=' + sid);
      return;
    }
    await removePendingLineOrder(sid, true);
    o.linePending = false;
    o.linePendingAt = 0;
    await stateMod.saveState(sid, st, { silent: true });
  } catch(err){
    console.log('[LINE-DELAY] flush err customer=' + sid, err.message);
  } finally {
    rt.chatBatchLock.delete(sid);
  }
}
async function scanPendingLineOrdersOnBoot(){
  try{
    const raw = await cfg.redis.hgetall(cfg.PENDING_LINE_ORDER_KEY);
    if(!raw || typeof raw !== 'object') return;
    const now = Date.now();
    for(const sid of Object.keys(raw)){
      let payload = raw[sid];
      if(typeof payload === 'string'){
        try{ payload = JSON.parse(payload); } catch(e){ payload = null; }
      }
      if(!payload || !payload.summary || !payload.sendAt){
        try{ await cfg.redis.hdel(cfg.PENDING_LINE_ORDER_KEY, sid); } catch(e){}
        continue;
      }
      rt.PENDING_LINE_ORDERS.set(sid, payload);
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
async function sendSlipToLineGroup(slipInfo, order, senderId, opts){
  const nowStr = new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' });
  try{
    const targetGroupId = await getEffectiveLineSlipGroupId();
    if(!cfg.LINE_SLIP_CHANNEL_ACCESS_TOKEN){
      rt.LAST_LINE_SLIP = { time: nowStr, status: 'ข้าม (ยังไม่ได้ใส่ LINE_SLIP_CHANNEL_ACCESS_TOKEN)', groupId: targetGroupId || '-', detail: 'missing token' };
      console.log('[LINE-SLIP] skipped: missing LINE_SLIP_CHANNEL_ACCESS_TOKEN');
      return { ok: false, reason: 'missing_token' };
    }
    if(!targetGroupId){
      rt.LAST_LINE_SLIP = { time: nowStr, status: 'ข้าม (ยังไม่มี Group ID — เชิญบอท โทนี่ ส่งสลิป เข้ากลุ่มแล้วพิมพ์ทัก 1 ครั้ง หรือใส่ LINE_SLIP_GROUP_ID)', groupId: '-', detail: 'missing group_id' };
      console.log('[LINE-SLIP] skipped: missing LINE_SLIP_GROUP_ID');
      return { ok: false, reason: 'missing_group_id' };
    }
    const expectedTotal = (opts && typeof opts.expectedTotal === 'number') ? opts.expectedTotal : Number((order && order.total) || 0);
    const slipAmt = (slipInfo && slipInfo.amount !== null && slipInfo.amount !== undefined) ? slipInfo.amount : null;
    const pageIdForName = (opts && opts.pageId) || (order && order.pageId) || rt.LAST_PAGE_ID || '';
    const fbName = await fbMod.getFacebookUserName(senderId, order, pageIdForName);
    const custName = fbName || ((order && order.name) ? addrMod.cleanName(order.name) : '-');
    const displayPhone = (order && order.phone) ? order.phone : '-';
    const displayProd = (order && order.qty) ? (parsers.formatCodesByProduct(order.codes, order.colors, order) + ' (' + order.qty + ' ชุด)') : '-';
    const caption = 'ชื่อเฟส: ' + custName
      + '\n\nเบอร์: ' + displayPhone
      + '\n\nสินค้า: ' + displayProd
      + '\n\nยอดสลิป: ' + (slipAmt !== null ? (slipAmt + ' บาท') : 'อ่านไม่ออก')
      + (expectedTotal > 0 ? (' | ยอดออเดอร์: ' + expectedTotal + ' บาท') : '')
      + '\n\nบัญชีปลายทาง: ' + (slipInfo && slipInfo.recipientMatch ? 'ตรง (พิพัฒน์ รู้ประกอบกิจ) ✅' : ('ตรวจสอบอีกครั้ง (' + ((slipInfo && slipInfo.recipientText) || '-') + ')'));

    // ใช้ proxy-url ของ Render ก่อน (ลงท้าย .jpg/.png แน่นอน LINE ดึงรูปได้ 100% ไม่ติดบล็อก fbcdn) และมี fb-url เป็นตัวสำรอง
    const proxyUrl = (slipInfo && slipInfo.slipCacheId && rt.TEMP_SLIP_CACHE.has(slipInfo.slipCacheId) && cfg.BASE_URL && /^https:\/\//i.test(cfg.BASE_URL)) ? (cfg.BASE_URL + '/slip-img/' + encodeURIComponent(slipInfo.slipCacheId)) : '';
    const directUrl = (slipInfo && slipInfo.imageUrl && /^https:\/\//i.test(slipInfo.imageUrl) && slipInfo.imageUrl.length <= 1950) ? slipInfo.imageUrl : '';
    const urlsToTry = [];
    if(proxyUrl) urlsToTry.push({ mode: 'proxy-url', url: proxyUrl });
    if(directUrl) urlsToTry.push({ mode: 'fb-url', url: directUrl });

    async function pushMessages(messages){
      const res = await fetch('https://api.line.me/v2/bot/message/push', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + cfg.LINE_SLIP_CHANNEL_ACCESS_TOKEN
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
        rt.STATS.lineSlipSent = (rt.STATS.lineSlipSent || 0) + 1;
        stateMod.saveStats();
        rt.LAST_LINE_SLIP = { time: nowStr, status: 'ส่งสลิปเข้ากลุ่ม LINE สำเร็จ ✅ (' + item.mode + ')', groupId: targetGroupId, detail: custName + ' | ยอด ' + (slipAmt !== null ? slipAmt : '-') };
        console.log('[LINE-SLIP] Slip image+caption pushed OK (' + item.mode + ') to group=' + targetGroupId);
        return { ok: true, mode: item.mode };
      }
      lastErr = r.detail;
      console.log('[LINE-SLIP] push image error (' + item.mode + ') to=' + targetGroupId, r.status, r.detail);
    }

    // สำรองสุดท้าย: ถ้ารูปส่งไม่ได้ทั้ง 2 ทาง ให้ส่งข้อความแจ้งเตือนพร้อมรายละเอียดเข้ากลุ่มสลิปแทน
    const rFallback = await pushMessages([{ type: 'text', text: caption.slice(0, 4900) }]);
    if(rFallback.ok){
      rt.STATS.lineSlipSent = (rt.STATS.lineSlipSent || 0) + 1;
      stateMod.saveStats();
      rt.LAST_LINE_SLIP = { time: nowStr, status: 'ส่งข้อความสลิปสำเร็จ (รูปติดขัด: ' + (lastErr || 'no url') + ')', groupId: targetGroupId, detail: custName };
      return { ok: true, mode: 'text-only' };
    }
    rt.LAST_LINE_SLIP = { time: nowStr, status: 'ส่งไม่สำเร็จ ❌', groupId: targetGroupId, detail: rFallback.detail || lastErr };
    console.log('[LINE-SLIP] fallback push error to=' + targetGroupId, rFallback.detail);
    return { ok: false, error: rFallback.detail || lastErr };
  } catch(e){
    rt.LAST_LINE_SLIP = { time: nowStr, status: 'ส่งไม่สำเร็จ (network)', groupId: cfg.LINE_SLIP_GROUP_ID || rt.AUTO_LINE_SLIP_GROUP_ID || '-', detail: e.message };
    console.log('[LINE-SLIP] push fail', e.message);
    return { ok: false, error: e.message };
  }
}
async function sendTrackingToLineGroup(senderId, order, opts){
  const nowStr = new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' });
  try{
    const targetGroupId = await getEffectiveLineTrackingGroupId();
    const trackProfile = await stateMod.getTrackingProfile(senderId);
    const extraPhone = (opts && opts.phone) ? String(opts.phone).trim() : '';
    const phone = extraPhone || (order && order.phone) || (trackProfile && trackProfile.phone) || '';
    const rawDateText = (opts && opts.dateText)
      || (order && order.addressDateText)
      || (trackProfile && trackProfile.addressDateText)
      || (order && order.addressSentAt ? parsers.formatThaiShortDate(order.addressSentAt) : '')
      || (trackProfile && trackProfile.addressSentAt ? parsers.formatThaiShortDate(trackProfile.addressSentAt) : '')
      || (order && order.doneAt ? parsers.formatThaiShortDate(order.doneAt) : '');
    let line1 = phone;
    if(!line1){
      const pageIdForName = (opts && opts.pageId) || (order && order.pageId) || rt.LAST_PAGE_ID || '';
      const fbName = await fbMod.getFacebookUserName(senderId, order, pageIdForName);
      line1 = fbName || (order && order.name ? addrMod.cleanName(order.name) : '') || (trackProfile && trackProfile.name ? addrMod.cleanName(trackProfile.name) : '') || 'ไม่พบเบอร์';
    }
    const line2 = rawDateText ? (rawDateText + ' ' + cfg.LINE_TRACKING_PAGE_NAME) : ('ไม่พบวันที่ ' + cfg.LINE_TRACKING_PAGE_NAME);
    const msgText = line1 + '\n' + line2 + '\nขอเลขพัสดุจ้า';

    const rPush = await pushTextToLineTrackingGroup(msgText, 'ส่งแจ้งตามของสำเร็จ ✅', '[LINE-TRACKING]', targetGroupId);
    rPush.hasPhone = !!phone;
    rPush.msgText = msgText;
    return rPush;
  } catch(e){
    rt.LAST_LINE_TRACKING = { time: nowStr, status: 'ส่งไม่สำเร็จ (network)', groupId: cfg.LINE_TRACKING_GROUP_ID || rt.AUTO_LINE_TRACKING_GROUP_ID || '-', detail: e.message };
    console.log('[LINE-TRACKING] push fail', e.message);
    return { ok: false, error: e.message, hasPhone: false };
  }
}
async function pushTextToLineTrackingGroup(msgText, okLabel, logTag, preResolvedGroupId){
  const nowStr = new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' });
  const targetGroupId = (typeof preResolvedGroupId === 'string') ? preResolvedGroupId : await getEffectiveLineTrackingGroupId();
  if(!cfg.LINE_TRACKING_CHANNEL_ACCESS_TOKEN){
    rt.LAST_LINE_TRACKING = { time: nowStr, status: 'ข้าม (ยังไม่ได้ใส่ LINE_TRACKING_CHANNEL_ACCESS_TOKEN)', groupId: targetGroupId || '-', detail: msgText.replace(/\n/g, ' | ') };
    console.log(logTag + ' skipped: missing LINE_TRACKING_CHANNEL_ACCESS_TOKEN');
    return { ok: false, reason: 'missing_token' };
  }
  if(!targetGroupId){
    rt.LAST_LINE_TRACKING = { time: nowStr, status: 'ข้าม (ยังไม่มี Group ID — เชิญบอท บี้ ตามของ เข้ากลุ่มแล้วพิมพ์ทัก 1 ครั้ง หรือใส่ LINE_TRACKING_GROUP_ID)', groupId: '-', detail: msgText.replace(/\n/g, ' | ') };
    console.log(logTag + ' skipped: missing LINE_TRACKING_GROUP_ID');
    return { ok: false, reason: 'missing_group_id' };
  }
  const res = await fetch('https://api.line.me/v2/bot/message/push', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer ' + cfg.LINE_TRACKING_CHANNEL_ACCESS_TOKEN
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
    rt.LAST_LINE_TRACKING = { time: nowStr, status: 'ส่งไม่สำเร็จ ❌', groupId: targetGroupId, detail: errDetail };
    console.log(logTag + ' push error', res.status, errDetail);
    return { ok: false, error: errDetail };
  }
  rt.STATS.lineTrackingSent = (rt.STATS.lineTrackingSent || 0) + 1;
  stateMod.saveStats();
  rt.LAST_LINE_TRACKING = { time: nowStr, status: okLabel, groupId: targetGroupId, detail: String(msgText || '').replace(/\n/g, ' | ') };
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
    rt.LAST_LINE_TRACKING = { time: nowStr, status: 'ส่งไม่สำเร็จ (network)', groupId: cfg.LINE_TRACKING_GROUP_ID || rt.AUTO_LINE_TRACKING_GROUP_ID || '-', detail: e.message };
    console.log('[LINE-TRACKING-FIX] push fail', e.message);
    return { ok: false, error: e.message };
  }
}
async function sendCanntAnswersToLineGroup(senderId, order, questionText, pageId){
  const nowStr = new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' });
  try{
    const targetGroupId = await getEffectiveLineCanntAnswersGroupId();
    const pid = pageId || (order && order.pageId) || rt.LAST_PAGE_ID || '';
    const fbName = (await fbMod.getFacebookUserName(senderId, order, pid)) || ((order && order.name) ? addrMod.cleanName(order.name) : '') || senderId || '-';
    const pageName = await fbMod.getFacebookPageName(pid);
    const cleanQ = String(questionText || '').trim().slice(0, 1000) || '-';
    const msgText = 'ชื่อเฟส: ' + fbName
      + '\n\nชื่อเพจ: ' + pageName
      + '\n\nคำถาม: ' + cleanQ;

    if(!cfg.LINE_CANNTANSWERS_CHANNEL_ACCESS_TOKEN){
      rt.LAST_LINE_CANNTANSWERS = { time: nowStr, status: 'ข้าม (ยังไม่ได้ใส่ LINE_CANNTANSWERS_CHANNEL_ACCESS_TOKEN)', groupId: targetGroupId || '-', detail: msgText.replace(/\n/g, ' | ') };
      console.log('[LINE-CANNTANSWERS] skipped: missing LINE_CANNTANSWERS_CHANNEL_ACCESS_TOKEN');
      return { ok: false, reason: 'missing_token' };
    }
    if(!targetGroupId){
      rt.LAST_LINE_CANNTANSWERS = { time: nowStr, status: 'ข้าม (ยังไม่มี Group ID — เชิญบอทเข้ากลุ่มแล้วพิมพ์ทัก 1 ครั้ง หรือใส่ LINE_CANNTANSWERS_GROUP_ID)', groupId: '-', detail: msgText.replace(/\n/g, ' | ') };
      console.log('[LINE-CANNTANSWERS] skipped: missing LINE_CANNTANSWERS_GROUP_ID');
      return { ok: false, reason: 'missing_group_id' };
    }
    const res = await fetch('https://api.line.me/v2/bot/message/push', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + cfg.LINE_CANNTANSWERS_CHANNEL_ACCESS_TOKEN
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
      rt.LAST_LINE_CANNTANSWERS = { time: nowStr, status: 'ส่งไม่สำเร็จ ❌', groupId: targetGroupId, detail: errDetail };
      console.log('[LINE-CANNTANSWERS] push error to=' + targetGroupId, res.status, errDetail);
      return { ok: false, error: errDetail };
    }
    rt.STATS.lineCanntAnswersSent = (rt.STATS.lineCanntAnswersSent || 0) + 1;
    stateMod.saveStats();
    rt.LAST_LINE_CANNTANSWERS = { time: nowStr, status: 'ส่งแจ้งตอบไม่ได้สำเร็จ ✅', groupId: targetGroupId, detail: fbName + ' | ' + cleanQ.slice(0, 60).replace(/\n/g, ' ') };
    console.log('[LINE-CANNTANSWERS] Pushed OK to group=' + targetGroupId + ' -> ' + msgText.replace(/\n/g, ' | '));
    return { ok: true };
  } catch(e){
    rt.LAST_LINE_CANNTANSWERS = { time: nowStr, status: 'ส่งไม่สำเร็จ (network)', groupId: cfg.LINE_CANNTANSWERS_GROUP_ID || rt.AUTO_LINE_CANNTANSWERS_GROUP_ID || '-', detail: e.message };
    console.log('[LINE-CANNTANSWERS] push fail', e.message);
    return { ok: false, error: e.message };
  }
}

Object.assign(exports, {
  sanitizeLineTargetId,
  loadLineGroupId,
  saveLineGroupId,
  getEffectiveLineGroupId,
  loadLineSlipGroupId,
  saveLineSlipGroupId,
  getEffectiveLineSlipGroupId,
  loadLineTrackingGroupId,
  saveLineTrackingGroupId,
  getEffectiveLineTrackingGroupId,
  loadLineCanntAnswersGroupId,
  saveLineCanntAnswersGroupId,
  getEffectiveLineCanntAnswersGroupId,
  sendOrderToLineGroup,
  sendLineAlert,
  clearPendingLineOrderTimer,
  removePendingLineOrder,
  armPendingLineOrderTimer,
  schedulePendingLineOrder,
  flushPendingLineOrderIfDue,
  scanPendingLineOrdersOnBoot,
  sendSlipToLineGroup,
  sendTrackingToLineGroup,
  pushTextToLineTrackingGroup,
  sendTrackingPhoneCorrectionToLineGroup,
  sendCanntAnswersToLineGroup
});
