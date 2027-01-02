'use strict';

const cfg = require('./config');
const rt = require('./runtime');
const parsers = require('./parsers');
const addrMod = require('./address');
const geminiMod = require('./gemini');
const fbMod = require('./facebook');
const lineMod = require('./line');
const stateMod = require('./state');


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
        const isShiftPause = parsers.isAdminShiftPauseCommand(echoText);
        if(echoLower === 'stop' || echoLower === '/stop' || echoLower === 'ปิดบอท' || isShiftPause){
          stateMod.clearChatBatch(customerId);
          await stateMod.pauseBotForUser(customerId, isShiftPause ? echoText : 'stop');
          return;
        }
        if(echoLower === 'on' || echoLower === '/on' || echoLower === 'เปิดบอท'){
          await stateMod.resumeBotForUser(customerId);
          return;
        }
        if(rt.isLikelyBotEcho(customerId, echoMid, echoText, hasNonStickerAtt)){
          return;
        }
        // เคส 2: พนักงานโทรยืนยันแล้ว พิมพ์ "ยืนยันแล้ว" -> สรุปงาน + อวยพร + ส่งรูปแอดไลน์ + ส่งเข้ากลุ่ม LINE ทันที
        if(parsers.isAdminPhoneConfirmedEcho(echoText)){
          stateMod.clearChatBatch(customerId);
          stateMod.clearReadFollowup(customerId);
          const stConfirm = await stateMod.getState(customerId);
          const oConfirm = stConfirm.order || {};
          if(echoPageId) oConfirm.pageId = echoPageId;
          if(oConfirm.stage !== 'done' && oConfirm.name && oConfirm.phone && oConfirm.address){
            await stateMod.removePendingPhoneConfirm(customerId);
            oConfirm.phoneConfirmAskedAt = 0;
            oConfirm.skipReviewFollowup = true;
            if(!oConfirm.payment) oConfirm.payment = oConfirm.slipVerified ? 'transfer' : 'cod';
            if(!oConfirm.qty) oConfirm.qty = (oConfirm.codes ? oConfirm.codes.length : 0) + (oConfirm.colors ? oConfirm.colors.length : 0) + (oConfirm.dressColors ? oConfirm.dressColors.length : 0) + (oConfirm.krajomQty || 0);
            if(!oConfirm.total && oConfirm.qty) oConfirm.total = parsers.calcOrderTotal(oConfirm).total;
            console.log('[ADMIN-CONFIRM] Staff typed ยืนยันแล้ว -> finalizing order customer=' + customerId);
            await stateMod.finalizeCompletedOrder(customerId, stConfirm, '[พนักงานโทรยืนยันแล้ว]', echoPageId || oConfirm.pageId || rt.LAST_PAGE_ID, oConfirm.isLineUpdate ? { force: true, prefix: oConfirm.isLineUpdate } : null);
            oConfirm.isLineUpdate = '';
            await stateMod.saveState(customerId, stConfirm);
          } else {
            console.log('[ADMIN-CONFIRM] Skipped (done or incomplete order) customer=' + customerId + ' stage=' + oConfirm.stage);
          }
          return;
        }
        // เคส 3: พนักงานโทร 3 สายไม่รับ พิมพ์ขอเบอร์สำรอง -> ตั้งสถานะรอคำตอบเบอร์สำรองจากลูกค้า
        if(parsers.isAdminMissedCallAskBackupEcho(echoText)){
          stateMod.clearReadFollowup(customerId);
          const stBackup = await stateMod.getState(customerId);
          const oBackup = stBackup.order || {};
          if(echoPageId) oBackup.pageId = echoPageId;
          stateMod.appendHistoryMerged(stBackup.history, 'model', echoText);
          if(oBackup.stage !== 'done'){
            oBackup.stage = 'await_backup_phone_after_call';
            oBackup.skipReviewFollowup = true;
            if(!(oBackup.remote || parsers.isRemote(oBackup.address || '')) && !oBackup.phoneConfirmAskedAt){
              oBackup.phoneConfirmAskedAt = Date.now();
            }
            console.log('[ADMIN-BACKUP-ASK] Waiting customer reply for backup phone customer=' + customerId);
          }
          await stateMod.saveState(customerId, stBackup, { silent: true });
          return;
        }
        // ข้ามข้อความอัตโนมัติของระบบ Facebook/Meta (เช่น การ์ดปุ่ม "โทรเลยเพื่อให้ได้รับบริการเร็วขึ้น") เพื่อประหยัด Redis และไม่ปนประวัติแชท
        if(echoText && (echoText.includes('โทรเลยเพื่อให้ได้รับบริการเร็วขึ้น') || echoText.includes('ไม่สามารถดูข้อความนี้ได้บนแอพ'))){
          console.log('[ECHO-META-AUTO-SKIP] customer=' + customerId + ' text=' + echoText.slice(0, 60));
          return;
        }
        // ข้อความที่แอดมินพิมพ์เอง (รวมถึงจาก Meta Business Suite / Facebook Web ที่มี app_id ติดมาด้วย)
        stateMod.clearReadFollowup(customerId);
        if(parsers.isAdminNoFollowupHandover(echoText)){
          rt.setBoundedMap(rt.ADMIN_HANDOVER_NO_FOLLOWUP, String(customerId), Date.now());
          console.log('[ADMIN-HANDOVER-NO-FOLLOWUP] Disabled 10-min review follow-up for customer=' + customerId + ' text=' + echoText.slice(0, 60));
        }
        console.log('[ECHO-ADMIN] customer=' + customerId + ' app_id=' + (echoAppId || '-') + ' text=' + (echoText || '[ไฟล์/รูป]').slice(0, 100).replace(/\n/g, ' '));
        const adminRecordText = echoText || (hasNonStickerAtt ? '[แอดมินส่งรูป/ไฟล์]' : '');
        if(adminRecordText && !parsers.isStickerOrEmojiOnly(adminRecordText)){
          await stateMod.recordPausedTurn(customerId, 'model', adminRecordText, echoPageId);
        }
      }
      return;
    }
    if(messaging.read && messaging.read.watermark){
      const readSenderId = (messaging.sender && messaging.sender.id) ? messaging.sender.id : '';
      await stateMod.handleReadEvent(readSenderId, messaging.read.watermark);
      return;
    }
    if(messaging.delivery) return;
    if(!messaging.sender || !messaging.sender.id) return;
    const senderId = messaging.sender.id;
    const pageId = (messaging.recipient && messaging.recipient.id) ? messaging.recipient.id : '';
    rt.LAST_PAGE_ID = pageId || rt.LAST_PAGE_ID;

    // ข้อ 44: สติกเกอร์ / ยกนิ้วโป้ง -> ปกติไม่ต้องตอบ แต่ถ้ารอลูกค้ายืนยันเบอร์โทร/ยืนยันออเดอร์/ยืนยันที่อยู่ ให้ถือว่าลูกค้าคอนเฟิร์ม!
    const CONFIRM_ACCEPT_STAGES = ['await_order_confirm', 'await_phone_confirm', 'await_address_image_confirm', 'await_tracking_phone_confirm', 'await_tracking_new_phone_confirm', 'await_code_prefix_confirm'];
    let _rawText = (messaging.message && messaging.message.text) ? messaging.message.text : '';
    const _atts = (messaging.message && messaging.message.attachments) || [];
    const _attStickerObj = _atts.find(function(a){ return a && ((a.payload && a.payload.sticker_id) || a.type === 'sticker'); }) || null;
    const _stickerIdVal = (messaging.message && messaging.message.sticker_id) || (_attStickerObj && _attStickerObj.payload && _attStickerObj.payload.sticker_id) || (_attStickerObj ? 'att_sticker' : '');
    const _isStickerMsg = !!_stickerIdVal;
    const _isEmojiOnlyMsg = !!(_rawText && !_atts.length && parsers.isStickerOrEmojiOnly(_rawText));
    let _acceptedStickerAsConfirm = false;
    if(_isStickerMsg || _isEmojiOnlyMsg){
      const _isNegEmoji = _isEmojiOnlyMsg && (_rawText.includes('👎') || _rawText.includes('❌') || _rawText.includes('🚫'));
      let _acceptAsConfirm = false;
      if(!_isNegEmoji && !(await stateMod.isBotPaused(senderId))){
        const _stStick = await stateMod.getState(senderId);
        if(_stStick && _stStick.order && CONFIRM_ACCEPT_STAGES.includes(_stStick.order.stage) && !_stStick.order.declined){
          _acceptAsConfirm = true;
          _acceptedStickerAsConfirm = _isStickerMsg;
          if(_isStickerMsg && !(_rawText && _rawText.trim())) _rawText = '[สติกเกอร์ยืนยัน]';
          console.log('[INCOMING-STICKER-CONFIRM] Accepted sticker/emoji confirmation sticker_id=' + (_stickerIdVal || '-') + ' in stage=' + _stStick.order.stage + ' sender=' + senderId);
        }
      }
      if(!_acceptAsConfirm){
        if(_isStickerMsg) console.log('[INCOMING-STICKER] Ignored sticker_id=' + _stickerIdVal + ' sender=' + senderId);
        else console.log('[INCOMING-EMOJI] Ignored emoji-only msg sender=' + senderId + ' text=' + _rawText);
        return;
      }
    }

    const _inText = _rawText ? _rawText : (_atts.length ? '[ส่งรูปมา]' : '[postback/ไฟล์]');
    rt.LAST_EVENT.count += 1;
    rt.STATS.received += 1; stateMod.saveStats();
    rt.LAST_EVENT.pageId = pageId;
    rt.LAST_EVENT.senderId = senderId;
    rt.LAST_EVENT.time = new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' });
    rt.LAST_EVENT.text = _inText.slice(0,200);
    stateMod.clearReadFollowup(senderId);
    const _nowUserMs = Date.now();
    rt.setBoundedMap(rt.LAST_USER_MSG_AT, senderId, _nowUserMs);

    if(await stateMod.isBotPaused(senderId)){
      console.log('[INCOMING-PAUSED] Page ID=' + (pageId || '-') + ' Sender ID=' + senderId + ' text=' + _inText.slice(0,120).replace(/\n/g,' '));
      await stateMod.recordPausedTurn(senderId, 'user', _inText, pageId);
      return;
    }
    console.log('[INCOMING] Page ID=' + (pageId || '-') + ' Sender ID=' + senderId + ' text=' + _inText.slice(0,120).replace(/\n/g,' '));

    const state = await stateMod.getState(senderId);
    const history = state.history;
    const order = state.order;
    order.lastUserMsgAt = _nowUserMs;
    if(pageId) order.pageId = pageId;

    // คำสั่งรีเซ็ตความจำ ทำงานทันทีไม่ต้องรอ 30 วิ
    const _resetLower = _rawText.toLowerCase();
    if(_rawText && (_resetLower.includes('ล้างความจำ') || _resetLower.includes('รีเซ็ต') || _resetLower.includes('รีเซต') || _resetLower === 'reset' || _resetLower.includes('เริ่มใหม่') || _resetLower.includes('เริ่มไหม่') || _resetLower.includes('เริมใหม่'))){
      stateMod.clearChatBatch(senderId);
      rt.STATE_MEM_CACHE.delete(String(senderId));
      rt.TRACK_PROFILE_CACHE.delete(String(senderId));
      rt.PAUSE_MEM_CACHE.delete(String(senderId));
      try{ await cfg.redis.del('chat:' + senderId); } catch(e){ console.log('del error', e.message); }
      try{ await cfg.redis.del('track:' + senderId); } catch(e){}
      await stateMod.removePendingPhoneConfirm(senderId);
      await lineMod.removePendingLineOrder(senderId, true);
      rt.ADMIN_HANDOVER_NO_FOLLOWUP.delete(String(senderId));
      stateMod.clearReadFollowup(senderId);
      state.history = [];
      state.order = { qty: 0, codes: [], stage: 'idle', catalogSent: true, pageId: pageId || rt.LAST_PAGE_ID, capiSent: false, lineSent: false, reviewFollowupSent: false, remoteImagesSent: false, declined: false, paidAmount: 0, slipVerified: false, skipReviewFollowup: false, ruffleQty: 0, dressQty: 0, isClaimCase: false, claimActiveAt: 0, parcelReturned: false, parcelReturnedAt: 0, lastUnverifiedSlipAt: 0, colorNote: '', noDupColor: false, excludeColors: [], trackingNumber: '', courier: '', trackingOldPhone: '', pendingNewTrackingPhone: '', lastUserMsgAt: _nowUserMs };
      await fbMod.sendText(senderId, 'ล้างความจำแล้วจ้า เริ่มใหม่นะจ้ะคุณพี่😘');
      await fbMod.sendWelcomeSequence(senderId);
      state.history.push({ role: 'user', text: _rawText }, { role: 'model', text: '[เริ่มใหม่ - ส่งรูปใหม่ทั้งหมด ' + cfg.IMAGE_ORDER.length + ' รูป + โปรโมชั่น 3 ก้อน]' });
      await stateMod.saveState(senderId, state);
      return;
    }

    let queuedAnything = false;
    let hasSlipQueued = false;

    // จัดการรูปภาพที่ส่งเข้ามา (แยก สลิป / รูปสินค้า / รูปสาธุไม่เกี่ยวข้อง + ประหยัด Bandwidth)
    if(_atts.length){
      // ตัดสติกเกอร์ที่ Facebook แนบมาใน payload.sticker_id ทิ้งทันที ไม่ต้องโหลดรูป/ยิง Gemini
      const imgs = _acceptedStickerAsConfirm ? [] : _atts.filter(function(a){ return a.type === 'image' && a.payload && a.payload.url && !a.payload.sticker_id; });
      const doneRefMs = order.doneAt || order.lastBotReplyAt || 0;
      const existingBatchBeforeImg = rt.chatBatchMem.get(senderId) || [];
      const hasPendingBatchNow = existingBatchBeforeImg.length > 0;
      const withinLineDelayGrace = !!order.linePending || rt.PENDING_LINE_ORDERS.has(String(senderId)) || (doneRefMs > 0 && (Date.now() - doneRefMs < Math.max(cfg.LINE_ORDER_DELAY_MS, 15 * 60 * 1000)));
      const isRecentDoneImageOnly = order.stage === 'done' && !(_rawText && _rawText.trim()) && !hasPendingBatchNow && !withinLineDelayGrace && doneRefMs > 0 && (Date.now() - doneRefMs < 24 * 60 * 60 * 1000);
      const isClaimEvidenceMedia = order.stage === 'await_claim_evidence';
      if(isClaimEvidenceMedia){
        console.log('[IMAGE-CLAIM-EVIDENCE] Customer sent claim photo/video -> leaving for admin sender=' + senderId);
        history.push({ role: 'user', text: _rawText ? (_rawText + ' [ส่งรูป/วีดีโอหลักฐานเคลม]') : '[ส่งรูป/วีดีโอหลักฐานเคลม]' });
        await stateMod.saveState(senderId, state, { silent: true });
      } else if(imgs.length && isRecentDoneImageOnly){
        console.log('[IMAGE-SKIP-DONE] Skipped ' + imgs.length + ' image(s) within 24h after order done (saved Gemini bandwidth) sender=' + senderId);
      } else {
        for(const att of imgs){
          const cls = await geminiMod.classifyImageWithGemini(att.payload.url);
          console.log('[IMAGE-CLASSIFY] Sender=' + senderId + ' result=' + JSON.stringify(cls));
          if(cls.kind === 'CONFIRM_STICKER'){
            if(CONFIRM_ACCEPT_STAGES.includes(order.stage) && !order.declined){
              console.log('[IMAGE-CONFIRM-STICKER] Accepted OK/confirm sticker image in stage=' + order.stage + ' sender=' + senderId);
              await stateMod.pushChatBatchItem(senderId, { type: 'text', text: '[สติกเกอร์ยืนยัน]', pageId: pageId, at: _nowUserMs });
              queuedAnything = true;
            } else {
              console.log('[IMAGE-IGNORE] Confirm sticker outside confirm stage ignored sender=' + senderId);
            }
            continue;
          }
          if(cls.kind === 'OTHER'){
            // ข้อ 42: รูปสาธุ / ดอกไม้ / ไม่เกี่ยวกับสินค้า -> เงียบไม่ตอบ
            console.log('[IMAGE-IGNORE] Unrelated image ignored sender=' + senderId);
            continue;
          }
          if(cls.kind === 'ADDRESS' && (cls.addressText || cls.addrAddress || cls.addrPhone)){
            console.log('[IMAGE-ADDRESS] Sender=' + senderId + ' name=' + (cls.addrName || '-') + ' phone=' + (cls.addrPhone || '-') + ' addr=' + (cls.addrAddress || cls.addressText || '').slice(0, 140).replace(/\n/g, ' | '));
            await stateMod.pushChatBatchItem(senderId, { type: 'address_img', addressText: cls.addressText || '', addrName: cls.addrName || '', addrPhone: cls.addrPhone || '', addrAddress: cls.addrAddress || '', pageId: pageId, at: _nowUserMs });
            queuedAnything = true;
            continue;
          }
          if(cls.kind === 'SLIP'){
            await stateMod.pushChatBatchItem(senderId, { type: 'slip', amount: cls.amount, recipientMatch: cls.recipientMatch, recipientText: cls.recipientText || '', imageUrl: att.payload.url, slipCacheId: cls.slipCacheId || '', pageId: pageId, at: _nowUserMs });
            queuedAnything = true;
            hasSlipQueued = true;
          } else {
            await stateMod.pushChatBatchItem(senderId, { type: 'product_img', code: cls.code || 'NOCODE', codes: Array.isArray(cls.codes) ? cls.codes : (cls.code ? [cls.code] : []), krajomQty: Number(cls.krajomQty || 0), isOrderList: cls.kind === 'ORDER_LIST', pageId: pageId, at: _nowUserMs });
            queuedAnything = true;
          }
        }
      }
    }

    // จัดการข้อความ
    if(_rawText && _rawText.trim()){
      // ข้อ 6, 9, 102: หลังสรุปงานเสร็จแล้ว พิมพ์ "ไม่มีค่ะ" / "รอรับอย่างเดียว" / "โอเค" -> เงียบไม่ตอบ
      if((order.stage === 'done' || order.stage === 'tracking_done') && parsers.isSilentAfterDone(_rawText)){
        console.log('[SILENT-AFTER-DONE] Ignored sender=' + senderId + ' text=' + _rawText);
        return;
      }
      await stateMod.pushChatBatchItem(senderId, { type: 'text', text: _rawText, pageId: pageId, at: _nowUserMs });
      queuedAnything = true;
    }

    if(!queuedAnything){
      return;
    }

    // คำนวณเวลารอ: ข้อความทักเข้าครั้งแรก/ขอดูรูป = 0 วินาที (ตอบทันทีไม่ต้องรอ) | สลิป = 5 วินาที | ระหว่างคุย = 30 วินาที
    const existingBatch = rt.chatBatchMem.get(senderId) || [];
    const isFirstChatText = (!history || history.length === 0) && !rt.chatBatchLock.has(senderId) && !hasSlipQueued && existingBatch.length === 1 && existingBatch[0].type === 'text';
    const onlyFastGreeting = !hasSlipQueued && existingBatch.length === 1 && existingBatch[0].type === 'text' && parsers.isPureGreetingForFastDelay(existingBatch[0].text, history);
    const delayMs = (isFirstChatText || onlyFastGreeting) ? cfg.CHAT_FIRST_DELAY_MS : (hasSlipQueued ? cfg.CHAT_SLIP_DELAY_MS : cfg.CHAT_BATCH_DELAY_MS);

    if(rt.chatBatchTimers.has(senderId)){
      clearTimeout(rt.chatBatchTimers.get(senderId));
    }
    // ไม่ต้องยิง saveState ลง Redis แค่ตอนรอรวมแชท (ประหยัดคำสั่ง Redis) — ใช้ chatBatchTimers ใน RAM เช็คแทน

    console.log('[BATCH-SCHEDULE] Sender=' + senderId + ' items=' + existingBatch.length + ' waitMs=' + delayMs + (isFirstChatText ? ' (first-msg-instant)' : ''));
    rt.chatBatchTimers.set(senderId, setTimeout(function(){
      flushChatBatch(senderId);
    }, delayMs));
  } catch(e){
    console.log('handleOneMessaging error', e.message);
  }
}

async function flushChatBatch(senderId){
  rt.chatBatchTimers.delete(senderId);
  if(rt.chatBatchLock.has(senderId)){
    // มีรอบก่อนหน้ากำลังประมวลผลอยู่ ให้รออีก 2 วิแล้วค่อยรันต่อ
    rt.chatBatchTimers.set(senderId, setTimeout(function(){ flushChatBatch(senderId); }, 2000));
    return;
  }
  rt.chatBatchLock.add(senderId);
  try{
    if(await stateMod.isBotPaused(senderId)){
      stateMod.clearChatBatch(senderId);
      console.log('[BATCH-ABORT] Paused sender=' + senderId);
      return;
    }
    const items = await stateMod.popChatBatchItems(senderId);
    if(!items || !items.length) return;
    await processChatBatch(senderId, items);
  } catch(e){
    console.log('flushChatBatch error', e.message);
  } finally {
    rt.chatBatchLock.delete(senderId);
  }
}

async function processChatBatch(senderId, items){
  const state = await stateMod.getState(senderId);
  const history = state.history;
  const order = state.order;
  order.pendingImageReply = false;

  const pageId = (items.find(function(x){ return x.pageId; }) || {}).pageId || order.pageId || rt.LAST_PAGE_ID || '';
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
    const expectedTotal = order.total || parsers.calcOrderTotal(order).total || 0;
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
      const rSlipLine = await lineMod.sendSlipToLineGroup(sItem, order, senderId, {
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
      if(order.name && order.phone && order.address && !order.addressFromPrevOrder){
        const replyThank = 'กราบขอบพระคุณที่ให้ความไว้วางใจค่า😘';
        if(order.usingOldAddress){
          await fbMod.sendText(senderId, replyThank);
          await rt.sleep(450);
          await stateMod.finalizeCompletedOrder(senderId, state, '[ส่งสลิปโอนเงิน ยอด ' + totalPaid + ' - ที่อยู่เดิมข้ามเช็คเบอร์]', pageId, order.isLineUpdate ? { force: true, prefix: order.isLineUpdate } : null);
          order.isLineUpdate = '';
          await stateMod.saveState(senderId, state);
          return;
        }
        // ยอดตรงกับออเดอร์แล้ว -> ก้อนที่ 1 ขอบคุณ + ก้อนที่ 2 เบอร์โทร + ก้อนที่ 3 ชี้นิ้วเช็คเบอร์
        order.stage = 'await_phone_confirm';
        history.push({ role: 'user', text: '[ส่งสลิปโอนเงิน ยอด ' + totalPaid + ']' }, { role: 'model', text: replyThank + ' / [ส่งเช็คเบอร์ ' + order.phone + ']' });
        await stateMod.saveState(senderId, state);
        await fbMod.sendText(senderId, replyThank);
        await rt.sleep(450);
        await addrMod.sendPhoneConfirmSequence(senderId, order.phone);
        return;
      }
      // ข้อ 98: ลูกค้าโอนก่อนส่งที่อยู่ -> ก้อนที่ 1 ขอบคุณ + ก้อนที่ 2 สรุปโอนแล้วขอชื่อเบอร์ที่อยู่
      const prodPaid = parsers.formatCodesByProduct(order.codes, order.colors, order);
      const qtyPaid = order.qty || 1;
      const replyThankPre = 'กราบขอบพระคุณที่ให้ความไว้วางใจค่า😘';
      const replyPaidAskAddr = prodPaid + ' รวม ' + qtyPaid + ' ชุด โอนแล้ว\n\nรบกวนขอ\nชื่อ \nเบอร์โทรและเบอร์โทรสำรอง \nที่อยู่จร้า📬😘';
      order.stage = 'await_address_after_transfer';
      history.push({ role: 'user', text: '[ส่งสลิปโอนเงิน ยอด ' + totalPaid + ']' }, { role: 'model', text: replyThankPre + ' / ' + replyPaidAskAddr });
      await stateMod.saveState(senderId, state);
      await fbMod.sendText(senderId, replyThankPre);
      await rt.sleep(500);
      await fbMod.sendText(senderId, replyPaidAskAddr);
      // ถ้าลูกค้าส่งที่อยู่มาในแบตช์เดียวกับสลิป ให้ไปต่อด้านล่าง
      if(!addressImgs.length && (!combinedText || parsers.isTransfer(combinedText) && !addrMod.hasAddressMarker(combinedText) && parsers.extractPhones(combinedText).length === 0)){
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
      await stateMod.saveState(senderId, state);
      await fbMod.sendText(senderId, replyShort);
      return;
    } else {
      order.skipReviewFollowup = true;
      order.lastUnverifiedSlipAt = Date.now();
      stateMod.clearReadFollowup(senderId);
      if(combinedText && parsers.isReceivedOrderFeedback(combinedText)){
        const recvSlipReply = parsers.getReceivedOrderReply(combinedText);
        history.push({ role: 'user', text: '[ส่งสลิปโอนเงิน] ' + combinedText }, { role: 'model', text: '[ลูกค้าแจ้งได้รับสินค้าแล้วพร้อมสลิป] ' + recvSlipReply });
        await stateMod.saveState(senderId, state);
        await fbMod.sendText(senderId, recvSlipReply);
        return;
      }
      const replyCheckSlip = 'ได้รับรูปสลิปแล้วจ้า รบกวนรอแอดมินตรวจสอบยอดสักครู่นะจ้ะ😘';
      history.push({ role: 'user', text: '[ส่งสลิปโอนเงิน รอตรวจสอบ]' }, { role: 'model', text: replyCheckSlip });
      await stateMod.saveState(senderId, state);
      await fbMod.sendText(senderId, replyCheckSlip);
      if(!slipForwardedToLine){
        const alertProd = (order && order.qty) ? (parsers.formatCodesByProduct(order.codes, order.colors, order) + ' (' + order.qty + ' ชุด)') : '-';
        const alertMsg = 'ชื่อเฟส: ' + (order.fbName || order.name || senderId)
          + '\n\nเบอร์: ' + (order.phone || '-')
          + '\n\nสินค้า: ' + alertProd
          + '\n\nยอดสลิป: ' + (slip.amount !== null ? slip.amount + ' บาท' : 'อ่านไม่ออก')
          + (expectedTotal > 0 ? (' | ยอดออเดอร์: ' + expectedTotal + ' บาท') : '')
          + '\n\nบัญชีปลายทาง: ' + (slip.recipientMatch ? 'ตรง (พิพัฒน์ รู้ประกอบกิจ) ✅' : 'ตรวจสอบอีกครั้ง (' + (slip.recipientText || '-') + ')');
        await lineMod.sendLineAlert(alertMsg);
      }
      return;
    }
  }

  // =========================================================================
  // 2) จัดการรูปสินค้าที่ส่งเข้ามา (และรวมกับข้อความในแบตช์เดียวกัน)
  // =========================================================================
  let summarizedByProductImgs = false;
  const _batchHasComplaintOrTracking = !!(combinedText && (parsers.isMissingItemComplaint(combinedText) || parsers.isWrongOrDefectComplaint(combinedText) || parsers.isTrackingQuestion(combinedText) || parsers.isTrackingQuestion(combinedText.replace(/\s+/g, ''))));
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
        const n = parsers.normalizeCode(String(rawC || '').trim());
        if(!n) continue;
        if(img.isOrderList || !readCodes.includes(n)) readCodes.push(n);
      }
    }
    const _prevSnapImg = stateMod.snapshotPrevDoneOrder(senderId, order);
    const _isReplaceImg = !!(combinedText && parsers.isReplaceOrder(combinedText));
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
      if(order.address && order.phone){
        order.savedOldAddr = { name: order.name || '', phone: order.phone || '', phone2: order.phone2 || '', address: order.address || '' };
        order.addressFromPrevOrder = true;
      }
      order.usingOldAddress = false;
      order.addressConfirmPrompt = '';
      order.requestedOldAddress = !!(combinedText && parsers.isUseOldAddressRequest(combinedText, false));
      order.fbHistoryChecked = false;
      order.colorNote = '';
      order.noDupColor = false;
      order.excludeColors = [];
      if(combinedText) parsers.applyColorNotesToOrder(order, combinedText);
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
      const extraTextCodes = parsers.extractCodes(combinedText, { keepDuplicates: true });
      for(const ec of extraTextCodes){ if(!order.codes.includes(ec)) order.codes.push(ec); }
    }
    if(!order.codes.length && !(order.krajomQty > 0)){
      if(hasOrderListImg){
        const repPaperFail = 'ขออภัยจ้าคุณพี่ ทางร้านอ่านลายมือในกระดาษไม่ชัด รบกวนพิมพ์รหัสสินค้ามาให้ทางร้านหน่อยนะจ้ะ เช่น ด11 ด07 จะได้แพคถูกตรงปกค่า🙏';
        history.push({ role: 'user', text: (combinedText ? (combinedText + ' ') : '') + '[ส่งรูปกระดาษจดรหัสสินค้า]' }, { role: 'model', text: repPaperFail });
        await stateMod.saveState(senderId, state);
        return await fbMod.sendText(senderId, repPaperFail);
      }
      if(!combinedText){
        history.push({ role: 'user', text: '[ส่งรูปสินค้ามา ' + productImgs.length + ' รูป]' }, { role: 'model', text: 'อ่านป้ายไม่ออก' });
        await stateMod.saveState(senderId, state);
        return await fbMod.sendText(senderId, 'รูปนี้ชัดมากจ้ะคุณพี่ คุณพี่ชอบตัวนี้ใช่ไหมจ้ะ บอกเลขรหัสมาหน่อยนะจ้ะ เช่น A01');
      }
    } else {
      const colorLen = (order.colors && order.colors.length) ? order.colors.length : 0;
      const dColorLen = (order.dressColors && order.dressColors.length) ? order.dressColors.length : 0;
      if(combinedText && parsers.isCODChoice(combinedLower)) order.payment = 'cod';
      order.qty = order.codes.length + colorLen + dColorLen + (order.krajomQty || 0);
      // กรณีเปลี่ยนรายการหลังสรุปงาน (เช่น "ขอเปลี่ยนทันใหม่คะ จะเปลี่ยนเป็นคอกลม2ตัว ระบาย2ตัวคะ" + ส่งรูปสินค้า 4 รูป) -> ใช้ชื่อ/เบอร์/ที่อยู่เดิมและอัปเดตคิวชะลอ LINE 10 นาทีทันที!
      if(noCodeCount === 0 && await stateMod.tryFinishOrderReplacement(senderId, state, combinedText, pageId, _prevSnapImg, { userLog: (combinedText ? (combinedText + ' ') : '') + '[ส่งรูปสินค้ามา ' + productImgs.length + ' รูป]' })){
        return;
      }
      const _keepAddrImg = !_prevSnapImg.wasDone && _isReplaceImg && order.phone && order.address && noCodeCount === 0;
      if(_keepAddrImg){
        order.remote = parsers.isRemote(order.address);
      } else {
        // กำลังรอเช็คออเดอร์ก่อนขอที่อยู่ ยังไม่บวกพื้นที่ห่างไกล +50 ล่วงหน้า (จะไปตรวจจริงตอนลูกค้าส่งที่อยู่เข้ามาใน proceedAfterAddress)
        order.remote = false;
        order.remoteImagesSent = false;
      }
      const calc = parsers.calcOrderTotal(order);
      order.total = calc.total;
      const freeTxt = (order.qty >= 4 && !order.remote) ? 'ส่งฟรีจ้า' : 'จ้า';
      const prodLine = parsers.formatCodesByProduct(order.codes, order.colors, order);
      if(_keepAddrImg){
        const remImgTxt = order.remote ? ' (รวมพื้นที่ห่างไกล +50.-)' : '';
        order.awaitingMissingCodes = false;
        order.stage = 'await_payment';
        const replyKeep = 'ได้เลยจ้า เปลี่ยนรายการให้แล้วนะจ้ะ\n' + prodLine + ' รวม ' + order.qty + ' ชุด = ' + calc.total + '.-' + freeTxt + remImgTxt + '\n\nคุณพี่สะดวกปลายทางหรือโอนดีจ้ะ😘';
        history.push({ role: 'user', text: (hasOrderListImg ? '[ส่งรูปกระดาษจดรหัสสินค้า]' : ('[ส่งรูปสินค้ามา ' + productImgs.length + ' รูป]')) }, { role: 'model', text: replyKeep });
        await stateMod.saveState(senderId, state);
        await fbMod.sendText(senderId, replyKeep);
      } else {
        let extraNoteImg = '';
        if(noCodeCount > 0){
          order.awaitingMissingCodes = true;
          extraNoteImg = 'อ่านได้ ' + order.codes.length + ' จาก ' + productImgs.length + ' รูปจ้ะคุณพี่ รูปที่อ่านป้ายไม่ออก ' + noCodeCount + ' รูป ช่วยพิมพ์รหัสป้ายแดงของรูปนั้นมาหน่อยนะจ้ะ เช่น A01';
        } else {
          order.awaitingMissingCodes = false;
        }
        const sentImgParts = await fbMod.sendOrderConfirmSequence(senderId, order, { extraNote: extraNoteImg });
        history.push({ role: 'user', text: (hasOrderListImg ? '[ส่งรูปกระดาษจดรหัสสินค้า]' : ('[ส่งรูปสินค้ามา ' + productImgs.length + ' รูป]')) }, { role: 'model', text: '[สรุปเช็คออเดอร์ 2 ก้อน] ' + sentImgParts.join(' / ') });
        await stateMod.saveState(senderId, state);
      }
      summarizedByProductImgs = true;
      if(!combinedText && !addressImgs.length) return;
      // กันตอบซ้ำ 2 รอบ: ถ้ารูปสินค้าเพิ่งสรุปยอดไปแล้ว และข้อความที่พิมพ์มาพร้อมรูปเป็นแค่ถามยอด/ยืนยันจำนวน (เช่น "6 ชุด รวมกี่บาท") ให้จบเลย
      const hasPaymentInCombo = parsers.isTransfer(combinedText) || parsers.isCOD(combinedText);
      const hasAddrOrPhoneInCombo = parsers.extractPhones(combinedText).length > 0 || parsers.getPhoneLengthIssue(combinedText) !== null || addrMod.hasAddressMarker(combinedText);
      const hasNonPriceFaqInCombo = parsers.isFabricQuestion(combinedText) || parsers.isSizeQuestion(combinedText) || parsers.isReviewOrTruePicQuestion(combinedText) || parsers.isNotFitReturnQuestion(combinedText) || parsers.isCanOpenParcelQuestion(combinedText) || parsers.isSameLengthQuestion(combinedText) || parsers.isShopLocationQuestion(combinedText) || parsers.isDeliveryDaysQuestion(combinedText) || parsers.isShipDateQuestion(combinedText) || parsers.isTrackingQuestion(combinedText) || parsers.isNotHomeQuestion(combinedText) || !!parsers.isOldPromo189Question(combinedText, order.lastTopic) || !!parsers.isBargainOrWholesaleQuestion(combinedText) || parsers.isCodFeeQuestion(combinedText) || parsers.isCodAvailabilityQuestion(combinedText);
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
    const parsedFromImgText = addrMod.extractNameAndAddress(fallbackText, order.name);
    const imgPhones = parsers.extractPhones([latestAddrImg.addrPhone, fallbackText, combinedText].filter(Boolean).join(' '));
    const parsedName = addrMod.cleanName(latestAddrImg.addrName || '') || parsedFromImgText.name || order.name || '';
    let parsedAddr = addrMod.cleanAddress(latestAddrImg.addrAddress || '') || parsedFromImgText.address || '';
    if(parsedAddr){
      parsedAddr = await addrMod.correctThaiAddressSpelling(parsedAddr);
    }
    if(parsedName && !addrMod.isUseFacebookNamePhrase(parsedName)) order.name = parsedName;
    if(!order.name || addrMod.isUseFacebookNamePhrase(parsedName) || addrMod.hasUseFacebookNameRequest(fallbackText) || addrMod.hasUseFacebookNameRequest(combinedText)){
      await addrMod.resolveOrderCustomerName(senderId, order, pageId, fallbackText + '\n' + combinedText);
    }
    if(imgPhones.length > 0){
      order.phone = imgPhones[0];
      if(imgPhones.length >= 2) order.phone2 = imgPhones[1];
    }
    if(parsedAddr){
      order.address = parsedAddr;
      order.addressSpellChecked = true;
      order.addressSentAt = Date.now();
      order.addressDateText = parsers.formatThaiShortDate(order.addressSentAt);
      order.noMoo = false;
      order.addrAskCount = 0;
      order.addressFromPrevOrder = false;
      order.usingOldAddress = false;
      order.addressConfirmPrompt = '';
      order.requestedOldAddress = false;
    }
    await stateMod.saveTrackingProfile(senderId, { phone: order.phone, phone2: order.phone2, name: order.name, address: order.address, addressSentAt: order.addressSentAt, addressDateText: order.addressDateText });
    // ถ้าลูกค้าพิมพ์สั่งรหัส/จำนวนมาพร้อมรูปที่อยู่ในรอบเดียวกัน เก็บออเดอร์ด้วยก่อนทวนที่อยู่
    if(combinedText && !summarizedByProductImgs){
      const comboCodes = parsers.extractCodes(combinedText, { keepDuplicates: true });
      const comboQty = parsers.extractQty(combinedText);
      if(comboCodes.length){
        order.codes = comboCodes;
        order.colors = [];
        order.dressColors = [];
        order.qty = comboCodes.length + (order.krajomQty || 0);
        order.total = parsers.calcOrderTotal(order).total;
      } else if(comboQty && !order.qty){
        order.qty = comboQty;
        order.total = parsers.calcOrderTotal(order).total;
      }
    }
    if(!order.address && !order.phone){
      order.stage = 'await_address_correction';
      history.push({ role: 'user', text: '[ส่งรูปที่อยู่ - อ่านข้อมูลไม่ชัด]' }, { role: 'model', text: cfg.ADDRESS_IMAGE_REASK_REPLY });
      await stateMod.saveState(senderId, state);
      return await fbMod.sendText(senderId, cfg.ADDRESS_IMAGE_REASK_REPLY);
    }
    if(order.stage === 'await_order_confirm' && !parsers.hasExplicitOrderConfirmWithAddress(combinedText)){
      order.pendingAddrImgConfirm = true;
      const reAskOrderPartsImg = await fbMod.sendOrderConfirmSequence(senderId, order);
      history.push({ role: 'user', text: '[ส่งรูปที่อยู่ก่อนยืนยันออเดอร์] ' + [order.name, order.phone, order.address].filter(Boolean).join(' ') }, { role: 'model', text: '[เก็บที่อยู่ไว้แล้ว - ย้ำเช็คออเดอร์ก่อน] ' + reAskOrderPartsImg.join(' / ') });
      await stateMod.saveState(senderId, state);
      return;
    }
    order.pendingAddrImgConfirm = false;
    order.stage = 'await_address_image_confirm';
    const confirmParts = addrMod.buildAddressConfirmBubbles(order);
    history.push({ role: 'user', text: '[ส่งรูปที่อยู่] ' + [order.name, order.phone, order.address].filter(Boolean).join(' ') }, { role: 'model', text: '[ทวนที่อยู่จากรูป 2 ก้อน] ' + confirmParts.join(' / ') });
    await stateMod.saveState(senderId, state);
    if(summarizedByProductImgs) await rt.sleep(500);
    await addrMod.sendAddressConfirmSequence(senderId, order);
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
    const key = parsers.normalizeForDedup(txt);
    if(!key || sentTextsInBatch.has(key)) return false;
    sentTextsInBatch.add(key);
    await fbMod.sendText(senderId, txt);
    return true;
  }
  async function flushBubbles(logNote){
    for(let i = 0; i < bubbles.length; i++){
      const b = bubbles[i];
      if(b.type === 'welcome'){
        order.catalogSent = true;
        await fbMod.sendWelcomeSequence(senderId);
      } else if(b.type === 'style_images'){
        order.catalogSent = true;
        await fbMod.sendStyleImagesSequence(senderId, b.style);
      } else if(b.type === 'review'){
        order.reviewFollowupSent = true;
        if(!reviewImgsSentInBatch){
          reviewImgsSentInBatch = true;
          await fbMod.sendReviewImagesOnly(senderId);
        }
        await sendTextDedup(cfg.TRUE_TO_PIC_REPLY);
      } else if(b.type === 'fabric_review'){
        order.reviewFollowupSent = true;
        if(!reviewImgsSentInBatch){
          reviewImgsSentInBatch = true;
          await fbMod.sendReviewImagesOnly(senderId);
        }
        await sendTextDedup(cfg.FABRIC_REPLY);
      } else if(b.type === 'images' && b.files){
        for(const fn of b.files){
          if(cfg.BASE_URL) await fbMod.sendImage(senderId, cfg.BASE_URL + '/images/' + fn);
          await rt.sleep(500);
        }
      } else if(b.type === 'text' && b.text){
        await sendTextDedup(b.text);
      }
      if(i < bubbles.length - 1) await rt.sleep(550);
    }
    if(bubbles.length){
      const modelSummary = logNote || bubbles.map(function(b){ return b.text || ('[' + b.type + ']'); }).join(' / ').slice(0, 400);
      history.push({ role: 'user', text: combinedText }, { role: 'model', text: modelSummary });
      await stateMod.saveState(senderId, state);
    }
  }

  // เก็บหมายเหตุสี / สีที่ไม่เอา และรุ่นที่ลูกค้าเลือก (แขนระบาย/คอกลมมีแขน) ไว้ตั้งแต่ต้นเพื่อไม่ให้ลืมข้ามข้อความ
  parsers.applyColorNotesToOrder(order, combinedText);
  parsers.applyPreferredStyleToOrder(order, combinedText);
  if(parsers.isUseOldAddressRequest(combinedText, false)){
    order.requestedOldAddress = true;
  }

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
    if(parsers.isPhoneConfirmYes(combinedText) || parsers.isBareConfirm(combinedText)){
      const builtCodes = order.pendingBareCodes.map(function(num){ return order.pendingPrefix + num; });
      order.codes = builtCodes;
      order.colors = [];
      order.dressColors = [];
      order.qty = builtCodes.length + (order.krajomQty || 0);
      order.pendingBareCodes = [];
      order.pendingPrefix = '';
      order.remote = false;
      order.remoteImagesSent = false;
      const calcP = parsers.calcOrderTotal(order, false);
      order.total = calcP.total;
      const prodP = parsers.formatCodesByProduct(order.codes, order.colors, order);
      const freeTxtP = (order.qty >= 4) ? 'ส่งฟรีจ้า' : 'จ้า';
      order.stage = 'await_order_confirm';
      const pBubbles = parsers.buildOrderConfirmBubbles(order);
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
  const codeSwap = parsers.extractCodeReplacement(combinedText);
  if(codeSwap && order.codes && order.codes.length){
    const idxRem = order.codes.indexOf(codeSwap.removeCode);
    if(idxRem !== -1){
      order.codes.splice(idxRem, 1, codeSwap.addCode);
    } else {
      order.codes.push(codeSwap.addCode);
    }
    const wasDoneSwap = order.stage === 'done';
    order.qty = order.codes.length + (order.colors ? order.colors.length : 0) + (order.dressColors ? order.dressColors.length : 0) + (order.krajomQty || 0);
    const calcS = parsers.calcOrderTotal(order);
    order.total = calcS.total;
    const prodS = parsers.formatCodesByProduct(order.codes, order.colors, order);
    const freeTxtS = (order.qty >= 4 && !order.remote) ? 'ส่งฟรีจ้า' : 'จ้า';
    if(wasDoneSwap && order.name && order.phone && order.address){
      // แก้ไขออเดอร์หลังสรุปงาน: ถ้ายังไม่ครบ 10 นาทียังไม่ลงกลุ่ม LINE -> รีเซ็ตเวลานับใหม่ 10 นาทีด้วยใบสรุปที่แก้แล้ว (ไม่ต้องติดป้ายยกเลิกอันก่อนหน้า)
      if(!order.fbName){
        await fbMod.getFacebookUserName(senderId, order, pageId || order.pageId || rt.LAST_PAGE_ID);
      }
      const wasAlreadySentSwap = !!order.lineSent;
      const prevPendingSwap = rt.PENDING_LINE_ORDERS.get(String(senderId));
      const swapPrefix = wasAlreadySentSwap ? '⚠️ [แก้ไขออเดอร์เดิม - ยกเลิกอันก่อนหน้า]' : ((prevPendingSwap && prevPendingSwap.prefix) || '');
      order.doneAt = Date.now();
      order.lineSent = false;
      const updatedSum = parsers.formatOrderSummary(order);
      addTextBubble('swap_done', 'แก้ไขรหัสให้เรียบร้อยแล้วจ้าคุณพี่😘\n\n' + updatedSum);
      await flushBubbles('[แก้ไขออเดอร์หลังสรุปงาน] ' + updatedSum);
      await lineMod.schedulePendingLineOrder(senderId, order, updatedSum, { force: !!swapPrefix, prefix: swapPrefix });
      await stateMod.saveState(senderId, state, { silent: true });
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
    const swapBubbles = parsers.buildOrderConfirmBubbles(order, { lead: 'แก้ไขให้เรียบร้อยแล้วจ้า' });
    for(let si = 0; si < swapBubbles.length; si++){
      addTextBubble('swap_confirm_' + si, swapBubbles[si]);
    }
    await flushBubbles('[แก้ไขรหัส-สรุปเช็คออเดอร์ 2 ก้อน] ' + swapBubbles.join(' / '));
    return;
  }

  // =========================================================================
  // 5.85) เคสสินค้าตีกลับ / ส่งคืนขนส่งแล้ว / ปฏิเสธไม่รับของ -> เงียบไม่ตอบกลับ และไม่ส่งแจ้งกลุ่ม LINE
  // =========================================================================
  if(parsers.isReturnedOrRejectedParcelNotice(combinedText)){
    order.skipReviewFollowup = true;
    order.declined = true;
    order.parcelReturned = true;
    order.parcelReturnedAt = Date.now();
    order.isClaimCase = false;
    order.claimActiveAt = 0;
    stateMod.clearReadFollowup(senderId);
    console.log('[RETURNED-PARCEL-SILENT] Ignored returned/rejected parcel notice sender=' + senderId + ' text=' + combinedText.slice(0, 100).replace(/\n/g, ' '));
    history.push({ role: 'user', text: combinedText }, { role: 'model', text: '[สินค้าตีกลับ/ส่งคืนแล้ว - ไม่ตอบ]' });
    await stateMod.saveState(senderId, state, { silent: true });
    return;
  }
  if(order.parcelReturned && order.parcelReturnedAt && (Date.now() - Number(order.parcelReturnedAt) < 24 * 60 * 60 * 1000)){
    const _startsNewBuyAfterReturn = parsers.extractCodes(combinedText).length > 0 || !!parsers.extractQty(combinedText) || parsers.extractMultiStyleQty(combinedText).totalQty > 0 || parsers.isExplicitNewPurchaseDuringClaim(combinedText) || combinedLower.includes('สั่งใหม่');
    if(_startsNewBuyAfterReturn){
      order.parcelReturned = false;
      order.parcelReturnedAt = 0;
    } else if(!/[?？]|ไหม|มั้ย|มัย|เท่าไหร่|เท่าไร|คืนเงิน/.test(combinedLower)){
      order.skipReviewFollowup = true;
      stateMod.clearReadFollowup(senderId);
      console.log('[RETURNED-PARCEL-FOLLOWUP-SILENT] Ignored follow-up after parcel return sender=' + senderId + ' text=' + combinedText.slice(0, 100).replace(/\n/g, ' '));
      history.push({ role: 'user', text: combinedText }, { role: 'model', text: '[หลังแจ้งตีกลับ/ส่งคืน - ไม่ตอบ]' });
      await stateMod.saveState(senderId, state, { silent: true });
      return;
    }
  }

  // =========================================================================
  // 5.9) โหมดเคลม (แนวทางที่ 2): หลังแจ้งเคลมหรือหลังแอดมินส่ง ***เคลม ... End ภายใน 24 ชม.
  //      หากลูกค้าขอเปลี่ยนแบบ/สี/จำนวนของเคลม -> ห้ามคิดเงินและห้ามขอที่อยู่ใหม่ ให้ตอบรับและแจ้งเข้ากลุ่ม LINE แทน!
  // =========================================================================
  if(parsers.isActiveClaimWindow(order)){
    if(parsers.isExplicitNewPurchaseDuringClaim(combinedText)){
      order.isClaimCase = false;
      order.claimActiveAt = 0;
    } else if(parsers.isClaimAdjustmentMessage(combinedText) && !parsers.isMissingItemComplaint(combinedText) && !parsers.isWrongOrDefectComplaint(combinedText)){
      order.skipReviewFollowup = true;
      order.isClaimCase = true;
      order.claimActiveAt = Date.now();
      stateMod.clearReadFollowup(senderId);
      await lineMod.sendCanntAnswersToLineGroup(senderId, order, '[ลูกค้าแจ้งแก้รายการเคลม] ' + combinedText, pageId);
      addTextBubble('claim_adjust', cfg.CLAIM_ADJUST_REPLY);
      await flushBubbles('[โหมดเคลม - แจ้งแก้รายการเคลม] ' + cfg.CLAIM_ADJUST_REPLY);
      return;
    } else if(!parsers.isMissingItemComplaint(combinedText) && !parsers.isWrongOrDefectComplaint(combinedText) && !/[?？]|ไหม|มั้ย|มัย|กี่วัน|วันไหน|เมื่อไหร่|เมื่อไร/.test(combinedLower) && (parsers.isSilentAfterDone(combinedText) || parsers.isPhoneConfirmYes(combinedText) || combinedLower.includes('ที่อยู่เดิม') || combinedLower.includes('ขอบคุณ'))){
      order.skipReviewFollowup = true;
      stateMod.clearReadFollowup(senderId);
      console.log('[CLAIM-SILENT-ACK] Ignored claim ack/thanks sender=' + senderId + ' text=' + combinedText.slice(0, 80).replace(/\n/g, ' '));
      history.push({ role: 'user', text: combinedText }, { role: 'model', text: '[โหมดเคลม - ลูกค้ายืนยัน/ขอบคุณ ไม่ตอบแทรกแอดมิน]' });
      await stateMod.saveState(senderId, state, { silent: true });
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
      await lineMod.removePendingLineOrder(senderId, hadPendingCancel);
      stateMod.clearReadFollowup(senderId);
      addTextBubble('cancel_done', 'ค่ะ');
      await flushBubbles('[ลูกค้าขอยกเลิกหลังสรุปงาน] ค่ะ');
      if(wasAlreadySentCancel){
        if(!order.fbName){
          await fbMod.getFacebookUserName(senderId, order, pageId || order.pageId || rt.LAST_PAGE_ID);
        }
        await lineMod.sendOrderToLineGroup(parsers.formatOrderSummary(order), order, { force: true, prefix: '⚠️ [ลูกค้าขอยกเลิกออเดอร์]' });
      } else {
        console.log('[LINE-DELAY] Customer cancelled within 10-min delay window -> skipped LINE cancel notice customer=' + senderId);
      }
      return;
    }
    // ข้อ 41: สรุปงานเสร็จแล้วลูกค้าส่งที่อยู่ซ้ำมาอีก (โดยไม่ได้สั่งเพิ่ม) -> ตอบแค่ "จ้า"
    const hasNewOrderIntent = parsers.extractCodes(combinedText).length > 0 || parsers.extractQty(combinedText) || parsers.isAddMore(combinedText);
    if(!hasNewOrderIntent && (addrMod.hasAddressMarker(combinedText) || parsers.extractPhones(combinedText).length > 0) && !parsers.isDeliveryDaysQuestion(combinedText) && !parsers.isTrackingQuestion(combinedText) && !parsers.isShipDateQuestion(combinedText)){
      addTextBubble('done_addr_ack', 'จ้า');
      await flushBubbles('[สรุปงานแล้วลูกค้าส่งที่อยู่ซ้ำ] จ้า');
      return;
    }
    // ข้อ 36: หลังสรุปงาน ลูกค้าพิมพ์ "สั่งอีก 10 ตัว" / "สั่งเพิ่ม" -> รวมกับออเดอร์เดิม (ถ้าภายใน 24 ชม.) หรือเปิดออเดอร์ใหม่พร้อมป้ายแจ้ง LINE
    const addonMulti = parsers.extractMultiStyleQty(combinedText);
    const addonQty = addonMulti.styleCount >= 2 ? addonMulti.totalQty : parsers.extractQty(combinedText);
    const addonCodes = parsers.extractCodes(combinedText, { keepDuplicates: true });
    if((parsers.isAddMore(combinedText) || combinedLower.includes('ส่งพร้อมกัน')) && (addonQty || addonCodes.length)){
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
        const calcAdd = parsers.calcOrderTotal(order);
        order.total = calcAdd.total;
        const wasAlreadySentAdd = !!order.lineSent;
        const hadPendingAdd = !!order.linePending;
        const prevPendingAdd = rt.PENDING_LINE_ORDERS.get(String(senderId));
        await lineMod.removePendingLineOrder(senderId, hadPendingAdd);
        order.capiSent = false;
        order.lineSent = false;
        order.linePending = false;
        order.linePendingAt = 0;
        order.slipVerified = false;
        order.isLineUpdate = wasAlreadySentAdd ? '⚠️ [สั่งเพิ่ม - รวมกับออเดอร์เดิม]' : ((prevPendingAdd && prevPendingAdd.prefix) || '');
        const prodAdd = parsers.formatCodesByProduct(order.codes, order.colors, order);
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
    if(!parsers.hasPostDoneActionOrQuestion(combinedText) && !(addrMod.hasAddressMarker(combinedText) || parsers.extractPhones(combinedText).length > 0)){
      let shouldStaySilent = parsers.isClearPostDoneStatement(combinedText);
      if(!shouldStaySilent){
        shouldStaySilent = await geminiMod.isPostDoneStatementWithGemini(combinedText);
      }
      if(shouldStaySilent){
        console.log('[SILENT-POST-DONE-STATEMENT] Ignored sender=' + senderId + ' text=' + combinedText.slice(0, 100).replace(/\n/g, ' '));
        history.push({ role: 'user', text: combinedText }, { role: 'model', text: '[หลังสรุปงาน - ประโยคบอกเล่า ไม่ตอบ]' });
        await stateMod.saveState(senderId, state, { silent: true });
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
    const quickCallVerdict = parsers.classifyCourierCallReply(combinedText);
    const asksExplicitTrackNum = combinedLower.includes('เลขพัสดุ') || combinedLower.includes('ขอเลข') || combinedLower.includes('ของถึงไหน') || combinedLower.includes('ของอยู่ไหน') || combinedLower.includes('ของยุไหน');
    if(!asksExplicitTrackNum && (quickCallVerdict === 'NOT_CALLED' || quickCallVerdict === 'CALLED' || quickCallVerdict === 'WRONG_PHONE')){
      console.log('[COURIER-FALLBACK] Detected courier reply without echo -> verdict=' + quickCallVerdict + ' sender=' + senderId);
      order.stage = 'await_courier_call_reply';
    }
  }

  if(['await_courier_call_reply','await_tracking_phone_confirm','await_tracking_new_phone','await_tracking_new_phone_confirm'].includes(order.stage)){
    order.skipReviewFollowup = true;
    stateMod.clearReadFollowup(senderId);
    const tpNow = await stateMod.getTrackingProfile(senderId);
    const savedTrackPhone = order.trackingOldPhone || order.phone || (tpNow && tpNow.phone) || '';
    const trPhones = parsers.extractPhones(combinedText);
    const trPhoneIssue = trPhones.length === 0 ? parsers.getPhoneLengthIssue(combinedText) : null;

    if(order.stage === 'await_courier_call_reply'){
      let verdict = parsers.classifyCourierCallReply(combinedText);
      if(verdict === 'UNKNOWN'){
        verdict = await geminiMod.classifyCourierCallReplyWithGemini(combinedText);
      }
      if(verdict === 'WRONG_PHONE'){
        if(trPhoneIssue){
          const repErrW = parsers.phoneErrorReply(trPhoneIssue);
          addTextBubble('trk_phone_err', repErrW);
          await flushBubbles(repErrW);
          return;
        }
        order.trackingOldPhone = savedTrackPhone;
        const diffNew = trPhones.find(function(p){ return p !== savedTrackPhone; }) || trPhones[0] || '';
        if(diffNew && (!savedTrackPhone || diffNew !== savedTrackPhone)){
          order.pendingNewTrackingPhone = diffNew;
          order.stage = 'await_tracking_new_phone_confirm';
          const repCfmNew = parsers.buildPhoneConfirmBubbles(diffNew);
          addTextBubble('trk_new_phone_cfm_num', repCfmNew[0]);
          addTextBubble('trk_new_phone_cfm_ask', repCfmNew[1]);
          await flushBubbles('[ตามของ - แจ้งเบอร์ใหม่ ' + diffNew + '] ' + repCfmNew.join(' / '));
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
        addTextBubble('courier_apology', cfg.COURIER_APOLOGY_REPLY);
        await flushBubbles('[ตามของ - ขนส่งโทรหาแล้ว] ' + cfg.COURIER_APOLOGY_REPLY);
        return;
      }
      if(verdict === 'NOT_CALLED'){
        if(savedTrackPhone){
          order.trackingOldPhone = savedTrackPhone;
          order.stage = 'await_tracking_phone_confirm';
          const repCfmOld = parsers.buildPhoneConfirmBubbles(savedTrackPhone);
          addTextBubble('trk_old_phone_cfm_num', repCfmOld[0]);
          addTextBubble('trk_old_phone_cfm_ask', repCfmOld[1]);
          await flushBubbles('[ตามของ - ขนส่งไม่โทร -> เช็คเบอร์เดิม ' + savedTrackPhone + '] ' + repCfmOld.join(' / '));
          return;
        }
        order.stage = 'await_tracking_phone';
        const repNeedP = 'สักครู่นะจ้ะคุณพี่ รบกวนขอเบอร์โทรที่ใช้สั่งซื้อหน่อยจ้า เดี๋ยวทางร้านตรวจสอบและรีบตามให้เลยค่า😘';
        addTextBubble('trk_need_phone', repNeedP);
        await flushBubbles(repNeedP);
        return;
      }
    } else if(order.stage === 'await_tracking_phone_confirm'){
      const isWrong = parsers.isWrongPhoneText(combinedText);
      if(trPhones.length > 0){
        const sentP = trPhones[0];
        if(savedTrackPhone && sentP === savedTrackPhone && !isWrong){
          order.stage = order.doneAt ? 'done' : 'tracking_done';
          addTextBubble('courier_apology_ok', cfg.COURIER_APOLOGY_REPLY);
          await flushBubbles('[ตามของ - ยืนยันเบอร์เดิมตรง] ' + cfg.COURIER_APOLOGY_REPLY);
          return;
        }
        if(sentP !== savedTrackPhone){
          order.trackingOldPhone = savedTrackPhone;
          order.pendingNewTrackingPhone = sentP;
          order.stage = 'await_tracking_new_phone_confirm';
          const repCfmN = parsers.buildPhoneConfirmBubbles(sentP);
          addTextBubble('trk_new_cfm_num', repCfmN[0]);
          addTextBubble('trk_new_cfm_ask', repCfmN[1]);
          await flushBubbles('[ตามของ - ให้เบอร์ใหม่ ' + sentP + ' -> ทวนเบอร์] ' + repCfmN.join(' / '));
          return;
        }
      }
      if(trPhoneIssue){
        const repErrC = parsers.phoneErrorReply(trPhoneIssue);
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
      if(parsers.isPhoneConfirmYes(combinedText)){
        order.stage = order.doneAt ? 'done' : 'tracking_done';
        addTextBubble('courier_apology_yes', cfg.COURIER_APOLOGY_REPLY);
        await flushBubbles('[ตามของ - ยืนยันเบอร์เดิมถูก] ' + cfg.COURIER_APOLOGY_REPLY);
        return;
      }
    } else if(order.stage === 'await_tracking_new_phone'){
      if(trPhoneIssue){
        const repErrN = parsers.phoneErrorReply(trPhoneIssue);
        addTextBubble('trk_phone_err_n', repErrN);
        await flushBubbles(repErrN);
        return;
      }
      if(trPhones.length > 0){
        const newP = trPhones[0];
        order.pendingNewTrackingPhone = newP;
        order.stage = 'await_tracking_new_phone_confirm';
        const repCfmNP = parsers.buildPhoneConfirmBubbles(newP);
        addTextBubble('trk_cfm_np_num', repCfmNP[0]);
        addTextBubble('trk_cfm_np_ask', repCfmNP[1]);
        await flushBubbles('[ตามของ - รับเบอร์ใหม่ ' + newP + ' -> ทวนเบอร์] ' + repCfmNP.join(' / '));
        return;
      }
    } else if(order.stage === 'await_tracking_new_phone_confirm'){
      const newPending = order.pendingNewTrackingPhone || '';
      const isWrongN = parsers.isWrongPhoneText(combinedText);
      if(trPhones.length > 0){
        const sentNP = trPhones[0];
        if(sentNP !== newPending){
          order.pendingNewTrackingPhone = sentNP;
          const repReCfm = parsers.buildPhoneConfirmBubbles(sentNP);
          addTextBubble('trk_recfm_np_num', repReCfm[0]);
          addTextBubble('trk_recfm_np_ask', repReCfm[1]);
          await flushBubbles('[ตามของ - เปลี่ยนเบอร์ใหม่เป็น ' + sentNP + ' -> ทวนเบอร์] ' + repReCfm.join(' / '));
          return;
        }
        if(!isWrongN){
          const oldP = order.trackingOldPhone || (tpNow && tpNow.phone) || 'ไม่พบเบอร์เดิม';
          order.phone = newPending;
          await stateMod.saveTrackingProfile(senderId, { phone: newPending });
          order.pendingNewTrackingPhone = '';
          order.trackingOldPhone = '';
          order.stage = order.doneAt ? 'done' : 'tracking_done';
          addTextBubble('trk_fixed', cfg.TRACKING_PHONE_FIXED_REPLY);
          await flushBubbles('[ตามของ - แก้เบอร์ ' + oldP + ' -> ' + newPending + '] ' + cfg.TRACKING_PHONE_FIXED_REPLY);
          await lineMod.sendTrackingPhoneCorrectionToLineGroup(oldP, newPending);
          return;
        }
      }
      if(trPhoneIssue){
        const repErrNC = parsers.phoneErrorReply(trPhoneIssue);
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
      if(parsers.isPhoneConfirmYes(combinedText) && newPending){
        const oldP = order.trackingOldPhone || (tpNow && tpNow.phone) || 'ไม่พบเบอร์เดิม';
        order.phone = newPending;
        await stateMod.saveTrackingProfile(senderId, { phone: newPending });
        order.pendingNewTrackingPhone = '';
        order.trackingOldPhone = '';
        order.stage = order.doneAt ? 'done' : 'tracking_done';
        addTextBubble('trk_fixed_yes', cfg.TRACKING_PHONE_FIXED_REPLY);
        await flushBubbles('[ตามของ - ยืนยันแก้เบอร์ ' + oldP + ' -> ' + newPending + '] ' + cfg.TRACKING_PHONE_FIXED_REPLY);
        await lineMod.sendTrackingPhoneCorrectionToLineGroup(oldP, newPending);
        return;
      }
    }
  }

  // =========================================================================
  // 6.52) หลังตอบโปรเก่า 239/189 ("ตอนนี้ 4 ชุด 276.- ส่งฟรีจ้า คุณพี่รับ 4 ชุดเลยไหมจ้ะ")
  //       ถ้าลูกค้าตอบตกลง ("คะ"/"ค่ะ"/"รับค่ะ"/"เอาค่ะ") -> ให้ถามรหัส/สีที่ต้องการก่อน ห้ามชิงขอที่อยู่!
  // =========================================================================
  if((order.lastTopic === 'old_promo_239' || order.lastTopic === 'old_promo_189') && (!order.stage || order.stage === 'idle') && !order.declined){
    const _promoHasItemsOrAddr = parsers.extractCodes(combinedText).length > 0 || parsers.extractColors(combinedText).length > 0 || parsers.extractPhones(combinedText).length > 0 || addrMod.hasAddressMarker(combinedText) || parsers.extractBareNumberCodes(combinedText).length >= 2;
    const _promoIsFaq = parsers.isFabricQuestion(combinedText) || parsers.isSizeQuestion(combinedText) || parsers.isDeliveryDaysQuestion(combinedText) || parsers.isShipDateQuestion(combinedText) || parsers.isShopLocationQuestion(combinedText) || parsers.isReviewOrTruePicQuestion(combinedText) || parsers.isCanOpenParcelQuestion(combinedText) || parsers.isNotFitReturnQuestion(combinedText) || parsers.isCodFeeQuestion(combinedText) || parsers.isCodAvailabilityQuestion(combinedText) || parsers.isWantImagesRepeat(combinedText) || !!parsers.isOldPromo189Question(combinedText, order.lastTopic, history) || parsers.isCustomerDeclineOrder(combinedText);
    const _promoYes = parsers.isBareConfirm(combinedText) || parsers.isPhoneConfirmYes(combinedText) || /^(?:รับ|เอา|สั่ง)(?:ค่ะ|คะ|ครับ|คับ|จ้า|จ้ะ|ค่า|เลย|4\s*ชุด)?$/.test(combinedLower.trim());
    if(!_promoHasItemsOrAddr && !_promoIsFaq && _promoYes){
      order.lastTopic = '';
      const _alreadyHasPicked = (order.codes && order.codes.length >= 4) || (order.colors && order.colors.length >= 4) || (order.dressColors && order.dressColors.length >= 4);
      if(_alreadyHasPicked){
        order.qty = (order.codes ? order.codes.length : 0) + (order.colors ? order.colors.length : 0) + (order.dressColors ? order.dressColors.length : 0) + (order.krajomQty || 0);
        order.total = parsers.calcOrderTotal(order, false).total;
        const _pCfmParts = await fbMod.sendOrderConfirmSequence(senderId, order);
        history.push({ role: 'user', text: combinedText }, { role: 'model', text: '[รับโปร 4 ชุด 276 (มีลายแล้ว) -> เช็คออเดอร์ 2 ก้อน] ' + _pCfmParts.join(' / ') });
        await stateMod.saveState(senderId, state);
        return;
      }
      order.qty = 4;
      order.total = 276;
      order.stage = 'await_promo_items';
      const _replyAskPromoItems = 'ได้จ้า 4 ชุด 276.- ส่งฟรีจ้า คุณพี่รับเป็นสีไหน หรือให้ทางร้านคละสีสวยๆ ให้ดีจ้ะ😘';
      history.push({ role: 'user', text: combinedText }, { role: 'model', text: '[ลูกค้าตกลงรับ 4 ชุด 276 -> ถามรหัส/สีก่อนขอที่อยู่] ' + _replyAskPromoItems });
      await stateMod.saveState(senderId, state);
      return await fbMod.sendText(senderId, _replyAskPromoItems);
    }
  }
  if(order.stage === 'await_promo_items' && !order.declined){
    const _pmHasItems = parsers.extractCodes(combinedText).length > 0 || parsers.extractColors(combinedText).length > 0 || !!parsers.extractQty(combinedText) || parsers.extractMultiStyleQty(combinedText).totalQty > 0 || parsers.extractBareNumberCodes(combinedText).length >= 2;
    const _pmHasAddr = parsers.extractPhones(combinedText).length > 0 || addrMod.hasAddressMarker(combinedText);
    const _pmMixColor = !_pmHasItems && !_pmHasAddr && (combinedLower.includes('คละสี') || combinedLower.includes('สีไรก็ได้') || combinedLower.includes('สีอะไรก็ได้') || combinedLower.includes('สีอ่อน') || combinedLower.includes('สีเข้ม') || combinedLower.includes('สีสด') || combinedLower.includes('แล้วแต่ร้าน') || combinedLower.includes('จัดให้เลย'));
    if(_pmMixColor){
      if(!order.qty) order.qty = 4;
      if(!order.colorNote) order.colorNote = 'คละสีสวยๆ';
      order.total = parsers.calcOrderTotal(order, false).total;
      const _pmParts = await fbMod.sendOrderConfirmSequence(senderId, order);
      history.push({ role: 'user', text: combinedText }, { role: 'model', text: '[เลือกคละสี 4 ชุด -> เช็คออเดอร์ 2 ก้อน] ' + _pmParts.join(' / ') });
      await stateMod.saveState(senderId, state);
      return;
    }
  }
  if(order.stage === 'await_missing_codes' && !order.declined){
    const _mcHasCodes = parsers.extractCodes(combinedText).length > 0 || parsers.extractBareNumberCodes(combinedText).length >= 2;
    const _mcMix = !_mcHasCodes && (combinedLower.includes('คละสี') || combinedLower.includes('สีไรก็ได้') || combinedLower.includes('สีอะไรก็ได้') || combinedLower.includes('สีอ่อน') || combinedLower.includes('สีเข้ม') || combinedLower.includes('สีสด') || combinedLower.includes('แล้วแต่ร้าน') || combinedLower.includes('จัดให้เลย'));
    if(_mcMix){
      order.awaitingMissingCodes = false;
      if(!order.colorNote) order.colorNote = 'คละสีสวยๆ';
      if(order.phone && order.address){
        return await addrMod.proceedAfterAddress(senderId, state, combinedText);
      }
      const _mcParts = await fbMod.sendOrderConfirmSequence(senderId, order);
      history.push({ role: 'user', text: combinedText }, { role: 'model', text: '[ส่วนที่เหลือให้คละสี -> เช็คออเดอร์ 2 ก้อน] ' + _mcParts.join(' / ') });
      await stateMod.saveState(senderId, state);
      return;
    }
  }

  // =========================================================================
  // 6.55) สถานะรอเช็คออเดอร์ก่อนขอที่อยู่ (await_order_confirm)
  //       - ลค.ตอบ ถูก / ใช่ / โอเค / ค่ะ / ครับ / ส่งสติกเกอร์ -> ไปขอ ชื่อ-เบอร์-ที่อยู่ (ASK_ADDRESS_ONLY_REPLY) ทันที!
  //       - ลค.ตอบ ไม่ถูก / ผิด (โดยยังไม่แจ้งรหัสใหม่) -> ขอให้แจ้งรหัสหรือจำนวนใหม่อีกครั้ง
  //       - ลค.ส่งรหัส/สี/จำนวนเพิ่มหรือเปลี่ยน, ส่งที่อยู่มาเลย, หรือถามคำถาม -> ปล่อยไหลไปจัดการตามขั้นตอนปกติ
  // =========================================================================
  if(order.stage === 'await_order_confirm' && !order.declined){
    const _cfmHasItems = parsers.extractCodes(combinedText).length > 0 || parsers.extractColors(combinedText).length > 0 || !!parsers.extractQty(combinedText) || parsers.extractMultiStyleQty(combinedText).totalQty > 0 || parsers.extractBareNumberCodes(combinedText).length >= 2 || parsers.isSleevedDressStyle(combinedText) || parsers.isSleevelessOrRuffleStyle(combinedText);
    const _cfmHasAddrOrPhone = parsers.extractPhones(combinedText).length > 0 || parsers.getPhoneLengthIssue(combinedText) !== null || addrMod.hasAddressMarker(combinedText);
    const _cfmIsTransfer = parsers.isTransfer(combinedText);
    const _cfmIsFaq = parsers.isDeliveryDaysQuestion(combinedText) || parsers.isShipDateQuestion(combinedText) || parsers.isFabricQuestion(combinedText) || parsers.isSizeQuestion(combinedText) || parsers.isCanOpenParcelQuestion(combinedText) || parsers.isNotFitReturnQuestion(combinedText) || parsers.isShopLocationQuestion(combinedText) || parsers.isCodFeeQuestion(combinedText) || parsers.isCodAvailabilityQuestion(combinedText) || parsers.isReviewOrTruePicQuestion(combinedText) || parsers.isStockAvailabilityQuestion(combinedText) || parsers.isStyleRecommendationQuestion(combinedText) || parsers.isWantChooseColorQuestion(combinedText) || parsers.isWantImagesRepeat(combinedText) || !!parsers.isOldPromo189Question(combinedText, order.lastTopic, history) || !!parsers.isBargainOrWholesaleQuestion(combinedText);
    if(!_cfmHasItems && !_cfmHasAddrOrPhone && !_cfmIsTransfer && !_cfmIsFaq && !parsers.isCustomerDeclineOrder(combinedText) && !parsers.isTrackingQuestion(combinedText) && !parsers.isMissingItemComplaint(combinedText) && !parsers.isWrongOrDefectComplaint(combinedText) && !parsers.isNeedsAdminDirect(combinedText)){
      if(parsers.isOrderConfirmWrongOnly(combinedText)){
        const repWrongOrder = 'ขออภัยจ้าคุณพี่ รบกวนแจ้งรหัสหรือจำนวนชุดที่ต้องการใหม่อีกครั้งนะจ้ะ😘';
        history.push({ role: 'user', text: combinedText }, { role: 'model', text: '[ลูกค้าแจ้งรายการยังไม่ถูก] ' + repWrongOrder });
        await stateMod.saveState(senderId, state);
        return await fbMod.sendText(senderId, repWrongOrder);
      }
      const _askedOldAddrAtCfm = parsers.isUseOldAddressRequest(combinedText, true);
      if(parsers.isPhoneConfirmYes(combinedText) || parsers.isBareConfirm(combinedText) || parsers.isCODChoice(combinedLower) || _askedOldAddrAtCfm){
        if(parsers.isCOD(combinedText)) order.payment = 'cod';
        if(_askedOldAddrAtCfm) order.requestedOldAddress = true;
        // ถ้าลูกค้าส่งรูปที่อยู่ไว้ก่อนยืนยันออเดอร์ -> ยืนยันออเดอร์เสร็จแล้วให้ทวนที่อยู่จากรูปต่อทันที
        if(order.pendingAddrImgConfirm && (order.address || order.phone)){
          order.pendingAddrImgConfirm = false;
          order.stage = 'await_address_image_confirm';
          const cfmImgPartsAfter = addrMod.buildAddressConfirmBubbles(order);
          history.push({ role: 'user', text: combinedText }, { role: 'model', text: '[ยืนยันออเดอร์แล้ว -> ทวนที่อยู่จากรูปที่ส่งไว้] ' + cfmImgPartsAfter.join(' / ') });
          await stateMod.saveState(senderId, state);
          await addrMod.sendAddressConfirmSequence(senderId, order);
          return;
        }
        // ถ้าลูกค้าส่งที่อยู่แบบไม่มีเบอร์ไว้ก่อนยืนยันออเดอร์ -> ยืนยันออเดอร์เสร็จแล้วขอเบอร์โทรต่อทันที
        if(order.address && !order.phone && !order.addressFromPrevOrder && !order.requestedOldAddress){
          order.stage = 'await_phone';
          const repAskPhoneAfterCfm = 'ขอเบอร์โทรและเบอร์โทรสำรองด้วยจ้าคุณพี่ 🙏';
          history.push({ role: 'user', text: combinedText }, { role: 'model', text: '[ยืนยันออเดอร์แล้ว -> ขอเบอร์โทรต่อจากที่อยู่ที่ส่งไว้] ' + repAskPhoneAfterCfm });
          await stateMod.saveState(senderId, state);
          return await fbMod.sendText(senderId, repAskPhoneAfterCfm);
        }
        // ถ้าลูกค้าเพิ่งให้ที่อยู่ใหม่พร้อมเบอร์มาแล้วในออเดอร์รอบนี้ -> ไปขั้นตอนต่อได้เลย
        if(order.phone && order.address && !order.addressFromPrevOrder && !order.requestedOldAddress){
          if(!order.name){
            await addrMod.resolveOrderCustomerName(senderId, order, pageId, combinedText);
          }
          if(!order.name){
            order.stage = 'await_address';
            history.push({ role: 'user', text: combinedText }, { role: 'model', text: '[ยืนยันออเดอร์แล้ว ขาดชื่อ -> ถามชื่อ]' });
            await stateMod.saveState(senderId, state);
            return await fbMod.sendText(senderId, 'ขอชื่อด้วยจ้า😘');
          }
          return await addrMod.proceedAfterAddress(senderId, state, combinedText);
        }
        // เช็คที่อยู่เก่าของลูกค้าเก่าจากความจำ / Redis (365 วัน) / ประวัติแชท Facebook อัตโนมัติ!
        const oldAddrHit = await addrMod.lookupOldAddressForCustomer(senderId, order, pageId, { forceFbCheck: !!order.requestedOldAddress });
        if(oldAddrHit){
          order.name = oldAddrHit.name;
          order.phone = oldAddrHit.phone;
          order.phone2 = oldAddrHit.phone2 || '';
          order.address = oldAddrHit.address;
          order.addressSpellChecked = true;
          order.noMoo = false;
          order.addrAskCount = 0;
          order.addressFromPrevOrder = false;
          order.usingOldAddress = true;
          order.addressConfirmPrompt = cfg.OLD_ADDRESS_CONFIRM_Q;
          order.stage = 'await_address_image_confirm';
          const oldParts = addrMod.buildAddressConfirmBubbles(order);
          history.push({ role: 'user', text: combinedText }, { role: 'model', text: '[ลูกค้าเก่า -> ดึงที่อยู่เดิมทวน 2 ก้อน] ' + oldParts.join(' / ') });
          await stateMod.saveState(senderId, state);
          await addrMod.sendAddressConfirmSequence(senderId, order);
          return;
        }
        order.stage = 'await_address';
        if(order.requestedOldAddress){
          history.push({ role: 'user', text: combinedText }, { role: 'model', text: '[ขอใช้ที่อยู่เดิมแต่ไม่พบในประวัติ] ' + cfg.OLD_ADDRESS_NOT_FOUND_REPLY });
          await stateMod.saveState(senderId, state);
          return await fbMod.sendText(senderId, cfg.OLD_ADDRESS_NOT_FOUND_REPLY);
        }
        history.push({ role: 'user', text: combinedText }, { role: 'model', text: '[ลูกค้ายืนยันออเดอร์แล้ว -> ขอชื่อที่อยู่] ' + cfg.ASK_ADDRESS_ONLY_REPLY });
        await stateMod.saveState(senderId, state);
        return await fbMod.sendText(senderId, cfg.ASK_ADDRESS_ONLY_REPLY);
      }
    }
  }

  // =========================================================================
  // 6.58) ขั้นตอนรอที่อยู่ (await_address / await_address_after_transfer)
  //       ถ้าลูกค้าบอกว่า "ส่งที่เดิม / ที่อยุ่เดิม / ที่อนุ่เดิม / ม่องเก่า / เหมือนเดิม" (รวมพิมพ์ผิด/ภาษาถิ่น)
  //       -> ไปดึงที่อยู่เก่าจากประวัติมาทวน 2 ก้อน ("ที่อยู่เดิมนี้ ถูกไหมจ้ะ🥰") ถ้าไม่เจอแจ้งขออภัยขออีกรอบ
  // =========================================================================
  if((order.stage === 'await_address' || order.stage === 'await_address_after_transfer') && !order.declined){
    const _addrStHasPhoneOrMarker = parsers.extractPhones(combinedText).length > 0 || parsers.getPhoneLengthIssue(combinedText) !== null || addrMod.hasAddressMarker(combinedText);
    const _addrStHasItems = parsers.extractCodes(combinedText).length > 0 || !!parsers.extractQty(combinedText) || parsers.extractMultiStyleQty(combinedText).totalQty > 0;
    const _addrStIsFaq = parsers.isDeliveryDaysQuestion(combinedText) || parsers.isShipDateQuestion(combinedText) || parsers.isFabricQuestion(combinedText) || parsers.isSizeQuestion(combinedText) || parsers.isCanOpenParcelQuestion(combinedText) || parsers.isNotFitReturnQuestion(combinedText) || parsers.isShopLocationQuestion(combinedText) || parsers.isCodFeeQuestion(combinedText) || parsers.isCodAvailabilityQuestion(combinedText) || parsers.isReviewOrTruePicQuestion(combinedText) || parsers.isStockAvailabilityQuestion(combinedText) || parsers.isStyleRecommendationQuestion(combinedText) || parsers.isWantChooseColorQuestion(combinedText) || parsers.isWantImagesRepeat(combinedText) || !!parsers.isOldPromo189Question(combinedText, order.lastTopic, history) || !!parsers.isBargainOrWholesaleQuestion(combinedText) || parsers.isTransfer(combinedText) || parsers.isCustomerDeclineOrder(combinedText) || parsers.isTrackingQuestion(combinedText) || parsers.isMissingItemComplaint(combinedText) || parsers.isWrongOrDefectComplaint(combinedText) || parsers.isNeedsAdminDirect(combinedText);
    if(!_addrStHasPhoneOrMarker && !_addrStHasItems && !_addrStIsFaq){
      let _wantsOldAddrNow = parsers.isUseOldAddressRequest(combinedText, true);
      if(!_wantsOldAddrNow && !parsers.isStandaloneNameInput(combinedText) && !addrMod.isUseFacebookNamePhrase(combinedText) && combinedText.length >= 3 && combinedText.length <= 80){
        _wantsOldAddrNow = await geminiMod.isUseOldAddressWithGemini(combinedText);
      }
      if(_wantsOldAddrNow){
        if(parsers.isCOD(combinedText)) order.payment = 'cod';
        order.requestedOldAddress = true;
        const oldAddrHit2 = await addrMod.lookupOldAddressForCustomer(senderId, order, pageId, { forceFbCheck: true });
        if(oldAddrHit2){
          order.name = oldAddrHit2.name;
          order.phone = oldAddrHit2.phone;
          order.phone2 = oldAddrHit2.phone2 || '';
          order.address = oldAddrHit2.address;
          order.addressSpellChecked = true;
          order.noMoo = false;
          order.addrAskCount = 0;
          order.addressFromPrevOrder = false;
          order.usingOldAddress = true;
          order.addressConfirmPrompt = cfg.OLD_ADDRESS_CONFIRM_Q;
          order.stage = 'await_address_image_confirm';
          const oldParts2 = addrMod.buildAddressConfirmBubbles(order);
          history.push({ role: 'user', text: combinedText }, { role: 'model', text: '[ลูกค้าขอส่งที่เดิม -> ดึงที่อยู่เดิมทวน 2 ก้อน] ' + oldParts2.join(' / ') });
          await stateMod.saveState(senderId, state);
          await addrMod.sendAddressConfirmSequence(senderId, order);
          return;
        }
        history.push({ role: 'user', text: combinedText }, { role: 'model', text: '[ลูกค้าขอส่งที่เดิมแต่ไม่พบประวัติ] ' + cfg.OLD_ADDRESS_NOT_FOUND_REPLY });
        await stateMod.saveState(senderId, state);
        return await fbMod.sendText(senderId, cfg.OLD_ADDRESS_NOT_FOUND_REPLY);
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
    const _isPureFaqInterrupt = !addrMod.isAddressConfirmWrongOnly(combinedText)
      && !parsers.isPhoneConfirmYes(combinedText)
      && parsers.extractPhones(combinedText).length === 0
      && parsers.getPhoneLengthIssue(combinedText) === null
      && !addrMod.hasAddressMarker(combinedText)
      && (parsers.isDeliveryDaysQuestion(combinedText) || parsers.isShipDateQuestion(combinedText) || parsers.isFabricQuestion(combinedText) || parsers.isSizeQuestion(combinedText) || parsers.isCanOpenParcelQuestion(combinedText) || parsers.isNotFitReturnQuestion(combinedText) || parsers.isShopLocationQuestion(combinedText) || parsers.isCodFeeQuestion(combinedText) || parsers.isCodAvailabilityQuestion(combinedText) || parsers.isReviewOrTruePicQuestion(combinedText) || !!parsers.isOldPromo189Question(combinedText, order.lastTopic, history));

    if(!_isPureFaqInterrupt){
      const _corrPhones = parsers.extractPhones(combinedText);
      const _corrPhoneIssue = _corrPhones.length === 0 ? parsers.getPhoneLengthIssue(combinedText) : null;

      // 1) ตอบยืนยันว่า "ถูก" ในขั้นทวนที่อยู่
      if(order.stage === 'await_address_image_confirm' && parsers.isPhoneConfirmYes(combinedText) && !addrMod.hasAddressMarker(combinedText) && _corrPhones.length === 0 && !_corrPhoneIssue){
        if(!order.address){
          order.stage = 'await_address';
          const repNeedFullAddr = 'รบกวนขอ\nชื่อ \nเบอร์โทรและเบอร์โทรสำรอง \nที่อยู่จร้า📬😘';
          history.push({ role: 'user', text: combinedText }, { role: 'model', text: '[ยืนยันที่อยู่เดิมแต่ไม่พบข้อมูลในระบบ -> ขอที่อยู่] ' + repNeedFullAddr });
          await stateMod.saveState(senderId, state);
          return await fbMod.sendText(senderId, repNeedFullAddr);
        }
        if(!order.phone){
          order.stage = 'await_phone';
          const repAskPhoneImg = 'ขอเบอร์โทรและเบอร์โทรสำรองด้วยจ้าคุณพี่ 🙏';
          history.push({ role: 'user', text: combinedText }, { role: 'model', text: '[ยืนยันที่อยู่จากรูปถูก - ขาดเบอร์] ' + repAskPhoneImg });
          await stateMod.saveState(senderId, state);
          return await fbMod.sendText(senderId, repAskPhoneImg);
        }
        // ถ้าลูกค้าตอบ "ถูกค่ะ ปลายทาง" หรือ "ถูกค่ะ โอน" มาพร้อมกัน
        if(parsers.isCOD(combinedText) && !parsers.isRemote(order.address)){
          const chkCod = await addrMod.checkAddressMissing(order.address, { noMoo: !!order.noMoo });
          if(chkCod && chkCod.missing && chkCod.missing.length === 0){
            order.payment = 'cod';
            if(order.usingOldAddress){
              await fbMod.sendText(senderId, 'ได้จ้า เก็บปลายทางต้องติดต่อได้นะจ้ะ😘'); await rt.sleep(450);
              await stateMod.finalizeCompletedOrder(senderId, state, combinedText, pageId, order.isLineUpdate ? { force: true, prefix: order.isLineUpdate } : null);
              order.isLineUpdate = '';
              await stateMod.saveState(senderId, state);
              return;
            }
            order.stage = 'await_phone_confirm';
            await fbMod.sendText(senderId, 'ได้จ้า เก็บปลายทางต้องติดต่อได้นะจ้ะ😘'); await rt.sleep(400);
            await addrMod.sendPhoneConfirmSequence(senderId, order.phone);
            history.push({ role: 'user', text: combinedText }, { role: 'model', text: '[ยืนยันที่อยู่จากรูป+เลือกปลายทาง -> เช็คเบอร์ ' + order.phone + ']' });
            await stateMod.saveState(senderId, state);
            return;
          }
        }
        if(parsers.isTransfer(combinedText) && !parsers.isRemote(order.address) && order.qty && order.qty > 0){
          const chkTr = await addrMod.checkAddressMissing(order.address, { noMoo: !!order.noMoo });
          if(chkTr && chkTr.missing && chkTr.missing.length === 0){
            await fbMod.sendBankTransferSequence(senderId, order, false);
            history.push({ role: 'user', text: combinedText }, { role: 'model', text: '[ยืนยันที่อยู่จากรูป+เลือกโอน -> ส่งเลขบัญชี]' });
            await stateMod.saveState(senderId, state);
            return;
          }
        }
        return await addrMod.proceedAfterAddress(senderId, state, combinedText);
      }

      // 2) ตอบว่า "ผิด" เฉยๆ (ยังไม่พิมพ์ส่วนที่แก้) -> ขอให้พิมพ์ที่อยู่แบบเต็ม (ไม่ส่งกลุ่ม LINE มาริโอ้!)
      if(addrMod.isAddressConfirmWrongOnly(combinedText)){
        order.usingOldAddress = false;
        order.addressConfirmPrompt = '';
        order.stage = 'await_address_correction';
        history.push({ role: 'user', text: combinedText }, { role: 'model', text: '[ที่อยู่จากรูปผิด -> ขอพิมพ์เต็ม] ' + cfg.ADDRESS_IMAGE_REASK_REPLY });
        await stateMod.saveState(senderId, state);
        return await fbMod.sendText(senderId, cfg.ADDRESS_IMAGE_REASK_REPLY);
      }

      // 3) พิมพ์เบอร์ไม่ครบ/เกินมาเพียวๆ -> แจ้งให้พิมพ์เบอร์ใหม่
      if(_corrPhoneIssue && !addrMod.hasAddressMarker(combinedText)){
        const repPhoneErrImg = parsers.phoneErrorReply(_corrPhoneIssue);
        history.push({ role: 'user', text: combinedText }, { role: 'model', text: '[แก้ที่อยู่จากรูป - เบอร์' + (_corrPhoneIssue === 'long' ? 'เกิน' : 'ไม่ครบ') + '] ' + repPhoneErrImg });
        await stateMod.saveState(senderId, state);
        return await fbMod.sendText(senderId, repPhoneErrImg);
      }

      // 4) ลูกค้าพิมพ์ที่อยู่ใหม่ หรือพิมพ์เฉพาะส่วนที่ผิดมา -> เช็คว่าพิมพ์มาครบทั้งที่อยู่หรือไม่
      const _parsedTyped = addrMod.extractNameAndAddress(combinedText, '');
      const _typedHasFullAddr = addrMod.isFullTypedAddress(combinedText, _parsedTyped);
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
        order.addressDateText = parsers.formatThaiShortDate(order.addressSentAt);
        order.noMoo = false;
        order.addrAskCount = 0;
        order.usingOldAddress = false;
        order.addressConfirmPrompt = '';
        order.addressFromPrevOrder = false;
        await stateMod.saveTrackingProfile(senderId, { phone: order.phone, phone2: order.phone2, name: order.name, address: order.address, addressSentAt: order.addressSentAt, addressDateText: order.addressDateText });
        if(_corrPhoneIssue){
          order.stage = 'await_phone';
          const repIncFull = parsers.phoneErrorReply(_corrPhoneIssue);
          history.push({ role: 'user', text: combinedText }, { role: 'model', text: '[พิมพ์ที่อยู่เต็มแล้วแต่เบอร์ผิด] ' + repIncFull });
          await stateMod.saveState(senderId, state);
          return await fbMod.sendText(senderId, repIncFull);
        }
        if(!_effectivePhone){
          order.stage = 'await_phone';
          const repNeedPhoneFull = 'ขอเบอร์โทรและเบอร์โทรสำรองด้วยจ้าคุณพี่ 🙏';
          history.push({ role: 'user', text: combinedText }, { role: 'model', text: '[พิมพ์ที่อยู่เต็มแล้ว - ขาดเบอร์] ' + repNeedPhoneFull });
          await stateMod.saveState(senderId, state);
          return await fbMod.sendText(senderId, repNeedPhoneFull);
        }
        return await addrMod.proceedAfterAddress(senderId, state, combinedText);
      }

      // 5) ลูกค้าพิมพ์มาเฉพาะส่วนที่ผิด หรือพิมพ์ที่อยู่มาไม่ครบ -> นำไปรวมกับที่อยู่เก่าแล้วถามย้ำอีกครั้ง!
      const prevPhoneBeforeMerge = order.phone || '';
      const merged = await addrMod.mergeAddressCorrection(order, combinedText);
      if(merged.name) order.name = merged.name;
      if(merged.phone){
        if(prevPhoneBeforeMerge && merged.phone !== prevPhoneBeforeMerge){
          order.usingOldAddress = false;
        }
        order.phone = merged.phone;
      }
      order.addressConfirmPrompt = cfg.ADDRESS_IMAGE_CONFIRM_Q;
      if(merged.phone2) order.phone2 = merged.phone2;
      if(merged.address){
        order.address = await addrMod.correctThaiAddressSpelling(merged.address);
        order.addressSpellChecked = true;
      }
      order.addressSentAt = Date.now();
      order.addressDateText = parsers.formatThaiShortDate(order.addressSentAt);
      await stateMod.saveTrackingProfile(senderId, { phone: order.phone, phone2: order.phone2, name: order.name, address: order.address, addressSentAt: order.addressSentAt, addressDateText: order.addressDateText });
      order.stage = 'await_address_image_confirm';
      const reconfirmParts = addrMod.buildAddressConfirmBubbles(order);
      history.push({ role: 'user', text: combinedText }, { role: 'model', text: '[รวมส่วนที่แก้กับที่อยู่เดิม -> ทวนซ้ำ 2 ก้อน] ' + reconfirmParts.join(' / ') });
      await stateMod.saveState(senderId, state);
      await addrMod.sendAddressConfirmSequence(senderId, order);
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
      await stateMod.removePendingPhoneConfirm(senderId);
      stateMod.clearReadFollowup(senderId);
      addTextBubble('cancel_backup_stage', 'ค่ะ');
      await flushBubbles('[ลูกค้าขอยกเลิกตอนขอเบอร์สำรอง] ค่ะ');
      return;
    }
    const bkPhones = parsers.extractPhones(combinedText);
    const bkPhoneIssue = bkPhones.length === 0 ? parsers.getPhoneLengthIssue(combinedText) : null;
    if(bkPhoneIssue){
      const repErrBk = parsers.phoneErrorReply(bkPhoneIssue);
      history.push({ role: 'user', text: combinedText }, { role: 'model', text: '[เบอร์สำรองไม่ครบ/เกิน] ' + repErrBk });
      await stateMod.saveState(senderId, state);
      return await fbMod.sendText(senderId, repErrBk);
    }
    const backupNum = bkPhones.find(function(p){ return p !== order.phone; }) || '';
    await stateMod.removePendingPhoneConfirm(senderId);
    order.phoneConfirmAskedAt = 0;
    if(!order.payment) order.payment = order.slipVerified ? 'transfer' : 'cod';
    if(!order.qty) order.qty = (order.codes ? order.codes.length : 0) + (order.colors ? order.colors.length : 0) + (order.dressColors ? order.dressColors.length : 0) + (order.krajomQty || 0);
    if(!order.total && order.qty) order.total = parsers.calcOrderTotal(order).total;

    if(backupNum){
      // เคส 3.2: ลูกค้าให้เบอร์สำรองมา
      order.phone2 = backupNum;
      await fbMod.sendText(senderId, cfg.BACKUP_PHONE_ADDED_REPLY);
      await rt.sleep(500);
      await stateMod.finalizeCompletedOrder(senderId, state, combinedText, pageId, order.isLineUpdate ? { force: true, prefix: order.isLineUpdate } : null);
      order.isLineUpdate = '';
      await stateMod.saveState(senderId, state);
      return;
    }

    // เคส 3.1: ลูกค้าตอบเหตุผล/ไม่มี/มีเบอร์เดียว หรือข้อความอื่น
    await fbMod.sendText(senderId, cfg.BACKUP_PHONE_OK_REPLY);
    await rt.sleep(500);
    await stateMod.finalizeCompletedOrder(senderId, state, combinedText, pageId, order.isLineUpdate ? { force: true, prefix: order.isLineUpdate } : null);
    order.isLineUpdate = '';
    await stateMod.saveState(senderId, state);
    return;
  }

  // =========================================================================
  // 6.8A) ลูกค้าแจ้งแก้ไขที่อยู่/หมู่/บ้านเลขที่/ชื่อ ระหว่างค้างขั้นตอน (เช่น รอยืนยันเบอร์ หรือ รอเลือกปลายทาง/โอน)
  //       -> อัปเดตข้อมูลให้ถูกต้อง + ตอบรับว่าแก้ให้แล้ว + ย้อนถามคำถามเดิมที่ค้างไว้ (ห้ามสรุปงานทันที!)
  // =========================================================================
  const MID_ORDER_FIX_STAGES = ['await_phone_confirm', 'await_phone_choose', 'await_phone', 'await_payment', 'await_transfer_slip', 'await_transfer_confirm'];
  if(order.address && MID_ORDER_FIX_STAGES.includes(order.stage) && !order.declined){
    const _midFix = await addrMod.tryApplyMidOrderAddressOrNameFix(order, combinedText);
    if(_midFix){
      await stateMod.saveTrackingProfile(senderId, { phone: order.phone, phone2: order.phone2, name: order.name, address: order.address, addressSentAt: order.addressSentAt, addressDateText: order.addressDateText });
      const _followFix = parsers.buildPendingStageFollowup(order);
      const _followFixList = Array.isArray(_followFix) ? _followFix.filter(Boolean) : (_followFix ? [_followFix] : []);
      await fbMod.sendText(senderId, _midFix.reply);
      for(let fi = 0; fi < _followFixList.length; fi++){
        await rt.sleep(500);
        await fbMod.sendText(senderId, _followFixList[fi]);
      }
      history.push({ role: 'user', text: combinedText }, { role: 'model', text: '[' + _midFix.log + '] ' + _midFix.reply + (_followFixList.length ? (' / ' + _followFixList.join(' / ')) : '') });
      await stateMod.saveState(senderId, state);
      return;
    }
  }

  // =========================================================================
  // 6.8B) ลูกค้าแจ้งจุดสังเกตที่อยู่เพิ่ม (เช่น "บ้านอยู่ตรง 4 แยกของหมู่บ้านค่ะ") ระหว่างค้างขั้นตอน (เช่น รอยืนยันเบอร์)
  //       -> นำไปรวมไว้ในที่อยู่หลังบ้านเลขที่ + ตอบ "ได้จ้า🥰" + ย้อนถามคำถามเดิมที่ค้างไว้!
  // =========================================================================
  if(order.address && cfg.PENDING_INTERRUPT_STAGES.includes(order.stage) && order.stage !== 'await_address_image_confirm' && order.stage !== 'await_address_correction' && addrMod.isAddressLandmarkNote(combinedText)){
    order.address = addrMod.appendLandmarkToAddress(order.address, combinedText);
    order.addressSpellChecked = false;
    const followLandmark = parsers.buildPendingStageFollowup(order);
    const followList = Array.isArray(followLandmark) ? followLandmark.filter(Boolean) : (followLandmark ? [followLandmark] : []);
    await fbMod.sendText(senderId, 'ได้จ้า🥰');
    for(let fi = 0; fi < followList.length; fi++){
      await rt.sleep(500);
      await fbMod.sendText(senderId, followList[fi]);
    }
    history.push({ role: 'user', text: combinedText }, { role: 'model', text: '[รวมจุดสังเกตเข้าที่อยู่ -> ' + order.address + '] ได้จ้า🥰' + (followList.length ? (' / ' + followList.join(' / ')) : '') });
    await stateMod.saveState(senderId, state);
    return;
  }

  // =========================================================================
  // 6.8C) รอส่วนที่อยู่ที่ขาด (เช่น "หมู่อะไรจ้ะ", "ตำบลอะไรจ้ะ") -> ดักก่อน Section 7 เพื่อไม่ให้ "ไม่มีหมู่จ้า" หลุดไป FAQ/AI หรือถามหมู่วนซ้ำ!
  // =========================================================================
  if(order.stage === 'await_address_detail' && !order.declined){
    const _isDetailOrderOrQ = (parsers.isAddMore(combinedText) && (parsers.extractCodes(combinedText).length > 0 || !!parsers.extractQty(combinedText)))
      || parsers.isTransfer(combinedText)
      || parsers.isCustomerDeclineOrder(combinedText)
      || parsers.isTrackingQuestion(combinedText)
      || parsers.isMissingItemComplaint(combinedText)
      || parsers.isWrongOrDefectComplaint(combinedText)
      || parsers.isFabricQuestion(combinedText)
      || parsers.isSizeQuestion(combinedText)
      || parsers.isDeliveryDaysQuestion(combinedText)
      || parsers.isShipDateQuestion(combinedText)
      || parsers.isShopLocationQuestion(combinedText)
      || parsers.isNotHomeQuestion(combinedText)
      || parsers.isPriceOrDetailQuestion(combinedText);
    if(!_isDetailOrderOrQ){
      const _detPhones = parsers.extractPhones(combinedText);
      const _detPhoneIssue = _detPhones.length === 0 ? parsers.getPhoneLengthIssue(combinedText) : null;
      if(_detPhoneIssue){
        const _replyIncDet = parsers.phoneErrorReply(_detPhoneIssue);
        history.push({ role: 'user', text: combinedText }, { role: 'model', text: '[เบอร์' + (_detPhoneIssue === 'long' ? 'เกิน' : 'ไม่ครบ') + ' 10 หลัก] ' + _replyIncDet });
        await stateMod.saveState(senderId, state);
        return await fbMod.sendText(senderId, _replyIncDet);
      }
      if(_detPhones.length > 0){
        if(!order.phone) order.phone = _detPhones[0];
        if(_detPhones[1] && !order.phone2) order.phone2 = _detPhones[1];
      }
      const _missNowPre = order.missingAddrFields || [];
      const _mentionsNoMoo = addrMod.isNoMooReply(combinedText) || /(?:ไม่มีหมู่|ไม่มีหมู|ไม่ทราบหมู่|ไม่รู้หมู่)/.test(parsers.normalizeText(combinedText));
      if(_missNowPre.includes('หมู่') && _mentionsNoMoo){
        order.noMoo = true;
        // หากพิมพ์ส่วนอื่นมาพร้อมคำว่า "ไม่มีหมู่จ้า" ด้วย (เช่น "ไม่มีหมู่จ้า ต.ตาคลี") ให้รวมส่วนที่เหลือเข้าที่อยู่ด้วย
        const _restAfterNoMoo = parsers.normalizeText(combinedText).replace(/(?:ไม่มีหมู่|ไม่มีหมู|ไม่ทราบหมู่|ไม่รู้หมู่)(?:ค่ะ|คะ|ครับ|จ้า|จ้ะ|ค่า|นะ)?/g, '').trim();
        if(_restAfterNoMoo && !addrMod.isNoMooReply(_restAfterNoMoo)){
          const _otherMiss = _missNowPre.filter(function(f){ return f !== 'หมู่'; });
          order.address = addrMod.mergeAddressDetail(order.address, _restAfterNoMoo, _otherMiss, order.name);
          order.addressSpellChecked = false;
        }
      } else {
        order.address = addrMod.mergeAddressDetail(order.address, combinedText, _missNowPre, order.name);
        order.addressSpellChecked = false;
      }
      if(!order.phone){
        order.stage = 'await_phone';
        const _replyAskPPre = 'ขอเบอร์โทรและเบอร์โทรสำรองด้วยจ้าคุณพี่ 🙏';
        history.push({ role: 'user', text: combinedText }, { role: 'model', text: '[ได้ส่วนที่อยู่เพิ่มแล้ว ขาดเบอร์] ' + _replyAskPPre });
        await stateMod.saveState(senderId, state);
        return await fbMod.sendText(senderId, _replyAskPPre);
      }
      return await addrMod.proceedAfterAddress(senderId, state, combinedText);
    }
  }

  // =========================================================================
  // 7) ตรวจจับ FAQ รายข้อความ (เพื่อให้หลายคำถามใน 30 วิ ตอบแยกก้อนทีละอัน!)
  // =========================================================================
  const unhandledTexts = [];
  let hasActionableOrderOrFlow = false;
  let sentTrackingInBatch = false;
  const phonesInBatch = parsers.extractPhones(combinedText);
  const compactCombined = combinedText.replace(/\s+/g, '');
  const batchSplitTracking = parsers.isTrackingQuestion(combinedText) || parsers.isTrackingQuestion(compactCombined);
  const batchMissingComplaint = parsers.isMissingItemComplaint(combinedText);
  const batchWrongDefectComplaint = parsers.isWrongOrDefectComplaint(combinedText);

  async function handleTrackingMatched(phoneFromMsg){
    order.skipReviewFollowup = true;
    stateMod.clearReadFollowup(senderId);
    if(sentTrackingInBatch) return;
    sentTrackingInBatch = true;
    const tpTrackCheck = await stateMod.getTrackingProfile(senderId);
    if(parsers.isOrderedToday(order, tpTrackCheck)){
      console.log('[TRACKING-SAME-DAY] Ordered today -> replying same-day schedule without pushing LINE sender=' + senderId);
      addTextBubble('tracking_same_day', cfg.SAME_DAY_TRACKING_REPLY);
      return;
    }
    const usePhone = phoneFromMsg || (phonesInBatch.length ? phonesInBatch[0] : '');
    if(usePhone && !order.phone) order.phone = usePhone;
    const rTrack = await lineMod.sendTrackingToLineGroup(senderId, order, { phone: usePhone, pageId: pageId });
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
    stateMod.clearReadFollowup(senderId);
    if(kind === 'MISSING'){
      if(!sentTags.has('claim_missing')){
        sentTags.add('claim_missing');
        addTextBubble('claim_missing_1', cfg.CLAIM_APOLOGY_BUBBLE_1);
        addTextBubble('claim_missing_2', cfg.CLAIM_APOLOGY_BUBBLE_2);
        addTextBubble('claim_missing_3', cfg.CLAIM_MISSING_BUBBLE_3);
        await lineMod.sendCanntAnswersToLineGroup(senderId, order, combinedText, pageId);
      }
    } else {
      if(!sentTags.has('claim_defect')){
        sentTags.add('claim_defect');
        addTextBubble('claim_defect_1', cfg.CLAIM_APOLOGY_BUBBLE_1);
        addTextBubble('claim_defect_2', cfg.CLAIM_APOLOGY_BUBBLE_2);
        addTextBubble('claim_defect_3', cfg.CLAIM_DEFECT_BUBBLE_3);
        await lineMod.sendCanntAnswersToLineGroup(senderId, order, combinedText, pageId);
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
  if(parsers.isReceivedOrderFeedback(combinedText)){
    order.skipReviewFollowup = true;
    stateMod.clearReadFollowup(senderId);
    const recvReply = parsers.getReceivedOrderReply(combinedText);
    addTextBubble('received_thank', recvReply);
    await flushBubbles('[ลูกค้าแจ้งได้รับสินค้าแล้ว] ' + recvReply);
    return;
  }
  if(batchSplitTracking){
    await handleTrackingMatched(phonesInBatch.length ? phonesInBatch[0] : '');
    if(bubbles.length) await flushBubbles();
    return;
  }
  // เคสลูกค้าตอบว่า "พิมไปแล้วคะ / ส่งไปแล้ว / ดูข้างบน" ตอนบอทถามชื่อ -> ดึงชื่อจากที่อยู่ที่เก็บไว้หรือชื่อเฟสบุ๊คแทน ห้ามเอาคำว่า "พิมไปแล้ว" มาเป็นชื่อ!
  if((order.stage === 'await_address' || order.stage === 'await_address_after_transfer') && !order.name && order.address && parsers.isAlreadySentInfoPhrase(combinedText)){
    const reExt = addrMod.extractNameAndAddress(order.address, '');
    if(reExt && reExt.name && !parsers.isAlreadySentInfoPhrase(reExt.name)){
      order.name = reExt.name;
      if(reExt.address) order.address = reExt.address;
    }
    if(!order.name){
      const fbFallbackName = await fbMod.getFacebookUserName(senderId, order, pageId);
      if(fbFallbackName) order.name = addrMod.cleanName(fbFallbackName);
    }
    if(order.name && order.phone && order.address){
      order.address = addrMod.stripNameFromAddress(order.name, order.address);
      await stateMod.saveTrackingProfile(senderId, { phone: order.phone, phone2: order.phone2, name: order.name, address: order.address, addressSentAt: order.addressSentAt, addressDateText: order.addressDateText });
      return await addrMod.proceedAfterAddress(senderId, state, combinedText);
    }
  }
  // เคสลูกค้าส่งเฉพาะชื่อ หรือชื่อ-นามสกุล ระหว่างขั้นตอนขอชื่อ/เบอร์/ที่อยู่ (ไม่ให้หลุดไปกลุ่มมาริโอ้ตอบไม่ได้!)
  if((order.stage === 'await_address' || order.stage === 'await_address_after_transfer') && (parsers.isStandaloneNameInput(combinedText) || addrMod.isUseFacebookNamePhrase(combinedText))){
    if(addrMod.isUseFacebookNamePhrase(combinedText)){
      await addrMod.resolveOrderCustomerName(senderId, order, pageId, combinedText);
    } else {
      order.name = parsers.mergeCustomerName(order.name, combinedText);
    }
    await stateMod.saveTrackingProfile(senderId, { phone: order.phone, phone2: order.phone2, name: order.name, address: order.address, addressSentAt: order.addressSentAt, addressDateText: order.addressDateText });
    if(order.phone && order.address){
      return await addrMod.proceedAfterAddress(senderId, state, combinedText);
    }
    let replyAskRest = 'รับทราบชื่อจ้าคุณพี่ รบกวนขอเบอร์โทรและเบอร์โทรสำรอง พร้อมที่อยู่จัดส่งด้วยนะจ้ะ📬😘';
    if(order.phone && !order.address){
      replyAskRest = 'รับทราบชื่อจ้าคุณพี่ รบกวนขอที่อยู่จัดส่งด้วยนะจ้ะ📬😘';
    } else if(!order.phone && order.address){
      order.stage = 'await_phone';
      replyAskRest = 'รับทราบชื่อจ้าคุณพี่ รบกวนขอเบอร์โทรและเบอร์โทรสำรองด้วยจ้า🙏';
    }
    history.push({ role: 'user', text: combinedText }, { role: 'model', text: '[รับชื่อลูกค้า ' + order.name + ' -> ขอข้อมูลที่เหลือ] ' + replyAskRest });
    await stateMod.saveState(senderId, state);
    return await fbMod.sendText(senderId, replyAskRest);
  }
  // เคสถามว่ามีเก็บปลายทางไหมแบบพิมพ์แยกหลายข้อความ (เช่น "มีเก็บปลาย" + "ทาง") -> ตอบว่ามีจ้า ห้ามเผลอตั้ง payment=cod แล้วขอที่อยู่ก่อนสั่ง!
  const _batchHasOrderOrAddr = parsers.extractCodes(combinedText).length > 0 || !!parsers.extractQty(combinedText) || parsers.extractPhones(combinedText).length > 0 || addrMod.hasAddressMarker(combinedText);
  if(parsers.isCodAvailabilityQuestion(compactCombined) && !_batchHasOrderOrAddr && order.stage !== 'await_payment' && parsers.extractColors(combinedText).length === 0){
    addTextBubble('cod_avail_batch', 'มีจ้า เก็บปลายทางต้องติดต่อได้นะจ้ะ😘');
    const isIntCodQ = cfg.PENDING_INTERRUPT_STAGES.includes(order.stage) && !order.declined;
    if(isIntCodQ){
      const fCodQ = parsers.buildPendingStageFollowup(order);
      if(Array.isArray(fCodQ)){
        for(let fi = 0; fi < fCodQ.length; fi++){ if(fCodQ[fi]) addTextBubble('stage_followup_' + fi, fCodQ[fi]); }
      } else if(fCodQ){
        addTextBubble('stage_followup', fCodQ);
      }
    }
    await flushBubbles('[ถามมีปลายทางไหม] มีจ้า เก็บปลายทางต้องติดต่อได้นะจ้ะ😘');
    return;
  }
  // เคสถามความเห็นว่าแม่ค้าชอบแบบไหน / แบบไหนใส่สบายกว่า (รองรับพิมพ์แยกหลายบรรทัด เช่น "แล้วแม่ค้าชอบใส่แบบไหน..." + "บอกน่อยดิ")
  if(parsers.isStyleRecommendationQuestion(combinedText) && !_batchHasOrderOrAddr){
    if(order.stage === 'await_tracking_phone') order.stage = 'idle';
    addTextBubble('style_recommend', cfg.WHICH_STYLE_REPLY);
    const isIntStyle = cfg.PENDING_INTERRUPT_STAGES.includes(order.stage) && !order.declined;
    if(isIntStyle){
      const fStyle = parsers.buildPendingStageFollowup(order);
      if(Array.isArray(fStyle)){
        for(let fi = 0; fi < fStyle.length; fi++){ if(fStyle[fi]) addTextBubble('stage_followup_' + fi, fStyle[fi]); }
      } else if(fStyle){
        addTextBubble('stage_followup', fStyle);
      }
    }
    await flushBubbles('[แนะนำแบบชุด] ' + cfg.WHICH_STYLE_REPLY);
    return;
  }

  for(const msg of textItems){
    const low = msg.toLowerCase();
    const tr = msg.trim();
    const hasCodesHere = parsers.extractCodes(msg).length > 0;
    const hasColorsHere = parsers.extractColors(msg).length > 0;
    const hasQtyHere = !!parsers.extractQty(msg) || parsers.extractMultiStyleQty(msg).totalQty > 0;
    const phonesHere = parsers.extractPhones(msg);
    const hasPhoneOrAddrHere = phonesHere.length > 0 || addrMod.hasAddressMarker(msg) || !!parsers.getPhoneLengthIssue(msg);
    let matchedFaqInMsg = false;

    // หากเพิ่งส่งตามของในแบตช์นี้แล้ว และข้อความถัดมาเป็นแค่เบอร์โทรที่ส่งตามมาในรอบเดียวกัน -> ข้ามไม่ส่งซ้ำ
    if(sentTrackingInBatch && phonesHere.length > 0 && !addrMod.hasAddressMarker(msg) && !hasCodesHere && !hasColorsHere && !hasQtyHere){
      matchedFaqInMsg = true;
      continue;
    }

    // 7.05 เคสเคลม/ปัญหาสินค้า (ของไม่ครบ / ส่งผิดลายผิดสี / มีตำหนิชำรุด) & คำขอคุยแอดมิน -> เช็คก่อนตามของและก่อนทักแรกเสมอ!
    if(parsers.isMissingItemComplaint(msg)){
      await handleClaimMatched('MISSING');
      matchedFaqInMsg = true;
      continue;
    }
    if(parsers.isWrongOrDefectComplaint(msg)){
      await handleClaimMatched('WRONG_DEFECT');
      matchedFaqInMsg = true;
      continue;
    }
    if(parsers.hasComplaintHint(msg) && !hasCodesHere && !addrMod.hasAddressMarker(msg) && !parsers.isNotFitReturnQuestion(msg) && !parsers.isFabricQuestion(msg) && !parsers.isSizeQuestion(msg)){
      const aiComp = await geminiMod.classifyComplaintWithGemini(combinedText);
      if(aiComp === 'MISSING' || aiComp === 'WRONG_DEFECT'){
        await handleClaimMatched(aiComp);
        matchedFaqInMsg = true;
        continue;
      }
    }
    if(parsers.isNeedsAdminDirect(msg)){
      order.skipReviewFollowup = true;
      order.stage = 'await_admin_reply';
      stateMod.clearReadFollowup(senderId);
      if(!sentTags.has('needs_admin_direct')){
        sentTags.add('needs_admin_direct');
        addTextBubble('holding_admin', cfg.HOLDING_ADMIN_REPLY);
        await lineMod.sendCanntAnswersToLineGroup(senderId, order, combinedText, pageId);
      }
      matchedFaqInMsg = true;
      continue;
    }

    // 7.0 เช็คการตามของ / ขอเลขพัสดุ (ทั้งคีย์เวิร์ดและ AI) ก่อนเช็คทักแรก เพื่อไม่ให้ลูกค้าเก่าที่กลับมาตามของโดนส่งรูปแคตตาล็อก
    let isTrackingMsg = parsers.isTrackingQuestion(msg);
    if(!isTrackingMsg && parsers.hasTrackingHint(msg) && !hasCodesHere && !addrMod.hasAddressMarker(msg)
      && !parsers.isDeliveryDaysQuestion(msg) && !parsers.isShipDateQuestion(msg) && !parsers.isCodFeeQuestion(msg) && !parsers.isCodAvailabilityQuestion(msg)
      && !parsers.isPriceOrDetailQuestion(msg) && !parsers.isFabricQuestion(msg) && !parsers.isSizeQuestion(msg) && !parsers.isShopLocationQuestion(msg)
      && !parsers.isWantImagesRepeat(msg) && !parsers.isReviewOrTruePicQuestion(msg) && !parsers.isCanOpenParcelQuestion(msg) && !parsers.isNotFitReturnQuestion(msg) && !parsers.isNotHomeQuestion(msg)
      && !parsers.isTransfer(msg) && !parsers.isCOD(msg)){
      isTrackingMsg = await geminiMod.isTrackingInquiryWithGemini(msg);
    }
    if(isTrackingMsg){
      await handleTrackingMatched(phonesHere.length ? phonesHere[0] : '');
      matchedFaqInMsg = true;
      continue;
    }

    // 7.06 ถามเช็คสต็อก (เช่น "ชุดลายดอกสีฟ้ามีของไหม", "A01 มีของไหม") -> ตอบทันทีไม่ส่งรูป 77 รูป และไม่ไหลไปสร้างออเดอร์เอง
    if(parsers.isStockAvailabilityQuestion(msg)){
      addTextBubble('stock_avail', cfg.STOCK_AVAILABLE_REPLY);
      matchedFaqInMsg = true;
      continue;
    }

    // 7.07 ขอดูรูปเฉพาะรุ่นชัดๆ (เช่น "ขอดูคอกลมชัดๆ", "ขอดูแขนระบาย", "ขอดูแบบมีแขน") -> ส่งรูปเฉพาะรุ่นนั้นให้ลูกค้าดูทันที!
    const stylePhotoReq = parsers.detectStylePhotoRequest(msg);
    if(stylePhotoReq){
      if(stylePhotoReq === 'dress') order.preferredType = 'ชุดเดรสคอกลมมีแขน';
      else if(stylePhotoReq === 'ruffle') order.preferredType = 'ชุดนอนแขนระบาย';
      const styleTag = 'style_images_' + stylePhotoReq;
      if(!sentTrackingInBatch && !sentTags.has('claim_missing') && !sentTags.has('claim_defect') && !sentTags.has(styleTag)){
        sentTags.add(styleTag);
        bubbles.push({ type: 'style_images', style: stylePhotoReq });
      }
      matchedFaqInMsg = true;
      continue;
    }

    // 7.1 ทักแรก / ขอดูรูปซ้ำ (ข้อ 22, 51, 63, 89) — ห้ามส่งรูปสินค้าเด็ดขาดถ้าเป็นการตามของหรือเคสเคลม!
    const isSingleLetterFirst = ['A','B','D','ด'].includes(tr.toUpperCase());
    const isKrajomColorAsk = order.lastTopic === 'krajom' && (low.includes('สี') || low.includes('ลาย')) && !low.includes('แขนระบาย') && !low.includes('เดรส') && !low.includes('คอกลม');
    if(isKrajomColorAsk && parsers.isWantImagesRepeat(msg)){
      addTextBubble('krajom_pic', 'ขออภัยค่า กระโจมอกมีรูปเดียว แต่มีหลายสีจ้า คุณพี่สามารถระบุสีที่ต้องการได้เลยค่า😘');
      matchedFaqInMsg = true;
      continue;
    }
    const explicitWelcome = parsers.isWantImagesRepeat(msg) && !low.includes('กระโจม') && !low.includes('กะโจม');
    const implicitFirstWelcome = !sentTrackingInBatch && !sentTags.has('claim_missing') && !sentTags.has('claim_defect')
      && !order.skipReviewFollowup && !cfg.TRACKING_STAGES.includes(order.stage)
      && history.length === 0 && !isSingleLetterFirst && !hasCodesHere && !hasColorsHere && !hasQtyHere && !hasPhoneOrAddrHere
      && !parsers.isFabricQuestion(msg) && !parsers.isSizeQuestion(msg) && !parsers.isPriceOrDetailQuestion(msg) && !parsers.isStockAvailabilityQuestion(msg) && !parsers.isReceivedOrderFeedback(msg) && !parsers.isReturnedOrRejectedParcelNotice(msg) && !parsers.isWantChooseColorQuestion(msg) && !parsers.isOldPromo189Question(msg, order.lastTopic, history) && !parsers.isStylePriceQuestion(msg) && !low.includes('กระโจม') && !low.includes('กะโจม');
    if(explicitWelcome || implicitFirstWelcome){
      // กันพลาด 100%: ถ้าไม่ใช่คำทัก/ขอดูรูปตรงๆ ให้เช็คกับ Gemini ก่อนว่าเป็นการแจ้งปัญหาสินค้าหรือการตามของหรือไม่
      if(!explicitWelcome && tr.length >= 5){
        const aiCompW = await geminiMod.classifyComplaintWithGemini(combinedText);
        if(aiCompW === 'MISSING' || aiCompW === 'WRONG_DEFECT'){
          await handleClaimMatched(aiCompW);
          matchedFaqInMsg = true;
          continue;
        }
        if(parsers.hasTrackingHint(msg) && await geminiMod.isTrackingInquiryWithGemini(msg)){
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
      const kOrder = parsers.extractKrajomOrder(msg);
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
          addTextBubble('krajom_detail', cfg.KRAJOM_MSG);
          addTextBubble('krajom_ask', cfg.MSG3);
          matchedFaqInMsg = true;
          continue;
        }
        if(low.includes('แบบไหน') || low.includes('ยังไง') || low.includes('ราคา')){
          addTextBubble('krajom_detail', cfg.KRAJOM_MSG);
          matchedFaqInMsg = true;
          continue;
        }
      }
    }

    // 7.3 โปรเก่า 3 ชุด 189 และ 4 ชุด 239 (ข้อ 73, 74, 75, 76 + จะมีอีกมะไรคะ + 4ชุด 239 + ตื๊อต่อรองโปรเก่า 3 แบบตามบริบท)
    const oldPromo = parsers.isOldPromo189Question(msg, order.lastTopic, history);
    if(oldPromo){
      if(oldPromo === 'expired_239'){
        order.lastTopic = 'old_promo_239';
        addTextBubble('old_promo_239', cfg.OLD_PROMO_239_REPLY);
        if(!hasCodesHere && !hasColorsHere && !hasPhoneOrAddrHere){
          addTextBubble('old_promo_239_now', cfg.OLD_PROMO_239_NOW_REPLY);
          matchedFaqInMsg = true;
          continue;
        }
        matchedFaqInMsg = true;
      } else if(oldPromo === 'pushback'){
        const pbBubbles = parsers.buildOldPromoPushbackBubbles(msg, order, history);
        for(let pi = 0; pi < pbBubbles.length; pi++){
          addTextBubble(pi === 0 ? 'old_promo_pushback' : ('old_promo_pushback_' + pi), pbBubbles[pi]);
        }
        matchedFaqInMsg = true;
        continue;
      } else {
        if(order.lastTopic !== 'old_promo_239') order.lastTopic = 'old_promo_189';
        if(oldPromo === 'notify'){
          addTextBubble('old_promo_notify', cfg.OLD_PROMO_NOTIFY_REPLY);
        } else if(oldPromo === 'no_more'){
          addTextBubble('old_promo_no_more', cfg.OLD_PROMO_NO_MORE_REPLY);
        } else {
          addTextBubble('old_promo', cfg.OLD_PROMO_REPLY);
        }
        matchedFaqInMsg = true;
        continue;
      }
    }

    // 7.4 เนื้อผ้า / ผ้าถุง / ร้อนไหม / หนาบาง (ข้อ 1, 18, 94, 95)
    if(parsers.isFabricQuestion(msg)){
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
    } else if(parsers.isReviewOrTruePicQuestion(msg)){
      if(!sentTags.has('review')){
        sentTags.add('review');
        bubbles.push({ type: 'review' });
      }
      matchedFaqInMsg = true;
    }

    // 7.6 ใส่ไม่ได้คืนได้ไหม
    if(parsers.isNotFitReturnQuestion(msg)){
      addTextBubble('not_fit', cfg.NOT_FIT_RETURN_REPLY);
      matchedFaqInMsg = true;
    }

    // 7.7 แกะดูของก่อนจ่ายเงินได้ไหม (ข้อ 103 ถ้ามาพร้อม "เก็บเงินปลายทาง" ให้รวมคำตอบสวยๆ + ขอที่อยู่)
    if(parsers.isCanOpenParcelQuestion(msg)){
      if(parsers.isCOD(msg)){
        order.payment = 'cod';
        addTextBubble('cod_open', 'เก็บปลายทางต้องติดต่อได้นะจ้ะ😘  แกะเช็คได้จ้า🥰');
        if(!order.phone || !order.address){
          order.stage = 'await_address';
          addTextBubble('cod_open_addr', 'รบกวนขอ\nชื่อ \nเบอร์โทรและเบอร์โทรสำรอง \nที่อยู่จร้า📬😘');
        } else {
          order.stage = 'await_phone_confirm';
          const _openPhoneParts = parsers.buildPhoneConfirmBubbles(order.phone);
          addTextBubble('cod_open_phone_num', _openPhoneParts[0]);
          addTextBubble('cod_open_phone_ask', _openPhoneParts[1]);
        }
        hasActionableOrderOrFlow = true;
        matchedFaqInMsg = true;
        continue;
      } else {
        addTextBubble('can_open', cfg.CAN_OPEN_PARCEL_REPLY);
        matchedFaqInMsg = true;
      }
    }

    // 7.8 ความยาวเท่ากันไหม (ข้อ 83)
    if(parsers.isSameLengthQuestion(msg)){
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
    if(parsers.isSizeQuestion(msg) && !hasColorsHere && !hasCodesHere){
      addTextBubble('size', parsers.getSpecificSizeReply(msg, order));
      matchedFaqInMsg = true;
    }

    // 7.12 หน้าร้านอยู่ที่ไหน (ข้อ 11)
    if(parsers.isShopLocationQuestion(msg)){
      addTextBubble('shop_loc', cfg.SHOP_LOCATION_REPLY);
      matchedFaqInMsg = true;
    }

    // 7.13 กี่วันถึง / ส่งวันไหน / เลขพัสดุ / ไม่อยู่บ้าน / ขนส่งอะไร (ข้อ 34, 43, 45, 104, 108, 109)
    if(parsers.isDeliveryDaysQuestion(msg)){
      addTextBubble('delivery_days', cfg.DELIVERY_DAYS_REPLY);
      matchedFaqInMsg = true;
    }
    if(parsers.isShipDateQuestion(msg)){
      addTextBubble('ship_date', 'สั่งวันนี้ส่งพรุ่งนี้ค่า😘');
      matchedFaqInMsg = true;
    }
    if(parsers.isNotHomeQuestion(msg)){
      addTextBubble('not_home', 'ถ้าไม่อยู่บ้านคุณพี่ก็สามารถฝากเงินไว้กับคนรู้จัก หรือโอนเงินให้พนักงานส่งของก็ได้ค่า🥰');
      matchedFaqInMsg = true;
    }
    if(low.includes('ส่งขนส่งอะไร') || low.includes('ขนส่งอะไร') || low.includes('ส่งของอะไร')){
      addTextBubble('ship_co', 'J&T จ้าคุณพี่😘');
      matchedFaqInMsg = true;
    }

    // 7.14 ขอดูรูปตัวที่เลือก (ข้อ 31, 33)
    if(parsers.isShowSelectedPhotosQuestion(msg)){
      const sentSelected = await fbMod.sendSelectedCodeImages(senderId, order.codes);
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
    if(low.includes('ราคาไม่มีแขน') || (low.includes('ไม่มีแขน') && low.includes('ราคา')) || (!hasCodesHere && !hasColorsHere && !hasQtyHere && parsers.isSleevelessOrRuffleStyle(msg) && parsers.hasPriceAskKeyword(msg))){
      order.preferredType = 'ชุดนอนแขนระบาย';
      addTextBubble('sleeveless_price', 'มีจ้า แบบไม่มีแขนจะเป็นชุดนอนแขนระบาย ชุดละ 69.- สั่ง 4 ชุดส่งฟรีจ้า ระบุสีได้เลยค่า🥰');
      matchedFaqInMsg = true;
      continue;
    }
    if(low.includes('ราคามีแขน') || (parsers.isSleevedDressStyle(msg) && low.includes('ราคา')) || (!hasCodesHere && !hasColorsHere && !hasQtyHere && parsers.isSleevedDressStyle(msg) && parsers.hasPriceAskKeyword(msg))){
      order.preferredType = 'ชุดเดรสคอกลมมีแขน';
      addTextBubble('sleeved_price', 'มีจ้า แบบมีแขนจะเป็นชุดเดรสคอกลมมีแขน ชุดละ 69.- สั่ง 4 ชุดส่งฟรีจ้า ระบุสีได้เลยค่า🥰');
      matchedFaqInMsg = true;
      continue;
    }
    if(!hasCodesHere && !hasColorsHere && !hasQtyHere && !hasPhoneOrAddrHere){
      const cleanStyleOnly = low.replace(/^(?:เอา|รับ|ขอ|สั่ง)?\s*(?:แบบ|รุ่น|ชุด)?\s*/, '').replace(/\s*(?:นะคะ|นะค่ะ|นะครับ|ค่ะ|คะ|ครับ|จ้า|จ้ะ|จ๊ะ|ค่า|นะ)+$/, '').trim();
      if(['ไม่มีแขน','แบบไม่มีแขน','ไม่เอาแขน','แขนกุด','แขนระบาย','ระบายแขน','ระบาย','ชุดแขนระบาย','ชุดนอนแขนระบาย','ชุดนอนไม่มีแขน','ชุดนอนแขนกุด'].includes(cleanStyleOnly)){
        order.preferredType = 'ชุดนอนแขนระบาย';
        addTextBubble('arm_ruffle_ack', 'จ้า แขนระบาย😘');
        matchedFaqInMsg = true;
        continue;
      }
      if(['มีแขน','แบบมีแขน','แขนสั้น','คอกลม','คอกลมมีแขน','คอกลมแบบมีแขน','คอกลมแขนสั้น','ชุดคอกลม','ชุดคอกลมมีแขน','ชุดคอกลมแบบมีแขน','ชุดคอกลมแขนสั้น','เดรสคอกลม','เดรสคอกลมมีแขน','เดรสคอกลมแขนสั้น','ชุดเดรสคอกลม','ชุดเดรสคอกลมมีแขน','ชุดเดรสคอกลมแขนสั้น','เดรสมีแขน','เดรสแขนสั้น','ชุดเดรสแขนสั้น'].includes(cleanStyleOnly)){
        order.preferredType = 'ชุดเดรสคอกลมมีแขน';
        addTextBubble('dress_sleeved_ack', 'จ้า ชุดเดรสคอกลมมีแขน😘');
        matchedFaqInMsg = true;
        continue;
      }
    }

    // 7.18 ข้อ 5, 19, 57, 60, 77: ยกกระสอบ / ราคาส่ง / ต่อรองราคา
    const bargainType = parsers.isBargainOrWholesaleQuestion(msg);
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
      addTextBubble('bargain_price', cfg.LOWEST_PRICE_REPLY);
      matchedFaqInMsg = true;
      // ข้อ 77: "รับ 10 ชุด ตัวละ50 ได้ไหม" -> ส่งก้อนที่ 2 สรุป 10 ชุดและขอที่อยู่ต่อ!
      if(!hasQtyHere) continue;
    }

    // 7.19 ข้อ 2, 25, 62, 65, 72: ถามเรื่องปลายทาง / บวกเพิ่มไหม (ต้องเช็คก่อนเลือกจ่าย COD!)
    if(parsers.isCodFeeQuestion(msg)){
      if(low.includes('ถูกต้องไหม') || low.includes('ถูกต้องมั้ย')){
        addTextBubble('cod_fee', '4 ชุด ชุดละ 69.- ส่งฟรี ปลายทางไม่บวกเพิ่มจ้า🥰');
      } else {
        addTextBubble('cod_fee', 'สั่ง 4 ชุดส่งฟรี ปลายทางไม่บวกเพิ่มจ้า😘');
      }
      matchedFaqInMsg = true;
      continue;
    }
    if(parsers.isCodAvailabilityQuestion(msg) && order.stage !== 'await_payment'){
      addTextBubble('cod_avail', 'มีจ้า เก็บปลายทางต้องติดต่อได้นะจ้ะ😘');
      matchedFaqInMsg = true;
      continue;
    }

    // 7.20 ข้อ 90, 91: ค่าส่งแพงมาก / สองชุดมีค่าส่งมั้ย
    if(low.includes('ค่าส่งแพง') || (low.includes('แพงมาก') && low.includes('ค่าส่ง'))){
      if(order.remote && order.stage === 'await_payment'){
        // พื้นที่ห่างไกลไม่ตอบกลับ
        order.declined = true;
        stateMod.clearReadFollowup(senderId);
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
    if(parsers.isPriceOrDetailQuestion(msg) && !hasCodesHere && !hasColorsHere && !hasQtyHere){
      if(order.stage === 'await_tracking_phone') order.stage = 'idle';
      addTextBubble('price_list', cfg.MSG2);
      const alreadyPicked = (order.codes && order.codes.length) || (order.colors && order.colors.length) || (order.qty && order.qty > 0);
      if(!alreadyPicked){
        addTextBubble('price_ask_qty', cfg.MSG3);
      }
      matchedFaqInMsg = true;
      continue;
    }

    // 7.22 ข้อ 21, 30, 86, 99, 106: แจ้งโทนสี / ไม่เอาสี... / ไม่ซ้ำสี / สีหมดแจ้งด้วย (กรณีไม่ได้พิมพ์รหัสหรือจำนวนมาด้วย)
    if(!hasCodesHere && !hasQtyHere && !hasPhoneOrAddrHere){
      const _exColorsHere = parsers.extractExcludedColors(msg);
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
      if((low.includes('สีสด') || low.includes('สดสด') || low.includes('สดๆ') || low.includes('สด ๆ')) && !low.includes('สีไม่สด') && !low.includes('ไม่สด') && !low.includes('ได้รับสินค้า') && !low.includes('ได้รับของ') && !hasColorsHere){
        addTextBubble('bright_color', 'ได้เลยจ้า สีสดสดนะจ้ะ😘');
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
    if(parsers.isWantChooseColorQuestion(msg)){
      if(parsers.isSleevedDressStyle(msg)) order.preferredType = 'ชุดเดรสคอกลมมีแขน';
      else if(parsers.isSleevelessOrRuffleStyle(msg)) order.preferredType = 'ชุดนอนแขนระบาย';
      addTextBubble('choose_color', cfg.CHOOSE_COLOR_REPLY);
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
      stateMod.clearReadFollowup(senderId);
      addTextBubble('cancel_pre', 'ค่ะ');
      matchedFaqInMsg = true;
      continue;
    }
    if(parsers.isCustomerDeclineOrder(msg)){
      order.declined = true;
      if(order.stage !== 'done') order.stage = 'idle';
      stateMod.clearReadFollowup(senderId);
      addTextBubble('cancel_pre', cfg.DECLINE_ORDER_REPLY);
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
    if(!matchedFaqInMsg || hasCodesHere || hasColorsHere || hasQtyHere || hasPhoneOrAddrHere || parsers.isCOD(msg) || parsers.isTransfer(msg)){
      unhandledTexts.push(msg);
    }
  }

  // ถ้ามีแค่คำถาม FAQ ล้วนๆ ไม่มีข้อความสั่งซื้อ/ที่อยู่/จ่ายเงินค้างอยู่ -> ส่งคำตอบแยกก้อน + ดึงกลับขั้นตอนที่ค้างทุกครั้ง!
  if(unhandledTexts.length === 0){
    if(bubbles.length){
      const skipFollowupTags = sentTags.has('welcome') || sentTags.has('style_images_dress') || sentTags.has('style_images_ruffle') || sentTags.has('style_images_all') || sentTags.has('cancel_pre') || sentTags.has('cancel_done') || sentTags.has('choose_first') || sentTags.has('look_first') || sentTags.has('choose_color') || sentTags.has('old_promo') || sentTags.has('old_promo_239') || sentTags.has('old_promo_239_now') || sentTags.has('old_promo_notify') || sentTags.has('old_promo_no_more') || sentTags.has('old_promo_pushback') || sentTags.has('claim_missing') || sentTags.has('claim_defect') || sentTags.has('needs_admin_direct') || sentTrackingInBatch;
      const isInterruptStage = cfg.PENDING_INTERRUPT_STAGES.includes(order.stage) && !order.declined;
      if(isInterruptStage && !hasActionableOrderOrFlow && !skipFollowupTags){
        const followText = parsers.buildPendingStageFollowup(order);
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
    const hasNewOrderOrAddrInRem = parsers.extractCodes(remTxt).length > 0 || parsers.extractColors(remTxt).length > 0 || !!parsers.extractQty(remTxt) || addrMod.hasAddressMarker(remTxt);
    if(!hasNewOrderOrAddrInRem){
      if(bubbles.length) await flushBubbles();
      return;
    }
  }

  // กรณีลูกค้าพิมพ์แยก 2 ข้อความในรอบ 30 วิ เช่น "ต้องการ 4 ชุด" + "แต่อยากเลือกสี" -> อย่าเพิ่งสรุปขอที่อยู่ ให้ส่งคำตอบให้เลือกสีก่อน!
  if(sentTags.has('choose_color')){
    const remTxtColor = unhandledTexts.join('\n').trim();
    const hasChosenItemsOrAddr = parsers.extractCodes(remTxtColor).length > 0 || parsers.extractColors(remTxtColor).length > 0 || addrMod.hasAddressMarker(remTxtColor) || parsers.extractPhones(remTxtColor).length > 0;
    if(!hasChosenItemsOrAddr){
      if(bubbles.length) await flushBubbles('[ลูกค้าอยากเลือกสี - ยังไม่ขอที่อยู่] ' + cfg.CHOOSE_COLOR_REPLY);
      return;
    }
  }
  // กรณีลูกค้าพิมพ์แยก 2 ข้อความในรอบ 30 วิ เช่น "4ชุด" + "239" -> แจ้งว่าโปร 239 หมดนานแล้ว + แจ้งราคาปัจจุบันก่อน ยังไม่ขอที่อยู่!
  if(sentTags.has('old_promo_239')){
    const remTxt239 = unhandledTexts.join('\n').trim();
    const hasChosenItemsOrAddr239 = parsers.extractCodes(remTxt239).length > 0 || parsers.extractColors(remTxt239).length > 0 || addrMod.hasAddressMarker(remTxt239) || parsers.extractPhones(remTxt239).length > 0;
    if(!hasChosenItemsOrAddr239){
      addTextBubble('old_promo_239_now', cfg.OLD_PROMO_239_NOW_REPLY);
      if(bubbles.length) await flushBubbles('[โปรเก่า 239 หมดนานแล้ว] ' + cfg.OLD_PROMO_239_REPLY + ' / ' + cfg.OLD_PROMO_239_NOW_REPLY);
      return;
    }
  }

  // ส่ง FAQ ก้อนที่ตอบไปแล้วก่อน ถ้ามี (เช่น ข้อ 77 "รับ 10 ชุด ตัวละ50 ได้ไหม" -> ส่ง "ราคานี้ถูกที่สุดแล้ว" ก้อน 1 ก่อน แล้วไปสรุป 10 ชุดก้อน 2!)
  if(bubbles.length){
    await flushBubbles();
    await rt.sleep(500);
  }

  // =========================================================================
  // 8) Flow หลักสำหรับข้อความสั่งซื้อ / ที่อยู่ / เบอร์โทร / ชำระเงิน (รวมทุกบรรทัดในแบตช์)
  // =========================================================================
  const userText = unhandledTexts.join('\n').trim();
  const lower = userText.toLowerCase();
  const _trimmed = userText.trim();
  const _isSingleLetterFirst = ['A','B','D','ด'].includes(_trimmed.toUpperCase());

  rt.STATS.skipped += 1; stateMod.saveStats();

  if(_isSingleLetterFirst){
    const _up = _trimmed.toUpperCase();
    const _prod = (_up === 'D' || _up === 'ด') ? 'ชุดเดรสคอกลมมีแขน' : 'ชุดนอนแขนระบาย';
    const _lbl = (_up === 'D' || _up === 'ด') ? 'ด' : _up;
    const _replyLetter = 'ได้จ้า อยากได้ ' + _prod + ' รหัส ' + _lbl + ' ตัวไหนดีจ้ะ😘\n\nพิมพ์มาแบบ ' + _lbl + '01 แบบนี้ได้เลยจ้า\n\nคุณพี่รับกี่ชุดดีจ้ะ😘';
    history.push({ role: 'user', text: userText }, { role: 'model', text: _replyLetter }); await stateMod.saveState(senderId, state); return await fbMod.sendText(senderId, _replyLetter);
  }

  // ข้อ 101: ลูกค้าพิมพ์ว่า "โอนแล้ว / โอนเงินเรียบร้อยแล้ว" แต่ยังไม่มีสลิป -> ขอสลิปอย่างสุภาพ
  if((order.stage === 'await_transfer_slip' || order.stage === 'await_transfer_confirm') && (lower.includes('โอนแล้ว') || lower.includes('โอนเเล้ว') || lower.includes('โอนเงินเรียบร้อย') || lower.includes('โอนเรียบร้อย'))){
    if(!order.slipVerified){
      history.push({ role: 'user', text: userText }, { role: 'model', text: '[ลูกค้าแจ้งโอนแล้วแต่ยังไม่มีสลิป] ' + cfg.ASK_SLIP_REPLY });
      await stateMod.saveState(senderId, state);
      return await fbMod.sendText(senderId, cfg.ASK_SLIP_REPLY);
    }
    await stateMod.finalizeCompletedOrder(senderId, state, userText, pageId, order.isLineUpdate ? { force: true, prefix: order.isLineUpdate } : null);
    order.isLineUpdate = '';
    await stateMod.saveState(senderId, state);
    return;
  }

  const _hasOrderItemsInText = parsers.extractCodes(userText).length > 0 || !!parsers.extractQty(userText);

  // ข้อ 16 และ 98: ลูกค้าถามโอน / ขอโอนก่อนส่งที่อยู่ (ถ้าส่งรหัสหรือจำนวนมาด้วย ให้ไปสรุปออเดอร์ก่อน)
  if(parsers.isTransfer(userText) && !_hasOrderItemsInText && !addrMod.hasAddressMarker(userText) && parsers.extractPhones(userText).length === 0 && (order.stage === 'await_payment' || order.stage === 'await_address' || order.stage === 'await_order_confirm' || order.stage === 'idle' || !order.stage)){
    if(order.qty && order.qty > 0){
      const needsRemotePics = !order.address && !order.remoteImagesSent; // ข้อ 98: โอนก่อนส่งที่อยู่ -> ส่ง remotearea1-2.jpg ก่อนเลขบัญชี
      await fbMod.sendBankTransferSequence(senderId, order, needsRemotePics);
      history.push({ role: 'user', text: userText }, { role: 'model', text: needsRemotePics ? '[ส่งรูปพื้นที่ห่างไกล + เลขบัญชีโอนเงิน]' : '[ส่งเลขบัญชีโอนเงิน]' });
      await stateMod.saveState(senderId, state);
      return;
    } else if(parsers.isAlreadyTransferredNotice(userText)){
      order.skipReviewFollowup = true;
      stateMod.clearReadFollowup(senderId);
      const recentSlipSent = !!(order.lastUnverifiedSlipAt && (Date.now() - Number(order.lastUnverifiedSlipAt) < 24 * 60 * 60 * 1000));
      const mentionsCourierPay = lower.includes('ขนส่ง') || lower.includes('พนักงาน') || lower.includes('ปลายทาง') || lower.includes('ส่งของ');
      const replyAlreadyPaid = mentionsCourierPay
        ? ('รับทราบจ้า ' + cfg.RECEIVED_THANK_YOU_REPLY)
        : (recentSlipSent ? 'รับทราบจ้า รบกวนรอแอดมินตรวจสอบยอดสักครู่นะจ้ะ😘' : cfg.ASK_SLIP_REPLY);
      history.push({ role: 'user', text: userText }, { role: 'model', text: '[ลูกค้าแจ้งโอนไปแล้ว] ' + replyAlreadyPaid });
      await stateMod.saveState(senderId, state);
      return await fbMod.sendText(senderId, replyAlreadyPaid);
    } else {
      const replyHasTransfer = 'มีโอนจ้า คุณพี่รับกี่ชุดดีจ้ะ เดี๋ยวทางร้านรวมยอดและส่งเลขบัญชีให้นะจ้ะ😘';
      history.push({ role: 'user', text: userText }, { role: 'model', text: replyHasTransfer });
      await stateMod.saveState(senderId, state);
      return await fbMod.sendText(senderId, replyHasTransfer);
    }
  }

  const _skipCODForAddr = (order.stage === 'await_address_detail' && !parsers.isCODChoice(lower));
  if((parsers.isCOD(userText) || parsers.isCODChoice(lower)) && !_hasOrderItemsInText && !_skipCODForAddr && !addrMod.hasAddressMarker(userText) && parsers.extractPhones(userText).length === 0){
    order.payment = 'cod';
    if(!order.phone || !order.address || order.addressFromPrevOrder){
      const oldAddrCod = await addrMod.lookupOldAddressForCustomer(senderId, order, pageId, { forceFbCheck: !!order.requestedOldAddress });
      if(oldAddrCod){
        order.name = oldAddrCod.name;
        order.phone = oldAddrCod.phone;
        order.phone2 = oldAddrCod.phone2 || '';
        order.address = oldAddrCod.address;
        order.addressSpellChecked = true;
        order.noMoo = false;
        order.addrAskCount = 0;
        order.addressFromPrevOrder = false;
        order.usingOldAddress = true;
        order.addressConfirmPrompt = cfg.OLD_ADDRESS_CONFIRM_Q;
        order.stage = 'await_address_image_confirm';
        const oldPartsCod = addrMod.buildAddressConfirmBubbles(order);
        history.push({ role: 'user', text: userText }, { role: 'model', text: '[เลือกปลายทาง -> ดึงที่อยู่เดิมทวน 2 ก้อน] ' + oldPartsCod.join(' / ') });
        await stateMod.saveState(senderId, state);
        await addrMod.sendAddressConfirmSequence(senderId, order);
        return;
      }
      const replyNeedAddr = 'ได้จ้า เก็บปลายทางนะจ้ะ😘\n\nรบกวนขอ\nชื่อ \nเบอร์โทรและเบอร์โทรสำรอง \nที่อยู่จร้า📬😘';
      order.stage = 'await_address';
      history.push({ role: 'user', text: userText }, { role: 'model', text: '[ลูกค้าพิมพ์ ปท -> ปลายทาง ขอที่อยู่]' }); await stateMod.saveState(senderId, state); return await fbMod.sendText(senderId, replyNeedAddr);
    }
    if(order.usingOldAddress){
      await fbMod.sendText(senderId, 'ได้จ้า เก็บปลายทางต้องติดต่อได้นะจ้ะ😘'); await rt.sleep(450);
      await stateMod.finalizeCompletedOrder(senderId, state, userText, pageId, order.isLineUpdate ? { force: true, prefix: order.isLineUpdate } : null);
      order.isLineUpdate = '';
      await stateMod.saveState(senderId, state);
      return;
    }
    order.stage = 'await_phone_confirm';
    await fbMod.sendText(senderId, 'ได้จ้า เก็บปลายทางต้องติดต่อได้นะจ้ะ😘'); await rt.sleep(400);
    await addrMod.sendPhoneConfirmSequence(senderId, order.phone);
    history.push({ role: 'user', text: userText }, { role: 'model', text: '[ลูกค้าพิมพ์ ปท -> ปลายทาง ส่งเช็คเบอร์ ' + order.phone + ' (ครบ 10 หลักแล้ว)]' }); await stateMod.saveState(senderId, state); return;
  }

  if(order.stage === 'await_payment' && order.remote && !parsers.isCOD(userText) && !parsers.isTransfer(userText)){
    if(lower.includes('ไม่สะดวก')){
      order.declined = true;
      stateMod.clearReadFollowup(senderId);
      history.push({ role: 'user', text: userText }, { role: 'model', text: '[ลูกค้าไม่สะดวก - ไม่ตอบ]' }); await stateMod.saveState(senderId, state); return;
    }
    if(addrMod.isRemoteAccept(userText)){
      const reply = 'คุณพี่สะดวกปลายทางหรือโอนดีจ้ะ😘';
      history.push({ role: 'user', text: userText }, { role: 'model', text: reply }); await stateMod.saveState(senderId, state); return await fbMod.sendText(senderId, reply);
    }
    if(parsers.extractCodes(userText).length === 0 && !parsers.extractQty(userText) && addrMod.isRemoteObjection(userText)){
      if(!order.remoteImagesSent){
        await fbMod.sendRemoteAreaImages(senderId);
        await rt.sleep(500);
        order.remoteImagesSent = true;
      }
      const reply = 'ขออภัยค่า🙏🙏🙏  ขนส่งเขาเป็นคน +เพิ่มจ้าคุณพี่ คุณพี่สะดวกรับไหมจ้ะ🥹🥹';
      history.push({ role: 'user', text: userText }, { role: 'model', text: reply }); await stateMod.saveState(senderId, state); return await fbMod.sendText(senderId, reply);
    }
  }

  if(!_hasOrderItemsInText && (lower.includes('มีค่าส่ง') || lower.includes('ค่าส่งเท่า') || lower.includes('ค่าส่งกี่') || lower.includes('ค่าส่งไหม') || lower.includes('ค่าส่งมั้ย') || lower.includes('เสียค่าส่ง') || lower.includes('จ่ายค่าส่ง') || lower.includes('ค่าส่งด้วย') || lower.includes('ส่งฟรี') || lower.includes('กี่ชุดส่งฟรี') || lower.includes('กี่ชุดถึงส่งฟรี') || lower.includes('กี่ชุดถึงจะส่งฟรี') || lower.includes('ส่งฟรีหรือ') || lower.includes('ฟรีค่าส่ง') || lower.includes('ค่าส่ง'))){
    await fbMod.sendText(senderId, '4 ชุดส่งให้ฟรีจ้า');
    await rt.sleep(450);
    if((order.qty && order.qty > 0) || (order.codes && order.codes.length) || (order.colors && order.colors.length)){
      const _qty = order.qty || (order.codes && order.codes.length) || (order.colors && order.colors.length) || 0;
      order.qty = _qty;
      if(!order.address){
        order.remote = false;
        order.remoteImagesSent = false;
      }
      const _calc = parsers.calcOrderTotal(order, !!(order.address && order.remote));
      order.total = _calc.total;
      if(order.stage === 'await_address'){
        await fbMod.sendText(senderId, cfg.ASK_ADDRESS_ONLY_REPLY);
        history.push({ role: 'user', text: userText }, { role: 'model', text: '[ตอบค่าส่ง - กำลังรอที่อยู่] 4 ชุดส่งให้ฟรีจ้า / ' + cfg.ASK_ADDRESS_ONLY_REPLY }); await stateMod.saveState(senderId, state); return;
      }
      const _shipCfmParts = await fbMod.sendOrderConfirmSequence(senderId, order, { useRemote: !!(order.address && order.remote) });
      history.push({ role: 'user', text: userText }, { role: 'model', text: '[ตอบค่าส่ง - เช็คออเดอร์ 2 ก้อน] 4 ชุดส่งให้ฟรีจ้า / ' + _shipCfmParts.join(' / ') }); await stateMod.saveState(senderId, state); return;
    }
    await fbMod.sendText(senderId, 'คุณพี่รับกี่ชุดดีจ้ะ😘');
    history.push({ role: 'user', text: userText }, { role: 'model', text: '[ตอบค่าส่ง 2 ก้อน] 4 ชุดส่งให้ฟรีจ้า / คุณพี่รับกี่ชุดดีจ้ะ😘' }); await stateMod.saveState(senderId, state); return;
  }

  if(lower.includes('แจ้งที่อยู่') || lower.includes('ขอแจ้งชื่อ') || lower.includes('แจ้งชื่อและเบอร์')){
    const reply = 'ได้เลยจ้า ส่งมาได้เลยจ้า\n\nรบกวนขอ\nชื่อ \nเบอร์โทรและเบอร์โทรสำรอง \nที่อยู่จร้า📬😘';
    history.push({ role: 'user', text: userText }, { role: 'model', text: reply }); await stateMod.saveState(senderId, state); return await fbMod.sendText(senderId, reply);
  }

  if(order.stage === 'await_phone_choose'){
    const phonesChoose = parsers.extractPhones(userText);
    const issueChoose = phonesChoose.length === 0 ? parsers.getPhoneLengthIssue(userText) : null;
    if(issueChoose){
      const reply = parsers.phoneErrorReply(issueChoose);
      history.push({ role: 'user', text: userText }, { role: 'model', text: reply }); await stateMod.saveState(senderId, state); return await fbMod.sendText(senderId, reply);
    }
    if(phonesChoose.length){
      order.phone = phonesChoose[0];
      if(phonesChoose.length >= 2) order.phone2 = phonesChoose[1];
      order.pendingPhone = '';
      order.stage = 'await_phone_confirm';
      const verifyParts = parsers.buildPhoneConfirmBubbles(order.phone);
      history.push({ role: 'user', text: userText }, { role: 'model', text: '[ลูกค้าแจ้งเบอร์ใหม่ ' + order.phone + ' (ครบ 10 หลักแล้ว) -> ส่งเช็คเบอร์อีกรอบ] ' + verifyParts.join(' / ') }); await stateMod.saveState(senderId, state);
      return await addrMod.sendPhoneConfirmSequence(senderId, order.phone);
    }
    if(lower.includes('เบอร์แรก') || lower.includes('เบอร์เดิม') || lower.includes('เบอร์เก่า') || lower.includes('อันแรก')){
      order.pendingPhone = '';
      order.stage = 'await_phone_confirm';
      const verifyParts = parsers.buildPhoneConfirmBubbles(order.phone);
      history.push({ role: 'user', text: userText }, { role: 'model', text: '[ลูกค้าเลือกเบอร์แรก ' + order.phone + ' (ครบ 10 หลักแล้ว) -> ส่งเช็คเบอร์อีกรอบ] ' + verifyParts.join(' / ') }); await stateMod.saveState(senderId, state);
      return await addrMod.sendPhoneConfirmSequence(senderId, order.phone);
    }
    if(order.pendingPhone && (lower.includes('เบอร์ใหม่') || lower.includes('เบอร์หลัง') || lower.includes('เบอร์ล่าสุด') || lower.includes('เบอร์ที่สอง') || lower.includes('เบอร์สอง') || lower.includes('เบอร์นี้') || lower.includes('อันใหม่') || lower.includes('อันหลัง'))){
      order.phone = order.pendingPhone;
      order.pendingPhone = '';
      order.stage = 'await_phone_confirm';
      const verifyParts = parsers.buildPhoneConfirmBubbles(order.phone);
      history.push({ role: 'user', text: userText }, { role: 'model', text: '[ลูกค้าเลือกเบอร์ใหม่ ' + order.phone + ' (ครบ 10 หลักแล้ว) -> ส่งเช็คเบอร์อีกรอบ] ' + verifyParts.join(' / ') }); await stateMod.saveState(senderId, state);
      return await addrMod.sendPhoneConfirmSequence(senderId, order.phone);
    }
  }

  if(order.stage === 'await_phone_confirm'){
    if(parsers.isPhoneConfirmYes(userText)){
      await stateMod.finalizeCompletedOrder(senderId, state, userText, pageId, order.isLineUpdate ? { force: true, prefix: order.isLineUpdate } : null);
      order.isLineUpdate = '';
      await stateMod.saveState(senderId, state);
      return;
    }
    const phones = parsers.extractPhones(userText);
    if(phones.length){
      const sentPhone = phones[0];
      if(phones.length >= 2 && !order.phone2) order.phone2 = phones[1];
      if(sentPhone === order.phone || phones.includes(order.phone)){
        await stateMod.finalizeCompletedOrder(senderId, state, userText, pageId, order.isLineUpdate ? { force: true, prefix: order.isLineUpdate } : null);
        order.isLineUpdate = '';
        await stateMod.saveState(senderId, state);
        return;
      } else {
        order.pendingPhone = sentPhone;
        order.stage = 'await_phone_choose';
        const reply = 'เบอร์ที่ส่งมาไม่ตรงกับที่แจ้งตอนแรกจ้า คุณพี่ใช้เบอร์ไหนนะจ้ะ';
        history.push({ role: 'user', text: userText }, { role: 'model', text: reply }); await stateMod.saveState(senderId, state); return await fbMod.sendText(senderId, reply);
      }
    }
    const issueConfirm = parsers.getPhoneLengthIssue(userText);
    if(issueConfirm){
      const reply = parsers.phoneErrorReply(issueConfirm);
      history.push({ role: 'user', text: userText }, { role: 'model', text: reply }); await stateMod.saveState(senderId, state); return await fbMod.sendText(senderId, reply);
    }
  }

  if(order.stage === 'await_payment'){
    if(lower.includes('ไม่สะดวก')){
      order.declined = true;
      stateMod.clearReadFollowup(senderId);
      history.push({ role: 'user', text: userText }, { role: 'model', text: '[ลูกค้าไม่สะดวก - ไม่ตอบ]' }); await stateMod.saveState(senderId, state); return;
    }
    if(lower.includes('สะดวก') || addrMod.isRemoteAccept(userText)){
      const reply = 'คุณพี่สะดวกปลายทางหรือโอนดีจ้ะ😘';
      history.push({ role: 'user', text: userText }, { role: 'model', text: reply }); await stateMod.saveState(senderId, state); return await fbMod.sendText(senderId, reply);
    }
  }

  // จัดการเบอร์โทรและที่อยู่ (รวมกรณีโอนแล้วรอส่งที่อยู่ ข้อ 98 ด้วย)
  const phonesInMsg = parsers.extractPhones(userText);
  const _phoneIssue = phonesInMsg.length === 0 ? parsers.getPhoneLengthIssue(userText) : null;

  // กรณีลูกค้าเก่ามาตามของแล้วบอทขอเบอร์โทร -> รับเบอร์แล้วส่งเข้ากลุ่ม บี้ ตามของ ทันที
  if(order.stage === 'await_tracking_phone'){
    if(_phoneIssue){
      const _replyIncTr = parsers.phoneErrorReply(_phoneIssue);
      history.push({ role: 'user', text: userText }, { role: 'model', text: _replyIncTr }); await stateMod.saveState(senderId, state);
      return await fbMod.sendText(senderId, _replyIncTr);
    }
    if(phonesInMsg.length > 0){
      const trPhone = phonesInMsg[0];
      order.phone = trPhone;
      order.skipReviewFollowup = true;
      stateMod.clearReadFollowup(senderId);
      await lineMod.sendTrackingToLineGroup(senderId, order, { phone: trPhone, pageId: pageId });
      order.stage = 'await_tracking_followup';
      order.lastTrackingSentAt = Date.now();
      const replyTrDone = 'รับทราบจ้า เดี๋ยวทางร้านรีบเช็คพัสดุให้เลยค่า😘';
      history.push({ role: 'user', text: userText }, { role: 'model', text: '[ลูกค้าแจ้งเบอร์ตามของ ' + trPhone + '] ' + replyTrDone });
      await stateMod.saveState(senderId, state);
      return await fbMod.sendText(senderId, replyTrDone);
    }
  }
  if(order.stage === 'await_address_detail' && !(parsers.isAddMore(userText) && (parsers.extractCodes(userText).length > 0 || parsers.extractQty(userText))) && !parsers.isTransfer(userText)){
    if(_phoneIssue){
      const _replyIncD = parsers.phoneErrorReply(_phoneIssue);
      history.push({ role: 'user', text: userText }, { role: 'model', text: '[เบอร์' + (_phoneIssue === 'long' ? 'เกิน' : 'ไม่ครบ') + ' 10 หลัก] ' + _replyIncD }); await stateMod.saveState(senderId, state);
      return await fbMod.sendText(senderId, _replyIncD);
    }
    if(phonesInMsg.length > 0){
      if(!order.phone) order.phone = phonesInMsg[0];
      if(phonesInMsg[1] && !order.phone2) order.phone2 = phonesInMsg[1];
    }
    const _missNow = order.missingAddrFields || [];
    if(_missNow.includes('หมู่') && (addrMod.isNoMooReply(userText) || /(?:ไม่มีหมู่|ไม่มีหมู|ไม่ทราบหมู่|ไม่รู้หมู่)/.test(parsers.normalizeText(userText)))){
      order.noMoo = true;
    } else {
      order.address = addrMod.mergeAddressDetail(order.address, userText, _missNow, order.name);
      order.addressSpellChecked = false;
    }
    if(!order.phone){
      order.stage = 'await_phone';
      const _replyAskP = 'ขอเบอร์โทรและเบอร์โทรสำรองด้วยจ้าคุณพี่ 🙏';
      history.push({ role: 'user', text: userText }, { role: 'model', text: '[ได้ส่วนที่อยู่เพิ่มแล้ว ขาดเบอร์] ' + _replyAskP }); await stateMod.saveState(senderId, state);
      return await fbMod.sendText(senderId, _replyAskP);
    }
    return await addrMod.proceedAfterAddress(senderId, state, userText);
  }

  function captureOrderItemsFromComboMessage(targetOrder, rawMsg){
    if(!targetOrder || !rawMsg) return false;
    const comboCodes = parsers.extractCodes(rawMsg, { keepDuplicates: true });
    const comboKrajom = parsers.extractKrajomOrder(rawMsg);
    const comboMulti = parsers.extractMultiStyleQty(rawMsg);
    const comboQty = comboMulti.styleCount >= 2 ? comboMulti.totalQty : parsers.extractQty(rawMsg);
    const hasComboKrajomQty = !!(comboKrajom.mentioned && !comboKrajom.remove && comboKrajom.qty > 0);
    if(!comboCodes.length && !comboQty && !hasComboKrajomQty) return false;

    const wasFinished = (targetOrder.declined || targetOrder.stage === 'done' || targetOrder.stage === 'tracking_done' || targetOrder.stage === 'await_tracking_followup' || targetOrder.stage === 'await_claim_evidence' || targetOrder.stage === 'await_admin_reply');
    if(wasFinished){
      targetOrder.skipReviewFollowup = false;
      targetOrder.trackingOldPhone = '';
      targetOrder.pendingNewTrackingPhone = '';
      targetOrder.capiSent = false;
      targetOrder.lineSent = false;
      targetOrder.reviewFollowupSent = false;
      targetOrder.remote = false;
      targetOrder.remoteImagesSent = false;
      targetOrder.declined = false;
      targetOrder.slipVerified = false;
      targetOrder.paidAmount = 0;
      targetOrder.payment = '';
      targetOrder.isLineUpdate = '';
      targetOrder.codes = [];
      targetOrder.colors = [];
      targetOrder.dressColors = [];
      targetOrder.ruffleQty = 0;
      targetOrder.dressQty = 0;
      targetOrder.krajomQty = 0;
      targetOrder.isClaimCase = false;
      targetOrder.claimActiveAt = 0;
      targetOrder.preferredType = '';
      targetOrder.colorNote = '';
      targetOrder.noDupColor = false;
      targetOrder.excludeColors = [];
    }
    parsers.applyColorNotesToOrder(targetOrder, rawMsg);
    const lowMsg = String(rawMsg).toLowerCase();
    const isAddCombo = !wasFinished && parsers.isAddMore(rawMsg);
    if(comboCodes.length){
      const prevK = targetOrder.krajomQty || 0;
      if(hasComboKrajomQty){
        targetOrder.krajomQty = isAddCombo ? (prevK + comboKrajom.qty) : comboKrajom.qty;
        targetOrder.krajomNote = comboKrajom.note || 'คละสีสวยๆ';
      } else if(comboKrajom.remove){
        targetOrder.krajomQty = 0;
      } else if(!isAddCombo){
        targetOrder.krajomQty = 0;
      }
      if(isAddCombo){
        targetOrder.codes = (targetOrder.codes || []).concat(comboCodes);
        targetOrder.qty = targetOrder.codes.length + ((targetOrder.colors && targetOrder.colors.length) || 0) + ((targetOrder.dressColors && targetOrder.dressColors.length) || 0) + (targetOrder.krajomQty || 0);
      } else {
        targetOrder.codes = comboCodes;
        targetOrder.colors = [];
        targetOrder.dressColors = [];
        targetOrder.ruffleQty = 0;
        targetOrder.dressQty = 0;
        targetOrder.qty = targetOrder.codes.length + (targetOrder.krajomQty || 0);
      }
    } else if(comboMulti.styleCount >= 2){
      if(isAddCombo){
        targetOrder.ruffleQty = (targetOrder.ruffleQty || 0) + comboMulti.ruffleQty;
        targetOrder.dressQty = (targetOrder.dressQty || 0) + comboMulti.dressQty;
        targetOrder.krajomQty = (targetOrder.krajomQty || 0) + comboMulti.krajomQty;
        targetOrder.qty = (targetOrder.qty || 0) + comboMulti.totalQty;
      } else {
        targetOrder.codes = [];
        targetOrder.colors = [];
        targetOrder.dressColors = [];
        targetOrder.ruffleQty = comboMulti.ruffleQty;
        targetOrder.dressQty = comboMulti.dressQty;
        targetOrder.krajomQty = comboMulti.krajomQty;
        targetOrder.qty = comboMulti.totalQty;
      }
      if(targetOrder.krajomQty > 0 && !targetOrder.krajomNote) targetOrder.krajomNote = 'คละสีสวยๆ';
    } else if(comboQty || hasComboKrajomQty){
      const effQty = comboQty || comboKrajom.qty;
      const isDressCombo = parsers.isSleevedDressStyle(rawMsg);
      const isRuffleCombo = parsers.isSleevelessOrRuffleStyle(rawMsg);
      const isKrajomCombo = (lowMsg.includes('กระโจม') || lowMsg.includes('กะโจม')) && !isDressCombo && !isRuffleCombo;
      if(isKrajomCombo){
        targetOrder.krajomQty = isAddCombo ? ((targetOrder.krajomQty || 0) + effQty) : effQty;
        targetOrder.krajomNote = targetOrder.krajomNote || 'คละสีสวยๆ';
        if(!isAddCombo){ targetOrder.codes = []; targetOrder.colors = []; targetOrder.dressColors = []; targetOrder.ruffleQty = 0; targetOrder.dressQty = 0; }
        targetOrder.qty = isAddCombo ? ((targetOrder.qty || 0) + effQty) : effQty;
      } else {
        if(isDressCombo) targetOrder.preferredType = 'ชุดเดรสคอกลมมีแขน';
        else if(isRuffleCombo) targetOrder.preferredType = 'ชุดนอนแขนระบาย';
        else if(!targetOrder.preferredType) targetOrder.preferredType = 'ชุดนอนแขนระบาย';
        targetOrder.qty = isAddCombo ? ((targetOrder.qty || 0) + effQty) : effQty;
        if(!isAddCombo){ targetOrder.ruffleQty = 0; targetOrder.dressQty = 0; targetOrder.krajomQty = 0; }
        if(targetOrder.codes && targetOrder.codes.length > 0 && targetOrder.qty > targetOrder.codes.length){
          targetOrder.awaitingMissingCodes = true;
        }
      }
    }
    if(targetOrder.qty > 0){
      targetOrder.total = parsers.calcOrderTotal(targetOrder).total;
    }
    console.log('[COMBO-ORDER-CAPTURE] Captured items alongside address: qty=' + targetOrder.qty + ' total=' + targetOrder.total + ' codes=' + (targetOrder.codes || []).join(','));
    return true;
  }

  const _hasAddrMark = addrMod.hasAddressMarker(userText);
  const _hasStrongAddrMark = /(?:ต\.|ตำบล|อ\.|อำเภอ|จ\.|จังหวัด|แขวง|เขต|ม\.?\s*\d|หมู่\s*\d|ถนน|ถ\.|ซอย|ซ\.|\d+\/\d+|กทม|กรุงเทพ|บ้านเลขที่|เลขที่|\d{5})/.test(parsers.normalizeText(userText));
  const _looksAddrNoPhone = phonesInMsg.length === 0 && _hasAddrMark && (userText.split('\n').length >= 2 || userText.length > 20) && ((!parsers.isCOD(userText) && !parsers.isTransfer(userText)) || _hasStrongAddrMark) && order.stage !== 'await_payment' && order.stage !== 'await_phone_confirm' && order.stage !== 'await_phone_choose' && order.stage !== 'await_address_detail';
  if(_looksAddrNoPhone){
    captureOrderItemsFromComboMessage(order, userText);
    if(parsers.isCOD(userText)) order.payment = 'cod';
    const _addrTextRaw = _phoneIssue ? parsers.normalizeText(userText).replace(/(^|[^0-9\/])0\d(?:[-\s]?\d){4,13}(?=$|[^0-9\/])/g, '$1 ').trim() : userText;
    const _parsedNoP = addrMod.extractNameAndAddress(_addrTextRaw, order.name);
    order.name = _parsedNoP.name;
    if(_parsedNoP.useFbName || !order.name){
      await addrMod.resolveOrderCustomerName(senderId, order, pageId, _addrTextRaw);
    }
    order.address = _parsedNoP.address;
    order.addressSpellChecked = false;
    order.addressSentAt = Date.now();
    order.addressDateText = parsers.formatThaiShortDate(order.addressSentAt);
    await stateMod.saveTrackingProfile(senderId, { phone: order.phone, phone2: order.phone2, name: order.name, address: order.address, addressSentAt: order.addressSentAt, addressDateText: order.addressDateText });
    order.noMoo = /(?:ไม่มีหมู่|ไม่มีหมู|ไม่ทราบหมู่|ไม่รู้หมู่|เขตเทศบาล)/.test(parsers.normalizeText(userText));
    order.addrAskCount = 0;
    order.addressFromPrevOrder = false;
    order.usingOldAddress = false;
    order.addressConfirmPrompt = '';
    order.requestedOldAddress = false;
    if(order.stage === 'await_order_confirm' && !parsers.hasExplicitOrderConfirmWithAddress(userText)){
      const reAskNoP = await fbMod.sendOrderConfirmSequence(senderId, order);
      history.push({ role: 'user', text: userText }, { role: 'model', text: '[ส่งที่อยู่ก่อนยืนยันออเดอร์ -> เก็บที่อยู่ไว้และย้ำเช็คออเดอร์] ' + reAskNoP.join(' / ') });
      await stateMod.saveState(senderId, state);
      return;
    }
    order.stage = 'await_phone';
    if(_phoneIssue){
      const _replyInc = parsers.phoneErrorReply(_phoneIssue);
      history.push({ role: 'user', text: userText }, { role: 'model', text: '[ที่อยู่มาแต่เบอร์' + (_phoneIssue === 'long' ? 'เกิน' : 'ไม่ครบ') + ' 10 หลัก] ' + _replyInc }); await stateMod.saveState(senderId, state);
      return await fbMod.sendText(senderId, _replyInc);
    }
    const _replyAskPhone = 'ขอเบอร์โทรและเบอร์โทรสำรองด้วยจ้าคุณพี่ 🙏';
    history.push({ role: 'user', text: userText }, { role: 'model', text: '[ที่อยู่มาแต่ไม่มีเบอร์ - ถามเบอร์] ' + _replyAskPhone }); await stateMod.saveState(senderId, state);
    return await fbMod.sendText(senderId, _replyAskPhone);
  }

  if(order.stage === 'await_phone' && phonesInMsg.length === 0 && _phoneIssue){
    const _replyInc = parsers.phoneErrorReply(_phoneIssue);
    history.push({ role: 'user', text: userText }, { role: 'model', text: '[เบอร์' + (_phoneIssue === 'long' ? 'เกิน' : 'ไม่ครบ') + ' 10 หลัก] ' + _replyInc }); await stateMod.saveState(senderId, state);
    return await fbMod.sendText(senderId, _replyInc);
  }
  if(order.stage === 'await_phone' && phonesInMsg.length > 0){
    order.phone = phonesInMsg[0]; if(phonesInMsg[1]) order.phone2 = phonesInMsg[1];
    await stateMod.saveTrackingProfile(senderId, { phone: order.phone, phone2: order.phone2, name: order.name, address: order.address, addressSentAt: order.addressSentAt, addressDateText: order.addressDateText });
    if(!order.name){
      order.stage = 'await_address';
      history.push({ role: 'user', text: userText }, { role: 'model', text: '[ได้เบอร์แล้ว ขาดชื่อ - ถามชื่อ]' }); await stateMod.saveState(senderId, state);
      return await fbMod.sendText(senderId, 'ขอชื่อด้วยจ้า😘');
    }
    if(!order.address){
      order.stage = 'await_address';
      history.push({ role: 'user', text: userText }, { role: 'model', text: '[ได้เบอร์แล้ว ขาดที่อยู่ - ถามที่อยู่]' }); await stateMod.saveState(senderId, state);
      return await fbMod.sendText(senderId, 'ขอที่อยู่ด้วยจ้า😘');
    }
    return await addrMod.proceedAfterAddress(senderId, state, userText);
  }
  if(_phoneIssue){
    const _replyInc = parsers.phoneErrorReply(_phoneIssue);
    history.push({ role: 'user', text: userText }, { role: 'model', text: '[เบอร์' + (_phoneIssue === 'long' ? 'เกิน' : 'ไม่ครบ') + ' 10 หลัก] ' + _replyInc }); await stateMod.saveState(senderId, state);
    return await fbMod.sendText(senderId, _replyInc);
  }

  const looksLikeAddress = phonesInMsg.length > 0 && (_hasAddrMark || userText.split('\n').length >= 2);
  if(looksLikeAddress){
    captureOrderItemsFromComboMessage(order, userText);
    const _parsedAddr = addrMod.extractNameAndAddress(userText, order.name);
    order.name = _parsedAddr.name;
    if(order.name) order.nameAskedCount = 0;
    if(_parsedAddr.useFbName || !order.name){
      await addrMod.resolveOrderCustomerName(senderId, order, pageId, userText);
    }
    order.phone = phonesInMsg[0];
    if(phonesInMsg[1]) order.phone2 = phonesInMsg[1];
    order.address = _parsedAddr.address;
    order.addressSpellChecked = false;
    order.addressSentAt = Date.now();
    order.addressDateText = parsers.formatThaiShortDate(order.addressSentAt);
    await stateMod.saveTrackingProfile(senderId, { phone: order.phone, phone2: order.phone2, name: order.name, address: order.address, addressSentAt: order.addressSentAt, addressDateText: order.addressDateText });
    if(parsers.isCODChoice(lower)) order.payment = 'cod';
    order.noMoo = /(?:ไม่มีหมู่|ไม่มีหมู|ไม่ทราบหมู่|ไม่รู้หมู่|เขตเทศบาล)/.test(parsers.normalizeText(userText));
    order.addrAskCount = 0;
    order.addressFromPrevOrder = false;
    order.usingOldAddress = false;
    order.addressConfirmPrompt = '';
    order.requestedOldAddress = false;
    if(order.stage === 'await_order_confirm' && !parsers.hasExplicitOrderConfirmWithAddress(userText)){
      const reAskAddr = await fbMod.sendOrderConfirmSequence(senderId, order);
      history.push({ role: 'user', text: userText }, { role: 'model', text: '[ส่งที่อยู่ก่อนยืนยันออเดอร์ -> เก็บที่อยู่ไว้และย้ำเช็คออเดอร์] ' + reAskAddr.join(' / ') });
      await stateMod.saveState(senderId, state);
      return;
    }
    return await addrMod.proceedAfterAddress(senderId, state, userText);
  }

  // ข้อ 52, 66, 67: รหัสตัวเลขล้วนไม่มีตัวอักษรหน้า (21_90_111_115 4ชุด / 01/05 / 29\n35\n71\n37)
  const bareNums = parsers.extractBareNumberCodes(userText);
  if(bareNums.length >= 2){
    order.pendingBareCodes = bareNums;
    order.pendingPrefix = '';
    order.stage = 'await_code_prefix';
    history.push({ role: 'user', text: userText }, { role: 'model', text: '[รหัสตกตัวอักษรหน้า ' + bareNums.join(',') + '] ' + cfg.ASK_PREFIX_REPLY });
    await stateMod.saveState(senderId, state);
    return await fbMod.sendText(senderId, cfg.ASK_PREFIX_REPLY);
  }

  // ถ้าในแบตช์นี้เพิ่งสรุปยอดจากรูปสินค้าไปแล้ว ห้ามไหลลงไปสรุปซ้ำอีกรอบ
  if(summarizedByProductImgs) return;

  // =========================================================================
  // 9) สั่งซื้อด้วยรหัส + ผสมกระโจมอกได้ (ข้อ 7, 39, 70, 84, 97, 100)
  // =========================================================================
  const codes = parsers.extractCodes(userText, { keepDuplicates: true });
  const kOrderMain = parsers.extractKrajomOrder(userText);
  if(codes.length){
    const _prevSnapCodes = stateMod.snapshotPrevDoneOrder(senderId, order);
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
      if(order.address && order.phone){
        order.savedOldAddr = { name: order.name || '', phone: order.phone || '', phone2: order.phone2 || '', address: order.address || '' };
        order.addressFromPrevOrder = true;
      }
      order.usingOldAddress = false;
      order.addressConfirmPrompt = '';
      order.requestedOldAddress = parsers.isUseOldAddressRequest(userText, false);
      order.fbHistoryChecked = false;
      order.dressColors = [];
      order.preferredType = '';
      order.colorNote = '';
      order.noDupColor = false;
      order.excludeColors = [];
      parsers.applyColorNotesToOrder(order, userText);
    }
    const _isAddCodes = !_wasDone && parsers.isAddMore(userText);
    const _prevCodesLen = (order.codes && order.codes.length) ? order.codes.length : 0;
    const _prevColorsLen = (order.colors && order.colors.length) ? order.colors.length : 0;
    const _prevDressColorsLen = (order.dressColors && order.dressColors.length) ? order.dressColors.length : 0;
    const _prevKrajom = (order.krajomQty || 0);
    const _extraUnnamed = _isAddCodes ? Math.max(0, (order.qty || 0) - _prevCodesLen - _prevColorsLen - _prevDressColorsLen - _prevKrajom) : 0;
    const _isExplicitReplaceC = parsers.isReplaceOrder(userText);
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
    const _prevAllAB = _prevCodesLen > 0 && order.codes.every(function(c){ const n = parsers.normalizeCode(c); return n[0] === 'A' || n[0] === 'B'; });
    const _prevAllD = _prevCodesLen > 0 && order.codes.every(function(c){ return parsers.normalizeCode(c)[0] === 'ด'; });
    const _newAllAB = codes.every(function(c){ const n = parsers.normalizeCode(c); return n[0] === 'A' || n[0] === 'B'; });
    const _newAllD = codes.every(function(c){ return parsers.normalizeCode(c)[0] === 'ด'; });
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
    const _wasAwaitingMissingFlag = !!order.awaitingMissingCodes;
    order.awaitingMissingCodes = false;
    if(parsers.isCOD(userText)) order.payment = 'cod';
    else if(parsers.isTransfer(userText)) order.payment = 'transfer';
    if(await stateMod.tryFinishOrderReplacement(senderId, state, userText, pageId, _prevSnapCodes)) return;
    const _wasWaitingMissingCodes = !_wasDone && (order.stage === 'await_missing_codes' || _wasAwaitingMissingFlag) && order.phone && order.address;
    const _keepAddrCodes = (_isAddCodes || _wasWaitingMissingCodes || (!_wasDone && parsers.isReplaceOrder(userText))) && order.phone && order.address && order.stage !== 'done';
    if(!_keepAddrCodes){
      order.remote = false;
      order.remoteImagesSent = false;
    } else {
      order.remote = parsers.isRemote(order.address);
    }
    const calc = parsers.calcOrderTotal(order);
    order.total = calc.total;
    const prod = parsers.formatCodesByProduct(order.codes, order.colors, order);
    const freeTxt = (order.qty >= 4 && !order.remote) ? 'ส่งฟรีจ้า' : 'จ้า';
    const mentionedTotalC = parsers.extractCustomerMentionedTotal(userText);
    const priceFixMsgC = (mentionedTotalC && mentionedTotalC !== calc.total) ? (calc.total + '.-จ้า คุณพี่ ไม่ใช่ ' + mentionedTotalC + '.-ค่า') : '';
    if(_keepAddrCodes){
      const remoteTxt = order.remote ? ' (รวมพื้นที่ห่างไกล +50.-)' : '';
      const replyPayC = 'ได้เลยจ้า\n' + prod + ' รวม ' + order.qty + ' ชุด = ' + calc.total + '.-' + freeTxt + remoteTxt + '\n\nคุณพี่สะดวกปลายทางหรือโอนดีจ้ะ😘';
      order.stage = 'await_payment';
      history.push({ role: 'user', text: userText }, { role: 'model', text: priceFixMsgC ? (priceFixMsgC + ' / ' + replyPayC) : replyPayC });
      await stateMod.saveState(senderId, state);
      if(priceFixMsgC){
        await fbMod.sendText(senderId, priceFixMsgC);
        await rt.sleep(450);
      }
      return await fbMod.sendText(senderId, replyPayC);
    }
    if(priceFixMsgC){
      await fbMod.sendText(senderId, priceFixMsgC);
      await rt.sleep(450);
    }
    const sentPartsC = await fbMod.sendOrderConfirmSequence(senderId, order);
    history.push({ role: 'user', text: userText }, { role: 'model', text: '[สรุปเช็คออเดอร์ 2 ก้อน] ' + (priceFixMsgC ? (priceFixMsgC + ' / ') : '') + sentPartsC.join(' / ') });
    await stateMod.saveState(senderId, state);
    return;
  }

  // =========================================================================
  // 10) สั่งซื้อด้วยสี (ข้อ 4: ชมพูฟ้าเหลืองอก44, ข้อ 56: ชุดเดชคอกลมสีเหลืองสีฟ้า)
  // =========================================================================
  const _colors = parsers.extractColors(userText);
  if(_colors.length && !parsers.isCOD(userText) && !parsers.isTransfer(userText)){
    const _prevSnapColors = stateMod.snapshotPrevDoneOrder(senderId, order);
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
      if(order.address && order.phone){
        order.savedOldAddr = { name: order.name || '', phone: order.phone || '', phone2: order.phone2 || '', address: order.address || '' };
        order.addressFromPrevOrder = true;
      }
      order.usingOldAddress = false;
      order.addressConfirmPrompt = '';
      order.requestedOldAddress = parsers.isUseOldAddressRequest(userText, false);
      order.fbHistoryChecked = false;
      order.preferredType = '';
      order.colorNote = '';
      order.noDupColor = false;
      order.excludeColors = [];
      parsers.applyColorNotesToOrder(order, userText);
    }
    const _isAddColors = !_wasDoneC && parsers.isAddMore(userText);
    const _isDressMsg = parsers.isSleevedDressStyle(userText);
    const _isRuffleMsg = parsers.isSleevelessOrRuffleStyle(userText);
    const _isKrajomColorMsg = (lower.includes('กระโจม') || lower.includes('กะโจม')) && !_isDressMsg && !_isRuffleMsg;
    const _isExplicitReplaceCol = parsers.isReplaceOrder(userText);
    const _keepOtherCatCol = !_wasDoneC && !_isExplicitReplaceCol;
    if(_isKrajomColorMsg){
      order.krajomQty = _isAddColors ? ((order.krajomQty || 0) + _colors.length) : _colors.length;
      order.krajomNote = ' สี ' + _colors.join(' + ');
      if(!_isAddColors && !_keepOtherCatCol){ order.codes = []; order.colors = []; order.dressColors = []; }
    } else if(_isDressMsg){
      order.preferredType = 'ชุดเดรสคอกลมมีแขน';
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
    if(await stateMod.tryFinishOrderReplacement(senderId, state, userText, pageId, _prevSnapColors)) return;
    const _keepAddrColors = (_isAddColors || (!_wasDoneC && parsers.isReplaceOrder(userText))) && order.phone && order.address && order.stage !== 'done';
    if(!_keepAddrColors){
      order.remote = false;
      order.remoteImagesSent = false;
    } else {
      order.remote = parsers.isRemote(order.address);
    }
    const _prodLineC = parsers.formatCodesByProduct(order.codes, order.colors, order);
    const _calc = parsers.calcOrderTotal(order);
    order.total = _calc.total;
    const _freeTxt = (order.qty >= 4 && !order.remote) ? 'ส่งฟรีค่า' : 'จ้า';
    if(_keepAddrColors){
      const _remoteTxtC = order.remote ? ' (รวมพื้นที่ห่างไกล +50.-)' : '';
      const _replyColorPay = _prodLineC + '  รวม ' + order.qty + ' ชุด = ' + _calc.total + '.-' + _freeTxt + _remoteTxtC + '\n\nคุณพี่สะดวกปลายทางหรือโอนดีจ้ะ😘';
      order.stage = 'await_payment';
      history.push({ role: 'user', text: userText }, { role: 'model', text: _replyColorPay }); await stateMod.saveState(senderId, state); return await fbMod.sendText(senderId, _replyColorPay);
    }
    const sentPartsCol = await fbMod.sendOrderConfirmSequence(senderId, order);
    history.push({ role: 'user', text: userText }, { role: 'model', text: '[สรุปเช็คออเดอร์ 2 ก้อน] ' + sentPartsCol.join(' / ') }); await stateMod.saveState(senderId, state); return;
  }

  // =========================================================================
  // 11) สั่งซื้อด้วยจำนวนชุด (ข้อ 77, 82, 85, กระโจมอกจำนวนชุด + รองรับสั่งแยก 2-3 รุ่นในข้อความเดียว)
  // =========================================================================
  const multiStyleQ = parsers.extractMultiStyleQty(userText);
  const qty = multiStyleQ.styleCount >= 2 ? multiStyleQ.totalQty : parsers.extractQty(userText);
  if(qty){
    const _prevSnapQty = stateMod.snapshotPrevDoneOrder(senderId, order);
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
      if(order.address && order.phone){
        order.savedOldAddr = { name: order.name || '', phone: order.phone || '', phone2: order.phone2 || '', address: order.address || '' };
        order.addressFromPrevOrder = true;
      }
      order.usingOldAddress = false;
      order.addressConfirmPrompt = '';
      order.requestedOldAddress = parsers.isUseOldAddressRequest(userText, false);
      order.fbHistoryChecked = false;
      order.preferredType = '';
      order.colorNote = '';
      order.noDupColor = false;
      order.excludeColors = [];
      parsers.applyColorNotesToOrder(order, userText);
    }
    const _isAddQty = !_wasDoneQ && parsers.isAddMore(userText);
    const _isKrajomQty = lower.includes('กระโจม') || lower.includes('กะโจม') || order.lastTopic === 'krajom';
    const _isDressQty = parsers.isSleevedDressStyle(userText);
    const _isRuffleQty = parsers.isSleevelessOrRuffleStyle(userText);
    if(multiStyleQ.styleCount >= 2){
      if(_isAddQty){
        const _prevUnassigned = Math.max(0, (order.qty || 0) - (order.ruffleQty || 0) - (order.dressQty || 0) - (order.krajomQty || 0) - ((order.codes && order.codes.length) || 0) - ((order.colors && order.colors.length) || 0) - ((order.dressColors && order.dressColors.length) || 0));
        if(_prevUnassigned > 0){
          if(order.preferredType === 'ชุดเดรสคอกลมมีแขน' || order.preferredType === 'ชุดเดรสคอกลมแขนสั้น') order.dressQty = (order.dressQty || 0) + _prevUnassigned;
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
      const _keepNonKrajom = !_wasDoneQ && !parsers.isReplaceOrder(userText) && _prevNonKrajomQ > 0;
      order.krajomQty = _isAddQty ? ((order.krajomQty || 0) + qty) : qty;
      order.krajomNote = order.krajomNote || 'คละสีสวยๆ';
      if(_keepNonKrajom){
        order.qty = _prevNonKrajomQ + order.krajomQty;
      } else {
        if(!_isAddQty){ order.codes = []; order.colors = []; order.dressColors = []; order.ruffleQty = 0; order.dressQty = 0; }
        order.qty = _isAddQty ? ((order.qty || 0) + qty) : qty;
      }
    } else {
      if(_isDressQty) order.preferredType = 'ชุดเดรสคอกลมมีแขน';
      else if(_isRuffleQty) order.preferredType = 'ชุดนอนแขนระบาย';
      else if(!order.preferredType) order.preferredType = 'ชุดนอนแขนระบาย';
      const _prevQtyQ = order.qty || (order.codes && order.codes.length) || (order.colors && order.colors.length) || 0;
      const _prevKrajomOnly = !_wasDoneQ && !parsers.isReplaceOrder(userText) && (order.krajomQty || 0) > 0 && (_isDressQty || _isRuffleQty) && !(order.codes && order.codes.length);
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
        if(order.codes && order.codes.length && !parsers.isReplaceOrder(userText)) order.qty = order.codes.length;
      }
    }
    if(parsers.isCOD(userText)) order.payment = 'cod';
    else if(parsers.isTransfer(userText)) order.payment = 'transfer';
    if(await stateMod.tryFinishOrderReplacement(senderId, state, userText, pageId, _prevSnapQty)) return;
    const _keepAddrQty = (_isAddQty || (!_wasDoneQ && parsers.isReplaceOrder(userText))) && order.phone && order.address && order.stage !== 'done';
    if(!_keepAddrQty){
      order.remote = false;
      order.remoteImagesSent = false;
    } else {
      order.remote = parsers.isRemote(order.address);
    }
    const calc = parsers.calcOrderTotal(order);
    order.total = calc.total;
    const _freeTxtQ = (order.qty >= 4 && !order.remote) ? 'ส่งฟรีจ้า' : 'จ้า';
    const prodQ = parsers.formatCodesByProduct(order.codes, order.colors, order);
    // ทักแชทครั้งแรกด้วยจำนวน เช่น "เอา 4 ตัว" / "รับ 4 ชุด" โดยยังไม่ได้ส่งรูปสินค้าให้ลูกค้าดู -> ส่งรูปแคตตาล็อก 77 รูปให้เลือกก่อน!
    const _isFirstTimeQtyWithoutCatalog = history.length === 0 && !order.catalogSent && !sentTags.has('welcome') && !order.phone && !order.address && (!order.codes || !order.codes.length) && (!order.colors || !order.colors.length);
    if(_isFirstTimeQtyWithoutCatalog){
      order.catalogSent = true;
      if(_isKrajomQty && !_isDressQty && !_isRuffleQty){
        if(cfg.BASE_URL){
          try{ await fbMod.sendImage(senderId, cfg.BASE_URL + '/images/' + fbMod.resolveLocalImageFile('krajom1')); await rt.sleep(500); } catch(e){}
        }
        const sentKrajomParts = await fbMod.sendOrderConfirmSequence(senderId, order);
        history.push({ role: 'user', text: userText }, { role: 'model', text: '[ทักแรกสั่งกระโจมอก - ส่งรูปกระโจมอก + เช็คออเดอร์ 2 ก้อน] ' + sentKrajomParts.join(' / ') });
        await stateMod.saveState(senderId, state);
        return;
      }
      await fbMod.sendWelcomeImagesOnly(senderId);
      await rt.sleep(500);
      await fbMod.sendText(senderId, cfg.MSG2);
      await rt.sleep(500);
      const sentFirstQParts = await fbMod.sendOrderConfirmSequence(senderId, order);
      history.push({ role: 'user', text: userText }, { role: 'model', text: '[ทักแรกสั่ง ' + order.qty + ' ชุด - ส่งรูปสินค้าทั้งหมด ' + cfg.IMAGE_ORDER.length + ' รูป + เช็คออเดอร์ 2 ก้อน] ' + sentFirstQParts.join(' / ') });
      await stateMod.saveState(senderId, state);
      return;
    }
    const mentionedTotalQ = parsers.extractCustomerMentionedTotal(userText);
    const priceFixMsgQ = (mentionedTotalQ && mentionedTotalQ !== calc.total) ? (calc.total + '.-จ้า คุณพี่ ไม่ใช่ ' + mentionedTotalQ + '.-ค่า') : '';
    if(_keepAddrQty){
      const _remoteTxtQ = order.remote ? ' (รวมพื้นที่ห่างไกล +50.-)' : '';
      const replyPayQ = 'ได้เลยจ้า\n' + prodQ + ' รวม ' + order.qty + ' ชุด = ' + calc.total + '.-' + _freeTxtQ + _remoteTxtQ + '\n\nคุณพี่สะดวกปลายทางหรือโอนดีจ้ะ😘';
      order.stage = 'await_payment';
      history.push({ role: 'user', text: userText }, { role: 'model', text: priceFixMsgQ ? (priceFixMsgQ + ' / ' + replyPayQ) : replyPayQ });
      await stateMod.saveState(senderId, state);
      if(priceFixMsgQ){
        await fbMod.sendText(senderId, priceFixMsgQ);
        await rt.sleep(450);
      }
      return await fbMod.sendText(senderId, replyPayQ);
    }
    if(priceFixMsgQ){
      await fbMod.sendText(senderId, priceFixMsgQ);
      await rt.sleep(450);
    }
    const sentPartsQ = await fbMod.sendOrderConfirmSequence(senderId, order);
    history.push({ role: 'user', text: userText }, { role: 'model', text: '[สรุปเช็คออเดอร์ 2 ก้อน] ' + (priceFixMsgQ ? (priceFixMsgQ + ' / ') : '') + sentPartsQ.join(' / ') });
    await stateMod.saveState(senderId, state);
    return;
  }

  async function sendPendingFollowupAfterReply(){
    if(!cfg.PENDING_INTERRUPT_STAGES.includes(order.stage) || order.declined) return [];
    const follow = parsers.buildPendingStageFollowup(order);
    const list = Array.isArray(follow) ? follow.filter(Boolean) : (follow ? [follow] : []);
    const sent = [];
    for(let fi = 0; fi < list.length; fi++){
      await rt.sleep(550);
      if(await sendTextDedup(list[fi])) sent.push(list[fi]);
    }
    return sent;
  }

  if(lower.includes('ราคา') && lower.includes('รวมส่ง')){
    const reply = 'ใช่จ้า';
    await sendTextDedup(reply);
    const fSent = await sendPendingFollowupAfterReply();
    history.push({ role: 'user', text: userText }, { role: 'model', text: [reply].concat(fSent).join(' / ') });
    await stateMod.saveState(senderId, state);
    return;
  }

  // =========================================================================
  // 12) Fallback ส่งให้ Gemini AI ตอบ (หากตอบไม่ได้ -> ส่งแจ้งกลุ่ม LINE ทันที + ปิดซ้ำรีวิว 10 นาที)
  // =========================================================================
  if(parsers.isNeedsAdminDirect(userText)){
    console.log('[CANT-ANSWER-DIRECT] sender=' + senderId + ' text=' + userText.slice(0, 100).replace(/\n/g, ' '));
    order.skipReviewFollowup = true;
    order.stage = 'await_admin_reply';
    stateMod.clearReadFollowup(senderId);
    await lineMod.sendCanntAnswersToLineGroup(senderId, order, userText, pageId);
    history.push({ role: 'user', text: userText }, { role: 'model', text: '[AIตอบไม่ได้] ' + cfg.HOLDING_ADMIN_REPLY });
    await stateMod.saveState(senderId, state);
    await fbMod.sendText(senderId, cfg.HOLDING_ADMIN_REPLY);
    return;
  }
  if(parsers.isShortAckOrPoliteStatement(userText)){
    console.log('[SHORT-ACK-REPLY] sender=' + senderId + ' stage=' + order.stage + ' text=' + userText.slice(0, 80).replace(/\n/g, ' '));
    const ackReply = cfg.SHORT_ACK_REPLY;
    await sendTextDedup(ackReply);
    const fSentAck = await sendPendingFollowupAfterReply();
    history.push({ role: 'user', text: userText }, { role: 'model', text: [ackReply].concat(fSentAck).join(' / ') });
    await stateMod.saveState(senderId, state);
    return;
  }
  const aiRes = await geminiMod.askAI(userText, history, order);
  const aiRaw = (aiRes && aiRes.text) ? String(aiRes.text) : '';
  const cantAnswer = !aiRes || !aiRes.ok || parsers.isAiCantAnswerReply(aiRaw);
  if(cantAnswer){
    console.log('[CANT-ANSWER-AI] sender=' + senderId + ' raw=' + aiRaw.slice(0, 80).replace(/\n/g, ' ') + ' q=' + userText.slice(0, 100).replace(/\n/g, ' '));
    order.skipReviewFollowup = true;
    stateMod.clearReadFollowup(senderId);
    const aiCompFb = parsers.hasComplaintHint(userText) ? await geminiMod.classifyComplaintWithGemini(userText) : 'OTHER';
    if(aiCompFb === 'MISSING' || aiCompFb === 'WRONG_DEFECT'){
      order.isClaimCase = true;
      order.claimActiveAt = Date.now();
      order.stage = 'await_claim_evidence';
      const b3 = aiCompFb === 'MISSING' ? cfg.CLAIM_MISSING_BUBBLE_3 : cfg.CLAIM_DEFECT_BUBBLE_3;
      await lineMod.sendCanntAnswersToLineGroup(senderId, order, userText, pageId);
      history.push({ role: 'user', text: userText }, { role: 'model', text: '[AIตอบไม่ได้/เคสเคลม] ' + cfg.CLAIM_APOLOGY_BUBBLE_1 + ' / ' + cfg.CLAIM_APOLOGY_BUBBLE_2 + ' / ' + b3 });
      await stateMod.saveState(senderId, state);
      await fbMod.sendText(senderId, cfg.CLAIM_APOLOGY_BUBBLE_1); await rt.sleep(500);
      await fbMod.sendText(senderId, cfg.CLAIM_APOLOGY_BUBBLE_2); await rt.sleep(500);
      await fbMod.sendText(senderId, b3);
      return;
    }
    order.stage = 'await_admin_reply';
    await lineMod.sendCanntAnswersToLineGroup(senderId, order, userText, pageId);
    history.push({ role: 'user', text: userText }, { role: 'model', text: '[AIตอบไม่ได้] ' + cfg.HOLDING_ADMIN_REPLY });
    await stateMod.saveState(senderId, state);
    await fbMod.sendText(senderId, cfg.HOLDING_ADMIN_REPLY);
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
    const key = parsers.normalizeForDedup(part);
    if(!key || sentTextsInBatch.has(key)) continue;
    sentTextsInBatch.add(key);
    aiParts.push(part);
  }
  for(let k = 0; k < aiParts.length; k++){
    await fbMod.sendText(senderId, aiParts[k]);
    if(k < aiParts.length - 1) await rt.sleep(550);
  }
  const aiIsFarewell = parsers.isAiFarewellOrDeclineReply(aiParts.join(' '));
  if(aiIsFarewell){
    order.declined = true;
    if(cfg.PENDING_INTERRUPT_STAGES.includes(order.stage)) order.stage = 'idle';
    stateMod.clearReadFollowup(senderId);
  }
  const skipFollowupForPromoAi = (order.lastTopic === 'old_promo_239' || order.lastTopic === 'old_promo_189') && order.stage === 'await_address';
  const fSentAi = (aiIsFarewell || skipFollowupForPromoAi) ? [] : await sendPendingFollowupAfterReply();
  const combinedAiModelLog = aiParts.concat(fSentAi).join(' / ');
  if(combinedAiModelLog){
    history.push({ role: 'user', text: userText }, { role: 'model', text: combinedAiModelLog });
    await stateMod.saveState(senderId, state);
  }
}

async function flushAllPendingBatchesOnShutdown(maxWaitMs){
  const limit = Number(maxWaitMs || 20000);
  const pendingIds = new Set();
  for(const sid of rt.chatBatchTimers.keys()) pendingIds.add(sid);
  for(const sid of rt.chatBatchMem.keys()) pendingIds.add(sid);
  if(!pendingIds.size && rt.chatBatchLock.size === 0) return;
  console.log('[SHUTDOWN-FLUSH] Flushing ' + pendingIds.size + ' pending batch(es) and ' + rt.chatBatchLock.size + ' active lock(s) before exit...');
  for(const sid of pendingIds){
    if(rt.chatBatchTimers.has(sid)){
      clearTimeout(rt.chatBatchTimers.get(sid));
      rt.chatBatchTimers.delete(sid);
    }
  }
  const tasks = [];
  for(const sid of pendingIds){
    if(!rt.chatBatchLock.has(sid)){
      tasks.push(flushChatBatch(sid).catch(function(e){
        console.log('[SHUTDOWN-FLUSH] err sender=' + sid, e && e.message);
      }));
    }
  }
  const waitActiveLocks = (async function(){
    const deadline = Date.now() + limit;
    while(rt.chatBatchLock.size > 0 && Date.now() < deadline){
      await rt.sleep(250);
    }
  })();
  await Promise.race([
    Promise.allSettled(tasks.concat([waitActiveLocks])),
    rt.sleep(limit)
  ]);
  console.log('[SHUTDOWN-FLUSH] Finished pending batch flush.');
}

Object.assign(exports, {
  handleOneMessaging,
  flushChatBatch,
  processChatBatch,
  flushAllPendingBatchesOnShutdown
});
