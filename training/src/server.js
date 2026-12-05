// 실행: ADMIN_BOOTSTRAP_TOKEN=긴임의문자열 npm start
const path = require('path');
const { Store } = require('./store');
const { createApp } = require('./app');

const PORT = Number(process.env.PORT || 3100);
const DATA_FILE = process.env.TRAINING_DATA_FILE || path.join(__dirname, '..', 'data', 'training.json');
const bootstrapToken = process.env.ADMIN_BOOTSTRAP_TOKEN;

if (!bootstrapToken || bootstrapToken.length < 20) {
  console.error('ADMIN_BOOTSTRAP_TOKEN(20자 이상)을 설정하세요. 최초 담당자 지정과 비상 재지정에 사용합니다.');
  process.exit(1);
}

const app = createApp({ store: new Store(DATA_FILE), bootstrapToken });
app.listen(PORT, () => console.log(`교육관리 서버 실행: http://localhost:${PORT} (데이터: ${DATA_FILE})`));
