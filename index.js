'use strict';

const express = require('express');
const cfg = require('./lib/config');
const stateMod = require('./lib/state');
const lineMod = require('./lib/line');
const chatFlowMod = require('./lib/chatFlow');
const routesMod = require('./lib/routes');

const app = express();
app.use(express.json());
app.use('/images', express.static(cfg.IMAGES_DIR));

// ลงทะเบียนเส้นทาง Webhook และหน้าสถานะทั้งหมด
routesMod.registerRoutes(app);

// โหลดค่าสถิติ, Group ID ของ LINE ทั้ง 4 กลุ่ม และตั้งเวลาเช็คคิวค้างหลังเปิดเซิร์ฟเวอร์
stateMod.loadStats();
lineMod.loadLineGroupId();
lineMod.loadLineSlipGroupId();
lineMod.loadLineTrackingGroupId();
lineMod.loadLineCanntAnswersGroupId();
setTimeout(stateMod.scanExpiredPhoneConfirmations, 15 * 1000);
setInterval(stateMod.scanExpiredPhoneConfirmations, cfg.PHONE_CONFIRM_SCAN_MS);
setTimeout(lineMod.scanPendingLineOrdersOnBoot, 10 * 1000);

app.listen(cfg.PORT, '0.0.0.0', function(){
  console.log(
    'Running on ' + cfg.PORT
    + ' BASE_URL=' + cfg.BASE_URL
    + ' hasToken=' + (!!cfg.PAGE_ACCESS_TOKEN)
    + ' hasCommentToken=' + (!!process.env.COMMENT_ACCESS_TOKEN)
    + ' hasGemini=' + (!!cfg.GEMINI_API_KEY)
    + ' hasDataset=' + (!!cfg.META_DATASET_ID)
    + ' hasLine=' + (!!cfg.LINE_CHANNEL_ACCESS_TOKEN)
    + ' hasLineSlip=' + (!!cfg.LINE_SLIP_CHANNEL_ACCESS_TOKEN)
    + ' hasLineTracking=' + (!!cfg.LINE_TRACKING_CHANNEL_ACCESS_TOKEN)
    + ' hasLineCanntAnswers=' + (!!cfg.LINE_CANNTANSWERS_CHANNEL_ACCESS_TOKEN)
  );
  console.log('Web check: ' + cfg.BASE_URL + '/  | JSON: ' + cfg.BASE_URL + '/check  | Status: ' + cfg.BASE_URL + '/status');
});

let _isShuttingDown = false;
async function gracefulShutdown(sig){
  if(_isShuttingDown) return;
  _isShuttingDown = true;
  console.log('[SHUTDOWN] Received ' + sig + ' -> flushing pending chats & stats...');
  try{ await chatFlowMod.flushAllPendingBatchesOnShutdown(20000); } catch(e){ console.log('[SHUTDOWN] batch flush err', e.message); }
  try{ await stateMod.flushStatsToRedis(); } catch(e){ console.log('[SHUTDOWN] stats flush err', e.message); }
  process.exit(0);
}
process.on('SIGTERM', function(){ gracefulShutdown('SIGTERM'); });
process.on('SIGINT', function(){ gracefulShutdown('SIGINT'); });
