'use strict';

const cfg = require('./config');
const rt = require('./runtime');
const parsers = require('./parsers');
const addrMod = require('./address');
const commentsMod = require('./comments');

async function isTrackingInquiryWithGemini(text){
  if(!cfg.GEMINI_API_KEY || !text) return false;
  try{
    const prompt = 'วิเคราะห์ข้อความลูกค้าในแชทเพจขายชุดนอนต่อไปนี้ว่า เป็นการ "ตามของ / สอบถามสถานะพัสดุที่สั่งไปแล้ว / ขอเลขพัสดุ / ของยังไม่ถึง / ส่งของหรือยัง" หรือไม่ ตอบเพียงคำเดียวว่า TRACKING หรือ OTHER ห้ามมีคำอื่น\n'
      + 'ข้อความ: "' + String(text).replace(/"/g, '').slice(0, 300) + '"\n'
      + 'เกณฑ์:\n'
      + '- ตอบ TRACKING หากลูกค้าตามสินค้าที่สั่งไปแล้ว ถามว่าของถึงไหน อยู่ไหน ส่งหรือยัง นานแล้วยังไม่ถึง ขนส่งยังไม่โทรมา ขอเลขพัสดุ หรือให้ช่วยเช็คพัสดุ\n'
      + '- ตอบ OTHER หากเป็นการสอบถามก่อนซื้อ (เช่น กี่วันถึง ส่งขนส่งอะไร เก็บปลายทางไหม ราคาเท่าไหร่ ไซส์อะไร) หรือกำลังสั่งซื้อ/ส่งที่อยู่/คุยทั่วไป';
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': cfg.GEMINI_API_KEY },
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
async function classifyCourierCallReplyWithGemini(text){
  if(!cfg.GEMINI_API_KEY || !text) return 'OTHER';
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
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': cfg.GEMINI_API_KEY },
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
async function isPostDoneStatementWithGemini(text){
  if(!cfg.GEMINI_API_KEY || !text) return false;
  try{
    const prompt = 'ลูกค้าเพิ่งสั่งซื้อชุดนอนและสรุปออเดอร์เรียบร้อยแล้ว จากนั้นพิมพ์ข้อความนี้เข้ามา ให้จำแนกว่าเป็น "ประโยคบอกเล่าทั่วไปที่ไม่ต้องการคำตอบ" (เช่น แสดงความมั่นใจว่าจะรับของ บอกว่ารอรับ ทวนจำนวนเอง ชวนคุยสั้นๆ) หรือ "ต้องการคำตอบ/การดำเนินการจากร้าน" (เช่น ถามคำถาม สั่งเพิ่ม แก้ไขออเดอร์ ตามพัสดุ แจ้งปัญหา) ตอบเพียง 1 คำเท่านั้น: SILENT หรือ REPLY ห้ามมีคำอื่น\n'
      + 'ข้อความลูกค้า: "' + String(text).replace(/"/g, '').slice(0, 300) + '"';
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': cfg.GEMINI_API_KEY },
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
    await_tracking_followup: 'แอดมินรับเรื่องตามพัสดุหรือแจ้งข้อมูลรอบส่งแล้ว',
    await_admin_reply: 'แอดมินกำลังดูแลหรือแจ้งข้อมูลให้ลูกค้าแล้ว',
    await_claim_evidence: 'กำลังดูแลเคสเคลมสินค้า',
    tracking_done: 'แจ้งติดตามพัสดุเรียบร้อยแล้ว',
    done: 'สรุปออเดอร์แล้ว'
  };
  const parts = [];
  if(order.stage && stageMap[order.stage]) parts.push('ขั้นตอน=' + stageMap[order.stage]);
  if(order.lastTopic === 'old_promo_239') parts.push('หัวข้อล่าสุด=โปรเก่า 239 หมดแล้ว');
  else if(order.lastTopic === 'old_promo_189') parts.push('หัวข้อล่าสุด=โปรเก่า 189 หมดแล้ว');
  else if(order.lastTopic === 'krajom') parts.push('หัวข้อล่าสุด=กระโจมอก');
  if(order.qty && order.qty > 0){
    parts.push('ออเดอร์=' + order.qty + ' ชุด ' + (order.total || parsers.calcOrderTotal(order).total) + '.-' + (order.remote ? ' (พื้นที่ห่างไกล +50)' : ''));
  }
  return parts.length ? ('[บริบทปัจจุบัน: ' + parts.join(' | ') + ']\n') : '';
}
async function callGeminiText(userText, history, order){
  if(!cfg.GEMINI_API_KEY) throw new Error('no gemini key');
  const ctxPrefix = buildGeminiContextNote(order);
  const promptUserText = ctxPrefix ? (ctxPrefix + 'ข้อความลูกค้า: ' + userText) : userText;
  const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': cfg.GEMINI_API_KEY },
    body: JSON.stringify({ systemInstruction: { parts: [{ text: cfg.SYSTEM_PROMPT }] }, contents: history.map(function(h){ return { role: h.role, parts: [{ text: h.text }] }; }).concat([{ role: 'user', parts: [{ text: promptUserText }] }]), generationConfig: { temperature: 0.7, maxOutputTokens: 450 } })
  });
  const data = await res.json();
  if(data.error){ console.log('gemini error', JSON.stringify(data.error)); throw new Error(data.error.message); }
  return data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts && data.candidates[0].content.parts[0] ? data.candidates[0].content.parts[0].text : null;
}
async function classifyComplaintWithGemini(text){
  if(!cfg.GEMINI_API_KEY || !text) return 'OTHER';
  try{
    const prompt = 'วิเคราะห์ข้อความลูกค้าที่ซื้อชุดนอนไปแล้วว่าเป็นการแจ้งปัญหาสินค้าหลังรับของหรือไม่ ตอบเพียง 1 คำเท่านั้น: MISSING หรือ WRONG_DEFECT หรือ OTHER ห้ามมีคำอื่น\n'
      + 'ข้อความลูกค้า: "' + String(text).replace(/"/g, '').slice(0, 300) + '"\n'
      + 'เกณฑ์:\n'
      + '- MISSING: ลูกค้าแจ้งว่าได้ของไม่ครบ จำนวนชุดขาดไปจากที่สั่ง\n'
      + '- WRONG_DEFECT: ลูกค้าแจ้งว่าส่งผิดสี ผิดลาย ผิดแบบ สีนี้ไม่ได้สั่ง ลายนี้ไม่ได้สั่ง ได้ไม่ตรงที่สั่ง หรือสินค้ามีตำหนิ/ชำรุด/ขาด/เปื้อน\n'
      + '- OTHER: ไม่ใช่การแจ้งปัญหาของไม่ครบ/ส่งผิด/ตำหนิ (เช่น ทักทาย สนใจสั่งซื้อ ถามราคา ถามไซส์ ถามก่อนซื้อ ตามพัสดุ)';
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': cfg.GEMINI_API_KEY },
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
async function askAI(userText, history, order){
  try{
    const r = await callGeminiText(userText, history, order);
    if(r && String(r).trim()) return { ok: true, text: String(r).trim() };
  } catch(e){ console.log('gemini fail', e.message); }
  return { ok: false, text: '[CANT_ANSWER]' };
}
async function readImageWithGemini(imageUrl){
  if(!cfg.GEMINI_API_KEY) return null;
  try{
    const imgRes = await fetch(imageUrl);
    const buf = globalThis.Buffer.from(await imgRes.arrayBuffer());
    const base64 = buf.toString('base64');
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': cfg.GEMINI_API_KEY },
      body: JSON.stringify({ contents: [{ parts: [{ text: 'รูปนี้คือชุดนอนอะไร รหัสอะไรถ้ามองเห็น บอกสี ลาย ราคาคร่าวๆ ตามนี้ กระโจมอก 60 ชุดนอนแขนระบาย 69 ชุดเดรสคอกลมมีแขน 69 ตอบสั้นๆ' }, { inlineData: { mimeType: 'image/jpeg', data: base64 } }] }] })
    });
    const data = await res.json();
    if(data.error) return null;
    return data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts ? data.candidates[0].content.parts[0].text : null;
  } catch(e){ console.log('read image fail', e.message); return null; }
}
async function classifyImageWithGemini(imageUrl){
  if(!cfg.GEMINI_API_KEY) return { kind: 'PRODUCT', code: null };
  try{
    const imgRes = await fetch(imageUrl);
    if(!imgRes.ok) return { kind: 'OTHER' };
    const contentType = (imgRes.headers && imgRes.headers.get && imgRes.headers.get('content-type')) ? imgRes.headers.get('content-type').split(';')[0].trim() : 'image/jpeg';
    const mimeType = contentType.startsWith('image/') ? contentType : 'image/jpeg';
    const buf = globalThis.Buffer.from(await imgRes.arrayBuffer());
    const base64 = buf.toString('base64');
    const prompt = 'วิเคราะห์รูปภาพนี้แล้วตอบเป็น JSON เท่านั้น ห้ามมีข้อความอื่น:\n'
      + 'แยกประเภท "kind" เป็น 1 ใน 6 ค่านี้:\n'
      + '1. "SLIP": สลิปโอนเงินธนาคาร/พร้อมเพย์/ทรูมันนี่ (ดึงยอดเงินใส่ "amount", ตรวจผู้รับตรงกับ "พิพัฒน์ รู้ประกอบกิจ"/"Phiphat"/"Pipat"/"020475444160"/"4160" ใส่ "recipient_match": true/false)\n'
      + '2. "ADDRESS": รูปภาพที่มีชื่อ-ที่อยู่จัดส่ง หรือเบอร์โทรศัพท์ของลูกค้า (แคปแชท/โน้ต, กระดาษเขียนที่อยู่, จ่าหน้ากล่อง/ซองพัสดุ, นามบัตร):\n'
      + '   - "addr_name": ชื่อ-นามสกุลผู้รับเท่านั้น ตัดคำว่า ผู้รับ/ส่งต่อ/ส่งถึง/ชื่อ ออก\n'
      + '   - "addr_phone": เบอร์โทร 10 หลัก (ถ้ามี 2 เบอร์คั่นด้วยเว้นวรรค)\n'
      + '   - "addr_address": ที่อยู่จัดส่งเท่านั้น ตัดรหัสไปรษณีย์ 5 หลัก และไม่ดึง Order No./Tracking/จำนวนรวม\n'
      + '   - "address_text": รวมชื่อ เบอร์ ที่อยู่ คั่นด้วย \\n\n'
      + '3. "ORDER_LIST": รูปกระดาษจดรายการสั่งซื้อด้วยลายมือ สมุดโน้ต หรือแคปหน้าจอข้อความที่จดรหัสสินค้าชุดนอนไว้ (เช่น ด.11, ด.07, ด 13, A09, B01, D25 หรือ กระโจมอก) ให้อ่านทุกรหัสทุกบรรทัดเรียงจากบนลงล่างอย่างละเอียด:\n'
      + '   - รหัสของร้านมี 3 หมวดคือ A (แขนระบาย), B (แขนระบาย), และ ด (ชุดเดรสคอกลมมีแขน — ลายมือไทยที่เขียน ด., ด, D., D, ต., ค. ให้แปลงเป็น "ด" ตามด้วยเลข 2-3 หลัก เช่น "ด07", "ด11", "ด13")\n'
      + '   - ใส่รหัสทั้งหมดที่อ่านได้ลงในอาร์เรย์ "codes" (เช่น ["ด11","ด07","ด13"]) หากบรรทัดไหนระบุจำนวนมากกว่า 1 ตัว (เช่น 2 ตัว) ให้ใส่รหัสนั้นซ้ำตามจำนวน ส่วนเครื่องหมาย " หรือ 〃 แปลว่าจำนวนเท่าบรรทัดบน (ปกติ 1 ตัว)\n'
      + '   - หากมีจด "กระโจมอก" ให้ใส่จำนวนตัวใน "krajom_qty" (ถ้าไม่มีใส่ 0)\n'
      + '4. "PRODUCT": รูปสินค้าชุดนอน เสื้อผ้า ชุดเดรส กระโจมอก แคตตาล็อกเสื้อผ้า (ถ้ามีรหัสป้ายแดง เช่น A21 B03 ด87 ให้ใส่ใน "code" และใส่ใน "codes" ด้วย ถ้ามีหลายรหัสในรูปเดียวให้ใส่ครบทุกรหัสใน "codes" ถ้ามองไม่เห็นให้ใส่ "code":"NOCODE","codes":[])\n'
      + '5. "CONFIRM_STICKER": รูปสติกเกอร์หรือรูปการ์ตูน/รูปข้อความที่แสดงการตอบตกลงหรือยืนยัน เช่น OK, โอเค, ถูก, ถูกต้อง, ใช่, ตกลง, รับทราบ, ยกนิ้วโป้ง, ติ๊กถูก\n'
      + '6. "OTHER": รูปที่ไม่ใช่สลิป ไม่ใช่ที่อยู่ ไม่ใช่กระดาษจดรหัสสินค้า ไม่ใช่สติกเกอร์ยืนยัน และไม่ใช่สินค้าเสื้อผ้า เช่น รูปสวัสดีวันจันทร์ รูปสาธุ รูปดอกไม้ รูปพระ รูปคำคม\n'
      + 'รูปแบบ JSON: {"kind":"ORDER_LIST","code":"NOCODE","codes":["ด11","ด07"],"krajom_qty":0,"amount":null,"recipient_match":false,"recipient_text":"","addr_name":"","addr_phone":"","addr_address":"","address_text":""}';
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': cfg.GEMINI_API_KEY },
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
    const addrName = addrMod.cleanName(parsed.addr_name || parsed.name || '');
    const addrPhone = String(parsed.addr_phone || parsed.phone || '').trim();
    const addrAddress = addrMod.cleanAddress(parsed.addr_address || parsed.address || '');
    const rawAddrText = String(parsed.address_text || [addrName, addrPhone, addrAddress].filter(Boolean).join('\n') || '').replace(/\\n/g, '\n').trim();
    if(kind === 'ADDRESS' || (kind !== 'SLIP' && kind !== 'ORDER_LIST' && rawAddrText && (addrMod.hasAddressMarker(rawAddrText) || parsers.extractPhones(rawAddrText).length > 0 || parsers.getPhoneLengthIssue(rawAddrText) !== null))){
      return { kind: 'ADDRESS', addressText: rawAddrText, addrName: addrName, addrPhone: addrPhone, addrAddress: addrAddress };
    }
    if(kind === 'CONFIRM_STICKER') return { kind: 'CONFIRM_STICKER' };
    if(kind === 'OTHER') return { kind: 'OTHER' };
    if(kind === 'SLIP'){
      const recTxt = String(parsed.recipient_text || '');
      const recMatch = !!parsed.recipient_match || /พิพัฒน์|รู้ประกอบกิจ|phiphat|pipat|4160|020475444160/i.test(recTxt);
      const amt = (parsed.amount !== null && parsed.amount !== undefined && !isNaN(Number(parsed.amount))) ? Number(parsed.amount) : null;
      const slipCacheId = rt.cacheTempSlipBuffer(buf, mimeType);
      return { kind: 'SLIP', amount: amt, recipientMatch: recMatch, recipientText: recTxt, slipCacheId: slipCacheId };
    }
    const cleanCodes = [];
    const rawCodesArr = Array.isArray(parsed.codes) ? parsed.codes : (typeof parsed.codes === 'string' ? parsed.codes.split(/[\s,]+/) : []);
    for(const item of rawCodesArr){
      const sItem = parsers.normalizeText(String(item || '')).trim();
      if(!sItem || sItem.toUpperCase().includes('NOCODE')) continue;
      const m = sItem.match(/(?:^|[^A-Za-z\u0E00-\u0E7F])([ABD\u0E14\u0E04\u0E15])\s*\.?\s*0*(\d{1,3})/i);
      if(m){
        const letter = parsers.mapCodeLetter(m[1]);
        cleanCodes.push(letter + String(parseInt(m[2], 10)).padStart(2, '0'));
      }
    }
    let cleanCode = cleanCodes.length ? cleanCodes[0] : null;
    if(!cleanCode){
      const rawCode = parsers.normalizeText(String(parsed.code || '')).trim();
      if(rawCode && !rawCode.toUpperCase().includes('NOCODE')){
        const m = rawCode.match(/(?:^|[^A-Za-z\u0E00-\u0E7F])([ABD\u0E14\u0E04\u0E15])\s*\.?\s*0*(\d{1,3})/i);
        if(m){
          const letter = parsers.mapCodeLetter(m[1]);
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
async function isNegativeCommentWithGemini(text){
  if(!cfg.COMMENT_AI_MODERATION || !cfg.GEMINI_API_KEY || !text) return false;
  if(commentsMod.isObviouslySafeComment(text)) return false;
  try{
    const prompt = 'จำแนกคอมเมนต์ใต้โพสต์ขายชุดนอนต่อไปนี้ว่าควร "ซ่อนเม้นแง่ลบ" หรือไม่ ตอบเพียงคำเดียวว่า NEGATIVE หรือ OK ห้ามมีคำอื่น\n'
      + 'คอมเมนต์: "' + String(text).replace(/"/g, '').slice(0, 300) + '"\n'
      + 'เกณฑ์:\n'
      + '- ตอบ NEGATIVE หากเป็นการตำหนิ ด่า บ่นคุณภาพแย่ ผ้าบาง ขาดง่าย ไม่ตรงปก ไม่สวย โกง หลอกลวง บอกคนอื่นอย่าซื้อ ประชดประชัน หรือสแปมแปะลิงก์ขายของแข่ง\n'
      + '- ตอบ OK หากเป็นลูกค้าสนใจสอบถาม (เช่น ถามว่าผ้าบางไหม ตรงปกไหม สีตกไหม กี่วันถึง มีปลายทางไหม) หรือสั่งซื้อ หรือชมสินค้า หรือคุยทั่วไป';
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': cfg.GEMINI_API_KEY },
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

async function isUseOldAddressWithGemini(text){
  if(!cfg.GEMINI_API_KEY || !text) return false;
  try{
    const prompt = 'ลูกค้าตอบกลับมาในขั้นตอนที่ร้านขอชื่อ-เบอร์-ที่อยู่จัดส่ง ให้วิเคราะห์ว่าลูกค้ากำลังสื่อว่า "ให้ส่งที่อยู่เดิม/ที่เก่าที่เคยสั่ง" (รวมคำพิมพ์ผิด หรือภาษาถิ่น เช่น อีสาน เหนือ ใต้ อย่าง ม่องเก่า หม่องเก่า บ่อนเก่า ตี๋เก่า ที่อนุ่เดิม ที่อยุ่เดิม เหมือนเดิม เคยสั่งแล้ว) ใช่หรือไม่\n'
      + 'ตอบเพียงคำเดียวว่า YES หรือ NO ห้ามมีคำอื่น\n'
      + 'ข้อความลูกค้า: "' + String(text).replace(/"/g, '').slice(0, 200) + '"';
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': cfg.GEMINI_API_KEY },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0, maxOutputTokens: 10 } })
    });
    const data = await res.json();
    const txt = data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts && data.candidates[0].content.parts[0] ? data.candidates[0].content.parts[0].text : '';
    const verdict = String(txt || '').trim().toUpperCase();
    console.log('[OLD-ADDR-AI] verdict=' + verdict + ' text=' + String(text).slice(0, 60).replace(/\n/g, ' '));
    return verdict.includes('YES');
  } catch(e){
    console.log('[OLD-ADDR-AI] fail', e.message);
    return false;
  }
}

Object.assign(exports, {
  isUseOldAddressWithGemini,
  isTrackingInquiryWithGemini,
  classifyCourierCallReplyWithGemini,
  isPostDoneStatementWithGemini,
  buildGeminiContextNote,
  callGeminiText,
  classifyComplaintWithGemini,
  askAI,
  readImageWithGemini,
  classifyImageWithGemini,
  readImageCodeWithGemini,
  isNegativeCommentWithGemini
});
