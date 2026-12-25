const express = require('express');
const app = express();
app.use(express.json());

const PAGE_ACCESS_TOKEN = process.env.PAGE_ACCESS_TOKEN;
const VERIFY_TOKEN = process.env.VERIFY_TOKEN;
const UPSTASH_URL = process.env.UPSTASH_REDIS_REST_URL;
const UPSTASH_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN;

const BASE = 'https://raw.githubusercontent.com/phatchareephon74-bit/bot-chudnon/main/images';

const A = ['a09','a11','a17','a21','a29','a38','a49','a54','a77','a79','a83','a85','a87','a90','a93','a97','a105','a107','a109','a111','a113','a115','a117','a119'];
const B = ['b01','b03','b13','b21','b23'];
const D = ['d01','d03','d05','d07','d09','d11','d13','d21','d23','d25','d31','d33','d35','d37','d53','d55','d57','d67','d71','d73','d77','d85','d87','d89'];
const SINGLES = ['dressmix','krajom1','review1','review2','review3','review4'];
const ALL_IMAGES = [...A, ...B, ...D, ...SINGLES];

const MSG1 = `ชุดนอนแขนระบาย ✅
ผ้านิ่มใส่สบาย สีไม่ตก 
▶ มีกระเป๋า 2 ข้างใส่ของได้จริง
▶ อกฟรีไซส์ 34 ยืดได้ถึง 52 นิ้ว
▶ ความยาว 42 นิ้ว 

2 ชุด 69×2=138 +ค่าส่ง 50.-
4 ชุด 69×4=276.- ส่งฟรี💥
10 ชุด 69×10=690.-ส่งฟรี💥💥
ปลายทางไม่บวกเพิ่ม✅

ด่วน❗❗สินค้ามีจำนวนจำกัด`;

const MSG2 = `คละรวมกันได้นะจ้ะ❤❤
▶ ชุดกระโจมอก 60.-
▶ ชุดนอนแขนระบาย 69.-
▶ ชุดเดรสคอกลม 69.-

4 ชุดขึ้นไปส่งฟรี ✅💥`;

const MSG3 = `คุณพี่รับกี่ชุดดีจ้ะ😘`;

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

let lastPageId = 'ยังไม่มีข้อความเข้า';
let lastSenderId = 'ยังไม่มีข้อความเข้า';
let stats = { received: 0, sent: 0, skipped: 0 };

const sending = new Set();
const memoryFallback = new Map();
const attachmentCache = new Map();

function shortId(id){ return String(id).slice(-4); }

console.log('Memory configured:', !!(UPSTASH_URL && UPSTASH_TOKEN));

async function tryClaim(pageId, senderId) {
  const tag = `Page: ${pageId} Sender: ${senderId} [...${shortId(senderId)}]`;
  if (sending.has(senderId)) {
    console.log(`Skip - already sending | ${tag}`);
    return false;
  }
  if (UPSTASH_URL && UPSTASH_TOKEN) {
    try {
      const res = await fetch(`${UPSTASH_URL}/set/sent:${senderId}/1/EX/259200/NX`, {
        headers: { Authorization: `Bearer ${UPSTASH_TOKEN}` }
      });
      const data = await res.json();
      console.log(`Redis claim | ${tag} |`, JSON.stringify(data));
      if (data.result === 'OK') {
        sending.add(senderId);
        stats.sent++;
        return true;
      }
      if (data.error) {
        console.log(`Redis SET error, checking with GET | ${tag} |`, JSON.stringify(data));
        const getRes = await fetch(`${UPSTASH_URL}/get/sent:${senderId}`, {
          headers: { Authorization: `Bearer ${UPSTASH_TOKEN}` }
        });
        const getData = await getRes.json();
        console.log(`Redis get | ${tag} |`, JSON.stringify(getData));
        if (getData.result === null || getData.result === undefined) {
          await fetch(`${UPSTASH_URL}/set/sent:${senderId}/1/EX/259200`, {
            headers: { Authorization: `Bearer ${UPSTASH_TOKEN}` }
          });
          sending.add(senderId);
          stats.sent++;
          return true;
        }
        console.log(`Skip - already sent in 72h, extend timer | ${tag}`);
        stats.skipped++;
        await fetch(`${UPSTASH_URL}/expire/sent:${senderId}/259200`, {
          headers: { Authorization: `Bearer ${UPSTASH_TOKEN}` }
        });
        return false;
      }
      console.log(`Skip - already sent in 72h, extend timer | ${tag}`);
      stats.skipped++;
      await fetch(`${UPSTASH_URL}/expire/sent:${senderId}/259200`, {
        headers: { Authorization: `Bearer ${UPSTASH_TOKEN}` }
      });
      return false;
    } catch (e) {
      console.log(`Redis claim error | ${tag} |`, e.message);
    }
  }
  const last = memoryFallback.get(senderId);
  if (last && Date.now() - last < 259200000) {
    console.log(`Skip - already sent in 72h (memory) | ${tag}`);
    stats.skipped++;
    memoryFallback.set(senderId, Date.now());
    return false;
  }
  memoryFallback.set(senderId, Date.now());
  sending.add(senderId);
  stats.sent++;
  return true;
}

async function getCachedAttachmentId(cacheKey) {
  if (attachmentCache.has(cacheKey)) return attachmentCache.get(cacheKey);
  if (UPSTASH_URL && UPSTASH_TOKEN) {
    try {
      const res = await fetch(`${UPSTASH_URL}/get/${encodeURIComponent(cacheKey)}`, {
        headers: { Authorization: `Bearer ${UPSTASH_TOKEN}` }
      });
      const data = await res.json();
      if (data.result) {
        attachmentCache.set(cacheKey, data.result);
        return data.result;
      }
    } catch (e) {
      console.log(`Redis get img error [${cacheKey}]:`, e.message);
    }
  }
  return null;
}

async function saveCachedAttachmentId(cacheKey, attachmentId) {
  if (!attachmentId) return;
  attachmentCache.set(cacheKey, attachmentId);
  if (UPSTASH_URL && UPSTASH_TOKEN) {
    try {
      // เก็บ attachment_id ไว้ 30 วัน (2592000 วินาที)
      await fetch(`${UPSTASH_URL}/set/${encodeURIComponent(cacheKey)}/${encodeURIComponent(attachmentId)}/EX/2592000`, {
        headers: { Authorization: `Bearer ${UPSTASH_TOKEN}` }
      });
    } catch (e) {
      console.log(`Redis set img error [${cacheKey}]:`, e.message);
    }
  }
}

async function deleteCachedAttachmentId(cacheKey) {
  attachmentCache.delete(cacheKey);
  if (UPSTASH_URL && UPSTASH_TOKEN) {
    try {
      await fetch(`${UPSTASH_URL}/del/${encodeURIComponent(cacheKey)}`, {
        headers: { Authorization: `Bearer ${UPSTASH_TOKEN}` }
      });
    } catch (e) {
      console.log(`Redis del img error [${cacheKey}]:`, e.message);
    }
  }
}

async function sendText(senderId, text) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(`https://graph.facebook.com/v21.0/me/messages?access_token=${PAGE_ACCESS_TOKEN}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recipient: { id: senderId }, message: { text } })
      });
      const data = await res.json();
      if (data.error) throw new Error(JSON.stringify(data.error));
      console.log(`SendText OK [...${shortId(senderId)}] attempt ${attempt}:`, text.slice(0, 30));
      return data;
    } catch (e) {
      console.log(`SendText fail [...${shortId(senderId)}] attempt ${attempt}:`, e.message);
      await sleep(1500);
    }
  }
  console.log(`SendText GIVE UP [...${shortId(senderId)}]`);
}

async function sendImageByAttachmentId(senderId, attachmentId) {
  const res = await fetch(`https://graph.facebook.com/v21.0/me/messages?access_token=${PAGE_ACCESS_TOKEN}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      recipient: { id: senderId },
      message: { attachment: { type: 'image', payload: { attachment_id: attachmentId } } }
    })
  });
  const data = await res.json();
  if (data.error) throw new Error(JSON.stringify(data.error));
  return data;
}

async function sendImageByUrl(senderId, url) {
  const res = await fetch(`https://graph.facebook.com/v21.0/me/messages?access_token=${PAGE_ACCESS_TOKEN}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      recipient: { id: senderId },
      message: { attachment: { type: 'image', payload: { url, is_reusable: true } } }
    })
  });
  const data = await res.json();
  if (data.error) throw new Error(JSON.stringify(data.error));
  return data;
}

async function sendImage(pageId, senderId, code) {
  const cacheKey = `img_fb:${pageId}:${code}`;

  // 1. ลองส่งจาก attachment_id ที่จำไว้ก่อน (เร็วมากและไม่ดึงไฟล์ผ่าน Render)
  const cachedId = await getCachedAttachmentId(cacheKey);
  if (cachedId) {
    try {
      await sendImageByAttachmentId(senderId, cachedId);
      console.log(`SendImage Cache OK [${code}] -> [...${shortId(senderId)}]`);
      return;
    } catch (e) {
      console.log(`SendImage Cache failed [${code}] -> [...${shortId(senderId)}]:`, e.message);
      await deleteCachedAttachmentId(cacheKey);
    }
  }

  // 2. ถ้ายังไม่มีในแคช ส่งแบบ URL ตรงๆ (ลองสูงสุด 3 รอบ ไม่โหลดไฟล์ผ่าน Render)
  const url = `${BASE}/${code}.jpg`;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const data = await sendImageByUrl(senderId, url);
      if (data.attachment_id) {
        await saveCachedAttachmentId(cacheKey, data.attachment_id);
      }
      console.log(`SendImage URL OK [${code}] attempt ${attempt} -> [...${shortId(senderId)}]`);
      return;
    } catch (e) {
      console.log(`SendImage URL failed attempt ${attempt} [${code}] -> [...${shortId(senderId)}]:`, e.message);
      if (attempt < 3) await sleep(1500);
    }
  }
  console.log(`SendImage GIVE UP [${code}] -> [...${shortId(senderId)}]`);
}

async function sendAll(pageId, senderId) {
  const tag = `Page: ${pageId} Sender: ${senderId} [...${shortId(senderId)}]`;
  console.log(`Start sending | ${tag}`);
  console.log(`Total to send [...${shortId(senderId)}]: ${ALL_IMAGES.length} images, batch 4 at a time`);
  // ส่งทีละ 4 รูป พร้อมกัน แล้วพัก แล้วต่อชุดถัดไป
  for (let i = 0; i < ALL_IMAGES.length; i += 4) {
    const batch = ALL_IMAGES.slice(i, i + 4);
    const from = i + 1;
    const to = Math.min(i + 4, ALL_IMAGES.length);
    console.log(`Sending batch ${from}-${to}/${ALL_IMAGES.length} [${batch.join(', ')}] -> [...${shortId(senderId)}]`);
    await Promise.all(batch.map(code => sendImage(pageId, senderId, code)));
    console.log(`Batch done ${from}-${to}/${ALL_IMAGES.length} -> [...${shortId(senderId)}]`);
    await sleep(1200);
  }
  console.log(`All images done [...${shortId(senderId)}], sending 3 texts now`);
  await sleep(800);
  await sendText(senderId, MSG1);
  await sleep(800);
  await sendText(senderId, MSG2);
  await sleep(800);
  await sendText(senderId, MSG3);
  console.log(`Finish sending ALL ${ALL_IMAGES.length} + 3 texts | ${tag}`);
}

app.get('/', (req, res) => res.send('Bot ทำงานอยู่ครับ - เปิด /status เพื่อเช็ค'));

app.get('/status', (req, res) => {
  res.send(`
    <html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Bot Check</title>
    <style>body{font-family:sans-serif;padding:20px;max-width:600px;margin:auto}input{width:100%;padding:10px;font-size:16px;margin:10px 0}button{padding:10px 20px;font-size:16px;background:#0084ff;color:#fff;border:0;border-radius:8px}pre{background:#f0f0f0;padding:12px;border-radius:8px;white-space:pre-wrap}</style></head>
    <body><h2>เช็คบอทชุดนอน</h2>
    <p><b>Upstash ต่อติด:</b> ${!!(UPSTASH_URL && UPSTASH_TOKEN) ? 'ใช่' : 'ไม่'}</p>
    <p><b>กำลังส่งพร้อมกัน:</b> ${sending.size} คน</p>
    <p><b>ส่งแบบ:</b> ทีละ 4 รูป (URL ตรง + จำ attachment_id)</p>
    <p><b>แคชรูปพร้อมส่งไว (RAM):</b> ${attachmentCache.size}/${ALL_IMAGES.length} รูป</p>
    <p><b>Page ID ล่าสุด:</b> ${lastPageId}</p>
    <p><b>Sender ID ล่าสุด:</b> ${lastSenderId}</p>
    <p><b>รับข้อความแล้ว:</b> ${stats.received} | <b>ส่งรูปแล้ว:</b> ${stats.sent} | <b>ข้ามไม่ส่งซ้ำ:</b> ${stats.skipped}</p>
    <hr><h3>เช็คลูกค้า 1 คน</h3>
    <p>ก๊อป Sender ID จากใน Log มาใส่ตรงนี้ครับ</p>
    <input id="sid" placeholder="ใส่ Sender ID เช่น 25344036905188192">
    <button onclick="check()">เช็คเลย</button>
    <button onclick="resetMem()" style="background:#ff4444;margin-left:8px;">ล้างความจำคนนี้ (ไว้เทส)</button>
    <pre id="out">ยังไม่ได้เช็ค</pre>
    <p><a href="/upstash-test">เช็ค Upstash</a> | <a href="/clear-images">ล้างแคชรูป (ใช้เมื่อเปลี่ยนรูปใน GitHub)</a></p>
    <script>
      async function check(){
        const sid = document.getElementById('sid').value.trim();
        if(!sid){ document.getElementById('out').textContent = 'ใส่ Sender ID ก่อนครับ'; return; }
        document.getElementById('out').textContent = 'กำลังเช็ค...';
        const r = await fetch('/check?senderId=' + encodeURIComponent(sid));
        const j = await r.json();
        document.getElementById('out').textContent = JSON.stringify(j, null, 2);
      }
      async function resetMem(){
        const sid = document.getElementById('sid').value.trim();
        if(!sid){ document.getElementById('out').textContent = 'ใส่ Sender ID ก่อนครับ'; return; }
        if(!confirm('ล้างความจำคนนี้ แล้วให้บอทส่งใหม่ได้ใช่ไหมครับ?')) return;
        const r = await fetch('/reset?senderId=' + encodeURIComponent(sid));
        const j = await r.json();
        document.getElementById('out').textContent = JSON.stringify(j, null, 2);
      }
    </script></body></html>
  `);
});

app.get('/check', async (req, res) => {
  const senderId = (req.query.senderId || req.query.sender || '').trim();
  if (!senderId) return res.json({ ok: false, error: 'ใส่ senderId ด้วยครับ เช่น /check?senderId=12345' });
  if (!UPSTASH_URL || !UPSTASH_TOKEN) return res.json({ ok: false, error: 'No Upstash env' });
  try {
    const getRes = await fetch(`${UPSTASH_URL}/get/sent:${senderId}`, { headers: { Authorization: `Bearer ${UPSTASH_TOKEN}` } });
    const getData = await getRes.json();
    const ttlRes = await fetch(`${UPSTASH_URL}/ttl/sent:${senderId}`, { headers: { Authorization: `Bearer ${UPSTASH_TOKEN}` } });
    const ttlData = await ttlRes.json();
    const exists = getData.result !== null && getData.result !== undefined;
    const ttl = ttlData.result;
    res.json({
      ok: true,
      pageId: lastPageId,
      senderId: senderId,
      alreadySentIn72h: exists,
      willSendAgain: !exists,
      ttlSeconds: ttl,
      ttlHoursLeft: typeof ttl === 'number' && ttl > 0 ? (ttl / 3600).toFixed(1) + ' ชม.' : 'หมดเวลาแล้ว / ยังไม่เคยส่ง',
      message: exists ? 'คนนี้ทักมาใน 72 ชม. แล้ว บอทจะไม่ส่งซ้ำครับ' : 'คนนี้ยังไม่เคยส่ง หรือเกิน 72 ชม. แล้ว บอทจะส่งรูปให้ครับ'
    });
  } catch (e) {
    res.json({ ok: false, error: e.message });
  }
});

app.get('/reset', async (req, res) => {
  const senderId = (req.query.senderId || req.query.sender || '').trim();
  if (!senderId) return res.json({ ok: false, error: 'ใส่ senderId ด้วยครับ' });
  try {
    if (UPSTASH_URL && UPSTASH_TOKEN) {
      await fetch(`${UPSTASH_URL}/del/sent:${senderId}`, { headers: { Authorization: `Bearer ${UPSTASH_TOKEN}` } });
    }
    memoryFallback.delete(senderId);
    sending.delete(senderId);
    res.json({ ok: true, senderId, message: `ล้างความจำแล้วครับ ทักมาใหม่จะส่งรูปครบ ${ALL_IMAGES.length} รูป + 3 ข้อความอีกครั้งครับ` });
  } catch (e) {
    res.json({ ok: false, error: e.message });
  }
});

app.get('/clear-images', async (req, res) => {
  try {
    attachmentCache.clear();
    let cleared = 0;
    if (UPSTASH_URL && UPSTASH_TOKEN) {
      let cursor = 0;
      for (let i = 0; i < 10; i++) {
        const r = await fetch(`${UPSTASH_URL}/scan/${cursor}/match/img_fb:*/count/100`, {
          headers: { Authorization: `Bearer ${UPSTASH_TOKEN}` }
        });
        const d = await r.json();
        const nextCursor = d.result?.[0];
        const keys = d.result?.[1] || [];
        for (const k of keys) {
          await deleteCachedAttachmentId(k);
          cleared++;
        }
        cursor = parseInt(nextCursor);
        if (cursor === 0) break;
      }
    }
    res.json({ ok: true, cleared, message: 'ล้างแคชรูปทั้งหมดแล้วครับ รอบหน้าจะดึงรูปใหม่จาก GitHub' });
  } catch (e) {
    res.json({ ok: false, error: e.message });
  }
});

app.get('/upstash-test', async (req, res) => {
  if (!UPSTASH_URL || !UPSTASH_TOKEN) return res.json({ ok: false, error: 'No Upstash env in Render' });
  try {
    const setRes = await fetch(`${UPSTASH_URL}/set/test-bot/1/EX/60`, { headers: { Authorization: `Bearer ${UPSTASH_TOKEN}` } });
    const setData = await setRes.json();
    const getRes = await fetch(`${UPSTASH_URL}/get/test-bot`, { headers: { Authorization: `Bearer ${UPSTASH_TOKEN}` } });
    const getData = await getRes.json();
    res.json({ ok: getData.result === '1', set: setData, get: getData, upstash_url_set: !!UPSTASH_URL });
  } catch (e) {
    res.json({ ok: false, error: e.message });
  }
});

app.get('/webhook', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];
  if (mode === 'subscribe' && token === VERIFY_TOKEN) return res.status(200).send(challenge);
  return res.sendStatus(403);
});

app.post('/webhook', async (req, res) => {
  res.status(200).send('EVENT_RECEIVED');
  try {
    const body = req.body;
    if (body.object !== 'page') return;
    for (const entry of body.entry || []) {
      const pageId = entry.id || 'unknown';
      for (const event of entry.messaging || []) {
        const senderId = event.sender?.id;
        if (!senderId) continue;
        // กันบอทจับข้อความที่เพจหรือบอทส่งออกไปเอง
        if (event.message?.is_echo || senderId === pageId) continue;
        lastPageId = pageId;
        lastSenderId = senderId;
        stats.received++;
        const kind = event.postback ? 'postback' : event.message ? 'message' : 'other';
        console.log(`Received | Page: ${pageId} Sender: ${senderId} [...${shortId(senderId)}] Type: ${kind}`);
        if (event.message || event.postback) {
          const claimed = await tryClaim(pageId, senderId);
          if (!claimed) continue;
          // ส่งพร้อมกันเลย ไม่รอคิว ลูกค้าแต่ละคนส่งของตัวเองพร้อมกัน
          sendAll(pageId, senderId)
            .catch(e => console.log(`sendAll error | Page: ${pageId} Sender: ${senderId} [...${shortId(senderId)}] |`, e.message))
            .finally(() => sending.delete(senderId));
        }
      }
    }
  } catch (e) {
    console.log('Webhook error', e.message);
  }
});

const PORT = process.env.PORT || 10000;
app.listen(PORT, () => console.log(`Bot running on port ${PORT}`));
