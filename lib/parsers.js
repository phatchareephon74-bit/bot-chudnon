'use strict';

const cfg = require('./config');
const addrMod = require('./address');

const thaiNumMap = {'\u0E50':'0','\u0E51':'1','\u0E52':'2','\u0E53':'3','\u0E54':'4','\u0E55':'5','\u0E56':'6','\u0E57':'7','\u0E58':'8','\u0E59':'9'};
function normalizeText(t){
  let s = String(t || '');
  for(const k in thaiNumMap){ s = s.split(k).join(thaiNumMap[k]); }
  // ลบอักขระล่องหน (Zero-width) และจัดลำดับวรรณยุกต์ที่พิมพ์นำหน้าสระบน/ล่างบนมือถือ (เช่น หมู่ -> หมู่, ท่ี -> ที่)
  s = s.replace(/[\u200B-\u200D\uFEFF]/g, '');
  s = s.replace(/([\u0E48-\u0E4B])([\u0E31\u0E34-\u0E3A])/g, '$2$1');
  s = s.replace(/([\u0E48-\u0E4B])\u0E4D\u0E32/g, '\u0E4D$1\u0E32');
  return s;
}
const PHONE_EXTRACT_RE = /(?:^|[^0-9])(0[2-9]\d{8}|0[2-9]\d[-.\s\u2013\u2014]\d{3}[-.\s\u2013\u2014]\d{2}[-.\s\u2013\u2014]\d{2}|0[2-9]\d[-.\s\u2013\u2014]?\d{3}[-.\s\u2013\u2014]?\d{4}|0[2-9][-.\s\u2013\u2014]\d{4}[-.\s\u2013\u2014]\d{4}|0[2-9]\d{2}[-.\s\u2013\u2014]\d{3}[-.\s\u2013\u2014]\d{3}|0[2-9]\d[-.\s\u2013\u2014]\d{4}[-.\s\u2013\u2014]\d{3}|0[2-9]\d{2}[-.\s\u2013\u2014]\d{6})(?=$|[^0-9])/g;
function normalizePhoneText(text){
  return normalizeText(text || '')
    .replace(/020475444160/g, ' ')
    .replace(/\+66[-.\s\u2013\u2014]?(?=[2-9])/g, '0');
}
function stripPhonesFromText(text){
  const s = normalizePhoneText(text);
  return s.replace(PHONE_EXTRACT_RE, function(full, grp){
    return full.slice(0, full.length - grp.length) + ' ';
  });
}
function extractPhones(text){
  const s = normalizePhoneText(text);
  const re = new RegExp(PHONE_EXTRACT_RE.source, 'g');
  const out = [];
  let m;
  while((m = re.exec(s)) !== null){
    const c = m[1].replace(/[^0-9]/g, '');
    if(c.length === 10 && !out.includes(c)) out.push(c);
  }
  return out;
}
function getPhoneLengthIssue(text){
  if(!text) return null;
  const s = normalizePhoneText(text);
  const withoutValid = stripPhonesFromText(s);
  const matches = withoutValid.match(/(?:^|[^0-9\/])(0[2-9](?:[-.\s\u2013\u2014]?\d){4,13})(?=$|[^0-9\/])/g) || [];
  for(const raw of matches){
    const digits = raw.replace(/[^0-9]/g, '');
    if(digits.length > 10 && digits.length <= 14) return 'long';
    if(digits.length >= 6 && digits.length < 10) return 'short';
  }
  const digitsOnlyStr = s.replace(/เบอร์โทร|เบอร์มือถือ|เบอร์|โทร|ค่ะ|ครับ|จ้า|จ้ะ|นะ|คะ/g, '').trim();
  if(/^[\d\-\s]+$/.test(digitsOnlyStr)){
    const digits = digitsOnlyStr.replace(/[^0-9]/g, '');
    if(digits.length > 10) return 'long';
    if(digits.length >= 6 && digits.length < 10) return 'short';
  }
  return null;
}
function phoneErrorReply(issue){
  if(issue === 'long') return 'เบอร์โทรเกินจ้าคุณพี่ ขออีกรอบค่า🙏';
  return 'เบอร์โทรไม่ครบจ้าคุณพี่ ขออีกรอบค่า🙏';
}
function hasIncompletePhone(text){
  return getPhoneLengthIssue(text) === 'short';
}
function isIncompleteDigitsOnly(text){
  if(!text) return false;
  const s = normalizeText(text).replace(/เบอร์โทร|เบอร์มือถือ|เบอร์|โทร|ค่ะ|ครับ|จ้า|จ้ะ|นะ|คะ/g, '').trim();
  if(!/^[\d\-\s]+$/.test(s)) return false;
  const digits = s.replace(/[^0-9]/g, '');
  return digits.length >= 6 && digits.length !== 10;
}
function formatPhone(phone){
  if(!phone) return '08x-xxx-xxxx';
  const c = String(phone).replace(/[^0-9]/g,'');
  if(c.length !== 10) return c;
  return c.slice(0,3) + '-' + c.slice(3,6) + '-' + c.slice(6,10);
}
function mapCodeLetter(raw){
  if(!raw) return '';
  const up = String(raw).trim().toUpperCase();
  if(up === 'A' || up === '\u0E40\u0E2D') return 'A';
  if(up === 'B' || up === '\u0E1A\u0E35') return 'B';
  if(up === 'D' || up === '\u0E14\u0E35' || up === '\u0E14' || up === '\u0E04\u0E2D' || up === '\u0E04' || up === '\u0E15') return 'ด';
  return up;
}
function stripNonCodeNoise(text){
  let s = stripPhonesFromText(text || '');
  // ลบเบอร์โทร 10 หลัก, รหัสไปรษณีย์, ราคา/จำนวนที่ไม่ได้เป็นรหัส, ไซส์/อก/น้ำหนัก
  s = s.replace(/(?:รหัสละ|อย่างละ|ลายละ|แบบละ)\s*\d+\s*(?:ตัว|ต้ว|ตั้ว|ชุด|ชุค|ชด)/g, ' ');
  s = s.replace(/=\s*\d{1,2}\s*(?:ตัว|ชุด)/g, ' ');
  s = s.replace(/(?:^|\s)=\s*\d{1,2}(?=\s*(?:\+|ชุด|ตัว|รวม|$|\n))/g, ' ');
  s = s.replace(/(?:รวมทั้งสิ้น|รวมทั้งหมด|รวม)\s*\d+\s*(?:ตัว|ชุด)/g, ' ');
  s = s.replace(/(?:ตัวละ|ชุดละ|ชุดล่ะ|ผืนละ)\s*\d+/g, ' ');
  s = s.replace(/(?:อก|รอบอก|หน้าอก|เอว|สะโพก|ยาว|ความยาว|ไซส์|ไซซ์|เบอร์|น้ำหนัก|นน\.?)\s*\d+(?:\s*-\s*\d+)?/gi, ' ');
  s = s.replace(/\d+\s*(?:บาท|\.\-|กิโล|กก|โล|นิ้ว|ซม|วัน|ชั่วโมง|ชม|ผืน)/g, ' ');
  return s;
}
function extractCodes(text, opts){
  const keepDup = !!(opts && opts.keepDuplicates);
  const rawNorm = normalizeText(text || '');
  // ตรวจ "รหัสละ 2 ตัว / อย่างละ 2 ชุด" ก่อนถูก strip ออก
  let eachMult = 1;
  const mEach = rawNorm.match(/(?:รหัสละ|อย่างละ|ลายละ|แบบละ)\s*(\d{1,2})\s*(?:ตัว|ต้ว|ตั้ว|ชุด|ชุค|ชด)/);
  if(mEach){
    const ev = parseInt(mEach[1], 10);
    if(ev >= 2 && ev <= 10) eachMult = ev;
  }
  const s = stripNonCodeNoise(rawNorm);
  const codes = [];
  function pushCode(letter, numStr, times){
    const nVal = parseInt(numStr, 10);
    if(isNaN(nVal) || nVal <= 0 || nVal > 999) return;
    const code = letter + String(nVal).padStart(2, '0');
    const rep = keepDup ? Math.max(1, Math.min(20, Number(times || 1))) : 1;
    for(let ri = 0; ri < rep; ri++){
      if(keepDup || !codes.includes(code)) codes.push(code);
    }
  }
  // กรณีพิเศษข้อ 100: "ด4ชุด 09 23 31 87" หรือ "A 4 ชุด 21 29 87 99" (ตัวอักษรนำหน้า ตามด้วยจำนวนชุด แล้วตามด้วยเลขหลายตัว)
  const sharedQtyRe = /(?:^|[\s,，、/+=(])(A|B|D|\u0E14)\s*\.?\s*\d+\s*(?:ชุด|ตัว)[\s:：,-]+((?:\d{1,3}(?:[\s,，、/=+_-]+|$)){2,})/gi;
  let sq;
  let matchedSharedQty = false;
  while((sq = sharedQtyRe.exec(s)) !== null){
    const letter = mapCodeLetter(sq[1]);
    const nums = sq[2].match(/\d{1,3}/g) || [];
    if(nums.length >= 2){
      matchedSharedQty = true;
      for(const n of nums) pushCode(letter, n, eachMult);
    }
  }
  if(matchedSharedQty && codes.length) return codes;

  // แยกรหัสที่พิมพ์ติดกันโดยไม่เว้นวรรค เช่น "B23ด 25", "A117A107B23ด25", "1.A117 2.ด25", "4ชุดA117"
  let sForCodes = s.replace(/(?<!\d{3})(\d)(?=(?:A|B|D|\u0E40\u0E2D|\u0E1A\u0E35|\u0E14\u0E35|\u0E04\u0E2D|\u0E14|\u0E04|\u0E15)[\s._-]*0*\d{1,3}(?!\d))/gi, '$1 ');
  sForCodes = sForCodes.replace(/(?<!\d{3})(\d[.)])(?=(?:A|B|D|\u0E14)[\s._-]*0*\d{1,3}(?!\d))/gi, '$1 ');
  sForCodes = sForCodes.replace(/([\u0E00-\u0E7F])(?=(?:A|B|D)[\s._-]*0*\d{1,3}(?!\d))/gi, '$1 ');

  // กรณีปกติ + รองรับจุด/ขีดกลาง (ด.77, ด.29, B.07, A 90) + เลขหลายตัวต่อท้าย (บรรทัดเดียวกันหรือขึ้นบรรทัดใหม่ เช่น "ด11  13   77  57", "ด11\n13\n77\n57") + ตัวคูณต่อรหัส (เช่น "ด11 2ตัว ด13 2ตัว", "A09x2")
  const re = /(?:^|[\s,，、/+=(:\-_•]|เป็น|เปน|เป้น|เอา|ขอ|รับ|คือ|และ|กับ|รหัส|ลาย)(A|B|D|\u0E40\u0E2D|\u0E1A\u0E35|\u0E14\u0E35|\u0E04\u0E2D|\u0E14|\u0E04|\u0E15)(?:[\s._-]*0*(\d{1,3}))(?!\d)((?:[ \t]*[=,_/+-][ \t]*0*\d{1,3}(?!\d)(?!\s*(?:ชุด|ชุค|ชด|ตัว|ต้ว|ตั้ว|บาท|\.-|ปท|โอน|ปลายทาง|ใช่ไหม|ใช่มั้ย|ไหม|มั้ย|มัย|ม\.|หม[ูุ]|ต\.|ตำบล|อ\.|อำเภอ|จ\.|จังหวัด|ซ\.|ซอย|ถ\.|ถนน|บ\.|บ้าน|แขวง|เขต|กทม|กรุงเทพ|นิ้ว|กิโล|กก|โล|วัน|ชม|ผืน))|[ \t]+0*\d{1,3}(?![\d/])(?!\s*(?:ชุด|ชุค|ชด|ตัว|ต้ว|ตั้ว|บาท|\.-|ปท|โอน|ปลายทาง|ใช่ไหม|ใช่มั้ย|ไหม|มั้ย|มัย|ม\.|หม[ูุ]|ต\.|ตำบล|อ\.|อำเภอ|จ\.|จังหวัด|ซ\.|ซอย|ถ\.|ถนน|บ\.|บ้าน|แขวง|เขต|กทม|กรุงเทพ|นิ้ว|กิโล|กก|โล|วัน|ชม|ผืน))|[ \t]*\n[ \t]*0*\d{1,3}(?![\d/])(?=[ \t]*(?:\n|$|[,，、/+-]|[ \t]+\d)))*)(?:[ \t]*(?:[xX*×][ \t]*(\d{1,2})(?!\d)|(?:เอา|รับ|ขอ)?[ \t]*(\d{1,2})[ \t]*(?:ตัว|ต้ว|ตั้ว|ชุด|ชุค|ชด)))?/gi;
  const rawMatches = [];
  let m;
  while((m = re.exec(sForCodes)) !== null){
    rawMatches.push(m);
  }
  // นับจำนวนรหัสพื้นฐานทั้งหมดก่อน เพื่อแยกระหว่าง "ด11 ด13 ด77 ด57 4ชุด" (ยอดรวม) กับ "ด11 2ตัว ด13 2ตัว" (ตัวคูณรายรหัส)
  let totalBaseCodes = 0;
  for(const rm of rawMatches){
    totalBaseCodes += 1;
    if(rm[3]){
      const cntRe = /([=,_/+\n-])?\s*0*(\d{1,3})/g;
      let cm;
      while((cm = cntRe.exec(rm[3])) !== null){
        const sepC = cm[1] || '';
        const nvC = parseInt(cm[2], 10);
        if((!sepC || sepC === '\n') && nvC >= 200) continue;
        totalBaseCodes += 1;
      }
    }
  }
  let clauseCountSinceMult = 0;
  for(let idxM = 0; idxM < rawMatches.length; idxM++){
    const rm = rawMatches[idxM];
    const letter = mapCodeLetter(rm[1]);
    const firstNum = rm[2];
    const extraStr = rm[3] || '';
    const xMult = rm[4] ? parseInt(rm[4], 10) : 0;
    const unitMult = rm[5] ? parseInt(rm[5], 10) : 0;
    const extraNums = [];
    if(extraStr){
      const extraRe = /([=,_/+\n-])?\s*0*(\d{1,3})/g;
      let em;
      while((em = extraRe.exec(extraStr)) !== null){
        const sep = em[1] || '';
        const en = em[2];
        const enVal = parseInt(en, 10);
        if((!sep || sep === '\n') && enVal >= 200) continue;
        extraNums.push(en);
      }
    }
    if(extraNums.length){
      pushCode(letter, firstNum, eachMult);
      for(const en of extraNums) pushCode(letter, en, eachMult);
      clauseCountSinceMult += 1 + extraNums.length;
    } else {
      clauseCountSinceMult += 1;
      let times = eachMult;
      if(xMult >= 2 && xMult <= 20){
        times = xMult;
        clauseCountSinceMult = 0;
      } else if(unitMult >= 2 && unitMult <= 20){
        const isLastTotal = (idxM === rawMatches.length - 1 && totalBaseCodes >= 2 && clauseCountSinceMult >= 2);
        if(clauseCountSinceMult === 1 && !isLastTotal){
          times = unitMult;
          clauseCountSinceMult = 0;
        }
      } else if(unitMult === 1){
        clauseCountSinceMult = 0;
      }
      pushCode(letter, firstNum, times);
    }
  }
  return codes;
}
function extractBareNumberCodes(text){
  if(!text) return [];
  if(extractCodes(text).length > 0) return [];
  if(extractPhones(text).length > 0 || getPhoneLengthIssue(text)) return [];
  if(addrMod.hasAddressMarker(text)) return [];
  const lower = normalizeText(text).toLowerCase();
  // ข้ามข้อความที่เป็นเรื่องราคา/โปรเก่า/ไซส์/น้ำหนัก/ระยะเวลา
  if(lower.includes('189') || hasOldPromo239Mention(text) || lower.includes('69') || lower.includes('60') || lower.includes('50') && lower.includes('บาท')) return [];
  if(lower.includes('อก') || lower.includes('ไซ') || lower.includes('น้ำหนัก') || lower.includes('นน') || lower.includes('เบอร์') || lower.includes('ยาว') || lower.includes('วัน') || lower.includes('โอน') || lower.includes('บาท')) return [];
  // ตัดข้อความจำนวนชุดออก เช่น "4ชุด" ใน "21_90_111_115 4ชุด"
  let cleaned = normalizeText(text).replace(/(?:รวมทั้งสิ้น|รวมทั้งหมด|รวม)?\s*\d+\s*(?:ชุด|ตัว)/g, ' ').trim();
  // เคสหลายบรรทัดที่เป็นตัวเลขล้วน (ข้อ 67: 29\n35\n71\n37) หรือคั่นด้วย _ / , -
  const hasCodeSep = /[\/_\n,]/.test(cleaned);
  const tokens = cleaned.split(/[\s,，、\/_-]+/).map(function(x){ return x.trim(); }).filter(Boolean);
  if(tokens.length < 2) return [];
  const allNumeric = tokens.every(function(tok){ return /^\d{1,3}$/.test(tok); });
  if(!allNumeric && !hasCodeSep) return [];
  const nums = [];
  for(const tok of tokens){
    if(/^\d{1,3}$/.test(tok)){
      const v = parseInt(tok, 10);
      if(v > 0 && v <= 999) nums.push(String(v).padStart(2, '0'));
    }
  }
  return nums.length >= 2 ? nums : [];
}
function extractCodeReplacement(text){
  if(!text) return null;
  const s = normalizeText(text);
  const lower = s.toLowerCase();
  if(!(lower.includes('เปลี่ยนเป็น') || lower.includes('เปลี่ยเป็น') || lower.includes('เปลียนเป็น') || lower.includes('เปลี่ยน') || lower.includes('ซ้ำ') || lower.includes('ยกเลิก'))) return null;
  const allCodes = extractCodes(s, { keepDuplicates: true });
  if(allCodes.length >= 2){
    return { removeCode: allCodes[0], addCode: allCodes[allCodes.length - 1] };
  }
  return null;
}
function extractKrajomOrder(text){
  if(!text) return { mentioned: false, remove: false, qty: 0, colors: [], note: '' };
  const s = normalizeText(text);
  const lower = s.toLowerCase();
  const hasKrajomWord = lower.includes('กระโจม') || lower.includes('กะโจม');
  if(!hasKrajomWord) return { mentioned: false, remove: false, qty: 0, colors: [], note: '' };
  if(lower.includes('ไม่เอากระโจม') || lower.includes('ไม่เอากะโจม') || lower.includes('ไม่รับกระโจม') || lower.includes('ไม่รับกะโจม')){
    return { mentioned: true, remove: true, qty: 0, colors: [], note: '' };
  }
  // เช็คจำนวนกระโจมอกโดยเฉพาะ เช่น "กระโจมอก 2 ตัว" หรือ "กระโจมอก 4 ชุด"
  let kQty = 0;
  const mAfter = s.match(/(?:กระโจมอก|กะโจมอก|กระโจม|กะโจม)(?:อาบน้ำ|อาบนำ้)?\s*(?:สีไรก็ได้|สีอะไรก็ได้|คละสี|สี[ก-ฮ]+)?\s*(\d+)\s*(?:ตัว|ชุด)/);
  if(mAfter) kQty = parseInt(mAfter[1], 10);
  if(!kQty){
    const mBefore = s.match(/(\d+)\s*(?:ตัว|ชุด)\s*(?:กระโจมอก|กะโจมอก|กระโจม|กะโจม)/);
    if(mBefore) kQty = parseInt(mBefore[1], 10);
  }
  const hasOrderIntent = lower.includes('รับ') || lower.includes('เอา') || lower.includes('ขอ') || lower.includes('สั่ง') || lower.includes('และ') || lower.includes('กับ') || lower.includes('รวม') || kQty > 0;
  if(!hasOrderIntent) return { mentioned: true, remove: false, qty: 0, colors: [], note: '' };
  // ถ้าไม่ได้ระบุจำนวนกระโจมอก แต่มากับรหัสอื่น (ข้อ 39, 84) นับเป็น 1 ตัว
  if(!kQty) kQty = 1;
  return { mentioned: true, remove: false, qty: kQty, colors: [], note: 'คละสีสวยๆ' };
}
const EXCLUDE_CONCRETE_COLORS = [
  'ชมพูอ่อน','เขียวอ่อน','ฟ้าอ่อน','เหลืองอ่อน','ม่วงอ่อน','ส้มอ่อน','แดงอ่อน',
  'ชมพูเข้ม','เขียวเข้ม','ฟ้าเข้ม','เหลืองเข้ม','ม่วงเข้ม','แดงเข้ม','น้ำเงินเข้ม','น้ำตาลเข้ม',
  'น้ำเงิน','น้ำตาล','ชมพู','เหลือง','แดง','ส้ม','ฟ้า','เขียว','ม่วง','ขาว','ดำ','เทา','ครีม','กรม','บานเย็น','เลือดหมู','โอรส','กะปิ','กากี','ทอง'
];
const EXCLUDE_TONE_WORDS = ['อ่อน','เข้ม','สด','ฉูดฉาด','มืด','ทึบ','แก่','จืด','คล้ำ','สว่าง'];
function parseExcludedColorInfo(text){
  if(!text) return { excludeColors: [], cleanedText: '' };
  const s = normalizeText(String(text));
  const colorAlt = EXCLUDE_CONCRETE_COLORS.join('|');
  const toneAlt = EXCLUDE_TONE_WORDS.join('|');
  const tokenPat = '(?:สี(?:' + colorAlt + '|' + toneAlt + ')|(?:' + colorAlt + '))';
  const sepPat = '(?:\\s*(?:กับ|และ|หรือ|,|，|、|\\/|\\+)\\s*|\\s+)';
  const clauseRe = new RegExp('(?:ไม่เอา|ไม่รับ|ไม่ชอบ|ไม่ใส่|ยกเว้น|เว้น|งด|ห้าม|อย่าเอา|อย่าใส่|อย่าส่ง|อย่าหยิบ)\\s*(' + tokenPat + '(?:' + sepPat + tokenPat + ')*)', 'g');
  const tokenRe = new RegExp(tokenPat, 'g');
  const out = [];
  const cleanedText = s.replace(clauseRe, function(full, group){
    let tm;
    tokenRe.lastIndex = 0;
    while((tm = tokenRe.exec(group)) !== null){
      let tok = tm[0].trim();
      if(!tok) continue;
      if(!tok.startsWith('สี')) tok = 'สี' + tok;
      if(!out.includes(tok)) out.push(tok);
    }
    return ' ';
  });
  return { excludeColors: out, cleanedText: cleanedText };
}
function extractExcludedColors(text){
  return parseExcludedColorInfo(text).excludeColors;
}
function stripExcludedColorClauses(text){
  return parseExcludedColorInfo(text).cleanedText;
}
function extractColorNotes(text){
  if(!text) return { colorNote: '', noDup: false, excludeColors: [] };
  const exInfo = parseExcludedColorInfo(text);
  const lower = normalizeText(exInfo.cleanedText).toLowerCase();
  const rawLower = normalizeText(text).toLowerCase();
  let colorNote = '';
  if((lower.includes('สีสด') || lower.includes('สดสด') || lower.includes('สดๆ') || lower.includes('สด ๆ')) && !lower.includes('สีไม่สด') && !lower.includes('ไม่สด')) colorNote = 'สีสดสด';
  else if(lower.includes('สีสว่าง')) colorNote = 'สีสว่างๆ';
  else if(lower.includes('สีหวาน')) colorNote = 'สีหวานๆ';
  else if(lower.includes('สีสุภาพ')) colorNote = 'สีสุภาพ';
  else if(lower.includes('สีอ่อน') && !lower.includes('สีอ่อนกว่า') && !lower.includes('อ่อนกว่า')) colorNote = 'คละสีอ่อนๆ';
  else if(lower.includes('สีเข้ม') && !lower.includes('สีเข้มกว่า') && !lower.includes('เข้มกว่า')) colorNote = 'รับสีเข้ม';
  else if(lower.includes('คละสี') || lower.includes('สีไรก็ได้') || lower.includes('สีอะไรก็ได้')) colorNote = 'คละสีสวยๆ';
  const noDup = rawLower.includes('อย่าให้ซ้ำ') || rawLower.includes('อย่าให้ช้ำ') || rawLower.includes('ไม่ซ้ำสี') || rawLower.includes('อย่าซ้ำ') || rawLower.includes('ไม่เอาสีซ้ำ');
  return { colorNote: colorNote, noDup: noDup, excludeColors: exInfo.excludeColors };
}
function applyColorNotesToOrder(order, text){
  if(!order || !text) return;
  const info = extractColorNotes(text);
  if(info.colorNote) order.colorNote = info.colorNote;
  if(info.noDup) order.noDupColor = true;
  if(info.excludeColors && info.excludeColors.length){
    if(!Array.isArray(order.excludeColors)) order.excludeColors = [];
    for(const c of info.excludeColors){
      if(!order.excludeColors.includes(c)) order.excludeColors.push(c);
    }
  }
}
function normalizeCode(code){
  if(!code) return code;
  const c = String(code).trim();
  if(c[0] === 'D' || c[0] === 'd' || c[0] === 'ค' || c[0] === 'ต') return 'ด' + c.slice(1);
  return c;
}
function normalizePreferredType(pt){
  if(!pt) return 'ชุดนอนแขนระบาย';
  if(pt === 'ชุดเดรสคอกลมแขนสั้น' || pt === 'ชุดเดรสคอกลม' || pt === 'เดรสคอกลมแขนสั้น' || pt === 'เดรสคอกลม') return 'ชุดเดรสคอกลมมีแขน';
  return pt;
}
function getMissingCodesCount(orderObj){
  if(!orderObj) return 0;
  const qty = Number(orderObj.qty || 0);
  const codeCount = (orderObj.codes && orderObj.codes.length) ? orderObj.codes.length : 0;
  if(codeCount <= 0 || qty <= 0) return 0;
  const colorCount = (orderObj.colors && orderObj.colors.length) ? orderObj.colors.length : 0;
  const dColorCount = (orderObj.dressColors && orderObj.dressColors.length) ? orderObj.dressColors.length : 0;
  const extraQty = Number(orderObj.ruffleQty || 0) + Number(orderObj.dressQty || 0) + Number(orderObj.krajomQty || 0);
  const specified = codeCount + colorCount + dColorCount + extraQty;
  if(qty > specified && !(orderObj.colorNote && !orderObj.awaitingMissingCodes)){
    return qty - specified;
  }
  return 0;
}
function formatCodesByProduct(codes, colors, orderObj){
  const list = (codes || []).map(normalizeCode);
  const ab = list.filter(function(c){ return c[0] === 'A' || c[0] === 'B'; });
  const dd = list.filter(function(c){ return c[0] === 'ด'; });
  const parts = [];
  if(ab.length) parts.push('ชุดนอนแขนระบาย ' + ab.join(' + '));
  if(dd.length) parts.push('ชุดเดรสคอกลมมีแขน ' + dd.join(' + '));
  const dressColors = (orderObj && orderObj.dressColors && orderObj.dressColors.length) ? orderObj.dressColors : [];
  if(dressColors.length){
    parts.push('ชุดเดรสคอกลมมีแขน ' + dressColors.join(' + '));
  }
  if(colors && colors.length){
    if(parts.length) parts.push('สี ' + colors.join(' + '));
    else {
      const baseProd = normalizePreferredType(orderObj && orderObj.preferredType);
      parts.push(baseProd + ' ' + colors.join(' + '));
    }
  }
  const colorNote = (orderObj && orderObj.colorNote) ? orderObj.colorNote : '';
  const rQty = (orderObj && orderObj.ruffleQty) ? Number(orderObj.ruffleQty) : 0;
  const dQty = (orderObj && orderObj.dressQty) ? Number(orderObj.dressQty) : 0;
  const kQty = (orderObj && orderObj.krajomQty) ? Number(orderObj.krajomQty) : 0;
  const hasMixedStyleQty = (rQty > 0 || dQty > 0) && (parts.length > 0 || ((rQty > 0 && dQty > 0) || (rQty > 0 && kQty > 0) || (dQty > 0 && kQty > 0)));
  if(hasMixedStyleQty){
    const cLabel = colorNote || 'คละสีสวยๆ';
    if(rQty > 0) parts.push('ชุดนอนแขนระบาย' + cLabel + ' ' + rQty + ' ชุด');
    if(dQty > 0) parts.push('ชุดเดรสคอกลมมีแขน' + cLabel + ' ' + dQty + ' ชุด');
    if(kQty > 0){
      const kNoteM = (orderObj && orderObj.krajomNote) ? orderObj.krajomNote : 'คละสีสวยๆ';
      parts.push('กระโจมอก' + kNoteM + ' ' + kQty + ' ตัว');
    }
  } else if(kQty > 0){
    const kNote = (orderObj && orderObj.krajomNote) ? orderObj.krajomNote : 'คละสีสวยๆ';
    parts.push('กระโจมอก' + kNote + ' ' + kQty + ' ตัว');
  }
  // กรณีมีรหัสบางส่วน + ลูกค้าให้คละสีส่วนที่เหลือ -> ระบุจำนวนชุดที่คละสีให้ชัดเจนในใบสรุปงาน
  const totalQtyObj = Number((orderObj && orderObj.qty) || 0);
  const specifiedObj = list.length + dressColors.length + ((colors && colors.length) || 0) + rQty + dQty + kQty;
  if(parts.length && list.length > 0 && totalQtyObj > specifiedObj && colorNote){
    parts.push(colorNote + ' ' + (totalQtyObj - specifiedObj) + ' ชุด');
  }
  if(!parts.length){
    const baseProd = normalizePreferredType(orderObj && orderObj.preferredType);
    if(colorNote) parts.push(baseProd + colorNote);
    else parts.push(baseProd + 'คละสีสวยๆ');
  } else if(colorNote && !parts.join(' ').includes(colorNote)){
    parts.push(colorNote);
  }
  let res = parts.join(' + ');
  const excludeColors = (orderObj && Array.isArray(orderObj.excludeColors) && orderObj.excludeColors.length) ? orderObj.excludeColors : [];
  if(excludeColors.length){
    const exText = 'ไม่เอา' + excludeColors.join(' ');
    if(!res.includes(exText)){
      res += ' ' + exText;
    }
  }
  if(orderObj && orderObj.noDupColor && !res.includes('ไม่ซ้ำสี')){
    res += ' (ไม่ซ้ำสี)';
  }
  return res;
}
function isReplaceOrder(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase();
  const sNoAddrPhone = s.replace(/เปลี่ยนเบอร์|เปลี่ยนที่อยู่|เปลี่ยนชื่อ|ขอเปลี่ยนเบอร์|ขอเปลี่ยนที่อยู่|ขอเปลี่ยนชื่อ/g, ' ');
  return [
    'เปลี่ยนเป็น','เปลียนเป็น','เปลี่ยเป็น','ขอเปลี่ยนทัน','เปลี่ยนทัน','จะเปลี่ยน','ขอเปลี่ยนลาย','ขอเปลี่ยนสี','ขอเปลี่ยนแบบ','ขอเปลี่ยนรหัส','ขอเปลี่ยนรายการ',
    'เปลี่ยนลาย','เปลี่ยนสี','เปลี่ยนแบบ','เปลี่ยนรหัส','เปลี่ยนรายการ','เปลี่ยนใหม่','แก้รายการ',
    'เพิ่มเป็น','ลดเหลือ','เอาแค่','ขอแค่','ยกเลิกอันเก่า','เอาใหม่'
  ].some(function(w){ return sNoAddrPhone.includes(w); });
}
function isAddMore(text){
  if(!text) return false;
  if(isReplaceOrder(text)) return false;
  const s = normalizeText(text).toLowerCase();
  if(s.includes('ไม่บวกเพิ่ม')) return false;
  return ['สั่งเพิ่ม','เอาเพิ่ม','ขอเพิ่ม','รับเพิ่ม','เพิ่มอีก','เอาอีก','สั่งอีก','รับอีก','บวกเพิ่ม','เพิ่ม'].some(function(w){ return s.includes(w); });
}
function extractQty(text){
  if(!text) return null;
  let s = normalizeText(text);
  // ตัดคำว่า "รหัสละ 1 ตัว", "=1ตัว", "100 ตัวขึ้นไป" ออกก่อนเพื่อไม่ให้นับผิด (ข้อ 7, 97)
  s = s.replace(/รหัสละ\s*\d+\s*(?:ตัว|ต้ว|ตั้ว|ชุด|ชุค|ชด)/g, ' ').replace(/=\s*1\s*(?:ตัว|ต้ว|ตั้ว|ชุด|ชุค|ชด)/g, ' ');
  if(s.includes('189') || hasOldPromo239Mention(s) || s.includes('ยกกระสอบ') || s.includes('ราคาส่ง') || s.includes('400 ผืน')) return null;
  // รองรับคำพิมพ์ผิดของหน่วย (ต้ว/ตั้ว/ชุค/ชด) และตัวเลขภาษาไทยแบบสะกด (หนึ่ง-ยี่สิบ เช่น สี่ชุดค่ะ)
  const unitPat = '(?:ชุด|ชุค|ชด|ตัว|ต้ว|ตั้ว)';
  let m = s.match(new RegExp('(?:รับ|เอา|สั่งอีก|สั่งเพิ่ม|เอาเพิ่ม|ขอเพิ่ม|เพิ่มอีก|เปลี่ยนเป็นรับ|เปลี่ยนเป็น|เพิ่มเป็น)\\s*(\\d+)\\s*' + unitPat));
  if(m) return parseInt(m[1],10);
  m = s.match(new RegExp('(\\d+)\\s*' + unitPat));
  if(m) return parseInt(m[1],10);
  const thaiWordNums = [
    ['ยี่สิบ', 20], ['สิบเก้า', 19], ['สิบแปด', 18], ['สิบเจ็ด', 17], ['สิบหก', 16],
    ['สิบห้า', 15], ['สิบสี่', 14], ['สิบสาม', 13], ['สิบสอง', 12], ['สิบเอ็ด', 11],
    ['สิบ', 10], ['เก้า', 9], ['แปด', 8], ['เจ็ด', 7], ['หก', 6],
    ['ห้า', 5], ['สี่', 4], ['สาม', 3], ['สอง', 2], ['หนึ่ง', 1]
  ];
  for(const pair of thaiWordNums){
    const reWord = new RegExp('(?:^|[\\sก-ฮะ-์])' + pair[0] + '\\s*' + unitPat);
    if(reWord.test(s)){
      if(pair[0] === 'หนึ่ง' && s.includes('สิบหนึ่ง')) continue;
      return pair[1];
    }
  }
  return null;
}
function parseThaiOrArabicQty(raw){
  if(!raw) return 0;
  const t = normalizeText(String(raw)).trim();
  if(/^\d+$/.test(t)){
    const n = parseInt(t, 10);
    return (n > 0 && n <= 200) ? n : 0;
  }
  const map = {
    'ยี่สิบ': 20, 'สิบเก้า': 19, 'สิบแปด': 18, 'สิบเจ็ด': 17, 'สิบหก': 16,
    'สิบห้า': 15, 'สิบสี่': 14, 'สิบสาม': 13, 'สิบสอง': 12, 'สิบเอ็ด': 11,
    'สิบ': 10, 'เก้า': 9, 'แปด': 8, 'เจ็ด': 7, 'หก': 6,
    'ห้า': 5, 'สี่': 4, 'สาม': 3, 'สอง': 2, 'หนึ่ง': 1
  };
  return map[t] || 0;
}
function mapStyleTokenToKey(tok){
  if(!tok) return '';
  const t = String(tok).toLowerCase();
  if(t.includes('กระโจม') || t.includes('กะโจม')) return 'krajom';
  if(t.includes('ไม่มีแขน') || t.includes('ไม่เอาแขน') || t.includes('ไม่รับแขน') || t.includes('แขนกุด') || t.includes('แขนระบาย') || t.includes('ระบายแขน') || t.includes('ระบาย')) return 'ruffle';
  if(t.includes('เดรส') || t.includes('เดช') || t.includes('คอกลม') || t.includes('แขนสั้น') || t.includes('มีแขน')) return 'dress';
  return '';
}
function extractMultiStyleQty(text){
  const empty = { ruffleQty: 0, dressQty: 0, krajomQty: 0, totalQty: 0, styleCount: 0 };
  if(!text) return empty;
  let s = normalizeText(String(text));
  if(s.includes('189') || hasOldPromo239Mention(s) || s.includes('ยกกระสอบ') || s.includes('ราคาส่ง') || s.includes('400 ผืน')) return empty;
  // ตัดเบอร์โทร, น้ำหนัก/รอบอก/ไซส์ (ไม่ตัดคำว่า กระโจมอก!), คำว่า "รวม X ชุด", และข้อความปฏิเสธคอจีบ/กระโจมอกออกก่อน
  s = s.replace(/0\d{2}[-\s]?\d{3}[-\s]?\d{4}/g, ' ');
  s = s.replace(/รหัสละ\s*\d+\s*(?:ตัว|ต้ว|ตั้ว|ชุด|ชุค|ชด)/g, ' ').replace(/=\s*1\s*(?:ตัว|ต้ว|ตั้ว|ชุด|ชุค|ชด)/g, ' ');
  s = s.replace(/(?:รวมทั้งสิ้น|รวมทั้งหมด|รวมเป็น|ทั้งหมด|รวม)\s*\d+\s*(?:ชุด|ชุค|ชด|ตัว|ต้ว|ตั้ว)/g, ' ');
  s = s.replace(/(?<!กระโจม)(?<!กะโจม)(?:รอบอก|หน้าอก|อก|เอว|สะโพก|ยาว|ความยาว|น้ำหนัก|หนัก|นน\.?)\s*\d+(?:\s*-\s*\d+)?/gi, ' ');
  s = s.replace(/(?:ไม่เอา|ไม่รับ)\s*(?:คอจีบ|กระโจมอกอาบน้ำ|กระโจมอก|กะโจมอก|กระโจม|กะโจม)/g, ' ');

  // เรียงคำยาวไปสั้น และวาง "ไม่มีแขน/ไม่เอาแขน" ก่อน "มีแขน" เสมอ
  const styleAlt = 'ชุดกระโจมอกอาบน้ำ|กระโจมอกอาบน้ำ|ชุดกระโจมอก|ชุดกะโจมอก|กระโจมอก|กะโจมอก|กระโจม|กะโจม|ชุดนอนแขนระบาย|แบบไม่มีแขน|ไม่มีแขน|ไม่เอาแขน|ไม่รับแขน|แขนระบาย|ระบายแขน|แขนกุด|ระบาย|ชุดเดรสคอกลมมีแขน|เดรสคอกลมมีแขน|ชุดเดรสคอกลมแขนสั้น|ชุดเดรสคอกลม|เดรสคอกลมแขนสั้น|เดรสคอกลม|เดชคอกลม|คอกลมมีแขน|คอกลมแขนสั้น|คอกลม|แบบมีแขน|มีแขน|แขนสั้น|ชุดเดรส|เดรส|เดช';
  const numAlt = '\\d{1,2}|ยี่สิบ|สิบเก้า|สิบแปด|สิบเจ็ด|สิบหก|สิบห้า|สิบสี่|สิบสาม|สิบสอง|สิบเอ็ด|สิบ|เก้า|แปด|เจ็ด|หก|ห้า|สี่|สาม|สอง|หนึ่ง';
  const unitAlt = 'ชุด|ชุค|ชด|ตัว|ต้ว|ตั้ว';
  const hasAnyUnit = new RegExp('(?:' + unitAlt + ')').test(s);

  const counts = { ruffle: 0, dress: 0, krajom: 0 };

  // กรณีพิเศษ: "แขนระบายกับคอกลม อย่างละ 2 ชุด"
  const mEach = s.match(new RegExp('อย่างละ\\s*(' + numAlt + ')\\s*(?:' + unitAlt + ')?'));
  if(mEach){
    const eachVal = parseThaiOrArabicQty(mEach[1]);
    if(eachVal > 0){
      const styleReAll = new RegExp(styleAlt, 'g');
      const seenStyles = [];
      let ms;
      while((ms = styleReAll.exec(s)) !== null){
        const k = mapStyleTokenToKey(ms[0]);
        if(k && !seenStyles.includes(k)) seenStyles.push(k);
      }
      if(seenStyles.length >= 2){
        for(const sk of seenStyles) counts[sk] = eachVal;
        const totE = counts.ruffle + counts.dress + counts.krajom;
        return { ruffleQty: counts.ruffle, dressQty: counts.dress, krajomQty: counts.krajom, totalQty: totE, styleCount: seenStyles.length };
      }
    }
  }

  // รูปแบบที่ 1: <ชื่อรุ่น> <จำนวน> [ชุด/ตัว] (อนุญาตให้ละหน่วยได้เฉพาะเมื่อทั้งข้อความมีหน่วยอย่างน้อย 1 จุด เช่น "แขนระบาย 4 คอกลม 4 ชุด")
  const reAfter = new RegExp('(' + styleAlt + ')\\s*(?:คละสี|สีอ่อน|สีเข้ม|สีไรก็ได้|สีอะไรก็ได้)?\\s*(' + numAlt + ')' + (hasAnyUnit ? '(?:\\s*(?:' + unitAlt + '))?' : '\\s*(?:' + unitAlt + ')'), 'g');
  const matchedSpans = [];
  let m;
  while((m = reAfter.exec(s)) !== null){
    const key = mapStyleTokenToKey(m[1]);
    const val = parseThaiOrArabicQty(m[2]);
    if(key && val > 0){
      counts[key] += val;
      matchedSpans.push([m.index, m.index + m[0].length]);
    }
  }

  // รูปแบบที่ 2: <จำนวน> <ชุด/ตัว> <ชื่อรุ่น> (เช่น "4 ชุด แขนระบาย 4 ชุด คอกลม") เฉพาะส่วนที่ยังไม่ถูกจับ
  if(Object.values(counts).filter(function(v){ return v > 0; }).length < 2){
    let sRem = s;
    for(let i = matchedSpans.length - 1; i >= 0; i--){
      sRem = sRem.slice(0, matchedSpans[i][0]) + ' ' + sRem.slice(matchedSpans[i][1]);
    }
    const reBefore = new RegExp('(' + numAlt + ')\\s*(?:' + unitAlt + ')\\s*(' + styleAlt + ')', 'g');
    let mb;
    while((mb = reBefore.exec(sRem)) !== null){
      const val = parseThaiOrArabicQty(mb[1]);
      const key = mapStyleTokenToKey(mb[2]);
      if(key && val > 0){
        counts[key] += val;
      }
    }
  }

  const styleCount = (counts.ruffle > 0 ? 1 : 0) + (counts.dress > 0 ? 1 : 0) + (counts.krajom > 0 ? 1 : 0);
  const totalQty = counts.ruffle + counts.dress + counts.krajom;
  return { ruffleQty: counts.ruffle, dressQty: counts.dress, krajomQty: counts.krajom, totalQty: totalQty, styleCount: styleCount };
}

function isCOD(text){
  let l = normalizeText(text || '').toLowerCase();
  if(!l) return false;
  // ตัดชื่อจังหวัด/อำเภอ/ตำบล/สถานที่ที่มีคำว่า ปท/ปลาย/ปาย ออกก่อน (เช่น จ.ปทุมธานี, ต.ปลายบาง, อ.ปลายพระยา, อ.ปาย)
  l = l.replace(/ปทุม(?:ธานี|วัน|รัตต์|ราชวงศา|ทอง)?/g, ' ');
  l = l.replace(/(?:ต\.|ตำบล|อ\.|อำเภอ|จ\.|จังหวัด|ซ\.|ซอย|ถ\.|ถนน|บ\.|บ้าน|ม\.|หมู่บ้าน|คลอง|วัด|โรงเรียน|รร\.|รพ\.|แยก|สะพาน)\s*(?:ปาย|ปลาย[ก-ฮะ-์]+|ปท[ก-ฮะ-์]+)/g, ' ');
  l = l.replace(/ปลายบาง|ปลายพระยา|ปลายคลอง|ปลายนา|ปลายกลัด|ปลายโพงพาง|ปลายมาต|ปลายสะพาน|แม่ปาย|น้ำปาย|สบปาย|เวียงปาย|สัปทน/g, ' ');
  // ตัดวลีปฏิเสธปลายทาง เช่น "ไม่เอาปลายทาง โอนค่ะ"
  l = l.replace(/(?:ไม่(?:ได้|ใด้|ได|สะดวก|เอา|รับ|ขอ|อยาก)?\s*(?:เก็บ(?:เงิน)?)?(?:ปลายทาง|ปายทาง|ปลานทาง|ปลายทสง|ปลายทาว|ปายทาว|ปลายทอง|ปายทอง|cod|ปท)|(?:เก็บ(?:เงิน)?)?(?:ปลายทาง|ปายทาง)\s*ไม่(?:เอา|รับ|สะดวก))/g, ' ');
  if(l.includes('ปลายทาง') || l.includes('เก็บปลายทาง') || l.includes('เก็บปลาย') || l.includes('เก็บปาย') || l.includes('ปลานทาง') || l.includes('ปลายทสง') || l.includes('ปลายทาว') || l.includes('ปายทาว') || l.includes('ปลายทอง') || l.includes('ปายทอง') || l.includes('ปายทาง')) return true;
  if(/(?:^|[^a-z])cod(?=$|[^a-z])/.test(l)) return true;
  if(/(?:^|[^\u0E00-\u0E7F]|เอา|ขอ|รับ)ปท(?=$|[^\u0E00-\u0E7F]|จ้า|จ้ะ|ค่ะ|คะ|ครับ|คับ|ค่า|นะ)/.test(l)) return true;
  if(/(?:^|[\s]|เอา|ขอ|รับ)(?:ปลาย|ปาย)(?=$|[\s.,!?]|จ้า|จ้ะ|ค่ะ|คะ|ครับ|คับ|ค่า|นะ)/.test(l)) return true;
  return false;
}
function isTransfer(text){
  let l = normalizeText(text || '').toLowerCase();
  if(!l) return false;
  // ตัดวลีปฏิเสธการโอน เช่น "ไม่โอนค่ะ เก็บปลายทาง" / "ไม่สะดวกโอน" / "โอนไม่ได้"
  l = l.replace(/(?:ไม่(?:ได้|ใด้|ได|สะดวก|เอา|รับ|ขอ|อยาก)?\s*โอน(?:เงิน)?|โอน(?:เงิน)?\s*ไม่(?:ได้|ใด้|ได|สะดวก|เป็น))/g, ' ');
  return l.includes('โอน') || l.includes('เลขบัญชี') || l.includes('เลขบช') || l.includes('ขอเลขบช') || l.includes('พร้อมเพย์');
}
function isBareConfirm(text){
  const s = (text||'').trim().toLowerCase().replace(/[.!?\s]+$/,'');
  return [
    'ได้','ได้จ้า','ได้จ้ะ','ได้ค่ะ','ได้ครับ','ได้เลย','ได้เลยจ้า','ได้จ่ะ',
    'โอเค','โอเคจ้า','โอเคจ้ะ','โอเคค่ะ','โอเคคะ','โอเคครับ','โอเคคับ',
    'โอเคร','โอเครจ้า','โอเครจ้ะ','โอเครค่ะ','โอเครคะ','โอเครครับ','โอเครคับ',
    'ok','okค่ะ','okคะ','okครับ','okคับ','okจ้า','okจ้ะ','okค่า',
    'ตกลง','ตกลงจ้า','ตกลงค่ะ','ตกลงครับ',
    'ครับ','ครับผม','คับ','คร้าบ','ค่ะ','คะ','ค่า','จ้า','จ้ะ',
    'สะดวก','สะดวกจ้า','สะดวกค่ะ','สะดวกครับ','เอา','เอาจ้า','เอาค่ะ',
    'ใช่','ใช่ค่ะ','ใช่คะ','ใช่ครับ','ใช่คับ','ใช่จ้า','ใช่จ้ะ','ใช่ค่า',
    'ถูก','ถูกค่ะ','ถูกคะ','ถูกครับ','ถูกคับ','ถูกจ้า','ถูกจ้ะ','ถูกค่า',
    'ถูกต้อง','ถูกต้องค่ะ','ถูกต้องคะ','ถูกต้องครับ','ถูกต้องคับ','ถูกต้องจ้า','ถูกต้องจ้ะ','ถูกต้องค่า',
    'ตรง','ตรงค่ะ','ตรงคะ','ตรงครับ','ตรงจ้า','ตรงจ้ะ',
    'เค','เคจ้า','เคค่ะ','เคคะ','เคครับ',
    'เคร','เครจ้า','เครจ้ะ','เครค่ะ','เครคะ','เครครับ','เครคับ'
  ].includes(s);
}
function isPhoneConfirmYes(text){
  if(!text) return false;
  if(extractPhones(text).length > 0 || getPhoneLengthIssue(text)) return false;
  if(extractCodes(text).length > 0 || extractQty(text)) return false;
  if(addrMod.isAddressLandmarkNote(text)) return false;
  if(addrMod.hasAddressMarker(text)) return false;
  const s = normalizeText(text).trim().toLowerCase().replace(/[.!?\s]+$/,'');
  if(!s) return false;
  if(s.includes('👎') || s.includes('❌') || s.includes('🚫')) return false;
  if(s === '[สติกเกอร์ยืนยัน]') return true;
  if(s.includes('ไม่ถูก') || s.includes('ไม่ถุก') || s.includes('ไม่ตรง') || s.includes('ไม่ใช่') || s.includes('ไม่ครบ') || s.includes('ไม่โอเค') || s.includes('ไม่โอเคร') || s.includes('ไม่เอา') || s.includes('ไม่รับ') || s.includes('ไม่สะดวก') || s.includes('ผิด') || s.includes('เปลี่ยน') || s.includes('ขอแก้') || s.includes('แก้ไข') || s.includes('แก้เป็น') || s.includes('แก้ชื่อ') || s.includes('แก้ที่อยู่') || s.includes('คนละเบอร์') || s.includes('ยกเลิก')) return false;
  if(/[?？]/.test(s) || /(?:ไหม|มั้ย|มัย|ป่าว|เปล่า|หรือเปล่า|รึเปล่า|กี่วัน|วันไหน|เท่าไหร่|เท่าไร)/.test(s)) return false;
  if(isBareConfirm(text)) return true;
  if(isStickerOrEmojiOnly(text)) return true;
  // ลบคำว่า ตรงข้าม/อยู่ตรง/ตรงปก/ตรงแยก ออกก่อนกัน false positive จากคำว่า "ตรง"
  const sClean = s.replace(/อยู่ตรง|อยุ่ตรง|อยุตรง|ตรงข้าม|ตรงแยก|ตรง\s*4\s*แยก|ตรง\s*3\s*แยก|ตรงปากซอย|ตรงหน้า|ตรงปก/g, ' ');
  const yesWords = [
    'ถูกต้อง','ถุกต้อง','ถูกค่ะ','ถูกคะ','ถูกครับ','ถูกคับ','ถูกจ้า','ถูกจ้ะ','ถูกค่า','ถูกแล้ว','เบอร์ถูก','เบอร์นี้ถูก','ถุก',
    'เบอร์ครบ','ครบค่ะ','ครบคะ','ครบครับ','ครบจ้า',
    'เบอร์ตรง','ตรงค่ะ','ตรงคะ','ตรงครับ','ตรงจ้า','ตรงจ้ะ','ตรงแล้ว',
    'ใช่ค่ะ','ใช่คะ','ใช่ครับ','ใช่คับ','ใช่จ้า','ใช่จ้ะ','ใช่ค่า','ใช่แล้ว','ช่าย','ชั่ย',
    'โอเค','โอเคร','เคจ้า','เคค่ะ','เคคะ','เคครับ',
    'ตามนี้','ตามนั้น','ยืนยัน','คอนเฟิร์ม','เรียบร้อย','👍','👌','✅'
  ];
  if(yesWords.some(function(w){ return sClean.includes(w); })) return true;
  if(/(?:^|[^a-z])ok(?:$|[^a-z])/i.test(sClean)) return true;
  return false;
}
function isNotFitReturnQuestion(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase();
  const notFit = s.includes('ใส่ไม่ได้') || s.includes('ใส่ไม่พอดี') || s.includes('ใส่ไม่เข้า') || s.includes('ใส่คับ') || s.includes('ใส่หลวม') || s.includes('คับไป') || s.includes('เล็กไป');
  const wantReturn = s.includes('คืน') || s.includes('เปลี่ยน') || s.includes('ตีกลับ') || s.includes('ไม่รับ');
  if(notFit && wantReturn) return true;
  if(s.includes('ใส่ไม่ได้คืน') || s.includes('ใส่ไม่ได้ขอคืน') || s.includes('ใส่ไม่ได้เปลี่ยน')) return true;
  return false;
}
function isTrueToPicQuestion(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase();
  const words = ['ตรงปก','ตงปก','ตรงตามปก','ตงตามปก','เหมือนในรูป','เหมือนรูป','เหมือนในภาพ','เหมือนภาพ','ตรงรูป','ตงรูป','ตรงตามรูป','เหมือนแบบ','ตรงแบบ','ตรงตามแบบ','งานจริงเหมือน','ของจริงเหมือน','สินค้าตรงปก','ผ้าตรงปก','สีตรงปก','ลายตรงปก'];
  return words.some(function(w){ return s.includes(w); });
}
function isCanOpenParcelQuestion(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase();
  const words = ['แกะดู','แกะเช็ค','แกะเช็ก','แกะก่อน','แกะได้ไหม','แกะได้มั้ย','แกะได้ป่าว','แกะได้หรือเปล่า','แกะได้เปล่า','แกะพัสดุ','แกะซอง','แกะถุง','แกะกล่อง','เปิดดูของ','เปิดดูก่อน','เปิดดูได้ไหม','เปิดดูได้มั้ย','เปิดเช็ค','เปิดเช็ก','ขอดูของก่อน','ดูของก่อนจ่าย','เช็คของก่อน','เช็กของก่อน','เช็คสินค้าก่อน','เช็กสินค้าก่อน'];
  return words.some(function(w){ return s.includes(w); });
}
function extractColors(text){
  if(!text) return [];
  let s = stripExcludedColorClauses(normalizeText(text)).replace(/[\s,，、+\/\.]+/g, '');
  s = s.replace(/เอา|สี|ชุด|ค่ะ|ครับ|จ้า|นะ|คะ|เลย|ขอ|อยากได้|ได้เลย/g, '');
  const list = ['น้ำเงิน','น้ำตาล','ชมพูอ่อน','เขียวอ่อน','ฟ้าอ่อน','เหลืองอ่อน','ชมพู','เหลือง','แดง','ส้ม','ฟ้า','เขียว','ม่วง','ขาว','ดำ','เทา','ครีม','กรม'];
  const sorted = list.slice().sort(function(a,b){ return b.length - a.length; });
  const out = [];
  let i = 0;
  while(i < s.length){
    let found = null;
    for(const c of sorted){ if(s.slice(i, i+c.length) === c){ found = c; break; } }
    if(found){ out.push(found); i += found.length; } else { i++; }
  }
  return out;
}

function isSleevelessOrRuffleStyle(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase();
  const sSafe = s.replace(/ระบายอากาศ|ระบายความร้อน|ระบายสี|ระบายเหงื่อ/g, ' ');
  return sSafe.includes('ไม่มีแขน') || sSafe.includes('ไม่เอาแขน') || sSafe.includes('ไม่รับแขน') || sSafe.includes('แขนกุด') || sSafe.includes('แขนระบาย') || sSafe.includes('ระบายแขน') || sSafe.includes('ระบาย');
}
function isSleevedDressStyle(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase();
  // ลบคำว่า ไม่มีแขน / ไม่เอาแขน / แขนระบาย ออกก่อนเพื่อไม่ให้คำว่า "มีแขน" ไปจับซ้อนผิดรุ่น
  const sNoSleeveless = s.replace(/ไม่มีแขน|ไม่เอาแขน|ไม่รับแขน|แขนระบาย|ระบายแขน/g, ' ');
  return sNoSleeveless.includes('เดรส') || sNoSleeveless.includes('เดช') || sNoSleeveless.includes('คอกลม') || sNoSleeveless.includes('แขนสั้น') || sNoSleeveless.includes('มีแขน') || /หมวด[\.\s]*ด/.test(sNoSleeveless);
}
function applyPreferredStyleToOrder(order, text){
  if(!order || !text) return;
  if(isTrackingQuestion(text) || isMissingItemComplaint(text) || isWrongOrDefectComplaint(text) || isReturnedOrRejectedParcelNotice(text)) return;
  const s = normalizeText(String(text)).toLowerCase();
  // ลบคำปฏิเสธชื่อรุ่นออกก่อน (แต่คงคำว่า ไม่เอาแขน/ไม่มีแขน ไว้เพราะแปลว่ารุ่นแขนระบาย)
  const sClean = s
    .replace(/(?:ไม่เอา|ไม่รับ)(?:แบบ|รุ่น|ชุด)?\s*(?:เดรส|เดช|คอกลม|แขนสั้น)/g, ' ')
    .replace(/(?:ไม่เอา|ไม่รับ)(?:แบบ|รุ่น|ชุด)?\s*(?:แขนระบาย|ระบายแขน|แขนกุด)/g, ' ');
  const wantsDress = isSleevedDressStyle(sClean);
  const wantsRuffle = isSleevelessOrRuffleStyle(sClean);
  if(wantsDress && !wantsRuffle){
    order.preferredType = 'ชุดเดรสคอกลมมีแขน';
  } else if(wantsRuffle && !wantsDress){
    order.preferredType = 'ชุดนอนแขนระบาย';
  }
}

function getSpecificSizeReply(text, order){
  const s = normalizeText(text || '').toLowerCase();
  const asksDress = isSleevedDressStyle(s);
  const asksRuffle = isSleevelessOrRuffleStyle(s);
  const asksKrajom = s.includes('กระโจม') || s.includes('กะโจม');
  // ข้อ 27: ถามชุดเดรสคอกลมโดยอ้างอิงรุ่นแขนระบาย -> ตอบชุดเดรสคอกลมแขนสั้น
  if(asksDress && !asksKrajom) return cfg.SIZE_REPLY_DRESS;
  if(asksRuffle && !asksDress && !asksKrajom) return cfg.SIZE_REPLY_RUFFLE;
  if(asksKrajom && !asksDress && !asksRuffle) return cfg.SIZE_REPLY_KRAJOM;
  if(order && (order.preferredType === 'ชุดเดรสคอกลมมีแขน' || order.preferredType === 'ชุดเดรสคอกลมแขนสั้น')) return cfg.SIZE_REPLY_DRESS;
  if(order && order.preferredType === 'ชุดนอนแขนระบาย') return cfg.SIZE_REPLY_RUFFLE;
  return cfg.SIZE_REPLY;
}
function isSizeQuestion(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase();
  const sNoKrajom = s.replace(/กระโจมอก|กะโจมอก/g, '');
  // ถ้าถาม "ความยาวเท่ากันไม" ให้แยกไปตอบข้อ 83
  if(isSameLengthQuestion(text)) return false;
  // ถ้าข้อความเป็นที่อยู่จัดส่ง (มี ต./อ./จ./ถนน/ซอย/บ้านเลขที่ หรือมีเบอร์โทร) และไม่ได้ถามคำไซส์ชัดเจน -> ห้ามเผลอตอบรายละเอียดไซส์!
  const hasExplicitSizeWord = s.includes('น้ำหนัก') || s.includes('ฟรีไซ') || s.includes('ไซส์') || s.includes('ไซซ์') || s.includes('ไซใหญ่') || s.includes('มีกี่ไซ') || s.includes('ใหญ่สุด') || s.includes('size') || s.includes('รอบอก') || s.includes('รอบหน้าอก') || s.includes('หน้าอก') || s.includes('รอบเอว') || s.includes('สะโพก') || s.includes('ส่วนสูง') || s.includes('ใส่ได้ไหม') || s.includes('ใส่ได้มั้ย') || s.includes('ใส่ได้ใช่ไหม') || s.includes('ใส่ได้ใช่มั้ย') || s.includes('ใส่ได้ใช่มัย') || s.includes('ใส่ได้ป่าว') || s.includes('ใส่ได้หรือเปล่า') || s.includes('ใส่ได้มั้ยคะ');
  const hasStrongAddrInfo = extractPhones(text).length > 0 || /(?:ต\.|ตำบล|อ\.|อำเภอ|จ\.|จังหวัด|แขวง|เขต|ถนน|ซอย|บ้านเลขที่|หมู่ที่)/.test(s);
  if(hasStrongAddrInfo && !hasExplicitSizeWord) return false;
  if(hasExplicitSizeWord || s.includes('ความกว้าง') || s.includes('กว้างเท่า') || s.includes('ตัวใหญ่') || s.includes('ตัวเล็ก') || s.includes('คนอ้วน') || s.includes('คนอวบ') || s.includes('อวบนิด') || s.includes('อวบหน่อย') || s.includes('คนผอม') || s.includes('กิโล')) return true;
  if(/(?:^|[\s\d])กก\.?(?:$|[\s,.!?ค่ะคะครับจ้าจ้ะนะ])/.test(s)) return true;
  if(s.includes('ยืดได้ถึง') || s.includes('ยืดได้กี่') || s.includes('ยืดได้เท่า') || s.includes('ความยาว') || s.includes('ยาวกี่') || s.includes('ยาวเท่า')) return true;
  if(sNoKrajom.includes('อกยืด') || sNoKrajom.includes('อกเท่า') || sNoKrajom.includes('อกกี่') || sNoKrajom.includes('อกได้') || sNoKrajom.includes('อกถึง') || sNoKrajom.includes('อกใหญ่') || sNoKrajom.includes('อกเล็ก') || sNoKrajom.includes('อกสุด') || sNoKrajom.includes('อกไม่เกิน')) return true;
  if(sNoKrajom.includes('อก') && (sNoKrajom.includes('ยืด') || sNoKrajom.includes('เท่า') || sNoKrajom.includes('กี่') || sNoKrajom.includes('ถึง') || sNoKrajom.includes('นิ้ว'))) return true;
  const sSafeNn = s.replace(/ถนน|นนทบุรี|นนทรี|นวลจันทร์/g, ' ');
  if(/(?:^|[\s,(])นน\.?\s*\d{2,3}/.test(sSafeNn)) return true;
  if(/\d+\s*(?:โล|กก|กิโล)/.test(s)) return true;
  if(/(?:อก|เอว|สะโพก)\s*\d/.test(sNoKrajom)) return true;
  // ข้อ 13, 68, 79: "42 แน่น", "เบอร์L", "ขอเป็น42นะค่ะ"
  if(/\b(?:3[2-9]|4[0-9]|5[0-6])\s*(?:แน่น|คับ|หลวม|พอดี)/.test(s)) return true;
  if(/เบอร์\s*(?:s|m|l|xl|xxl|2xl|3xl|\d{2})(?:$|\s|ค่ะ|คะ|จ้า|ครับ)/i.test(s)) return true;
  if(/(?:ขอเป็น|เอาเป็น|ขอ)\s*(?:3[4-9]|4[0-9]|5[0-4])\s*(?:นะ|ค่ะ|คะ|จ้า|ครับ|$)/.test(s)) return true;
  return false;
}
function isSameLengthQuestion(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase();
  return s.includes('ยาวเท่ากัน') || s.includes('ความยาวเท่ากัน');
}
function isFabricQuestion(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase();
  const words = [
    'ผ้าอะไร','ทำมาจากผ้า','เนื้อผ้า','เนื้ผ้า','ผ้าแบบไหน','ผ้าปาเต๊ะ','ปาเต๊ะ',
    'ร้อนไหม','ร้อนมั้ย','ร้อนมัย','ร้อนหรือ','ร้อนรึ','ร้อนป่าว','ร้อนเปล่า','จนร้อน',
    'หนาไหม','หนามั้ย','หนามัย','หนาหรือ','หนารึ','หนาป่าว','หนาเปล่า',
    'บางไหม','บางมั้ย','บางมัย','บางหรือ','บางรึ','บางป่าว','บางเปล่า',
    'เห็นข้างใน','เห็นข้างไหน','ทะลุไหม','ทะลุมั้ย','โป๊ไหม','โป๊มั้ย',
    'ผ้าบาง','ผ้าหนา','ผ้าใส่สบาย','ใส่สบายไหม','ใส่สบายมั้ย'
  ];
  return words.some(function(w){ return s.includes(w); });
}
function isReviewOrTruePicQuestion(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase();
  if(s.includes('ขอให้ของตรงปก') || s.includes('ขอให้ตรงปก')) return false; // ข้อ 10 แยกตอบสั้น
  if(isTrueToPicQuestion(text)) return true;
  const extra = [
    'ตรงมัย','ตรงมั้ย','ตรงไหม','เหมือนรีวิว','เหมือนนีวิว','เหมือนรีวิวมั้ย','เหมือนรีวิวไหม','ตรงปกมั้ย','ตรงปกมัย',
    'ผ้าดีไหม','ผ้าดีมั้ย','ผ้าดีมัย','ผ้าดีป่าว','ผ้าดีหรือ','ผ้าดีรึ','ผ้าดีเปล่า',
    'ผ้าโอเคไหม','ผ้าโอเคมั้ย','ผ้าสวยไหม','ผ้าสวยมั้ย','ผ้าสวยมัย',
    'สีตกไหม','สีตกมั้ย','สีตกมัย','สีตกป่าว','สีตกหรือ','สีตกเปล่า',
    'ผ้าลื่นไหม','ผ้าลื่นมั้ย','ผ้ามันไหม','ผ้ามันมั้ย','ซับน้ำไหม','ซับน้ำมั้ย','ผ้าซับน้ำ'
  ];
  return extra.some(function(w){ return s.includes(w); });
}
function isShopLocationQuestion(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase();
  const words = ['ร้านอยู่','หน้าร้าน','น่าร้าน','ไปรับเอง','มารับเอง','รับหน้าร้าน','พิกัดร้าน','ส่งจากไหน','อยู่แถวไหน'];
  return words.some(function(w){ return s.includes(w); });
}
function isDeliveryDaysQuestion(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase();
  const words = ['กี่วันถึง','กี่วันได้','กี่วันส่งถึง','ถึงวันไหน','ได้รับวันไหน','รอของกี่วัน','ส่งกี่วัน'];
  return words.some(function(w){ return s.includes(w); });
}
function isShipDateQuestion(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase();
  const words = ['ส่งของวันไหน','ส่งวันไหน','จัดส่งวันไหน','ส่งให้วันไหน'];
  return words.some(function(w){ return s.includes(w); });
}
const THAI_SHORT_MONTHS = ['มค','กพ','มีค','เมย','พค','มิย','กค','สค','กย','ตค','พย','ธค'];
function formatThaiShortDate(ms){
  try{
    const d = new Date(ms || Date.now());
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Bangkok', day: 'numeric', month: 'numeric' }).formatToParts(d);
    let day = '';
    let monthIdx = -1;
    for(const p of parts){
      if(p.type === 'day') day = String(parseInt(p.value, 10));
      if(p.type === 'month') monthIdx = parseInt(p.value, 10) - 1;
    }
    if(day && monthIdx >= 0 && monthIdx < 12){
      return day + ' ' + THAI_SHORT_MONTHS[monthIdx];
    }
  } catch(e){}
  return '';
}
function formatThaiDateKey(ms){
  try{
    const d = new Date(ms || Date.now());
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Bangkok', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(d);
    let y = '', m = '', day = '';
    for(const p of parts){
      if(p.type === 'year') y = p.value;
      if(p.type === 'month') m = p.value;
      if(p.type === 'day') day = p.value;
    }
    if(y && m && day) return y + '-' + m + '-' + day;
  } catch(e){}
  return '';
}
function isOrderedToday(order, trackProfile){
  const todayKey = formatThaiDateKey(Date.now());
  const todayShort = formatThaiShortDate(Date.now());
  const timestamps = [
    order && order.doneAt ? Number(order.doneAt) : 0,
    order && order.addressSentAt ? Number(order.addressSentAt) : 0,
    trackProfile && trackProfile.doneAt ? Number(trackProfile.doneAt) : 0,
    trackProfile && trackProfile.addressSentAt ? Number(trackProfile.addressSentAt) : 0
  ].filter(function(t){ return t > 0; });
  if(timestamps.length > 0){
    const latestTs = Math.max.apply(null, timestamps);
    return formatThaiDateKey(latestTs) === todayKey;
  }
  const dateTxt = (order && order.addressDateText) || (trackProfile && trackProfile.addressDateText) || '';
  if(dateTxt && todayShort && dateTxt === todayShort) return true;
  return false;
}
function isTrackingQuestion(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase();
  // กรองคำถามก่อนซื้อที่อาจมีคำใกล้เคียง (เช่น มีของอยู่ไหม, ส่งยังไง, ร้านอยู่ไหน, ยืดได้ถึงไหน, แกะเช็คของ)
  const sClean = s
    .replace(/มีของอยู่|มีของอยุ|ยังมีของอยู่|ยังมีของอยุ/g, ' ')
    .replace(/ส่งยังไง|ส่งยังงัย|จัดส่งยังไง|จัดส่งยังงัย/g, ' ')
    .replace(/ร้านอยู่ไหน|หน้าร้านอยู่ไหน|ร้านอยุ่ไหน|ร้านอยุไหน|ร้านยุไหน/g, ' ')
    .replace(/ยืดได้ถึงไหน|ยืดถึงไหน|ยาวถึงไหน/g, ' ')
    .replace(/แกะเช็คของ|แกะเช็กของ|เปิดเช็คของ|เปิดเช็กของ|เช็คของก่อน|เช็กของก่อน/g, ' ');
  const words = [
    'เลขพัสดุ','แจ้งเลข','เลขแท็ก','เลขแทรค','เลขแทร็ก','เช็คเลข','เช็กเลข','เลขส่งของ','เลขขนส่ง','ใบส่งของ','บิลส่งของ','สลิปส่งของ','tracking',
    'ของถึงไหน','พัสดุถึงไหน','สินค้าถึงไหน','ชุดถึงไหน','ถึงไหนแล้ว','ถึงไหนล่ะ','ถึงไหนละ','ถึงไหนคะ','ถึงไหนค่ะ','ถึงไหนครับ','ถึงไหนจ้า','ถึงใหน','ถึงไหน',
    'ของอยู่ไหน','พัสดุอยู่ไหน','สินค้าอยู่ไหน','ชุดอยู่ไหน','อยู่ไหนแล้ว','อยุ่ไหนแล้ว','อยุไหนแล้ว','อยู่ใหน','อยุ่ใหน','อยุไหน','อยุ่ไหน','อยู่ไหน',
    'ของยุไหน','พัสดุยุไหน','สินค้ายุไหน','ชุดยุไหน','ยุไหนแล้ว','ยุใหนแล้ว','ยุไหน','ยุใหน','ยู่ไหน','ยู่ใหน','ของอยู่ที่ไหน','ของอยู่ตรงไหน',
    'นานแล้วไม่ถึง','ไม่ถึงสักที','ไม่ถึงซักที','ยังไม่ถึง','ยังไม่ได้รับ','ยังไม่ได้ของ','ยังไม่มาส่ง','ของยังไม่มา','ไม่มาส่งสักที','ไม่เห็นมาส่ง','ไม่เห็นของ','เมื่อไหร่จะถึง','เมื่อไรจะถึง','เมื่อไหร่จะได้','เมื่อไรจะได้','รอนานแล้ว','ทำไมช้าจัง','ทำไมยังไม่ถึง','ทำไมยังไม่ได้','ทำไมยังไม่ได้รับ','กี่วันแล้วยังไม่','หลายวันแล้วยังไม่','ป่านนี้ยังไม่','จนป่านนี้ยังไม่','ไม่ได้รับของ','ไม่ได้รับพัสดุ','ไม่ได้รับสินค้า','ของมายัง','มาถึงยัง','มาส่งยัง','ได้ของยัง',
    'ส่งของหรือยัง','ส่งหรือยัง','ส่งรึยัง','ส่งหรือย้ง','ส่งให้หรือยัง','ส่งให้รึยัง','ส่งออกมาหรือยัง','ส่งยัง','ส่งของยัง','ส่งแล้วหรือยัง','จัดส่งหรือยัง','จัดส่งรึยัง','จัดส่งยัง','ได้ส่งหรือยัง','ส่งของให้ยัง','ส่งของให้หรือยัง','ส่งให้ยัง','ส่งมารึยัง','ส่งมาหรือยัง','ส่งมายัง','ออกของหรือยัง','แพ็คหรือยัง','แพคหรือยัง','ส่งออกหรือยัง',
    'ตามของ','ตามพัสดุ','ตามสินค้า','เช็คของ','เช็กของ','เช็คพัสดุ','เช็กพัสดุ','เช็คสถานะ','เช็กสถานะ','ตรวจสอบพัสดุ','ช่วยดูพัสดุ','ช่วยเช็คพัสดุ','ช่วยเช็คให้หน่อย','ช่วยเช็กให้หน่อย','เช็คให้หน่อยว่า','ดูให้หน่อยว่าส่ง'
  ];
  return words.some(function(w){ return sClean.includes(w); });
}
function hasTrackingHint(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase().trim();
  if(s.length < 4) return false;
  const hints = ['ส่ง','ถึง','พัสดุ','ขนส่ง','สั่งไป','สั่งไว้','รอของ','รอนาน','นานแล้ว','ช้า','วันแล้ว','ได้รับ','ได้ของ','โทรมา','มาส่ง','ไม่เห็น','อยู่ไหน','อยุ่','อยุ','ยุไหน','ยุใหน','ยู่ไหน','ไหนแล้ว','ใหนแล้ว','ถึงไหน','เลข','แทรค','แท็ก','เช็ค','เช็ก','ตามของ','ตามพัสดุ','ติดตาม','ป่านนี้','วี่แวว','ตกหล่น','ของยัง'];
  return hints.some(function(h){ return s.includes(h); });
}
function extractTrackingNumber(text){
  if(!text) return '';
  let s = normalizeText(text);
  // ตัดเลขบัญชีธนาคารของร้านและเบอร์โทร 10 หลักออกก่อนเพื่อไม่ให้จับผิดเป็นเลขพัสดุ
  s = s.replace(/020475444160/g, ' ');
  s = s.replace(/(?:^|[^0-9])0\d{2}[-\s]?\d{3}[-\s]?\d{4}(?=$|[^0-9])/g, ' ');
  // เลขพัสดุไปรษณีย์ไทย (เช่น EF123456789TH) หรือ Flash/KEX/SHP/JT/SPX
  const mAlpha = s.match(/(?:^|[^A-Za-z0-9])([A-Z]{2}\d{9}TH|(?:TH|KEX|SHP|JT|SPX)[A-Z0-9]{8,16})(?=$|[^A-Za-z0-9])/i);
  if(mAlpha) return mAlpha[1].toUpperCase();
  // เลขพัสดุตัวเลขล้วน 11-15 หลักที่ไม่ขึ้นต้นด้วย 0 (เช่น J&T 829511086412)
  const mNum = s.match(/(?:^|[^0-9])([1-9]\d{10,14})(?=$|[^0-9])/);
  if(mNum) return mNum[1];
  return '';
}
function detectCourierName(text){
  const l = normalizeText(text || '').toLowerCase();
  if(l.includes('j&t') || l.includes('j & t') || l.includes('เจแอนด์ที') || l.includes('เจแอนที')) return 'J&T';
  if(l.includes('flash') || l.includes('แฟลช')) return 'Flash';
  if(l.includes('kerry') || l.includes('kex') || l.includes('เคอรี่')) return 'Kerry/KEX';
  if(l.includes('spx') || l.includes('shopee')) return 'SPX';
  if(l.includes('ไปรษณีย์') || l.includes('ems')) return 'ไปรษณีย์ไทย';
  return '';
}
function isAdminCourierCallCheck(text){
  if(!text) return false;
  const l = normalizeText(text).toLowerCase();
  if(l.includes('โทรหาไหม') || l.includes('โทรหามั้ย') || l.includes('โทรหามัย') || l.includes('โทรมาไหม') || l.includes('โทรมาหาไหม') || l.includes('ติดต่อมาไหม') || l.includes('ติดต่อหาไหม')) return true;
  if(l.includes('เบอร์ขนส่ง') && l.includes('โทร')) return true;
  return false;
}
function isAdminTrackingMessage(text){
  if(!text) return false;
  const l = normalizeText(text).toLowerCase();
  if(isAdminCourierCallCheck(text)) return true;
  const trk = extractTrackingNumber(text);
  const courier = detectCourierName(text);
  if(trk && (courier || l.includes('ขนส่ง') || l.includes('พัสดุ') || l.includes('เลข'))) return true;
  if(courier && (l.includes('ขนส่ง') || l.includes('พัสดุ') || l.includes('เลข'))) return true;
  if(l.includes('เลขพัสดุ') || l.includes('เบอร์ขนส่ง')) return true;
  return false;
}
function isLastModelTracking(history){
  if(!Array.isArray(history) || !history.length) return false;
  for(let i = history.length - 1; i >= Math.max(0, history.length - 3); i--){
    const h = history[i];
    if(!h || h.role !== 'model') continue;
    const t = String(h.text || '').toLowerCase();
    if(t.includes('เช็คพัสดุ') || t.includes('รีบตามให้') || t.includes('แก้เบอร์โทรในระบบ') || t.includes('โทรหาไหม') || t.includes('เบอร์ขนส่ง') || t.includes('[aiตอบไม่ได้]') || t.includes('เดี๋ยวแอดมินรีบเข้ามา') || t.includes('ขออนุญาติเชคข้อมูล') || t.includes('ขออนุญาตเช็คข้อมูล') || t.includes('กราบขออภัยแทนน้องแพคของ') || t.includes('ทางร้านรับผิดชอบค่า') || isAdminTrackingMessage(t)) return true;
    break;
  }
  return false;
}
const PHONE_CONFIRM_PROMPT = '👆👆รบกวน ตรวจสอบเบอร์โทรอีก 1 รอบจ้า\n.\n.\nเบอร์โทรถูกต้องนะจ้ะ🥰';
function buildPhoneConfirmBubbles(phone){
  return [formatPhone(phone), PHONE_CONFIRM_PROMPT];
}
function buildTrackingPhoneConfirmText(phone){
  return formatPhone(phone) + '\n\n' + PHONE_CONFIRM_PROMPT;
}
function isWrongPhoneText(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase();
  const words = [
    'เบอร์ผิด','ให้เบอร์ผิด','แจ้งเบอร์ผิด','พิมพ์เบอร์ผิด','ลงเบอร์ผิด','บอกเบอร์ผิด','ส่งเบอร์ผิด','ผิดเบอร์',
    'เปลี่ยนเบอร์','แก้เบอร์','แก้ไขเบอร์','ขอแก้เบอร์','ขอเปลี่ยนเบอร์',
    'ใช้เบอร์นี้','ใช้เบอร์ใหม่','เปลี่ยนเป็นเบอร์','แก้เป็นเบอร์','แก้เป็น','เป็นเบอร์นี้','เบอร์นี้แทน','เบอร์ใหม่',
    'ไม่ได้ใช้เบอร์นั้น','เบอร์นั้นเลิกใช้','เบอร์เก่าเลิกใช้','เบอร์นั้นไม่ใช้','เลิกใช้เบอร์',
    'เบอร์ไม่ถูก','ไม่ถูก','ไม่ถุก','ไม่ใช่เบอร์นี้','ไม่ใช่เบอร์นั้น','คนละเบอร์','ผิดค่ะ','ผิดคะ','ผิดจ้า','ผิดครับ','ผิดจ้ะ'
  ];
  return words.some(function(w){ return s.includes(w); });
}
function classifyCourierCallReply(text){
  if(!text) return 'OTHER';
  const s = normalizeText(text).toLowerCase().trim();
  // เช็คเบอร์ผิดก่อนเสมอ (รองรับ "ไม่โทรค่ะ ขอโทษเบอร์ผิด แก้เป็น 08...")
  if(isWrongPhoneText(s)) return 'WRONG_PHONE';
  // เช็ค "ไม่โทร" ก่อน "โทร" เพราะมีคำว่า "โทร" ซ้อนอยู่ข้างใน
  const noCallWords = [
    'ไม่โทร','ไม่ได้โทร','ไม่เห็นโทร','ไม่เหนโทร','ไม่เห็นมีใครโทร','ไม่เห็นมีคนโทร','ไม่เหนมีใครโทร','ไม่เหนมีคนโทร','ไม่เห็นเขาโทร','ไม่เห็นเค้าโทร',
    'ไม่มีใครโทร','ไม่มีคนโทร','ไม่มีโทร','ไม่มีสาย','ยังไม่มีสาย','ไม่มีสายเข้า','ไม่เคยโทร','ไม่เคยติดต่อ',
    'บ่โทร','บ่ได้โทร','ยังไม่ได้โทร','ยังไม่โทร','ยังไม่เคยโทร','ไม่ติดต่อ','ไม่ได้ติดต่อ','เงียบเลย','เงียบกริบ','หายเงียบ','เงียบหาย','ไม่ทักไม่โทร','ไม่ได้รับสายจากขนส่งเลย','ไม่เห็นมีสาย'
  ];
  if(noCallWords.some(function(w){ return s.includes(w); })) return 'NOT_CALLED';
  const calledWords = [
    'โทรหา','โทรมา','โทรแล้ว','โทรเข้า','โทรแจ้ง','โทรอยู่','โทรแต่','โทรนะ','โทรเมื่อ','โทรตอน','โทรบอก','โทรคุย',
    'รับไม่ทัน','รับสายไม่ทัน','ไม่ได้รับสาย','พลาดสาย','โทรติด','คุยกับขนส่ง','คุยแล้ว','เขาโทร','เค้าโทร','ขนส่งโทร','พนักงานโทร'
  ];
  if(calledWords.some(function(w){ return s.includes(w); })) return 'CALLED';
  if(/^(?:โทร|โทรค่ะ|โทรคะ|โทรครับ|โทรจ้า|โทรจ้ะ|โทรเเล้ว|โทรแล้ว)$/.test(s)) return 'CALLED';
  if(/^(?:ไม่|ไม่ค่ะ|ไม่คะ|ไม่ครับ|ไม่จ้า|ไม่จ้ะ|ไม่มี|ไม่มีค่ะ|ไม่มีคะ|ไม่มีครับ|ไม่มีจ้า|เงียบ|ยัง)$/.test(s)) return 'NOT_CALLED';
  return 'UNKNOWN';
}
function isNotHomeQuestion(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase();
  return s.includes('ไม่อยู่บ้าน') || s.includes('ไม่ใด้อยุ่บ้าน') || s.includes('ไม่ได้อยู่บ้าน') || s.includes('ไม่อยุ่บ้าน');
}
function isCodFeeQuestion(text){
  if(!text) return false;
  if(extractCodes(text).length > 0 || extractQty(text)) return false;
  const s = normalizeText(text).toLowerCase();
  const hasCod = s.includes('ปลายทาง') || s.includes('เก็บเงินปลายทาง') || s.includes('cod');
  if(!hasCod) return false;
  return s.includes('บวก') || s.includes('เพิ่มไหม') || s.includes('เพิ่มมั้ย') || s.includes('เพิ่มมัย') || s.includes('คิดเพิ่ม') || s.includes('เสียเพิ่ม') || s.includes('ส่งฟรี');
}
function isCodAvailabilityQuestion(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase();
  const compact = s.replace(/\s+/g, '');
  const phrases = [
    'มีปลายทาง','มีเก็บปลายทาง','มีเก็บเงินปลายทาง','ไม่มีเก็บปลายทาง','ไม่มีปลายทาง',
    'เก็บปลายทางได้ไหม','เก็บปลายทางได้มั้ย','เก็บปลายทางไหม','เก็บปลายทางมั้ย','เก็บปลายทางมัย',
    'เก็บเงินปลายทางได้ไหม','เก็บเงินปลายทางได้มั้ย','เก็บเงินปลายทางไหม','เก็บเงินปลายทางมั้ย','เก็บเงินปลายทางมัย',
    'ปลายทางไหม','ปลายทางมั้ย','ปลายทางมัย'
  ];
  return phrases.some(function(p){ return s.includes(p) || compact.includes(p); });
}
function isPriceOrDetailQuestion(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase();
  if(s.includes('ราคาส่ง') || s.includes('ยกกระสอบ') || s.includes('ขอลด') || s.includes('ลดราคา') || s.includes('ราคามีแขน') || s.includes('ราคาไม่มีแขน') || s.includes('รวมส่ง')) return false;
  const words = ['ราคาคะ','ราคาค่ะ','ราคาเท่า','ตัวเท่าไหร่','ตัวเท่าไร','ชุดละเท่า','ขายยังไง','ขายยังงัย','รายละเอียด','ขอรายละเอียด'];
  return words.some(function(w){ return s.includes(w); }) || s.trim() === 'ราคา';
}
function hasPriceAskKeyword(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase();
  if(s.includes('ราคาส่ง') || s.includes('ยกกระสอบ') || s.includes('ขอลด') || s.includes('ลดราคา') || s.includes('รวมส่ง')) return false;
  return ['ราคา','เท่าไร','เท่าไหร่','เท่าไหร','กี่บาท','กีบาท','ตัวละ','ตัวล่ะ','ชุดละ','ชุดล่ะ'].some(function(w){ return s.includes(w); });
}
function isStylePriceQuestion(text){
  if(!text) return false;
  if(extractCodes(text).length > 0 || extractColors(text).length > 0 || !!extractQty(text) || extractMultiStyleQty(text).totalQty > 0) return false;
  if(!hasPriceAskKeyword(text)) return false;
  return isSleevelessOrRuffleStyle(text) || isSleevedDressStyle(text);
}
function isStyleRecommendationQuestion(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase();
  if(s.includes('ผ้าแบบไหน') || s.includes('เนื้อผ้าแบบไหน')) return false;
  if((s.includes('กระโจม') || s.includes('กะโจม')) && s.includes('แบบไหน') && !s.includes('ชอบ') && !s.includes('สบายกว่า')) return false;
  const phrases = [
    'ชอบใส่แบบไหน','แม่ค้าชอบ','แนะนำแบบไหน','แนะนำชุดไหน','แนะนำรุ่นไหน',
    'แบบไหนสบาย','แบบไหนใส่สบาย','แบบไหนสวย','แบบไหนดี','แบบไหนน่าใส่',
    'ชุดไหนสบาย','ชุดไหนใส่สบาย','ชุดไหนสวย','ชุดไหนดี',
    'อันไหนสบาย','อันไหนใส่สบาย','อันไหนสวย','อันไหนดี',
    'รุ่นไหนสบาย','รุ่นไหนใส่สบาย','รุ่นไหนสวย','รุ่นไหนดี',
    'ใส่แบบไหนดี','ใส่แบบไหนสบาย','สบายกว่า'
  ];
  return phrases.some(function(p){ return s.includes(p); });
}
function isReturnedOrRejectedParcelNotice(text){
  if(!text) return false;
  const s = normalizeText(text).replace(/ไดั/g, 'ได้').toLowerCase().trim();
  if(!s) return false;
  // ห้ามชนกับคำถามก่อนซื้อ (เช่น ใส่ไม่ได้คืนได้ไหม / ตีกลับได้ไหม) หรือคำขอคืนเงิน หรือการสั่งซื้อใหม่
  if(/[?？]/.test(s) || /(?:ได้ไหม|ได้มั้ย|ได้มัย|คืนได้ไหม|คืนได้มั้ย|เปลี่ยนได้ไหม|เปลี่ยนได้มั้ย|ตีกลับได้ไหม|ตีกลับได้มั้ย|ไหม|มั้ย|มัย|ป่าว|เปล่า|หรือเปล่า|รึเปล่า)/.test(s)) return false;
  if(s.includes('คืนเงิน')) return false;
  if(s.includes('ไม่ตีกลับ')) return false;
  if(extractCodes(text).length > 0 || isAddMore(text) || s.includes('สั่งใหม่') || s.includes('สั่งซื้อใหม่')) return false;
  const strongPhrases = [
    'ส่งคืนจ้า','ส่งคืนค่ะ','ส่งคืนคะ','ส่งคืนครับ','ส่งคืนนะ','ส่งคืนแล้ว','ส่งคืนไปแล้ว','ส่งคืนขนส่ง','ส่งคืนคนส่ง','ส่งคืนถ้า','ส่งคืนไม่',
    'ตีกลับแล้ว','ตีกลับไปแล้ว','ตีกลับจ้า','ตีกลับค่ะ','ตีกลับคะ','ตีกลับครับ','ตีกลับนะ','ขอตีกลับ',
    'คนส่งเก็บ','ขนส่งเก็บ','คนส่งเอาไป','ขนส่งเอาไป','คนส่งเอากลับ','ขนส่งเอากลับ','ขนส่งรับกลับ','คนส่งรับกลับ',
    'คืนคนส่ง','คืนขนส่ง','คืนพนักงาน','ให้ขนส่งเอากลับ','ให้คนส่งเอากลับ',
    'ไม่รับของจ้า','ไม่รับของค่ะ','ไม่รับของคะ','ไม่รับของครับ','ไม่รับของนะ','ไม่รับพัสดุ','ปฏิเสธรับ','ปฏิเสธการรับ'
  ];
  if(strongPhrases.some(function(p){ return s.includes(p); })) return true;
  if(/(?:ส่งคืน|ตีกลับ).{0,25}(?:ไม่รับ|ไม่เอา|ใส่ไม่ได้|ชุดสั้น|ไปแล้ว|แล้ว|คนส่ง|ขนส่ง|พนักงาน)/.test(s)) return true;
  if(/(?:ไม่รับ|ไม่เอา|ใส่ไม่ได้|ชุดสั้น).{0,25}(?:ส่งคืน|ตีกลับ)/.test(s)) return true;
  if(/(?:เก็บชุด|เก็บของ|เก็บพัสดุ|เอากลับ).{0,15}(?:ไปแล้ว|กลับไป|แล้ว)/.test(s)) return true;
  return false;
}
function isReceivedOrderFeedback(text){
  if(!text) return false;
  if(isReturnedOrRejectedParcelNotice(text)) return false;
  const s = normalizeText(text).replace(/ไดั|ใด้/g, 'ได้').replace(/เเล้ว/g, 'แล้ว').toLowerCase().trim();
  // กรองเฉพาะกรณี "ยังไม่ได้รับของ/สินค้า" หรือส่งคืน/ตีกลับ ไม่ไปบล็อกประโยคอย่าง "ของได้แล้วค่ะ แต่ยังไม่ได้เช็ค / ยังไม่ได้แกะ"
  const notReceivedPhrases = ['ยังไม่ได้รับ','ยังไม่ได้ของ','ยังไม่ได้สินค้า','ยังไม่ได้ชุด','ยังไม่ได้พัสดุ','ไม่ได้รับ','ไม่ครบ','ขาดไป','ส่งคืน','ตีกลับ'];
  if(notReceivedPhrases.some(function(w){ return s.includes(w); })) return false;
  if(isMissingItemComplaint(text) || isWrongOrDefectComplaint(text)) return false;
  if(extractCodes(text).length > 0 || extractQty(text) || isAddMore(text)) return false;
  const receivedWords = [
    'ได้รับสินค้าแล้ว','ได้รับของแล้ว','ได้ของแล้ว','ของได้แล้ว','ได้รับพัสดุแล้ว','รับสินค้าแล้ว','รับของแล้ว',
    'ได้ชุดแล้ว','ได้รับชุดแล้ว','ได้รับชุดนอนแล้ว','ได้ชุดนอนแล้ว','รับชุดนอนแล้ว','ได้รับแล้ว',
    'ของถึงแล้ว','ของมาถึงแล้ว','ของมาส่งแล้ว','พัสดุถึงแล้ว',
    'รับของเรียบร้อย','ได้รับของเรียบร้อย','ได้ของเรียบร้อย','ได้รับเรียบร้อย','รับเรียบร้อย',
    'ถึงเรียบร้อย','ของถึงเรียบร้อย','ส่งถึงเรียบร้อย','ได้รับสินค้าเรียบร้อย','ได้รับชุดเรียบร้อย','ได้รับพัสดุเรียบร้อย',
    'ได้รับแล้วครบ','ถึงแล้วครบ','ครบตามจำนวน','ครบตามที่สั่ง'
  ];
  if(receivedWords.some(function(w){ return s.includes(w); })) return true;
  // รองรับลูกค้าพิมพ์สั้นๆ ว่า "ได้แล้วจ้าขอบคุณมากเร็วทันใจดีมากๆ" / "ได้แล้วค่ะ" (ไม่ชนกับ "โอนได้แล้ว", "เลือกได้แล้ว", "ส่งได้แล้ว", "ได้แล้วไหม")
  if(!/[?？]|ไหม|มั้ย|มัย|หรือยัง|รึยัง/.test(s) && !addrMod.hasAddressMarker(text) && extractPhones(text).length === 0 && !isTransfer(text) && !isCOD(text)){
    const verbBeforeGot = /(?:โอน|เลือก|ส่ง|ใส่|ติดต่อ|จำ|ดู|อ่าน|สั่ง|กด|จ่าย|หา|เข้า|เปิด|รับสาย|คุย|ทำ|เขียน|พิมพ์|ตอบ|แจ้ง|แก้|เปลี่ยน|เช็ค|เช็ก|ถาม|ซื้อ|ลด|พอ|ไม่|ยัง|บ่)\s*ได้แล้ว/;
    if(!verbBeforeGot.test(s) && /(?:^|[\s,!.]|มาก|ไว|เร็ว|ดี)ได้แล้ว(?:จ้า|จ้ะ|จ๊ะ|ค่ะ|คะ|ครับ|คับ|ค่า|นะ|เด้อ|เลย|ขอบคุณ|เร็ว|ไว|สวย|ครบ|เรียบร้อย|\s|$)/.test(s)){
      return true;
    }
  }
  return false;
}
function isAlreadyTransferredNotice(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase();
  if(/[?？]/.test(s) || /(?:ได้ไหม|ได้มั้ย|ได้มัย|มีโอน|ขอเลข|เลขบัญชี|เลขบช)/.test(s)) return false;
  const pastWords = ['โอนไปแล้ว','โอนไปเเล้ว','โอนแล้ว','โอนเเล้ว','โอนให้แล้ว','โอนให้เเล้ว','โอนให้ขนส่ง','โอนให้พนักงาน','โอนจ่ายแล้ว','โอนเรียบร้อย','โอนเงินแล้ว','โอนเงินเเล้ว','โอนเงินไปแล้ว','โอนเงินเรียบร้อย'];
  return pastWords.some(function(w){ return s.includes(w); });
}
function getReceivedOrderReply(text){
  if(!text) return cfg.RECEIVED_THANK_YOU_REPLY;
  const s = normalizeText(text).toLowerCase();
  // ลบคำชมที่เป็นรูปปฏิเสธออกก่อน เพื่อไม่ให้คำชมอย่าง "ผ้าไม่บาง ไม่หด" ไปเข้าเคสติชม
  const sClean = s.replace(/ผ้าไม่บาง|ไม่บาง|ไม่หด|ไม่ย้วย|ไม่ซีด|ไม่แคบ|ไม่เล็ก|ไม่สั้น|ไม่คับ|สีไม่ตก|ไม่ตกสี/g, ' ');
  const mildCritWords = [
    'ผ้าบาง','ค่อนข้างบาง','บางไป','บางลง','บางกว่า','บางมาก','บางเกิน','ไม่ค่อยหนา','ผ้าไม่หนา',
    'สีอ่อนกว่า','อ่อนกว่า','สีเข้มกว่า','เข้มกว่า','สีซีด','สีไม่สด','ไม่ค่อยเหมือนรูป',
    'เล็กกว่า','เล็กลง','ตัวเล็ก','ใหญ่กว่า','สั้นกว่า','สั้นลง','แคบกว่า','แคบไป','คับไป','หลวมไป',
    'หด','ย้วย','ไม่เหมือนรอบ','ไม่เหมือนครั้ง','ปรับปรุง','ติชม'
  ];
  const hasMildCrit = mildCritWords.some(function(w){ return sClean.includes(w); });
  if(!hasMildCrit) return cfg.RECEIVED_THANK_YOU_REPLY;
  const repeatWords = ['เคยสั่ง','รอบแรก','รอบก่อน','ครั้งก่อน','รอบที่แล้ว','ครั้งที่แล้ว','สั่งประจำ','สั่งซ้ำ','ลูกค้าเก่า','รอบนี้'];
  if(repeatWords.some(function(w){ return s.includes(w); })){
    return cfg.RECEIVED_REPEAT_FEEDBACK_REPLY;
  }
  return cfg.RECEIVED_FEEDBACK_REPLY;
}
function extractCustomerMentionedTotal(text){
  if(!text) return null;
  let s = normalizeText(text);
  // ตัดเบอร์โทร 10 หลัก, รหัสสินค้า, จำนวนชุด, รอบอก/ไซส์ ออกก่อน เพื่อไม่ให้สับสนกับราคารวม
  s = s.replace(/0\d{2}[-\s]?\d{3}[-\s]?\d{4}/g, ' ');
  s = s.replace(/(?:^|[\s,，、/+=(])(?:A|B|D|\u0E14)\s*\.?\s*0*\d{1,3}/gi, ' ');
  s = s.replace(/\d+\s*(?:ชุด|ตัว|นิ้ว|กิโล|กก|โล|วัน)/g, ' ');
  s = s.replace(/(?:อก|รอบอก|หน้าอก|เอว|สะโพก|ยาว|ความยาว|น้ำหนัก|นน\.?)\s*\d+(?:\s*-\s*\d+)?/gi, ' ');
  const mLabel = s.match(/(?:รวมราคา|รวมยอด|ยอดรวม|รวมเป็น|ราคา|ยอด|ทั้งหมด)\s*[:：=]?\s*(\d{3,5})(?:\s*(?:บาท|\.-))?/);
  if(mLabel){
    const v = parseInt(mLabel[1], 10);
    if(v >= 100 && v <= 50000 && v !== 189 && v !== 239) return v;
  }
  const mBaht = s.match(/(?:^|[\s=])(\d{3,5})\s*(?:บาท|\.-)/);
  if(mBaht){
    const v = parseInt(mBaht[1], 10);
    if(v >= 100 && v <= 50000 && v !== 189 && v !== 239) return v;
  }
  return null;
}
function isStandaloneNameInput(text){
  if(!text) return false;
  if(extractPhones(text).length > 0 || getPhoneLengthIssue(text) !== null) return false;
  if(addrMod.hasAddressMarker(text)) return false;
  if(extractCodes(text).length > 0 || extractQty(text) || extractColors(text).length > 0) return false;
  if(isCOD(text) || isTransfer(text)) return false;
  if(isTrackingQuestion(text) || isMissingItemComplaint(text) || isWrongOrDefectComplaint(text) || isNeedsAdminDirect(text)) return false;
  if(isFabricQuestion(text) || isSizeQuestion(text) || isReviewOrTruePicQuestion(text) || isPriceOrDetailQuestion(text) || isCanOpenParcelQuestion(text) || isNotFitReturnQuestion(text) || isShopLocationQuestion(text) || isDeliveryDaysQuestion(text) || isShipDateQuestion(text) || isStockAvailabilityQuestion(text) || isStyleRecommendationQuestion(text) || isReceivedOrderFeedback(text) || isWantImagesRepeat(text)) return false;
  const raw = normalizeText(text).trim();
  if(!raw || raw.length < 2 || raw.length > 65) return false;
  if(/\d/.test(raw) || /[?!？]/.test(raw)) return false;
  const lines = raw.split(/\n+/).map(function(x){
    return addrMod.cleanName(x).replace(/\s*(?:นะคะ|นะค่ะ|นะครับ|ค่ะ|คะ|ครับ|คับ|จ้า|จ้ะ|ค่า)$/g, '').trim();
  }).filter(Boolean);
  if(lines.length === 0 || lines.length > 2) return false;
  const joinedLow = lines.join(' ').toLowerCase();
  const exactNonNames = ['ใช่','ไม่','ได้','ตกลง','เอา','รับ','สั่ง','ขอ','ถาม','ส่ง','โอน','ฟรี','แพง','ลด','โปร','ผ้า','สี','ลาย','ชุด','ตัว','รอ','โอเค','ok','ค่ะ','คะ','ครับ','คับ','จ้า','จ้ะ','ค่า','ขอบคุณ'];
  if(exactNonNames.includes(joinedLow)) return false;
  const substrNonNames = ['ไหม','มั้ย','มัย','เหรอ','หรอ','หรา','รึ','หรือ','ป่าว','เปล่า','ไม่ได้','ไม่ใด้','ไม่ได','ทำให้','ทำได้','เท่าไร','เท่าไหร่','อะไร','ไหน','ยังไง','ยังงัย','ทำไม','เมื่อไร','เมื่อไหร่','มะไร','ยกเลิก','ไม่เอา','ไม่รับ','ไม่สะดวก','ไม่เป็นไร','ไม่เปนไร','ไม่รู้','ไม่ทราบ','ขอโทษ','เดี๋ยว','แป๊บ','แปป','ขอบคุณ','ราคา','ลดให้','ลดได้','ลดหน่อย','แพง','ส่งฟรี','โปรโมชั่น','โปรเก่า','โปรนี้','โปรเดิม','กี่บาท','กี่ชุด','กี่ตัว','จริงหรอ','จิงหรอ','จริงเหรอ','เลือกสี','เลือกลาย','เปลี่ยนเป็น','ขอแก้','เคลม','ของขาด','ส่งผิด','ตำหนิ','โอนเงิน','ปลายทาง','เลขบัญชี','สลิป','พัสดุ','ขนส่ง','กระโจม','กะโจม','เดรส','แขนระบาย','แขนสั้น','แขนกุด','มีแขน','ไม่มีแขน','พิมไป','พิมพ์ไป','พิมแล้ว','พิมพ์แล้ว','พิมให้','พิมพ์ให้','ส่งไป','ส่งแล้ว','ส่งให้','บอกไป','บอกแล้ว','บอกให้','แจ้งไป','แจ้งแล้ว','ข้างบน','ด้านบน','เลื่อนดู','ดูบน','ดูข้างบน','ดูด้านบน'];
  if(substrNonNames.some(function(w){ return joinedLow.includes(w); })) return false;
  return lines.every(function(cleaned){
    return cleaned.length >= 2 && cleaned.length <= 45 && !addrMod.isNonNameOrderLine(cleaned) && /^[\u0E00-\u0E7Fa-zA-Z\s.\-]+$/.test(cleaned);
  });
}
function isAlreadySentInfoPhrase(text){
  if(!text) return false;
  const s = normalizeText(String(text)).toLowerCase().trim();
  const phrases = ['พิมไปแล้ว','พิมพ์ไปแล้ว','พิมแล้ว','พิมพ์แล้ว','พิมให้แล้ว','พิมพ์ให้แล้ว','ส่งไปแล้ว','ส่งให้แล้ว','ส่งแล้ว','บอกไปแล้ว','บอกให้แล้ว','บอกแล้ว','แจ้งไปแล้ว','แจ้งแล้ว','อยู่ข้างบน','อยู่ด้านบน','ดูข้างบน','ดูด้านบน','เลื่อนดู'];
  return phrases.some(function(p){ return s.includes(p); });
}
function mergeCustomerName(existingName, incomingText){
  const parts = String(incomingText || '').split(/\n+/).map(function(x){
    return addrMod.cleanName(x).replace(/\s*(?:นะคะ|นะค่ะ|นะครับ|ค่ะ|คะ|ครับ|คับ|จ้า|จ้ะ|ค่า)$/g, '').trim();
  }).filter(Boolean);
  const incomingFull = parts.join(' ').replace(/\s+/g, ' ').trim();
  const prev = addrMod.cleanName(existingName || '');
  if(!incomingFull) return prev;
  if(!prev) return incomingFull;
  if(prev === incomingFull) return prev;
  if(incomingFull.includes(prev)) return incomingFull;
  if(prev.includes(incomingFull)) return prev;
  const prevTokens = prev.split(/\s+/).filter(Boolean);
  const inTokens = incomingFull.split(/\s+/).filter(Boolean);
  // ถ้าของเดิมมีแค่ชื่อเดี่ยว (1 คำ) แล้วลูกค้าส่งนามสกุลตามมา (1 คำ) -> ต่อเป็นชื่อ-นามสกุล
  if(prevTokens.length === 1 && inTokens.length === 1){
    return prev + ' ' + incomingFull;
  }
  return incomingFull;
}
function isBargainOrWholesaleQuestion(text){
  if(!text) return null;
  const s = normalizeText(text).toLowerCase();
  if(s.includes('ยกกระสอบ') || (s.includes('400') && s.includes('ราคาเดียวกัน'))) return 'sack';
  if(s.includes('ราคาส่ง') || s.includes('ขายส่ง')) return 'wholesale';
  if(s.includes('ขอลดราคา') || s.includes('ลดราคาได้') || s.includes('ลดได้แ่าว') || s.includes('ลดได้ป่าว') || s.includes('ลดได้ไหม') || s.includes('ลดได้มั้ย') || /ตัวละ\s*50|ชุดล[ะ่]\s*50|ขอ\s*60|ขอ\s*50/.test(s)) return 'bargain';
  return null;
}
function hasOldPromo239Mention(text){
  if(!text) return false;
  let s = normalizeText(String(text)).toLowerCase();
  // ออกทันทีถ้าไม่มีเลข 239 (เร็วและกันลูปซ้อนกับ extractQty / isReceivedOrderFeedback)
  if(!s.includes('239')) return false;
  if(addrMod.hasAddressMarker(text)) return false;
  if(isAlreadyTransferredNotice(text)) return false;
  if(/(?:ได้รับสินค้าแล้ว|ได้รับของแล้ว|ได้ของแล้ว|ของได้แล้ว|ได้รับพัสดุแล้ว|ได้รับแล้ว)/.test(s)) return false;
  // ตัดเบอร์โทร 10 หลักและบ้านเลขที่แบบมีทับออกก่อน เพื่อไม่ให้จับเลข 239 ในเบอร์โทรหรือบ้านเลขที่ผิดพลาด
  s = s.replace(/0\d{2}[-\s]?\d{3}[-\s]?\d{4}/g, ' ');
  s = s.replace(/\b239\/\d+/g, ' ');
  return /(?:^|[^\dA-Za-z\u0E14])239(?=$|[^\d])/.test(s);
}
function isOldPromo189Question(text, lastTopic, history){
  if(!text) return null;
  const s = normalizeText(text).toLowerCase();
  const hasCodes = extractCodes(text).length > 0;
  const hasFourOrMoreQty = /(?:[4-9]|\d{2,})\s*(?:ชุด|ตัว)/.test(s);
  const asksThreeFree = !hasCodes && !hasFourOrMoreQty && /(?:^|[^\dA-Za-z\u0E14])(?:3\s*(?:ชุด|ตัว)|สาม\s*(?:ชุด|ตัว))/.test(s) && s.includes('ส่งฟรี');
  if(s.includes('189') || asksThreeFree) return 'expired';
  if(hasOldPromo239Mention(text)) return 'expired_239';
  const asksWhenAgain = ['จะมีอีกมะไร','จะมีอีกเมื่อไร','จะมีอีกเมื่อไหร่','จะมีอีกไหม','จะมีอีกมั้ย','จะมีอีกมัย','มาอีกมะไร','มาอีกเมื่อไร','มาอีกเมื่อไหร่','จัดอีกเมื่อไร','จัดอีกเมื่อไหร่','มีอีกมะไร','มีอีกเมื่อไร','มีอีกเมื่อไหร่','เปิดโปรอีก','มีโปรอีก'].some(function(w){ return s.includes(w); });
  const recentHadOldPromo = lastTopic === 'old_promo_189' || lastTopic === 'old_promo_239' || (Array.isArray(history) && history.slice(-4).some(function(h){
    if(!h || h.role !== 'model') return false;
    const t = String(h.text || '');
    return t.includes('โปรนั้นหมด') || t.includes('โปร 239.- หมด') || t.includes('ทำไม่ได้แล้วจ้า');
  }));
  if(asksWhenAgain && (recentHadOldPromo || s.includes('โปร') || !hasCodes)){
    return 'no_more';
  }
  if(recentHadOldPromo){
    if(s.includes('ถ้ามีโปรนี้') || s.includes('มีโปรนี้ทักมา')) return 'notify';
    if(s.includes('มีไหม') || s.includes('มีมั้ย') || s.includes('นึกว่าจะมี') || s.includes('โปรนี้')) return 'expired';
    const hasColors = extractColors(text).length > 0;
    const hasAddrPhone = addrMod.hasAddressMarker(text) || extractPhones(text).length > 0;
    if(!hasCodes && !hasColors && !hasAddrPhone){
      const pushbackPhrases = [
        'ทำให้ไม่ได้','ทำไม่ได้','ไม่ได้รึ','ไม่ได้หรอ','ไม่ได้เหรอ','ไม่ได้หรา','ไม่ได้หรือ','ไม่ได้จิง','ไม่ได้จริง',
        'ไม่ได้แล้วหรอ','ไม่ได้แล้วเหรอ','ไม่ได้แล้วรึ','ไม่ได้แล้วหรือ',
        'ขอราคานี้','ขอราคาเดิม','เอาโปรนี้','เอาโปรเก่า','เอาโปรเดิม','ลดให้หน่อย','ลดหน่อย','ลดไม่ได้','ให้ไม่ได้',
        'เคยซื้อ','แพงจัง','แพงไป','แพงขึ้น','ขึ้นราคา','ทำไมขึ้น','รอบก่อนยัง','ครั้งก่อนยัง'
      ];
      if(pushbackPhrases.some(function(p){ return s.includes(p); })){
        return 'pushback';
      }
    }
  }
  return null;
}
function buildOldPromoPushbackBubbles(text, order, history){
  const s = normalizeText(text || '').toLowerCase();
  const histStr = Array.isArray(history) ? history.slice(-6).map(function(h){ return String((h && h.text) || ''); }).join(' ') : '';
  const is239 = (order && order.lastTopic === 'old_promo_239') || s.includes('239') || histStr.includes('239');
  const is189 = !is239 && ((order && order.lastTopic === 'old_promo_189') || s.includes('189') || histStr.includes('189'));
  const promoNum = is239 ? '239.-' : (is189 ? '189.-' : 'เก่า');
  // แบบที่ 3 (มีเหตุผลเรื่องต้นทุนผ้า): ลูกค้าบ่นแพง/ขึ้นราคา/อ้างเคยซื้อราคาเดิม/ขอลด
  const costReasonSignals = ['แพง','ขึ้นราคา','ทำไมขึ้น','เคยซื้อ','รอบก่อน','ครั้งก่อน','ครั้งที่แล้ว','เมื่อก่อน','ราคาเดิม','ลูกค้าเก่า','ลดหน่อย','ลดให้หน่อย','ลดอีก','ลดได้ไหม','ลดได้มั้ย'];
  if(costReasonSignals.some(function(w){ return s.includes(w); })){
    const priceLabel = (promoNum === 'เก่า') ? 'เดิม' : promoNum;
    return ['ขออภัยจริงๆ ค่าคุณพี่ ราคา ' + priceLabel + ' ทำไม่ได้แล้วจ้า ตอนนี้ต้นทุนผ้าขึ้นแล้ว 4 ชุด 276.- ส่งฟรี ก็พิเศษถูกที่สุดแล้วค่า รับ 4 ชุดเลยไหมจ้ะ🥰'];
  }
  const hasPickedItems = !!(order && ((order.codes && order.codes.length) || (order.colors && order.colors.length) || (order.dressColors && order.dressColors.length)));
  // แบบที่ 2 (แยก 2 ก้อน + ชวนเลือกสี): ลูกค้ายังไม่ระบุสี/รหัส
  if(!hasPickedItems){
    return [
      'ขออภัยจริงๆ ค่าคุณพี่ โปร ' + promoNum + ' ทำไม่ได้แล้วจ้า🥹',
      'ตอนนี้ 4 ชุด 276.- ส่งฟรี ราคานี้พิเศษถูกที่สุดแล้วค่า คุณพี่รับสีไหนดีจ้ะ😘'
    ];
  }
  // แบบที่ 1 (สั้น กระชับ ปิดการขาย 4 ชุด): ลูกค้าเลือกสี/รหัสไว้แล้ว
  return ['ขออภัยจริงๆ ค่าคุณพี่ โปร ' + promoNum + ' ทำไม่ได้แล้วจ้า🥹 4 ชุด 276.- ส่งฟรี ราคานี้พิเศษถูกที่สุดแล้วค่า รับ 4 ชุดนี้เลยไหมจ้ะ🥰'];
}
function isSilentAfterDone(text){
  if(!text) return false;
  const s = normalizeText(text).trim().toLowerCase().replace(/[.!?,\s]+$/g, '');
  if(!s) return true;
  // ข้อ 6, 9, 44, 102: หลังสรุปงานแล้วไม่ต้องตอบ
  const exactSilent = ['ไม่มี','ไม่มีค่ะ','ไม่มีคะ','ไม่มีจ้า','ไม่มีจ้ะ','ไม่มีจ๊ะ','ไม่มีแล้ว','ไม่มีแล้วค่ะ','ไม่มีแล้วจ้า','ไม่มีจ๊ะรอรับอย่างเดียว','ไม่มีจ้ารอรับอย่างเดียว','รอรับอย่างเดียว','รอรับจ้า','รอรับค่ะ','รอรับครับ','รอรับนะ','โอเค','โอเคค่ะ','โอเคคะ','โอเคจ้า','โอเคครับ','ok','เค','เคจ้า','ขอบคุณ','ขอบคุณค่ะ','ขอบคุณคะ','ขอบคุณจ้า','ขอบคุณครับ','รับทราบ','รับทราบค่ะ','สาธุ','สาธุค่ะ','สาธุจ้า','ค่ะ','คะ','ครับ','จ้า','จ้ะ','👍','👍🏻','👌','🙏','❤️','🥰','😘'];
  if(exactSilent.includes(s)) return true;
  if(/^[\u{1F300}-\u{1FAFF}\u2600-\u27BF\s]+$/u.test(s)) return true;
  if(s.includes('รอรับอย่างเดียว') || s.includes('ไม่มีจ๊ะรอรับ') || s.includes('ไม่มีจ้ารอรับ')) return true;
  return false;
}
function isShortAckOrPoliteStatement(text){
  if(!text) return false;
  if(extractPhones(text).length > 0 || getPhoneLengthIssue(text) !== null) return false;
  if(extractCodes(text).length > 0 || extractQty(text) || extractColors(text).length > 0) return false;
  if(addrMod.hasAddressMarker(text)) return false;
  if(isCOD(text) || isTransfer(text)) return false;
  if(isTrackingQuestion(text) || isMissingItemComplaint(text) || isWrongOrDefectComplaint(text) || isNeedsAdminDirect(text)) return false;
  if(isCustomerDeclineOrder(text)) return false;
  const full = normalizeText(text).trim().toLowerCase();
  if(!full || full.length > 120) return false;
  if(/[?？]/.test(full)) return false;
  const blockWords = [
    'ไหม','มั้ย','มัย','ป่าว','เปล่า','หรือเปล่า','รึเปล่า','กี่วัน','วันไหน','เมื่อไหร่','เมื่อไร','เท่าไหร่','เท่าไร','ยังไง','ยังงัย','ทำไม','อะไร','ไหน',
    'โทรไม่ได้','ไม่โทร','ไม่ได้โทร','ติดต่อไม่ได้','ไม่ติด','ยกเลิก','ไม่เอา','ไม่รับ','ผิด','แก้','เปลี่ยน','เคลม','ขาด','ชำรุด','ตำหนิ','คืนเงิน','คืนของ','โอนแล้ว','ส่งแล้ว','ของถึง','เลขพัสดุ','ขอดู','ขอรูป','ส่งรูป','สนใจ','สั่ง'
  ];
  if(blockWords.some(function(w){ return full.includes(w); })) return false;
  const lines = full.split(/\n+/).map(function(l){ return l.trim(); }).filter(Boolean);
  if(!lines.length || lines.length > 4) return false;
  const ackPattern = /^(?:[\s.!~,…]*?(?:ขอบคุณมากๆ|ขอบคุณมาก|ขอบคุณหลายๆ|ขอบคุณ|ขอบพระคุณมากๆ|ขอบพระคุณมาก|ขอบพระคุณ|ขอบใจมาก|ขอบใจ|โอเคร+|โอเค+|เคร+|เค+|ok+|รับทราบแล้ว|รับทราบ|ทราบแล้ว|ทราบ|เข้าใจแล้ว|เข้าใจ|ได้เลย|ได้แล้ว|ได้|ตามนั้น|ตามนี้|ไม่เป็นไร|ไม่เปนไร|ไม่รีบ|รอได้|เดี๋ยวรอรับของ|เดียวรอรับของ|เดี๋ยวรอรับ|เดียวรอรับ|เดี๋ยวรอ|เดียวรอ|รอรับของ|รอรับ|รอของ|รอ|สาธุ|ยินดี|มาก+ๆ?|เลย|แล้ว|นะครับ|นะคะ|นะค่ะ|นะจ้ะ|นะจ๊ะ|นะจ้า|น้า+|นะ|จ้า+|จ้ะ+|จ๊ะ+|จ่ะ+|ค่ะ+|คะ+|ค่า+|ครับ+|คับ+|คร้าบ+|คุณพี่|แม่ค้า|แอดมิน|ทางร้าน|ร้าน|ของ|🙏|👍🏻|👍|👌|❤️|💕|🥰|😘|😊|😍|✨|✅))+$/u;
  return lines.every(function(ln){
    const cleaned = ln.replace(/[\s.!~,…]+$/g, '');
    if(!cleaned) return true;
    if(isStickerOrEmojiOnly(cleaned)) return true;
    return ackPattern.test(cleaned);
  });
}
function isCustomerDeclineOrder(text){
  if(!text) return false;
  if(extractCodes(text).length > 0 || extractQty(text) || extractColors(text).length > 0) return false;
  if(extractPhones(text).length > 0 || getPhoneLengthIssue(text) !== null || addrMod.hasAddressMarker(text)) return false;
  if(isNotFitReturnQuestion(text) || isTrackingQuestion(text) || isMissingItemComplaint(text) || isWrongOrDefectComplaint(text) || isReceivedOrderFeedback(text)) return false;
  const s = normalizeText(text).trim().toLowerCase();
  if(!s) return false;
  // ยกเว้นคำปฏิเสธเฉพาะบางรายการ/บางสี/บางรุ่น หรือประโยคทั่วไปที่ไม่ได้ยกเลิกออเดอร์ทั้งหมด
  const itemSpecific = [
    'ไม่เอากระโจม','ไม่เอากะโจม','ไม่รับกระโจม','ไม่รับกะโจม',
    'ไม่เอาแขน','ไม่รับแขน','ไม่เอาสี','ไม่รับสี','ไม่เอาลาย','ไม่รับลาย',
    'ไม่เอาแบบ','ไม่รับแบบ','ไม่เอาตัวนี้','ไม่เอาชุดนี้','ไม่เอาอันนี้','ไม่เอาซ้ำ',
    'ไม่รับสาย','ไม่ได้รับ','ยังไม่ได้รับ','กลัวว่าไม่รับ','ไม่รับผิดชอบ','ไม่รับประกัน'
  ];
  if(itemSpecific.some(function(w){ return s.includes(w); })) return false;
  if(/[?？]/.test(s) || /(?:ไหม|มั้ย|มัย|ป่าว|เปล่า|หรือเปล่า|รึเปล่า|เท่าไหร่|เท่าไร|กี่บาท|กี่วัน)/.test(s)) return false;
  const declinePhrases = [
    'งั้นไม่รับ','ไม่รับแล้ว','ไม่รับละ','ไม่รับค่ะ','ไม่รับคะ','ไม่รับครับ','ไม่รับคับ','ไม่รับจ้า','ไม่รับจ้ะ','ไม่รับค่า','ไม่รับนะ','ยังไม่รับ',
    'งั้นไม่เอา','ไม่เอาแล้ว','ไม่เอาละ','ไม่เอาค่ะ','ไม่เอาคะ','ไม่เอาครับ','ไม่เอาคับ','ไม่เอาจ้า','ไม่เอาจ้ะ','ไม่เอาค่า','ไม่เอานะ','ยังไม่เอา',
    'งั้นไม่สั่ง','ไม่สั่งแล้ว','ไม่สั่งละ','ไม่สั่งค่ะ','ไม่สั่งคะ','ไม่สั่งครับ','ไม่สั่งจ้า','ไม่สั่งนะ','ยังไม่สั่ง',
    'งั้นไม่ซื้อ','ไม่ซื้อแล้ว','ไม่ซื้อละ','ไม่ซื้อค่ะ','ไม่ซื้อคะ','ไม่ซื้อครับ','ไม่ซื้อจ้า','ไม่ซื้อนะ','ยังไม่ซื้อ',
    'ขอผ่าน','ผ่านก่อน','ขอผ่านก่อน','งั้นผ่าน','ไม่สะดวกสั่ง','ไม่สะดวกรับ','ไม่สะดวกเอา','ไว้โอกาสหน้า','ไว้คราวหน้า','ไว้รอบหน้า'
  ];
  if(declinePhrases.some(function(p){ return s.includes(p); })) return true;
  if(['ไม่รับ','ไม่เอา','ไม่สั่ง','ไม่ซื้อ','ผ่าน','ยกเลิก'].includes(s)) return true;
  return false;
}
function isAiFarewellOrDeclineReply(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase();
  const farewells = [
    'ไว้โอกาสหน้า','เชิญใหม่','ขอบคุณที่แวะมา','ขอบคุณที่สนใจ','ไม่เป็นไรจ้า','ไม่เป็นไรค่า','ไม่เป็นไรนะจ้ะ',
    'ไว้พร้อมเมื่อไหร่','ไว้พร้อมเมื่อไร','ไว้ค่อยสั่ง','ไว้คราวหน้า','ไว้รอบหน้า','ยินดีให้บริการเสมอ'
  ];
  return farewells.some(function(w){ return s.includes(w); });
}
function isExplicitNewOrderAfterDone(text){
  if(!text) return false;
  if(extractCodes(text).length > 0) return true;
  if(isAddMore(text)) return true;
  const s = normalizeText(text).trim().toLowerCase();
  if(s.includes('สั่งใหม่') || s.includes('สั่งรอบใหม่') || s.includes('สั่งอีก') || s.includes('เอาอีก') || s.includes('ส่งพร้อมกัน')) return true;
  // ต้องขึ้นต้นด้วยคำสั่งซื้อชัดเจน (ไม่นับประโยคบอกเล่าอย่าง "ถ้าสินค้าตรงปก... ทั้งหมด 8 ชุด")
  if(/^(?:รับ|เอา|สั่ง|ขอ)\s*(?:\d+|หนึ่ง|สอง|สาม|สี่|ห้า|หก|เจ็ด|แปด|เก้า|สิบ)\s*(?:ชุด|ชุค|ชด|ตัว|ต้ว|ตั้ว)/.test(s)) return true;
  return false;
}
function hasPostDoneActionOrQuestion(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase();
  if(/[?？]/.test(s)) return true;
  if(s.includes('ยกเลิก') || s.includes('เปลี่ยนเป็น') || s.includes('แก้เป็น') || s.includes('แก้ที่อยู่') || s.includes('แก้เบอร์') || s.includes('เปลี่ยนเบอร์') || s.includes('เปลี่ยนที่อยู่')) return true;
  if(isExplicitNewOrderAfterDone(text)) return true;
  if(isMissingItemComplaint(text) || isWrongOrDefectComplaint(text) || isReceivedOrderFeedback(text) || isNeedsAdminDirect(text)) return true;
  if(isTrackingQuestion(text) || isTrackingQuestion(s.replace(/\s+/g, '')) || isDeliveryDaysQuestion(text) || isShipDateQuestion(text) || isNotHomeQuestion(text)) return true;
  const qWords = ['ไหม','มั้ย','มัย','ป่าว','เปล่า','หรือเปล่า','รึเปล่า','กี่วัน','วันไหน','เมื่อไหร่','เมื่อไร','เท่าไหร่','เท่าไร','ยังไง','ยังงัย','ทำไม','อะไร','ไหน','ขอดู','ขอรูป','ส่งรูป','ขนส่งอะไร'];
  if(qWords.some(function(w){ return s.includes(w); })) return true;
  return false;
}
function isClearPostDoneStatement(text){
  if(!text) return false;
  if(hasPostDoneActionOrQuestion(text)) return false;
  if(isSilentAfterDone(text)) return true;
  const s = normalizeText(text).trim().toLowerCase();
  const stmtPatterns = [
    'ไม่ต้องกลัว','ไม่ตีกลับ','รับแน่นอน','รับของแน่นอน','รับอยู่แล้ว','ไม่เบี้ยว','ไม่เท','เดี๋ยวรอรับ','จะรอรับ','รอรับของ','รอรับสินค้า','รอรับนะ','รอรับค่ะ','รอรับจ้า',
    'ถ้าสินค้าตรงปก','ถ้าของตรงปก','ถ้าตรงปก','ขอให้ตรงปก','ตรงปกก็รับ','โอเคเลย','ไว้จะอุดหนุน','อุดหนุนใหม่','บอกคนทางบ้าน','ฝากคนที่บ้าน'
  ];
  if(stmtPatterns.some(function(p){ return s.includes(p); })) return true;
  return false;
}
function isStickerOrEmojiOnly(text){
  if(!text) return false;
  const s = String(text).trim();
  if(!s) return true;
  return /^[👍👎👌🙏❤️💕🥰😘😊😍✨✅🙌👏💐🌸🌼🌺🌻🌹\u{1F300}-\u{1FAFF}\u2600-\u27BF\s]+$/u.test(s);
}
function isWantImagesRepeat(text){
  if(!text) return false;
  if(isShowSelectedPhotosQuestion(text)) return false;
  if(isTrackingQuestion(text) || isMissingItemComplaint(text) || isWrongOrDefectComplaint(text) || isReceivedOrderFeedback(text) || isReturnedOrRejectedParcelNotice(text)) return false;
  if(extractCodes(text).length > 0 || extractPhones(text).length > 0 || addrMod.hasAddressMarker(text)) return false;
  const s = normalizeText(text).trim().toLowerCase();
  const exact = ['สวัสดี','hi','hello','สนใจ','สนใจคะ','สนใจค่ะ','สนใจครับ','สนใจจ้า','ดูหน่อย','มีอะไรบ้าง','ขอดูหน่อย','สวัสดีค่ะ','สวัสดีครับ','สวัสดีคะ','ทัก','.','..','...'];
  if(exact.includes(s)) return true;
  const phrases = [
    'ขอดูรูป','ขอดุรุป','ขอดุรูป','ขอดูรุป','ดูสินค้า','ขอดูสินค้า','ดูชุด','ส่งสีแขนระบาย',
    'มีสีอะไรบ้าง','มีสีไหนบ้าง','มีสีไรบ้าง','มีกี่สี','มีกีสี','มีกี่ลาย','มีกีลาย','มีลายอะไรบ้าง','มีลายไหนบ้าง','มีแบบไหนบ้าง',
    'มี 3 สีเอง','มี3สีเอง','ส่งรูปมาดู','ส่งรุปมาดู','ส่งรูปให้ดู','ส่งรุปให้ดู',
    'ส่งมาให้ดู','ส่งให้ดู','ส่งสีมาให้ดู','ส่งสีให้ดู','ส่งลายมาให้ดู','ส่งลายให้ดู','ส่งแบบมาดู','ส่งแบบให้ดู',
    'ขอดูสีทั้งหมด','ขอดูลาย','ขอดูแบบ','ขอดูชัดๆ','ขอดูชัด ๆ','ดูชัดๆ','ดูชัด ๆ','ขอดูหน่อย'
  ];
  return phrases.some(function(p){ return s.includes(p); });
}
function detectStylePhotoRequest(text){
  if(!text) return '';
  if(isShowSelectedPhotosQuestion(text)) return '';
  if(isTrackingQuestion(text) || isMissingItemComplaint(text) || isWrongOrDefectComplaint(text) || isReceivedOrderFeedback(text) || isReturnedOrRejectedParcelNotice(text)) return '';
  if(extractCodes(text).length > 0 || extractPhones(text).length > 0 || addrMod.hasAddressMarker(text)) return '';
  const s = normalizeText(text).trim().toLowerCase();
  if(!s) return '';
  const viewWords = [
    'ขอดู','ขอดุ','ดูรูป','ดุรุป','ดูรุป','ดุรูป','ส่งรูป','ส่งรุป','ขอรูป','ขอรุป',
    'ส่งมาดู','ส่งให้ดู','ส่งมาให้ดู','ส่งสี','ส่งลาย','ส่งแบบ','ชัดๆ','ชัด ๆ','ชัดๆหน่อย','มีรูป','ดูหน่อย','ดูลาย','ดูสี','ดูแบบ'
  ];
  const hasViewIntent = viewWords.some(function(w){ return s.includes(w); })
    || /^ดู\s*(?:ชุด|คอกลม|เดรส|เดช|แขนระบาย|ระบาย|แบบมีแขน|แบบไม่มีแขน|มีแขน|ไม่มีแขน|แขนสั้น|แขนกุด)/.test(s);
  if(!hasViewIntent) return '';
  const asksDress = isSleevedDressStyle(s);
  const asksRuffle = isSleevelessOrRuffleStyle(s);
  const asksKrajom = s.includes('กระโจม') || s.includes('กะโจม');
  if(asksKrajom && !asksDress && !asksRuffle) return '';
  if(asksDress && !asksRuffle) return 'dress';
  if(asksRuffle && !asksDress) return 'ruffle';
  if(asksDress && asksRuffle) return 'all';
  return '';
}
function isShowSelectedPhotosQuestion(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase();
  const phrases = ['ที่เลือกมาให้ดู','ตัวที่เลือก','ส่งรูปที่เลือก','ขอดูตัวที่เลือก','สังที่เลือกมาให้ดู','สั่งมาให้ดูหน่อยตัวที่เลือก','เอาที่เลือกมาดู'];
  return phrases.some(function(p){ return s.includes(p); });
}
function isRemote(address){
  if(!address) return false;
  // ลบคำที่เกี่ยวกับเก็บปลายทาง (เช่น เก็บปายทาง, ปายทาง, ปายทาว, ปายทอง) และคำว่า เกาะอก ออกก่อน เพื่อไม่ให้ชนกับ อ.ปาย หรือคำว่า เกาะ
  const cleanAddr = normalizeText(String(address))
    .replace(/เก็บ(?:เงิน)?(?:ปาย|ปลาย|ปลาน)(?:ทาง|ทาว|ทอง|ทสง)?/g, ' ')
    .replace(/(?:ปาย|ปลาย|ปลาน)(?:ทาง|ทาว|ทอง|ทสง)/g, ' ')
    .replace(/เกาะอก/g, ' ');
  if(cleanAddr.includes('ภูเก็ต') || cleanAddr.includes('เกาะ') || cleanAddr.includes('สมุย') || cleanAddr.includes('พะงัน')) return true;
  for(const d of cfg.REMOTE_DISTRICTS){
    if(d === 'ปาย'){
      if(/(?:อ\.|อำเภอ|ต\.|ตำบล)\s*ปาย|แม่ฮ่องสอน.*ปาย|ปาย.*แม่ฮ่องสอน/.test(cleanAddr)) return true;
      continue;
    }
    if(d === 'ฮอด'){
      if(/(?:อ\.|อำเภอ|ต\.|ตำบล)\s*ฮอด|เชียงใหม่.*ฮอด|ฮอด.*เชียงใหม่/.test(cleanAddr)) return true;
      continue;
    }
    if(cleanAddr.includes(d)) return true;
  }
  return false;
}
function calcTotal(qty, remote, krajomQty){
  const totalQty = Number(qty || 0);
  const kQty = Math.min(totalQty, Math.max(0, Number(krajomQty || 0)));
  const normalQty = Math.max(0, totalQty - kQty);
  const base = normalQty * 69 + kQty * 60;
  const shipping = totalQty >= 4 ? 0 : (totalQty > 0 ? 50 : 0);
  const remoteFee = remote ? 50 : 0;
  return { base: base, shipping: shipping, remoteFee: remoteFee, total: base + shipping + remoteFee, krajomQty: kQty, normalQty: normalQty };
}
function calcOrderTotal(order, remoteOverride){
  const qty = Number((order && order.qty) || 0);
  const kQty = Number((order && order.krajomQty) || 0);
  const rem = (typeof remoteOverride === 'boolean') ? remoteOverride : !!(order && order.remote);
  return calcTotal(qty, rem, kQty);
}
function productNameFromCodes(codes){
  if(!codes || !codes.length) return 'ชุดนอนแขนระบาย';
  let hasAB = false;
  let hasD = false;
  for(const c of codes){ const n = normalizeCode(c); if(n[0]==='A' || n[0]==='B') hasAB = true; if(n[0]==='ด') hasD = true; }
  if(hasAB && hasD) return 'ชุดนอนแขนระบาย + ชุดเดรสคอกลมมีแขน';
  if(hasD) return 'ชุดเดรสคอกลมมีแขน';
  return 'ชุดนอนแขนระบาย';
}
function formatOrderSummary(order){
  const prod = formatCodesByProduct(order.codes, order.colors, order);
  const total = order.total || calcOrderTotal(order).total || 0;
  const fbNameClean = String((order && order.fbName) || '').replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
  const rawNameClean = addrMod.cleanName(order.name);
  let _cleanName = (!rawNameClean || addrMod.isUseFacebookNamePhrase(rawNameClean)) ? (fbNameClean || rawNameClean) : rawNameClean;
  if(_cleanName && fbNameClean){
    _cleanName = addrMod.matchSpacedNameFromFbName(_cleanName, fbNameClean);
  }
  const _cleanAddr = addrMod.stripNameFromAddress(_cleanName, order.address);
  const fbPrefix = fbNameClean ? (fbNameClean + ' ') : '';
  const backupPrefix = order.phone2 ? ('เบอร์โทรสำรอง  ' + order.phone2 + ' ') : '';
  if(order.payment === 'transfer'){
    return _cleanName + '\n' + (order.phone||'') + '\n' + _cleanAddr + '\n\n***' + fbPrefix + backupPrefix + prod + ' รวม ' + order.qty + ' ชุด โอนเเล้ว' + '\nEnd';
  }
  return _cleanName + '\nCod ' + total + '\n' + (order.phone||'') + '\n' + _cleanAddr + '\n\n***' + fbPrefix + backupPrefix + prod + ' รวม ' + order.qty + ' ชุด = ' + total + '.-ปท' + '\nEnd';
}

function isAdminPhoneConfirmedEcho(text){
  if(!text) return false;
  const s = normalizeText(text).trim();
  return s === 'ยืนยันแล้ว' || s === 'ยืนยันเเล้ว' || /^ยืนยัน(?:เบอร์)?(?:แล้ว|เเล้ว)\s*[ค่ะคะครับจ้าจ้ะค่า🙏✅]*$/.test(s);
}
function isAdminMissedCallAskBackupEcho(text){
  if(!text) return false;
  const s = normalizeText(text).replace(/\s+/g, ' ').trim();
  if(s.includes('โทรไป') && s.includes('ไม่รับ') && (s.includes('เบอร์โทรสำรอง') || s.includes('เบอร์สำรอง'))) return true;
  if(s.includes('ขอเบอร์โทรสำรองหน่อย') || s.includes('ขอเบอร์สำรองหน่อย')) return true;
  return false;
}
function isAdminShiftPauseCommand(text){
  if(!text) return false;
  const s = normalizeText(String(text)).toLowerCase().trim();
  if(!s || s.length > 30) return false;
  return ['กะบ่าย','กะเช้า','กะดึก','กะเย็น'].some(function(w){ return s.includes(w); });
}
function isAdminNoFollowupHandover(text){
  if(!text) return false;
  const s = normalizeText(String(text)).toLowerCase().trim();
  if(!s) return false;
  const phrases = [
    'กะบ่าย','กะเช้า','กะดึก','กะเย็น',
    'รบกวนอย่าตอบกลับมา','อย่าตอบกลับมา','ไม่ต้องตอบกลับ',
    'ส่งต่อแอดมิน','แอดมินมาสรุป','แอดมินสรุปงาน'
  ];
  return phrases.some(function(p){ return s.includes(p); });
}
function isAdminAskSameAddress(text){
  if(!text) return false;
  const s = normalizeText(String(text)).toLowerCase();
  const phrases = [
    'ส่งที่เดิม','ที่เดิมไหม','ที่เดิมมั้ย','ที่เดิมมัย','ที่เดิมนะ',
    'ที่อยู่เดิมไหม','ที่อยู่เดิมมั้ย','ที่อยู่เดิมมัย','ที่อยู่เดิมนะ','ส่งที่อยู่เดิม','ใช้ที่อยู่เดิม','ตามที่อยู่เดิม',
    'ที่อยู่ตามนี้ไหม','ที่อยู่ตามนี้มั้ย','ที่อยู่นี้ไหม','ที่อยู่นี้มั้ย','ส่งตามนี้ไหม','ส่งตามนี้มั้ย',
    'ที่อยู่ถูกต้องไหม','ที่อยู่ถูกไหม','ส่งที่นี้ไหม','ส่งที่นี่ไหม'
  ];
  return phrases.some(function(p){ return s.includes(p); });
}
function isUseOldAddressRequest(text, looseInAddrStage){
  if(!text) return false;
  if(extractPhones(text).length > 0 || getPhoneLengthIssue(text) !== null) return false;
  if(addrMod.hasAddressMarker(text)) return false;
  const s = normalizeText(String(text)).toLowerCase().trim();
  if(!s) return false;
  // กันประโยคปฏิเสธหรือขอเปลี่ยนที่อยู่ใหม่
  const negWords = ['ไม่เอาที่เดิม','ไม่ใช่ที่เดิม','ไม่ส่งที่เดิม','ไม่ใช่ที่อยู่เดิม','เปลี่ยนที่อยู่','ที่อยู่ใหม่','ย้ายบ้าน','ย้ายที่อยู่','ส่งที่ใหม่'];
  if(negWords.some(function(w){ return s.includes(w); })) return false;
  const strictPhrases = [
    'ส่งที่เดิม','ส่งทีเดิม','ส่งที่เก่า','ส่งทีเก่า','ส่งตามเดิม','ส่งตามเก่า','ส่งบ้านเดิม','ส่งบ้านเก่า','ส่งอันเดิม','ส่งเหมือนเดิม','ส่งแบบเดิม','ส่งตามที่เดิม','ส่งตามที่อยู่เดิม','ส่งตามที่อยุ่เดิม','ส่งตามที่อยุเดิม','ส่งตามที่อนุ่เดิม',
    'ที่อยู่เดิม','ที่อยุ่เดิม','ที่อยุเดิม','ที่อนุ่เดิม','ที่อนุเดิม','ที่อยู่เดิม','ที่ยุเดิม','ทียุเดิม','ทีอยู่เดิม','ทีอยุ่เดิม','ทีอยุเดิม','ทีอนุ่เดิม','ทีอนุเดิม','ที่อยุ่เดีม','ที่อยู่เดีม','ที่เดิม','ทีเดิม','ที่เก่า','ทีเก่า',
    'ที่อยู่เก่า','ที่อยุ่เก่า','ที่อยุเก่า','ที่อนุ่เก่า','ที่อนุเก่า','ที่ยุเก่า','ทีอยู่เก่า','ทีอยุ่เก่า','บ้านเดิม','บ้านเก่า',
    'ใช้ที่อยู่เดิม','ใช้ที่อยุ่เดิม','ใช้ที่อยุเดิม','ใช้ที่อนุ่เดิม','ใช้ที่เดิม','ใช้ทีเดิม','เอาที่อยู่เดิม','เอาที่อยุ่เดิม','เอาที่เดิม','ตามที่อยู่เดิม','ตามที่อยุ่เดิม','ตามที่เดิม',
    'ม่องเก่า','หม่องเก่า','หม้องเก่า','บ่อนเก่า','หม่องเดิม','ม่องเดิม','บ่อนเดิม','ตี๋เก่า','ตี๋เดิม','ตี่เก่า','ตี่เดิม',
    'ส่งหม่องเก่า','ส่งม่องเก่า','ส่งบ่อนเก่า','ส่งตี๋เก่า','ส่งตี่เก่า','เอาหม่องเก่า','เอาม่องเก่า','เอาบ่อนเก่า',
    'ในแชทเก่า','ดูแชทเก่า','ดูประวัติเก่า','ตามแชทเก่า','แชทเก่า','มีที่อยู่แล้ว','ร้านมีที่อยู่แล้ว','ร้านน่าจะมีที่อยู่'
  ];
  if(strictPhrases.some(function(p){ return s.includes(p); })) return true;
  if(looseInAddrStage){
    const loosePhrases = [
      'เหมือนเดิม','ตามเดิม','อันเดิม','แบบเดิม','เหมือนรอบก่อน','เหมือนครั้งก่อน','เหมือนรอบที่แล้ว','เหมือนครั้งที่แล้ว',
      'เคยสั่งแล้ว','เคยสั่งไปแล้ว','เคยสั่งค่ะ','เคยสั่งคะ','เคยสั่งจ้า','เคยสั่งจ้ะ','เคยสั่งครับ','ลูกค้าเก่า','ลคเก่า','ลค.เก่า','ส่งมาเลยที่เดิม','เอาตามเดิม'
    ];
    if(loosePhrases.some(function(p){ return s.includes(p); })) return true;
  }
  return false;
}
function isMissingItemComplaint(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase();
  if(s.includes('เบอร์') && s.includes('ไม่ครบ')) return false;
  if(s.includes('โอนขาด') || s.includes('เงินขาด') || s.includes('ยอดขาด')) return false;
  const phrases = [
    'ได้ของไม่ครบ','ของไม่ครบ','ได้ไม่ครบ','สินค้าไม่ครบ','ชุดไม่ครบ','ส่งไม่ครบ','ส่งมาไม่ครบ','แพคไม่ครบ','แพ็คไม่ครบ','รับไม่ครบ','ได้รับไม่ครบ','ของขาด',
    'ขาดไป','ขาด 1','ขาด1','ขาด 2','ขาด2','ขาด 3','ขาด3','ขาดตัวนึง','ขาดชุดนึง','ขาดหนึ่งตัว','ขาดหนึ่งชุด','ได้ขาด','มาไม่ครบ'
  ];
  if(phrases.some(function(p){ return s.includes(p); })) return true;
  if(s.includes('ไม่ครบ') && !s.includes('เบอร์')) return true;
  if(/สั่ง\s*\d+\s*(?:ชุด|ตัว)?\s*(?:แต่)?ได้(?:แค่)?\s*\d+/.test(s)) return true;
  return false;
}
function isWrongOrDefectComplaint(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase();
  // กันคำถามก่อนซื้อทั่วไป เช่น ผ้าขาดง่ายไหม / ซักแล้วขาดไหม / ใส่ไม่ได้คืนได้ไหม และกันคำว่า "ส่งเบอร์ผิด/ส่งที่อยู่ผิด"
  if(isNotFitReturnQuestion(text)) return false;
  if((s.includes('เบอร์') || s.includes('ที่อยู่')) && !s.includes('สี') && !s.includes('ลาย') && !s.includes('ชุด') && !s.includes('ตำหนิ') && !s.includes('ชำรุด')) return false;
  const strongPhrases = [
    'ส่งผิดลาย','ส่งผิดสี','ส่งผิดแบบ','ส่งผิดชุด','ส่งผิดตัว','ส่งผิด','ส่งมาผิด','ส่งสีมาผิด','ส่งลายมาผิด','ส่งชุดมาผิด','ส่งของมาผิด',
    'ได้ผิดลาย','ได้ผิดสี','ได้ผิดแบบ','ได้ผิดชุด','ได้ผิดตัว','ได้สีผิด','ได้ลายผิด','ได้ชุดผิด','ได้ตัวผิด','ได้ของผิด','ได้มาผิด','มาผิดสี','มาผิดลาย','มาผิดแบบ','มาผิดชุด',
    'ได้ไม่ตรงที่สั่ง','ไม่ตรงที่สั่ง','ไม่ตรงกับที่สั่ง','ไม่ตรงตามที่สั่ง','ไม่เหมือนที่สั่ง','ไม่ใช่ที่สั่ง','ไม่ใช่สีที่สั่ง','ไม่ใช่ลายที่สั่ง','ไม่ใช่ตัวที่สั่ง','ไม่ใช่ชุดที่สั่ง',
    'ผิดลาย','ผิดสี','ผิดแบบ','ผิดชุด','ผิดตัว','สลับลาย','สลับสี','ลายผิด','สีผิด','คนละสี','คนละลาย','คนละแบบ','คนละชุด','คนละตัว','สีไม่ตรง','ลายไม่ตรง',
    'ไม่ได้สั่งลายนี้','ไม่ได้สั่งสีนี้','ไม่ได้สั่งตัวนี้','ไม่ได้สั่งชุดนี้','ไม่ได้สั่งอันนี้','ไม่ได้สั่งแบบนี้',
    'สีนี้ไม่ได้สั่ง','ลายนี้ไม่ได้สั่ง','ตัวนี้ไม่ได้สั่ง','ชุดนี้ไม่ได้สั่ง','อันนี้ไม่ได้สั่ง','แบบนี้ไม่ได้สั่ง','สีนี่ไม่ได้สั่ง','ลายนี่ไม่ได้สั่ง',
    'มีตำหนิ','สินค้ามีตำหนิ','ของมีตำหนิ','ชุดมีตำหนิ','ตำหนิ',
    'สินค้าชำรุด','ของชำรุด','ชุดชำรุด','ชำรุด','ของพัง','สินค้าพัง','ของเสียหาย','สินค้าเสียหาย',
    'เย็บขาด','รอยขาด','ขาดเป็นรู','ตะเข็บแตก','ตะเข็บหลุด','ด้ายหลุด','ยางยืดขาด','มีรู'
  ];
  if(strongPhrases.some(function(p){ return s.includes(p); })) return true;
  // จับกรณีพิมพ์ตก/พิมพ์เกิน เช่น "ส่งีสีมาผิดไหมค่ะ", "สีนี่ไม่ใด้สั่ง", "ส่งมาใหผิด"
  if(/ส่ง.{0,12}ผิด/.test(s)) return true;
  if(/(?:สี|ลาย|ตัว|ชุด|อัน|แบบ)(?:นี้|นี่).{0,6}ไม่(?:ได้|ใด้|ได)สั่ง/.test(s)) return true;
  if(/ไม่(?:ได้|ใด้|ได)สั่ง.{0,8}(?:สี|ลาย|ตัว|ชุด|อัน|แบบ)(?:นี้|นี่)/.test(s)) return true;
  if(/(?:ได้|รับ|ส่ง|มา).{0,10}(?:ผิดสี|ผิดลาย|ผิดแบบ|ผิดชุด|ผิดตัว|มาผิด)/.test(s)) return true;
  const isAskingQ = /(?:ไหม|มั้ย|มัย|ป่าว|เปล่า|หรือเปล่า|รึเปล่า|\?)/.test(s);
  if(!isAskingQ){
    const sClean = s.replace(/ไม่ขาด|ไม่เปื้อน|ไม่เลอะ/g, '');
    const defectWords = ['ผ้าขาด','ชุดขาด','เปื้อน','เลอะ','สกปรก'];
    if(defectWords.some(function(w){ return sClean.includes(w); })) return true;
  }
  return false;
}
function hasComplaintHint(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase().trim();
  if(s.length < 4) return false;
  const hints = ['ผิด','ไม่ได้สั่ง','ไม่ใด้สั่ง','ไม่ไดสั่ง','ไม่ครบ','ขาด','ตำหนิ','ชำรุด','พัง','เปื้อน','เลอะ','สลับ','ไม่ตรง','คนละ','ไม่ใช่ที่สั่ง','ไม่เหมือนที่สั่ง','เย็บ','ตะเข็บ','ด้าย'];
  return hints.some(function(h){ return s.includes(h); });
}
function isAdminClaimMessage(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase();
  if(s.includes('***') && s.includes('เคลม')) return true;
  const phrases = [
    'จัดส่งให้ใหม่','ส่งให้ใหม่','ส่งเคลม','รายการเคลม','ชุดที่เหลืออีก',
    'ขาดเดรส','ขาดชุดนอน','ขาดกระโจม','ส่งเพิ่มให้ใหม่','ส่งตามไปให้'
  ];
  return phrases.some(function(p){ return s.includes(p); });
}
function isActiveClaimWindow(order){
  if(!order) return false;
  if(order.stage === 'await_claim_evidence') return true;
  if(order.isClaimCase && order.claimActiveAt && (Date.now() - Number(order.claimActiveAt) < cfg.CLAIM_WINDOW_MS)) return true;
  return false;
}
function isExplicitNewPurchaseDuringClaim(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase();
  return ['สั่งซื้อเพิ่ม','สั่งซื้อใหม่','ขอสั่งซื้อเพิ่ม','ขอสั่งซื้อใหม่','สั่งรอบใหม่','ซื้อเพิ่มอีก'].some(function(w){ return s.includes(w); });
}
function isClaimAdjustmentMessage(text){
  if(!text) return false;
  if(extractCodes(text).length > 0 || !!extractQty(text) || extractMultiStyleQty(text).totalQty > 0 || extractColors(text).length > 0 || extractExcludedColors(text).length > 0) return true;
  const s = normalizeText(text).toLowerCase();
  return /(?:ขอเป็น|เปลี่ยนเป็น|ขอเปลี่ยน|ขอแก้|แก้ไข|แขนระบาย|คอกลม|เดรส|กระโจม|กะโจม|คละสี|สีอ่อน|สีเข้ม|ไม่เอาสี|ที่อยู่ใหม่|เปลี่ยนที่อยู่)/.test(s);
}
function isWantChooseColorQuestion(text){
  if(!text) return false;
  // ถ้าลูกค้าระบุรหัสสินค้าหรือชื่อสีที่เลือกมาแล้ว หรือส่งที่อยู่/เบอร์มาแล้ว -> ให้ไปเข้า Flow ปกติ
  if(extractCodes(text).length > 0 || extractColors(text).length > 0) return false;
  if(addrMod.hasAddressMarker(text) || extractPhones(text).length > 0) return false;
  if(isMissingItemComplaint(text) || isWrongOrDefectComplaint(text) || isTrackingQuestion(text) || isReceivedOrderFeedback(text) || isReturnedOrRejectedParcelNotice(text)) return false;
  const s = normalizeText(text).toLowerCase().trim();
  if(!s) return false;
  // ไม่ไปชนกับข้อ 23 ("ขอเลือกก่อน") หรือข้อ 50 ("ขอดูสี")
  if(s.includes('ขอเลือกก่อน') || s.includes('ขอเลีอกก่อน') || s.includes('เลือกก่อนแล้วจะตอบ') || s.includes('ขอดูสี')) return false;
  const phrases = [
    'ไม่ให้เลือกสี','ไม่ได้เลือกสี','ห้ามเลือกสี','ไม่ให้เลือกลาย','ไม่ได้เลือกลาย','ห้ามเลือกลาย',
    'อยากเลือกสี','ขอเลือกสี','จะเลือกสี','ต้องการเลือกสี','อยากเลือกลาย','ขอเลือกลาย','จะเลือกลาย','ต้องการเลือกลาย',
    'เลือกสีเอง','เลือกลายเอง','เลือกสีได้ไหม','เลือกสีได้มั้ย','เลือกสีได้มัย','เลือกสีได้ป่าว','เลือกสีได้เปล่า','เลือกสีได้หรือเปล่า','เลือกสีได้รึเปล่า',
    'เลือกลายได้ไหม','เลือกลายได้มั้ย','เลือกลายได้มัย','เลือกลายได้ป่าว','เลือกลายได้เปล่า','เลือกลายได้หรือเปล่า','เลือกลายได้รึเปล่า',
    'ให้เลือกสีไหม','ให้เลือกสีมั้ย','ให้เลือกสีมัย','ให้เลือกสีหรือ','ให้เลือกสีหรอ','ให้เลือกสีป่าว','ให้เลือกสีเปล่า',
    'ให้เลือกลายไหม','ให้เลือกลายมั้ย','ให้เลือกลายมัย','ให้เลือกลายหรือ','ให้เลือกลายหรอ','ให้เลือกลายป่าว','ให้เลือกลายเปล่า',
    'เลือกสียังไง','เลือกสีอย่างไร','เลือกสียังงัย','เลือกลายยังไง','เลือกลายอย่างไร','เลือกลายยังงัย',
    'สามารถเลือกสี','สามารถเลือกลาย'
  ];
  return phrases.some(function(p){ return s.includes(p); });
}
function isStockAvailabilityQuestion(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase().trim();
  if(!s) return false;
  // ข้ามคำถามที่มีสคริปต์เฉพาะอยู่แล้ว (ปลายทาง / ค่าส่ง / แขน / กางเกง / โปร / ไซส์ / กระโจมอก / กี่สี)
  if(isCodFeeQuestion(text) || isCodAvailabilityQuestion(text) || isNotFitReturnQuestion(text) || isFabricQuestion(text) || isSizeQuestion(text) || isShopLocationQuestion(text) || isDeliveryDaysQuestion(text) || isShipDateQuestion(text) || isTrackingQuestion(text)) return false;
  if(s.includes('ค่าส่ง') || s.includes('ปลายทาง') || s.includes('กางเกง') || s.includes('หน้าร้าน') || s.includes('กระเป๋า') || s.includes('โปร') || s.includes('189') || hasOldPromo239Mention(text) || s.includes('กระโจม') || s.includes('กะโจม')) return false;
  if(s.includes('มีสีอะไร') || s.includes('มีกี่สี') || s.includes('มีกีสี') || s.includes('มีกี่ลาย') || s.includes('มีกีลาย') || s.includes('มีอะไรบ้าง') || s.includes('มีแขน')) return false;
  // ข้อ 3 เดิม ("ไม่มีสีชมพูหรือค่ะ แบบระบายแขน") ปล่อยให้ 7.16 เดิมจัดการต่อ
  if(s.includes('ไม่มีสี')) return false;
  const directStockPhrases = [
    'มีของไหม','มีของมั้ย','มีของมัย','มีของป่าว','มีของเปล่า','มีของหรือเปล่า','มีของรึเปล่า','มีของพร้อมส่งไหม','มีของพร้อมส่งมั้ย','พร้อมส่งไหม','พร้อมส่งมั้ย',
    'ยังมีของไหม','ยังมีของมั้ย','ยังมีของมัย','ยังมีของอยู่ไหม','ยังมีของอยู่มั้ย','มีสต็อกไหม','มีสต๊อกไหม','มีสตอกไหม',
    'ยังมีไหม','ยังมีมั้ย','ยังมีมัย','ยังมีอยู่ไหม','ยังมีอยู่มั้ย','ยังเหลือไหม','ยังเหลือมั้ย','เหลือไหม','เหลือมั้ย','หมดหรือยัง','หมดรึยัง','หมดยัง'
  ];
  if(directStockPhrases.some(function(p){ return s.includes(p); })) return true;
  const hasAskEnd = /(?:ไหม|มั้ย|มัย|ป่าว|เปล่า|หรือเปล่า|รึเปล่า|\?)/.test(s);
  const hasProdOrColorOrCode = extractColors(text).length > 0 || extractCodes(text).length > 0 || s.includes('ลาย') || s.includes('สี') || s.includes('ชุด') || s.includes('รหัส');
  if(hasAskEnd && hasProdOrColorOrCode && (s.includes('มีของ') || s.includes('มีสินค้า') || s.includes('มีลาย') || s.includes('มีแบบ') || s.includes('มีตัวนี้') || s.includes('มีชุดนี้') || /สี[ก-ฮ]+\s*มี(?:ไหม|มั้ย|มัย|ป่าว|เปล่า)/.test(s))){
    return true;
  }
  return false;
}
function isNeedsAdminDirect(text){
  if(!text) return false;
  const s = normalizeText(text).toLowerCase();
  const phrases = [
    'ขอคืนเงิน','คืนเงิน','โอนเงินคืน','ขอเปลี่ยนสินค้า','ขอเปลี่ยนชุด','ขอคืนสินค้า','ขอคืนของ',
    'คุยกับแอดมิน','คุยกับคน','ขอคุยกับเจ้าของ','ติดต่อแอดมิน','เรียกแอดมิน','แอดมินตัวจริง'
  ];
  return phrases.some(function(p){ return s.includes(p); });
}
function isAiCantAnswerReply(text){
  if(!text) return true;
  const raw = String(text).trim();
  if(!raw) return true;
  if(raw.toUpperCase().includes('[CANT_ANSWER]')) return true;
  const s = normalizeText(raw).toLowerCase();
  const signals = [
    'เน็ตบอทสะดุด','ไม่ทราบข้อมูล','ไม่มีข้อมูล','รอแอดมิน','ให้แอดมิน','สอบถามแอดมิน','ติดต่อแอดมิน',
    'ไม่สามารถตอบได้','ตอบไม่ได้','ขอตรวจสอบกับแอดมิน','ขอเช็คกับแอดมิน','ขอเช็กกับแอดมิน',
    'ไม่แน่ใจข้อมูล'
  ];
  return signals.some(function(w){ return s.includes(w); });
}
function buildOrderConfirmBubbles(order, opts){
  if(!order) return [cfg.ASK_ADDRESS_ONLY_REPLY];
  const qty = Number(order.qty || 0) || ((order.codes ? order.codes.length : 0) + (order.colors ? order.colors.length : 0) + (order.dressColors ? order.dressColors.length : 0) + (order.ruffleQty || 0) + (order.dressQty || 0) + (order.krajomQty || 0));
  if(qty <= 0) return [cfg.ASK_ADDRESS_ONLY_REPLY];
  const isRem = !!(opts && opts.useRemote && order.remote);
  const calc = calcOrderTotal(Object.assign({}, order, { qty: qty }), isRem);
  const prodLine = formatCodesByProduct(order.codes, order.colors, order);
  const freeTxt = (qty >= 4 && !isRem) ? 'ส่งฟรีจ้า' : 'จ้า';
  const remTxt = isRem ? ' (รวมพื้นที่ห่างไกล +50.-)' : '';
  const lead = (opts && opts.lead) ? (String(opts.lead).trim() + '\n') : '';
  const extraNote = (opts && opts.extraNote) ? ('\n\n' + String(opts.extraNote).trim()) : '';
  const bubble1 = lead + prodLine + ' รวม ' + qty + ' ชุด = ' + calc.total + '.-' + freeTxt + remTxt + extraNote;
  return [bubble1, cfg.ORDER_CONFIRM_Q];
}
function isOrderConfirmWrongOnly(text){
  if(!text) return false;
  if(extractCodes(text).length > 0 || extractColors(text).length > 0 || !!extractQty(text) || extractMultiStyleQty(text).totalQty > 0) return false;
  if(extractPhones(text).length > 0 || addrMod.hasAddressMarker(text)) return false;
  const s = normalizeText(String(text)).trim().toLowerCase();
  if(!s) return false;
  const wrongSignals = ['ไม่ถูก','ไม่ถุก','ผิด','ไม่ใช่','ไม่ตรง','ไม่ครบ','ขาดไป','เกินไป','ขอแก้','แก้ไข','เปลี่ยน','ยกเลิกอัน'];
  return wrongSignals.some(function(w){ return s.includes(w); });
}
function hasExplicitOrderConfirmWithAddress(text){
  if(!text) return false;
  const lines = normalizeText(String(text)).split('\n').map(function(x){ return x.trim(); }).filter(Boolean);
  for(const ln of lines){
    if(extractPhones(ln).length > 0 || addrMod.hasAddressMarker(ln)) continue;
    if(isPhoneConfirmYes(ln) || isBareConfirm(ln)) return true;
  }
  const firstLn = lines[0] || '';
  if(/^(?:ถูก(?:ต้อง)?|ถุก(?:ต้อง)?|ใช่|โอเค|โอเคร|ok|ตกลง|ตามนี้|ยืนยัน)(?:ค่ะ|คะ|ครับ|คับ|จ้า|จ้ะ|ค่า)?(?:\s|$)/i.test(firstLn)){
    return true;
  }
  return false;
}
function buildPendingStageFollowup(order){
  if(!order) return null;
  if(order.stage === 'await_phone'){
    return 'ขอเบอร์โทรและเบอร์โทรสำรองด้วยจ้าคุณพี่ 🙏';
  }
  if(order.stage === 'await_address_detail' && order.missingAddrFields && order.missingAddrFields.length){
    return addrMod.formatMissingAddressReply(order.missingAddrFields);
  }
  if(order.stage === 'await_order_confirm'){
    return buildOrderConfirmBubbles(order);
  }
  if(order.stage === 'await_address'){
    return cfg.ASK_ADDRESS_ONLY_REPLY;
  }
  if(order.stage === 'await_address_after_transfer'){
    const hasItems = (order.qty && order.qty > 0) || (order.codes && order.codes.length) || (order.colors && order.colors.length) || (order.dressColors && order.dressColors.length) || (order.krajomQty && order.krajomQty > 0);
    if(hasItems){
      const qtyPaid = order.qty || 1;
      const prodPaid = formatCodesByProduct(order.codes, order.colors, order);
      return prodPaid + ' รวม ' + qtyPaid + ' ชุด โอนแล้ว\n\nรบกวนขอ\nชื่อ \nเบอร์โทรและเบอร์โทรสำรอง \nที่อยู่จร้า📬😘';
    }
    return 'รบกวนขอ\nชื่อ \nเบอร์โทรและเบอร์โทรสำรอง \nที่อยู่จร้า📬😘';
  }
  if(order.stage === 'await_address_image_confirm'){
    return addrMod.buildAddressConfirmBubbles(order);
  }
  if(order.stage === 'await_address_correction'){
    return cfg.ADDRESS_IMAGE_REASK_REPLY;
  }
  if(order.stage === 'await_phone_confirm' && order.phone){
    return buildPhoneConfirmBubbles(order.phone);
  }
  if(order.stage === 'await_phone_choose'){
    return 'คุณพี่ใช้เบอร์ไหนนะจ้ะ';
  }
  if(order.stage === 'await_payment'){
    return order.remote ? 'คุณพี่สะดวกไหมจ้ะ🥹🥹' : 'คุณพี่สะดวกปลายทางหรือโอนดีจ้ะ😘';
  }
  if(order.stage === 'await_transfer_slip' || order.stage === 'await_transfer_confirm'){
    return cfg.ASK_SLIP_REPLY;
  }
  if(order.stage === 'await_code_prefix'){
    return cfg.ASK_PREFIX_REPLY;
  }
  if(order.stage === 'await_code_prefix_confirm' && order.pendingPrefix){
    return order.pendingPrefix + ' ทุกรหัสถูกไหมจ้ะ';
  }
  if(order.stage === 'await_tracking_phone'){
    return 'รบกวนขอเบอร์โทรที่ใช้สั่งซื้อหน่อยจ้า เดี๋ยวทางร้านรีบเช็คพัสดุให้เลยค่า😘';
  }
  if(order.stage === 'await_tracking_phone_confirm' && (order.trackingOldPhone || order.phone)){
    return buildPhoneConfirmBubbles(order.trackingOldPhone || order.phone);
  }
  if(order.stage === 'await_tracking_new_phone'){
    return 'รบกวนแจ้งเบอร์โทรที่ถูกต้องมาให้ทางร้านหน่อยจ้าคุณพี่ เดี๋ยวทางร้านแก้ในระบบให้ค่า🙏';
  }
  if(order.stage === 'await_tracking_new_phone_confirm' && order.pendingNewTrackingPhone){
    return buildPhoneConfirmBubbles(order.pendingNewTrackingPhone);
  }
  return null;
}
function normalizeForDedup(txt){
  return String(txt || '').replace(/\s+/g, '').trim();
}
function isPureGreetingForFastDelay(text, history){
  if(!text) return false;
  const s = normalizeText(text).trim().toLowerCase();
  if(!s) return false;
  if(isTrackingQuestion(text) || hasTrackingHint(text) || isMissingItemComplaint(text) || isWrongOrDefectComplaint(text) || isNeedsAdminDirect(text) || isStockAvailabilityQuestion(text) || hasComplaintHint(text) || isReceivedOrderFeedback(text) || isReturnedOrRejectedParcelNotice(text) || isWantChooseColorQuestion(text) || !!isOldPromo189Question(text) || isStylePriceQuestion(text)) return false;
  if(extractCodes(text).length > 0 || extractPhones(text).length > 0 || addrMod.hasAddressMarker(text)) return false;
  if(detectStylePhotoRequest(text) || isWantImagesRepeat(text)) return true;
  if((!history || history.length === 0) && s.length <= 20 && !extractQty(text) && extractColors(text).length === 0) return true;
  return false;
}

// ===== เพิ่มจากตัว 494 (ไม่ลบของเก่าใน 690) =====
function displayCode(code){
  if(!code) return code;
  const s = String(code).trim().toUpperCase();
  if(s[0] === 'D') return '\u0E14' + s.slice(1);
  return s;
}

function displayCodes(codes){
  if(!codes || !codes.length) return '';
  return codes.map(displayCode).join(' + ');
}

function isCODChoice(lower){
  if(!lower) return false;
  return isCOD(lower);
}

Object.assign(exports, {
  thaiNumMap,
  normalizeText,
  stripPhonesFromText,
  extractPhones,
  getPhoneLengthIssue,
  phoneErrorReply,
  hasIncompletePhone,
  isIncompleteDigitsOnly,
  formatPhone,
  mapCodeLetter,
  stripNonCodeNoise,
  extractCodes,
  extractBareNumberCodes,
  extractCodeReplacement,
  extractKrajomOrder,
  EXCLUDE_CONCRETE_COLORS,
  EXCLUDE_TONE_WORDS,
  parseExcludedColorInfo,
  extractExcludedColors,
  stripExcludedColorClauses,
  extractColorNotes,
  applyColorNotesToOrder,
  normalizeCode,
  normalizePreferredType,
  getMissingCodesCount,
  formatCodesByProduct,
  isReplaceOrder,
  isAddMore,
  extractQty,
  parseThaiOrArabicQty,
  mapStyleTokenToKey,
  extractMultiStyleQty,
  isCOD,
  isTransfer,
  isBareConfirm,
  isPhoneConfirmYes,
  isNotFitReturnQuestion,
  isTrueToPicQuestion,
  isCanOpenParcelQuestion,
  extractColors,
  isSleevelessOrRuffleStyle,
  isSleevedDressStyle,
  applyPreferredStyleToOrder,
  getSpecificSizeReply,
  isSizeQuestion,
  isSameLengthQuestion,
  isFabricQuestion,
  isReviewOrTruePicQuestion,
  isShopLocationQuestion,
  isDeliveryDaysQuestion,
  isShipDateQuestion,
  THAI_SHORT_MONTHS,
  formatThaiShortDate,
  formatThaiDateKey,
  isOrderedToday,
  isTrackingQuestion,
  hasTrackingHint,
  extractTrackingNumber,
  detectCourierName,
  isAdminCourierCallCheck,
  isAdminTrackingMessage,
  isLastModelTracking,
  PHONE_CONFIRM_PROMPT,
  buildPhoneConfirmBubbles,
  buildTrackingPhoneConfirmText,
  isWrongPhoneText,
  classifyCourierCallReply,
  isNotHomeQuestion,
  isCodFeeQuestion,
  isCodAvailabilityQuestion,
  isPriceOrDetailQuestion,
  hasPriceAskKeyword,
  isStylePriceQuestion,
  isStyleRecommendationQuestion,
  isReturnedOrRejectedParcelNotice,
  isReceivedOrderFeedback,
  isAlreadyTransferredNotice,
  getReceivedOrderReply,
  extractCustomerMentionedTotal,
  isStandaloneNameInput,
  isAlreadySentInfoPhrase,
  mergeCustomerName,
  isBargainOrWholesaleQuestion,
  hasOldPromo239Mention,
  isOldPromo189Question,
  buildOldPromoPushbackBubbles,
  isSilentAfterDone,
  isShortAckOrPoliteStatement,
  isCustomerDeclineOrder,
  isAiFarewellOrDeclineReply,
  isExplicitNewOrderAfterDone,
  hasPostDoneActionOrQuestion,
  isClearPostDoneStatement,
  isStickerOrEmojiOnly,
  isWantImagesRepeat,
  detectStylePhotoRequest,
  isShowSelectedPhotosQuestion,
  isRemote,
  calcTotal,
  calcOrderTotal,
  productNameFromCodes,
  formatOrderSummary,
  isAdminPhoneConfirmedEcho,
  isAdminMissedCallAskBackupEcho,
  isAdminShiftPauseCommand,
  isAdminNoFollowupHandover,
  isAdminAskSameAddress,
  isUseOldAddressRequest,
  isMissingItemComplaint,
  isWrongOrDefectComplaint,
  hasComplaintHint,
  isAdminClaimMessage,
  isActiveClaimWindow,
  isExplicitNewPurchaseDuringClaim,
  isClaimAdjustmentMessage,
  isWantChooseColorQuestion,
  isStockAvailabilityQuestion,
  isNeedsAdminDirect,
  isAiCantAnswerReply,
  buildOrderConfirmBubbles,
  isOrderConfirmWrongOnly,
  hasExplicitOrderConfirmWithAddress,
  buildPendingStageFollowup,
  normalizeForDedup,
  isPureGreetingForFastDelay,
  displayCode,
  displayCodes,
  isCODChoice
});
