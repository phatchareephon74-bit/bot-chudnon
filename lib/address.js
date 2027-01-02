'use strict';

const cfg = require('./config');
const rt = require('./runtime');
const parsers = require('./parsers');
const fbMod = require('./facebook');
const stateMod = require('./state');

function hasAddressMarker(text){
  if(!text) return false;
  const s = parsers.normalizeText(text);
  if(s.includes('ม.') || s.includes('ต.') || s.includes('อ.') || s.includes('จ.') || s.includes('ซ.') || s.includes('ถ.') || s.includes('บ้าน') || s.includes('ซอย') || s.includes('ถนน') || s.includes('ตำบล') || s.includes('อำเภอ') || s.includes('จังหวัด') || s.includes('หมู่') || s.includes('แขวง') || s.includes('เขต') || s.includes('กทม') || s.includes('กรุงเทพ') || s.includes('เลขที่') || /\d{5}/.test(s)) return true;
  if(/(?:^|[\s"'])[ตอจ]\s+[ก-ฮ]/.test(s)) return true;
  if(/(?:^|[\s0-9.])ม\.?\s*\d{1,2}(?!\d)|หม[ูุ][่้]?(?:ที่)?\s*\d{1,2}(?!\d)/.test(s)) return true;
  if(/ตต[ก-ฮ]/.test(s)) return true;
  if(/\d+\/\d+/.test(s)) return true;
  if(parsers.isRemote(s)) return true;
  return false;
}
function isUseFacebookNamePhrase(text){
  if(!text) return false;
  const s = parsers.normalizeText(String(text)).replace(/["'“”‘’`\\|<>*_\[\]{}().,!?:\-\s]+/g, '').toLowerCase()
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
  const s = parsers.normalizeText(String(text)).toLowerCase();
  return /(?:ชื่อ\s*ตาม\s*เฟ[สซ]|ตาม\s*ชื่อ\s*เฟ[สซ]|ใช้\s*ชื่อ\s*(?:ตาม\s*)?เฟ[สซ]|ชื่อ\s*เฟ[สซ]\s*(?:เลย|ค่ะ|คะ|ครับ|จ้า|จ้ะ|$|\n)|ตาม\s*เฟ[สซ](?:บุ๊ค|บุค)?(?:\s|$|\n|เลย|ค่ะ|คะ|ครับ|จ้า|จ้ะ)|ชื่อ\s*ตาม\s*โปรไฟล์|ชื่อ\s*เดียว\s*กับ\s*เฟ[สซ]|ชื่อ\s*หน้า\s*เฟ[สซ]|ชื่อ\s*ใน\s*เฟ[สซ])/.test(s);
}
function splitThaiNamePrefix(nameStr){
  const s = cleanName(nameStr || '');
  const m = s.match(/^(นางสาว|น\.ส\.|ด\.ช\.|ด\.ญ\.|นาย|นาง|คุณ|ครู|แม่|ยาย|ป้า|ลุง|น้า|อา|พี่|น้อง)\s*([\s\S]*)$/);
  if(m && m[2] && m[2].trim()){
    return { prefix: m[1], core: m[2].trim() };
  }
  return { prefix: '', core: s };
}
function matchSpacedNameFromFbName(rawName, fbName){
  const cName = cleanName(rawName || '');
  if(!cName) return '';
  const parts = splitThaiNamePrefix(cName);
  if(/\s/.test(parts.core)) return cName;
  const cFb = cleanName(fbName || '');
  if(!cFb || !/\s/.test(cFb)) return cName;
  const compactFull = cName.replace(/\s+/g, '');
  const compactFb = cFb.replace(/\s+/g, '');
  if(compactFb === compactFull) return cFb;
  if(parts.prefix && compactFb === parts.core){
    const needsSpaceAfterPrefix = ['นางสาว','น.ส.','ด.ช.','ด.ญ.','นาย','นาง'].includes(parts.prefix);
    return parts.prefix + (needsSpaceAfterPrefix ? ' ' : '') + cFb;
  }
  const fbParts = splitThaiNamePrefix(cFb);
  if(fbParts.core && /\s/.test(fbParts.core) && fbParts.core.replace(/\s+/g, '') === parts.core){
    const needsSpaceAfterPrefix = ['นางสาว','น.ส.','ด.ช.','ด.ญ.','นาย','นาง'].includes(parts.prefix);
    return parts.prefix ? (parts.prefix + (needsSpaceAfterPrefix ? ' ' : '') + fbParts.core) : fbParts.core;
  }
  return cName;
}
async function ensureThaiNameSpacing(senderId, order, pageId){
  if(!order || !order.name) return '';
  const cleaned = cleanName(order.name);
  if(!cleaned) return '';
  order.name = cleaned;
  const parts = splitThaiNamePrefix(cleaned);
  if(/\s/.test(parts.core)) return order.name;

  // 1) เทียบกับชื่อเฟสบุ๊คก่อน (ฟรี 0 บาท และแม่นยำ 100% เช่น ประไพชะเอม -> ประไพ ชะเอม)
  const fbName = order.fbName || await fbMod.getFacebookUserName(senderId, order, pageId || order.pageId || rt.LAST_PAGE_ID);
  if(fbName){
    const matched = matchSpacedNameFromFbName(order.name, fbName);
    if(matched && matched !== order.name){
      console.log('[NAME-SPACE-FB] "' + order.name + '" -> "' + matched + '"');
      order.name = matched;
      order.nameSpacingCheckedFor = matched;
      return order.name;
    }
  }

  // 2) หากยังไม่ตรงชื่อเฟส (เช่น ชื่อเฟสเป็นภาษาอังกฤษ แต่พิมพ์ชื่อไทยติดกันอย่าง สุพรรณีโสฬส) -> ให้ Gemini ช่วยเว้นวรรคชื่อ-นามสกุล
  if(order.nameSpacingCheckedFor === order.name) return order.name;
  if(!/^[\u0E00-\u0E7F]{6,45}$/.test(parts.core) || !cfg.GEMINI_API_KEY){
    order.nameSpacingCheckedFor = order.name;
    return order.name;
  }
  try{
    const prompt = 'แยกชื่อจริงกับนามสกุลภาษาไทยต่อไปนี้ด้วยการเว้นวรรค 1 ช่อง แล้วตอบเป็น JSON เท่านั้น ห้ามมีข้อความอื่น\n'
      + 'ข้อความ: "' + parts.core + '"\n'
      + 'กฎสำคัญ:\n'
      + '1. ห้ามแก้ตัวสะกด ห้ามเพิ่ม ห้ามลบตัวอักษรแม้แต่ตัวเดียว อนุญาตให้เพิ่มเฉพาะช่องว่าง 1 ช่องระหว่างชื่อจริงกับนามสกุลเท่านั้น\n'
      + '2. หากเป็นชื่อเดี่ยวที่ไม่มีนามสกุล ให้ส่งข้อความเดิมกลับมาโดยไม่เว้นวรรค\n'
      + 'ตอบเป็น JSON เท่านั้น: {"name":"..."}';
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': cfg.GEMINI_API_KEY },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0, maxOutputTokens: 80 } })
    });
    const data = await res.json();
    const txt = data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts && data.candidates[0].content.parts[0] ? data.candidates[0].content.parts[0].text : '';
    const jm = txt.match(/\{[\s\S]*\}/);
    if(jm){
      const parsed = JSON.parse(jm[0]);
      const fixedCore = cleanName(parsed && parsed.name ? String(parsed.name) : '');
      if(fixedCore && fixedCore.replace(/\s+/g, '') === parts.core && /\s/.test(fixedCore)){
        const needsSpaceAfterPrefix = ['นางสาว','น.ส.','ด.ช.','ด.ญ.','นาย','นาง'].includes(parts.prefix);
        const finalSpaced = parts.prefix ? (parts.prefix + (needsSpaceAfterPrefix ? ' ' : '') + fixedCore) : fixedCore;
        console.log('[NAME-SPACE-AI] "' + order.name + '" -> "' + finalSpaced + '"');
        order.name = finalSpaced;
      }
    }
  } catch(e){
    console.log('[NAME-SPACE-AI] fail', e.message);
  }
  order.nameSpacingCheckedFor = order.name;
  return order.name;
}
async function resolveOrderCustomerName(senderId, order, pageId, rawText){
  if(!order) return '';
  const wantFb = isUseFacebookNamePhrase(order.name) || (!cleanName(order.name) && hasUseFacebookNameRequest(rawText));
  if(wantFb){
    const fbName = await fbMod.getFacebookUserName(senderId, order, pageId || order.pageId || rt.LAST_PAGE_ID);
    if(fbName){
      order.name = cleanName(fbName);
      console.log('[FB-NAME-AS-CUSTOMER] Resolved ชื่อตามเฟส -> ' + order.name + ' sender=' + senderId);
    } else if(isUseFacebookNamePhrase(order.name)){
      order.name = '';
    }
  }
  if(order.name){
    await ensureThaiNameSpacing(senderId, order, pageId);
  }
  return order.name || '';
}
function cleanName(s){
  if(!s) return '';
  let x = String(s).replace(/["'“”‘’`\\|<>*_\[\]{}()]/g, '').replace(/\s+/g, ' ').trim();
  x = x.replace(/"/g, '');
  x = x.replace(/^(?:ชื่อผู้รับ|ผู้รับ|ผู้ส่ง|ส่งต่อ|ส่งถึง|เรียน|ชื่อ\s*-\s*นามสกุล|ชื่อนามสกุล|ชื่อ)\s*[:：\-]?\s*/g, '').trim();
  x = x.replace(/\s*(?:ที่อยู่จัดส่ง|ที่อยู่ผู้รับ|ที่อยู่|เบอร์โทร(?:ศัพท์)?|เบอร์มือถือ|โทร(?:ศัพท์)?)\s*\.?\s*[:：\-]?\s*$/g, '').trim();
  // แปลงจุดที่คั่นระหว่างชื่อกับนามสกุล (เช่น บุญมี.ป้อมแก้ว -> บุญมี ป้อมแก้ว) โดยไม่กระทบคำนำหน้าย่อ เช่น น.ส. ด.ช. ดร.
  x = x.replace(/([\u0E00-\u0E7F]{2,})\.(?=[\u0E00-\u0E7F]{2,})/g, function(full, left){
    if(/^(?:ดร|ผศ|รศ|นพ|พญ|ทพ|ภก)$/.test(left)) return full;
    return left + ' ';
  });
  return x.replace(/\s+/g, ' ').trim();
}
function isFillerLine(line){
  const rawTrim = parsers.normalizeText(line || '').replace(/["'“”‘’`\\|<>*_\[\]{}():：.\-]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
  const s = cleanName(parsers.normalizeText(line || '')).toLowerCase();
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
  const raw = parsers.normalizeText(String(line)).trim();
  const low = raw.toLowerCase();
  // ถ้ามีคำนำหน้าชื่อชัดเจน หรือขึ้นต้นว่า ส่งต่อ/ผู้รับ + ชื่อคน ไม่ใช่บรรทัดสั่งของ
  if(/^(?:ส่งต่อ|ผู้รับ|ชื่อผู้รับ)?\s*(?:นาย|นางสาว|นาง|น\.ส\.|ด\.ช\.|ด\.ญ\.|คุณ|แม่|ยาย|ป้า|ลุง|น้า|อา|พี่|น้อง)\s*[ก-ฮ]/.test(raw)) return false;
  if(/^(?:ส่งต่อ|ผู้รับ|ชื่อผู้รับ)\s*[:：\-]?\s*[ก-ฮ]/.test(raw) && !hasAddressMarker(raw) && !/\d/.test(raw)) return false;
  // ถ้ามีรหัสสินค้า หรือจำนวนชุด/ตัว (เช่น "เอา 4 ชุด", "รับ 4 ตัว", "A01 B03") -> ไม่ใช่ชื่อคน!
  if(!hasAddressMarker(raw)){
    if(parsers.extractCodes(raw).length > 0) return true;
    if(parsers.extractQty(raw)) return true;
    if(parsers.isCOD(raw) || parsers.isTransfer(raw)) return true;
    if(/^(?:เอา|รับ|สั่ง|ขอ|เพิ่ม|เปลี่ยน|ลด|คละสี|สีอ่อน|สีเข้ม|ชุดนอน|ชุดเดรส|กระโจม|กะโจม|แขนระบาย|แขนสั้น|แขนกุด|มีแขน|ไม่มีแขน|แบบมีแขน|แบบไม่มีแขน|คอกลม|ส่งฟรี|รวม|ยอด|ราคา|ทั้งหมด|มีสี|มีของ)/.test(low)) return true;
    if(/(?:กี่บาท|เท่าไหร่|เท่าไร|ส่งฟรี|เก็บปลายทาง|ปลายทาง|โอนเงิน|โอนค่ะ|โอนคะ|โอนจ้า|โอนครับ|ไม่เอา|ไม่รับ)/.test(low)) return true;
  }
  return false;
}
function stripPostalFromLine(s){
  return parsers.stripPhonesFromText(s || '')
    .replace(/(?:^|\s)\(?\s*[1-9]\d,\d{3}\s*\)?(?=\s|$)/g, ' ')
    .replace(/(?:^|\s)\(?\s*[1-9]\d{4}\s*\)?(?=\s|$)/g, ' ');
}
function isNoMooLine(line){
  if(!line) return false;
  const s = parsers.normalizeText(String(line)).trim().toLowerCase();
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
      const mSingle = addrRaw.match(/^([^\d]{2,60}?)\s+((?:(?:สำนัก(?:ปลัด|งาน)?|โรงพยาบาล|รพ\.|โรงเรียน|รร\.|บริษัท|หจก\.?|วัด|อบต\.?|เทศบาล|คอนโด|หอพัก|อพาร์ท|แมนชั่น|แฟลต|ตลาด|ร้าน|ธนาคาร|โรงงาน|สถานี|มหาวิทยาลัย|มหาลัย|วิทยาลัย|ไปรษณีย์|ศาลากลาง|ที่ว่าการ|การไฟฟ้า|การประปา|บ้านเลขที่|เลขที่)\s*\S|\d{1,4}(?:\/\d{1,4})?(?=\s|$|ม\.?\d|หม[ูุ]|ต\.|ตำบล|อ\.|อำเภอ|จ\.|จังหวัด|ซ\.|ซอย|ถ\.|ถนน|บ\.|บ้าน|แขวง|เขต)|(?:ม\.|หมู่|ซ\.|ซอย|ถ\.|ถนน|ต\.|ตำบล|แขวง|อ\.|อำเภอ|เขต))[\s\S]*)$/);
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
  let pre = parsers.normalizeText(String(s));
  // ตัดข้อความชี้นิ้วทวนเบอร์โทรที่อาจหลุดติดมาจากแชทแอดมินออกเสมอ
  pre = pre.replace(/(?:👆+|รบกวน\s*ตรวจสอบเบอร์โทร)[\s\S]*$/g, ' ');
  pre = pre.replace(/เบอร์โทรถูกต้องนะจ้ะ[\s\S]*$/g, ' ');
  pre = pre.replace(/(?:^|[\sก-ฮะ-์.])[1-9]\d,\d{3}(?=\s|$)/g, ' ');
  pre = pre.replace(/order\s*no\.?\s*[:：]?\s*[A-Za-z0-9-]+/gi, ' ');
  pre = pre.replace(/จำนวนรวม\s*\d+/g, ' ');
  let x = pre.replace(/["'“”‘’`\\|<>*_\[\]{}(),]/g, ' ').replace(/\s+/g, ' ').trim();
  x = x.replace(/"/g, '');
  x = x.replace(/^(?:ชื่อผู้รับ|ผู้รับ|ส่งต่อ|ส่งถึง|ที่อยู่จัดส่ง|ที่อยู่ผู้รับ|ที่อยู่)\s*[:：\-]?\s*/g, '');
  // แปลงคำเต็ม หมู่ที่ / หมู่ / หมู (เฉพาะที่ตามด้วยตัวเลข เพื่อไม่กระทบคำว่า หมู่บ้าน) -> ม.
  x = x.replace(/\.?หม[ูุ][่้]?(?:ที่)?\s*(\d{1,2})(?!\d)/g, ' ม.$1');
  // แปลงคำเต็ม ตำบล / อำเภอ / จังหวัด -> ต. / อ. / จ. พร้อมเว้นวรรคด้านหน้า
  x = x.replace(/(?<!เทศบาล)(?<!ส่วน)\.?ตำบล\s*/g, ' ต.');
  x = x.replace(/(?<!เทศบาล)(?<!ที่ว่าการ)\.?อำเภอ\s*/g, ' อ.');
  x = x.replace(/(?<!เทศบาล)(?<!ศาลากลาง)\.?จังหวัด\s*/g, ' จ.');
  // เว้นวรรคหน้าคำว่า แขวง / เขต / กทม / กรุงเทพ เมื่อพิมพ์ติดกับคำก่อนหน้า
  x = x.replace(/(?<=\S)(แขวง|เขต|กทม\.?|กรุงเทพ(?:มหานคร)?)/g, ' $1');
  // เว้นวรรคหน้าตัวย่อ ม. บ. ต. อ. จ. ซ. ถ. แม้พิมพ์คั่นด้วยจุดติดกัน (เช่น 82หมู่8.บ.โคกน้อย.ต.น้ำโสม.อ.น้ำโสม.จ.อุดร)
  x = x.replace(/(?<!กท)(?<=\S)\.?ม\.\s*(?=\d)/g, ' ม.');
  // รองรับพิมพ์หมู่ตกจุดหรือติดบ้านเลขที่ เช่น "195ม 12", "195ม12", "82.ม.8", "ม12", "ม 12" (ไม่กระทบ กทม 10140)
  x = x.replace(/(?<=^|[\s0-9.])\.?ม\.?\s*(\d{1,2})(?!\d)/g, ' ม.$1');
  x = x.replace(/(?<=\S)\.?บ\.\s*(?=[ก-ฮเ-ไ])/g, ' บ.');
  x = x.replace(/(?<!อบ)(?<!รพ\.ส)(?<=\S)\.?ต\.\s*(?=[ก-ฮเ-ไ])/g, ' ต.');
  x = x.replace(/(?<=\S)\.?อ\.\s*(?=[ก-ฮเ-ไ])/g, ' อ.');
  x = x.replace(/(?<!อบ)(?<=\S)\.?จ\.\s*(?=[ก-ฮเ-ไ])/g, ' จ.');
  x = x.replace(/(?<=\S)\.?(ซ\.|ถ\.)\s*(?=[ก-ฮเ-ไ0-9])/g, ' $1');
  // ลบจุดเกินที่ติดหลังเลขหมู่เมื่อมีเว้นวรรคตามมา (เช่น "ม.8. บ.โคกน้อย" -> "ม.8 บ.โคกน้อย")
  x = x.replace(/(ม\.\d{1,2})\.(?=\s|$)/g, '$1');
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
  x = x.replace(/(ม\.\d{1,2})\s*ต\.?\s*(?=[ก-ฮเ-ไ])/g, '$1 ต.');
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
  // ลบคำว่า เก็บปลายทาง/ปลายทาง/ปท/โอนเงิน ที่ลูกค้าพิมพ์ต่อท้ายที่อยู่
  x = x.replace(/(?:^|\s)(?:เก็บ(?:เงิน)?(?:ปลายทาง|ปายทาง|ปลานทาง)|ปลายทาง|ปายทาง|cod|ปท\.?|โอน(?:เงิน)?(?:แล้ว|เเล้ว)?)(?:ค่ะ|คะ|ครับ|คับ|จ้า|จ้ะ|ค่า|นะ)?(?=\s|$)/gi, ' ');
  // ลบคำว่า โทร/เบอร์โทร ที่หลงเหลือหลังดึงเบอร์ออก และลบรหัสไปรษณีย์ 5 หลักที่ติดท้ายชื่อจังหวัดหรือ กทม. (เช่น จ.อุดรธานี41000)
  x = x.replace(/(?:^|\s)(?:เบอร์โทร(?:ศัพท์)?|เบอร์มือถือ|โทร(?:ศัพท์)?)\s*\.?\s*:?\s*(?=\s|$)/g, ' ');
  x = x.replace(/(?:^|\s|(?<=[ก-ฮะ-์.]))[1-9]\d{4}(?=\s|$)/g, '');
  x = x.replace(/\.\.+/g, '.');
  x = x.replace(/\s+\./g, '.');
  x = x.replace(/\s+/g, ' ').trim();
  return x;
}
function isAddressLandmarkNote(text){
  if(!text) return false;
  if(parsers.extractPhones(text).length > 0 || parsers.getPhoneLengthIssue(text) !== null) return false;
  if(parsers.extractCodes(text).length > 0 || parsers.extractQty(text)) return false;
  if(parsers.isCOD(text) || parsers.isTransfer(text)) return false;
  if(parsers.isNotHomeQuestion(text) || parsers.isTrackingQuestion(text) || parsers.isDeliveryDaysQuestion(text) || parsers.isShipDateQuestion(text) || parsers.isFabricQuestion(text) || parsers.isSizeQuestion(text) || parsers.isShopLocationQuestion(text)) return false;
  const s = parsers.normalizeText(text).trim().toLowerCase();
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
  let note = parsers.normalizeText(String(landmarkText || '')).replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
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
async function tryApplyMidOrderAddressOrNameFix(order, rawText){
  if(!order || !order.address || !rawText) return null;
  const cleanedIn = parsers.normalizeText(String(rawText)).replace(/\[สติกเกอร์ยืนยัน\]/g, '').trim();
  if(!cleanedIn) return null;
  if(parsers.extractPhones(cleanedIn).length > 0 || parsers.getPhoneLengthIssue(cleanedIn) !== null) return null;
  if(parsers.extractCodes(cleanedIn).length > 0 || parsers.extractQty(cleanedIn)) return null;
  if(parsers.isCOD(cleanedIn) || parsers.isTransfer(cleanedIn)) return null;
  if(isAddressLandmarkNote(cleanedIn)) return null;
  if(parsers.isCustomerDeclineOrder(cleanedIn) || parsers.isTrackingQuestion(cleanedIn) || parsers.isMissingItemComplaint(cleanedIn) || parsers.isWrongOrDefectComplaint(cleanedIn) || parsers.isNotFitReturnQuestion(cleanedIn) || parsers.isFabricQuestion(cleanedIn) || parsers.isSizeQuestion(cleanedIn) || parsers.isShopLocationQuestion(cleanedIn) || parsers.isDeliveryDaysQuestion(cleanedIn) || parsers.isShipDateQuestion(cleanedIn) || parsers.isNotHomeQuestion(cleanedIn)) return null;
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
    order.remote = parsers.isRemote(order.address);
    if(order.qty) order.total = parsers.calcOrderTotal(order).total;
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
  const s = parsers.normalizeText(text).trim().toLowerCase();
  if(/\d/.test(s)) return false;
  return ['ไม่มี','ไม่ทราบ','ไม่รู้','ไม่มีหมู่','ในเมือง','ตัวเมือง','เขตเทศบาล','เทศบาล'].some(function(w){ return s.includes(w); });
}
function isRemoteAccept(text){
  if(!text) return false;
  const s = parsers.normalizeText(text).trim().toLowerCase();
  if(s.includes('ไม่เป็นไร') || s.includes('ไม่เปนไร') || s.includes('ไม่มีปัญหา')) return true;
  if(s.includes('ไม่') || s.includes('ยกเลิก') || s.includes('ขอผ่าน') || s.includes('แพง')) return false;
  if(s.includes('เท่าไหร่') || s.includes('กี่บาท') || s.includes('ทำไม') || s.includes('ลดได้')) return false;
  if(parsers.isBareConfirm(text)) return true;
  const acceptWords = ['ได้','สะดวก','รับ','ส่งมาเลย','ส่งเลย','ส่งมาได้','ส่งได้','ส่งมา','จัดส่งเลย','จัดส่งมา','จัดมา','โอเค','ok','ตกลง','เอาเลย','เอาจ้ะ','เอาครับ','ยินดี','ยืนยัน','คอนเฟิร์ม'];
  return acceptWords.some(function(w){ return s.includes(w); });
}
function isRemoteObjection(text){
  if(!text) return false;
  const s = parsers.normalizeText(text).trim().toLowerCase();
  if(s.includes('ไม่สะดวก') || s.includes('ยกเลิก') || s.includes('ขอผ่าน') || s.includes('ไม่เอา') || s.includes('ไม่รับ') || s.includes('ไม่สั่ง')) return false;
  const words = ['อยู่ในเมือง','ในเมือง','ตัวเมือง','เจริญ','ถนน','ตัดผ่าน','ลาดยาง','ห่างไกล','ไม่ไกล','อยู่ไกล','ไกล','ใกล้','ไม่ห่าง','ทำไม','บวกเพิ่ม','บวกทำไม','+50','50','แพง','ไหนบอก','ไหนว่า','ส่งฟรี','ค่าส่ง','เสียเพิ่ม','คิดเพิ่ม','เก็บเพิ่ม','เพิ่มทำไม','ไม่ใช่','ไม่น่า','ปกติ','เคยสั่ง','ร้านอื่น','ไม่เคย','เซเว่น','ห้าง','เทศบาล','ตลาด','อำเภอ','หมู่บ้าน','บนฝั่ง','ไม่ใช่เกาะ','ขนส่ง','ลดได้','ลดหน่อย','งง','อ้าว','เอ้า'];
  return words.some(function(w){ return s.includes(w); });
}
function hasPlaceName(addr){
  if(!addr) return false;
  const s = parsers.normalizeText(addr);
  const places = ['โรงพยาบาล','รพ.','รพ ','โรงเรียน','รร.','รร ','บริษัท','บ.','หจก','วัด','อบต','เทศบาล','สำนักงาน','สนง','คอนโด','หอพัก','อพาร์ท','แมนชั่น','แฟลต','ตลาด','ร้าน','ธนาคาร','โรงงาน','สถานี','ปั๊ม','ห้าง','เซ็นทรัล','โลตัส','บิ๊กซี','แม็คโคร','เซเว่น','7-11','อนามัย','รพ.สต','มหาวิทยาลัย','มหาลัย','วิทยาลัย','ไปรษณีย์','ศาลากลาง','ที่ว่าการ','การไฟฟ้า','การประปา','ค่ายทหาร','กรม','กระทรวง'];
  return places.some(function(p){ return s.includes(p); });
}
function checkAddressMissingFallback(address, opts){
  const s = parsers.normalizeText(address || '');
  const isBkk = s.includes('กทม') || s.includes('กรุงเทพ') || s.includes('แขวง') || s.includes('เขต');
  const isMueang = !isBkk && (s.includes('อ.เมือง') || s.includes('อำเภอเมือง') || /อ\s+เมือง/.test(s));
  const missing = [];
  const hasHouse = /\d+\/\d+/.test(s) || /(?:^|\s)(?:บ้านเลขที่|เลขที่)?\s*\d{1,4}(?=[\s.]|ม\.|หม[ูุ]|$)/.test(s) || hasPlaceName(s);
  if(!hasHouse) missing.push('บ้านเลขที่');
  if(!isBkk && !isMueang && !(opts && opts.noMoo)){
    const hasMoo = /(?:^|[\s0-9.])ม\.?\s*\d{1,2}(?!\d)|หม[ูุ][่้]?(?:ที่)?\s*\d{1,2}(?!\d)/.test(s);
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
  const addr = parsers.normalizeText(address || '').trim();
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
  const knownMoo = /(?:^|[\s0-9.])ม\.?\s*\d{1,2}(?!\d)|หม[ูุ][่้]?(?:ที่)?\s*\d{1,2}(?!\d)/.test(s);
  const knownHouseOrPlace = /\d+\/\d+/.test(s) || /(?:^|\s)(?:บ้านเลขที่|เลขที่)?\s*\d{1,4}(?=[\s.]|ม\.|หม[ูุ]|$)/.test(s) || hasPlaceName(s);
  if(cfg.GEMINI_API_KEY){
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
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': cfg.GEMINI_API_KEY },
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
  const rawNorm = parsers.normalizeText(userText || '').trim();
  const baseAddr = stripNameFromAddress(orderName || '', currentAddr || '');
  if(!rawNorm) return baseAddr;
  // หากลูกค้าส่งที่อยู่แบบเต็มมาซ้ำในขั้นรอส่วนที่ขาด -> แยกชื่อออกแล้วแทนที่ที่อยู่ใหม่ ไม่จับบ้านเลขที่เป็นหมู่และไม่เอาชื่อไปปน!
  const looksFullReAddr = /(?:อ\.|อำเภอ|เขต).*(?:จ\.|จังหวัด|กทม|กรุงเทพ)/.test(rawNorm) || (/(?:ถนน|ถ\.|ซอย|ซ\.|ต\.|ตำบล)/.test(rawNorm) && /(?:อ\.|อำเภอ|จ\.|จังหวัด)/.test(rawNorm));
  if(looksFullReAddr){
    const parsedRe = extractNameAndAddress(rawNorm, orderName || '');
    if(parsedRe.address) return stripNameFromAddress(parsedRe.name || orderName || '', parsedRe.address);
  }
  let val = cleanAddress(parsers.stripPhonesFromText(rawNorm).replace(/(?:^|\s)\(?\s*[1-9]\d{4}\s*\)?(?=\s|$)/g, ' '));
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
      const mExpMoo = val.match(/(?:หม[ูุ][่้]?(?:ที่)?|ม\.)\s*(\d{1,2})(?!\d)/);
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
  if(!cfg.GEMINI_API_KEY) return baseAddr;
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
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': cfg.GEMINI_API_KEY },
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
  await resolveOrderCustomerName(senderId, order, order.pageId || rt.LAST_PAGE_ID, userText);
  if(!cleanName(order.name) && (order.nameAskedCount || 0) < 2){
    order.nameAskedCount = (order.nameAskedCount || 0) + 1;
    order.stage = 'await_address';
    const replyAskName = 'ขอชื่อด้วยจ้า😘';
    history.push({ role: 'user', text: userText }, { role: 'model', text: '[ได้เบอร์และที่อยู่แล้ว ขาดชื่อ -> ถามชื่อ] ' + replyAskName });
    await stateMod.saveState(senderId, state);
    return await fbMod.sendText(senderId, replyAskName);
  }
  const missingCodesCnt = parsers.getMissingCodesCount(order);
  if(missingCodesCnt > 0){
    order.awaitingMissingCodes = true;
    order.stage = 'await_missing_codes';
    const haveCnt = order.qty - missingCodesCnt;
    const replyMissCode = 'คุณพี่รับ ' + order.qty + ' ชุด ตอนนี้มีรหัส ' + (order.codes || []).join(' + ') + ' แล้ว ' + haveCnt + ' ชุด อีก ' + missingCodesCnt + ' ชุดรับรหัสไหน หรือให้ทางร้านคละสีสวยๆ ให้ดีจ้ะ😘';
    history.push({ role: 'user', text: userText }, { role: 'model', text: '[รหัสไม่ครบตามจำนวนชุด -> ถามรหัสที่เหลือ] ' + replyMissCode });
    await stateMod.saveState(senderId, state);
    return await fbMod.sendText(senderId, replyMissCode);
  }
  const addrCheck = await checkAddressMissing(order.address, { noMoo: !!order.noMoo });
  if(addrCheck && addrCheck.missing && addrCheck.missing.length > 0 && (order.addrAskCount || 0) < 3){
    order.missingAddrFields = addrCheck.missing;
    order.addrAskCount = (order.addrAskCount || 0) + 1;
    order.stage = 'await_address_detail';
    const replyMiss = formatMissingAddressReply(addrCheck.missing);
    history.push({ role: 'user', text: userText }, { role: 'model', text: '[ที่อยู่ไม่ครบ ขาด ' + addrCheck.missing.join(',') + '] ' + replyMiss });
    await stateMod.saveState(senderId, state);
    return await fbMod.sendText(senderId, replyMiss);
  }
  order.missingAddrFields = [];
  order.addrAskCount = 0;
  order.address = await correctThaiAddressSpelling(order.address);
  order.addressSpellChecked = true;
  const remote = parsers.isRemote(order.address || userText);
  order.remote = remote;
  const calcBase = parsers.calcOrderTotal(order, false);
  if(remote){
    const baseTotal = order.qty ? calcBase.total : (order.total || parsers.calcTotal(4, false).total);
    const newTotal = baseTotal + 50;
    order.total = newTotal;
    if(!order.remoteImagesSent){
      await fbMod.sendRemoteAreaImages(senderId);
      await rt.sleep(500);
      order.remoteImagesSent = true;
    }
    if(order.payment === 'transfer' && order.slipVerified){
      const replyRemPaid = 'ขออภัยค่า อำเภอ ที่คุณพี่อยู่เป็นพื้นที่ห่างไกล จะ+50.-\n\n' + baseTotal + '+50=' + newTotal + '.-ค่า\nรบกวนโอนเพิ่มค่าพื้นที่ห่างไกล 50.- แล้วส่งสลิปมานะจ้ะ🥹🥹';
      order.stage = 'await_transfer_slip';
      order.slipVerified = false;
      history.push({ role: 'user', text: userText }, { role: 'model', text: '[ส่งรูปพื้นที่ห่างไกล] ' + replyRemPaid });
      await stateMod.saveState(senderId, state);
      return await fbMod.sendText(senderId, replyRemPaid);
    }
    const reply = 'ขออภัยค่า อำเภอ ที่คุณพี่อยู่เป็นพื้นที่ห่างไกล จะ+50.-\n\n' + baseTotal + '+50=' + newTotal + '.-ค่า\nคุณพี่สะดวกไหมจ้ะ🥹🥹';
    order.stage = 'await_payment';
    history.push({ role: 'user', text: userText }, { role: 'model', text: '[ส่งรูปพื้นที่ห่างไกล] ' + reply });
    await stateMod.saveState(senderId, state);
    return await fbMod.sendText(senderId, reply);
  }
  // กรณีข้อ 98: ลูกค้าโอนเงินและตรวจสลิปผ่านแล้วก่อนส่งที่อยู่ -> ถ้าเป็นที่อยู่เก่าข้ามเช็คเบอร์โทรแล้วสรุปงานทันที!
  if(order.payment === 'transfer' && order.slipVerified){
    order.total = calcBase.total;
    if(order.usingOldAddress){
      await stateMod.finalizeCompletedOrder(senderId, state, userText, order.pageId || rt.LAST_PAGE_ID, order.isLineUpdate ? { force: true, prefix: order.isLineUpdate } : null);
      order.isLineUpdate = '';
      await stateMod.saveState(senderId, state);
      return;
    }
    order.stage = 'await_phone_confirm';
    const verifyParts = parsers.buildPhoneConfirmBubbles(order.phone);
    history.push({ role: 'user', text: userText }, { role: 'model', text: '[โอนแล้ว+ได้ชื่อที่อยู่ครบ -> ส่งเช็คเบอร์ ' + order.phone + '] ' + verifyParts.join(' / ') });
    await stateMod.saveState(senderId, state);
    return await sendPhoneConfirmSequence(senderId, order.phone);
  }
  // กรณีลูกค้าระบุ "ปลายทาง" ไว้ตั้งแต่ตอนสั่ง (และไม่ใช่พื้นที่ห่างไกล) -> ถ้าเป็นที่อยู่เก่าข้ามเช็คเบอร์โทรแล้วสรุปงานทันที!
  if(order.payment === 'cod'){
    order.total = calcBase.total;
    if(order.usingOldAddress){
      await fbMod.sendText(senderId, 'ได้จ้า เก็บปลายทางต้องติดต่อได้นะจ้ะ😘');
      await rt.sleep(450);
      await stateMod.finalizeCompletedOrder(senderId, state, userText, order.pageId || rt.LAST_PAGE_ID, order.isLineUpdate ? { force: true, prefix: order.isLineUpdate } : null);
      order.isLineUpdate = '';
      await stateMod.saveState(senderId, state);
      return;
    }
    order.stage = 'await_phone_confirm';
    await fbMod.sendText(senderId, 'ได้จ้า เก็บปลายทางต้องติดต่อได้นะจ้ะ😘');
    await rt.sleep(400);
    const verifyPartsCod = parsers.buildPhoneConfirmBubbles(order.phone);
    history.push({ role: 'user', text: userText }, { role: 'model', text: '[แจ้งปลายทางไว้แล้ว+ได้ชื่อที่อยู่ครบ -> ส่งเช็คเบอร์ ' + order.phone + '] ' + verifyPartsCod.join(' / ') });
    await stateMod.saveState(senderId, state);
    return await sendPhoneConfirmSequence(senderId, order.phone);
  }
  const reply = 'คุณพี่สะดวกปลายทางหรือโอนดีจ้ะ😘';
  order.stage = 'await_payment';
  history.push({ role: 'user', text: userText }, { role: 'model', text: reply });
  await stateMod.saveState(senderId, state);
  return await fbMod.sendText(senderId, reply);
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
  if(!addrBlock) return [cfg.ADDRESS_IMAGE_REASK_REPLY];
  const q = (order && order.addressConfirmPrompt) ? order.addressConfirmPrompt : (order && order.usingOldAddress ? cfg.OLD_ADDRESS_CONFIRM_Q : cfg.ADDRESS_IMAGE_CONFIRM_Q);
  return [addrBlock, q];
}
async function sendPhoneConfirmSequence(senderId, phone){
  const parts = parsers.buildPhoneConfirmBubbles(phone);
  for(let i = 0; i < parts.length; i++){
    await fbMod.sendText(senderId, parts[i]);
    if(i < parts.length - 1) await rt.sleep(400);
  }
  return parts;
}
async function sendAddressConfirmSequence(senderId, order){
  const parts = buildAddressConfirmBubbles(order);
  for(let i = 0; i < parts.length; i++){
    await fbMod.sendText(senderId, parts[i]);
    if(i < parts.length - 1) await rt.sleep(450);
  }
  return parts;
}
function isAddressConfirmWrongOnly(text){
  if(!text) return false;
  if(parsers.extractPhones(text).length > 0 || parsers.getPhoneLengthIssue(text) !== null) return false;
  const s = parsers.normalizeText(text).trim().toLowerCase();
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
  const raw = parsers.normalizeText(userText || '').trim();
  const phones = parsers.extractPhones(raw);

  // Fast path 1: แก้เฉพาะเบอร์โทร (ไม่มีเครื่องหมายที่อยู่ และตัดเบอร์+คำว่าผิด/แก้แล้วไม่เหลือชื่อ/ที่อยู่)
  if(phones.length > 0 && !hasAddressMarker(raw)){
    let noPhone = parsers.stripPhonesFromText(raw).toLowerCase();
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
  if(cfg.GEMINI_API_KEY){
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
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': cfg.GEMINI_API_KEY },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0, maxOutputTokens: 250 } })
      });
      const data = await res.json();
      const txt = data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts && data.candidates[0].content.parts[0] ? data.candidates[0].content.parts[0].text : '';
      const jm = txt.match(/\{[\s\S]*\}/);
      if(jm){
        const parsed = JSON.parse(jm[0]);
        const mergedName = cleanName(parsed.name || '') || oldName;
        const pFromAi = parsers.extractPhones(String(parsed.phone || ''));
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
  const cleanedRaw = parsers.stripPhonesFromText(raw).trim();
  if(!hasAddressMarker(cleanedRaw) && !/\d/.test(cleanedRaw)){
    const cleanedCandName = cleanName(cleanedRaw.replace(/^(?:ผิด|ไม่ถูก|แก้|แก้ไข|เปลี่ยน|แก้เป็น|เปลี่ยนเป็น|ชื่อผิด|ชื่อ)\s*/g, '').replace(/\s*(?:ค่ะ|คะ|ครับ|จ้า|จ้ะ|นะ|ค่า)$/g, ''));
    if(cleanedCandName.length >= 2){
      return { name: cleanedCandName, phone: newPhone, phone2: newPhone2, address: oldAddr };
    }
  }
  return { name: oldName, phone: newPhone, phone2: newPhone2, address: cleanAddress(oldAddr + ' ' + cleanedRaw) };
}
function extractOrderFromAdminSummary(text){
  if(!text) return null;
  const raw = parsers.normalizeText(String(text)).trim();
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
    if(ln.includes('ตรวจสอบเบอร์โทร') || ln.includes('เบอร์โทรถูกต้อง') || /^👆/.test(ln)) break;
    if(/^\*/.test(ln)){
      inStar = true;
      starLines.push(ln.replace(/^\*+\s*/, ''));
    } else if(inStar){
      starLines.push(ln);
    }
  }
  const itemText = starLines.join(' ').trim() || raw;
  const codes = parsers.extractCodes(itemText, { keepDuplicates: true });
  const kInfo = parsers.extractKrajomOrder(itemText);
  const mQty = itemText.match(/รวม(?:ทั้งหมด|ทั้งสิ้น)?\s*(\d+)\s*(?:ชุด|ตัว)/);
  let qty = mQty ? parseInt(mQty[1], 10) : 0;
  let kQty = (kInfo.mentioned && !kInfo.remove && kInfo.qty > 0) ? kInfo.qty : 0;

  // แกะส่วนสินค้าย่อยที่แอดมินคั่นด้วย + (เช่น "ชุดนอนแขนระบาย A93 A97 A77 =3 + เดรสคอกลม สีชมพู =1")
  const itemBodyOnly = itemText.replace(/รวม(?:ทั้งหมด|ทั้งสิ้น)?\s*\d+\s*(?:ชุด|ตัว)[\s\S]*$/g, '').trim();
  const colors = [];
  const dressColors = [];
  let ruffleQty = 0;
  let dressQty = 0;
  const plusSegs = itemBodyOnly.split(/\s*\+\s*/).map(function(sg){ return sg.trim(); }).filter(Boolean);
  for(const seg of plusSegs){
    const segCodes = parsers.extractCodes(seg, { keepDuplicates: true });
    if(segCodes.length > 0) continue;
    const segLow = seg.toLowerCase();
    const isSegKrajom = segLow.includes('กระโจม') || segLow.includes('กะโจม');
    const isSegDress = parsers.isSleevedDressStyle(seg);
    const isSegRuffle = parsers.isSleevelessOrRuffleStyle(seg);
    const mSegEq = seg.match(/=\s*(\d{1,2})\b/);
    const segQtyVal = mSegEq ? parseInt(mSegEq[1], 10) : (parsers.extractQty(seg) || 0);
    if(isSegKrajom && !isSegDress && !isSegRuffle){
      if(segQtyVal > 0 && kQty === 0) kQty = segQtyVal;
      continue;
    }
    const segColors = parsers.extractColors(seg);
    if(segColors.length > 0){
      if(isSegDress){
        for(const sc of segColors) dressColors.push(sc);
      } else {
        for(const sc of segColors) colors.push(sc);
      }
    } else if(segQtyVal > 0){
      if(isSegDress) dressQty += segQtyVal;
      else if(isSegRuffle) ruffleQty += segQtyVal;
    }
  }

  if(!qty) qty = codes.length + colors.length + dressColors.length + ruffleQty + dressQty + kQty;

  let total = 0;
  const mCod = raw.match(/\bcod\s*(\d{2,5})(?!\d)/i);
  if(mCod) total = parseInt(mCod[1], 10);
  if(!total){
    const mEqTotal = itemText.match(/รวม(?:ทั้งหมด|ทั้งสิ้น)?\s*\d+\s*(?:ชุด|ตัว)\s*=\s*(\d{2,5})(?!\d)/);
    if(mEqTotal) total = parseInt(mEqTotal[1], 10);
  }
  if(!total){
    const mDash = itemText.match(/(\d{2,5})\s*\.-/);
    if(mDash) total = parseInt(mDash[1], 10);
  }
  if(!total){
    const mEqBig = itemText.match(/=\s*(\d{3,5})(?!\d)/);
    if(mEqBig) total = parseInt(mEqBig[1], 10);
  }

  let payment = '';
  const lowItem = itemText.toLowerCase();
  if((lowItem.includes('โอนแล้ว') || lowItem.includes('โอนเเล้ว')) && !mCod && !lowItem.includes('ปท')){
    payment = 'transfer';
  } else if(mCod || lowItem.includes('ปท') || lowItem.includes('ปลายทาง')){
    payment = 'cod';
  }

  let preferredType = '';
  if(parsers.isSleevedDressStyle(itemText) && !codes.length && !dressColors.length) preferredType = 'ชุดเดรสคอกลมมีแขน';
  else if(parsers.isSleevelessOrRuffleStyle(itemText) && !codes.length && !colors.length) preferredType = 'ชุดนอนแขนระบาย';

  const addrInfo = extractAddressFromAdminPaste(raw);
  const phones = parsers.extractPhones(raw);
  return {
    codes: codes,
    colors: colors,
    dressColors: dressColors,
    ruffleQty: ruffleQty,
    dressQty: dressQty,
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
    order.address = cleanAddress(sumObj.address);
    order.addressSpellChecked = false;
    order.remote = parsers.isRemote(order.address);
  }
  if(sumObj.codes && sumObj.codes.length){
    order.codes = sumObj.codes.slice();
  }
  order.colors = Array.isArray(sumObj.colors) ? sumObj.colors.slice() : [];
  order.dressColors = Array.isArray(sumObj.dressColors) ? sumObj.dressColors.slice() : [];
  order.ruffleQty = Number(sumObj.ruffleQty || 0);
  order.dressQty = Number(sumObj.dressQty || 0);
  if(sumObj.krajomQty > 0){
    order.krajomQty = sumObj.krajomQty;
    if(!order.krajomNote) order.krajomNote = 'คละสีสวยๆ';
  } else {
    order.krajomQty = 0;
  }
  if(sumObj.preferredType) order.preferredType = sumObj.preferredType;
  if(sumObj.itemText) parsers.applyColorNotesToOrder(order, sumObj.itemText);
  if(sumObj.qty > 0) order.qty = sumObj.qty;
  if(sumObj.total > 0) order.total = sumObj.total;
  if(sumObj.payment) order.payment = sumObj.payment;
  if(sumObj.payment === 'transfer') order.slipVerified = true;
  return !!(order.qty > 0 || (order.codes && order.codes.length));
}
function extractAddressFromAdminPaste(text){
  if(!text) return null;
  const raw = parsers.normalizeText(String(text)).trim();
  if(!raw || raw.includes('ประชาอุทิศ 79') || raw.includes('020475444160')) return null;
  // หยุดอ่านทันทีเมื่อเจอบล็อกรายการสินค้า (***), คำว่า End, หรือข้อความชี้นิ้วเช็คเบอร์โทร (กันข้อความด้านล่างไหลมาปนที่อยู่!)
  const headLines = [];
  for(const rawLn of raw.split('\n')){
    const ln = rawLn.trim();
    if(!ln) continue;
    if(/^\*/.test(ln) || /^end$/i.test(ln) || /^👆/.test(ln) || ln.includes('ตรวจสอบเบอร์โทร') || ln.includes('เบอร์โทรถูกต้อง')) break;
    if(/^cod(?:[ \t]*\d+)?$/i.test(ln)) continue;
    if(/^\.$/.test(ln)) continue;
    if(parsers.isAdminAskSameAddress(ln)) continue;
    headLines.push(ln);
  }
  if(!headLines.length) return null;
  const headText = headLines.join('\n');
  const phones = parsers.extractPhones(headText);
  if(!hasAddressMarker(headText) || (phones.length === 0 && headLines.length < 3)) return null;
  const parsed = extractNameAndAddress(headText, '');
  if(!parsed || !parsed.address) return null;
  return {
    name: parsed.name || '',
    phone: phones[0] || '',
    phone2: phones[1] || '',
    address: parsed.address
  };
}

function extractOldAddressFromMessages(messages, senderId, pageId){
  if(!Array.isArray(messages) || !messages.length) return null;
  const sid = String(senderId || '');

  // รอบที่ 1 (แม่นยำสุด): หาใบสรุปงานเก่า (*** ... End หรือ Cod ... + ที่อยู่ + เบอร์โทร)
  for(const m of messages){
    const txt = (m && m.text) ? String(m.text).trim() : '';
    if(!txt || txt.includes('ประชาอุทิศ 79') || txt.includes('020475444160')) continue;
    const looksSummary = txt.includes('***') || /(?:^|\n)\s*end\s*(?:$|\n)/i.test(txt) || /\bcod\s*\d{2,5}\b/i.test(txt);
    if(!looksSummary) continue;
    const parsed = extractAddressFromAdminPaste(txt);
    if(parsed && parsed.address && parsed.phone && parsed.address.length >= 10){
      let p2 = parsed.phone2 || '';
      if(!p2){
        const mBk = parsers.normalizeText(txt).match(/เบอร์(?:โทร)?สำรอง\s*(0\d{2}[-\s]?\d{3}[-\s]?\d{4})/);
        if(mBk){
          const bkDigits = mBk[1].replace(/[-\s]/g, '');
          if(bkDigits.length === 10 && bkDigits !== parsed.phone) p2 = bkDigits;
        }
      }
      return { name: parsed.name || '', phone: parsed.phone, phone2: p2, address: cleanAddress(parsed.address), source: 'fb_summary' };
    }
  }

  // รอบที่ 2: หาข้อความเก่าที่ลูกค้าพิมพ์ที่อยู่พร้อมเบอร์โทรในข้อความเดียว
  for(const m of messages){
    const txt = (m && m.text) ? String(m.text).trim() : '';
    if(!txt || txt.includes('ประชาอุทิศ 79') || txt.includes('020475444160')) continue;
    if(sid && m.fromId && m.fromId !== sid) continue;
    const phones = parsers.extractPhones(txt);
    if(!phones.length || !hasAddressMarker(txt)) continue;
    const parsed = extractNameAndAddress(txt, '');
    if(parsed && parsed.address && parsed.address.length >= 10){
      return { name: parsed.name || '', phone: phones[0], phone2: phones[1] || '', address: cleanAddress(parsed.address), source: 'fb_user_msg' };
    }
  }

  // รอบที่ 3: กรณีลูกค้าเคยพิมพ์ที่อยู่กับเบอร์โทรแยก 2 ข้อความติดกัน (ภายใน 15 นาที)
  const userMsgs = messages.filter(function(m){
    if(!m || !m.text) return false;
    if(m.text.includes('ประชาอุทิศ 79') || m.text.includes('020475444160')) return false;
    return !sid || !m.fromId || m.fromId === sid;
  });
  for(let i = 0; i < userMsgs.length; i++){
    const cur = userMsgs[i];
    if(!hasAddressMarker(cur.text) || parsers.extractPhones(cur.text).length > 0) continue;
    const parsedCur = extractNameAndAddress(cur.text, '');
    if(!parsedCur || !parsedCur.address || parsedCur.address.length < 10) continue;
    const curTs = cur.createdTime ? Date.parse(cur.createdTime) : 0;
    const neighbors = [userMsgs[i - 1], userMsgs[i + 1]].filter(Boolean);
    for(const nb of neighbors){
      const nbPhones = parsers.extractPhones(nb.text);
      if(!nbPhones.length) continue;
      const nbTs = nb.createdTime ? Date.parse(nb.createdTime) : 0;
      if(curTs && nbTs && Math.abs(curTs - nbTs) > 15 * 60 * 1000) continue;
      return { name: parsedCur.name || '', phone: nbPhones[0], phone2: nbPhones[1] || '', address: cleanAddress(parsedCur.address), source: 'fb_user_split' };
    }
  }

  return null;
}

async function lookupOldAddressForCustomer(senderId, order, pageId, opts){
  const sid = String(senderId || '').trim();
  if(!sid || !order) return null;
  const pid = pageId || order.pageId || rt.LAST_PAGE_ID;
  const forceFb = !!(opts && opts.forceFbCheck);

  let found = null;

  // ชั้นที่ 0: เช็คที่อยู่ที่เก็บสำรองไว้จากออเดอร์ก่อนหน้าในความจำปัจจุบัน (ฟรี 0 คำสั่ง Redis)
  if(order.savedOldAddr && order.savedOldAddr.address && order.savedOldAddr.phone){
    found = Object.assign({ source: 'order_saved' }, order.savedOldAddr);
  } else if(order.addressFromPrevOrder && order.address && order.phone){
    found = { name: order.name || '', phone: order.phone, phone2: order.phone2 || '', address: order.address, source: 'order_prev' };
  }

  // ชั้นที่ 1: เช็คโปรไฟล์ลูกค้าใน Upstash Redis (track:<senderId> เก็บนาน 365 วัน!)
  if(!found){
    const tp = await stateMod.getTrackingProfile(sid);
    if(tp && tp.address && tp.phone){
      found = { name: tp.name || '', phone: tp.phone, phone2: tp.phone2 || '', address: cleanAddress(tp.address), source: 'redis_track' };
    }
  }

  // ชั้นที่ 2: ดึงประวัติแชทเก่าจาก Facebook Inbox (ย้อนหลังไม่จำกัดวัน สูงสุด 100 ข้อความล่าสุด)
  if(!found && (forceFb || !order.fbHistoryChecked)){
    order.fbHistoryChecked = true;
    const fbMsgs = await fbMod.fetchRecentConversationMessages(sid, pid, {
      limit: 50,
      maxPages: 2,
      finder: function(batch){ return !!extractOldAddressFromMessages(batch, sid, pid); }
    });
    if(fbMsgs && fbMsgs.length){
      found = extractOldAddressFromMessages(fbMsgs, sid, pid);
    }
  }

  if(!found || !found.address || !found.phone) return null;

  // ทำความสะอาดที่อยู่ + เติมชื่อ/เว้นวรรคชื่อให้เรียบร้อย
  const cleanAddr = cleanAddress(found.address);
  let cleanCustName = cleanName(found.name || '');
  if(!cleanCustName){
    const fbName = order.fbName || await fbMod.getFacebookUserName(sid, order, pid);
    if(fbName) cleanCustName = cleanName(fbName);
  }
  const tmpOrder = { name: cleanCustName, fbName: order.fbName || '', pageId: pid };
  if(tmpOrder.name){
    await ensureThaiNameSpacing(sid, tmpOrder, pid);
    cleanCustName = tmpOrder.name;
    if(tmpOrder.fbName && !order.fbName) order.fbName = tmpOrder.fbName;
  }

  const result = {
    name: cleanCustName,
    phone: found.phone,
    phone2: found.phone2 || '',
    address: stripNameFromAddress(cleanCustName, cleanAddr),
    source: found.source
  };
  if(!result.address || !result.phone) return null;

  // บันทึกลง track:<senderId> (365 วัน) เพื่อรอบหน้าดึงไวทันทีไม่ต้องยิง FB ซ้ำ
  await stateMod.saveTrackingProfile(sid, {
    name: result.name,
    phone: result.phone,
    phone2: result.phone2,
    address: result.address
  });
  console.log('[OLD-ADDR-FOUND] source=' + result.source + ' sender=' + sid + ' name=' + (result.name || '-') + ' phone=' + result.phone);
  return result;
}

Object.assign(exports, {
  hasAddressMarker,
  extractOldAddressFromMessages,
  lookupOldAddressForCustomer,
  isUseFacebookNamePhrase,
  hasUseFacebookNameRequest,
  splitThaiNamePrefix,
  matchSpacedNameFromFbName,
  ensureThaiNameSpacing,
  resolveOrderCustomerName,
  cleanName,
  isFillerLine,
  isNonNameOrderLine,
  stripPostalFromLine,
  isNoMooLine,
  escapeRegExpStr,
  stripNameFromAddress,
  extractNameAndAddress,
  cleanAddress,
  isAddressLandmarkNote,
  appendLandmarkToAddress,
  tryApplyMidOrderAddressOrNameFix,
  isNoMooReply,
  isRemoteAccept,
  isRemoteObjection,
  hasPlaceName,
  checkAddressMissingFallback,
  checkAddressMissing,
  formatMissingAddressReply,
  mergeAddressDetail,
  fixCommonThaiAddressTyposJS,
  correctThaiAddressSpelling,
  proceedAfterAddress,
  buildAddressSummaryText,
  buildAddressConfirmBubbles,
  sendPhoneConfirmSequence,
  sendAddressConfirmSequence,
  isAddressConfirmWrongOnly,
  isFullTypedAddress,
  mergeAddressCorrection,
  extractOrderFromAdminSummary,
  applyAdminSummaryToOrder,
  extractAddressFromAdminPaste
});
