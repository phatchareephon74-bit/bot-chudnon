'use strict';

const cfg = require('./config');
const rt = require('./runtime');
const parsers = require('./parsers');
const addrMod = require('./address');
const fbMod = require('./facebook');
const lineMod = require('./line');

async function getState(senderId){
  const sid = String(senderId || '');
  const cached = rt.STATE_MEM_CACHE.get(sid);
  if(cached && (Date.now() - cached.at < cfg.STATE_CACHE_TTL_MS)){
    return rt.cloneStateObj(cached.state);
  }
  try{
    const data = await cfg.redis.get('chat:' + sid);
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
    rt.setBoundedMap(rt.STATE_MEM_CACHE, sid, { state: rt.cloneStateObj(result), at: Date.now() });
    return result;
  } catch(e){
    console.log('redis get error', e.message);
    return { history: [], order: { qty: 0, codes: [], stage: 'idle' } };
  }
}
function clearPhoneConfirmTimer(senderId){
  const sid = String(senderId || '');
  if(rt.PHONE_CONFIRM_TIMERS.has(sid)){
    clearTimeout(rt.PHONE_CONFIRM_TIMERS.get(sid));
    rt.PHONE_CONFIRM_TIMERS.delete(sid);
  }
}
function schedulePhoneConfirmTimer(senderId, askedAt){
  const sid = String(senderId || '');
  if(!sid || !askedAt) return;
  clearPhoneConfirmTimer(sid);
  const remaining = Math.max(1000, (askedAt + cfg.PHONE_CONFIRM_TIMEOUT_MS) - Date.now());
  // ป้องกัน Node setTimeout overflow (สูงสุด ~24.8 วัน)
  const delay = Math.min(remaining, 2147483000);
  rt.PHONE_CONFIRM_TIMERS.set(sid, setTimeout(function(){
    rt.PHONE_CONFIRM_TIMERS.delete(sid);
    finalizePendingPhoneConfirmIfDue(sid, askedAt);
  }, delay));
}
async function trackPendingPhoneConfirm(senderId, order){
  const sid = String(senderId || '');
  if(!sid || !order) return;
  // เฉพาะพื้นที่ห่างไกล: หากลูกค้าไม่ตอบรับเช็คเบอร์โทร ไม่ต้องนับเวลาและไม่ต้องสรุปงานอัตโนมัติ
  const isRemoteOrder = !!(order.remote || parsers.isRemote(order.address || ''));
  const waiting = (order.stage === 'await_phone_confirm' || order.stage === 'await_backup_phone_after_call') && !order.declined && !isRemoteOrder;
  if(waiting){
    if(!order.phoneConfirmAskedAt) order.phoneConfirmAskedAt = Date.now();
    const isNewOrChanged = rt.PHONE_CONFIRM_DEADLINES.get(sid) !== order.phoneConfirmAskedAt;
    if(isNewOrChanged){
      rt.PHONE_CONFIRM_DEADLINES.set(sid, order.phoneConfirmAskedAt);
      schedulePhoneConfirmTimer(sid, order.phoneConfirmAskedAt);
      try{ await cfg.redis.hset(cfg.PENDING_PHONE_CONFIRM_KEY, { [sid]: String(order.phoneConfirmAskedAt) }); } catch(e){ console.log('[PHONE-24H] hset err', e.message); }
    } else if(!rt.PHONE_CONFIRM_TIMERS.has(sid)){
      schedulePhoneConfirmTimer(sid, order.phoneConfirmAskedAt);
    }
  } else {
    if(order.phoneConfirmAskedAt) order.phoneConfirmAskedAt = 0;
    if(rt.PHONE_CONFIRM_DEADLINES.has(sid) || rt.PHONE_CONFIRM_TIMERS.has(sid)){
      await removePendingPhoneConfirm(sid);
    }
  }
}
async function removePendingPhoneConfirm(senderId){
  const sid = String(senderId || '');
  if(!sid) return;
  clearPhoneConfirmTimer(sid);
  rt.PHONE_CONFIRM_DEADLINES.delete(sid);
  try{ await cfg.redis.hdel(cfg.PENDING_PHONE_CONFIRM_KEY, sid); } catch(e){ console.log('[PHONE-24H] hdel err', e.message); }
}
async function finalizePendingPhoneConfirmIfDue(senderId, expectedAskedAt){
  const sid = String(senderId || '');
  if(!sid) return;
  if(rt.chatBatchLock.has(sid) || rt.chatBatchTimers.has(sid)){
    // ลูกค้ากำลังพิมพ์หรือระบบกำลังประมวลผลอยู่ รออีก 10 วินาทีแล้วค่อยเช็คใหม่
    clearPhoneConfirmTimer(sid);
    rt.PHONE_CONFIRM_TIMERS.set(sid, setTimeout(function(){
      rt.PHONE_CONFIRM_TIMERS.delete(sid);
      finalizePendingPhoneConfirmIfDue(sid, expectedAskedAt);
    }, 10 * 1000));
    return;
  }
  if(await isBotPaused(sid)) return;
  rt.chatBatchLock.add(sid);
  try{
    const st = await getState(sid);
    const o = st.order || {};
    const isRemoteOrder = !!(o.remote || parsers.isRemote(o.address || ''));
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
    const askedAt = Number(o.phoneConfirmAskedAt || expectedAskedAt || rt.PHONE_CONFIRM_DEADLINES.get(sid) || 0);
    if(!askedAt || (Date.now() - askedAt < cfg.PHONE_CONFIRM_TIMEOUT_MS - 1000)){
      if(askedAt) schedulePhoneConfirmTimer(sid, askedAt);
      return;
    }
    await removePendingPhoneConfirm(sid);
    o.phoneConfirmAskedAt = 0;
    if(!o.payment) o.payment = o.slipVerified ? 'transfer' : 'cod';
    if(!o.qty) o.qty = (o.codes ? o.codes.length : 0) + (o.colors ? o.colors.length : 0) + (o.dressColors ? o.dressColors.length : 0) + (o.krajomQty || 0);
    if(!o.total && o.qty) o.total = parsers.calcOrderTotal(o).total;
    const waitLabel = cfg.PHONE_CONFIRM_TIMEOUT_MS >= 3600000 ? (Math.round(cfg.PHONE_CONFIRM_TIMEOUT_MS / 3600000) + ' ชม.') : (Math.round(cfg.PHONE_CONFIRM_TIMEOUT_MS / 60000) + ' นาที');
    console.log('[PHONE-24H] Timeout (' + waitLabel + ') reached -> auto finalizing order for customer=' + sid);
    await finalizeCompletedOrder(sid, st, '[ครบกำหนด ' + waitLabel + ' ไม่ตอบยืนยันเบอร์ - สรุปงานอัตโนมัติ]', o.pageId || rt.LAST_PAGE_ID, o.isLineUpdate ? { force: true, prefix: o.isLineUpdate } : null);
    o.isLineUpdate = '';
    await saveState(sid, st);
  } catch(err){
    console.log('[PHONE-24H] finalize err customer=' + sid, err.message);
  } finally {
    rt.chatBatchLock.delete(sid);
  }
}
async function scanExpiredPhoneConfirmations(){
  try{
    let mapObj = {};
    try{
      const raw = await cfg.redis.hgetall(cfg.PENDING_PHONE_CONFIRM_KEY);
      if(raw && typeof raw === 'object') mapObj = raw;
    } catch(e){ console.log('[PHONE-24H] hgetall err', e.message); }
    for(const [k, v] of rt.PHONE_CONFIRM_DEADLINES.entries()){
      if(!mapObj[k]) mapObj[k] = String(v);
    }
    const now = Date.now();
    for(const sid of Object.keys(mapObj)){
      const askedAt = Number(mapObj[sid]) || 0;
      if(!askedAt){
        await removePendingPhoneConfirm(sid);
        continue;
      }
      rt.PHONE_CONFIRM_DEADLINES.set(sid, askedAt);
      if(now - askedAt >= cfg.PHONE_CONFIRM_TIMEOUT_MS){
        await finalizePendingPhoneConfirmIfDue(sid, askedAt);
      } else if(!rt.PHONE_CONFIRM_TIMERS.has(sid)){
        schedulePhoneConfirmTimer(sid, askedAt);
      }
    }
  } catch(e){
    console.log('[PHONE-24H] scan err', e.message);
  }
}

async function saveState(senderId, state, opts){
  try{
    const sid = String(senderId || '');
    const silent = !!(opts && opts.silent);
    const lastHist = state.history && state.history.length ? state.history[state.history.length - 1] : null;
    if(!silent && lastHist && lastHist.role === 'model' && !state.order.declined && !String(lastHist.text || '').includes('ไม่ตอบ')){
      const minBotTime = (state.order.lastUserMsgAt || rt.LAST_USER_MSG_AT.get(sid) || 0) + 1;
      const recordedBotTime = Math.max(Date.now(), rt.LAST_BOT_REPLY_AT.get(sid) || 0, minBotTime);
      state.order.lastBotReplyAt = recordedBotTime;
      rt.setBoundedMap(rt.LAST_BOT_REPLY_AT, sid, recordedBotTime);
    }
    await trackPendingPhoneConfirm(sid, state.order);
    if(state.order && (rt.PENDING_LINE_ORDERS.has(sid) || state.order.linePending) && (state.order.stage !== 'done' || state.order.declined || state.order.lineSent)){
      const hadPendingFlag = !!state.order.linePending;
      state.order.linePending = false;
      state.order.linePendingAt = 0;
      await lineMod.removePendingLineOrder(sid, hadPendingFlag);
    }
    const compactState = { history: (state.history || []).slice(-14), order: state.order || { qty: 0, codes: [], stage: 'idle' } };
    const serialized = JSON.stringify(compactState);
    const prevCached = rt.STATE_MEM_CACHE.get(sid);
    rt.setBoundedMap(rt.STATE_MEM_CACHE, sid, { state: rt.cloneStateObj(compactState), json: serialized, at: Date.now() });
    if(prevCached && prevCached.json === serialized){
      return;
    }
    await cfg.redis.set('chat:' + sid, serialized, { ex: cfg.MEMORY_SECONDS });
  } catch(e){ console.log('redis save error', e.message); }
}
function appendHistoryMerged(history, role, text){
  const clean = String(text || '').trim().slice(0, 600);
  if(!clean) return;
  const last = history.length ? history[history.length - 1] : null;
  const shouldKeepSeparate = role === 'model' && last && (
    clean.includes('ตรวจสอบเบอร์โทร') || clean.includes('***') ||
    String(last.text || '').includes('***') || String(last.text || '').includes('ตรวจสอบเบอร์โทร')
  );
  if(last && last.role === role && !shouldKeepSeparate){
    last.text = (String(last.text || '') + '\n' + clean).slice(-800);
  } else {
    history.push({ role: role, text: clean });
  }
}
function syncOrderPassively(order, role, rawText){
  if(!order || !rawText) return;
  const text = String(rawText).trim();
  if(!text) return;

  if(role === 'model'){
    // แอดมินส่งเลขพัสดุ / ขนส่ง / ข้อความถามว่าขนส่งโทรหาไหม -> เก็บเลขพัสดุ + ปิดการซ้ำรีวิว 10 นาที + เข้าสู่โหมดรอคำตอบเรื่องขนส่งโทรหา
    const adminTrk = parsers.extractTrackingNumber(text);
    const adminCourier = parsers.detectCourierName(text);
    if(adminTrk){
      order.trackingNumber = adminTrk;
      if(adminCourier) order.courier = adminCourier;
      order.trackingSentAt = Date.now();
    } else if(adminCourier && (text.includes('ขนส่ง') || text.includes('พัสดุ'))){
      order.courier = adminCourier;
    }
    if(parsers.isAdminCourierCallCheck(text)){
      order.skipReviewFollowup = true;
      order.stage = 'await_courier_call_reply';
      return;
    }
    if(parsers.isAdminTrackingMessage(text)){
      order.skipReviewFollowup = true;
      return;
    }
    // แอดมินพิมพ์แท็กส่งต่อกะ/ห้ามซ้ำ (เช่น "กะบ่าย", "รบกวนอย่าตอบกลับมานะคะ") -> ปิดการส่งรีวิวซ้ำ 10 นาทีทันที เพื่อให้แอดมินกะถัดไปมาสรุปงาน
    if(parsers.isAdminNoFollowupHandover(text)){
      order.skipReviewFollowup = true;
      order.reviewFollowupSent = true;
      return;
    }
    // แอดมินวางที่อยู่เดิมของลูกค้าไว้ในแชท (เพื่อถามว่า "ส่งที่เดิมไหมจ้ะ") -> ดึง ชื่อ/เบอร์/ที่อยู่ เก็บไว้รอให้บอทเดินขั้นตอนต่อทันทีเมื่อลูกค้าตอบ "คะ/ค่ะ"
    const pastedAddr = addrMod.extractAddressFromAdminPaste(text);
    if(pastedAddr && pastedAddr.address){
      order.adminPastedAddr = {
        name: pastedAddr.name,
        phone: pastedAddr.phone,
        phone2: pastedAddr.phone2,
        address: pastedAddr.address,
        at: Date.now()
      };
      if(order.stage !== 'done' || parsers.isAdminAskSameAddress(text)){
        if(pastedAddr.name) order.name = pastedAddr.name;
        if(pastedAddr.phone) order.phone = pastedAddr.phone;
        if(pastedAddr.phone2) order.phone2 = pastedAddr.phone2;
        order.address = pastedAddr.address;
        order.addressSpellChecked = false;
        order.remote = parsers.isRemote(pastedAddr.address);
        order.noMoo = false;
        order.addrAskCount = 0;
      }
    }
    if(parsers.isAdminAskSameAddress(text)){
      const wasDoneStage = (order.stage === 'done');
      if(order.adminPastedAddr && order.adminPastedAddr.address){
        if(order.adminPastedAddr.name) order.name = order.adminPastedAddr.name;
        if(order.adminPastedAddr.phone) order.phone = order.adminPastedAddr.phone;
        if(order.adminPastedAddr.phone2) order.phone2 = order.adminPastedAddr.phone2;
        order.address = order.adminPastedAddr.address;
        order.addressSpellChecked = false;
        order.remote = parsers.isRemote(order.address);
        order.noMoo = false;
        order.addrAskCount = 0;
      }
      if(wasDoneStage && !order.slipVerified){
        order.payment = '';
      }
      if(text.includes('เดิม')){
        order.usingOldAddress = true;
        order.addressConfirmPrompt = cfg.OLD_ADDRESS_CONFIRM_Q;
      }
      order.stage = 'await_address_image_confirm';
      order.declined = false;
      order.lineSent = false;
      order.capiSent = false;
      order.skipReviewFollowup = false;
      return;
    }
    // แอดมินพิมพ์สรุปงานเอง (รองรับทั้ง * เดี่ยว และ *** พร้อม End) -> ดึงรหัส/จำนวน/ยอด/วิธีจ่ายเก็บลง order ให้ครบ (กันเคสสรุปงานต่อแล้วกลายเป็น Cod 0!)
    const adminSum = addrMod.extractOrderFromAdminSummary(text);
    if(adminSum){
      const isClaimSummaryEcho = adminSum.isClaim || order.stage === 'await_claim_evidence' || !!order.isClaimCase;
      if(!isClaimSummaryEcho){
        addrMod.applyAdminSummaryToOrder(order, adminSum);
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
    if(parsers.isAdminClaimMessage(text)){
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
      const pInCheck = parsers.extractPhones(text);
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
  const phones = parsers.extractPhones(text);
  if(phones.length > 0){
    order.phone = phones[0];
    if(phones.length >= 2) order.phone2 = phones[1];
  }
  const hasAddr = addrMod.hasAddressMarker(text);
  if(hasAddr && (phones.length > 0 || text.split('\n').length >= 2 || text.length > 20)){
    const parsed = addrMod.extractNameAndAddress(text, order.name);
    if(parsed.name) order.name = parsed.name;
    if(parsed.address){
      order.address = parsed.address;
    order.addressSpellChecked = false;
      order.addressSentAt = Date.now();
      order.addressDateText = parsers.formatThaiShortDate(order.addressSentAt);
      order.remote = parsers.isRemote(order.address);
      order.noMoo = false;
      order.addrAskCount = 0;
    }
  } else if(order.address && text.length <= 25 && /(?:^|\s)(?:หมู่(?:ที่)?|ม\.)\s*\d+/.test(parsers.normalizeText(text))){
    order.address = addrMod.mergeAddressDetail(order.address, text, ['หมู่']);
  }

  // อัปเดตรหัส / สี / จำนวน หากลูกค้าเปลี่ยนหรือสั่งเพิ่มระหว่าง stop
  const swap = parsers.extractCodeReplacement(text);
  if(swap && order.codes && order.codes.length){
    const idx = order.codes.indexOf(swap.removeCode);
    if(idx !== -1) order.codes.splice(idx, 1, swap.addCode);
    else order.codes.push(swap.addCode);
    order.qty = order.codes.length + (order.colors ? order.colors.length : 0) + (order.dressColors ? order.dressColors.length : 0) + (order.krajomQty || 0);
    order.total = parsers.calcOrderTotal(order).total;
  } else {
    const codes = parsers.extractCodes(text, { keepDuplicates: true });
    if(codes.length > 0){
      const kInfo = parsers.extractKrajomOrder(text);
      if(parsers.isAddMore(text)){
        order.codes = (order.codes || []).concat(codes);
        if(kInfo.mentioned && !kInfo.remove && kInfo.qty > 0) order.krajomQty = (order.krajomQty || 0) + kInfo.qty;
      } else {
        order.codes = codes;
        order.colors = [];
        order.dressColors = [];
        order.krajomQty = (kInfo.mentioned && !kInfo.remove && kInfo.qty > 0) ? kInfo.qty : 0;
      }
      order.qty = order.codes.length + (order.colors ? order.colors.length : 0) + (order.dressColors ? order.dressColors.length : 0) + (order.krajomQty || 0);
      order.total = parsers.calcOrderTotal(order).total;
    } else if(!hasAddr && phones.length === 0){
      const qty = parsers.extractQty(text);
      if(qty && !parsers.isCOD(text) && !parsers.isTransfer(text)){
        if(parsers.isAddMore(text) && order.qty) order.qty = order.qty + qty;
        else if(!order.codes || !order.codes.length) order.qty = qty;
        order.total = parsers.calcOrderTotal(order).total;
      }
    }
  }

  if(!hasAddr && phones.length === 0){
    if(parsers.isTransfer(text)) order.payment = 'transfer';
    else if(parsers.isCOD(text)) order.payment = 'cod';
  }
}
async function recordPausedTurn(customerId, role, text, pageId){
  try{
    if(!customerId || !text) return;
    const state = await getState(customerId);
    if(pageId) state.order.pageId = pageId;
    appendHistoryMerged(state.history, role, text);
    syncOrderPassively(state.order, role, text);
    if(role === 'model' && parsers.isAdminAskSameAddress(text) && !state.order.address){
      const savedTp = await getTrackingProfile(customerId);
      if(savedTp && savedTp.address){
        if(savedTp.name && !state.order.name) state.order.name = savedTp.name;
        if(savedTp.phone && !state.order.phone) state.order.phone = savedTp.phone;
        if(savedTp.phone2 && !state.order.phone2) state.order.phone2 = savedTp.phone2;
        state.order.address = savedTp.address;
        state.order.addressSpellChecked = false;
        state.order.remote = parsers.isRemote(savedTp.address);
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

async function isBotPaused(senderId){
  const sid = String(senderId || '');
  const cached = rt.PAUSE_MEM_CACHE.get(sid);
  if(cached && (Date.now() - cached.at < cfg.PAUSE_CACHE_TTL_MS)){
    return cached.paused;
  }
  try{
    const val = await cfg.redis.get('bot:pause:' + sid);
    const paused = !!val;
    rt.setBoundedMap(rt.PAUSE_MEM_CACHE, sid, { paused: paused, at: Date.now() });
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
    rt.setBoundedMap(rt.PAUSE_MEM_CACHE, sid, { paused: true, at: Date.now() });
    rt.setBoundedMap(rt.ADMIN_HANDOVER_NO_FOLLOWUP, sid, Date.now());
    await cfg.redis.set('bot:pause:' + sid, String(Date.now()), { ex: cfg.MEMORY_SECONDS });
    clearReadFollowup(sid);
    await lineMod.removePendingLineOrder(sid);
    rt.LAST_CONTROL = { time: new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' }), action: 'ปิดบอทชั่วคราว 72 ชม. (' + label + ')', customerId: sid };
    console.log('[PAUSE] Admin paused bot (' + label + ') for customer=' + sid + ' for 72h');
  } catch(e){ console.log('pause set error', e.message); }
}
async function resumeBotForUser(senderId){
  try{
    const sid = String(senderId || '');
    rt.setBoundedMap(rt.PAUSE_MEM_CACHE, sid, { paused: false, at: Date.now() });
    rt.ADMIN_HANDOVER_NO_FOLLOWUP.delete(sid);
    await cfg.redis.del('bot:pause:' + sid);
    rt.LAST_CONTROL = { time: new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' }), action: 'เปิดบอทแล้ว (on)', customerId: sid };
    console.log('[RESUME] Admin resumed bot for customer=' + sid);
  } catch(e){ console.log('pause del error', e.message); }
}
function clearReadFollowup(senderId){
  if(rt.readFollowupTimers.has(senderId)){
    clearTimeout(rt.readFollowupTimers.get(senderId));
    rt.readFollowupTimers.delete(senderId);
  }
}
async function triggerReadFollowup(senderId, expectedBotReplyAt){
  try{
    rt.readFollowupTimers.delete(senderId);
    if(rt.chatBatchTimers.has(senderId)) return;
    const handoverAtTrig = rt.ADMIN_HANDOVER_NO_FOLLOWUP.get(String(senderId)) || 0;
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
    if(o.stage === 'done' || o.stage === 'await_phone_confirm' || o.stage === 'await_backup_phone_after_call' || o.declined || o.reviewFollowupSent || o.pendingImageReply || o.skipReviewFollowup || cfg.TRACKING_STAGES.includes(o.stage) || parsers.isLastModelTracking(fresh.history)){
      console.log('[FOLLOWUP-10M] skipped (stage=' + o.stage + ' declined=' + (!!o.declined) + ' sent=' + (!!o.reviewFollowupSent) + ' skipTrack=' + (!!o.skipReviewFollowup) + ') sender=' + senderId);
      return;
    }
    const lastUser = Math.max(o.lastUserMsgAt || 0, rt.LAST_USER_MSG_AT.get(senderId) || 0);
    const lastBot = Math.max(o.lastBotReplyAt || 0, rt.LAST_BOT_REPLY_AT.get(senderId) || 0, expectedBotReplyAt || 0);
    if(lastUser > lastBot){
      console.log('[FOLLOWUP-10M] skipped (customer already replied) sender=' + senderId);
      return;
    }
    let trailingBubbles = [];
    if(o.stage === 'await_order_confirm'){
      trailingBubbles = parsers.buildOrderConfirmBubbles(o);
    } else if(o.stage === 'await_address'){
      trailingBubbles = [cfg.ASK_ADDRESS_ONLY_REPLY];
    } else if(o.stage === 'await_address_after_transfer'){
      const fPaid = parsers.buildPendingStageFollowup(o);
      if(fPaid) trailingBubbles = Array.isArray(fPaid) ? fPaid : [fPaid];
    }
    o.reviewFollowupSent = true;
    const histNote = '[อ่านไม่ตอบ 10 นาที - ส่งรูปรีวิว 8 รูป] ' + cfg.TRUE_TO_PIC_REPLY + (trailingBubbles.length ? (' / ' + trailingBubbles.join(' / ')) : '');
    fresh.history.push({ role: 'model', text: histNote });
    await saveState(senderId, fresh);
    await fbMod.sendReviewSequence(senderId);
    if(trailingBubbles.length && !rt.chatBatchTimers.has(senderId) && (rt.LAST_USER_MSG_AT.get(senderId) || 0) <= lastBot){
      for(let ti = 0; ti < trailingBubbles.length; ti++){
        await rt.sleep(ti === 0 ? 550 : 450);
        if(rt.chatBatchTimers.has(senderId) || (rt.LAST_USER_MSG_AT.get(senderId) || 0) > lastBot) break;
        await fbMod.sendText(senderId, trailingBubbles[ti]);
      }
    }
    rt.STATS.followupSent = (rt.STATS.followupSent || 0) + 1;
    saveStats();
    rt.LAST_FOLLOWUP = { time: new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' }), status: trailingBubbles.length ? ('ส่งรีวิวซ้ำ + ย้ำขั้นตอน (' + o.stage + ') สำเร็จ ✅') : 'ส่งรีวิวซ้ำสำเร็จ ✅', customerId: senderId };
    console.log('[FOLLOWUP-10M] Sent review sequence' + (trailingBubbles.length ? (' + ' + trailingBubbles.length + ' trailing bubble(s) [' + o.stage + ']') : '') + ' to sender=' + senderId);
  } catch(e){
    console.log('[FOLLOWUP-10M] error', e.message);
  }
}
async function handleReadEvent(senderId, watermark){
  try{
    if(!senderId || !watermark) return;
    // ตัดจบทันทีใน RAM (0 คำสั่ง Redis) ถ้ากำลังรอรวมแชท 30 วิ หรือมีคิวนับ 10 นาทีอยู่แล้ว
    if(rt.chatBatchTimers.has(senderId) || rt.chatBatchLock.has(senderId) || rt.readFollowupTimers.has(senderId)) return;
    const handoverAtRead = rt.ADMIN_HANDOVER_NO_FOLLOWUP.get(String(senderId)) || 0;
    if(handoverAtRead && (Date.now() - handoverAtRead < 24 * 60 * 60 * 1000)) return;
    const memUser = rt.LAST_USER_MSG_AT.get(senderId) || 0;
    const memBot = rt.LAST_BOT_REPLY_AT.get(senderId) || 0;
    if(memBot > 0 && (memUser > memBot || watermark < memBot - 5000)) return;
    if(await isBotPaused(senderId)) return;
    const state = await getState(senderId);
    const o = state.order || {};
    if(!state.history || state.history.length === 0) return;
    if(o.stage === 'done' || o.stage === 'await_phone_confirm' || o.stage === 'await_backup_phone_after_call' || o.declined || o.reviewFollowupSent || o.pendingImageReply || o.skipReviewFollowup || cfg.TRACKING_STAGES.includes(o.stage) || parsers.isLastModelTracking(state.history)) return;
    const lastUser = Math.max(o.lastUserMsgAt || 0, memUser);
    const lastBot = Math.max(o.lastBotReplyAt || 0, memBot);
    if(!lastBot || lastUser > lastBot) return;
    if(watermark < lastBot - 5000) return;
    if(rt.readFollowupTimers.has(senderId)) return;
    console.log('[READ] Customer=' + senderId + ' read bot msg -> scheduling 10-min review follow-up');
    rt.readFollowupTimers.set(senderId, setTimeout(function(){ triggerReadFollowup(senderId, lastBot); }, cfg.READ_FOLLOWUP_MS));
  } catch(e){
    console.log('handleReadEvent error', e.message);
  }
}

async function loadStats(){ try{ const d = await cfg.redis.get('bot:stats'); if(d){ const pr = (typeof d === 'string') ? JSON.parse(d) : d; if(pr && typeof pr.received === 'number') rt.STATS = Object.assign({ received: 0, sentImages: 0, skipped: 0, capiSent: 0, followupSent: 0, lineSent: 0, lineSlipSent: 0, lineTrackingSent: 0, lineCanntAnswersSent: 0, commentReplied: 0, commentPrivateSent: 0, commentHidden: 0, commentAddressCopied: 0 }, pr); } }catch(e){} }
async function flushStatsToRedis(){
  if(rt.statsFlushTimer){
    clearTimeout(rt.statsFlushTimer);
    rt.statsFlushTimer = null;
  }
  if(!rt.statsDirty) return;
  rt.statsDirty = false;
  try{
    await cfg.redis.set('bot:stats', JSON.stringify(rt.STATS));
  } catch(e){
    rt.statsDirty = true;
    console.log('saveStats flush error', e.message);
  }
}
function saveStats(){
  rt.statsDirty = true;
  if(!rt.statsFlushTimer){
    rt.statsFlushTimer = setTimeout(function(){ flushStatsToRedis(); }, cfg.STATS_FLUSH_MS);
  }
}
async function getTrackingProfile(senderId){
  try{
    if(!senderId) return null;
    const sid = String(senderId);
    const cached = rt.TRACK_PROFILE_CACHE.get(sid);
    if(cached && (Date.now() - cached.at < cfg.TRACK_CACHE_TTL_MS)){
      return cached.data ? Object.assign({}, cached.data) : null;
    }
    const raw = await cfg.redis.get('track:' + sid);
    if(!raw){
      rt.setBoundedMap(rt.TRACK_PROFILE_CACHE, sid, { data: null, json: '', at: Date.now() });
      return null;
    }
    const parsed = (typeof raw === 'string') ? JSON.parse(raw) : raw;
    const cleanObj = (parsed && typeof parsed === 'object') ? parsed : null;
    rt.setBoundedMap(rt.TRACK_PROFILE_CACHE, sid, { data: cleanObj ? Object.assign({}, cleanObj) : null, json: cleanObj ? JSON.stringify(cleanObj) : '', at: Date.now() });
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
    const prevCached = rt.TRACK_PROFILE_CACHE.get(sid);
    rt.setBoundedMap(rt.TRACK_PROFILE_CACHE, sid, { data: Object.assign({}, merged), json: serialized, at: Date.now() });
    if(prevCached && prevCached.json === serialized){
      return;
    }
    await cfg.redis.set('track:' + sid, serialized, { ex: cfg.TRACKING_PROFILE_SECONDS });
  } catch(e){ console.log('saveTrackingProfile error', e.message); }
}
async function checkUpstash(){ try{ const r = await cfg.redis.ping(); return (r === 'PONG' || !!r); }catch(e){ return false; } }

function clearChatBatch(senderId){
  if(rt.chatBatchTimers.has(senderId)){
    clearTimeout(rt.chatBatchTimers.get(senderId));
    rt.chatBatchTimers.delete(senderId);
  }
  rt.chatBatchMem.delete(senderId);
}
async function pushChatBatchItem(senderId, item){
  const list = rt.chatBatchMem.get(senderId) || [];
  list.push(item);
  rt.chatBatchMem.set(senderId, list);
}
async function popChatBatchItems(senderId){
  const memItems = rt.chatBatchMem.get(senderId) || [];
  rt.chatBatchMem.delete(senderId);
  return memItems;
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
      const rec = addrMod.extractOrderFromAdminSummary(h.text);
      if(rec && (rec.qty > 0 || (rec.codes && rec.codes.length))){
        addrMod.applyAdminSummaryToOrder(order, rec);
        console.log('[FINALIZE-RECOVER] Recovered order from admin summary in history: qty=' + order.qty + ' total=' + order.total + ' codes=' + (order.codes || []).join(','));
        break;
      }
    }
  }
  if((!order.qty || order.qty <= 0) && Array.isArray(history) && history.length){
    for(let hi = history.length - 1; hi >= 0; hi--){
      const h = history[hi];
      if(!h || h.role !== 'user' || !h.text) continue;
      const hTxt = String(h.text);
      const hCodes = parsers.extractCodes(hTxt, { keepDuplicates: true });
      const hKrajom = parsers.extractKrajomOrder(hTxt);
      const hMulti = parsers.extractMultiStyleQty(hTxt);
      const hQty = hMulti.styleCount >= 2 ? hMulti.totalQty : parsers.extractQty(hTxt);
      const hasHK = !!(hKrajom.mentioned && !hKrajom.remove && hKrajom.qty > 0);
      if(hCodes.length){
        order.codes = hCodes;
        order.colors = [];
        order.dressColors = [];
        if(hasHK){ order.krajomQty = hKrajom.qty; order.krajomNote = hKrajom.note || 'คละสีสวยๆ'; }
        order.qty = hCodes.length + (order.krajomQty || 0);
        parsers.applyColorNotesToOrder(order, hTxt);
        console.log('[FINALIZE-RECOVER-USER] Recovered codes from user history: qty=' + order.qty + ' codes=' + order.codes.join(','));
        break;
      } else if(hMulti.styleCount >= 2){
        order.ruffleQty = hMulti.ruffleQty;
        order.dressQty = hMulti.dressQty;
        order.krajomQty = hMulti.krajomQty;
        order.qty = hMulti.totalQty;
        parsers.applyColorNotesToOrder(order, hTxt);
        console.log('[FINALIZE-RECOVER-USER] Recovered multi-style qty from user history: qty=' + order.qty);
        break;
      } else if(hQty || hasHK){
        order.qty = hQty || hKrajom.qty;
        if(hasHK && !parsers.isSleevedDressStyle(hTxt) && !parsers.isSleevelessOrRuffleStyle(hTxt)){
          order.krajomQty = order.qty;
          order.krajomNote = hKrajom.note || 'คละสีสวยๆ';
        } else if(parsers.isSleevedDressStyle(hTxt)){
          order.preferredType = 'ชุดเดรสคอกลมแขนสั้น';
        } else if(parsers.isSleevelessOrRuffleStyle(hTxt)){
          order.preferredType = 'ชุดนอนแขนระบาย';
        }
        parsers.applyColorNotesToOrder(order, hTxt);
        console.log('[FINALIZE-RECOVER-USER] Recovered qty from user history: qty=' + order.qty);
        break;
      }
    }
  }
  if(order.qty > 0 && (!order.total || order.total <= 0)){
    order.total = parsers.calcOrderTotal(order).total;
  }
  if(!order.qty || order.qty <= 0 || !order.total || order.total <= 0){
    console.log('[FINALIZE-GUARD-ZERO] Blocked bogus 0-qty/0-total summary for sender=' + senderId + ' qty=' + (order.qty || 0) + ' total=' + (order.total || 0));
    order.skipReviewFollowup = true;
    order.stage = 'await_admin_reply';
    clearReadFollowup(senderId);
    await lineMod.sendCanntAnswersToLineGroup(senderId, order, '[ป้องกันสรุปงานยอด 0] ลูกค้ายืนยันเบอร์แล้วแต่ไม่พบรายการสินค้าในระบบ กรุณาเข้าตรวจและสรุปงานให้ลูกค้าครับ (ข้อความลูกค้า: ' + String(userText || '') + ')', pageId || order.pageId || rt.LAST_PAGE_ID);
    await saveState(senderId, state, { silent: true });
    return false;
  }
  if(order.address){
    order.address = addrMod.cleanAddress(order.address);
    if(!order.addressSpellChecked){
      order.address = await addrMod.correctThaiAddressSpelling(order.address);
      order.addressSpellChecked = true;
    }
  }
  if(!order.fbName){
    await fbMod.getFacebookUserName(senderId, order, pageId || order.pageId || rt.LAST_PAGE_ID);
  }
  await addrMod.resolveOrderCustomerName(senderId, order, pageId || order.pageId || rt.LAST_PAGE_ID, order.name);
  const summary = parsers.formatOrderSummary(order);
  await fbMod.sendText(senderId, summary); await rt.sleep(600);
  order.stage = 'done';
  order.doneAt = Date.now();
  order.usingOldAddress = false;
  order.addressFromPrevOrder = false;
  order.addressConfirmPrompt = '';
  order.requestedOldAddress = false;
  order.savedOldAddr = { name: order.name || '', phone: order.phone || '', phone2: order.phone2 || '', address: order.address || '' };
  if(!order.addressSentAt){
    order.addressSentAt = order.doneAt;
    order.addressDateText = parsers.formatThaiShortDate(order.addressSentAt);
  }
  await saveTrackingProfile(senderId, { phone: order.phone, phone2: order.phone2, name: order.name, address: order.address, addressSentAt: order.addressSentAt, doneAt: order.doneAt, addressDateText: order.addressDateText });
  clearReadFollowup(senderId);
  history.push({ role: 'user', text: userText }, { role: 'model', text: summary });
  await fbMod.sendClosing(senderId);
  await lineMod.schedulePendingLineOrder(senderId, order, summary, lineOpts || null);
  await fbMod.sendMetaPurchaseCAPI(senderId, pageId || order.pageId || rt.LAST_PAGE_ID, order);
  await saveState(senderId, state);
}
function snapshotPrevDoneOrder(senderId, order){
  const sid = String(senderId || '');
  const prevPending = rt.PENDING_LINE_ORDERS.get(sid);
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
  if(!forceReplace && !parsers.isReplaceOrder(userText)) return false;

  order.remote = parsers.isRemote(order.address);
  const calc = parsers.calcOrderTotal(order);
  order.total = calc.total;
  const askedInTime = !!(userText && parsers.normalizeText(userText).includes('ทัน'));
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
      await fbMod.getFacebookUserName(senderId, order, pageId || order.pageId || rt.LAST_PAGE_ID);
    }
    const updatedSum = parsers.formatOrderSummary(order);
    const linePrefix = prevSnap.lineSent ? '⚠️ [แก้ไขออเดอร์เดิม - ยกเลิกอันก่อนหน้า]' : (prevSnap.pendingPrefix || '');
    const replyDone = leadTxt + '\n\n' + updatedSum;
    await lineMod.schedulePendingLineOrder(senderId, order, updatedSum, { force: !!linePrefix, prefix: linePrefix });
    history.push({ role: 'user', text: (opts && opts.userLog) || userText || '[เปลี่ยนรายการ]' }, { role: 'model', text: '[เปลี่ยนรายการหลังสรุปงาน] ' + replyDone });
    await saveState(senderId, state);
    await fbMod.sendText(senderId, replyDone);
    return true;
  }

  // กรณีโอนแล้วแต่ยอดใหม่สูงกว่ายอดเดิม หรือยังไม่มีวิธีจ่าย -> ไม่ต้องขอชื่อที่อยู่ใหม่ ให้แจ้งยอดและถามจ่าย/โอนส่วนต่างเลย
  await lineMod.removePendingLineOrder(senderId, true);
  order.lineSent = false;
  order.linePending = false;
  order.linePendingAt = 0;
  order.isLineUpdate = prevSnap.lineSent ? '⚠️ [แก้ไขออเดอร์เดิม - ยกเลิกอันก่อนหน้า]' : (prevSnap.pendingPrefix || '');
  const prod = parsers.formatCodesByProduct(order.codes, order.colors, order);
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
    await fbMod.sendText(senderId, replyDiff);
    return true;
  }
  order.stage = 'await_payment';
  const replyPay = (askedInTime ? 'ทันจ้า ' : 'ได้เลยจ้า ') + 'เปลี่ยนรายการให้แล้วนะจ้ะ\n' + prod + ' รวม ' + order.qty + ' ชุด = ' + calc.total + '.-' + freeTxt + remTxt + '\n\nคุณพี่สะดวกปลายทางหรือโอนดีจ้ะ😘';
  history.push({ role: 'user', text: (opts && opts.userLog) || userText || '[เปลี่ยนรายการ]' }, { role: 'model', text: replyPay });
  await saveState(senderId, state);
  await fbMod.sendText(senderId, replyPay);
  return true;
}

Object.assign(exports, {
  getState,
  clearPhoneConfirmTimer,
  schedulePhoneConfirmTimer,
  trackPendingPhoneConfirm,
  removePendingPhoneConfirm,
  finalizePendingPhoneConfirmIfDue,
  scanExpiredPhoneConfirmations,
  saveState,
  appendHistoryMerged,
  syncOrderPassively,
  recordPausedTurn,
  isBotPaused,
  pauseBotForUser,
  resumeBotForUser,
  clearReadFollowup,
  triggerReadFollowup,
  handleReadEvent,
  loadStats,
  flushStatsToRedis,
  saveStats,
  getTrackingProfile,
  saveTrackingProfile,
  checkUpstash,
  clearChatBatch,
  pushChatBatchItem,
  popChatBatchItems,
  finalizeCompletedOrder,
  snapshotPrevDoneOrder,
  tryFinishOrderReplacement
});
