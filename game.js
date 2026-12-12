/* 코인 오라클 — HTML/CSS/JS만 사용, 외부 라이브러리 없음 */
(() => {
  'use strict';

  // ───────────────────────── 설정 ─────────────────────────
  // 설정 (이 기기에 저장)
  const settings = Object.assign(
    { sound: true, music: true, sparks: true, vibrate: true, coins: 20, tarotSpread: 1, zodiac: [], bg: 'felt', coin: 'gold', lang: 'en' },
    (() => { try { return JSON.parse(localStorage.getItem('coinshake.settings') || '{}'); } catch (e) { return {}; } })()
  );
  // 언어: 기본 영어. 한국어(기준)·영어는 코드 안에, 그 밖의 언어는 lang-xx.js 파일(window.LANG_PACKS)로 더한다.
  // 번역 파일 하나 = { name: '언어 이름', ui: { '한국어 문장': '번역' }, tarot: [78장] }. 한국어 문장 속 바뀌는 값은 {}로 적고 번역에서는 {0}, {1}로 쓴다.
  // tr('한국어', 'English'): 한국어는 그대로, 영어는 두 번째 글, 그 밖의 언어는 번역 파일에서 한국어 문장으로 찾고 없으면 영어로 보여 준다.
  const LANG_PACKS = window.LANG_PACKS || {};
  const LANGS = [{ code: 'ko', name: '한국어' }, { code: 'en', name: 'English' }].concat(Object.keys(LANG_PACKS).map(c => ({ code: c, name: LANG_PACKS[c].name || c })));
  if (!LANGS.some(l => l.code === settings.lang)) settings.lang = 'en';
  const packCache = {};
  function packLookup(code, ko) {
    const pack = LANG_PACKS[code], ui = pack.ui || {};
    const pc = packCache[code] || (packCache[code] = { hit: {}, pats: null });
    if (Object.prototype.hasOwnProperty.call(pc.hit, ko)) return pc.hit[ko];
    let out;
    if (Object.prototype.hasOwnProperty.call(ui, ko)) out = ui[ko];
    else {
      if (!pc.pats) pc.pats = Object.keys(ui).filter(k => k.includes('{}')).sort((a, b) => b.replace(/\{\}/g, '').length - a.replace(/\{\}/g, '').length).map(k => ({ re: new RegExp('^' + k.split('{}').map(s => s.replace(/[.*+?^$()|[\]\\{}]/g, '\\$&')).join('(.+?)') + '$', 's'), out: ui[k] }));
      for (const p of pc.pats) { const m = p.re.exec(ko); if (m) { out = p.out.replace(/\{(\d+)\}/g, (_, n) => m[Number(n) + 1]); break; } }
    }
    if (ko.length < 400) pc.hit[ko] = out;
    return out;
  }
  const hasPack = () => settings.lang !== 'ko' && settings.lang !== 'en' && !!LANG_PACKS[settings.lang];
  function tr(ko, en) {
    if (settings.lang === 'ko') return ko;
    if (!hasPack()) return en;
    const one = (v, e) => { if (typeof v !== 'string' || !v) return e; const r = packLookup(settings.lang, v); return r !== undefined ? r : e; };
    if (typeof ko === 'string') return one(ko, en);
    if (Array.isArray(ko)) return ko.map((v, i) => one(v, en[i]));
    if (ko && typeof ko === 'object') { const o = {}; for (const k in ko) o[k] = one(ko[k], en[k]); return o; }
    return en;
  }
  // 동전 개수: 10~30개, 기본 20개 (예전 기본값 10개로 저장된 설정은 새 기본값으로 올린다)
  if (!settings.coinsV2) { settings.coins = 20; settings.coinsV2 = true; }
  settings.coins = Math.round(Math.min(30, Math.max(10, Number(settings.coins) || 20)));
  if (!Array.isArray(settings.zodiac)) settings.zodiac = [];
  if (!Array.isArray(settings.tossCustom)) settings.tossCustom = [];
  settings.tossCustom = settings.tossCustom.filter(q => q && typeof q.a === 'string' && typeof q.b === 'string').slice(0, 12);
  if (typeof settings.tossPick !== 'string' || (/^p\d+$/.test(settings.tossPick) && Number(settings.tossPick.slice(1)) > 1)) settings.tossPick = 'p0';   // 기본 목록은 앞면/뒷면, 로우/하이만
  if (!settings.tossCoins || typeof settings.tossCoins !== 'object') settings.tossCoins = {};
  settings.zodiac = [];   // 동전 대결에서 고른 코인: 고르는 화면은 늘 비운 채로 시작 (12지신은 0~11, 얼굴 코인은 'pack:<id>')
  if (settings.battleSet === 'zodiac' || !settings.battleSet) settings.battleSet = 'face';   // 동전 대결 코인 종류

  // 물리 옵션 (설정 화면에서 조절)
  const PHYS_DEFS = [
    { key: 'eCoin', label: '동전끼리 탄성', en: 'Coin bounce', tipEn: 'How much coins bounce off each other', min: 0.1, max: 1.0, step: 0.05, def: 0.8, fmt: v => v.toFixed(2), tip: '부딪친 뒤 튀어나가는 정도' },
    { key: 'eWall', label: '벽 탄성', en: 'Wall bounce', tipEn: 'How much coins bounce off the box walls', min: 0.1, max: 1.0, step: 0.05, def: 0.7, fmt: v => v.toFixed(2), tip: '상자 벽에서 튕기는 정도' },
    { key: 'muS', label: '정지 마찰', en: 'Static friction', tipEn: 'Higher means gentle shakes do not move coins', min: 0, max: 0.8, step: 0.02, def: 0, fmt: v => v.toFixed(2), tip: '클수록 살살 흔들면 안 움직임' },
    { key: 'muK', label: '미끄럼 마찰', en: 'Sliding friction', tipEn: 'Higher means coins stop sooner', min: 0, max: 0.8, step: 0.02, def: 0, fmt: v => v.toFixed(2), tip: '클수록 빨리 멈춤' },
    { key: 'shake', label: '흔들림 세기', en: 'Shake strength', tipEn: 'How strongly your shaking is applied', min: 0.3, max: 2.5, step: 0.1, def: 2.0, fmt: v => '×' + v.toFixed(1), tip: '흔드는 힘을 몇 배로 받을지' },
    { key: 'maxSpeed', label: '최대 속도', en: 'Max speed', tipEn: 'Screen widths per second', min: 1, max: 10, step: 0.5, def: 5, fmt: v => v.toFixed(1), tip: '화면 가로 길이 / 초' },
    { key: 'coinSize', label: '동전 크기', en: 'Coin size', tipEn: 'Times the normal size · shrinks a little when there are many coins', min: 1, max: 2, step: 0.1, def: 1, fmt: v => '×' + v.toFixed(1), tip: '기본 크기의 몇 배 · 동전이 많으면 자동으로 조금 작아져요' },
    { key: 'idle', label: '대기 시간', en: 'Wait time', tipEn: 'How long the coins wait after you stop shaking', min: 1, max: 5, step: 0.5, def: 2, fmt: v => v.toFixed(1) + tr('초', 's'), tip: '흔들기를 멈춘 뒤 동전이 멈출 때까지 기다리는 시간' },
  ];
  settings.phys = Object.assign({}, ...PHYS_DEFS.map(d => ({ [d.key]: d.def })), settings.phys || {});
  // 마찰 0이 새 기본값: 마찰이 없어야 흔드는 버릇과 상관없이 상자 크기만으로 확률이 정해진다.
  // 예전 기본값(0.2 / 0.18)으로 저장된 설정은 한 번만 새 기본값으로 바꾼다.
  if (!settings.physV2) { settings.phys.muS = 0; settings.phys.muK = 0; settings.physV2 = true; }
  // 흔들림 세기 기본값 ×2: 살살 흔들어도 동전이 충분히 퍼져 확률이 흔드는 방법과 상관없게 된다.
  if (!settings.physV3) { if (Number(settings.phys.shake) === 1) settings.phys.shake = 2; settings.physV3 = true; }
  for (const d of PHYS_DEFS) {
    const v = Number(settings.phys[d.key]);
    settings.phys[d.key] = Number.isFinite(v) ? Math.min(d.max, Math.max(d.min, v)) : d.def;
  }
  delete settings.phys.size;   // 예전 크기 설정은 버림
  const P = settings.phys;
  const saveSettings = () => { try { localStorage.setItem('coinshake.settings', JSON.stringify(settings)); } catch (e) { /* 무시 */ } };
  const DT = 1 / 120;              // 고정 물리 시간 간격
  const MOTION_THRESHOLD = 0.6;    // m/s², 이보다 작으면 "안 흔드는 중"
  const SCREEN_SHORT_M = 0.07;     // 휴대폰 화면 짧은 변의 실제 길이(m) — 실제 크기 기준 물리
  const GRAVITY = 9.8;
  const DOUBLE_TAP_MS = 380;
  const PHONE_BODY_M = 0.16;       // PC 화면의 휴대폰 모형 높이(m)
  const PHONE_VISUAL = 0.45;       // 휴대폰 모형이 움직이는 화면상 비율

  const params = new URLSearchParams(location.search);

  // ───────────────────────── DOM ─────────────────────────
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const hud = document.getElementById('hud');
  const elTop = document.getElementById('topText');
  const elBig = document.getElementById('big');
  const elMsg = document.getElementById('msg');
  const elBottom = document.getElementById('bottom');
  const menuBtn = document.getElementById('menuBtn');
  const menu = document.getElementById('menu');
  const panels = {
    title: document.getElementById('titlePanel'),
    mode: document.getElementById('modePanel'),
    zodiac: document.getElementById('zodiacPanel'),
    phys: document.getElementById('physPanel'),
    bg: document.getElementById('bgPanel'),
    coin: document.getElementById('coinPanel'),
    spread: document.getElementById('spreadPanel'),
    tosspair: document.getElementById('tossPanel'),
    tosscoin: document.getElementById('tossCoinPanel'),
    tossadd: document.getElementById('tossAddPanel'),
    memo: document.getElementById('memoPanel'),
    hide: document.getElementById('hidePanel'),
    settings: document.getElementById('settingsPanel'),
    lang: document.getElementById('langPanel'),
    help: document.getElementById('helpPanel'),
  };
  const pcHelp = document.getElementById('pcHelp');

  // ───────────────────────── 상태 ─────────────────────────
  let winW = 0, winH = 0, dpr = 1;
  let W = 0, H = 0;           // 게임 화면(휴대폰 화면) 크기
  let R = 10;                 // 동전 반지름
  let BW = 0, BH = 0;         // 상자 크기 (화면 × 2)
  let viewX = 0, viewY = 0;   // 상자 안에서 화면이 시작하는 위치 (정중앙)
  let minDim = 1;
  let pxPerM = 1;             // 게임 화면 기준 1m 당 픽셀
  let screenRect = { x: 0, y: 0, w: 1, h: 1, r: 0 };
  let bodyRect = { x: 0, y: 0, w: 1, h: 1, r: 0 };
  let phonePxPerM = 1;        // 휴대폰 모형 기준 1m 당 픽셀
  let coinSprite = null, silverSprite = null, bgCanvas = null;
  let tarotSprites = {};   // 카드 번호별 동전 그림 (크기가 바뀌면 다시 만듦)
  const spriteOf = c => {
    if (c.down) return backSprite();   // 짝 맞추기: 뒤집어 둔 동전
    if (c.kind === 'tarot') {
      // 타로 동전은 모두 같은 뒷면: 멈추고 뒤집기 전에는 무슨 카드인지 모른다
      if (!tarotSprites.back) tarotSprites.back = makeCoinSprite(R, dpr, 'starBack');
      return tarotSprites.back;
    }
    const v = c.zod === undefined ? undefined : coinVisual(c.zod);
    if (typeof v === 'string' && v.startsWith('pack:')) {   // 동전 대결의 얼굴 코인
      const pack = packOf(v), sp = pack && faceSpriteOf(c, pack);
      if (sp) return sp;   // 그림이 아직 안 읽혔으면 기본 금화
      return coinSprite;
    }
    if (typeof v === 'string' && v.startsWith('skin:')) {   // 클래식 코인(기본 금화·은화·벚꽃·Low/High 등)
      const k = v.slice(5);
      if (!skinSprites[k]) skinSprites[k] = makeCoinSprite(R, dpr, k);
      return skinSprites[k];
    }
    if (typeof v === 'string') return iconSpriteOf(v) || coinSprite;   // 아이콘·색깔·사진·글자 코인
    if (v !== undefined) {
      if (!zodiacSprites[v]) zodiacSprites[v] = makeCoinSprite(R, dpr, 'z' + v);
      return zodiacSprites[v];
    }
    return c.kind === 'silver' ? silverSprite : coinSprite;
  };
  let zodiacSprites = {};
  let skinSprites = {};   // 클래식 코인 그림 (크기가 바뀌면 다시 만듦)

  // ───────────────────────── 타로 메이저 아르카나 22장 ─────────────────────────
  // 카드 그림이 뜻하는 것 (전통 타로 상징을 단순하게 그린 것)
  const TAROT_PIC = ["해 아래 절벽 끝에 선 여행자와 막대 끝 보따리: 두려움 없이 떠나는 새 출발", "머리 위 무한대(∞), 별을 단 지팡이, 탁자 위 도구들: 가진 재능을 마음껏 쓰는 힘", "검은 기둥과 흰 기둥 사이에 뜬 초승달: 드러나지 않은 지혜와 직감", "금성(♀) 기호와 두 하트: 사랑과 풍요, 따뜻한 돌봄", "왕관과 왕의 구슬: 질서와 책임, 단단한 중심", "엇갈린 두 열쇠: 전통과 가르침, 믿을 만한 조언", "빛 속에 겹쳐진 두 하트: 사랑, 그리고 마음을 따르는 선택", "별 지붕을 단 수레와 두 바퀴: 의지로 밀고 나가는 전진", "무한대(∞) 아래 따뜻한 하트: 부드러움으로 이기는 마음의 힘", "지팡이와 별빛 등불: 혼자 길을 비추며 답을 찾는 성찰", "여덟 살의 바퀴와 네 별: 돌고 도는 운명과 흐름이 바뀌는 순간", "평형을 이룬 저울: 공정함과 균형", "들보에 거꾸로 매달린 사람과 머리의 후광: 멈추고 거꾸로 볼 때 얻는 깨달음", "두 탑 사이로 떠오르는 해와 흐르는 강: 끝난 뒤에 오는 새 시작", "두 잔 사이를 흐르는 물: 알맞게 섞고 맞추는 조화", "서로 묶인 사슬 고리와 붉은 뿔: 벗어나기 어려운 유혹과 집착", "번개를 맞아 흔들리는 탑과 왕관: 갑작스러운 변화", "큰 별과 작은 별 일곱, 잔잔한 물결: 희망과 회복", "초승달과 떨어지는 물방울, 두 탑 사이의 길: 흐릿한 불안과 상상", "웃는 얼굴의 해: 밝은 성공과 기쁨", "빛을 뿜는 나팔과 깃발: 부름에 답해 다시 일어섬", "월계관 안의 별과 네 귀퉁이 별: 하나의 완성과 성취"];
  const TAROT = [
    ['0', '바보', 'The Fool', '새로운 출발', '망설이던 일을 가볍게 시작해 보세요. 뜻밖의 즐거움이 기다리고 있어요.'],
    ['I', '마법사', 'The Magician', '재능과 기회', '가진 재주를 마음껏 펼칠 날이에요. 말 한마디가 기회를 만들어요.'],
    ['II', '여사제', 'The High Priestess', '직감', '겉보다 속을 보세요. 조용히 떠오르는 느낌이 정답이에요.'],
    ['III', '여황제', 'The Empress', '풍요', '넉넉하고 따뜻한 기운이 가득해요. 좋은 것을 나누면 복이 되어 돌아와요.'],
    ['IV', '황제', 'The Emperor', '안정과 리더십', '계획대로 밀고 나가면 결과가 따라와요. 중심을 단단히 잡으세요.'],
    ['V', '교황', 'The Hierophant', '조언', '믿을 만한 사람의 조언이 길을 밝혀 줘요. 귀를 열어 두세요.'],
    ['VI', '연인', 'The Lovers', '사랑과 선택', '마음이 이끄는 쪽을 고르세요. 좋은 인연의 기운이 가까이 있어요.'],
    ['VII', '전차', 'The Chariot', '전진', '속도를 내도 좋은 날이에요. 망설이지 말고 앞으로 나아가세요.'],
    ['VIII', '힘', 'Strength', '부드러운 끈기', '부드러운 끈기가 큰 힘을 이겨요. 서두르지 않으면 다 잘 풀려요.'],
    ['IX', '은둔자', 'The Hermit', '성찰', '잠시 혼자만의 시간을 가지면 답이 보여요. 쉬어 가도 괜찮아요.'],
    ['X', '운명의 수레바퀴', 'Wheel of Fortune', '전환점', '흐름이 바뀌는 날이에요. 행운의 바퀴가 당신 쪽으로 돌고 있어요.'],
    ['XI', '정의', 'Justice', '균형', '공정하게 판단하면 손해 볼 일이 없어요. 약속을 꼭 지키세요.'],
    ['XII', '매달린 사람', 'The Hanged Man', '관점 바꾸기', '잠깐 멈추고 거꾸로 보면 새로운 길이 보여요.'],
    ['XIII', '죽음', 'Death', '끝과 새 시작', '낡은 것을 정리하면 새것이 들어와요. 끝은 곧 시작이에요.'],
    ['XIV', '절제', 'Temperance', '조화', '적당함이 최고의 비결이에요. 균형을 맞추면 모든 게 순조로워요.'],
    ['XV', '악마', 'The Devil', '유혹 주의', '달콤한 유혹을 조심하세요. 오늘은 충동구매 금지!'],
    ['XVI', '탑', 'The Tower', '뜻밖의 변화', '예상 밖의 일이 생겨도 금방 지나가요. 유연하게 대처하면 오히려 기회예요.'],
    ['XVII', '별', 'The Star', '희망', '바라던 일에 희망의 빛이 비춰요. 소원을 하나 빌어 보세요.'],
    ['XVIII', '달', 'The Moon', '막연한 불안', '막연한 걱정은 대부분 일어나지 않아요. 확인하고 움직이면 괜찮아요.'],
    ['XIX', '태양', 'The Sun', '성공과 기쁨', '밝고 활기찬 하루예요. 하는 일마다 시원하게 풀려요.'],
    ['XX', '심판', 'Judgement', '다시 일어섬', '미뤄 둔 일을 다시 꺼내면 좋은 소식이 찾아와요.'],
    ['XXI', '세계', 'The World', '완성', '하나의 일이 멋지게 마무리돼요. 축하받을 일이 생겨요.'],
  ].map(([roman, ko, en, key, text], i) => ({ roman, ko, en, key, text, pic: TAROT_PIC[i] }));
  // 78장: 0~21 메이저(위 22장 + 역방향 풀이), 22~77 마이너 56장 (tarot-data.js)
  const TAROT78 = window.TAROT_DATA.list.map((d, i) => (i < 22 ? { ...TAROT[i], major: true, keyRev: d.keyRev, textRev: d.textRev } : d));
  const TAROT_LAYERS = 3;   // 타로 동전은 세 층(과거·현재·미래)에 26개씩. 같은 층끼리만 부딪힌다

  let coins = [];
  let state = 'title';        // title(초기 화면) → ready → countdown → shaking → stopped
  let countdownLeft = 0;
  let idleTime = 0;
  let shakenOnce = false;
  let devMode = false;
  let pointerHeld = false;
  let lastAccel = { x: 0, y: 0 };
  let finalCount = 0;

  // ───────────────────────── 입력 공통: 사람처럼 흔들기 ─────────────────────────
  // 휴대폰(상자)의 위치를 실제 단위(m)로 흉내 낸다. 목표 위치를 스프링으로 따라가므로
  // 가속도가 부드럽고, 앞뒤로 왕복하는 사람 손의 흔들림이 된다.
  class PhoneBody {
    constructor() {
      this.pos = { x: 0, y: 0 };
      this.vel = { x: 0, y: 0 };
      this.acc = { x: 0, y: 0 };
    }
    step(target, dt) {
      const w = 55, z = 0.7, n = 4, h = dt / n;
      let sx = 0, sy = 0;
      for (let i = 0; i < n; i++) {
        const ax = w * w * (target.x - this.pos.x) - 2 * z * w * this.vel.x;
        const ay = w * w * (target.y - this.pos.y) - 2 * z * w * this.vel.y;
        this.vel.x += ax * h; this.vel.y += ay * h;
        this.pos.x += this.vel.x * h; this.pos.y += this.vel.y * h;
        sx += ax; sy += ay;
      }
      this.acc.x = sx / n; this.acc.y = sy / n;
    }
  }

  // 사람 손: 초당 3.5~5.5번 왕복, 한 번 왕복할 때마다 세기와 방향이 조금씩 바뀐다
  class HumanShaker {
    constructor() {
      this.env = 0;
      this.phase = 0;
      this.newPattern();
      this.amp = this.nextAmp = 0.035;
      this.freq = this.nextFreq = 4.5;
    }
    newPattern() {
      // 대부분 위아래 또는 좌우로 흔들고, 가끔 대각선
      const base = Math.random() < 0.55 ? Math.PI / 2 : 0;
      this.theta = base + (Math.random() - 0.5) * 0.9;
      this.wobPhase = Math.random() * Math.PI * 2;
      this.asym = (Math.random() - 0.5) * 0.7;
    }
    newStroke() {
      // 보통 2~5cm, 가끔 세게 휙 흔드는 동작
      this.nextAmp = Math.random() < 0.15 ? 0.06 + Math.random() * 0.03 : 0.02 + Math.random() * 0.035;
      // 손목이 한쪽으로 더 세게 치는 버릇: 방향이 수시로 바뀌어 동전이 이리저리 흩어진다
      if (Math.random() < 0.35) this.asym = (Math.random() - 0.5) * 0.7;
      this.nextFreq = 3.5 + Math.random() * 2;
      this.theta += (Math.random() - 0.5) * 0.5;
      if (Math.random() < 0.06) this.theta += Math.PI / 2;   // 가끔 방향을 확 바꿈
    }
    target(dt, active) {
      if (active && this.env < 0.01) this.newPattern();
      const tau = active ? 0.08 : 0.05;
      this.env += ((active ? 1 : 0) - this.env) * (1 - Math.exp(-dt / tau));
      if (this.env < 0.001 && !active) { this.env = 0; return { x: 0, y: 0 }; }
      const s = 1 - Math.exp(-dt / 0.06);
      this.amp += (this.nextAmp - this.amp) * s;
      this.freq += (this.nextFreq - this.freq) * s;
      const before = Math.sin(this.phase);
      this.phase += Math.PI * 2 * this.freq * dt;
      if ((before < 0) !== (Math.sin(this.phase) < 0)) this.newStroke();
      const main = Math.sin(this.phase) + this.asym * Math.sin(this.phase * 2 + 0.7);
      const wob = 0.22 * Math.sin(this.phase * 0.5 + this.wobPhase);
      const ux = Math.cos(this.theta), uy = Math.sin(this.theta);
      const a = this.env * this.amp;
      return { x: a * (main * ux - wob * uy), y: a * (main * uy + wob * ux) };
    }
  }

  // ───────────────────────── 입력 ─────────────────────────
  // InputSource 인터페이스: update(t, dt, enabled), getAcceleration() → {x, y} (m/s², 화면 기준, y는 아래쪽이 +)

  const isTyping = e => !!(e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA'));
  // PC: 스페이스바를 누르는 동안 사람처럼 흔들기 + 휴대폰 모형을 마우스로 잡고 흔들기
  class SpaceShakeInput {
    constructor() {
      this.name = 'space';
      this.held = false;
      this.body = new PhoneBody();
      this.shaker = new HumanShaker();
      this.drag = null;        // 마우스로 잡은 위치 (m)
      window.addEventListener('keydown', e => {
        if (isTyping(e)) return;   // 이름을 적는 중에는 스페이스가 글자
        if (e.code === 'Space') { e.preventDefault(); this.held = true; }
      });
      window.addEventListener('keyup', e => {
        if (isTyping(e)) return;
        if (e.code === 'Space') { e.preventDefault(); this.held = false; }
      });
      window.addEventListener('blur', () => { this.held = false; this.drag = null; });
    }
    update(t, dt, enabled) {
      const auto = this.shaker.target(dt, enabled && (this.held || (pointerHeld && mode !== 7 && (mode !== 3 || tarotPicking()))));   // 휴대폰처럼 누르고 있어도 흔들림
      const tx = auto.x + (enabled && this.drag ? this.drag.x : 0);
      const ty = auto.y + (enabled && this.drag ? this.drag.y : 0);
      this.body.step({ x: tx, y: ty }, dt);
    }
    getAcceleration() { return this.body.acc; }
    get visual() { return this.body; }
    get fallback() { return false; }
    get hint() { return tr('클릭하거나 흔들어 주세요', 'Tap or shake'); }   // 안내문은 휴대폰과 똑같이 (PC 조작법은 화면 아래 줄에)
  }

  const FLIP_MODES = ['끔', '좌우', '상하', '좌우+상하'];
  const FLIP_MODES_EN = ['Off', 'Left-right', 'Up-down', 'Both'];

  // 휴대폰: 실제 센서
  class MotionInput {
    constructor() {
      this.name = 'motion';
      this.acc = { x: 0, y: 0 };
      this.bias = { x: 0, y: 0 };
      this.listening = false;
      this.gotData = false;
      this.denied = false;
      this.listenStart = 0;
      this.flipMode = Number(localStorage.getItem('coinshake.flip') || 0) % FLIP_MODES.length;
      this.body = new PhoneBody();          // 센서가 없을 때 길게 누르기용
      this.shaker = new HumanShaker();
      this.onMotion = this.onMotion.bind(this);
    }

    // iOS: 반드시 사용자 터치 안에서 호출
    requestPermission() {
      if (this.listening || this.denied) return;
      if (typeof window.DeviceMotionEvent === 'undefined') { this.denied = true; return; }
      if (typeof DeviceMotionEvent.requestPermission === 'function') {
        DeviceMotionEvent.requestPermission()
          .then(res => { if (res === 'granted') this.listen(); else this.denied = true; })
          .catch(() => { this.denied = true; });
      } else {
        this.listen();
      }
    }

    listen() {
      if (this.listening) return;
      window.addEventListener('devicemotion', this.onMotion);
      this.listening = true;
      this.listenStart = performance.now();
    }

    onMotion(e) {
      const a = e.acceleration;               // 중력이 빠진 값
      if (!a || a.x == null || a.y == null) return;
      this.gotData = true;
      // 기기 좌표(x 오른쪽, y 위쪽) → 화면 좌표(x 오른쪽, y 아래쪽), 화면 회전 반영
      let ang = 0;
      if (screen.orientation && typeof screen.orientation.angle === 'number') ang = screen.orientation.angle;
      else if (typeof window.orientation === 'number') ang = window.orientation;
      const th = (ang * Math.PI) / 180;
      let sx = a.x * Math.cos(th) + a.y * Math.sin(th);
      const syUp = -a.x * Math.sin(th) + a.y * Math.cos(th);
      let sy = -syUp;
      if (this.flipMode === 1 || this.flipMode === 3) sx = -sx;
      if (this.flipMode === 2 || this.flipMode === 3) sy = -sy;
      // 센서 치우침 빼기: 가만히 두어도 센서가 0이 아닌 값을 조금씩 내는 기기가 많다.
      // 1.5초 동안의 평균을 '치우침'으로 보고 빼면, 내려놓은 휴대폰에서 동전이 저절로 미끄러지지 않는다.
      const now = performance.now(), dt = Math.min(0.1, (now - (this.lastT || now)) / 1000); this.lastT = now;
      const k = dt / 1.5;
      this.bias.x += (sx - this.bias.x) * k; this.bias.y += (sy - this.bias.y) * k;
      sx -= this.bias.x; sy -= this.bias.y;
      this.acc.x = this.acc.x * 0.3 + sx * 0.7;
      this.acc.y = this.acc.y * 0.3 + sy * 0.7;
    }

    get fallback() {
      // 센서가 없거나, 거부되었거나, 1.5초가 지나도 값이 안 들어오면 길게 누르기로 대신
      if (this.denied) return true;
      if (!this.listening) return false;
      return !this.gotData && performance.now() - this.listenStart > 1500;
    }

    update(t, dt, enabled) {
      this.body.step(this.shaker.target(dt, enabled && pointerHeld && mode !== 7 && (mode !== 3 || tarotPicking())), dt);
    }

    getAcceleration() {
      const s = this.gotData ? this.acc : { x: 0, y: 0 };
      return { x: s.x + this.body.acc.x, y: s.y + this.body.acc.y };
    }

    get visual() { return null; }

    cycleFlip() {
      this.flipMode = (this.flipMode + 1) % FLIP_MODES.length;
      localStorage.setItem('coinshake.flip', String(this.flipMode));
    }

    get hint() {
      return this.fallback ? tr('센서를 쓸 수 없어요.\n화면을 길게 누르면 흔들려요', 'Motion sensor unavailable.\nPress and hold the screen to shake') : tr('클릭하거나 흔들어 주세요', 'Tap or shake');
    }
  }

  function chooseInput() {
    const forced = params.get('input');
    if (forced === 'space') return new SpaceShakeInput();
    if (forced === 'motion') return new MotionInput();
    // 주 입력이 손가락인 기기(휴대폰/태블릿)만 센서 사용. 터치스크린 노트북은 스페이스바.
    const touch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    if (touch && 'DeviceMotionEvent' in window) return new MotionInput();
    return new SpaceShakeInput();
  }

  const input = chooseInput();
  // PC에서는 휴대폰 모형 안에서 게임을 보여준다 (?frame=0 으로 끌 수 있음)
  const frameMode = params.get('frame') === '1' || (params.get('frame') !== '0' && input.name === 'space');

  if (frameMode) {
    hud.classList.add('framed');
    pcHelp.hidden = false;
  }


  // ───────────────────────── 화면 / 상자 크기 ─────────────────────────
  const typingNow = () => { const e = document.activeElement; return !!e && (e.tagName === 'TEXTAREA' || (e.tagName === 'INPUT' && !['file', 'checkbox', 'radio', 'range', 'button'].includes(e.type))); };
  function readViewport() {
    const vv = window.visualViewport;
    const w = vv ? vv.width : window.innerWidth;
    let h = vv ? vv.height : window.innerHeight;
    // 글자를 입력하는 동안 키보드 때문에 줄어든 높이는 무시해서 화면 배치를 그대로 둔다
    if (typingNow() && winH && Math.abs(w - winW) < 2 && h < winH) h = winH;
    return { w: Math.max(1, Math.round(w || window.innerWidth)), h: Math.max(1, Math.round(h || window.innerHeight)) };
  }

  function resize() {
    const { w, h } = readViewport();
    const newDpr = Math.min(window.devicePixelRatio || 1, 3);
    if (w === winW && h === winH && newDpr === dpr && coinSprite) return;
    winW = w; winH = h; dpr = newDpr;

    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';

    // 게임 화면 영역 정하기
    if (frameMode) {
      const helpSpace = 48;
      const availH = h - helpSpace - 24;
      let sh = Math.min(availH * 0.9, w * 0.85 * (19.5 / 9));
      sh = Math.max(200, sh);
      const sw = sh * 9 / 19.5;
      const bezel = sw * 0.055;
      const bw = sw + bezel * 2, bh = sh + bezel * 2;
      const bx = (w - bw) / 2, by = Math.max(8, (h - helpSpace - bh) / 2);
      bodyRect = { x: bx, y: by, w: bw, h: bh, r: bw * 0.15 };
      screenRect = { x: bx + bezel, y: by + bezel, w: sw, h: sh, r: sw * 0.12 };
      phonePxPerM = bh / PHONE_BODY_M;
    } else {
      screenRect = { x: 0, y: 0, w, h, r: 0 };
    }

    const nw = Math.max(1, Math.round(screenRect.w));
    const nh = Math.max(1, Math.round(screenRect.h));
    const oldW = W, oldH = H;
    W = nw; H = nh;
    minDim = Math.min(W, H);
    R = minDim / 9 * effCoinSize(); // 기본(×1): 지름 = 짧은 변의 2/9
    pxPerM = minDim / SCREEN_SHORT_M;
    applyBox();

    if (oldW > 0 && coins.length && (oldW !== W || oldH !== H)) {
      // 상자 크기가 바뀐 비율만큼 위치/속도를 옮겨서, 화면 안 동전은 화면 안에 남게 한다
      const sx = W / oldW, sy = H / oldH;
      for (const c of coins) { c.x *= sx; c.y *= sy; c.vx *= sx; c.vy *= sy; }
      if (state !== 'stopped') separateCoins(8);
      for (const c of coins) clampToBox(c);
    }

    coinSprite = makeCoinSprite(R, dpr, skinKey());
    silverSprite = makeCoinSprite(R, dpr, 'silver');
    zodiacSprites = {}; iconSprites = {}; skinSprites = {}; tossSprites = {};
    faceSprites = {};
    tarotSprites = {};
    rebuildBg();
    layoutHud();
    layoutMenuUnit();
  }

  function layoutHud() {
    if (!frameMode) return;
    const s = screenRect;
    hud.style.left = s.x + 'px';
    hud.style.top = s.y + 'px';
    hud.style.width = s.w + 'px';
    hud.style.height = s.h + 'px';
    hud.style.borderRadius = s.r + 'px';
    hud.style.transformOrigin = `${s.w / 2}px ${s.h / 2}px`;
    elBig.style.fontSize = Math.round(s.w * 0.45) + 'px';
    elMsg.style.fontSize = Math.max(13, Math.round(s.w * 0.055)) + 'px';
  }

  // 메뉴 글자 크기 기준 (화면 가로의 1/100, 가로 화면에서는 너무 커지지 않게)
  function layoutMenuUnit() {
    // 가로 화면(휴대폰을 눕힘): 짧은 변(높이)을 기준으로 해서 세로 화면과 같은 크기로. 배치는 style.css의 #hud.land
    const land = !frameMode && W > H * 1.15;
    hud.classList.toggle('land', land);
    const u = (land ? Math.min(H, W * 0.62) : Math.min(W, H * 0.62)) / 100;
    hud.style.setProperty('--u', u.toFixed(2) + 'px');
    hud.style.setProperty('--zh', Math.round(H) + 'px');
    if (typeof refreshMenuZone === 'function') refreshMenuZone();
    updateRotateTip();   // 화면 높이: 동전 고르기 칸 크기를 화면에 맞추는 데 씀
  }

  // ───────────────────────── 그리기 준비 ─────────────────────────
  const PALETTES = {
    gold: {
      edge: ['#ffd9a0', '#f08c12', '#8a4a00'], ridge: 'rgba(110,55,0,0.45)',
      face: ['#ffcf7a', '#f7931a', '#d97a06', '#b35f00'], ring: 'rgba(140,70,0,0.5)', ringHi: 'rgba(255,235,200,0.6)',
      sym: '$', symFill: '#fffaf0', symShadow: 'rgba(120,55,0,0.45)',
    },
    silver: {
      edge: ['#ffffff', '#aab2bd', '#4d545e'], ridge: 'rgba(60,65,75,0.45)',
      face: ['#ffffff', '#dfe3e8', '#a7afba', '#7d8691'], ring: 'rgba(70,75,85,0.5)', ringHi: 'rgba(255,255,255,0.7)',
      sym: '₩', symFill: '#3b4350', symShadow: 'rgba(255,255,255,0.55)',
    },
  };

  PALETTES.tarot = {
    edge: ['#f6e3a1', '#c9a23a', '#5b4410'], ridge: 'rgba(70,50,0,0.5)',
    face: ['#7b5cc9', '#45288f', '#2a1660', '#1a0d40'], ring: 'rgba(240,205,110,0.85)', ringHi: 'rgba(255,240,190,0.5)',
    sym: '', symFill: '#f6d77a', symShadow: 'rgba(0,0,0,0.5)', rot: 0, stars: true,
  };

  // ── 동전 뒷면: 동색 바탕에 별 (동전 던지기, 타로·짝 맞추기의 뒤집힌 동전) ──
  // BACK_STYLE: 'E1' 펜타클(원 + 선 별), 'E2' 두 겹 테 펜타클, 'E3' 별을 채운 펜타클 / 예전 시안 'A'~'D'
  const BACK_STYLE = 'E1';
  // pal: 앞면 코인의 색 (뒷면도 같은 색 동전). 없으면 동색
  function drawStarBack(g, r, pal) {
    const ink = pal ? pal.edge[2] : '#8a4a20', fillC = pal ? pal.face[2] : '#c98a52';
    const INK = pal ? ink : 'rgba(95,45,15,0.9)', HI = 'rgba(255,245,230,0.75)';
    const star = (x, y, ro, ri, n) => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / n, q = i % 2 ? ri : ro; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); };
    const emboss = path => {   // 도드라진 무늬: 아래 그림자, 위 빛, 가운데 동색
      const d = r * 0.022;
      g.save(); g.translate(d, d * 1.6); path(); g.fillStyle = 'rgba(60,25,5,0.55)'; g.fill(); g.restore();
      g.save(); g.translate(-d * 0.7, -d * 0.7); path(); g.fillStyle = HI; g.fill(); g.restore();
      path(); g.fillStyle = fillC; g.fill(); g.strokeStyle = INK; g.lineWidth = Math.max(0.6, r * 0.014); g.stroke();
    };
    const line = (path, lw) => {   // 도드라진 선: 아래 그림자, 위 빛, 가운데 진한 동색
      const d = r * 0.022;
      g.lineJoin = 'miter';
      g.save(); g.translate(d, d * 1.6); path(); g.strokeStyle = 'rgba(30,15,5,0.45)'; g.lineWidth = lw * 1.35; g.stroke(); g.restore();
      g.save(); g.translate(-d * 0.7, -d * 0.7); path(); g.strokeStyle = HI; g.lineWidth = lw; g.stroke(); g.restore();
      path(); g.strokeStyle = ink; g.lineWidth = lw; g.stroke();
    };
    const circ = q => () => { g.beginPath(); g.arc(0, 0, q, 0, Math.PI * 2); };
    const penta = q => () => { g.beginPath(); [0, 2, 4, 1, 3].forEach((k, i) => { const a = -Math.PI / 2 + k * 2 * Math.PI / 5; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); }); g.closePath(); };
    if (BACK_STYLE[0] === 'E') {
      const w = r * 0.045;
      if (BACK_STYLE === 'E2') { line(circ(r * 0.66), w * 0.8); line(circ(r * 0.56), w * 0.6); line(penta(r * 0.56), w); }
      else if (BACK_STYLE === 'E3') { line(circ(r * 0.62), w); emboss(() => star(0, 0, r * 0.62, r * 0.62 * 0.382, 5)); line(penta(r * 0.62), w * 0.8); }
      else line(penta(r * 0.74), w * 1.15);   // E1: 원 없이 선으로 그린 큰 오각 별 하나만
    } else if (BACK_STYLE === 'B') {
      g.beginPath(); g.arc(0, 0, r * 0.6, 0, Math.PI * 2); g.strokeStyle = INK; g.lineWidth = r * 0.03; g.stroke();
      emboss(() => star(0, 0, r * 0.58, r * 0.23, 5));
    } else if (BACK_STYLE === 'C') {
      emboss(() => star(0, r * 0.05, r * 0.4, r * 0.17, 5));
      [[-0.45, -0.35, 0.12], [0.42, -0.38, 0.1], [-0.5, 0.3, 0.08], [0.5, 0.28, 0.09], [0, -0.55, 0.07]].forEach(([x, y, k]) => emboss(() => star(x * r, y * r, r * k, r * k * 0.42, 4)));
    } else if (BACK_STYLE === 'D') {
      g.strokeStyle = INK; g.lineWidth = r * 0.02;
      for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2, e = i % 2 ? 0.55 : 0.68; g.beginPath(); g.moveTo(Math.cos(a) * r * 0.3, Math.sin(a) * r * 0.3); g.lineTo(Math.cos(a) * r * e, Math.sin(a) * r * e); g.stroke(); }
      emboss(() => star(0, 0, r * 0.34, r * 0.14, 4));
    } else {
      g.fillStyle = INK;
      for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; g.beginPath(); g.arc(Math.cos(a) * r * 0.66, Math.sin(a) * r * 0.66, r * (i % 4 ? 0.022 : 0.04), 0, Math.PI * 2); g.fill(); }
      emboss(() => star(0, 0, r * 0.55, r * 0.22, 8));
    }
  }
  // 앞면 코인과 같은 색의 뒷면: 금화면 금색, 은화면 은색, 그림 코인(동색)이면 동색
  function backPalKey(base) {
    const k = 'back|' + base, src = PALETTES[base];
    if (!src) return 'starBack';
    if (!PALETTES[k]) PALETTES[k] = { edge: src.edge, ridge: src.ridge, face: src.face, ring: 'rgba(0,0,0,0)', ringHi: 'rgba(0,0,0,0)',
      sym: ' ', symFill: 'rgba(0,0,0,0)', symShadow: 'rgba(0,0,0,0)', rot: 0, drawSym: (g, r) => drawStarBack(g, r, src) };
    return k;
  }
  PALETTES.starBack = {
    edge: ['#f0c08e', '#a9652f', '#5e3214'], ridge: 'rgba(60,28,8,0.5)',
    face: ['#f7dcc0', '#d9a273', '#b3713d', '#874a1f'], ring: 'rgba(0,0,0,0)', ringHi: 'rgba(0,0,0,0)',   // 뒷면은 안쪽 고리 없이 단순하게
    sym: ' ', symFill: 'rgba(0,0,0,0)', symShadow: 'rgba(0,0,0,0)', rot: 0, drawSym: drawStarBack,
  };

  // ── 내 코인 (동전 던지기, 잔돈 맞추기에서 쓰는 동전). 모양만 다르고 크기·물리는 같다 ──
  // 새 코인은 이 목록에 추가. unlock: 그 판 수만큼 하면 열리게 할 때 쓰는 값 (지금은 모두 0이라 처음부터 열려 있음)
  const COIN_SKINS = [
    { key: 'gold', name: '기본 금화', en: 'Gold coin', unlock: 0 },
    { key: 'silver', name: '은화', en: 'Silver coin', unlock: 0 },
    { key: 'sakura', name: '벚꽃', en: 'Cherry blossom', unlock: 0 },
    { key: 'heart', name: '하트', en: 'Heart', unlock: 0 },
    { key: 'paw', name: '고양이 발바닥', en: 'Cat paw', unlock: 0 },
    { key: 'candy', name: '별사탕', en: 'Star candy', unlock: 0 },
  ];
  PALETTES.sakura = {
    edge: ['#fff0f5', '#f5a8c3', '#b5547a'], ridge: 'rgba(150,60,100,0.35)',
    face: ['#fff4f8', '#ffd6e4', '#f7b3cb', '#e48fb0'], ring: 'rgba(200,90,130,0.45)', ringHi: 'rgba(255,255,255,0.7)',
    rot: 0, drawSym(g, r) {
      for (let i = 0; i < 5; i++) {
        g.save(); g.rotate((i / 5) * Math.PI * 2);
        g.beginPath(); g.moveTo(0, 0);
        g.bezierCurveTo(-r * 0.32, -r * 0.18, -r * 0.3, -r * 0.55, -r * 0.08, -r * 0.6);
        g.lineTo(0, -r * 0.52); g.lineTo(r * 0.08, -r * 0.6);
        g.bezierCurveTo(r * 0.3, -r * 0.55, r * 0.32, -r * 0.18, 0, 0);
        g.fillStyle = '#ff8fb6'; g.fill(); g.strokeStyle = 'rgba(190,60,110,0.6)'; g.lineWidth = r * 0.025; g.stroke();
        g.restore();
      }
      g.beginPath(); g.arc(0, 0, r * 0.12, 0, Math.PI * 2); g.fillStyle = '#ffe27a'; g.fill();
      for (let i = 0; i < 5; i++) { const a = (i / 5 + 0.1) * Math.PI * 2; g.beginPath(); g.arc(Math.cos(a) * r * 0.2, Math.sin(a) * r * 0.2, r * 0.035, 0, Math.PI * 2); g.fillStyle = '#c9406f'; g.fill(); }
    },
  };
  PALETTES.heart = {
    edge: ['#ffd1dc', '#ff5c86', '#9e1840'], ridge: 'rgba(120,20,50,0.4)',
    face: ['#ffb3c6', '#ff7a9c', '#ef4c78', '#c92e5a'], ring: 'rgba(255,230,240,0.6)', ringHi: 'rgba(255,255,255,0.7)',
    rot: 0, drawSym(g, r) {
      const s = r * 0.62;
      g.beginPath(); g.moveTo(0, s * 0.75);
      g.bezierCurveTo(-s * 1.25, -s * 0.1, -s * 0.6, -s * 1.05, 0, -s * 0.4);
      g.bezierCurveTo(s * 0.6, -s * 1.05, s * 1.25, -s * 0.1, 0, s * 0.75);
      g.fillStyle = '#fff4f7'; g.fill(); g.strokeStyle = 'rgba(150,20,60,0.45)'; g.lineWidth = r * 0.04; g.stroke();
      g.beginPath(); g.ellipse(-s * 0.4, -s * 0.35, s * 0.14, s * 0.08, -0.7, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,0.9)'; g.fill();
    },
  };
  PALETTES.paw = {
    edge: ['#fff3e0', '#e9b27a', '#8a5a2e'], ridge: 'rgba(110,60,20,0.35)',
    face: ['#fff8ee', '#ffe6c9', '#f5cfa3', '#e0b07e'], ring: 'rgba(160,100,50,0.4)', ringHi: 'rgba(255,255,255,0.7)',
    rot: 0, drawSym(g, r) {
      const pad = (x, y, rx, ry, rot) => { g.beginPath(); g.ellipse(x * r, y * r, rx * r, ry * r, rot, 0, Math.PI * 2); g.fill(); };
      g.fillStyle = '#8a5235';
      pad(0, 0.17, 0.28, 0.23, 0);
      pad(-0.33, -0.13, 0.1, 0.13, -0.3); pad(-0.12, -0.33, 0.1, 0.13, -0.1); pad(0.12, -0.33, 0.1, 0.13, 0.1); pad(0.33, -0.13, 0.1, 0.13, 0.3);
      g.fillStyle = '#f4a3b5';
      pad(0, 0.2, 0.17, 0.13, 0);
      pad(-0.33, -0.12, 0.055, 0.075, -0.3); pad(-0.12, -0.32, 0.055, 0.075, -0.1); pad(0.12, -0.32, 0.055, 0.075, 0.1); pad(0.33, -0.12, 0.055, 0.075, 0.3);
    },
  };
  PALETTES.candy = {
    edge: ['#f3ecff', '#b9a4f5', '#5f48a8'], ridge: 'rgba(80,60,150,0.35)',
    face: ['#e8fff6', '#bdf2df', '#9be0cc', '#78c7b5'], ring: 'rgba(255,255,255,0.65)', ringHi: 'rgba(255,255,255,0.8)',
    rot: 0, drawSym(g, r) {
      const n = 5, R1 = r * 0.5, R2 = r * 0.27;
      g.beginPath();
      for (let i = 0; i < n * 2; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / n, rr = i % 2 ? R2 : R1;
        const x = Math.cos(a) * rr, y = Math.sin(a) * rr;
        i ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.closePath();
      g.lineJoin = 'round'; g.lineWidth = r * 0.12; g.strokeStyle = '#ffd34d'; g.stroke();
      g.fillStyle = '#ffd34d'; g.fill();
      g.beginPath(); g.ellipse(-r * 0.12, -r * 0.14, r * 0.1, r * 0.06, -0.6, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,0.85)'; g.fill();
      g.fillStyle = '#ff8fb6';
      for (const [x, y] of [[-0.55, -0.3], [0.5, 0.35], [0.45, -0.45]]) { g.beginPath(); g.arc(x * r, y * r, r * 0.05, 0, Math.PI * 2); g.fill(); }
    },
  };
  // ── 선택 도구용 글자·화살표 코인 (동전 던지기의 로우/하이, 예/아니오, 왼쪽/오른쪽, 한다/안 한다) ──
  (function addChoiceCoins() {
    // t: 색 묶음 [테두리3, 바탕4, 글자색, 글자 그림자, 고리]
    const tint = {
      silver: [['#ffffff', '#aab2bd', '#4d545e'], ['#ffffff', '#dfe3e8', '#a7afba', '#7d8691'], '#2f3744', 'rgba(255,255,255,0.6)', 'rgba(70,75,85,0.5)'],
      gold: [['#ffd9a0', '#f08c12', '#8a4a00'], ['#ffcf7a', '#f7931a', '#d97a06', '#b35f00'], '#fffaf0', 'rgba(120,55,0,0.45)', 'rgba(140,70,0,0.5)'],
      green: [['#dff7e3', '#58b872', '#1f6b3a'], ['#d9f5df', '#8fdca2', '#52b86e', '#2f8f4d'], '#ffffff', 'rgba(20,80,40,0.5)', 'rgba(20,90,45,0.5)'],
      red: [['#ffe0dc', '#e2655a', '#8f2a22'], ['#ffd6d0', '#f4948a', '#da5a4e', '#b03a30'], '#ffffff', 'rgba(110,25,20,0.5)', 'rgba(120,30,25,0.5)'],
      blue: [['#e0efff', '#5a9be0', '#244f8f'], ['#d6eaff', '#8cc2f5', '#4f93de', '#2f6cb8'], '#ffffff', 'rgba(20,50,100,0.5)', 'rgba(25,60,115,0.5)'],
      violet: [['#efe6ff', '#9b7de0', '#4b3490'], ['#e9deff', '#bba3f2', '#8f70dc', '#6a4cb8'], '#ffffff', 'rgba(50,30,110,0.5)', 'rgba(55,35,120,0.5)'],
      orange: [['#ffe3cc', '#ff8a3d', '#9a3f08'], ['#ffe0c7', '#ffb27a', '#ff8a3d', '#d9631a'], '#ffffff', 'rgba(110,45,5,0.5)', 'rgba(130,55,5,0.5)'],
      slate: [['#eef0f6', '#9aa3b8', '#444c63'], ['#eef0f6', '#c5cbda', '#929bb3', '#6b7490'], '#ffffff', 'rgba(35,42,70,0.5)', 'rgba(50,58,85,0.5)'],
    };
    const text = word => (g, r) => {
      g.font = `900 ${r * 0.8}px "Arial Black", "Segoe UI", system-ui, sans-serif`;
      const w = g.measureText(word).width, fs = r * 0.8 * Math.min(1, (r * 1.42) / w);
      g.font = `900 ${fs}px "Arial Black", "Segoe UI", system-ui, sans-serif`;
      return fs;
    };
    const arrow = dir => (g, r, fill, shadow) => {
      const d = dir, L = r * 0.62, H = r * 0.4, T = r * 0.17;   // 길이, 머리 높이, 몸통 반폭
      const path = (ox, oy) => {
        g.beginPath();
        g.moveTo(d * L + ox, oy); g.lineTo(d * (L - H * 1.1) + ox, -H + oy); g.lineTo(d * (L - H * 1.1) + ox, -T + oy);
        g.lineTo(-d * L + ox, -T + oy); g.lineTo(-d * L + ox, T + oy); g.lineTo(d * (L - H * 1.1) + ox, T + oy);
        g.lineTo(d * (L - H * 1.1) + ox, H + oy); g.closePath();
      };
      g.lineJoin = 'round'; g.lineWidth = r * 0.05;
      path(r * 0.03, r * 0.05); g.fillStyle = shadow; g.fill();
      path(0, 0); g.fillStyle = fill; g.fill();
    };
    const mk = (key, ko, en, col, word, dir) => {
      const t = tint[col];
      PALETTES[key] = {
        edge: t[0], ridge: 'rgba(40,40,50,0.4)', face: t[1], ring: t[4], ringHi: 'rgba(255,255,255,0.6)', rot: 0,
        drawSym(g, r) {
          g.textAlign = 'center'; g.textBaseline = 'middle';
          if (dir) { arrow(dir)(g, r, t[2], t[3]); return; }
          const fs = text(word)(g, r);
          g.fillStyle = t[3]; g.fillText(word, r * 0.03, r * 0.07);
          g.fillStyle = t[2]; g.fillText(word, 0, r * 0.04);
        },
      };
      COIN_SKINS.push({ key, name: ko, en, unlock: 0 });
    };
    mk('low', 'Low 코인', 'Low', 'silver', 'Low');
    mk('high', 'High 코인', 'High', 'gold', 'High');
    mk('yes', 'Yes 코인', 'Yes', 'green', 'Yes');
    mk('no', 'No 코인', 'No', 'red', 'No');
    mk('left', '← 화살표 코인', 'Left arrow', 'blue', '', -1);
    mk('right', '→ 화살표 코인', 'Right arrow', 'orange', '', 1);
    mk('do', 'Do 코인', 'Do', 'violet', 'Do');
    mk('undo', 'Undo 코인', 'Undo', 'slate', 'Undo');
  })();
  // ── 살아 움직이는 얼굴 코인 (그림 묶음 = faces/<id>/ 폴더, faces/index.js에 등록) ──
  // 표정 하나 = 그림 파일 하나 (faces/<id>/<표정>.png). 여러 장면이면 정사각형 칸을 가로로 이어 붙인다.
  // 장면 수는 (그림 가로 ÷ 세로)로 저절로 센다. 없는 표정은 비슷한 표정이나 기본(idle)으로 대신한다.
  const FACE_EXPR_LIST = ['idle', 'look-left', 'look-right', 'nod', 'think', 'smirk', 'angry', 'blink',
    'scared', 'hit', 'dizzy', 'win', 'sad', 'regret'];
  const FACE_FALLBACK = { sad: 'regret', regret: 'sad', 'look-left': 'idle', 'look-right': 'idle' };
  const FACE_FPS = { nod: 6, dizzy: 8, blink: 12, win: 3, sad: 2, regret: 2 };   // 그 밖의 여러 장면 표정은 초당 6장
  const facePacks = {};   // id → { id, name, img: {표정: Image} }
  for (const p of (window.FACE_PACKS || [])) {
    const pack = facePacks[p.id] = { id: p.id, name: p.name, en: p.en, color: p.color || '#d9a441', img: {} };
    for (const ex of FACE_EXPR_LIST) {
      const im = new Image();
      im.onload = () => { im.frames = Math.max(1, Math.round(im.naturalWidth / im.naturalHeight)); faceSprites = {}; };
      im.onerror = () => { im.bad = true; };
      im.src = `faces/${p.id}/${ex}.png`;
      pack.img[ex] = im;
    }
  }
  const packOf = key => (key && key.startsWith('pack:') ? facePacks[key.slice(5)] : null);
  const readyImg = im => im && im.complete && !im.bad && im.naturalWidth > 0;
  // 타로 카드 그림 (tarot-art/web/00~77.webp). 처음 쓸 때 불러오고, 못 불러오면 코드로 그린 그림을 쓴다
  const cardImgs = [];
  function cardImg(idx, onReady) {
    let im = cardImgs[idx];
    if (!im) {
      im = cardImgs[idx] = new Image();
      im.waiters = [];
      im.onload = () => { const w = im.waiters; im.waiters = []; w.forEach(f => f()); };
      im.onerror = () => { im.bad = true; };
      im.src = `tarot-art/web/${String(idx).padStart(2, '0')}.webp`;
    }
    if (readyImg(im)) return im;
    if (onReady && !im.bad) im.waiters.push(onReady);
    return null;
  }
  function packImg(pack, ex) {
    for (let e = ex, i = 0; e && i < 3; e = FACE_FALLBACK[e], i++) if (readyImg(pack.img[e])) return pack.img[e];
    return readyImg(pack.img.idle) ? pack.img.idle : null;
  }
  // 얼굴 코인 바탕: 12지신처럼 색마다 밝은 곳→어두운 곳 그라데이션 (mixHex는 아래에 있지만 함수라 먼저 써도 됨)
  const facePalette = col => [mixHex(col, 'w', 0.55), mixHex(col, 'w', 0.15), mixHex(col, 'b', 0.12), mixHex(col, 'b', 0.32)];
  // CSS용 같은 바탕 (고르는 화면·결과 글씨의 아이콘)
  const faceBgCss = col => { const f = facePalette(col); return `radial-gradient(circle at 35% 30%, ${f[0]}, ${f[1]} 40%, ${f[2]} 85%, ${f[3]})`; };
  // 표정 그림의 한 장면을 동전 앞면(금색 테두리 안쪽)에 둥글게 오려 붙인 동전 그림
  let faceSprites = {};
  // sc: 크게 그릴 때(동전 던지기의 큰 동전) 그만큼 고해상도로 만들어 흐려지지 않게
  function faceSprite(pack, ex, f, sc = 1) {
    const im = packImg(pack, ex);
    if (!im) return null;
    f %= im.frames || 1;
    const k0 = pack.id + '|' + ex + '|' + f, k = sc === 1 ? k0 : k0 + '|x' + sc;
    if (!faceSprites[k]) {
      const pk = 'fp|' + k0;
      const fc = facePalette(pack.color);
      PALETTES[pk] = {
        edge: PALETTES.gold.edge, ridge: PALETTES.gold.ridge, face: fc,
        ring: 'rgba(0,0,0,0)', ringHi: 'rgba(0,0,0,0)', rot: 0,
        drawSym: (g, r) => {
          // 배경을 지운 얼굴 그림을 색 동전 바탕 안쪽 고리 안에 넣고, 고리를 그 위에 다시 그려 동전에 새긴 느낌으로
          const fw = im.naturalWidth / (im.frames || 1), fh = im.naturalHeight, rr = r * 0.8;
          g.save(); g.beginPath(); g.arc(0, 0, rr, 0, Math.PI * 2); g.clip();
          g.drawImage(im, f * fw, 0, fw, fh, -rr * 1.05, -rr * 1.0, rr * 2.1, rr * 2.1);
          g.restore();
          g.beginPath(); g.arc(0, 0, rr, 0, Math.PI * 2);
          g.strokeStyle = 'rgba(120,60,0,0.6)'; g.lineWidth = Math.max(0.8, r * 0.045); g.stroke();
          g.beginPath(); g.arc(0, 0, rr, Math.PI * 0.9, Math.PI * 1.7);
          g.strokeStyle = 'rgba(255,240,200,0.6)'; g.lineWidth = Math.max(0.5, r * 0.02); g.stroke();
        },
      };
      faceSprites[k] = makeCoinSprite(R, dpr * sc, pk);
    }
    return faceSprites[k];
  }

  // 얼굴 코인의 표정 고르기 (동전마다 따로)
  const HIT_FACE = 0.3;       // 세게 부딪힌 뒤 힘든 얼굴을 보여 주는 시간(초)
  const SCARED_HOLD = 0.5;    // 무서운 얼굴을 적어도 이만큼 유지(초)
  // 평소 행동과 무게: look = 가까운 동전 쪽을 살펴봄 (곁에 없으면 좌우를 두리번거림)
  const IDLE_ACTS = [['look', 0.32], ['idle', 0.16], ['nod', 0.14], ['think', 0.13], ['smirk', 0.13], ['angry', 0.12]];
  let resultFaces = false;    // 결과가 떠 있는 동안: 화면 안 = 기뻐함 쪽, 밀려남 = 슬픔·아쉬움·화남을 번갈아
  function nearestCoin(c, maxD) {
    let best = null, bd = maxD;
    for (const o of coins) {
      if (o === c || o.layer !== c.layer) continue;
      const d = Math.hypot(o.x - c.x, o.y - c.y);
      if (d < bd) { bd = d; best = o; }
    }
    return best;
  }
  function isScared(c) {
    const fast = minDim * 1.6;   // 화면 짧은 변 × 1.6 / 초
    if (Math.hypot(c.vx, c.vy) > fast) return true;
    for (const o of coins) {
      if (o === c || o.layer !== c.layer) continue;
      const dx = o.x - c.x, dy = o.y - c.y, d = Math.hypot(dx, dy);
      if (d > R * 5 || d < 1e-6) continue;
      const closing = -((o.vx - c.vx) * dx + (o.vy - c.vy) * dy) / d;   // 다가오는 빠르기
      if (closing > minDim * 1.2) return true;
    }
    return false;
  }
  const animFrame = (ex, t0, now) => Math.floor((now - t0) * (FACE_FPS[ex] || 6));
  // 결과가 뜬 뒤에도 멈춰 있지 않고 표정을 계속 바꾼다
  const WIN_ACTS = [['win', 0.55], ['nod', 0.2], ['smirk', 0.25]];          // 화면 안 (이김)
  const LOSE_ACTS = [['sad', 1], ['regret', 1], ['angry', 1]];              // 밀려남 (짐)
  function pickAct(acts, prev, near) {
    const ok = acts.filter(([e]) => e !== prev);   // 같은 표정을 연달아 고르지 않음
    let k = Math.random() * ok.reduce((t, a) => t + a[1], 0);
    for (const [e, w] of ok) if ((k -= w) < 0) return e;
    return ok.length ? ok[ok.length - 1][0] : acts[0][0];
  }
  // 표정 하나를 정해진 시간 동안 보여 주고, 끝나면 (가끔 눈을 깜빡인 뒤) 다음 표정으로
  function cycleFace(c, acts, group, now, near) {
    let b = c.beh;
    if (!b || b.group !== group) b = null;
    if (!b || now > b.until) {
      if (b && b.ex !== 'blink' && Math.random() < 0.35) b = { group, ex: 'blink', last: b.ex, t0: now, until: now + 0.25 };
      else {
        const ex = pickAct(acts, b && (b.ex === 'blink' ? b.last : b.ex), near);
        b = { group, ex, t0: now, until: now + (ex === 'nod' ? 1.0 : group === 'play' ? 1.2 + Math.random() * 1.8 : 1 + Math.random()),
          target: ex === 'look' ? near : null };
      }
      c.beh = b;
    }
    if (b.ex === 'blink') {   // 반쯤 → 감음 → 반쯤
      const f = Math.floor((now - b.t0) / 0.07);
      return ['blink', f === 1 ? 1 : 0];
    }
    if (b.ex === 'look') {
      // 살펴보는 동전이 얼굴의 왼쪽/오른쪽 어디에 있는지 (얼굴이 돌아간 만큼 따져서)
      const o = b.target && coins.includes(b.target) ? b.target : nearestCoin(c, R * 3.5);
      if (o) b.side = ((o.x - c.x) * Math.cos(c.ang || 0) + (o.y - c.y) * Math.sin(c.ang || 0)) < 0 ? 'look-left' : 'look-right';
      else {
        // 곁에 동전이 없으면 좌우를 번갈아 두리번거린다
        if (!b.side) b.side = Math.random() < 0.5 ? 'look-left' : 'look-right';
        if (now - b.t0 > (b.until - b.t0) / 2 && !b.swapped) { b.swapped = true; b.side = b.side === 'look-left' ? 'look-right' : 'look-left'; }
      }
      return [b.side, 0];
    }
    return [b.ex, animFrame(b.ex, b.t0, now)];
  }
  function faceState(c) {
    const now = performance.now() / 1000;
    if (state === 'stopped') {
      if (resultFaces) return isOnScreen(c) ? cycleFace(c, WIN_ACTS, 'win', now) : cycleFace(c, LOSE_ACTS, 'lose', now);
      return ['dizzy', animFrame('dizzy', 0, now + (c.x % 3))];
    }
    if (now - (c.hitT || -9) < HIT_FACE) return ['hit', animFrame('hit', c.hitT, now)];
    if (isScared(c)) c.scaredT = now;
    if (now - (c.scaredT || -9) < SCARED_HOLD) return ['scared', animFrame('scared', c.scaredT, now)];
    const near = !c.beh || now > c.beh.until ? nearestCoin(c, R * 3.5) : null;
    return cycleFace(c, IDLE_ACTS, 'play', now, near);
  }
  function faceSpriteOf(c, pack) {
    const [ex, f] = faceState(c);
    return faceSprite(pack, ex, f);
  }
  const unlockedSkins = () => COIN_SKINS.filter(c => (settings.rounds || 0) >= c.unlock);
  if (settings.coin === 'face') settings.coin = 'gold';
  const skinKey = () => (unlockedSkins().some(c => c.key === settings.coin) ? settings.coin : 'gold');
  // 동전 던지기·잔돈 맞추기에 쓸 코인: 기본 코인(모양) 말고 세트 코인·내가 만든 코인도 고를 수 있음. 세트 코인이면 그 id, 아니면 null
  function mySetCoin() {
    const v = settings.coin;
    if (typeof v === 'number') return null;   // 12지신 세트는 없앴다 (예전에 고른 12지신 기본 코인은 클래식 코인으로 돌아간다)
    if (typeof v !== 'string' || COIN_SKINS.some(c => c.key === v)) return null;
    if (v.startsWith('pack:')) return packOf(v) ? v : null;
    if (v.startsWith('ic:') || v.startsWith('col:')) return BATTLE_SETS.some(b => b.items().includes(v)) ? v : null;
    if (v.startsWith('u:')) return userCoin(v) ? v : null;
    return null;
  }

  // ── 동전 대결: 12지신 동전 (동물마다 다른 색) ──
  const ZODIAC = [
    ['쥐', '子', '#a0a8b4'], ['소', '丑', '#9c6b4a'], ['호랑이', '寅', '#f39a1d'], ['토끼', '卯', '#f49ac1'],
    ['용', '辰', '#3cc46b'], ['뱀', '巳', '#1fb5a8'], ['말', '午', '#e0483b'], ['양', '未', '#efe6cf'],
    ['원숭이', '申', '#f2cf3a'], ['닭', '酉', '#9b6bd6'], ['개', '戌', '#4a8fe0'], ['돼지', '亥', '#f5b48a'],
  ].map(([ko, hanja, color]) => ({ ko, hanja, color }));
  // 사람 수 → 한 사람 동전 수 (전체 20~27개)
  const ZODIAC_PER = { 2: 12, 3: 8, 4: 6, 5: 5, 6: 4, 7: 3, 8: 3, 9: 3, 10: 2, 11: 2, 12: 2 };
  function mixHex(hex, to, k) {
    const n = parseInt(hex.slice(1), 16), t = to === 'w' ? 255 : 0;
    const ch = sh => Math.round(((n >> sh) & 255) * (1 - k) + t * k);
    return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
  }
  // 12지신 동전도 아이콘 코인과 같은 동색 (테두리·바탕 모두). 아래 BRONZE와 같은 값
  ZODIAC.forEach((z, i) => {
    PALETTES['z' + i] = {
      edge: ['#f0c08e', '#a9652f', '#5e3214'], ridge: 'rgba(60,28,8,0.5)',
      face: ['#f7dcc0', '#d9a273', '#b3713d', '#874a1f'],
      ring: 'rgba(90,42,12,0.55)', ringHi: 'rgba(255,232,205,0.55)', sym: '', zodiac: i, rot: 0,
    };
  });

  // 12지신 얼굴 그리기: g = 2D 컨텍스트, (0,0) 가운데, s = 얼굴 반지름
  function drawZodiacFace(g, i, s) {
    const OL = 'rgba(45,28,18,0.9)';
    g.save();
    g.lineJoin = 'round'; g.lineCap = 'round';
    g.lineWidth = Math.max(0.6, s * 0.06);
    const P = (x, y) => [x * s, y * s];
    const circ = (x, y, r, fill, stroke = true) => { g.beginPath(); g.arc(x * s, y * s, r * s, 0, Math.PI * 2); g.fillStyle = fill; g.fill(); if (stroke) { g.strokeStyle = OL; g.stroke(); } };
    const ell = (x, y, rx, ry, rot, fill, stroke = true) => { g.beginPath(); g.ellipse(x * s, y * s, rx * s, ry * s, rot, 0, Math.PI * 2); g.fillStyle = fill; g.fill(); if (stroke) { g.strokeStyle = OL; g.stroke(); } };
    const poly = (pts, fill, stroke = true) => { g.beginPath(); pts.forEach(([x, y], k) => (k ? g.lineTo(x * s, y * s) : g.moveTo(x * s, y * s))); g.closePath(); g.fillStyle = fill; g.fill(); if (stroke) { g.strokeStyle = OL; g.stroke(); } };
    const line = (pts, col = OL, w) => { g.beginPath(); pts.forEach(([x, y], k) => (k ? g.lineTo(x * s, y * s) : g.moveTo(x * s, y * s))); g.strokeStyle = col; if (w) g.lineWidth = w * s; g.stroke(); g.lineWidth = Math.max(0.6, s * 0.06); };
    const eyes = (y = -0.05, dx = 0.27, r = 0.1) => { for (const d of [-1, 1]) { circ(d * dx, y, r, '#1d1410', false); circ(d * dx + r * 0.35, y - r * 0.35, r * 0.35, '#fff', false); } };
    const cheeks = (y = 0.22, dx = 0.45, col = 'rgba(255,120,140,0.45)') => { for (const d of [-1, 1]) ell(d * dx, y, 0.13, 0.08, 0, col, false); };
    const smile = (y = 0.45, w = 0.14) => { g.beginPath(); g.moveTo(-w * s, y * s); g.quadraticCurveTo(-w / 2 * s, (y + 0.1) * s, 0, y * s); g.quadraticCurveTo(w / 2 * s, (y + 0.1) * s, w * s, y * s); g.strokeStyle = OL; g.stroke(); };
    switch (i) {
      case 0: // 쥐: 둥근 큰 귀, 분홍 코, 수염
        for (const d of [-1, 1]) { circ(d * 0.6, -0.55, 0.4, '#9aa0aa'); circ(d * 0.6, -0.55, 0.24, '#f4a7b9', false); }
        ell(0, 0.12, 0.72, 0.68, 0, '#b4bac3');
        eyes(-0.02, 0.26); cheeks(0.25, 0.45);
        circ(0, 0.3, 0.1, '#f07893');
        for (const d of [-1, 1]) { line([[d * 0.18, 0.32], [d * 0.7, 0.2]]); line([[d * 0.18, 0.38], [d * 0.7, 0.42]]); }
        break;
      case 1: // 소: 뿔, 옆으로 난 귀, 분홍 주둥이, 얼룩
        for (const d of [-1, 1]) { poly([[d * 0.3, -0.55], [d * 0.85, -0.95], [d * 0.62, -0.5]], '#f3e3b5'); ell(d * 0.82, -0.3, 0.26, 0.13, d * 0.35, '#7a4b2c'); }
        ell(0, 0.08, 0.66, 0.72, 0, '#f6efe4');
        g.save(); g.beginPath(); g.ellipse(0, 0.08 * s, 0.66 * s, 0.72 * s, 0, 0, Math.PI * 2); g.clip();
        ell(-0.45, -0.35, 0.35, 0.3, 0.4, '#7a4b2c', false); g.restore();
        ell(0, 0.08, 0.66, 0.72, 0, 'rgba(0,0,0,0)');
        eyes(-0.1, 0.27);
        ell(0, 0.48, 0.5, 0.3, 0, '#f6b3b3');
        for (const d of [-1, 1]) ell(d * 0.18, 0.47, 0.07, 0.1, 0, '#8a4b4b', false);
        break;
      case 2: // 호랑이: 줄무늬, 흰 주둥이
        for (const d of [-1, 1]) { circ(d * 0.58, -0.58, 0.24, '#f39a1d'); circ(d * 0.58, -0.58, 0.12, '#3a2414', false); }
        circ(0, 0.05, 0.78, '#f7a531');
        for (const [x, y, w, h, r] of [[0, -0.6, 0.07, 0.17, 0], [-0.2, -0.55, 0.06, 0.13, -0.3], [0.2, -0.55, 0.06, 0.13, 0.3]]) ell(x, y, w, h, r, '#3a2414', false);
        for (const d of [-1, 1]) { ell(d * 0.68, 0.0, 0.14, 0.05, d * 0.2, '#3a2414', false); ell(d * 0.66, 0.18, 0.12, 0.045, -d * 0.1, '#3a2414', false); }
        for (const d of [-1, 1]) circ(d * 0.17, 0.36, 0.22, '#fff6e6', false);
        eyes(-0.12, 0.28);
        poly([[-0.1, 0.2], [0.1, 0.2], [0, 0.31]], '#d0505a', false);
        smile(0.42, 0.12);
        break;
      case 3: // 토끼: 긴 귀
        for (const d of [-1, 1]) { ell(d * 0.27, -0.62, 0.17, 0.46, d * 0.12, '#fbf7f8'); ell(d * 0.27, -0.6, 0.08, 0.32, d * 0.12, '#f7aac2', false); }
        ell(0, 0.25, 0.66, 0.6, 0, '#fbf7f8');
        eyes(0.15, 0.26); cheeks(0.4, 0.42);
        poly([[-0.08, 0.36], [0.08, 0.36], [0, 0.44]], '#f07893', false);
        line([[0, 0.44], [0, 0.5]]); smile(0.52, 0.1);
        break;
      case 4: // 용: 뿔, 큰 주둥이, 수염
        for (const d of [-1, 1]) { poly([[d * 0.22, -0.5], [d * 0.55, -1.0], [d * 0.45, -0.45]], '#ffd34d'); }
        poly([[-0.1, -0.68], [0, -0.85], [0.1, -0.68]], '#2c9e55');
        ell(0, -0.05, 0.62, 0.6, 0, '#3cc46b');
        ell(0, 0.42, 0.55, 0.36, 0, '#8fe0a7');
        for (const d of [-1, 1]) ell(d * 0.17, 0.35, 0.06, 0.04, 0, '#1d5c33', false);
        for (const d of [-1, 1]) { circ(d * 0.27, -0.2, 0.15, '#fff8c8'); circ(d * 0.27, -0.2, 0.07, '#1d1410', false); }
        for (const d of [-1, 1]) { g.beginPath(); g.moveTo(d * 0.5 * s, 0.38 * s); g.quadraticCurveTo(d * 0.95 * s, 0.3 * s, d * 0.85 * s, 0.75 * s); g.strokeStyle = '#ff8a2a'; g.lineWidth = 0.07 * s; g.stroke(); g.lineWidth = Math.max(0.6, s * 0.06); }
        smile(0.6, 0.2);
        break;
      case 5: // 뱀: 갸름한 머리, 혀, 무늬
        line([[0, 0.72], [0, 0.95]], '#e0303a', 0.06); line([[0, 0.95], [-0.1, 1.05]], '#e0303a', 0.05); line([[0, 0.95], [0.1, 1.05]], '#e0303a', 0.05);
        ell(0, 0.05, 0.6, 0.72, 0, '#2fc4b4');
        for (const [x, y] of [[0, -0.5], [-0.22, -0.32], [0.22, -0.32]]) poly([[x, y - 0.1], [x + 0.08, y], [x, y + 0.1], [x - 0.08, y]], '#178a7e', false);
        for (const d of [-1, 1]) { circ(d * 0.25, 0.0, 0.16, '#fffbe0'); ell(d * 0.25, 0.0, 0.05, 0.12, 0, '#1d1410', false); }
        for (const d of [-1, 1]) circ(d * 0.1, 0.42, 0.03, '#0f5e56', false);
        smile(0.58, 0.2);
        break;
      case 6: // 말: 긴 얼굴, 갈기, 흰 줄
        for (const d of [-1, 1]) poly([[d * 0.18, -0.6], [d * 0.38, -0.98], [d * 0.45, -0.52]], '#a0623a');
        ell(0, 0.05, 0.48, 0.82, 0, '#b8743f');
        poly([[-0.05, -0.75], [0.05, -0.75], [0.08, 0.15], [-0.08, 0.15]], '#fff3e0', false);
        for (const [x, y, r] of [[-0.12, -0.72, 0.15], [0.08, -0.76, 0.14], [-0.3, -0.6, 0.12]]) circ(x, y, r, '#4a2a16', false);
        for (const d of [-1, 1]) circ(d * 0.26, -0.2, 0.08, '#1d1410', false);
        for (const d of [-1, 1]) circ(d * 0.26 + 0.03, -0.23, 0.03, '#fff', false);
        ell(0, 0.6, 0.36, 0.27, 0, '#e3b48a');
        for (const d of [-1, 1]) ell(d * 0.14, 0.58, 0.05, 0.08, 0, '#5a3420', false);
        break;
      case 7: // 양: 복슬 털, 말린 뿔
        for (let k = 0; k < 9; k++) { const a = Math.PI * (1.05 + (k / 8) * 0.9); circ(Math.cos(a) * 0.6, Math.sin(a) * 0.55 - 0.05, 0.24, '#ffffff'); }
        for (const d of [-1, 1]) { circ(d * 0.62, 0.05, 0.2, '#d8c39a'); circ(d * 0.62, 0.05, 0.09, '#b39a6a', false); }
        ell(0, 0.18, 0.42, 0.52, 0, '#f3dfc0');
        for (let k = -1; k <= 1; k++) circ(k * 0.18, -0.38, 0.16, '#ffffff');
        eyes(0.1, 0.18, 0.08); cheeks(0.35, 0.3);
        poly([[-0.07, 0.4], [0.07, 0.4], [0, 0.47]], '#8a5a4a', false); smile(0.53, 0.09);
        break;
      case 8: // 원숭이: 큰 귀, 하트 모양 얼굴
        for (const d of [-1, 1]) { circ(d * 0.8, 0.02, 0.26, '#9a6233'); circ(d * 0.8, 0.02, 0.14, '#f2c99a', false); }
        circ(0, 0.02, 0.74, '#9a6233');
        for (const d of [-1, 1]) circ(d * 0.2, -0.05, 0.3, '#f2c99a', false);
        ell(0, 0.35, 0.46, 0.33, 0, '#f2c99a', false);
        eyes(-0.05, 0.2, 0.09);
        for (const d of [-1, 1]) circ(d * 0.06, 0.25, 0.025, '#5a3420', false);
        smile(0.42, 0.18);
        break;
      case 9: // 닭: 볏, 부리, 턱볏
        for (const [x, y, r] of [[-0.24, -0.72, 0.17], [0, -0.82, 0.2], [0.24, -0.72, 0.17]]) circ(x, y, r, '#e0303a');
        circ(0, 0.05, 0.7, '#fffdf7');
        eyes(-0.12, 0.27);
        ell(0, 0.48, 0.1, 0.16, 0, '#e0303a');
        poly([[-0.17, 0.18], [0.17, 0.18], [0, 0.4]], '#ffb21a');
        line([[-0.15, 0.25], [0.15, 0.25]]);
        cheeks(0.22, 0.45);
        break;
      case 10: // 개: 늘어진 귀, 흰 주둥이, 혀
        circ(0, 0.05, 0.7, '#e2b072');
        for (const d of [-1, 1]) ell(d * 0.68, -0.05, 0.2, 0.42, d * -0.35, '#8a5a2e');
        ell(0.3, -0.25, 0.18, 0.15, 0, '#8a5a2e', false);
        ell(0, 0.4, 0.44, 0.32, 0, '#fff7ea');
        eyes(-0.12, 0.27);
        ell(0, 0.27, 0.13, 0.09, 0, '#2a1a12', false);
        line([[0, 0.34], [0, 0.44]]); smile(0.44, 0.13);
        ell(0, 0.55, 0.08, 0.1, 0, '#f07893');
        break;
      default: // 돼지: 세모 귀, 큰 코
        for (const d of [-1, 1]) poly([[d * 0.3, -0.58], [d * 0.72, -0.82], [d * 0.68, -0.35]], '#f28fa6');
        circ(0, 0.05, 0.76, '#f7b4c3');
        eyes(-0.15, 0.3); cheeks(0.25, 0.52, 'rgba(240,90,120,0.35)');
        ell(0, 0.3, 0.32, 0.23, 0, '#f28fa6');
        for (const d of [-1, 1]) ell(d * 0.11, 0.3, 0.06, 0.1, 0, '#a8495f', false);
        smile(0.62, 0.12);
    }
    g.restore();
  }

  // 메뉴와 결과 글씨에 넣을 동물 얼굴 그림 (동그란 동전 바탕 포함)
  const faceUrls = {};
  function zodiacIcon(i) {
    if (!faceUrls[i]) {
      const px = 96, cv = document.createElement('canvas'); cv.width = cv.height = px;
      const g = cv.getContext('2d');
      const c0 = px / 2, rr = px * 0.48;
      const eg = g.createLinearGradient(0, 0, px, px);
      PALETTES['z' + i].edge.forEach((col, k) => eg.addColorStop([0, 0.45, 1][k], col));
      g.beginPath(); g.arc(c0, c0, rr, 0, Math.PI * 2); g.fillStyle = eg; g.fill();
      g.strokeStyle = PALETTES['z' + i].ridge; g.lineWidth = px * 0.012;
      for (let k = 0; k < 48; k++) { const a = (k / 48) * Math.PI * 2; g.beginPath(); g.moveTo(c0 + Math.cos(a) * rr * 0.9, c0 + Math.sin(a) * rr * 0.9); g.lineTo(c0 + Math.cos(a) * rr * 0.99, c0 + Math.sin(a) * rr * 0.99); g.stroke(); }
      const fg = g.createRadialGradient(c0 - rr * 0.35, c0 - rr * 0.4, rr * 0.1, c0, c0, rr * 0.86);
      PALETTES['z' + i].face.forEach((col, k) => fg.addColorStop([0, 0.4, 0.85, 1][k], col));
      g.beginPath(); g.arc(c0, c0, rr * 0.86, 0, Math.PI * 2); g.fillStyle = fg; g.fill();
      g.translate(px / 2, px / 2); drawZodiacFace(g, i, px * 0.29);
      faceUrls[i] = cv.toDataURL();
    }
    return `<img class="zi" src="${faceUrls[i]}" alt="${ZODIAC[i].ko}">`;
  }

  const nm = o => (o ? tr(o.name, o.en || o.name) : '');   // 목록 항목의 이름 (한국어 name, 영어 en)
  // ── 동전 대결에 쓰는 코인 종류. 한 판에는 한 종류만 쓴다. 새 종류(로봇, 동물, 귀신 …)는 이 목록에 추가 ──
  // items(): 고를 수 있는(모은) 코인 id 목록. 12지신은 0~11, 얼굴 코인은 'pack:<id>'
  // ── 아이콘 코인 세트 (coin-icons/*.svg, Microsoft Fluent Emoji · MIT) ──
  // 코인 id: 숫자 = 12지신, 'pack:x' = 인물, 'ic:파일' = 아이콘 코인, 'col:키' = 색깔 코인, 'u:x' = 내가 만든 코인
  const ICON_SETS = [
    // 음식 세트: 식사·간식·과일·채소·카페·음료를 한 세트로 (개수 제한 없음)
    { key: 'food', name: '음식', en: 'Food', coins: [
      ['steaming-bowl', '라면', 'Ramen'], ['pizza', '피자', 'Pizza'], ['hamburger', '햄버거', 'Burger'], ['poultry-leg', '치킨', 'Chicken'],
      ['sushi', '초밥', 'Sushi'], ['dumpling', '만두', 'Dumplings'], ['curry-rice', '카레', 'Curry'], ['cut-of-meat', '고기', 'Meat'],
      ['pot-of-food', '찌개', 'Stew'], ['bento-box', '도시락', 'Bento'], ['spaghetti', '파스타', 'Pasta'], ['sandwich', '샌드위치', 'Sandwich'],
      ['cooked-rice', '밥', 'Rice'], ['rice-ball', '삼각김밥', 'Rice ball'], ['meat-on-bone', '갈비', 'Ribs'], ['shallow-pan-of-food', '볶음밥', 'Fried rice'],
      ['oden', '어묵', 'Fish cake'], ['fried-shrimp', '새우튀김', 'Fried shrimp'], ['hot-dog', '핫도그', 'Hot dog'], ['taco', '타코', 'Taco'],
      ['burrito', '부리또', 'Burrito'], ['french-fries', '감자튀김', 'Fries'], ['green-salad', '샐러드', 'Salad'], ['takeout-box', '중국집', 'Chinese takeout'],
      ['bread', '빵', 'Bread'], ['croissant', '크루아상', 'Croissant'], ['pancakes', '팬케이크', 'Pancakes'], ['waffle', '와플', 'Waffle'],
      ['hot-beverage', '커피', 'Coffee'], ['bubble-tea', '버블티', 'Bubble tea'], ['tropical-drink', '주스', 'Juice'], ['glass-of-milk', '우유', 'Milk'],
      ['teacup-without-handle', '녹차', 'Green tea'], ['beer-mug', '맥주', 'Beer'], ['wine-glass', '와인', 'Wine'], ['cocktail-glass', '칵테일', 'Cocktail'],
      ['sake', '소주', 'Soju'], ['shortcake', '케이크', 'Cake'], ['ice-cream', '아이스크림', 'Ice cream'], ['shaved-ice', '빙수', 'Shaved ice'],
      ['doughnut', '도넛', 'Doughnut'], ['cookie', '쿠키', 'Cookie'], ['popcorn', '팝콘', 'Popcorn'], ['chocolate-bar', '초콜릿', 'Chocolate'],
      ['egg', '계란', 'Egg'], ['cooking', '계란후라이', 'Fried egg'], ['bowl-with-spoon', '죽', 'Porridge'], ['roasted-sweet-potato', '군고구마', 'Sweet potato'],
      ['ear-of-corn', '옥수수', 'Corn'], ['bacon', '베이컨', 'Bacon'], ['cheese-wedge', '치즈', 'Cheese'], ['bagel', '베이글', 'Bagel'],
      ['baguette-bread', '바게트', 'Baguette'], ['pretzel', '프레첼', 'Pretzel'], ['flatbread', '난', 'Naan'], ['falafel', '팔라펠', 'Falafel'],
      ['tamale', '타말레', 'Tamale'], ['fondue', '퐁듀', 'Fondue'], ['moon-cake', '월병', 'Moon cake'], ['dango', '경단', 'Dango'],
      ['rice-cracker', '쌀과자', 'Rice cracker'], ['fortune-cookie', '포춘쿠키', 'Fortune cookie'], ['fish-cake-with-swirl', '나루토마키', 'Naruto'], ['oyster', '굴', 'Oyster'],
      ['lobster', '랍스터', 'Lobster'], ['shrimp', '새우', 'Shrimp'], ['crab', '게', 'Crab'], ['canned-food', '통조림', 'Canned food'],
      ['red-apple', '사과', 'Apple'], ['green-apple', '풋사과', 'Green apple'], ['pear', '배', 'Pear'],
      ['tangerine', '귤', 'Tangerine'], ['lemon', '레몬', 'Lemon'], ['banana', '바나나', 'Banana'], ['watermelon', '수박', 'Watermelon'],
      ['grapes', '포도', 'Grapes'], ['strawberry', '딸기', 'Strawberry'], ['blueberries', '블루베리', 'Blueberries'], ['melon', '멜론', 'Melon'],
      ['cherries', '체리', 'Cherries'], ['peach', '복숭아', 'Peach'], ['mango', '망고', 'Mango'], ['pineapple', '파인애플', 'Pineapple'],
      ['coconut', '코코넛', 'Coconut'], ['kiwi-fruit', '키위', 'Kiwi'], ['tomato', '토마토', 'Tomato'], ['avocado', '아보카도', 'Avocado'],
      ['eggplant', '가지', 'Eggplant'], ['potato', '감자', 'Potato'], ['carrot', '당근', 'Carrot'], ['hot-pepper', '고추', 'Chili'],
      ['broccoli', '브로콜리', 'Broccoli'], ['mushroom', '버섯', 'Mushroom'], ['chestnut', '밤', 'Chestnut'], ['peanuts', '땅콩', 'Peanuts'],
      ['garlic', '마늘', 'Garlic'], ['onion', '양파', 'Onion'], ['cucumber', '오이', 'Cucumber'], ['bell-pepper', '파프리카', 'Bell pepper'],
      ['leafy-green', '상추', 'Lettuce'], ['cupcake', '컵케이크', 'Cupcake'], ['birthday-cake', '생일케이크', 'Birthday cake'], ['pie', '파이', 'Pie'],
      ['custard', '푸딩', 'Pudding'], ['soft-ice-cream', '소프트콘', 'Soft serve'], ['candy', '사탕', 'Candy'], ['lollipop', '막대사탕', 'Lollipop'],
      ['honey-pot', '꿀', 'Honey'], ['cup-with-straw', '탄산음료', 'Soda'], ['beverage-box', '팩음료', 'Juice box'], ['teapot', '홍차', 'Tea'],
      ['mate', '마테차', 'Mate'], ['bottle-with-popping-cork', '샴페인', 'Champagne'], ['tumbler-glass', '위스키', 'Whisky'], ['clinking-beer-mugs', '건배', 'Cheers'],
      ['ice', '얼음', 'Ice']] },
  ];
  const COLOR_COINS = [
    ['red', '빨강', 'Red', '#e53935'], ['orange', '주황', 'Orange', '#fb8c00'], ['yellow', '노랑', 'Yellow', '#fdd835'], ['green', '초록', 'Green', '#43a047'],
    ['blue', '파랑', 'Blue', '#1e88e5'], ['navy', '남색', 'Navy', '#283593'], ['purple', '보라', 'Purple', '#8e24aa'], ['pink', '분홍', 'Pink', '#ec6fa6'],
    ['white', '하양', 'White', '#f2f2f2'], ['black', '검정', 'Black', '#2b2b2b'],
  ];
  const ICON_NAMES = {};
  for (const s of ICON_SETS) for (const [f, ko, en] of s.coins) ICON_NAMES[f] = { name: ko, en };
  const colorOf = key => COLOR_COINS.find(c => c[0] === key);
  const ICON_LIB = [    { key: "food", name: "음식", en: "Food", items: "steaming-bowl pizza hamburger poultry-leg sushi dumpling curry-rice cut-of-meat pot-of-food bento-box spaghetti sandwich hot-dog taco burrito french-fries cooking cooked-rice rice-ball rice-cracker oden fried-shrimp fish-cake-with-swirl shallow-pan-of-food green-salad bread croissant bagel pancakes waffle cheese-wedge bacon meat-on-bone flatbread falafel takeout-box moon-cake dango oyster lobster shrimp crab popcorn canned-food egg bowl-with-spoon roasted-sweet-potato baguette-bread pretzel tamale fondue fortune-cookie cucumber bell-pepper leafy-green teapot".split(" ") },
    { key: "fruit", name: "과일·채소", en: "Fruit & veg", items: "red-apple green-apple pear tangerine lemon banana watermelon grapes strawberry blueberries melon cherries peach mango pineapple coconut kiwi-fruit tomato avocado eggplant potato carrot ear-of-corn hot-pepper broccoli mushroom chestnut peanuts garlic onion".split(" ") },
    { key: "drink", name: "음료", en: "Drinks", items: "hot-beverage bubble-tea tropical-drink glass-of-milk beer-mug clinking-beer-mugs wine-glass cocktail-glass teacup-without-handle sake bottle-with-popping-cork tumbler-glass cup-with-straw beverage-box mate ice baby-bottle".split(" ") },
    { key: "sweet", name: "디저트", en: "Desserts", items: "shortcake birthday-cake cupcake ice-cream soft-ice-cream shaved-ice doughnut cookie chocolate-bar candy lollipop custard honey-pot pie".split(" ") },
    { key: "animal", name: "동물", en: "Animals", items: "dog-face cat-face mouse-face hamster rabbit-face fox bear panda koala tiger-face lion cow-face pig-face frog monkey-face chicken penguin bird baby-chick duck owl unicorn horse-face wolf turtle snake dragon-face whale dolphin fish tropical-fish octopus butterfly honeybee lady-beetle snail".split(" ") },
    { key: "activity", name: "놀이·운동", en: "Activities", items: "soccer-ball basketball baseball tennis volleyball bowling ping-pong badminton ice-skate skis video-game joystick game-die puzzle-piece chess-pawn musical-note guitar microphone headphone artist-palette movie-camera clapper-board ticket books camera".split(" ") },
    { key: "place", name: "장소·탈것", en: "Places", items: "house house-with-garden office-building school hospital department-store convenience-store hotel stadium classical-building beach-with-umbrella camping mountain national-park ferris-wheel roller-coaster automobile bus taxi train airplane bicycle ship rocket".split(" ") },
    { key: "object", name: "물건", en: "Things", items: "wrapped-gift balloon party-popper money-bag gem-stone crown trophy 1st-place-medal light-bulb mobile-phone laptop alarm-clock key lipstick t-shirt dress high-heeled-shoe running-shoe handbag umbrella shopping-cart bed couch-and-lamp toilet broom soap toothbrush pill".split(" ") },
    { key: "symbol", name: "기호", en: "Symbols", items: "red-heart orange-heart yellow-heart green-heart blue-heart purple-heart star glowing-star sparkles fire rainbow sun crescent-moon snowflake four-leaf-clover cherry-blossom sunflower rose thumbs-up-default ok-hand-default victory-hand-default red-question-mark check-mark-button cross-mark hundred-points".split(" ") },
  ];

  // ── 내가 만든 코인·세트: 이 기기(브라우저)에만 저장. 서버로 보내지 않는다 ──
  // coins: { id: { name, base?: 다른 코인 id, icon?: 아이콘 파일, emoji?: 글자, photo?: 사진(dataURL) } }
  // sets: [{ id, name, coins: [코인 id …] }]  (개수 제한 없음)
  const CUSTOM_KEY = 'coinshake.custom';
  let custom = { coins: {}, sets: [] };
  try { const v = JSON.parse(localStorage.getItem(CUSTOM_KEY)); if (v && v.coins && Array.isArray(v.sets)) custom = v; } catch (e) { /* 무시 */ }
  function saveCustom() {
    try { localStorage.setItem(CUSTOM_KEY, JSON.stringify(custom)); return true; }
    catch (e) { return false; }   // 저장 공간이 꽉 참 (사진이 너무 많을 때)
  }
  // 색깔 세트를 없앴으므로, 내 세트에 넣어 둔 색깔 코인도 뺀다
  (function dropColorCoins() {
    const gone = Object.keys(custom.coins).filter(k => String(custom.coins[k].base || '').startsWith('col:'));
    if (!gone.length) return;
    gone.forEach(k => delete custom.coins[k]);
    custom.sets.forEach(st => { st.coins = st.coins.filter(k => !gone.includes(k)); });
    saveCustom();
  })();
  const newCustomId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  // 처음 한 번: '코인의 선택'을 어떻게 쓰는지 보여 주는 예제 선택세트를 내 선택세트에 넣어 둔다 (내가 만든 세트와 같아서 지우거나 고칠 수 있고, 지우면 다시 만들지 않는다)
  if (!custom.sampleLunch) {
    const st = { id: newCustomId() + 's', name: '점심메뉴 정하기(샘플)', coins: [] };
    ['한식', '중식', '일식', '양식', '분식'].forEach((nameKo, i) => { const cid = newCustomId() + i; custom.coins[cid] = { name: nameKo, emoji: nameKo }; st.coins.push(cid); });
    custom.sets.push(st); custom.sampleLunch = true; saveCustom();
  }
  const userCoin = id => (typeof id === 'string' && id.startsWith('u:') ? custom.coins[id.slice(2)] : null);
  // 그림을 정할 때 쓰는 코인 (가져온 코인은 원래 코인의 그림)
  function coinVisual(id) {
    const u = userCoin(id);
    if (u && u.base !== undefined && u.base !== null) return u.base;   // 가져올 때 이미 원래 그림 코인으로 바꿔 둠
    return id;
  }
  function coinName(id) {
    if (typeof id === 'number') return tr(ZODIAC[id].ko, ZODIAC_EN[id]);
    if (typeof id !== 'string') return '';
    if (id.startsWith('pack:')) return nm(packOf(id) || { name: id });
    if (id.startsWith('skin:')) { const sk = COIN_SKINS.find(c => c.key === id.slice(5)); return sk ? nm(sk) : '?'; }
    if (id.startsWith('ic:')) return nm(ICON_NAMES[id.slice(3)] || { name: id.slice(3) });
    if (id.startsWith('col:')) { const c = colorOf(id.slice(4)); return c ? tr(c[1], c[2]) : ''; }
    const u = userCoin(id);
    return u ? (u.name || tr('이름 없음', 'No name')) : '?';
  }
  const coinColor = id => {
    const v = coinVisual(id);
    if (typeof v === 'number') return ZODIAC[v].color;
    if (packOf(v)) return packOf(v).color;
    if (typeof v === 'string' && v.startsWith('col:')) return (colorOf(v.slice(4)) || [])[3] || '#d9a441';
    return '#d9a441';
  };
  // 그림 파일 불러오기 (다 불러오면 동전 그림을 새로 만든다)
  const imgCache = {};
  function loadImg(src) {
    let im = imgCache[src];
    if (!im) {
      im = imgCache[src] = new Image();
      im.onload = () => { iconSprites = {}; };
      im.onerror = () => { im.bad = true; };
      im.src = src;
    }
    return readyImg(im) ? im : null;
  }
  const iconSrc = f => `coin-icons/${f}.svg`;
  // 아이콘에 흰 테두리(스티커처럼) + 옅은 그림자를 둘러 동전 바탕 위에서도 또렷하게
  const OUT_PAD = 0.1;
  function outlinedIcon(im, px) {
    px = Math.max(16, Math.round(px));
    const pad = Math.round(px * OUT_PAD), size = px + pad * 2;
    const sil = document.createElement('canvas'); sil.width = sil.height = size;
    const s2 = sil.getContext('2d');
    s2.drawImage(im, pad, pad, px, px);
    s2.globalCompositeOperation = 'source-in'; s2.fillStyle = '#fff'; s2.fillRect(0, 0, size, size);
    const cv = document.createElement('canvas'); cv.width = cv.height = size;
    const g = cv.getContext('2d'), w = Math.max(1.5, px * 0.05);
    g.save(); g.shadowColor = 'rgba(40,18,4,0.55)'; g.shadowBlur = w * 1.6; g.shadowOffsetY = w * 0.4;
    for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; g.drawImage(sil, Math.cos(a) * w, Math.sin(a) * w); }
    g.restore();
    for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; g.drawImage(sil, Math.cos(a) * w, Math.sin(a) * w); }
    g.drawImage(im, pad, pad, px, px);
    return cv;
  }
  const BRONZE = { edge: ['#f0c08e', '#a9652f', '#5e3214'], ridge: 'rgba(60,28,8,0.5)',
    face: ['#f7dcc0', '#d9a273', '#b3713d', '#874a1f'], ring: 'rgba(90,42,12,0.55)', ringHi: 'rgba(255,232,205,0.55)' };
  // 아이콘·색깔·사진·글자 코인의 동전 그림
  var iconSprites = {};   // var: 화면 크기 바꾸기(앞쪽 코드)에서도 비울 수 있게
  function iconSpriteOf(v) {
    if (iconSprites[v]) return iconSprites[v];
    const u = userCoin(v);
    let draw = null, face = null;
    if (v.startsWith('col:')) {
      const c = colorOf(v.slice(4)), col = c ? c[3] : '#d9a441';
      face = [mixHex(col, 'w', 0.5), mixHex(col, 'w', 0.12), mixHex(col, 'b', 0.12), mixHex(col, 'b', 0.3)];
    } else {
      const src = v.startsWith('ic:') ? iconSrc(v.slice(3)) : u && u.icon ? iconSrc(u.icon) : u && u.web ? u.web : u && u.photo ? u.photo : null;
      if (src) {
        const im = loadImg(src);
        if (!im) return null;   // 아직 안 읽힘: 잠깐 기본 금화
        const photo = !!(u && u.photo && !u.icon && !u.web);
        draw = (g, r) => {
          if (photo) {
            g.save(); g.beginPath(); g.arc(0, 0, r * 0.74, 0, Math.PI * 2); g.clip();
            const s = Math.min(im.naturalWidth, im.naturalHeight), k = (r * 1.48) / s;
            g.drawImage(im, -im.naturalWidth * k / 2, -im.naturalHeight * k / 2, im.naturalWidth * k, im.naturalHeight * k);
            g.restore();
          } else { const sz = r * 1.24, oc = outlinedIcon(im, sz * (g.getTransform ? g.getTransform().a : 1)); g.drawImage(oc, -sz / 2 - sz * OUT_PAD, -sz / 2 - sz * OUT_PAD, sz * (1 + OUT_PAD * 2), sz * (1 + OUT_PAD * 2)); }
        };
      } else if (u && u.emoji) {
        const t = u.emoji;
        draw = (g, r) => {
          const n = [...t].length, fs = r * (n <= 1 ? 0.95 : n === 2 ? 0.6 : n === 3 ? 0.44 : 0.36);
          g.font = `700 ${fs}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",system-ui,sans-serif`;
          g.fillStyle = '#5a3a08'; g.fillText(t, 0, r * 0.05);
        };
      }
    }
    const pk = 'ip|' + v;
    // 동(브론즈) 동전: 노란 바탕이면 음식 그림(만두 등)이 잘 안 보여서 차분한 구리색으로
    PALETTES[pk] = { edge: BRONZE.edge, ridge: BRONZE.ridge, face: face || BRONZE.face,
      ring: BRONZE.ring, ringHi: BRONZE.ringHi, rot: 0, symFill: 'rgba(0,0,0,0)', symShadow: 'rgba(0,0,0,0)', sym: ' ',
      drawSym: draw || (() => {}) };
    return (iconSprites[v] = makeCoinSprite(R, dpr, pk));
  }
  // 메뉴·결과 글씨에 넣는 작은 코인 그림 (HTML)
  function coinIconHtml(id, cls = '') {
    const v = coinVisual(id), name = esc(coinName(id)), u = userCoin(v);
    if (typeof v === 'number' || (typeof v === 'string' && v.startsWith('pack:'))) return baseIcon(v);
    if (v.startsWith('skin:')) return `<img class="zi ${cls}" src="${coinThumb(v.slice(5))}" alt="${name}">`;
    if (v.startsWith('col:')) return `<em class="zi ic ${cls}" style="--face:${faceBgCss(coinColor(v))}" role="img" aria-label="${name}"></em>`;
    if (u && u.web && !u.icon) return `<em class="zi ic ${cls}" role="img" aria-label="${name}"><img src="${u.web}" alt=""></em>`;   // 인터넷에서 찾아 온 아이콘 (이 휴대폰에 저장해 둠)
    if (v.startsWith('ic:') || (u && u.icon)) return `<em class="zi ic ${cls}" role="img" aria-label="${name}"><img src="${iconSrc(v.startsWith('ic:') ? v.slice(3) : u.icon)}" alt=""></em>`;
    if (u && u.photo) return `<em class="zi ic photo ${cls}" role="img" aria-label="${name}"><img src="${u.photo}" alt=""></em>`;
    if (u && u.emoji) { const n = [...u.emoji].length, k = n <= 1 ? 56 : n === 2 ? 36 : n === 3 ? 27 : 21;
      return `<em class="zi ic emo ${cls}" role="img" aria-label="${name}"><svg viewBox="0 0 100 100"><text x="50" y="54" font-size="${k}" text-anchor="middle" dominant-baseline="middle">${esc(u.emoji)}</text></svg></em>`; }
    return `<em class="zi ic ${cls}"></em>`;
  }
  const esc = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

  // 내 코인의 '클래식 코인'에 보여 주는 것: 기본 코인 + 인물 코인 (음식 코인은 목록에서 뺐다. 게임 코인 풀로는 계속 씀)
  const classicExtra = () => BATTLE_SETS.filter(b2 => b2.key === 'face');
  const BATTLE_SETS = [
    { key: 'face', name: '인물 코인', en: 'Character coins', items: () => Object.keys(facePacks).map(id => 'pack:' + id) },
  ];
  // 동전 대결에서 고를 수 있는 세트: 기본 세트 + 내가 만든 세트
  const userSetOf = st => ({ key: 'user:' + st.id, name: st.name || tr('이름 없는 선택세트', 'Untitled set'), en: st.name || tr('이름 없는 선택세트', 'Untitled set'), user: st.id, items: () => st.coins.filter(c => custom.coins[c]).map(c => 'u:' + c) });
  const battleSets = () => BATTLE_SETS.concat(custom.sets.map(userSetOf));
  const battleSet = () => battleSets().find(b => b.key === settings.battleSet) || BATTLE_SETS[0];
  // 코인의 선택에서는 내가 만든 선택세트의 코인만 쓴다 (클래식·인물 코인은 나오지 않는다)
  const pickSets = () => custom.sets.map(userSetOf).filter(b => b.items().length);
  const pickSet = () => pickSets().find(b => b.key === settings.battleSet) || pickSets()[0] || null;
  const playerName = id => coinName(id);
  const ZODIAC_EN = ['Rat', 'Ox', 'Tiger', 'Rabbit', 'Dragon', 'Snake', 'Horse', 'Goat', 'Monkey', 'Rooster', 'Dog', 'Pig'];
  // 고르는 화면·내 코인에서 쓰는 살아 있는 얼굴 아이콘 (고르지 않아도 계속 표정이 바뀜)
  const liveFaceIcon = (id, name) => `<canvas class="zi face live" data-pack="${id}" width="128" height="128" aria-label="${name}"></canvas>`;
  // 고르는 재미를 위해 평소 표정에 더해 기쁨·무서움·슬픔 같은 인상도 가끔 보여 준다
  const PREVIEW_ACTS = IDLE_ACTS.concat([['win', 0.08], ['scared', 0.06], ['sad', 0.05], ['regret', 0.05], ['hit', 0.04], ['dizzy', 0.05]]);
  let liveIconsOn = false;
  function animateFaceIcons() {
    const list = [...document.querySelectorAll('canvas.zi.live')].filter(cv => cv.offsetParent);
    if (!list.length) { liveIconsOn = false; return; }
    const now = performance.now() / 1000;
    for (const cv of list) {
      const pack = facePacks[cv.dataset.pack];
      if (!pack) continue;
      // 아이콘마다 따로 노는 가짜 동전 (곁에 동전이 없으니 둘러보기는 좌우 두리번)
      const c = cv._c || (cv._c = { x: -1e9, y: -1e9, vx: 0, vy: 0, ang: 0, layer: -1 });
      const [ex, f] = cycleFace(c, PREVIEW_ACTS, 'preview', now, null);
      const im = packImg(pack, ex);
      if (!im) continue;
      const fr = f % (im.frames || 1), key = ex + fr + im.src;
      if (cv._k === key) continue;
      cv._k = key;
      const g = cv.getContext('2d'), fw = im.naturalWidth / (im.frames || 1);
      const W2 = cv.width, fc = facePalette(pack.color);
      g.clearRect(0, 0, W2, W2);
      const bg = g.createRadialGradient(W2 * 0.35, W2 * 0.3, W2 * 0.05, W2 / 2, W2 / 2, W2 / 2);
      fc.forEach((col, k) => bg.addColorStop([0, 0.4, 0.85, 1][k], col));
      g.fillStyle = bg; g.fillRect(0, 0, W2, W2);
      g.drawImage(im, fr * fw, 0, fw, im.naturalHeight, W2 * 0.06, W2 * 0.08, W2 * 0.88, W2 * 0.88);
    }
    requestAnimationFrame(animateFaceIcons);
  }
  function startFaceIcons() { if (!liveIconsOn) { liveIconsOn = true; requestAnimationFrame(animateFaceIcons); } }
  const baseIcon = id => (typeof id === 'string'
    ? `<img class="zi face" src="faces/${id.slice(5)}/idle.png" style="background:${faceBgCss(packOf(id).color)}" alt="${playerName(id)}">` : zodiacIcon(id));
  const playerIcon = id => coinIconHtml(id);

  function makeCoinSprite(r, scale, kind, symText) {
    const pal = PALETTES[kind] || PALETTES.gold;   // 얼굴 코인(pack:)의 바탕 그림은 금화
    const pad = Math.ceil(r * 0.3);
    const size = Math.ceil((r * 2 + pad * 2) * scale);
    // 세 겹으로 그린다: 바탕(그림자·테두리·앞면, 고정) / 무늬(회전) / 반짝임(고정)
    const layer = () => { const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'); x.scale(scale, scale); return [c, x]; };
    const [cv, g0] = layer(), [symCv, gs] = layer(), [glossCv, gg] = layer();
    let g = g0;
    const cx = r + pad, cy = r + pad;

    // 그림자
    g.beginPath();
    g.arc(cx + r * 0.08, cy + r * 0.12, r, 0, Math.PI * 2);
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.filter = 'blur(' + Math.max(1, r * 0.08) + 'px)';
    g.fill();
    g.filter = 'none';

    // 테두리(옆면) — 비트코인처럼 주황빛 금색
    let grad = g.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    grad.addColorStop(0, pal.edge[0]);
    grad.addColorStop(0.45, pal.edge[1]);
    grad.addColorStop(1, pal.edge[2]);
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.fillStyle = grad;
    g.fill();

    // 톱니 무늬
    g.strokeStyle = pal.ridge;
    g.lineWidth = Math.max(0.5, r * 0.02);
    const ridges = 90;
    for (let i = 0; i < ridges; i++) {
      const a = (i / ridges) * Math.PI * 2;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * r * 0.92, cy + Math.sin(a) * r * 0.92);
      g.lineTo(cx + Math.cos(a) * r * 0.99, cy + Math.sin(a) * r * 0.99);
      g.stroke();
    }

    // 앞면
    grad = g.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r * 0.9);
    grad.addColorStop(0, pal.face[0]);
    grad.addColorStop(0.4, pal.face[1]);
    grad.addColorStop(0.85, pal.face[2]);
    grad.addColorStop(1, pal.face[3]);
    g.beginPath();
    g.arc(cx, cy, r * 0.88, 0, Math.PI * 2);
    g.fillStyle = grad;
    g.fill();

    // 안쪽 고리
    g.beginPath();
    g.arc(cx, cy, r * 0.76, 0, Math.PI * 2);
    g.strokeStyle = pal.ring;
    g.lineWidth = Math.max(0.6, r * 0.035);
    g.stroke();
    g.beginPath();
    g.arc(cx - r * 0.01, cy - r * 0.015, r * 0.76, Math.PI * 0.9, Math.PI * 1.7);
    g.strokeStyle = pal.ringHi;
    g.lineWidth = Math.max(0.5, r * 0.02);
    g.stroke();

    // $ 표시 (비트코인 로고처럼 살짝 기울임) — 동전이 돌면 같이 도는 층
    g = gs;
    g.save();
    g.translate(cx, cy);
    g.rotate(pal.rot === undefined ? 0.24 : pal.rot);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const sym = symText || pal.sym;
    if (pal.drawSym) {
      pal.drawSym(g, r);   // 내 코인: 직접 그린 무늬
    } else if (pal.zodiac !== undefined) {
      // 12지신 동전: 가운데에 직접 그린 동물 얼굴
      drawZodiacFace(g, pal.zodiac, r * 0.62);
    } else if (pal.stars) {
      // 타로 동전: 테두리 안쪽에 작은 별 장식, 가운데에 로마 숫자
      g.fillStyle = 'rgba(246,215,122,0.75)';
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        g.beginPath();
        g.arc(Math.cos(a) * r * 0.64, Math.sin(a) * r * 0.64, r * (i % 3 === 0 ? 0.045 : 0.025), 0, Math.PI * 2);
        g.fill();
      }
      const fs = Math.min(r * 0.82, (r * 1.05) / Math.max(1, sym.length * 0.55));
      g.font = `700 ${fs}px Georgia, "Times New Roman", serif`;
      g.fillStyle = pal.symShadow;
      g.fillText(sym, r * 0.03, r * 0.06);
      g.fillStyle = pal.symFill;
      g.fillText(sym, 0, r * 0.03);
    } else {
      g.font = `900 ${r * 1.15}px "Arial Black", "Segoe UI", system-ui, sans-serif`;
      g.fillStyle = pal.symShadow;
      g.fillText(sym, r * 0.03, r * 0.07);
      g.fillStyle = pal.symFill;
      g.fillText(sym, 0, r * 0.04);
    }
    g.restore();

    // 반짝임 (빛은 늘 같은 쪽에서 오므로 돌지 않음)
    g = gg;
    if (pal.concave) {
      // 오목광: 접시처럼 파인 면. 위 왼쪽 안쪽은 그늘, 빛은 오른쪽 아래 안쪽에 맺힘
      const sh = g.createRadialGradient(cx + r * 0.25, cy + r * 0.3, r * 0.2, cx, cy, r * 0.88);
      sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(0.75, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(60,25,5,0.32)');
      g.beginPath(); g.arc(cx, cy, r * 0.88, 0, Math.PI * 2); g.fillStyle = sh; g.fill();
      g.beginPath();
      g.ellipse(cx + r * 0.38, cy + r * 0.45, r * 0.3, r * 0.13, -0.6, 0, Math.PI * 2);
      g.fillStyle = 'rgba(255,255,255,0.28)';
      g.fill();
    } else {
      g.beginPath();
      g.ellipse(cx - r * 0.38, cy - r * 0.45, r * 0.3, r * 0.13, -0.6, 0, Math.PI * 2);
      g.fillStyle = 'rgba(255,255,255,0.28)';
      g.fill();
    }

    return { canvas: cv, sym: symCv, gloss: glossCv, half: r + pad };
  }

  // 동전 그리기: (x, y) 가운데, h = 그림 반 크기, ang = 회전 각도
  function drawCoinSprite(sp, x, y, h, ang) {
    ctx.drawImage(sp.canvas, x - h, y - h, h * 2, h * 2);
    if (ang) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
      ctx.drawImage(sp.sym, -h, -h, h * 2, h * 2);
      ctx.restore();
    } else ctx.drawImage(sp.sym, x - h, y - h, h * 2, h * 2);
    ctx.drawImage(sp.gloss, x - h, y - h, h * 2, h * 2);
  }

  // 계절 사진: 불러오는 대로 그려 둔다. 사진은 화면을 꽉 채우게(가운데 기준으로 잘라서) 그리고, 동전이 잘 보이게 살짝 어둡게 한다
  const bgPhotos = {};
  function bgPhoto(key) {
    if (bgPhotos[key]) return bgPhotos[key];
    const im = bgPhotos[key] = new Image();
    im.onload = () => { if (typeof rebuildBg === 'function') { bgThumbs[key] = null; rebuildBg(); if (!document.getElementById('bgPanel').hidden) refreshBgShop(); } };
    im.src = `bg/${key}.jpg`;
    return im;
  }
  function drawBgPhoto(g, key, w, h) {
    const im = bgPhoto(key);
    if (im.complete && im.naturalWidth) {
      const r = Math.max(w / im.naturalWidth, h / im.naturalHeight), iw = w / r, ih = h / r;
      g.drawImage(im, (im.naturalWidth - iw) / 2, (im.naturalHeight - ih) / 2, iw, ih, 0, 0, w, h);
    } else { g.fillStyle = '#10243a'; g.fillRect(0, 0, w, h); }
    g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(0, 0, w, h);
  }
  // ── 배경화면 (설정 > 배경화면에서 고름. 새 배경은 이 목록에 추가) ──
  const BACKGROUNDS = [
    { key: 'felt', name: '초록 펠트', en: 'Green felt', draw(g, w, h, k) {
      const grad = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.hypot(w, h) / 2);
      grad.addColorStop(0, '#1b6b4c'); grad.addColorStop(1, '#082a1f');
      g.fillStyle = grad; g.fillRect(0, 0, w, h);
      const n = Math.round((w * h) / 900);   // 천 질감
      for (let i = 0; i < n; i++) {
        g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.05)';
        g.fillRect(Math.random() * w, Math.random() * h, 1.5 * k, 1.5 * k);
      }
    } },
    { key: 'wood', name: '원목 테이블', en: 'Wooden table', draw(g, w, h, k) {
      g.fillStyle = '#8a5a32'; g.fillRect(0, 0, w, h);
      const pw = Math.max(40 * k, w / 5);   // 세로 널빤지
      for (let x = 0, p = 0; x < w; x += pw, p++) {
        const tone = ['#9a6538', '#8c5a30', '#a26c3d', '#93603a'][p % 4];
        g.fillStyle = tone; g.fillRect(x, 0, pw, h);
        // 나뭇결
        g.lineWidth = Math.max(1, 1.2 * k);
        for (let l = 0; l < 9; l++) {
          const x0 = x + pw * (0.08 + Math.random() * 0.84), amp = pw * (0.02 + Math.random() * 0.05), fr = 0.002 + Math.random() * 0.004, ph = Math.random() * 6;
          g.strokeStyle = Math.random() < 0.5 ? 'rgba(60,30,10,0.18)' : 'rgba(255,220,170,0.08)';
          g.beginPath();
          for (let y = 0; y <= h; y += 6 * k) { const xx = x0 + Math.sin(y * fr / k + ph) * amp; y ? g.lineTo(xx, y) : g.moveTo(xx, y); }
          g.stroke();
        }
        // 옹이 하나쯤
        if (Math.random() < 0.6) {
          const kx = x + pw * (0.3 + Math.random() * 0.4), ky = Math.random() * h;
          g.fillStyle = 'rgba(70,35,12,0.35)'; g.beginPath(); g.ellipse(kx, ky, pw * 0.07, pw * 0.13, 0, 0, Math.PI * 2); g.fill();
        }
        g.fillStyle = 'rgba(40,20,5,0.55)'; g.fillRect(x, 0, Math.max(1, 1.5 * k), h);   // 널빤지 사이 틈
      }
      const v = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.2, w / 2, h / 2, Math.hypot(w, h) / 2);
      v.addColorStop(0, 'rgba(255,230,190,0.12)'); v.addColorStop(1, 'rgba(30,12,0,0.5)');
      g.fillStyle = v; g.fillRect(0, 0, w, h);
    } },
    { key: 'night', name: '밤하늘', en: 'Night sky', draw(g, w, h, k) {
      const grad = g.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#0b1033'); grad.addColorStop(0.6, '#1a1850'); grad.addColorStop(1, '#2b1f5c');
      g.fillStyle = grad; g.fillRect(0, 0, w, h);
      // 은하수 빛
      const neb = g.createRadialGradient(w * 0.3, h * 0.35, 0, w * 0.3, h * 0.35, Math.max(w, h) * 0.6);
      neb.addColorStop(0, 'rgba(140,120,255,0.18)'); neb.addColorStop(1, 'rgba(140,120,255,0)');
      g.fillStyle = neb; g.fillRect(0, 0, w, h);
      const n = Math.round((w * h) / (2600 * k * k));
      for (let i = 0; i < n; i++) {
        const r = (Math.random() < 0.08 ? 1.6 : 0.4 + Math.random() * 0.8) * k;
        g.fillStyle = `rgba(255,${235 + Math.random() * 20 | 0},${200 + Math.random() * 55 | 0},${0.4 + Math.random() * 0.6})`;
        g.beginPath(); g.arc(Math.random() * w, Math.random() * h, r, 0, Math.PI * 2); g.fill();
      }
      // 반짝이는 큰 별 몇 개
      for (let i = 0; i < 6; i++) {
        const x = Math.random() * w, y = Math.random() * h, r = (4 + Math.random() * 4) * k;
        g.fillStyle = 'rgba(255,245,210,0.85)';
        g.beginPath(); g.moveTo(x, y - r); g.quadraticCurveTo(x, y, x + r, y); g.quadraticCurveTo(x, y, x, y + r); g.quadraticCurveTo(x, y, x - r, y); g.quadraticCurveTo(x, y, x, y - r); g.fill();
      }
      // 초승달
      const mr = Math.min(w, h) * 0.07, mx = w * 0.82, my = h * 0.12;
      g.save(); g.shadowColor = 'rgba(255,240,190,0.6)'; g.shadowBlur = mr * 0.8;
      g.beginPath(); g.arc(mx, my, mr, 0, Math.PI * 2); g.arc(mx + mr * 0.45, my - mr * 0.2, mr * 0.85, 0, Math.PI * 2, true);
      g.fillStyle = '#fff1c2'; g.fill('evenodd'); g.restore();
    } },
    // ── 계절 배경: 사진(bg 폴더) 위에 움직이는 입자(SEASON_FX)와 천천히 움직이는 화면을 겹친다 ──
    { key: 'spring', name: '봄 벚꽃', en: 'Spring blossoms', season: 'spring', photo: 'bg/spring.jpg', draw(g, w, h) { drawBgPhoto(g, 'spring', w, h); } },
    { key: 'summer', name: '여름 소나기', en: 'Summer rain', season: 'summer', photo: 'bg/summer.jpg', draw(g, w, h) { drawBgPhoto(g, 'summer', w, h); } },
    { key: 'autumn', name: '가을 낙엽', en: 'Autumn leaves', season: 'autumn', photo: 'bg/autumn.jpg', draw(g, w, h) { drawBgPhoto(g, 'autumn', w, h); } },
    { key: 'winter', name: '겨울 눈', en: 'Winter snow', season: 'winter', photo: 'bg/winter.jpg', draw(g, w, h) { drawBgPhoto(g, 'winter', w, h); } },
    { key: 'seasons', name: '사계절', en: 'Four seasons', seasons: true, draw(g, w, h) { drawBgPhoto(g, 'winter', w, h); } },
  ];
  const bgOf = key => BACKGROUNDS.find(b => b.key === key) || BACKGROUNDS[0];
  function makeBackground(key = settings.bg, w = W, h = H, scale = dpr) {
    const cv = document.createElement('canvas');
    cv.width = Math.round(w * scale);
    cv.height = Math.round(h * scale);
    bgOf(key).draw(cv.getContext('2d'), cv.width, cv.height, scale);
    return cv;
  }

  // ── 움직이는 배경: 정지 그림 위에 입자를 겹쳐 그린다 (settings.bgMotion이 꺼져 있으면 정지 그림만) ──
  const SEASON_ORDER = ['spring', 'summer', 'autumn', 'winter'];
  const SEASON_SEC = 30, SEASON_FADE = 4;   // 한 계절 30초, 계절이 바뀔 때 4초 동안 서서히
  let seasonBases = null, bgFx = {}, bgClock = 0, bgSeasonStart = 0;
  const seasonNow = () => { const m = new Date().getMonth() + 1; return m >= 3 && m <= 5 ? 0 : m >= 6 && m <= 8 ? 1 : m >= 9 && m <= 11 ? 2 : 3; };
  function rebuildBg() {
    bgCanvas = makeBackground();
    bgFx = {}; seasonBases = null;
    if (bgOf(settings.bg).seasons) { seasonBases = SEASON_ORDER.map(k => makeBackground(k)); bgClock = 0; bgSeasonStart = seasonNow(); }
  }
  // 입자: 화면 크기에 맞춰 개수를 정하고, 각 입자는 {x,y,s,v,ph,rot,vr,c} 같은 값을 가진다
  const FX = {
    spring: {
      count: () => Math.round(Math.min(40, 10 + W * H / 14000)),
      make(first) { const u = Math.min(W, H) / 400; return { x: Math.random() * W, y: first ? Math.random() * H : -20 * u, s: (7 + Math.random() * 6) * u, v: (28 + Math.random() * 30) * u, ph: Math.random() * 6, sw: (14 + Math.random() * 22) * u, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 3, c: ['#ffc4d4', '#ffb0c6', '#ffd9e3', '#ff9fb8'][Math.random() * 4 | 0] }; },
      step(p, dt, t) { p.y += p.v * dt; p.x += Math.sin(t * 1.1 + p.ph) * p.sw * dt + p.v * 0.18 * dt; p.rot += p.vr * dt; return p.y > H + 20 || p.x > W + 30; },
      draw(g, p, t) { g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.scale(1, 0.6 + 0.4 * Math.cos(t * 2 + p.ph)); g.fillStyle = p.c; g.beginPath(); g.ellipse(0, 0, p.s, p.s * 0.55, 0, 0, Math.PI * 2); g.fill(); g.restore(); },
    },
    summer: {   // 소나기 줄기 + 반딧불
      count: () => Math.round(Math.min(70, 16 + W * H / 9000)),
      make(first) { const u = Math.min(W, H) / 400; return { x: Math.random() * (W + 80) - 20, y: first ? Math.random() * H : -30 * u, len: (14 + Math.random() * 18) * u, v: (520 + Math.random() * 260) * u, a: 0.14 + Math.random() * 0.2, w: Math.max(1, u * 1.1) }; },
      step(p, dt) { p.y += p.v * dt; p.x -= p.v * 0.18 * dt; return p.y > H + 20; },
      draw(g, p) { g.strokeStyle = `rgba(200,230,255,${p.a})`; g.lineWidth = p.w; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x + p.len * 0.18, p.y - p.len); g.stroke(); },
      extra: { count: () => 9, make() { const u = Math.min(W, H) / 400; return { x: Math.random() * W, y: H * (0.3 + Math.random() * 0.65), ph: Math.random() * 6, r: (2.2 + Math.random() * 1.6) * u, sp: 0.4 + Math.random() * 0.6 }; },
        draw(g, p, t, a) { p.x += Math.sin(t * 0.5 * p.sp + p.ph) * 0.35; p.y += Math.cos(t * 0.4 * p.sp + p.ph * 2) * 0.25; const b = Math.max(0, Math.sin(t * 1.6 * p.sp + p.ph)); if (b <= 0.02) return;
          const gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 6); gr.addColorStop(0, `rgba(230,255,150,${0.75 * b * a})`); gr.addColorStop(1, 'rgba(230,255,150,0)'); g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, p.r * 6, 0, Math.PI * 2); g.fill(); } },
    },
    autumn: {
      count: () => Math.round(Math.min(34, 8 + W * H / 16000)),
      make(first) { const u = Math.min(W, H) / 400; return { x: Math.random() * W, y: first ? Math.random() * H : -24 * u, s: (11 + Math.random() * 8) * u, v: (34 + Math.random() * 34) * u, ph: Math.random() * 6, sw: (26 + Math.random() * 34) * u, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 2.2, c: ['#e2582b', '#f0a030', '#c23b22', '#e8c13a', '#b5471f'][Math.random() * 5 | 0] }; },
      step(p, dt, t) { p.y += p.v * dt; p.x += Math.sin(t * 0.9 + p.ph) * p.sw * dt; p.rot += p.vr * dt; return p.y > H + 30; },
      draw(g, p, t) { g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.scale(Math.cos(t * 1.4 + p.ph) * 0.7 + 0.3 * Math.sign(Math.cos(t * 1.4 + p.ph) || 1), 1); g.fillStyle = p.c; g.beginPath(); g.moveTo(0, -p.s); g.quadraticCurveTo(p.s * 0.9, -p.s * 0.2, 0, p.s); g.quadraticCurveTo(-p.s * 0.9, -p.s * 0.2, 0, -p.s); g.fill(); g.strokeStyle = 'rgba(60,20,5,0.4)'; g.lineWidth = Math.max(1, p.s * 0.08); g.beginPath(); g.moveTo(0, -p.s * 0.8); g.lineTo(0, p.s); g.stroke(); g.restore(); },
    },
    winter: {
      count: () => Math.round(Math.min(90, 22 + W * H / 6500)),
      make(first) { const u = Math.min(W, H) / 400, r = Math.random(); return { x: Math.random() * W, y: first ? Math.random() * H : -8 * u, s: (1.5 + r * r * 4) * u, v: (18 + r * 46) * u, ph: Math.random() * 6, sw: (8 + r * 16) * u, a: 0.45 + r * 0.5 }; },
      step(p, dt, t) { p.y += p.v * dt; p.x += Math.sin(t * 0.8 + p.ph) * p.sw * dt; return p.y > H + 10; },
      draw(g, p) { g.fillStyle = `rgba(245,250,255,${p.a})`; g.beginPath(); g.arc(p.x, p.y, p.s, 0, Math.PI * 2); g.fill(); },
    },
  };
  // 한 계절의 입자를 alpha 만큼 진하게 그린다 (사계절 배경에서 계절이 바뀔 때는 두 계절이 겹침)
  function drawSeasonFx(kind, alpha, dt, t) {
    const def = FX[kind]; if (!def || alpha <= 0.01) return;
    let st = bgFx[kind];
    const n = def.count();
    if (!st) { st = bgFx[kind] = { parts: Array.from({ length: n }, () => def.make(true)), extra: def.extra ? Array.from({ length: def.extra.count() }, () => def.extra.make()) : null }; }
    ctx.save(); ctx.globalAlpha = alpha;
    for (let i = 0; i < st.parts.length; i++) {
      const p = st.parts[i];
      if (def.step(p, dt, t)) st.parts[i] = def.make(false);
      def.draw(ctx, p, t);
    }
    if (st.extra) for (const p of st.extra) def.extra.draw(ctx, p, t, 1);
    ctx.restore();
  }
  // 사진을 아주 천천히 확대·이동해 살아 있는 화면처럼 보이게 한다
  function kenBurns(t, motion) {
    const z = motion ? 1.06 + 0.035 * Math.sin(t * 0.13) : 1.0;
    const dx = motion ? Math.sin(t * 0.07) * W * 0.02 : 0, dy = motion ? Math.cos(t * 0.09) * H * 0.012 : 0;
    ctx.translate(W / 2 + dx, H / 2 + dy); ctx.scale(z, z); ctx.translate(-W / 2, -H / 2);
  }
  let bgLastT = 0;
  function drawBgLayer() {
    const now = performance.now() / 1000, dt = Math.min(0.05, Math.max(0, bgLastT ? now - bgLastT : 0.016)); bgLastT = now;
    const def = bgOf(settings.bg), motion = settings.bgMotion !== false;
    if (def.seasons && seasonBases) {
      bgClock += motion ? dt : 0;
      const pos = bgClock / SEASON_SEC, idx = Math.floor(pos), frac = (pos - idx) * SEASON_SEC;
      const cur = (bgSeasonStart + idx) % 4, nxt = (cur + 1) % 4;
      const fade = frac > SEASON_SEC - SEASON_FADE ? (frac - (SEASON_SEC - SEASON_FADE)) / SEASON_FADE : 0;
      ctx.save(); kenBurns(now, motion);
      ctx.drawImage(seasonBases[cur], 0, 0, W, H);
      if (fade > 0) { ctx.globalAlpha = fade; ctx.drawImage(seasonBases[nxt], 0, 0, W, H); ctx.globalAlpha = 1; }
      ctx.restore();
      if (motion) { drawSeasonFx(SEASON_ORDER[cur], 1 - fade, dt, now); if (fade > 0) drawSeasonFx(SEASON_ORDER[nxt], fade, dt, now); }
      return;
    }
    if (bgCanvas) { ctx.save(); if (def.photo) kenBurns(now, motion); ctx.drawImage(bgCanvas, 0, 0, W, H); ctx.restore(); }
    if (motion && def.season) drawSeasonFx(def.season, 1, dt, now);
  }

  // ───────────────────────── 동전 배치 ─────────────────────────
  // 동전마다 바닥과 닿는 상태가 조금씩 달라서 같은 흔들림에도 다르게 움직인다
  function makeCoin(x, y) {
    return { x, y, vx: 0, vy: 0, ang: Math.random() * Math.PI * 2, w: 0, fric: randFric(), fly: false };
  }

  function placeCoins() {
    coins = [];
    const margin = R * 1.02;
    const minGap = R * 2.1;
    let tries = 0;
    while (coins.length < settings.coins && tries < 6000) {
      tries++;
      const x = viewX + margin + Math.random() * Math.max(0, W - margin * 2);
      const y = viewY + margin + Math.random() * Math.max(0, H - margin * 2);
      if (coins.every(c => Math.hypot(c.x - x, c.y - y) >= minGap)) coins.push(makeCoin(x, y));
    }
    if (coins.length < settings.coins) {
      // 동전이 커서 무작위로 자리가 안 나면: 화면을 칸으로 나눠 섞어서 배치
      coins = [];
      let cols = Math.max(1, Math.floor((W - 2 * margin) / minGap) + 1);
      let rows = Math.max(1, Math.floor((H - 2 * margin) / minGap) + 1);
      while (cols * rows < settings.coins) { if (W / cols > H / rows) cols++; else rows++; }
      const cells = [];
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) cells.push([c, r]);
      cells.sort(() => Math.random() - 0.5);
      const cw = cols > 1 ? (W - 2 * margin) / (cols - 1) : 0;
      const rh = rows > 1 ? (H - 2 * margin) / (rows - 1) : 0;
      for (let i = 0; i < settings.coins; i++) {
        const [c, r] = cells[i];
        const jx = (Math.random() - 0.5) * Math.max(0, cw - minGap);
        const jy = (Math.random() - 0.5) * Math.max(0, rh - minGap);
        coins.push(makeCoin(viewX + (cols > 1 ? margin + c * cw : W / 2) + jx, viewY + (rows > 1 ? margin + r * rh : H / 2) + jy));
      }
    }
    separateCoins(20);
  }

  function separateCoins(iterations) {
    for (let k = 0; k < iterations; k++) {
      for (let i = 0; i < coins.length; i++) {
        for (let j = i + 1; j < coins.length; j++) {
          const a = coins[i], b = coins[j];
          let dx = b.x - a.x, dy = b.y - a.y;
          let d = Math.hypot(dx, dy);
          if (d < 2 * R) {
            if (d < 1e-6) { dx = Math.random() - 0.5; dy = Math.random() - 0.5; d = Math.hypot(dx, dy); }
            const push = (2 * R - d) / 2;
            const nx = dx / d, ny = dy / d;
            a.x -= nx * push; a.y -= ny * push;
            b.x += nx * push; b.y += ny * push;
          }
        }
      }
      for (const c of coins) clampToBox(c);
    }
  }

  function clampToBox(c) {
    c.x = Math.min(Math.max(c.x, R), BW - R);
    c.y = Math.min(Math.max(c.y, R), BH - R);
    keepOutOfMenu(c, false);
  }

  // 짝 맞추기·숨은 코인 찾기: 오른쪽 위 메뉴 버튼 자리는 동전이 못 들어가는 벽 (동전을 누르려다 메뉴를 누르지 않게)
  // 버튼 둘레로 여유를 두고, 버튼에서 화면 위쪽·오른쪽 끝까지를 막는다. 화면 좌표 기준 { x0, y1 }
  let menuZone = null;
  const MENU_ZONE_GAP = 10;
  function refreshMenuZone() {
    const was = menuBtn.hidden;
    menuBtn.hidden = false;
    const w = menuBtn.offsetWidth, h = menuBtn.offsetHeight, x = menuBtn.offsetLeft, y = menuBtn.offsetTop;
    menuBtn.hidden = was;
    if (w > 0) menuZone = { x0: x - MENU_ZONE_GAP, y1: y + h + MENU_ZONE_GAP };
  }
  const blocksMenu = () => (mode === 4 || mode === 6) && !!menuZone;
  // p: 동전(또는 {x, y}). bounce면 벽에 부딪힌 것처럼 속도도 튕김
  function keepOutOfMenu(p, bounce) {
    if (!blocksMenu()) return;
    const x0 = viewX + menuZone.x0, y1 = viewY + menuZone.y1;
    const cx = Math.max(p.x, x0), cy = Math.min(p.y, y1);   // 막힌 칸에서 동전 중심에 가장 가까운 점
    let nx = p.x - cx, ny = p.y - cy, d = Math.hypot(nx, ny);
    if (d >= R) return;
    if (d < 1e-6) {   // 중심이 칸 안: 왼쪽과 아래 중 가까운 쪽으로 빼냄
      if (p.x - x0 < y1 - p.y) { nx = -1; ny = 0; d = p.x - x0; p.x = x0 - R; }
      else { nx = 0; ny = 1; d = y1 - p.y; p.y = y1 + R; }
    } else {
      nx /= d; ny /= d;
      p.x = cx + nx * R; p.y = cy + ny * R;
    }
    if (bounce && p.vx !== undefined) {
      const vn = p.vx * nx + p.vy * ny;
      if (vn < 0) { const e = 1 + (P.eWall || 0.5); p.vx -= e * vn * nx; p.vy -= e * vn * ny; }
    }
  }

  // 보이지 않는 상자 크기 (화면의 몇 배인지)
  // 로우-하이에서는 남은 개수가 '전체의 절반'보다 많을 확률과 적을 확률이 같아지도록
  // 동전 개수와 크기에 맞춰 자동으로 정한다. 타로 운세는 화면의 1.5배.
  let boxScale = 2;
  let boxOverride = 0;   // 테스트용
  function calcBoxScale() {
    if (boxOverride) return boxOverride;
    if (mode === 1) return fairBoxScale(coinTotal(), effCoinSize());
    if (mode === 0) return fairBoxScale(coinTotal(), effCoinSize(), FAIR_BOX3);
    // 동전 대결: 금화·은화 승률은 상자 크기와 상관없이 같다. 로우-하이 상자를 쓰면 0:0 무승부가 거의 없어지고 무승부도 조금 줄어든다.
    if (mode === 2) return fairBoxScale(coinTotal(), effCoinSize());
    if (mode >= 4) return 1;   // (로또 선택 포함) 새 게임 셋: 상자 = 화면 (동전이 화면 밖으로 나가지 않음)
    return 1.5;   // 타로: 화면과 예전 상자(2배)의 중간
  }
  // 실제 물리(바닥 마찰 0, 회전은 보이기만, 흔들림 세기 ×2)로 동전 개수·크기별로 수백 판씩 흔들어 보고(2~8초 흔들기),
  // HIGH와 LOW가 같은 확률로 나오는 상자 배율을 찾아 둔 표. 0개는 DRAW라 계산에서 뺐다. (동전 10~30개, 크기 ×1, ×1.5, ×2)
  // ×2 줄의 18개 이상 값은, 자동으로 줄어든 크기에서 잰 값이 나오도록 맞춘 값이다.
  // 측정 잡음을 줄이려고 개수에 따라 매끄러운 곡선으로 고른 값이다.
  const FAIR_BOX = {
    1: [1.463, 1.459, 1.454, 1.45, 1.446, 1.442, 1.439, 1.436, 1.433, 1.431, 1.429, 1.427, 1.426, 1.425, 1.424, 1.423, 1.423, 1.423, 1.424, 1.424, 1.425],
    1.5: [1.543, 1.538, 1.533, 1.528, 1.522, 1.517, 1.512, 1.506, 1.5, 1.495, 1.489, 1.483, 1.477, 1.471, 1.464, 1.458, 1.451, 1.445, 1.438, 1.431, 1.424],
    2: [1.605, 1.591, 1.577, 1.565, 1.552, 1.542, 1.531, 1.522, 1.511, 1.496, 1.476, 1.452, 1.422, 1.388, 1.358, 1.331, 1.304, 1.278, 1.237, 1.212, 1.174],
  };
  // 잔돈 맞추기(3인용): 0개(DRAW)를 뺀 나머지에서 1·2·3번이 각각 1/3에 가깝게 나오는 상자 배율 (같은 방법으로 찾음)
  const FAIR_BOX3 = {
    1: [1.75, 1.25, 1.35, 1.65, 1.45, 1.45, 1.3, 1.35, 1.5, 1.5, 1.65, 1.6, 1.75, 1.6, 1.55, 1.5, 1.7, 1.55, 1.35, 1.8, 1.3],
    1.5: [1.65, 1.5, 1.6, 1.5, 1.8, 1.55, 1.75, 1.75, 1.9, 1.5, 1.55, 1.8, 1.75, 1.9, 1.7, 1.65, 1.4, 1.55, 1.55, 1.75, 1.5],
    2: [1.6, 1.5, 1.5, 1.55, 1.6, 1.6, 1.6, 1.55, 1.5, 1.6, 1.55, 1.6, 1.55, 1.55, 1.55, 1.75, 1.55, 1.8, 1.65, 1.7, 1.4],
  };
  function fairBoxScale(n, size, table = FAIR_BOX) {
    const i = Math.min(20, Math.max(0, Math.round(n) - 10));
    const sz = Math.min(2, Math.max(1, size));
    const [s0, s1, k] = sz <= 1.5 ? [1, 1.5, (sz - 1) / 0.5] : [1.5, 2, (sz - 1.5) / 0.5];
    return table[s0][i] + (table[s1][i] - table[s0][i]) * k;
  }
  function applyBox() {
    boxScale = calcBoxScale();
    BW = Math.round(W * boxScale); BH = Math.round(H * boxScale);
    viewX = (BW - W) / 2; viewY = (BH - H) / 2;
  }

  // 동전이 많고 크면 상자가 꽉 차서 거의 움직이지 못하고 결과가 정해져 버린다.
  // 그래서 (개수 × 크기²)가 일정 값을 넘지 않도록 동전 크기를 자동으로 줄인다. (예: 20개 → 최대 ×1.84, 30개 → ×1.5)
  const SIZE_LOAD = 68;
  function effCoinSize(n = (mode === 3 || mode === 6 ? coinTotal() / TAROT_LAYERS : coinTotal())) {
    let sz = Math.min(P.coinSize, Math.sqrt(SIZE_LOAD / n));
    return sz;
  }
  function updateCoinRadius(force) {
    const nr = minDim / 9 * effCoinSize();
    if (!force && Math.abs(nr - R) < 0.01) return;
    R = nr;
    coinSprite = makeCoinSprite(R, dpr, skinKey());
    silverSprite = makeCoinSprite(R, dpr, 'silver');
    zodiacSprites = {}; iconSprites = {}; skinSprites = {}; tossSprites = {};
    faceSprites = {};
    tarotSprites = {};
  }

  // ── 흔드는 버릇이 결과를 정하지 않도록 섞는 장치 ──
  // 1) 동전마다 바닥 마찰을 다르게: 같은 스냅에도 동전마다 다르게 미끄러져 한 덩어리로 몰리지 않는다.
  // 2) 판마다 바뀌는 보이지 않는 바닥 굴곡: 미끄러지는 동전의 길을 조금씩 휘게 한다. (멈춘 동전은 움직이지 않을 만큼 완만함)
  // 회전: 부딪힐 때 표면끼리 비비는 마찰 (동전끼리 / 동전과 벽). 동전은 속이 꽉 찬 원판(I = ½mR²)으로 계산
  // 회전은 바닥에서 서서히 줄어든다(halfLife초마다 절반). 미끄러짐은 바닥 마찰 0 그대로.
  const SPIN = { coin: 0.3, wall: 0.3, halfLife: 0.5 };
  const MIX = { fricLo: 0.6, fricHi: 1.4, floor: 0, bumps: 7, jitter: 0, jitterTau: 0.08 };
  const randFric = () => MIX.fricLo + Math.random() * (MIX.fricHi - MIX.fricLo);
  let floorBumps = [];
  function newFloor() {
    floorBumps = [];
    if (!MIX.floor) return;
    for (let i = 0; i < MIX.bumps; i++) {
      floorBumps.push({ x: Math.random() * BW, y: Math.random() * BH, r: minDim * (0.25 + Math.random() * 0.35), a: (Math.random() < 0.5 ? -1 : 1) * (0.6 + Math.random() * 0.4) });
    }
  }
  // 바닥 기울기 때문에 생기는 가속도 (m/s², 내리막 방향). 가장 가파른 곳의 기울기 ≈ MIX.floor
  function floorAcc(c) {
    let fx = 0, fy = 0;
    for (const b of floorBumps) {
      const dx = c.x - b.x, dy = c.y - b.y, r2 = b.r * b.r;
      const e = Math.exp(-(dx * dx + dy * dy) / (2 * r2));
      // 높이 = a·r·e^(-d²/2r²)·k → 기울기 = -a·(d/r)·e·k, 최대값이 1이 되도록 k = 1.65
      const k = 1.65 * b.a * e / b.r;
      fx += k * dx; fy += k * dy;
    }
    return { x: fx * MIX.floor * GRAVITY, y: fy * MIX.floor * GRAVITY };
  }

  function isOnScreen(c) {
    // 동전 중심이 화면 안에 있으면 "화면 안 동전"으로 센다
    return c.x >= viewX && c.x <= viewX + W && c.y >= viewY && c.y <= viewY + H;
  }

  // ───────────────────────── 소리 (Web Audio) ─────────────────────────
  let actx = null;
  let lastSoundTime = 0;

  function initAudio() {
    if (!actx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) { try { actx = new AC(); } catch (e) { actx = null; } }
    }
    if (actx && actx.state === 'suspended') actx.resume();
    loadHitSound();
  }

  // 동전 부딪히는 소리: 녹음된 소리(sounds/coin-hit.js)를 쓰고, 못 읽으면 합성한 칼날 소리
  // 보통 동전과 타로 동전은 서로 다른 녹음 소리를 쓴다
  const hitBufs = { normal: null, tarot: null };
  let hitLoading = false;
  function decodeDataUrl(url, done) {
    if (!url) return;
    try {
      const bin = atob(url.split(',')[1]);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      actx.decodeAudioData(bytes.buffer, done, () => {});
    } catch (e) { /* 못 읽으면 합성 소리 */ }
  }
  function loadHitSound() {
    if (!actx || hitLoading) return;
    hitLoading = true;
    decodeDataUrl(window.COIN_HIT_MP3, b => { hitBufs.normal = b; });
    decodeDataUrl(window.TAROT_HIT_MP3, b => { hitBufs.tarot = b; });
  }
  const currentHitBuf = () => hitBufs.normal;   // 타로도 잔돈 맞추기와 같은 부딪힘 소리
  function sampleHit(now, v, wall, hitBuf) {
    const src = actx.createBufferSource();
    src.buffer = hitBuf;
    // 매번 살짝 다른 높이로, 벽은 조금 낮게
    src.playbackRate.value = (wall ? 0.88 : 1) * (0.94 + Math.random() * 0.12);
    const g = actx.createGain();
    g.gain.value = 0.9 * (0.15 + 0.85 * v);
    src.connect(g).connect(bright);
    src.start(now);
    addVoice(hitBuf.duration);
  }

  // 둔탁한 쇠붙이 소리: 짧은 "탁" 잡음 + 금속 원판 특유의 어긋난 배음 몇 개를
  // 낮은 음역에서 빨리 줄이고, 높은 소리를 깎아서 유리 같은 울림을 없앤다.
  let master = null, bright = null, noiseBuf = null, voices = 0;
  function audioChain() {
    if (master) return master;
    const comp = actx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.knee.value = 12; comp.ratio.value = 4;
    comp.attack.value = 0.002; comp.release.value = 0.12;
    comp.connect(actx.destination);
    // 둔한 소리용(높은음을 깎음): 벽 충돌, 타이머
    const lp = actx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 3200; lp.Q.value = 0.5;
    master = actx.createGain();
    master.gain.value = 1.4;
    master.connect(lp).connect(comp);
    // 밝은 소리용(깎지 않음): 동전끼리 칼처럼 부딪히는 소리
    bright = actx.createGain();
    bright.gain.value = 1.0;
    bright.connect(comp);
    noiseBuf = actx.createBuffer(1, Math.round(actx.sampleRate * 0.04), actx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
    return master;
  }

  function playClink(strength, wall) {
    if (!settings.sound || !actx || actx.state !== 'running') return;
    if (strength < 0.012) return;
    const v = Math.sqrt(Math.min(1, strength));        // 약한 충돌도 잘 들리게
    const now = actx.currentTime;
    if (now - lastSoundTime < (wall ? 0.01 : 0.02) || voices > 50) return;   // 녹음 소리는 0.6초씩 울려서 동시에 50개까지 허용
    lastSoundTime = now;
    audioChain();
    const hb = currentHitBuf();
    if (hb) sampleHit(now, v, wall, hb); else bladeSound(now, v, wall);   // 벽과 동전 모두 같은 소리 (벽은 조금 낮게)
  }

  function addVoice(sec) { voices++; setTimeout(() => { voices--; }, (sec + 0.05) * 1000); }

  // 벽에 부딪힐 때: 둔탁한 쇠 울림 (예전 동전 소리)
  function wallSound(now, v) {
    const nz = actx.createBufferSource();
    nz.buffer = noiseBuf;
    const bp = actx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 1600 + Math.random() * 500; bp.Q.value = 1.1;
    const ng = actx.createGain();
    ng.gain.value = 0.35 * v;
    nz.connect(bp).connect(ng).connect(master);
    nz.start(now);

    const base = 620 + Math.random() * 280;
    const ratios = [1, 2.32, 4.25, 6.63], gains = [1, 0.5, 0.25, 0.12], decays = [0.16, 0.1, 0.065, 0.045];
    const peak = 0.2 * (0.25 + 0.75 * v);
    let longest = 0;
    ratios.forEach((m, i) => {
      const osc = actx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = base * m * (1 + (Math.random() - 0.5) * 0.02);
      const g = actx.createGain();
      const dec = decays[i] * (0.8 + v * 0.5);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(peak * gains[i], now + 0.0015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dec);
      osc.connect(g).connect(master);
      osc.start(now);
      osc.stop(now + dec + 0.02);
      longest = Math.max(longest, dec);
    });
    addVoice(longest);
  }

  // 동전끼리: 칼날이 부딪히는 '챙' — 날카로운 쇳소리 + 높은 금속 배음이 떨리며 남는다
  function bladeSound(now, v, wall) {
    // 날이 긁히듯 부딪히는 순간
    const nz = actx.createBufferSource();
    nz.buffer = noiseBuf;
    const hp = actx.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = 3500;
    const ng = actx.createGain();
    ng.gain.value = 0.5 * v;
    nz.connect(hp).connect(ng).connect(bright);
    nz.start(now);

    // 칼날의 울림: 어긋난 높은 배음, 두 개씩 살짝 엇갈려 '위잉' 떨림
    const base = (1700 + Math.random() * 700) * (wall ? 0.82 : 1);
    const ratios = [1, 1.47, 2.09, 2.56, 3.19];
    const gains = [1, 0.75, 0.55, 0.4, 0.28];
    const ring = 0.12 + 0.45 * v;                       // 세게 칠수록 길게 울림
    const peak = 0.07 * (0.3 + 0.7 * v);
    ratios.forEach((m, i) => {
      const f = base * m;
      const dec = ring * (1 - i * 0.13);
      for (const det of i < 2 ? [-4, 4] : [0]) {
        const osc = actx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f * 1.004 + det, now);
        osc.frequency.exponentialRampToValueAtTime(f + det, now + 0.04);   // 처음에 살짝 미끄러지는 음
        const g = actx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(peak * gains[i] / (det ? 1.6 : 1), now + 0.001);
        g.gain.exponentialRampToValueAtTime(0.0001, now + dec);
        osc.connect(g).connect(bright);
        osc.start(now);
        osc.stop(now + dec + 0.02);
      }
    });
    addVoice(ring);
  }

  // ───────────────────────── 타이머 소리 ─────────────────────────
  function beep(freq, dur, vol) {
    if (!settings.sound || !actx || actx.state !== 'running') return;
    const out = audioChain();
    const now = actx.currentTime;
    const o = actx.createOscillator();
    o.type = 'square';
    o.frequency.value = freq;
    const f = actx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = freq * 3;
    const g = actx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(vol, now + 0.005);
    g.gain.setValueAtTime(vol, now + dur * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    o.connect(f).connect(g).connect(out);
    o.start(now); o.stop(now + dur + 0.02);
  }
  const tickSound = () => beep(880, 0.09, 0.16);                       // 째깍
  const goSound = () => { beep(330, 0.1, 0.18); setTimeout(() => beep(330, 0.22, 0.2), 130); };  // 시작! 낮은 같은 음 두 번 (미 · 미)

  // ───────────────────────── 배경 음악 (흔드는 동안) ─────────────────────────
  // 150BPM, Am–F–C–G 4마디 반복: 킥, 박수, 하이햇, 베이스, 아르페지오, 짧은 멜로디
  const music = { playing: false, bus: null, timer: null, next: 0, step: 0, noise: null };
  const BPM = 150, STEP = 60 / BPM / 4;
  const CHORDS = [[57, 60, 64], [53, 57, 60], [55, 60, 64], [55, 59, 62]];  // Am F C G
  const ROOTS = [45, 41, 48, 43];
  const HOOK = [76, null, 74, 72, null, 72, 74, null, 76, null, 79, null, 76, 74, 72, null];
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

  function startMusic() {
    if (!settings.music || !actx || actx.state !== 'running' || music.playing) return;
    if (!music.noise) {
      music.noise = actx.createBuffer(1, Math.round(actx.sampleRate * 0.3), actx.sampleRate);
      const d = music.noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    music.bus = actx.createGain();
    music.bus.gain.setValueAtTime(0.0001, actx.currentTime);
    music.bus.gain.exponentialRampToValueAtTime(0.32, actx.currentTime + 0.4);
    music.bus.connect(actx.destination);
    music.playing = true;
    music.step = 0;
    music.next = actx.currentTime + 0.06;
    music.timer = setInterval(scheduleMusic, 25);
  }

  function stopMusic() {
    if (!music.playing) return;
    music.playing = false;
    clearInterval(music.timer);
    const bus = music.bus, now = actx.currentTime;
    bus.gain.cancelScheduledValues(now);
    bus.gain.setValueAtTime(bus.gain.value || 0.0001, now);
    bus.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
    setTimeout(() => bus.disconnect(), 700);
  }

  function scheduleMusic() {
    while (music.next < actx.currentTime + 0.12) {
      playStep(music.step, music.next);
      music.next += STEP;
      music.step = (music.step + 1) % 64;
    }
  }

  function mNote(freq, t, dur, type, vol, cutoff) {
    const o = actx.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    const g = actx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = o;
    if (cutoff) { const f = actx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff; o.connect(f); node = f; }
    node.connect(g).connect(music.bus);
    o.start(t); o.stop(t + dur + 0.02);
  }

  function mNoise(t, dur, type, freq, vol) {
    const src = actx.createBufferSource();
    src.buffer = music.noise;
    const f = actx.createBiquadFilter();
    f.type = type; f.frequency.value = freq;
    const g = actx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(music.bus);
    src.start(t); src.stop(t + dur + 0.02);
  }

  function playStep(step, t) {
    const bar = Math.floor(step / 16), s = step % 16;
    const chord = CHORDS[bar], root = ROOTS[bar];
    // 킥: 4분음표 + 마지막 마디는 조금 더 몰아치기
    if (s % 4 === 0 || (bar === 3 && s >= 12 && s % 2 === 0)) {
      const o = actx.createOscillator(), g = actx.createGain();
      o.frequency.setValueAtTime(150, t);
      o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
      g.gain.setValueAtTime(0.9, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      o.connect(g).connect(music.bus);
      o.start(t); o.stop(t + 0.18);
    }
    // 박수(2, 4박)
    if (s === 4 || s === 12) mNoise(t, 0.13, 'bandpass', 1700, 0.5);
    // 하이햇 (8분음표, 뒷박을 세게)
    if (s % 2 === 0) mNoise(t, 0.035, 'highpass', 7500, s % 4 === 2 ? 0.22 : 0.1);
    // 베이스: 8분음표로 근음과 옥타브를 오가며 통통
    if (s % 2 === 0) mNote(mtof(root + (s % 4 === 2 ? 12 : 0)), t, 0.16, 'sawtooth', 0.22, 700);
    // 아르페지오: 16분음표로 화음을 위아래로
    const pat = [0, 1, 2, 1, 2, 0, 1, 2];
    mNote(mtof(chord[pat[s % 8]] + 12), t, 0.09, 'square', 0.035, 2600);
    // 멜로디: 2마디마다 짧은 후크
    if (bar % 2 === 1) {
      const m = HOOK[s];
      if (m) mNote(mtof(m + (bar === 3 ? 2 : 0)), t, 0.2, 'triangle', 0.13, 0);
    }
  }

  // ───────────────────────── 불꽃 효과 ─────────────────────────
  const sparks = [];
  const SPARK_MAX = 320;
  function spawnSparks(x, y, nx, ny, strength) {
    if (!settings.sparks) return;
    const sx = x - viewX, sy = y - viewY;
    if (sx < -R || sy < -R || sx > W + R || sy > H + R) return;   // 화면 밖이면 생략
    if (sparks.length >= SPARK_MAX) return;   // 한꺼번에 너무 많이 부딪혀도 불꽃 수는 이만큼까지 (휴대폰이 멈추지 않게)
    const n = Math.min(24, Math.round(8 + strength * 20));
    sparks.push({ flash: true, x: sx, y: sy, life: 0, max: 0.12, r: R * (0.35 + strength * 0.5) });
    for (let i = 0; i < n && sparks.length < SPARK_MAX; i++) {
      // 부딪친 면에 비스듬히 튀어나감
      const side = Math.random() < 0.5 ? 1 : -1;
      const a = Math.atan2(ny, nx) + side * (Math.PI / 2) + (Math.random() - 0.5) * 1.6;
      const sp = R * (8 + Math.random() * 22) * (0.6 + strength);
      sparks.push({
        x: sx, y: sy,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: 0, max: 0.18 + Math.random() * 0.3,
        hue: 28 + Math.random() * 22,
      });
    }
  }

  function updateSparks(dt) {
    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i];
      p.life += dt;
      if (p.life >= p.max) { sparks.splice(i, 1); continue; }
      if (p.flash) continue;
      const damp = Math.exp(-4 * dt);
      p.vx *= damp; p.vy *= damp;
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
  }

  function drawSparks() {
    if (!sparks.length) return;
    ctx.save();
    ctx.lineCap = 'round';
    for (const p of sparks) {
      const k = 1 - p.life / p.max;
      if (p.flash) {
        // 부딪친 자리의 번쩍임
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
        g.addColorStop(0, `rgba(255,250,220,${0.9 * k})`);
        g.addColorStop(0.4, `rgba(255,190,60,${0.6 * k})`);
        g.addColorStop(1, 'rgba(255,120,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }
      // 불티: 앞쪽은 하얗게, 꼬리는 주황으로
      ctx.strokeStyle = `hsla(${p.hue}, 100%, ${55 + k * 40}%, ${Math.min(1, k * 1.4)})`;
      ctx.lineWidth = Math.max(1.5, R * 0.09 * (0.4 + k));
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035);
      ctx.stroke();
      ctx.fillStyle = `rgba(255,255,230,${k})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(1, R * 0.05), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // ───────────────────────── 물리 ─────────────────────────
  // 상자(휴대폰)의 가속도 a(m/s²)를 받아서, 상자 안에서 본 동전의 움직임을 계산한다.
  // 실제 크기 기준: 화면 짧은 변 = 7cm. 정지 마찰보다 약하게 흔들면 동전은 그대로 있다.
  function physicsStep(ax, ay) {
    const vmax = P.maxSpeed * minDim;
    let maxSp = 0;
    for (const c of coins) maxSp = Math.max(maxSp, Math.hypot(c.vx, c.vy));
    // 빠를 때는 잘게 나눠 계산해서 벽과 동전을 뚫지 않게 한다
    const sub = Math.max(1, Math.min(6, Math.ceil((Math.max(maxSp, vmax * 0.5) * DT) / (R * 0.5))));
    const h = DT / sub;
    for (let s = 0; s < sub; s++) integrate(ax, ay, h, vmax);
  }

  function integrate(ax, ay, h, vmax) {
    for (const c of coins) {
      let sp = Math.hypot(c.vx, c.vy);
      const muS = P.muS * GRAVITY * c.fric;
      const muK = P.muK * GRAVITY * c.fric;
      // 관성: 상자가 a로 가속되면 동전은 상자 안에서 -a 방향으로 밀린다 (+ 바닥 굴곡)
      let ex = -ax, ey = -ay;
      if (floorBumps.length) { const f = floorAcc(c); ex += f.x; ey += f.y; }
      // 3) 동전마다 제멋대로 튀는 힘: 실제 동전은 흔들릴 때 비스듬히 들리고 돌면서 제각각 움직인다.
      //    흔드는 세기에 비례하고, 방향은 동전마다 수시로 무작위로 바뀐다.
      if (MIX.jitter) {
        if (c.jx === undefined || Math.random() < h / MIX.jitterTau) { const a = Math.random() * Math.PI * 2; c.jx = Math.cos(a); c.jy = Math.sin(a); }
        const am = Math.hypot(ax, ay) * MIX.jitter;
        ex += c.jx * am; ey += c.jy * am;
      }
      if (sp < 1e-3 && Math.hypot(ex, ey) <= muS) {
        c.vx = 0; c.vy = 0;              // 정지 마찰로 붙어 있음
      } else {
        c.vx += ex * pxPerM * h;
        c.vy += ey * pxPerM * h;
        // 미끄럼 마찰: 움직이는 방향의 반대로 감속
        sp = Math.hypot(c.vx, c.vy);
        if (sp > 0) {
          const dec = muK * pxPerM * h;
          const ns = Math.max(0, sp - dec);
          c.vx *= ns / sp; c.vy *= ns / sp;
          sp = ns;
        }
        if (sp > vmax) { c.vx *= vmax / sp; c.vy *= vmax / sp; }
      }
      c.x += c.vx * h;
      c.y += c.vy * h;
      if (c.w) { c.ang = (c.ang || 0) + c.w * h; c.w *= Math.pow(0.5, h / SPIN.halfLife); }
      wallCollide(c);
    }
    for (let i = 0; i < coins.length; i++) {
      for (let j = i + 1; j < coins.length; j++) collidePair(coins[i], coins[j]);
    }
    for (const c of coins) wallCollide(c);
  }

  // 벽에 부딪힐 때 회전: n = 벽 쪽 방향, jn = 튕겨 나온 힘의 크기
  function wallSpin(c, nx, ny, jn) {
    if (!SPIN.wall) return;
    const tx = -ny, ty = nx;
    const vt = c.vx * tx + c.vy * ty + (c.w || 0) * R;      // 닿은 점이 벽을 따라 미끄러지는 빠르기
    let jt = -vt / 3;                                        // 미끄럼을 멈추는 데 필요한 힘 (1 + R²/I = 3)
    const lim = SPIN.wall * jn;
    jt = Math.max(-lim, Math.min(lim, jt));
    c.w = (c.w || 0) + 2 * jt / R;   // 회전만 (튕기는 속도는 그대로)
  }

  function wallCollide(c) {
    let impact = 0;
    if (c.x < R) { c.x = R; if (c.vx < 0) { impact = Math.max(impact, -c.vx); const jn = -c.vx * (1 + P.eWall); c.vx = -c.vx * P.eWall; wallSpin(c, -1, 0, jn); } }
    else if (c.x > BW - R) { c.x = BW - R; if (c.vx > 0) { impact = Math.max(impact, c.vx); const jn = c.vx * (1 + P.eWall); c.vx = -c.vx * P.eWall; wallSpin(c, 1, 0, jn); } }
    if (c.y < R) { c.y = R; if (c.vy < 0) { impact = Math.max(impact, -c.vy); const jn = -c.vy * (1 + P.eWall); c.vy = -c.vy * P.eWall; wallSpin(c, 0, -1, jn); } }
    else if (c.y > BH - R) { c.y = BH - R; if (c.vy > 0) { impact = Math.max(impact, c.vy); const jn = c.vy * (1 + P.eWall); c.vy = -c.vy * P.eWall; wallSpin(c, 0, 1, jn); } }
    keepOutOfMenu(c, true);
    if (impact > 0) {
      if (impact > minDim * 0.05) c.hitT = performance.now() / 1000;
      playClink(impact / (minDim * 4), true);
      // 벽 불꽃: 다른 게임은 벽이 화면 밖이라 안 보임. 상자가 화면과 같은 새 게임도 똑같이 벽에서는 불꽃을 내지 않음
      if (impact > minDim * 0.8 && !isNewMode()) spawnSparks(c.x, c.y, 1, 0, Math.min(1, impact / (minDim * 5)));
    }
  }

  function collidePair(a, b) {
    if (a.layer !== b.layer) return;   // 타로: 다른 층끼리는 지나간다
    let dx = b.x - a.x, dy = b.y - a.y;
    const d2 = dx * dx + dy * dy;
    const minD = 2 * R;
    if (d2 >= minD * minD) return;
    let d = Math.sqrt(d2);
    if (d < 1e-6) { dx = Math.random() - 0.5; dy = Math.random() - 0.5; d = Math.hypot(dx, dy); }
    const nx = dx / d, ny = dy / d;

    const overlap = minD - d;
    a.x -= nx * overlap / 2; a.y -= ny * overlap / 2;
    b.x += nx * overlap / 2; b.y += ny * overlap / 2;

    const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
    if (rv < 0) {
      const j = (-(1 + P.eCoin) * rv) / 2;
      a.vx -= j * nx; a.vy -= j * ny;
      b.vx += j * nx; b.vy += j * ny;
      // 표면끼리 비비는 힘: 비스듬히 부딪히면 두 동전이 돌기 시작한다.
      // 회전은 보이기만 한다: 튕기는 속도·방향은 건드리지 않아 회전이 튕김의 힘을 빼앗지 않는다
      if (SPIN.coin) {
        const tx = -ny, ty = nx;
        const vt = (b.vx - a.vx) * tx + (b.vy - a.vy) * ty - R * ((a.w || 0) + (b.w || 0));
        let jt = -vt / 6;                                    // 두 동전의 직선·회전 관성을 합친 값 (2 + 4 = 6)
        const lim = SPIN.coin * j;
        jt = Math.max(-lim, Math.min(lim, jt));
        a.w = (a.w || 0) - 2 * jt / R;
        b.w = (b.w || 0) - 2 * jt / R;
      }
      playClink(-rv / (minDim * 2.5), false);
      if (-rv > minDim * 0.05) a.hitT = b.hitT = performance.now() / 1000;   // 얼굴 코인: 힘준 얼굴
      if (state === 'shaking' && -rv > minDim * 0.08) hitCount++;
      if (-rv > minDim * 0.12) spawnSparks((a.x + b.x) / 2, (a.y + b.y) / 2, nx, ny, Math.min(1, -rv / (minDim * 2)));
    }
  }

  // ───────────────────────── 상태 진행 ─────────────────────────
  let autoShake = 0;   // 남은 '대신 흔들기' 시간(초)
  let hitCount = 0;   // 흔드는 동안 동전끼리 부딪힌 횟수 (운세의 '변화 지수')
  function startRound() {
    hitCount = 0;
    clearResult();
    initAudio();
    coinDrag = null;
    settle = null;
    if (state === 'stopped') { startDrop(); return; }   // 새 동전을 떨어뜨리고 다시 '시작 전' 상태로
    newFloor();
    autoShake = 0;
    // 카운트다운 없이 바로 흔들기 (동전이 다 떨어지면 저절로 이리로 옴). 흔들기 시작 신호음과 음악
    state = 'shaking';
    lastAccel = { x: 0, y: 0 };
    goSound(); startMusic();
    idleTime = 0;
    shakenOnce = false;
    requestFullscreenIfMobile();
    requestWakeLock();
    updateHud();
  }

  // 끝까지 한 판 수 (이 기기에 저장). 정해진 판 수가 되면 새 코인이 열린다
  function countRound() {
    const before = unlockedSkins().length;
    settings.rounds = (settings.rounds || 0) + 1;
    saveSettings();
    const now = unlockedSkins();
    if (now.length > before) showToast(tr(`🎉 새 코인을 얻었어요: ${nm(now[now.length - 1])}<br><small>설정 › 내 코인에서 바꿀 수 있어요</small>`, `🎉 New coin: ${nm(now[now.length - 1])}<br><small>Change it in Settings › My coins</small>`));
  }
  const toastEl = document.getElementById('toast');
  function showToast(html) {
    toastEl.innerHTML = html; toastEl.hidden = false;
    toastEl.classList.remove('show'); void toastEl.offsetWidth; toastEl.classList.add('show');
    clearTimeout(toastEl._t); toastEl._t = setTimeout(() => { toastEl.hidden = true; }, 4200);
  }

  let lastTick = 0;
  function stopRound() {
    stopMusic();
    state = 'stopped';
    for (const c of coins) { c.vx = 0; c.vy = 0; c.w = 0; }   // 결과가 정해지면 미끄러짐도 회전도 멈춤
    lastAccel = { x: 0, y: 0 };
    finalCount = coins.filter(isOnScreen).length;
    countRound();
    planSettle();
    if (mode === 6) buryTarget();
    if (settings.vibrate && navigator.vibrate) { try { navigator.vibrate([120, 60, 120]); } catch (e) { /* 무시 */ } }
    updateHud();
  }

  function update(t, dt) {
    input.update(t, dt, state === 'shaking' || tarotShakable() || (mode === 7 && state === 'play'));

    if (mode === 7 && lotto && state === 'play') { updateLotto(dt); return; }
    if (state === 'play') { updatePlay(dt); return; }
    if (mode === 1 && toss && toss.phase !== 'wait') { updateToss(dt); return; }
    if (state === 'countdown') {
      countdownLeft -= dt;
      const shown = Math.ceil(countdownLeft);
      if (countdownLeft > 0 && shown !== lastTick) { lastTick = shown; tickSound(); }
      if (countdownLeft <= 0) { state = 'shaking'; idleTime = 0; shakenOnce = false; goSound(); startMusic(); }
      lastAccel = { x: 0, y: 0 };   // 카운트다운 동안의 움직임은 무시
      updateHud();
      return;
    }
    if (tarotShakable()) tarotShake(dt);
    if (state === 'stopped') { updateSettle(dt); updateFlyingCoins(dt); updateReveal(dt); if (isNewMode()) updateFlipAnims(dt); if (tarotPicking() && tarot.tipUntil) updateHud(); return; }
    if (state === 'dropping') { updateDrop(dt); return; }
    if (state === 'ready') { updateFlyingCoins(dt); if (isNewMode()) updateNewModeReady(dt); return; }
    if (state !== 'shaking') return;

    let a = input.getAcceleration();
    if (autoShake > 0) {   // 짝 맞추기: 화면을 누르면 대신 흔들어 줌 (1.5초)
      autoShake -= dt;
      a = { x: 20 * Math.sin(autoShake * 19), y: 16 * Math.cos(autoShake * 15) };
    }
    const mag = Math.hypot(a.x, a.y);
    if (mode === 1) { lastAccel = { x: 0, y: 0 }; return; }   // 동전 던지기: 흔들기는 쓰지 않고 클릭으로만 던짐
    if (mag >= MOTION_THRESHOLD) { shakenOnce = true; idleTime = 0; }
    else if (shakenOnce) idleTime += dt;
    // 아주 약한 움직임(손 떨림, 내려놓은 휴대폰의 센서 잡음)은 동전에 전하지 않는다
    const keep = mag > MOTION_THRESHOLD ? (mag - MOTION_THRESHOLD) / mag : 0;
    lastAccel = { x: a.x * keep * P.shake, y: a.y * keep * P.shake };

    if (shakenOnce && idleTime >= P.idle) { stopRound(); return; }
    updateHud();
  }

  // ── 동전 던지기에서 고르는 두 선택지: 코인 그림 쪽 = a, 별 쪽 = b ──
  const TOSS_PRESETS = [
    { a: '앞면', b: '뒷면', ae: 'Heads', be: 'Tails' },
    { a: '로우', b: '하이', ae: 'Low', be: 'High' },
  ];
  function tossPair() {
    const k = settings.tossPick || 'p0';
    if (/^c\d+$/.test(k) && settings.tossCustom[Number(k.slice(1))]) { const q = settings.tossCustom[Number(k.slice(1))]; return { a: q.a, b: q.b }; }
    const q = TOSS_PRESETS[/^p\d+$/.test(k) ? Number(k.slice(1)) : 0] || TOSS_PRESETS[0];
    return { a: tr(q.a, q.ae), b: tr(q.b, q.be) };
  }
  // 쌍마다 앞쪽·뒤쪽 동전을 따로 정한다. 앞쪽 기본 = 내 기본 코인, 뒤쪽 기본 = 별 (설정: 직접 쓴 쌍은 그 쌍 안에, 기본 쌍은 settings.tossCoins)
  const TOSS_PAIR_COINS = { p1: ['low', 'high'] };   // 쌍마다 처음 쓰는 동전 (바꿀 수 있음)
  const curPairKey = () => settings.tossPick || 'p0';
  function pairCfg(pk) {
    if (pk === 'new') return { f: tossNew.f, b: tossNew.b };
    if (pk === 'p0') return {};   // 앞면/뒷면은 내 기본 코인과 별로 고정 (기본 코인은 내 코인에서 바꿈)
    if (/^c\d+$/.test(pk)) { const q = settings.tossCustom[Number(pk.slice(1))]; return q ? { f: q.f, b: q.bk } : {}; }
    const st = (settings.tossCoins && settings.tossCoins[pk]) || {}, d = TOSS_PAIR_COINS[pk];
    return d ? { f: st.f || d[0], b: st.b || d[1] } : st;
  }
  function setPairCfg(pk, side, val) {
    if (pk === 'new') { if (side === 'f') tossNew.f = val; else tossNew.b = val; return; }
    if (/^c\d+$/.test(pk)) { const q = settings.tossCustom[Number(pk.slice(1))]; if (q) { if (side === 'f') q.f = val; else q.bk = val; } return; }
    if (!settings.tossCoins) settings.tossCoins = {};
    settings.tossCoins[pk] = Object.assign({}, settings.tossCoins[pk], side === 'f' ? { f: val } : { b: val });
  }
  const isSkinKey = id => typeof id === 'string' && COIN_SKINS.some(c => c.key === id);
  const tossFrontId = cfg => (!cfg.f || cfg.f === 'default') ? mySetCoin() : cfg.f;   // null = 기본 클래식 코인
  const tossBackIsStar = cfg => !cfg.b || cfg.b === 'star';
  const thumbHtml = id => isSkinKey(id) ? `<img class="zi" src="${coinThumb(id)}" alt="">` : playerIcon(id);
  function tossSideThumb(pk, side) {
    const cfg = pairCfg(pk);
    if (side === 'f') { const id = tossFrontId(cfg); return thumbHtml(id === null ? skinKey() : id); }
    return tossBackIsStar(cfg) ? `<img class="zi" src="${coinThumb(tossStarKey(cfg))}" alt="">` : thumbHtml(cfg.b);
  }
  const coinLabel = id => isSkinKey(id) ? nm(COIN_SKINS.find(c => c.key === id)) : coinName(id);
  function refreshToss() {
    const list = document.getElementById('tossList'); if (!list) return;
    const ia = document.getElementById('tossA'), ib = document.getElementById('tossB');
    if (ia) { ia.placeholder = tr('앞쪽 동전이 나오면', 'If the left coin'); }
    if (ib) { ib.placeholder = tr('뒤쪽 동전이 나오면', 'If the right coin'); }
    const nf = document.getElementById('tossNewF'), nb = document.getElementById('tossNewB'), nl = document.getElementById('tossNewLabel');
    if (nf) nf.innerHTML = tossSideThumb('new', 'f');
    if (nb) nb.innerHTML = tossSideThumb('new', 'b');
    if (nl) nl.textContent = tr('← 새 쌍의 동전을 누르면 바꿀 수 있어요 →', '← tap the coins to change them →');
    const cur = curPairKey();
    const row = (pk, label, del) => `<div class="toss-row">` +
      (pk === 'p0' ? `<div class="btn sub toss-thumb fixed">${tossSideThumb(pk, 'f')}</div>` : `<button type="button" class="btn sub toss-thumb" data-act="tossCoin" data-pair="${pk}" data-side="f" aria-label="${tr('앞쪽 동전 바꾸기', 'Change left coin')}">${tossSideThumb(pk, 'f')}</button>`) +
      `<button type="button" class="btn mode${cur === pk ? ' on' : ''}" data-act="tossPick" data-pair="${pk}"><b>${label}</b></button>` +
      (pk === 'p0' ? `<div class="btn sub toss-thumb fixed">${tossSideThumb(pk, 'b')}</div>` : `<button type="button" class="btn sub toss-thumb" data-act="tossCoin" data-pair="${pk}" data-side="b" aria-label="${tr('뒤쪽 동전 바꾸기', 'Change right coin')}">${tossSideThumb(pk, 'b')}</button>`) +
      `</div>`;
    list.innerHTML = TOSS_PRESETS.map((q, i) => row('p' + i, `${esc(tr(q.a, q.ae))} / ${esc(tr(q.b, q.be))}`)).join('') +
      settings.tossCustom.map((q, i) => row('c' + i, `${esc(q.a)} / ${esc(q.b)}`, i)).join('');
    // 삭제하기: 직접 추가한 항목을 골랐을 때만 누를 수 있다 (앞면/뒷면·로우/하이는 지울 수 없음)
    const delBtn = document.getElementById('tossDelBtn');
    if (delBtn) {
      const canDel = /^c\d+$/.test(cur) && !!settings.tossCustom[Number(cur.slice(1))];
      delBtn.disabled = !canDel;
      if (!canDel) tossDelArm = false;
      delBtn.querySelector('b').textContent = canDel && tossDelArm ? tr('한 번 더 누르면 지워요', 'Tap again to delete') : tr('삭제하기', 'Delete');
    }
  }
  let tossDelArm = false;
  let tossEdit = null;   // { pk, side }
  const tossBackTo = () => { showPanel(tossEdit && tossEdit.pk === 'new' ? 'tossadd' : 'tosspair'); refreshToss(); };   // 새 쌍의 동전을 고르다 왔으면 추가 화면으로
  let tossNew = {}, tossDraft = { a: '', b: '' };   // 새로 쓰는 쌍: 고른 동전과 쓰던 글자
  function refreshTossCoin() {
    const grid = document.getElementById('tossCoinGrid'); if (!grid || !tossEdit) return;
    const { pk, side } = tossEdit, cfg = pairCfg(pk), n = settings.rounds || 0;
    const pr = pk[0] === 'p' ? TOSS_PRESETS[Number(pk.slice(1))] : null, nw = pk === 'new' ? (side === 'f' ? tossDraft.a : tossDraft.b) || tr(side === 'f' ? '앞쪽' : '뒤쪽', side === 'f' ? 'left' : 'right') : null, q = pk[0] === 'c' ? settings.tossCustom[Number(pk.slice(1))] : null;
    const word = nw !== null ? nw : pr ? (side === 'f' ? tr(pr.a, pr.ae) : tr(pr.b, pr.be)) : q ? (side === 'f' ? q.a : q.b) : '';
    document.getElementById('tossCoinTitle').textContent = tr(`'${word}' 동전 고르기`, `Coin for '${word}'`);
    const curVal = side === 'f' ? (cfg.f || 'default') : (cfg.b || 'star');
    const tile = (val, inner, label, extra = '') => `<button type="button" class="pick coin${curVal === val ? ' on' : ''}${extra}" data-act="tossSet" data-v="${esc(String(val))}"${extra ? ' disabled' : ''}>${inner}<span>${label}</span></button>`;
    let html = side === 'f'
      ? tile('default', thumbHtml(mySetCoin() === null ? skinKey() : mySetCoin()), tr('내 기본 코인', 'My default coin'))
      : tile('star', `<img class="zi" src="${coinThumb(tossStarKey(cfg))}" alt="">`, tr('별 (기본)', 'Star (default)'));
    html += COIN_SKINS.map(c => { const open = n >= c.unlock; return tile(c.key, `<img class="zi" src="${coinThumb(c.key)}" alt="">`, open ? nm(c) : `🔒 ${c.unlock}${tr('판', ' rounds')}`, open ? '' : ' locked'); }).join('');
    html += custom.sets.filter(st => userSetOf(st).items().length).map(st => `<h3 class="pick-head">${esc(st.name || tr('이름 없는 선택세트', 'Untitled set'))}</h3>` +
      userSetOf(st).items().map(id => tile(id, playerIcon(id), esc(coinName(id)))).join('')).join('');
    grid.innerHTML = html; grid.scrollTop = 0;
  }
  // ───────────────────────── 동전 던지기 (모드 1) ─────────────────────────
  // 큰 동전 하나를 터치하거나 흔들면 위로 던져져 빙글빙글 돌다 떨어진다. 앞면 = 기본 코인 그림, 뒷면 = 별
  let toss = null;   // { phase: 'wait' | 'fly' | 'land', t, ang(현재 각도: 0 앞면, π 뒷면), a0, a1, result }
  var tossSprites = {};   // var: 화면 크기·코인 크기를 바꿀 때(앞쪽 코드)에도 비울 수 있게
  const TOSS_FLY = 1.6, TOSS_LAND = 0.45;
  const tossR = () => Math.min(W, H) * 0.27;
  // id: null(내 기본 클래식 코인) / 클래식 코인 키 / 코인 id. 인물 코인은 표정이 움직여서 캐시하지 않는다
  function tossCoinSprite(id, k, key) {
    if (id === null || id === undefined) return tossSprites[key] || (tossSprites[key] = makeCoinSprite(R, dpr * k, skinKey()));
    if (isSkinKey(id)) return tossSprites[key] || (tossSprites[key] = makeCoinSprite(R, dpr * k, id));
    const v = coinVisual(id);
    if (v === null || v === undefined) return tossSprites[key] || (tossSprites[key] = makeCoinSprite(R, dpr * k, skinKey()));
    if (typeof v === 'number') return tossSprites[key] || (tossSprites[key] = makeCoinSprite(R, dpr * k, 'z' + v));
    if (typeof v === 'string' && v.startsWith('skin:')) return tossSprites[key] || (tossSprites[key] = makeCoinSprite(R, dpr * k, v.slice(5)));
    if (v.startsWith('pack:')) return tossFaceSprite(packOf(v), k);
    if (!iconSpriteOf(v)) return coinSprite;   // 그림이 아직 안 읽혔으면 잠깐 금화
    return tossSprites[key] || (tossSprites[key] = makeCoinSprite(R, dpr * k, 'ip|' + v));
  }
  // 별 뒷면의 색은 앞쪽 코인을 따름: 클래식 코인은 그 코인 색, 인물 코인은 금색, 나머지(아이콘·사진·글자)는 동색
  function tossStarKey(cfg) {
    const fId = tossFrontId(cfg);
    const v = fId === null ? null : isSkinKey(fId) ? fId : coinVisual(fId);
    const base = v === null || v === undefined ? skinKey() : isSkinKey(v) ? v : typeof v === 'string' && v.startsWith('skin:') ? v.slice(5) : typeof v === 'string' && v.startsWith('pack:') ? 'gold' : null;
    return base ? backPalKey(base) : 'starBack';
  }
  function tossSprite(side) {
    const k = Math.max(1, tossR() / R), cfg = pairCfg(curPairKey());
    const key = side + '|' + Math.round(tossR() * dpr) + '|' + String(settings.coin) + '|' + skinKey() + '|' + (cfg.f || '') + '|' + (cfg.b || '');
    const fId = tossFrontId(cfg);
    if (side === 'back' && !tossBackIsStar(cfg)) return tossCoinSprite(cfg.b, k, key);
    if (side === 'back') {
      if (tossSprites[key]) return tossSprites[key];
      return (tossSprites[key] = makeCoinSprite(R, dpr * k, tossStarKey(cfg)));
    }
    return tossCoinSprite(fId, k, key);
  }
  // 인물 코인의 표정: 기다릴 때는 두리번·끄덕임, 날아가는 동안은 무서워함, 떨어지면 어지러워함, 앞면이 나오면 기뻐함
  const tossFace = { x: 0, y: 0, ang: 0 };
  function tossFaceSprite(pack, k) {
    if (!pack) return coinSprite;
    const now = performance.now() / 1000, sc = Math.round(k * 100) / 100;
    let ex, f;
    if (toss && toss.phase === 'fly') { ex = 'scared'; f = animFrame('scared', toss.t0 || 0, now); }
    else if (toss && toss.phase === 'land') { ex = 'dizzy'; f = animFrame('dizzy', 0, now); }
    else if (state === 'stopped') [ex, f] = cycleFace(tossFace, WIN_ACTS, 'win', now);
    else [ex, f] = cycleFace(tossFace, IDLE_ACTS, 'play', now, null);
    return faceSprite(pack, ex, f, sc) || faceSprite(pack, 'idle', 0, sc) || coinSprite;
  }
  function startTossWait() {
    stopMusic(); clearResult();
    coins = []; drop = null; settle = null;
    updateCoinRadius(); applyBox(); refreshMenuZone();
    toss = { phase: 'wait', t: 0, ang: toss ? toss.ang % (Math.PI * 2) : 0 };
    state = 'ready';
    startRound();
  }
  function startToss() {
    if (!toss || toss.phase !== 'wait' || state !== 'shaking') return;
    const r = new Uint8Array(1); crypto.getRandomValues(r);
    toss.result = r[0] < 128 ? 'front' : 'back';
    const turns = 4 + (r[0] % 3);
    const want = toss.result === 'front' ? 0 : Math.PI;
    const cur = ((toss.ang % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    toss.a0 = toss.ang; toss.a1 = toss.ang - cur + Math.PI * 2 * turns + want;
    toss.phase = 'fly'; toss.t = 0; toss.t0 = performance.now() / 1000;
    shakenOnce = true;
    playClink(0.6, false);
    updateHud();
  }
  function updateToss(dt) {
    toss.t += dt;
    if (toss.phase === 'fly') {
      const u = Math.min(1, toss.t / TOSS_FLY), e = 1 - Math.pow(1 - u, 2.2);
      toss.ang = toss.a0 + (toss.a1 - toss.a0) * e;
      if (u >= 1) { toss.phase = 'land'; toss.t = 0; toss.ang = toss.a1; playClink(1, true);
        if (settings.vibrate && navigator.vibrate) { try { navigator.vibrate(60); } catch (e2) { /* 무시 */ } } }
    } else if (toss.phase === 'land' && toss.t >= TOSS_LAND) {
      toss.phase = 'wait';
      stopMusic();
      state = 'stopped';
      countRound();
      showResult();
      updateHud();
    }
  }
  function drawToss() {
    const r = tossR(), cx = W / 2, cy = H * 0.63;   // 가운데 안내 글씨와 겹치지 않게 조금 아래
    let z = 0, tilt = 0;   // z: 높이 (0~1), tilt: 내려앉을 때 흔들림
    if (toss.phase === 'fly') { const u = Math.min(1, toss.t / TOSS_FLY); z = 4 * u * (1 - u); }
    else if (toss.phase === 'land') { const u = Math.min(1, toss.t / TOSS_LAND); z = 0.1 * Math.abs(Math.sin(u * Math.PI * 2)) * (1 - u); tilt = Math.sin(u * Math.PI * 3) * 0.22 * (1 - u); }
    const a = toss.ang + tilt, cs = Math.cos(a), sn = Math.sin(a);
    const sy = Math.max(0.04, Math.abs(cs)), sc = 1 + z * 0.5, y = cy - z * H * 0.28;
    // 바닥 그림자: 높이 올라갈수록 작고 옅게
    ctx.save();
    ctx.globalAlpha = 0.38 * (1 - z * 0.6);
    ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.ellipse(cx + r * 0.06, cy + r * 0.12, r * (1 - z * 0.35), r * (1 - z * 0.35) * 0.96, 0, 0, Math.PI * 2);
    ctx.filter = 'blur(' + Math.max(2, r * 0.06) + 'px)'; ctx.fill();
    ctx.restore();
    // 동전 두께 (옆면): 기울어질수록 보임
    const th = r * 0.13 * Math.abs(sn) * sc;
    ctx.save();
    ctx.translate(cx, y);
    ctx.fillStyle = '#7a4320';
    ctx.beginPath(); ctx.ellipse(0, th * (sn * cs >= 0 ? 1 : -1), r * sc, r * sc * sy, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(-r * sc, Math.min(0, th * (sn * cs >= 0 ? 1 : -1)), r * sc * 2, Math.abs(th));
    const sp = tossSprite(cs >= 0 ? 'front' : 'back');
    ctx.scale(sc * r / R, sc * sy * r / R);
    drawCoinSprite(sp, 0, 0, sp.half, 0);
    ctx.restore();
  }


  // ───────────────────────── 코인의 로또 선택 (모드 7) ─────────────────────────
  // 1~45 숫자 코인을 하나씩 뒷면(별)으로 펼쳐 놓고, 눌러서 6개를 뽑는다. 뽑은 코인은 뒤집혀 숫자를 보여 준 뒤 왼쪽 위 자리로 가고 판에서 빠진다.
  const LOTTO_N = 45, LOTTO_PICK = 6;
  let lotto = null, lottoSprites = {};
  // 번호대별 색 (1~10 노랑, 11~20 파랑, 21~30 빨강, 31~40 회색, 41~45 초록): [테두리3, 바탕4, 글자, 글자 그림자, 고리]
  const LOTTO_TINT = [
    [['#fff3c4', '#f2c230', '#8a6400'], ['#fff3b8', '#ffdf5a', '#f4bd00', '#c99200'], '#5a3d00', 'rgba(255,255,255,0.65)', 'rgba(140,100,0,0.5)'],
    [['#e0efff', '#5a9be0', '#244f8f'], ['#d6eaff', '#8cc2f5', '#4f93de', '#2f6cb8'], '#ffffff', 'rgba(20,50,100,0.55)', 'rgba(25,60,115,0.5)'],
    [['#ffe0dc', '#e2655a', '#8f2a22'], ['#ffd6d0', '#f4948a', '#da5a4e', '#b03a30'], '#ffffff', 'rgba(110,25,20,0.55)', 'rgba(120,30,25,0.5)'],
    [['#eef0f6', '#9aa3b8', '#444c63'], ['#eef0f6', '#c5cbda', '#929bb3', '#6b7490'], '#ffffff', 'rgba(35,42,70,0.55)', 'rgba(50,58,85,0.5)'],
    [['#dff7e3', '#58b872', '#1f6b3a'], ['#d9f5df', '#8fdca2', '#52b86e', '#2f8f4d'], '#ffffff', 'rgba(20,80,40,0.55)', 'rgba(20,90,45,0.5)'],
  ];
  function lottoPal(n) {
    const key = 'lt' + n;
    if (!PALETTES[key]) {
      const t = LOTTO_TINT[n <= 10 ? 0 : n <= 20 ? 1 : n <= 30 ? 2 : n <= 40 ? 3 : 4], word = String(n);
      PALETTES[key] = {
        edge: t[0], ridge: 'rgba(40,40,50,0.4)', face: t[1], ring: t[4], ringHi: 'rgba(255,255,255,0.6)', rot: 0,
        drawSym(g, r) {
          g.textAlign = 'center'; g.textBaseline = 'middle';
          const fam = '"Arial Black", "Segoe UI", system-ui, sans-serif';
          g.font = `900 ${r}px ${fam}`;
          const w = g.measureText(word).width, fs = r * Math.min(1, (r * 1.3) / w);
          g.font = `900 ${fs}px ${fam}`;
          g.fillStyle = t[3]; g.fillText(word, r * 0.03, r * 0.07);
          g.fillStyle = t[2]; g.fillText(word, 0, r * 0.04);
        },
      };
    }
    return key;
  }
  const lottoSprite = (n, r) => { const k = n + '|' + Math.round(r * dpr); return lottoSprites[k] || (lottoSprites[k] = makeCoinSprite(r, dpr, n === 0 ? 'starBack' : lottoPal(n))); };   // n = 0: 뒷면(별)
  // 코인 하나를 그림: 스프라이트의 원래 반지름(nr)을 rad로, 가로는 sx배(뒤집는 중)
  function lottoDraw(sp, nr, x, y, rad, sx, ang) {
    ctx.save(); ctx.translate(x, y); ctx.scale(Math.max(0.02, sx) * rad / nr, rad / nr);
    drawCoinSprite(sp, 0, 0, sp.half, ang || 0); ctx.restore();
  }
  // 위쪽 번호 자리 (짝 맞추기·숨은 코인 찾기의 '찾을 코인' 표시와 같은 모양)
  const lottoBadge = () => { const ir = minDim * 0.06, gap = ir * 2.3; return { ir, gap, x: i => ir * 1.5 + i * gap, y: H * 0.15 }; };
  // 판: 코인이 흩어질 영역. 코인 크기는 45개가 겹치지 않고 들어갈 만큼으로 정한다
  function lottoGeom() {
    const b = lottoBadge(), x0 = W * 0.04, x1 = W * 0.96, y0 = b.y + b.ir * 2.4, y1 = H * 0.95;
    let cell = 0;
    for (let cols = 4; cols <= 12; cols++) cell = Math.max(cell, Math.min((x1 - x0) / cols, (y1 - y0) / Math.ceil(LOTTO_N / cols)));
    const rl = cell * 0.46;
    return { rl, ax: x0 + rl, ay: y0 + rl, aw: Math.max(1, x1 - x0 - rl * 2), ah: Math.max(1, y1 - y0 - rl * 2), pos: c => ({ x: x0 + rl + c.u * (x1 - x0 - rl * 2), y: y0 + rl + c.v * (y1 - y0 - rl * 2) }) };
  }
  // 흩뿌리기: 서로 거의 겹치지 않게 무작위 자리를 n개 고른다 ({u, v}: 영역 안 0~1 위치)
  function lottoScatter(n) {
    const g = lottoGeom();
    let minD = g.rl * 2.02, out = [];
    for (let tries = 0; ; tries++) {
      out = [];
      let fail = false;
      for (let i = 0; i < n && !fail; i++) {
        let ok = false;
        for (let k = 0; k < 120 && !ok; k++) {
          const u = Math.random(), v = Math.random(), x = u * g.aw, y = v * g.ah;
          if (out.every(q => Math.hypot(q.x - x, q.y - y) >= minD)) { out.push({ u, v, x, y }); ok = true; }
        }
        if (!ok) fail = true;
      }
      if (!fail) return out;
      if (tries % 4 === 3) minD *= 0.96;   // 자리가 모자라면 아주 조금씩 겹치게 허용
    }
  }
  function startLotto() {
    stopMusic(); clearResult();
    coins = []; drop = null; settle = null; lottoSprites = {};
    updateCoinRadius(); applyBox(); refreshMenuZone();
    const sc = shuffle(lottoScatter(LOTTO_N)), g = lottoGeom();
    // 위에서 흩어져 떨어짐: 처음 위치는 화면 위쪽 밖, 코인마다 조금씩 늦게 떨어진다
    // 타로처럼: 폰 화면 위(손 높이)에서 한 움큼 쏟아져 내려오며 점점 작아지고 제자리에 툭 떨어진다
    lotto = { coins: sc.map((q, i) => { const t = g.pos(q); return { n: i + 1, u: q.u, v: q.v, x: t.x, y: t.y, z: g.rl * (6 + Math.random() * 4), vz: g.rl * (2 + Math.random() * 4), ang: Math.random() * Math.PI * 2, born: Math.random() * 0.9 }; }), picked: [], anim: null, cool: 0, t: 0 };
    state = 'play';
    updateHud();
  }
  function mixLotto() {
    const g = lottoGeom(), left = lotto.coins, sc = shuffle(lottoScatter(left.length));
    left.forEach((c, i) => { c.u = sc[i].u; c.v = sc[i].v; c.x += (Math.random() - 0.5) * g.rl * 3; c.y += (Math.random() - 0.5) * g.rl * 3; c.ang = Math.random() * Math.PI * 2; });
    left.forEach(c => { const a = Math.random() * Math.PI * 2, f = g.rl * (6 + Math.random() * 10); c.ovx = (c.ovx || 0) + Math.cos(a) * f; c.ovy = (c.ovy || 0) + Math.sin(a) * f; });   // 흔들리며 서로 부딪쳐 튐
    for (let i = 0; i < 7; i++) setTimeout(() => playClink(0.18 + Math.random() * 0.4, false), i * 45 + Math.random() * 40);   // 짤랑짤랑
    if (settings.vibrate && navigator.vibrate) { try { navigator.vibrate(25); } catch (e) { /* 무시 */ } }
  }
  // 서로 튀기기: 코인이 떨어지거나 흔들려 닿으면 근처 코인이 살짝 밀려났다가 용수철처럼 제자리로 돌아온다
  function lottoKick(c, imp, rl) {
    for (const o of lotto.coins) {
      if (o === c || lotto.t < o.born || o.z > 0.5) continue;
      const dx = o.x + (o.ox || 0) - c.x, dy = o.y + (o.oy || 0) - c.y, d = Math.hypot(dx, dy) || 1;
      if (d > rl * 2.6) continue;
      const f = imp * 0.07 * (1 - d / (rl * 2.6)) + rl * 0.5;
      o.ovx = (o.ovx || 0) + dx / d * f; o.ovy = (o.ovy || 0) + dy / d * f;
    }
  }
  const LOTTO_FLIP = 0.5, LOTTO_HOLD = 0.35, LOTTO_FLY = 0.5;
  function updateLotto(dt) {
    lotto.t += dt; lotto.cool -= dt;
    const g = lottoGeom(), k = Math.min(1, dt * 7);
    for (const c of lotto.coins) {
      if (lotto.t < c.born) continue;
      if (c.z > 0 || c.vz) {
        c.vz -= g.rl * 75 * dt; c.z += c.vz * dt;
        if (c.z <= 0) {
          const imp = -c.vz; c.z = 0;
          if (imp > g.rl * 7) {
            c.vz = imp * 0.25;
            playClink(Math.min(1, imp / (g.rl * 45)), false);   // 떨어질 때 '짤랑'
            lottoKick(c, imp, g.rl);                            // 옆 코인을 밀어 서로 튀김
          } else c.vz = 0;
        }
      }
      const p = g.pos(c); c.x += (p.x - c.x) * k; c.y += (p.y - c.y) * k;
      if (c.ox || c.oy || c.ovx || c.ovy) {   // 밀려난 만큼 용수철로 되돌아옴
        c.ovx = ((c.ovx || 0) - (c.ox || 0) * 420 * dt) * Math.exp(-dt * 9); c.ovy = ((c.ovy || 0) - (c.oy || 0) * 420 * dt) * Math.exp(-dt * 9);
        c.ox = (c.ox || 0) + c.ovx * dt; c.oy = (c.oy || 0) + c.ovy * dt;
        if (Math.hypot(c.ox, c.oy) < 0.3 && Math.hypot(c.ovx, c.ovy) < 2) { c.ox = c.oy = c.ovx = c.ovy = 0; }
      }
    }
    if (lotto.anim) {
      const a = lotto.anim; a.t += dt;
      if (!a.flipped && a.t >= LOTTO_FLIP * 0.5) { a.flipped = true; beep(520, 0.08, 0.14); }
      if (a.t >= LOTTO_FLIP + LOTTO_HOLD + LOTTO_FLY) {
        lotto.picked.push(a.c.n); lotto.coins.splice(lotto.coins.indexOf(a.c), 1); lotto.anim = null;
        [660, 880].forEach((f, i) => setTimeout(() => beep(f, 0.1, 0.14), i * 80));
        if (lotto.picked.length >= LOTTO_PICK) {
          const sorted = lotto.picked.slice().sort((x, y) => x - y);
          endNewMode(tr('행운의 번호', 'Lucky numbers'), sorted.slice(0,3).join(' · ') + '<br>' + sorted.slice(3).join(' · '), 'win', false);
          resultEl.classList.add('lotto');
          return;
        }
        updateHud();
      }
      return;
    }
    // 흔들면 남은 코인의 자리가 섞인다 (시간 제한·멈춤 없음)
    const a = input.getAcceleration();
    if (Math.hypot(a.x, a.y) > 4 && lotto.cool <= 0 && lotto.coins.length > 1) { mixLotto(); lotto.cool = 0.45; }
  }
  function lottoTap(e) {
    if (!lotto || lotto.anim || lotto.picked.length >= LOTTO_PICK) return;
    const p = toGame(e), g = lottoGeom();
    let hit = null, bd = Infinity;
    for (const c of lotto.coins) { if (lotto.t < c.born || c.z > 0.5) continue; const d = Math.hypot(c.x - p.x, c.y - p.y); if (d <= g.rl * 1.15 && d < bd) { hit = c; bd = d; } }
    if (!hit) return;
    lotto.anim = { c: hit, t: 0, x0: hit.x, y0: hit.y };
    beep(400, 0.06, 0.12);
  }
  const lottoEase = u => u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
  function drawLotto() {
    const g = lottoGeom(), rl = g.rl, b = lottoBadge(), back = lottoSprite(0, rl), a = lotto.anim;
    for (const c of lotto.coins) {
      if (a && a.c === c) continue;
      if (lotto.t < c.born) continue;   // 아직 손에 있음
      const z = Math.max(0, c.z || 0), kz = z / (rl * 10);
      if (z > 0.5) {   // 높을수록 그림자는 멀리, 옅게
        ctx.save(); ctx.globalAlpha = 0.4 * (1 - Math.min(0.75, kz)); ctx.fillStyle = '#000';
        ctx.beginPath(); ctx.ellipse(c.x + z * 0.25, c.y + z * 0.45, rl * (1 + kz * 0.2), rl * (1 + kz * 0.2), 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      }
      ctx.globalAlpha = (lotto.picked.length >= LOTTO_PICK ? 0.28 : 1) * (1 - Math.min(0.45, kz * 0.5));   // 다 뽑으면 남은 코인은 흐리게
      lottoDraw(back, rl, c.x + (c.ox || 0), c.y + (c.oy || 0) - z * 0.2, rl * (1 + kz * 0.9), 1, c.ang);
      ctx.globalAlpha = 1;
    }
    // 위쪽 번호 자리: 어두운 판 위에 6칸
    ctx.save();
    const w = (LOTTO_PICK - 1) * b.gap + b.ir * 2.4;
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; roundRectPath(ctx, b.x(0) - b.ir * 1.2, b.y - b.ir * 1.2, w, b.ir * 2.4, b.ir); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = Math.max(1.5, b.ir * 0.08);
    for (let i = 0; i < LOTTO_PICK; i++) { ctx.beginPath(); ctx.arc(b.x(i), b.y, b.ir * 0.92, 0, Math.PI * 2); ctx.stroke(); }
    ctx.restore();
    lotto.picked.forEach((n, i) => lottoDraw(lottoSprite(n, b.ir), b.ir, b.x(i), b.y, b.ir, 1));
    if (a) {   // 뽑는 중인 코인: 화면 가운데로 나오며 뒤집히고, 잠깐 보인 뒤 번호 자리로 날아감
      const big = Math.min(minDim * 0.2, rl * 2.6), cx = W / 2, cy = H * 0.5, slot = lotto.picked.length;
      let x, y, rad, sx = 1, face = false;
      if (a.t < LOTTO_FLIP) {
        const u = a.t / LOTTO_FLIP, e = lottoEase(u);
        x = a.x0 + (cx - a.x0) * e; y = a.y0 + (cy - a.y0) * e; rad = rl + (big - rl) * e;
        const th = Math.PI * u; face = th > Math.PI / 2; sx = Math.abs(Math.cos(th));
      } else if (a.t < LOTTO_FLIP + LOTTO_HOLD) {
        x = cx; y = cy; rad = big; face = true;
      } else {
        const e = lottoEase((a.t - LOTTO_FLIP - LOTTO_HOLD) / LOTTO_FLY);
        x = cx + (b.x(slot) - cx) * e; y = cy + (b.y - cy) * e; rad = big + (b.ir - big) * e; face = true;
      }
      ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = rad * 0.3;
      lottoDraw(lottoSprite(face ? a.c.n : 0, big), big, x, y, rad, sx);
      ctx.restore();
    }
  }

  // ───────────────────────── 동전 떨어뜨리기 ─────────────────────────
  // 손에 쥔 동전을 화면 위로 흩뿌리는 장면. 높이(z)까지 계산해서
  // 떨어지며 튕기고, 서로 부딪쳐 밀리고, 다른 동전 위에 포개지기도 한다.
  let drop = null;   // { t }
  const THICK = () => R * 0.16;          // 동전 두께(포갤 때 올라가는 높이)

  function startDrop() {
    mem = null; hid = null; nextStage = false;
    if (mode === 7) { startLotto(); return; }   // 코인의 로또 선택
    if (mode === 1) { startTossWait(); return; }   // 동전 던지기: 동전을 쏟지 않고 큰 동전 하나
    const total = coinTotal();
    updateCoinRadius();
    applyBox();
    refreshMenuZone();
    stopMusic();
    clearResult();
    coins = [];
    // 타로는 동전이 78개라 쏟아지는 데 오래 걸려서, 걸리는 시간을 절반쯤으로 (중력·던지는 힘·간격을 fast배로)
    const fast = mode === 3 ? 2.6 : 1;
    const g = R * 75 * fast * fast;       // 중력 (px/s²)
    const ox = viewX + W * (0.35 + Math.random() * 0.3);   // 손 위치: 화면 위쪽 가운데 근처
    const oy = viewY + H * (0.2 + Math.random() * 0.15);
    // 모드 2: 금화와 은화를 반씩 (홀수면 한쪽이 하나 더, 무작위)
    const kinds = [];
    // 동전 대결: 고른 동물마다 같은 개수
    if (mode === 2) { const per = ZODIAC_PER[players().length]; for (const z of players()) for (let k = 0; k < per; k++) kinds.push(z); }
    else if (isNewMode()) kinds.push(...newModeKinds());
    else for (let i = 0; i < total; i++) kinds.push('gold');
    if (mode !== 6) for (let i = kinds.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
    // 타로: 78장을 섞어 한 장씩. 층은 차례로 과거·현재·미래
    const deck = TAROT78.map((t, i) => i);
    for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
    for (let i = 0; i < total; i++) {
      // 떨어질 곳: 화면 안 아무 데나 (겹쳐도 됨)
      let tx = viewX + R * 0.6 + Math.random() * (W - R * 1.2);
      let ty = viewY + R * 0.6 + Math.random() * (H - R * 1.2);
      // 한 움큼에서 몇 개는 같은 자리 근처로 떨어져 포개진다
      if (coins.length && Math.random() < 0.3) {
        const o = coins[Math.floor(Math.random() * coins.length)];
        const a = Math.random() * Math.PI * 2, d = Math.random() * R * 0.9;
        tx = o.tx + Math.cos(a) * d; ty = o.ty + Math.sin(a) * d;
      }
      if (blocksMenu()) { const q = { x: tx, y: ty }; keepOutOfMenu(q, false); tx = q.x; ty = q.y; }
      const z0 = R * (6 + Math.random() * 4);
      const vz0 = R * (2 + Math.random() * 4) * fast;    // 살짝 위로 던졌다가 떨어짐
      const T = (vz0 + Math.sqrt(vz0 * vz0 + 2 * g * z0)) / g;
      const c = makeCoin(ox + (Math.random() - 0.5) * R, oy + (Math.random() - 0.5) * R);
      c.vx = (tx - c.x) / T; c.vy = (ty - c.y) / T;
      c.z = z0; c.vz = vz0; c.level = 0; c.g = g;
      c.delay = (i * 0.045 + Math.random() * 0.05) / fast;   // 한 움큼이 거의 동시에
      c.air = true;
      c.kind = mode === 3 ? 'tarot' : mode === 2 || isNewMode() ? 'zodiac' : kinds[i];
      if (mode === 2 || isNewMode()) c.zod = kinds[i];
      else if ((mode === 0 || mode === 1) && mySetCoin() !== null) { c.kind = 'zodiac'; c.zod = mySetCoin(); }   // 내 코인으로 세트 코인을 골랐을 때
      if (mode === 4) c.layer = i % TAROT_LAYERS;   // 짝 맞추기: 층을 나눠 동전이 서로 포개질 수 있음 (치워 가며 찾기)
      if (mode === 6) { const k = hid ? hid.targets.length : 1; c.layer = i < k ? 0 : i % TAROT_LAYERS; if (i < k) c.target = true; }   // 찾을 코인은 맨 아래 층
      if (mode === 3) { c.card = deck[i]; c.layer = i % TAROT_LAYERS; }
      c.tx = tx; c.ty = ty;
      coins.push(c);
    }
    if (mode === 3 || mode === 4 || mode === 6) coins.sort((a, b) => a.layer - b.layer);   // 그리는 순서: 아래 층부터
    drop = { t: 0 };
    state = 'dropping';
    updateHud();
  }

  function updateDrop(dt) {
    drop.t += dt;
    const steps = Math.max(1, Math.round(dt / (1 / 240)));
    const h = dt / steps;
    for (let s = 0; s < steps; s++) dropStep(h, drop.t - dt + (s + 1) * h);

    const allDone = coins.every(c => drop.t > c.delay && !c.air && Math.hypot(c.vx, c.vy) < R * 0.3);
    if (allDone || drop.t > (mode === 3 ? 2 : 4)) finishDrop();   // 타로는 쏟아지는 시간을 절반으로
  }

  function dropStep(h, t) {
    const live = coins.filter(c => t > c.delay);
    for (const c of live) {
      if (c.air) {
        c.vz -= c.g * h;
        c.z += c.vz * h;
        c.x += c.vx * h; c.y += c.vy * h;
        // 땅(또는 아래 동전)에 닿음
        if (c.z <= c.level + 0.01 && c.vz < 0) {
          const support = findSupport(c);
          if (support && c.z > support.z - 1) {
            // 다른 동전 위에 떨어짐: 대부분 겹친 채 올라앉고, 많이 비껴 맞으면 미끄러져 내려감
            const d = Math.hypot(c.x - support.x, c.y - support.y);
            if (d < R * 1.4) {
              c.level = support.level + THICK();
            } else {
              const nx = (c.x - support.x) / d, ny = (c.y - support.y) / d;
              c.vx += nx * R * 4; c.vy += ny * R * 4;
              c.level = 0;
              if (c.z > 0.01) continue;
            }
          }
          const impact = -c.vz;
          playClink(Math.min(1, impact / (R * 25)), false);
          if (impact > R * 4) {
            c.vz = impact * 0.32;                                  // 튕김
            c.vx = c.vx * 0.55 + (Math.random() - 0.5) * R * 3;    // 튕길 때 방향이 조금 틀어짐
            c.vy = c.vy * 0.55 + (Math.random() - 0.5) * R * 3;
            c.z = c.level;
          } else {
            c.vz = 0; c.z = c.level; c.air = false;
          }
        }
      } else {
        // 바닥에서 미끄러짐
        const sp = Math.hypot(c.vx, c.vy);
        if (sp > 0) {
          const ns = Math.max(0, sp - R * 30 * h);
          c.vx *= ns / sp; c.vy *= ns / sp;
        }
        c.x += c.vx * h; c.y += c.vy * h;
        // 올라앉은 동전이 밑동전에서 벗어나면 떨어짐
        if (c.level > 0 && !findSupport(c, true)) { c.level = 0; c.air = true; c.vz = 0; }
      }
      // 처음에는 동전이 모두 보이도록 화면 가장자리에서 튕긴다
      if (c.x < viewX + R) { c.x = viewX + R; c.vx = Math.abs(c.vx) * 0.4; }
      else if (c.x > viewX + W - R) { c.x = viewX + W - R; c.vx = -Math.abs(c.vx) * 0.4; }
      if (c.y < viewY + R) { c.y = viewY + R; c.vy = Math.abs(c.vy) * 0.4; }
      else if (c.y > viewY + H - R) { c.y = viewY + H - R; c.vy = -Math.abs(c.vy) * 0.4; }
      if (!c.air) keepOutOfMenu(c, true);
    }
    // 같은 높이에서 바닥에 있는 동전끼리는 부딪쳐 밀어냄 (일부만 겹친 경우)
    for (let i = 0; i < live.length; i++) {
      for (let j = i + 1; j < live.length; j++) {
        const a = live[i], b = live[j];
        if (Math.abs(a.z - b.z) > THICK() * 0.6) continue;
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d < R * 1.4) continue;                // 포개진 건 그대로
        collidePair(a, b);
      }
    }
  }

  // c 아래에 받쳐 줄 동전 찾기 (가장 높은 것)
  function findSupport(c, strict) {
    let best = null;
    for (const o of coins) {
      if (o === c || o.air || o.z === undefined) continue;
      if (o.z >= c.level + THICK() * 0.5 && !strict) continue;
      if (strict && Math.abs(o.z + THICK() - c.level) > THICK() * 0.5) continue;
      const d = Math.hypot(c.x - o.x, c.y - o.y);
      if (d < R * (strict ? 1.5 : 1.9) && (!best || o.z > best.z)) best = o;
    }
    return best;
  }

  function finishDrop() {
    // 위에 올라앉은 동전이 나중에 그려지도록 정렬
    coins.sort((a, b) => (a.level || 0) - (b.level || 0));
    for (const c of coins) {
      c.vx = 0; c.vy = 0;
      delete c.z; delete c.vz; delete c.level; delete c.g; delete c.delay; delete c.air; delete c.tx; delete c.ty;
    }
    drop = null;
    state = 'ready';
    for (const c of coins) keepOutOfMenu(c, false);   // 짝 맞추기·숨은 코인: 메뉴 버튼 자리 비우기
    if (isNewMode()) newModeReady();
    else if (mode === 3) { stopRound(); return; }   // 타로 운세: 흔들기 없이 떨어진 그대로 바로 동전 고르기
    else { startRound(); return; }   // 다 떨어지면 터치 없이 바로 흔들 수 있음
    // 숨은 코인 찾기: 흔들기 없이, 쏟아진 그대로 찾을 코인을 위층 동전으로 덮고 바로 찾기 시작
    if (mode === 6) { hitCount = 0; stopRound(); return; }
    updateHud();
  }

  // 멈춘 뒤 정리: 절반 이상(중심이) 화면 안이면 화면 안으로 완전히 들여오고,
  // 절반보다 적게 걸친 동전은 화면 밖으로 내보낸다.
  let settle = null;   // { t, dur }
  function planSettle() {
    const inside = coins.filter(isOnScreen);
    // 화면 안 동전: 목표 위치를 화면 안으로, 서로 겹치지 않게
    const pts = inside.map(c => ({ c, x: c.x, y: c.y }));
    const lo = { x: viewX + R, y: viewY + R }, hi = { x: viewX + W - R, y: viewY + H - R };
    const clampPt = p => {
      p.x = Math.min(Math.max(p.x, lo.x), hi.x);
      p.y = Math.min(Math.max(p.y, lo.y), hi.y);
      keepOutOfMenu(p, false);
    };
    pts.forEach(clampPt);
    for (let k = 0; k < 60; k++) {
      let moved = false;
      for (let i = 0; i < pts.length; i++) {
        for (let j = i + 1; j < pts.length; j++) {
          const a = pts[i], b = pts[j];
          if (a.c.layer !== b.c.layer) continue;
          let dx = b.x - a.x, dy = b.y - a.y;
          let d = Math.hypot(dx, dy);
          if (d < 2 * R - 0.5) {
            if (d < 1e-6) { dx = Math.random() - 0.5; dy = Math.random() - 0.5; d = Math.hypot(dx, dy); }
            const push = (2 * R - d) / 2;
            a.x -= dx / d * push; a.y -= dy / d * push;
            b.x += dx / d * push; b.y += dy / d * push;
            moved = true;
          }
        }
      }
      pts.forEach(clampPt);
      if (!moved) break;
    }
    for (const p of pts) { p.c.sx = p.c.x; p.c.sy = p.c.y; p.c.tx = p.x; p.c.ty = p.y; }

    // 걸쳐 있지만 중심이 밖인 동전: 가장 가까운 변 바깥으로 밀어낸다
    for (const c of coins) {
      if (isOnScreen(c)) continue;
      c.sx = c.x; c.sy = c.y; c.tx = c.x; c.ty = c.y;
      const left = viewX - c.x, right = c.x - (viewX + W), top = viewY - c.y, bottom = c.y - (viewY + H);
      if (left > 0 && left < R) c.tx = viewX - R - 2;
      if (right > 0 && right < R) c.tx = viewX + W + R + 2;
      if (top > 0 && top < R) c.ty = viewY - R - 2;
      if (bottom > 0 && bottom < R) c.ty = viewY + H + R + 2;
    }
    settle = { t: 0, dur: 1.0 };
  }

  function updateSettle(dt) {
    if (!settle) return;
    settle.t += dt;
    const k = Math.min(1, settle.t / settle.dur);
    const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;   // 스르르: 천천히 시작해서 천천히 멈춤
    for (const c of coins) {
      if (c.tx === undefined) continue;
      c.x = c.sx + (c.tx - c.sx) * e;
      c.y = c.sy + (c.ty - c.sy) * e;
    }
    if (k >= 1) {
      for (const c of coins) { delete c.sx; delete c.sy; delete c.tx; delete c.ty; }
      settle = null;
      showResult();
      updateHud();
    }
  }

  // 던진 동전은 미끄러지다가 화면 가장자리에서 튕긴다
  function updateFlyingCoins(dt) {
    const damp = Math.exp(-3.5 * dt);
    for (let i = coins.length - 1; i >= 0; i--) {
      const c = coins[i];
      if (!c.fly) continue;
      c.x += c.vx * dt; c.y += c.vy * dt;
      c.vx *= damp; c.vy *= damp;
      // 화면 가장자리에 맞으면 튕겨서 화면 안에 남는다
      if (c.x < viewX + R) { c.x = viewX + R; c.vx = Math.abs(c.vx) * 0.5; }
      else if (c.x > viewX + W - R) { c.x = viewX + W - R; c.vx = -Math.abs(c.vx) * 0.5; }
      if (c.y < viewY + R) { c.y = viewY + R; c.vy = Math.abs(c.vy) * 0.5; }
      else if (c.y > viewY + H - R) { c.y = viewY + H - R; c.vy = -Math.abs(c.vy) * 0.5; }
      keepOutOfMenu(c, true);
      if (Math.hypot(c.vx, c.vy) < minDim * 0.15) {
        c.fly = false; c.vx = 0; c.vy = 0;
      }
    }
  }

  // ───────────────────────── 안내 문구 ─────────────────────────
  let hudCache = '';
  function setHud(top, big, msg, bottom) {
    const key = top + '|' + big + '|' + msg + '|' + bottom;
    if (key === hudCache) return;
    hudCache = key;
    elTop.textContent = top;
    elBig.textContent = big;
    elMsg.textContent = msg;
    elBottom.textContent = bottom;
  }

  function updateHud() {
    const dev = devMode ? devText() : '';
    menuBtn.hidden = !(state === 'ready' || state === 'stopped' || state === 'play');
    document.getElementById('endBar').hidden = !(state === 'stopped' && !settle && mode !== 3);
    nextBtn.hidden = !(nextStage && state === 'stopped' && (mode === 4 || mode === 6));
    if (!nextBtn.hidden) nextBtn.textContent = tr(`다음 단계 ▶ ${(mode === 4 ? settings.memStage : settings.hideStage) + 1}단계`, `Next ▶ Stage ${(mode === 4 ? settings.memStage : settings.hideStage) + 1}`);
    modeTag.textContent = state === 'title' ? '' : modeLabel();
    if (mode === 7 && (state === 'play' || state === 'stopped')) {
      setHud(dev, '', '', state === 'play' && lotto ? tr(`뒤집힌 동전을 눌러 번호를 뽑으세요 · ${lotto.picked.length}/${LOTTO_PICK} · 흔들면 섞여요`, `Tap a face-down coin to draw a number · ${lotto.picked.length}/${LOTTO_PICK} · shake to mix`) : '');
    } else if (isNewMode() && (state === 'ready' || state === 'play')) {
      newModeHud(dev);
    } else if (state === 'title' || state === 'dropping') {
      setHud(dev, '', '', '');
    } else if (state === 'ready') {
      setHud(dev, '', tr('터치하면 시작', 'Tap to start'), tr('동전을 끌어서 옮길 수도 있어요', 'You can drag coins around'));
    } else if (state === 'countdown') {
      setHud(dev, String(Math.max(1, Math.ceil(countdownLeft))), '', '');
    } else if (state === 'shaking') {
      setHud(dev, '', shakenOnce || (mode === 1 && toss && toss.phase !== 'wait') ? '' : mode === 1 ? tr('클릭하면 동전을 던져요', 'Click to toss the coin') : mode === 4 ? tr('휴대폰을 클릭하거나 흔드세요', 'Tap the phone or shake it') : input.hint,
        mode === 1 && !shakenOnce && !(toss && toss.phase !== 'wait') ? tr(`앞쪽 코인이 나오면 ${tossPair().a} · 뒤쪽 코인이 나오면 ${tossPair().b}`, `Front coin = ${tossPair().a} · Back coin = ${tossPair().b}`) : '');
    } else if (state === 'stopped') {
      const pickMsg = !tarotPicking() ? '' : reveal && reveal.opened ? ''
        : reveal ? tr('가운데 동전을 누르면 깨지면서 카드가 나와요 · 다른 동전을 눌러 바꿀 수 있어요', 'Tap the center coin to break it open · or tap another coin to switch') : tr('동전을 끌어 옮기거나, 흔들어서 섞을 수 있어요', 'Drag coins, or shake to mix them');
      // 타로: 고르기 시작할 때 가운데에 잠깐 안내를 띄웠다가 지움
      const tipOn = tarotPicking() && !reveal && tarot.tipUntil && performance.now() / 1000 < tarot.tipUntil;
      const tip = !tipOn ? '' : tarot.need > 1 ? tr(`${spreadPos()}의 운세 동전을 선택하세요 (${tarot.at + 1}/3)`, `Choose a coin for your ${spreadPos().toLowerCase()} (${tarot.at + 1}/3)`)
        : tr('운세 동전을 선택하세요', 'Choose your fortune coin');
      setHud(dev, '', mode === 3 ? tip : '', isNewMode() || mode === 1 ? '' : mode === 3 ? pickMsg : mode === 2 ? tr('동전을 옆으로 밀어 확인할 수 있어요', 'Push coins aside to check') : tr('동전을 옆으로 밀어 숫자를 확인하세요', 'Push coins aside to see the number'));
    }
  }

  function devText() {
    const lines = [
      `[개발 v137] ${state} · ${input.name}${input.fallback ? '(길게 누르기)' : ''}`,
      `화면 ${W}×${H} · 상자 ${BW}×${BH} · R ${R.toFixed(1)}`,
      `가속 ${lastAccel.x.toFixed(1)}, ${lastAccel.y.toFixed(1)} m/s²`,
      `정지까지 ${shakenOnce && state === 'shaking' ? Math.max(0, P.idle - idleTime).toFixed(1) : '-'}초 · 화면 안 ${coins.filter(isOnScreen).length}개`,
    ];
    coins.forEach((c, i) => lines.push(`#${i} (${Math.round(c.x - viewX)}, ${Math.round(c.y - viewY)})`));
    return lines.join('\n');
  }

  // ───────────────────────── 렌더링 ─────────────────────────
  function phoneOffset() {
    const v = input.visual;
    if (!frameMode || !v) return { ox: 0, oy: 0, tilt: 0 };
    const k = phonePxPerM * PHONE_VISUAL;
    const tilt = Math.max(-0.12, Math.min(0.12, v.vel.x * 0.25 + v.pos.x * 1.2));
    return { ox: v.pos.x * k, oy: v.pos.y * k, tilt };
  }

  // 모드 1 (PC): 흔드는 동안 휴대폰을 뒤집어 화면을 못 보게 하던 기능. 휴대폰과 똑같이 보이도록 우선 끔
  let phoneFlip = 0, lastRenderT = 0;
  const FLIP_TIME = 0.5;
  const PHONE_FLIP_ON = false;
  const wantPhoneFlip = () => PHONE_FLIP_ON && frameMode && mode === 1 && (state === 'countdown' || state === 'shaking');

  function render() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const nowT = performance.now() / 1000;
    const rdt = Math.min(0.1, lastRenderT ? nowT - lastRenderT : 0);
    lastRenderT = nowT;
    const flipTarget = wantPhoneFlip() ? 1 : 0;
    if (phoneFlip !== flipTarget) {
      const step = rdt / FLIP_TIME;
      phoneFlip = flipTarget > phoneFlip ? Math.min(1, phoneFlip + step) : Math.max(0, phoneFlip - step);
    }
    if (!frameMode) {
      drawGame();
      return;
    }

    // 책상 배경
    const g = ctx.createRadialGradient(winW / 2, winH * 0.45, 0, winW / 2, winH * 0.45, Math.hypot(winW, winH) * 0.6);
    g.addColorStop(0, '#3a3f4b');
    g.addColorStop(1, '#16181d');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, winW, winH);

    const { ox, oy, tilt } = phoneOffset();
    const pcx = bodyRect.x + bodyRect.w / 2, pcy = bodyRect.y + bodyRect.h / 2;

    ctx.save();
    ctx.translate(pcx + ox, pcy + oy);
    ctx.rotate(tilt);
    const flipSx = Math.max(0.02, Math.abs(Math.cos(Math.PI * phoneFlip)));
    ctx.scale(flipSx, 1);
    ctx.translate(-pcx, -pcy);
    if (phoneFlip >= 0.5) {
      drawPhoneBack();
      ctx.restore();
      hud.style.transform = `translate(${ox}px, ${oy}px) rotate(${tilt}rad) scaleX(${flipSx})`;
      hud.style.opacity = '0';
      return;
    }
    hud.style.opacity = '';
    drawPhoneBody();

    ctx.save();
    roundRectPath(ctx, screenRect.x, screenRect.y, screenRect.w, screenRect.h, screenRect.r);
    ctx.clip();
    ctx.translate(screenRect.x, screenRect.y);
    drawGame();
    // 카메라 구멍
    const iw = W * 0.28, ih = W * 0.075;
    ctx.fillStyle = '#000';
    roundRectPath(ctx, (W - iw) / 2, W * 0.03, iw, ih, ih / 2);
    ctx.fill();
    ctx.restore();

    // 화면 유리 반사
    ctx.save();
    roundRectPath(ctx, screenRect.x, screenRect.y, screenRect.w, screenRect.h, screenRect.r);
    ctx.clip();
    const gl = ctx.createLinearGradient(screenRect.x, screenRect.y, screenRect.x + screenRect.w, screenRect.y + screenRect.h * 0.6);
    gl.addColorStop(0, 'rgba(255,255,255,0.07)');
    gl.addColorStop(0.5, 'rgba(255,255,255,0)');
    ctx.fillStyle = gl;
    ctx.fillRect(screenRect.x, screenRect.y, screenRect.w, screenRect.h);
    ctx.restore();

    ctx.restore();

    hud.style.transform = `translate(${ox}px, ${oy}px) rotate(${tilt}rad)` + (phoneFlip > 0 ? ` scaleX(${flipSx})` : '');
  }

  // 휴대폰 뒷면: 카메라, 로고, 그리고 타이머 숫자
  function drawPhoneBack() {
    const b = bodyRect;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 18;
    roundRectPath(ctx, b.x, b.y, b.w, b.h, b.r);
    const bg = ctx.createLinearGradient(b.x, b.y, b.x + b.w, b.y + b.h);
    bg.addColorStop(0, '#4a4f5c'); bg.addColorStop(0.5, '#2c2f37'); bg.addColorStop(1, '#3d414c');
    ctx.fillStyle = bg; ctx.fill();
    ctx.restore();
    roundRectPath(ctx, b.x, b.y, b.w, b.h, b.r);
    ctx.lineWidth = Math.max(2, b.w * 0.012); ctx.strokeStyle = '#6b6f7a'; ctx.stroke();
    // 카메라 모듈 (뒤에서 보면 왼쪽 위)
    const m = b.w * 0.07, cw = b.w * 0.36;
    ctx.fillStyle = 'rgba(20,21,25,0.85)';
    roundRectPath(ctx, b.x + m, b.y + m, cw, cw, cw * 0.25); ctx.fill();
    for (const [lx, ly] of [[0.3, 0.3], [0.3, 0.72], [0.72, 0.5]]) {
      const x = b.x + m + cw * lx, y = b.y + m + cw * ly, r = cw * 0.15;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = '#0b0c0f'; ctx.fill();
      ctx.lineWidth = r * 0.25; ctx.strokeStyle = '#5a5e68'; ctx.stroke();
      ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.2, 0, Math.PI * 2); ctx.fillStyle = 'rgba(140,170,255,0.5)'; ctx.fill();
    }
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (state === 'countdown') {
      // 타이머 숫자는 뒷면에서도 보이게
      ctx.save();
      ctx.shadowColor = 'rgba(255,200,90,0.8)'; ctx.shadowBlur = b.w * 0.08;
      ctx.fillStyle = '#ffe2a0';
      ctx.font = `800 ${b.w * 0.45}px system-ui, -apple-system, "Malgun Gothic", sans-serif`;
      ctx.fillText(String(Math.max(1, Math.ceil(countdownLeft))), cx, cy);
      ctx.restore();
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.font = `900 ${b.w * 0.22}px "Arial Black", "Segoe UI", sans-serif`;
      ctx.fillText('$', cx, cy);
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.font = `700 ${Math.max(12, b.w * 0.06)}px system-ui, -apple-system, "Malgun Gothic", sans-serif`;
      ctx.fillText(tr('흔드는 중…', 'Shaking…'), cx, cy + b.w * 0.25);
    }
  }

  function drawPhoneBody() {
    const b = bodyRect;
    // 그림자
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 40;
    ctx.shadowOffsetY = 18;
    roundRectPath(ctx, b.x, b.y, b.w, b.h, b.r);
    ctx.fillStyle = '#1a1b1f';
    ctx.fill();
    ctx.restore();
    // 옆 버튼
    ctx.fillStyle = '#2b2d33';
    const bw = Math.max(3, b.w * 0.018);
    roundRectPath(ctx, b.x - bw, b.y + b.h * 0.18, bw + 2, b.h * 0.06, 2); ctx.fill();
    roundRectPath(ctx, b.x - bw, b.y + b.h * 0.27, bw + 2, b.h * 0.1, 2); ctx.fill();
    roundRectPath(ctx, b.x + b.w - 2, b.y + b.h * 0.24, bw + 2, b.h * 0.12, 2); ctx.fill();
    // 몸체 테두리
    const eg = ctx.createLinearGradient(b.x, b.y, b.x + b.w, b.y + b.h);
    eg.addColorStop(0, '#6b6f7a');
    eg.addColorStop(0.5, '#2a2c32');
    eg.addColorStop(1, '#5a5e68');
    roundRectPath(ctx, b.x, b.y, b.w, b.h, b.r);
    ctx.lineWidth = Math.max(2, b.w * 0.012);
    ctx.strokeStyle = eg;
    ctx.stroke();
    roundRectPath(ctx, b.x + 3, b.y + 3, b.w - 6, b.h - 6, b.r - 3);
    ctx.fillStyle = '#050506';
    ctx.fill();
  }

  function roundRectPath(g, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }

  // 게임 화면 그리기 (좌표: 게임 화면 왼쪽 위가 0,0)
  function drawGame() {
    // 동전이 깨지는 순간 화면이 흔들림
    const quake = reveal && reveal.opened && reveal.ot < 0.35 ? R * 0.3 * (1 - reveal.ot / 0.35) : 0;
    ctx.save();
    if (quake) ctx.translate((Math.random() - 0.5) * 2 * quake, (Math.random() - 0.5) * 2 * quake);
    drawBgLayer();

    if (state === 'stopped' && mode !== 7) drawFloorCount();
    drawNewModeUnder();
    if (mode === 7 && lotto && state !== 'title') drawLotto();
    if (mode === 1 && toss && state !== 'title') drawToss();   // 처음 화면 뒤에는 그리지 않음

    const half = coinSprite.half;
    const held = coinDrag ? coinDrag.coin : null;
    let list = drop ? coins.slice().sort((a, b) => (a.z || 0) - (b.z || 0)) : coins;
    for (const c of list) {
      if (c === held) continue;
      if (reveal && c === keyCoin) continue;
      const sx = c.x - viewX, sy = c.y - viewY;
      if (sx < -half || sy < -half || sx > W + half || sy > H + half) continue;
      if (c.z !== undefined) {
        if (drop && drop.t < c.delay) continue;   // 아직 손에 있음
        const z = Math.max(0, c.z);
        const k = z / (R * 10);
        // 그림자: 높을수록 멀리, 옅게
        if (z > 0.5) {
          ctx.save();
          ctx.globalAlpha = 0.4 * (1 - Math.min(0.75, k));
          ctx.fillStyle = '#000';
          ctx.beginPath();
          ctx.ellipse(sx + z * 0.25, sy + z * 0.45, R * (1 + k * 0.2), R * (1 + k * 0.2), 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        const sc = 1 + k * 0.9;
        ctx.save();
        ctx.globalAlpha = 1 - Math.min(0.45, k * 0.5);
        drawCoinSprite(spriteOf(c), sx, sy - z * 0.2, half * sc, c.ang || 0);
        ctx.restore();
        continue;
      }
      if (isNewMode() && drawNewModeCoin(c, sx, sy, half)) continue;
      drawCoinSprite(spriteOf(c), sx, sy, half, c.down ? 0 : c.ang || 0);   // 뒷면 물음표는 늘 바로 서게
    }
    // 집어 든 동전은 맨 위에 조금 크게
    if (held) {
      const s = half * 1.12;
      drawCoinSprite(spriteOf(held), held.x - viewX, held.y - viewY - R * 0.08, s, held.ang || 0);
    }

    if (reveal && keyCoin) {
      const kx = keyCoin.x - viewX, ky = keyCoin.y - viewY;
      const half = spriteOf(keyCoin).half;
      const grow = 1 + 0.35 * Math.min(1, reveal.t / REV.move);
      // 주변을 어둡게
      const dim = Math.min(1, reveal.t / REV.move);
      ctx.fillStyle = `rgba(5,5,20,${0.45 * dim + (reveal.opened ? 0.15 * Math.min(1, reveal.ot / 0.3) : 0)})`;
      ctx.fillRect(0, 0, W, H);
      if (!reveal.opened) {
        // 가운데에서 깜빡이며 빛남 (누르기를 기다림)
        const blink = reveal.t < REV.move ? 0 : 0.5 + 0.5 * Math.sin((reveal.t - REV.move) * 7);
        ctx.save();
        ctx.translate(kx, ky);
        ctx.shadowColor = '#ffd36e';
        ctx.shadowBlur = R * (0.4 + 1.4 * blink);
        ctx.scale(grow, grow);
        drawCoinSprite(spriteOf(keyCoin), 0, 0, half, keyCoin.ang || 0);
        ctx.restore();
        if (blink > 0) {
          ctx.save(); ctx.globalAlpha = 0.35 * blink; ctx.fillStyle = '#fff3c4';
          ctx.beginPath(); ctx.arc(kx, ky, R * grow, 0, Math.PI * 2); ctx.fill(); ctx.restore();
        }
      } else {
        const ot = reveal.ot, g = grow;
        // 카드: 폭발 한가운데에서 펼쳐지며 화면을 채움
        const k = Math.min(1, Math.max(0, (ot - REV.cardAt) / REV.cardIn));
        if (k > 0) {
          const e = 1 - Math.pow(1 - k, 3);
          const m = minDim * 0.03;
          const w = R * 2.7 + (W - m * 2 - R * 2.7) * e;
          const h = R * 2.7 * 1.62 + (H - m * 2 - R * 2.7 * 1.62) * e;
          const cx = kx + (W / 2 - kx) * e, cy = ky + (H / 2 - ky) * e;
          ctx.save();
          ctx.globalAlpha = Math.min(1, k * 2);
          ctx.translate(cx, cy); ctx.scale(0.3 + 0.7 * e, 0.3 + 0.7 * e); ctx.translate(-cx, -cy);
          drawTarotCard(cx, cy, w, keyCoin.card, h, keyCoin.reversed);
          ctx.restore();
        }
        // 충격파 고리 두 겹
        for (const [delay, maxR] of [[0, 7], [0.08, 4.5]]) {
          const q = (ot - delay) / 0.45;
          if (q > 0 && q < 1) {
            ctx.save();
            ctx.globalAlpha = (1 - q) * 0.9;
            ctx.strokeStyle = '#ffe9a8';
            ctx.lineWidth = R * 0.35 * (1 - q) + 1;
            ctx.shadowColor = '#ffb020'; ctx.shadowBlur = R * 0.8;
            ctx.beginPath(); ctx.arc(kx, ky, R * g * (1 + (maxR - 1) * (1 - Math.pow(1 - q, 2))), 0, Math.PI * 2); ctx.stroke();
            ctx.restore();
          }
        }
        // 큰 번쩍임
        if (ot < 0.3) {
          const q = ot / 0.3, rr = R * g * (1.2 + q * 4);
          const fg = ctx.createRadialGradient(kx, ky, 0, kx, ky, rr);
          fg.addColorStop(0, `rgba(255,255,240,${1 - q})`);
          fg.addColorStop(0.35, `rgba(255,215,120,${0.85 * (1 - q)})`);
          fg.addColorStop(1, 'rgba(255,140,0,0)');
          ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(kx, ky, rr, 0, Math.PI * 2); ctx.fill();
        }
        // 불티: 사방으로 튀는 금빛 줄기와 별
        for (const p of reveal.bits) {
          if (ot > p.life) continue;
          const q = ot / p.life, d = (1 - Math.exp(-3 * ot)) / 3;
          const x = kx + p.vx * d, y = ky + p.vy * d + R * 4 * ot * ot;
          ctx.save();
          ctx.globalAlpha = 1 - q;
          if (p.star) {
            ctx.fillStyle = '#fff3b0'; ctx.translate(x, y); ctx.rotate(ot * 8);
            const sr = R * 0.18 * (1 - q * 0.5);
            ctx.beginPath();
            for (let j = 0; j < 8; j++) { const rr = j % 2 ? sr * 0.4 : sr, aa = (j * Math.PI) / 4; j ? ctx.lineTo(Math.cos(aa) * rr, Math.sin(aa) * rr) : ctx.moveTo(rr, 0); }
            ctx.closePath(); ctx.fill();
          } else {
            const vk = Math.exp(-3 * ot);
            ctx.strokeStyle = `hsl(${p.hue}, 100%, ${60 + 35 * (1 - q)}%)`;
            ctx.lineWidth = Math.max(1.5, R * 0.08); ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - p.vx * 0.05 * vk, y - p.vy * 0.05 * vk); ctx.stroke();
          }
          ctx.restore();
        }
        // 조각: 크기가 제각각인 조각이 빙글빙글 돌며 사방으로 날아감
        for (const sh of reveal.shards) {
          if (ot > sh.life) continue;
          const q = ot / sh.life, d = (1 - Math.exp(-2.5 * ot)) / 2.5;
          ctx.save();
          ctx.globalAlpha = 1 - q * q;
          ctx.translate(kx + sh.vx * d, ky + sh.vy * d + R * 9 * ot * ot);
          ctx.rotate(sh.w * d);
          ctx.scale(g * (1 + q * 0.3), g * (1 + q * 0.3));
          ctx.beginPath();
          ctx.arc(0, 0, R * sh.r1, sh.a0, sh.a1);
          if (sh.r0 > 0) ctx.arc(0, 0, R * sh.r0, sh.a1, sh.a0, true); else ctx.lineTo(0, 0);
          ctx.closePath(); ctx.clip();
          drawCoinSprite(spriteOf(keyCoin), 0, 0, half, keyCoin.ang || 0);
          ctx.restore();
        }
      }
      // 3장 보기: 지금 고르는 동전 아래에 반짝이는 큰 글씨 (과거의 운 / 현재의 운 / 미래의 운)
      if (!reveal.opened && tarot && tarot.need > 1) drawPickLabel(kx, ky + R * grow * 1.75, Math.min(1, reveal.t / REV.move));
    }
    drawNewModeOver();
    drawSparks();
    ctx.restore();
    if (devMode) renderDev();
  }

  // 고르는 중인 카드 자리 글씨: 금빛 그라데이션, 빛이 흐르듯 반짝이고 작은 별이 튄다
  function drawPickLabel(x, y, a) {
    const text = tr(`${spreadPos()}의 운`, `Your ${spreadPos()}`);
    const t = performance.now() / 1000;
    const fs = Math.min(R * 0.95, W * 0.11);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.font = `900 ${fs}px system-ui, -apple-system, "Malgun Gothic", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const tw = ctx.measureText(text).width;
    const grad = ctx.createLinearGradient(x - tw / 2, 0, x + tw / 2, 0);
    const sh = ((t * 0.6) % 1.6) - 0.3;   // 빛줄기 위치
    grad.addColorStop(0, '#f7c64a');
    grad.addColorStop(Math.min(1, Math.max(0, sh - 0.12)), '#f7c64a');
    grad.addColorStop(Math.min(1, Math.max(0, sh)), '#fffbe6');
    grad.addColorStop(Math.min(1, Math.max(0, sh + 0.12)), '#f7c64a');
    grad.addColorStop(1, '#e8a21c');
    ctx.shadowColor = '#ffb020';
    ctx.shadowBlur = fs * (0.35 + 0.25 * Math.sin(t * 5));
    ctx.lineWidth = Math.max(2, fs * 0.12); ctx.strokeStyle = 'rgba(60,25,0,0.85)';
    ctx.strokeText(text, x, y);
    ctx.fillStyle = grad;
    ctx.fillText(text, x, y);
    ctx.shadowBlur = 0;
    // 글씨 둘레에 반짝이는 작은 별
    for (let i = 0; i < 5; i++) {
      const ph = (t * 1.3 + i * 0.37) % 1;
      const sx = x - tw / 2 - fs * 0.3 + ((i * 0.618) % 1) * (tw + fs * 0.6), sy = y + (i % 2 ? -1 : 1) * fs * 0.55;
      const sr = fs * 0.16 * Math.sin(ph * Math.PI);
      ctx.fillStyle = '#fffbe0';
      ctx.beginPath();
      for (let j = 0; j < 8; j++) { const rr = j % 2 ? sr * 0.3 : sr, aa = (j * Math.PI) / 4; j ? ctx.lineTo(sx + Math.cos(aa) * rr, sy + Math.sin(aa) * rr) : ctx.moveTo(sx + rr, sy); }
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  // 바닥에 새겨진 숫자: 끝난 뒤에만 나타나고, 동전 밑에 깔려 있다
  // ───────────────────────── 모드 ─────────────────────────
  // 화면 번호와 내부 번호: 모드 1 타로 운세(3), 모드 2 동전 던지기(1), 모드 3 잔돈 맞추기(0), 모드 4 동전 대결(2)
  let mode = 0;
  const resultEl = document.getElementById('result');
  const modeTag = document.getElementById('modeTag');

  // 운세 모드는 타로 78장을 모두 쓴다
  const coinTotal = () => (mode === 4 ? settings.memPairs * 2 : mode === 6 ? HIDE_N : mode === 3 ? TAROT78.length : mode === 2 ? players().length * ZODIAC_PER[players().length] : settings.coins);
  // 동전 대결에 나온 동물들 (2~12개)
  // 결승전: 공동 우승한 동물만으로 다시 하는 판 (null이면 처음 고른 동물 전체)
  let finalists = null;
  const players = () => finalists || settings.zodiac;

  function modeLabel() {
    if (mode === 7) return tr('코인의 로또 선택', 'Coin Lotto Pick');
    if (mode === 1) return tr('동전 던지기', 'Coin Toss');
    if (mode === 2) return finalists ? tr(`코인의 선택 · 결승전 (${finalists.length}인)`, `Coin Choice · Final (${finalists.length})`) : tr(`코인의 선택 (${players().length}인용)`, `Coin Choice (${players().length} players)`);
    if (mode === 4) return tr(`짝 맞추기 게임 · ${settings.memStage}단계 ${settings.memPairs}짝 · ${settings.memPlayers}인`, `Memory Game · Stage ${settings.memStage} (${settings.memPairs} pairs) · ${settings.memPlayers}P`);
    if (mode === 6) return tr(`숨은 코인 찾기 게임 · ${settings.hideStage}단계`, `Hidden Coin Game · Stage ${settings.hideStage}`);
    if (mode === 3) return settings.tarotSpread === 3 ? tr('타로 운세 · 3장 (과거·현재·미래)', 'Tarot · 3 cards (past·present·future)') : tr('타로 운세 · 1장', 'Tarot · 1 card');
    return tr('잔돈 맞추기 (3항 선택운)', 'Make Change (3-way pick)');
  }

  function clearResult() {
    resultFaces = false;
    resultEl.hidden = true;
    resultEl.className = '';
    fortuneEl.hidden = true;
    keyCoin = null;
    reveal = null;
    tarot = null; returning = [];
  }

  let finalPending = null;   // 공동 우승한 동물들 (결승전 버튼용)
  function showResult() {
    finalPending = null;
    resultFaces = true;   // 얼굴 코인: 이긴 얼굴 / 진 얼굴
    for (const c of coins) c.beh = null;
    if (mode === 3) { showFortune(); return; }
    if (isNewMode()) { startPlayPhase(); return; }
    let title, sub, tone;
    if (mode === 0) {
      // 잔돈 맞추기: 남은 동전 수 ÷ 3의 나머지 1 → 1번, 2 → 2번, 0(나누어떨어짐) → 3번
      const r = finalCount % 3;
      const win = r === 0 ? 3 : r;
      if (finalCount === 0) { title = 'DRAW'; tone = 'draw'; sub = tr('남은 동전 0개 · 다시 해요', 'No coins left · play again'); }
      else {
        title = `${win} WIN!`; tone = 'p' + win;
        sub = tr(`남은 동전 ${finalCount}개 · ${finalCount} ÷ 3 나머지 ${r}`, `${finalCount} coins left · ${finalCount} ÷ 3 remainder ${r}`);
      }
    } else if (mode === 1) {
      const front = toss && toss.result === 'front';
      const who = mySetCoin() === null ? nm(COIN_SKINS.find(c => c.key === skinKey())) : coinName(mySetCoin());
      const tp = tossPair();
      title = (front ? tp.a : tp.b) + '!';
      tone = front ? 'high' : 'low';
      const tc = pairCfg(curPairKey()), fId2 = tossFrontId(tc);
      const fName = (!tc.f || tc.f === 'default') ? who : fId2 === null ? who : coinLabel(fId2);
      sub = front ? tr(`${esc(fName)} 그림이 나왔어요`, `${esc(fName)} side up`) : tossBackIsStar(tc) ? tr('별이 나왔어요', 'Star side up') : tr(`${esc(coinLabel(tc.b))} 그림이 나왔어요`, `${esc(coinLabel(tc.b))} side up`);
    } else {
      // 동전 대결: 화면에 가장 많이 남은 동물이 승리. 동점이면 그중 화면 가운데에 가장 가까운 동전의 동물
      const vis = coins.filter(isOnScreen);
      const cnt = z => vis.filter(c => c.zod === z).length;
      const rank = players().map(z => ({ z, n: cnt(z) })).sort((a, b) => b.n - a.n);
      const list = rank.map(r => `${playerIcon(r.z)}${r.n}`).join(' · ');
      if (!vis.length) { title = 'DRAW'; tone = 'draw'; sub = tr('남은 동전 0개 · 다시 해요', 'No coins left · play again'); }
      else {
        // 가장 많이 남은 동물이 둘 이상이면 공동 우승
        const top = rank.filter(r => r.n === rank[0].n).map(r => r.z);
        tone = 'win';
        if (top.length > 1) {
          title = `<i class="zrow">${top.map(playerIcon).join('')}</i>${tr('공동 우승!', 'TIE!')}`;
          tone = top.length > 4 ? 'win long tie boxed' : 'win tie boxed';   // 공동 우승: 크게, 어두운 바탕 위에
          sub = list + `<small>${top.map(playerName).join(', ')} · ${tr(`${rank[0].n}개로 같아요`, `tied at ${rank[0].n}`)}</small>`;
          finalPending = top;
        } else {
          title = `${playerIcon(top[0])} ${playerName(top[0])} WIN!`;
          sub = list;
        }
      }
    }
    resultEl.innerHTML = `<b>${title}</b><span>${sub}</span>` +
      (finalPending ? `<button type="button" class="btn primary final-btn" data-end="final">${tr('결승전 하기', 'Play the final')} · ${finalPending.length}${tr('인', '')}</button>` : '');
    resultEl.className = 'show ' + tone;
    resultEl.hidden = false;
    jingle(tone);
  }

  // ───────────────────────── 새 게임: 짝 맞추기(4) · 숨은 코인 찾기(6) ─────────────────────────
  // 세 게임 모두 12지신과 얼굴 코인을 섞어 쓴다. 상자는 화면 크기 그대로라 동전이 화면 밖으로 나가지 않는다.
  // 새 게임에 쓰는 코인: 세트 코인 전부 (기본 코인은 쓰지 않음). 세트가 늘면 저절로 늘어남
  const allCoinIds = () => COIN_SKINS.filter(c => (settings.rounds || 0) >= c.unlock).map(c => 'skin:' + c.key).concat(battleSets().flatMap(b => b.items()));   // 클래식 코인 전부 (← 파랑 · → 주황: 돌아가도 색으로 구분) + 인물 코인 + 내가 만든 선택세트의 코인
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const fmtTime = s => { s = Math.max(0, s); const m = Math.floor(s / 60), r = s - m * 60; return m ? `${m}:${r < 10 ? '0' : ''}${r.toFixed(1)}` : r.toFixed(1) + tr('초', 's'); };
  const pName = i => tr(`${i + 1}번`, `P${i + 1}`);
  if (!settings.best || typeof settings.best !== 'object') settings.best = {};
  // 짝 맞추기 단계: 1단계 6짝, 2단계 8짝 … 20단계 44짝 (짝 수 = 4 + 2 × 단계). 코인 종류가 모자라면 그만큼까지만
  const MEM_STAGE_MAX = 20;
  const memPairsOf = st => 4 + 2 * st;
  // 쓸 수 있는 코인(인물 코인 + 내가 만든 선택세트 코인)의 종류 수만큼만 단계를 열어 준다. 1단계가 6짝이라 6종 미만이면 0 (잠김)
  const memMaxStage = () => Math.max(0, Math.min(MEM_STAGE_MAX, Math.floor((allCoinIds().length - 4) / 2)));
  const hideMaxStage = () => Math.max(0, Math.min(HIDE_MAX_STAGE, allCoinIds().length - 1));   // 찾을 코인 수 + 섞일 다른 코인 1종 이상
  function setMemStage(st) {
    settings.memStage = Math.min(MEM_STAGE_MAX, Math.max(1, Math.round(st) || 1));   // 코인이 모자란 단계도 보이기는 함 (잠김)
    settings.memPairs = memPairsOf(settings.memStage);
  }
  settings.memPlayers = Math.min(4, Math.max(1, Number(settings.memPlayers) || 1));
  const HIDE_MAX_STAGE = 5;
  settings.hideStage = Math.min(HIDE_MAX_STAGE, Math.max(1, Number(settings.hideStage) || 1));
  const hideCount = () => settings.hideStage;   // 단계 = 찾을 코인 수
  setMemStage(settings.memStage || (settings.memPairs ? (settings.memPairs - 4) / 2 : 1));
  const HIDE_N = 54, HIDE_LIMIT = 60;
  const HIDE_INTRO = 1.6, HIDE_SHRINK = 0.5;   // 숨은 코인: 찾을 코인을 크게 보여 주는 시간, 왼쪽 위로 줄어드는 시간(초)
  const isNewMode = () => mode === 4 || mode === 6;   // 짝 맞추기 · 숨은 코인 찾기 (모드 7 로또 선택은 따로)
  let mem = null;    // 짝 맞추기 { pairs, n, turn, scores, open, tries, t0, phase, peekT, wait, matched }
  let hid = null;    // 숨은 코인 찾기 { target, coin, t0, phase, found, endT }

  // 뒷면 동전 (짝 맞추기)
  const backSprite = () => tarotSprites.memBack || (tarotSprites.memBack = makeCoinSprite(R, dpr, 'starBack'));
  // 떨어뜨리기 전 준비: 어떤 동전을 몇 개 쓸지
  function newModeKinds() {
    if (mode === 4) {
      const ids = shuffle(allCoinIds()).slice(0, settings.memPairs);
      return shuffle(ids.concat(ids));
    }
    if (mode === 6) {
      // 단계만큼 서로 다른 코인을 찾을 코인으로 (나머지 동전에는 그 코인이 섞이지 않음)
      const targets = shuffle(allCoinIds()).slice(0, hideCount());
      const others = allCoinIds().filter(id => !targets.includes(id));
      const list = [];
      for (let i = 0; list.length < HIDE_N - targets.length; i++) list.push(others[i % others.length]);
      hid = { targets, coins: [], phase: 'ready', stage: settings.hideStage };
      return targets.concat(shuffle(list));
    }
    return [];
  }
  // 떨어뜨리기가 끝나 '시작 전'이 되었을 때
  function newModeReady() {
    if (mode === 4) mem = { pairs: settings.memPairs, n: settings.memPlayers, turn: 0, scores: Array(settings.memPlayers).fill(0), open: [], tries: 0, phase: 'peek', peekT: 3, wait: 0, matched: 0 };
    if (mode === 6 && hid) { hid.coins = coins.filter(c => c.target); hid.found = []; hid.phase = 'ready'; }
  }
  const canStartRound = () => !(mode === 4 && mem && (mem.phase === 'peek' || coins.some(c => c.flip)));
  // 짝 맞추기: 동전 뒤집기 (0.3초 동안 옆으로 돌며 앞뒤가 바뀜)
  function flipCoin(c, toDown) {
    c.flip = { t: 0, toDown, from: !!c.down };
    playClink(0.35, false);
  }
  function updateNewModeReady(dt) {
    if (mode === 4 && mem && mem.phase === 'peek') {
      mem.peekT -= dt;
      if (mem.peekT <= 0) { mem.phase = 'mix'; for (const c of coins) flipCoin(c, true); }
      updateHud();
    } else if (mode === 4 && mem && mem.phase === 'mix' && !coins.some(c => c.flip)) {
      startRound();   // 다 뒤집히면 바로 흔들기
      return;
    }
    if (mode === 6 && hid && hid.phase === 'ready' && hid.showT !== undefined) {
      hid.showT -= dt;
      if (hid.showT <= 0) { delete hid.showT; startRound(); return; }
      updateHud();
    }
    updateFlipAnims(dt);
  }
  function updateFlipAnims(dt) {
    for (let i = coins.length - 1; i >= 0; i--) {
      const c = coins[i];
      if (c.flip) { c.flip.t += dt; if (c.flip.t >= 0.3) { c.down = c.flip.toDown; c.flip = null; } }
      if (c.gone !== undefined) { c.gone += dt; if (c.gone >= 0.55) coins.splice(i, 1); }
    }
  }
  // 숨은 코인 찾기: 멈춘 뒤 위층 동전 두 개가 찾을 코인 위로 미끄러져 와서 덮는다
  function buryTarget() {
    if (!hid || !hid.coins) return;
    const used = new Set();
    for (const t of hid.coins) {
    const tx = t.tx !== undefined ? t.tx : t.x, ty = t.ty !== undefined ? t.ty : t.y;
    for (const layer of [1, 2]) {
      const near = coins.filter(c => c.layer === layer && !used.has(c)).sort((a, b) => Math.hypot(a.x - tx, a.y - ty) - Math.hypot(b.x - tx, b.y - ty))[0];
      if (!near) continue;
      used.add(near);
      const a = Math.random() * Math.PI * 2, d = R * (0.15 + Math.random() * 0.3);
      near.sx = near.x; near.sy = near.y;
      near.tx = Math.min(Math.max(tx + Math.cos(a) * d, viewX + R), viewX + W - R);
      near.ty = Math.min(Math.max(ty + Math.sin(a) * d, viewY + R), viewY + H - R);
      const q = { x: near.tx, y: near.ty }; keepOutOfMenu(q, false); near.tx = q.x; near.ty = q.y;
    }
    }
  }
  // 흔들기가 끝나고 동전이 자리를 잡은 뒤: 게임 진행 단계로
  function startPlayPhase() {
    state = 'play';
    const now = performance.now() / 1000;
    if (mode === 4) { mem.phase = 'play'; mem.t0 = now; }
    if (mode === 6) { hid.phase = 'intro'; hid.introT0 = now; }   // 찾을 코인을 가운데 크게 보여 준 뒤 왼쪽 위로 줄이고 시작
    updateHud();
  }

  // 게임 끝: 결과를 보여 주고 '다시 시작하기 / 처음 화면' 버튼을 띄운다
  // 단계 게임(짝 맞추기·숨은 코인)을 깨면 오른쪽 위에 '다음 단계' 버튼
  let nextStage = false;
  const nextBtn = document.getElementById('nextBtn');
  nextBtn.addEventListener('pointerdown', e => e.stopPropagation());
  nextBtn.addEventListener('click', e => {
    e.stopPropagation();
    if (!nextStage) return;
    if (mode === 6) settings.hideStage = Math.min(Math.max(1, hideMaxStage()), settings.hideStage + 1);
    if (mode === 4) setMemStage(settings.memStage + 1);
    saveSettings();
    startDrop();
  });
  function endNewMode(title, sub, tone, next) {
    nextStage = !!next;
    state = 'stopped';
    resultFaces = true;
    resultEl.innerHTML = `<b>${title}</b><span>${sub}</span>`;
    resultEl.className = 'show boxed ' + tone;
    resultEl.hidden = false;
    jingle(tone);
    updateHud();
  }

  // 짝 맞추기·숨은 코인 찾기 진행
  function updatePlay(dt) {
    updateFlipAnims(dt);
    updateFlyingCoins(dt);
    const now = performance.now() / 1000;
    if (mode === 6 && hid.phase === 'intro' && now - hid.introT0 >= HIDE_INTRO + HIDE_SHRINK) { hid.phase = 'search'; hid.t0 = now; updateHud(); }
    if (mode === 4 && mem.wait > 0) {
      mem.wait -= dt;
      if (mem.wait <= 0) {
        const [a, b] = mem.open;
        mem.open = [];
        if (a.zod === b.zod) {
          a.gone = 0; b.gone = 0; mem.matched++; mem.scores[mem.turn]++;
          spawnSparks(a.x, a.y, 0, -1, 0.7); spawnSparks(b.x, b.y, 0, -1, 0.7);
          [784, 1047].forEach((f, i) => setTimeout(() => beep(f, 0.12, 0.15), i * 90));
          if (mem.matched >= mem.pairs) setTimeout(finishMemory, 650);
        } else {
          flipCoin(a, true); flipCoin(b, true);
          mem.turn = (mem.turn + 1) % mem.n;
        }
      }
    }
    if (mode === 6 && hid.phase === 'search' && now - hid.t0 >= HIDE_LIMIT) {
      hid.phase = 'fail'; hid.endT = now;
      for (const c of hid.coins) if (!hid.found.includes(c)) { coins.splice(coins.indexOf(c), 1); coins.push(c); }   // 못 찾은 코인을 맨 위로
      const k = hid.coins.length;
      endNewMode(tr('시간 초과', 'Time up'), (k > 1 ? tr(`${k}개 중 ${hid.found.length}개 찾았어요 · `, `Found ${hid.found.length} of ${k} · `) : '') + tr('반짝이는 곳에 숨어 있었어요', 'It was hiding where it sparkles'), 'lose');
    }
    updateHud();
  }
  function finishMemory() {
    if (mode !== 4 || state !== 'play') return;
    const time = performance.now() / 1000 - mem.t0;
    let title, sub;
    if (mem.n === 1) {
      const key = 'mem' + mem.pairs, best = settings.best[key];
      const isBest = !best || mem.tries < best.tries || (mem.tries === best.tries && time < best.time);
      if (isBest) { settings.best[key] = { tries: mem.tries, time }; saveSettings(); }
      title = tr('완성!', 'Complete!');
      sub = tr(`뒤집은 횟수 ${mem.tries}번 · ${fmtTime(time)}`, `${mem.tries} tries · ${fmtTime(time)}`) +
        `<small>${isBest ? tr('🎉 최고 기록이에요!', '🎉 New best!') : tr(`최고 기록 ${best.tries}번 · ${fmtTime(best.time)}`, `Best ${best.tries} tries · ${fmtTime(best.time)}`)}</small>`;
    } else {
      const rows = mem.scores.map((s, i) => ({ s, i })).sort((a, b) => b.s - a.s);
      const top = rows.filter(r => r.s === rows[0].s);
      title = top.length > 1 ? tr(`${top.map(r => pName(r.i)).join(', ')} 공동 우승!`, `${top.map(r => pName(r.i)).join(', ')} TIE!`) : `${pName(top[0].i)} WIN!`;
      sub = rows.map(r => tr(`${pName(r.i)} ${r.s}짝`, `${pName(r.i)} ${r.s}`)).join(' · ');
    }
    endNewMode(title, sub, 'win', settings.memStage < memMaxStage());   // 다 맞히면 다음 단계로 갈 수 있음
  }
  // 누른 곳에서 맨 위에 있는 동전
  function topCoinAt(p, list = coins) {
    for (let i = list.length - 1; i >= 0; i--) {
      const c = list[i];
      if (c.gone === undefined && Math.hypot(c.x - p.x, c.y - p.y) <= R * 1.05) return c;
    }
    return null;
  }
  function playDown(e) {
    const p = toGame(e);
    if ((mode === 6 && hid.phase === 'search') || (mode === 4 && mem && mem.phase === 'play')) {
      // 숨은 코인: 동전을 밀어 치우기 / 짝 맞추기: 동전을 끌어 옮기기 (짧게 누르면 뒤집기)
      const c = topCoinAt(p);
      if (c) {
        coins.splice(coins.indexOf(c), 1); coins.push(c);
        c.fly = false; c.vx = 0; c.vy = 0;
        coinDrag = { coin: c, dx: c.x - p.x, dy: c.y - p.y, samples: [{ t: downTime, x: c.x, y: c.y }], tapped: c };
      }
    }
  }
  function playMove(e) {}
  function playUp(e, isTap, tapped) {
    if (!isTap) return;
    const p = toGame(e);
    if (mode === 4 && mem.phase === 'play' && mem.wait <= 0 && mem.open.length < 2) {
      const c = topCoinAt(p);
      if (!c || !c.down || c.flip) return;
      flipCoin(c, false);
      mem.open.push(c);
      if (mem.open.length === 2) { mem.tries++; mem.wait = 1.0; }
      updateHud();
    }
    if (mode === 6 && hid.phase === 'search' && tapped && hid.coins.includes(tapped) && !hid.found.includes(tapped)) {
      hid.found.push(tapped);
      spawnSparks(tapped.x, tapped.y, 0, -1, 1);
      coins.splice(coins.indexOf(tapped), 1); coins.push(tapped);   // 찾은 코인은 맨 위로 올려 고리로 표시
      if (hid.found.length < hid.coins.length) { [784, 1047].forEach((f, i) => setTimeout(() => beep(f, 0.12, 0.15), i * 90)); updateHud(); return; }
      hid.phase = 'found'; hid.endT = performance.now() / 1000;
      const time = hid.endT - hid.t0;
      const key = 'hide' + hid.stage, best = settings.best[key] || (hid.stage === 1 ? settings.best.hide : 0), isBest = !best || time < best;
      if (isBest) { settings.best[key] = time; saveSettings(); }
      const next = hid.stage < hideMaxStage();
      endNewMode(tr(hid.coins.length > 1 ? '다 찾았어요!' : '찾았어요!', hid.coins.length > 1 ? 'Found them all!' : 'Found it!'),
        tr(`${hid.stage}단계 · ${fmtTime(time)} 만에 찾았어요`, `Stage ${hid.stage} · found in ${fmtTime(time)}`) +
        `<small>${isBest ? tr('🎉 최고 기록이에요!', '🎉 New best!') : tr(`최고 기록 ${fmtTime(best)}`, `Best ${fmtTime(best)}`)}</small>`, 'win', next);
    }
  }

  // 안내 문구
  function newModeHud(dev) {
    if (state === 'ready') {
      if (mode === 4 && mem && mem.phase === 'peek') return setHud(dev, String(Math.max(1, Math.ceil(mem.peekT))), tr('동전을 기억하세요!', 'Remember the coins!'), '');
      if (mode === 6 && hid && hid.showT !== undefined) return setHud(dev, '', tr(`${Math.max(1, Math.ceil(hid.showT))}초 뒤에 흔들어 숨겨요`, `Shake to hide it in ${Math.max(1, Math.ceil(hid.showT))}s`), tr('흔들면 찾을 코인이 다른 동전 밑으로 숨어요', 'Shaking hides the coin under the others'));
      return setHud(dev, '', '', tr('흔들면 뒤집힌 동전의 자리가 섞여요', 'Shaking mixes up the face-down coins'));
    }
    if (state !== 'play') return false;
    if (mode === 4) {
      const who = mem.n > 1 ? tr(`${pName(mem.turn)} 차례 · `, `${pName(mem.turn)}'s turn · `) + mem.scores.map((s, i) => `${pName(i)} ${s}`).join(' · ')
        : tr(`두 개씩 뒤집어 같은 짝을 찾으세요 · ${mem.tries}번`, `Flip two at a time to find pairs · ${mem.tries} tries`);
      return setHud(dev, '', '', who);
    }
    if (mode === 6) return setHud(dev, '', '', tr('동전을 밀어 치우고, 찾으면 누르세요', 'Push coins aside and tap the coin when you find it'));
    return false;
  }

  function drawNewModeUnder() {}
  // 그리기: 동전 위 (찾을 코인 표시)
  function drawNewModeOver() {
    const now = performance.now() / 1000;
    const half = coinSprite.half;
    if (mode === 6 && hid && hid.coins && hid.coins.length) {
      const ts = hid.coins, k = ts.length;
      // 왼쪽 위 표시 자리: 찾을 코인들과 남은 시간
      const ir = minDim * 0.06, gap = ir * 2.3, bx0 = ir * 1.5, by = H * 0.15;
      const badgeX = i => bx0 + i * gap, bh = t => ir * (spriteOf(t).half / R);
      if (hid.phase === 'intro') {
        // 시작: 화면을 어둡게 하고 찾을 코인들을 가운데 크게 → 왼쪽 위 자리로 줄어듦
        const tt = now - hid.introT0, e0 = Math.max(0, Math.min(1, (tt - HIDE_INTRO) / HIDE_SHRINK));
        const e = e0 < 0.5 ? 4 * e0 * e0 * e0 : 1 - Math.pow(-2 * e0 + 2, 3) / 2;
        const big = Math.min(minDim * 0.24, W * 0.42 / k) * Math.min(1, 0.6 + tt * 2.5);   // 처음에 살짝 커지며 나타남
        ctx.save();
        ctx.fillStyle = `rgba(5,5,20,${0.72 * (1 - e)})`; ctx.fillRect(0, 0, W, H);
        ts.forEach((t, i) => {
          const sx = W / 2 + (i - (k - 1) / 2) * big * 2.3, sy = H * 0.42;
          const cx = sx + (badgeX(i) - sx) * e, cy = sy + (by - sy) * e, rr = big + (bh(t) - big) * e;
          drawCoinSprite(spriteOf(t), cx, cy, rr, 0);
        });
        if (e0 === 0) {
          ctx.fillStyle = '#ffd36e'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.shadowColor = '#000'; ctx.shadowBlur = 8;
          ctx.font = `800 ${minDim * 0.075}px system-ui, -apple-system, "Malgun Gothic", sans-serif`;
          ctx.fillText(k > 1 ? tr(`이 코인 ${k}개를 찾으세요!`, `Find these ${k} coins!`) : tr('이 코인을 찾으세요!', 'Find this coin!'), W / 2, H * 0.42 + big + minDim * 0.09);
          ctx.font = `700 ${minDim * 0.05}px system-ui, -apple-system, "Malgun Gothic", sans-serif`;
          ctx.fillStyle = '#fff';
          ctx.fillText(tr(`${hid.stage}단계 · `, `Stage ${hid.stage} · `) + ts.map(t => playerName(t.zod)).join(', '), W / 2, H * 0.42 + big + minDim * 0.17);
        }
        ctx.restore();
      } else if (state === 'play' || hid.phase === 'found' || hid.phase === 'fail') {
        ctx.save();
        const w = (k - 1) * gap + ir * 6.2;
        ctx.fillStyle = 'rgba(0,0,0,0.45)'; roundRectPath(ctx, bx0 - ir * 1.2, by - ir * 1.2, w, ir * 2.4, ir); ctx.fill();
        ts.forEach((t, i) => {
          const got = hid.found.includes(t);
          ctx.globalAlpha = got ? 0.45 : 1;
          drawCoinSprite(spriteOf(t), badgeX(i), by, bh(t), 0);
          ctx.globalAlpha = 1;
          if (got) {   // 찾은 코인: 초록 체크
            ctx.strokeStyle = '#6dff8a'; ctx.lineWidth = ir * 0.28; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
            ctx.beginPath(); ctx.moveTo(badgeX(i) - ir * 0.5, by); ctx.lineTo(badgeX(i) - ir * 0.1, by + ir * 0.45); ctx.lineTo(badgeX(i) + ir * 0.6, by - ir * 0.5); ctx.stroke();
          }
        });
        const left = hid.phase === 'search' ? HIDE_LIMIT - (now - hid.t0) : hid.endT ? HIDE_LIMIT - (hid.endT - hid.t0) : HIDE_LIMIT;
        ctx.fillStyle = left < 10 && hid.phase === 'search' ? '#ff8a7a' : '#fff';
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.font = `800 ${ir * 0.9}px system-ui, -apple-system, "Malgun Gothic", sans-serif`;
        ctx.fillText(`⏱ ${Math.max(0, Math.ceil(left))}`, badgeX(k - 1) + ir * 1.4, by);
        ctx.restore();
        // 찾은 코인은 고리로, 끝나면 못 찾은 코인 자리도 반짝이는 고리로
        const pulse = 0.5 + 0.5 * Math.sin(now * 6);
        for (const t of ts) {
          const show = hid.found.includes(t) || hid.phase === 'fail' || hid.phase === 'found';
          if (!show) continue;
          ctx.save();
          ctx.strokeStyle = `rgba(255,220,120,${0.6 + 0.4 * pulse})`; ctx.lineWidth = Math.max(3, R * 0.15);
          ctx.shadowColor = '#ffb020'; ctx.shadowBlur = R * 0.8;
          ctx.beginPath(); ctx.arc(t.x - viewX, t.y - viewY, R * (1.25 + 0.15 * pulse), 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }
      }
    }
  }
  // 동전 하나 그리기: 뒤집히는 중이거나 사라지는 중이면 그에 맞게
  function drawNewModeCoin(c, sx, sy, half) {
    if (c.gone !== undefined) {
      const q = Math.min(1, c.gone / 0.55);
      ctx.save(); ctx.globalAlpha = 1 - q;
      drawCoinSprite(spriteOf(c), sx, sy - R * 0.6 * q, half * (1 + 0.5 * q), c.ang || 0);
      ctx.restore();
      return true;
    }
    if (c.flip) {
      const p = Math.min(1, c.flip.t / 0.3);
      const showDown = p < 0.5 ? c.flip.from : c.flip.toDown;
      const save = c.down; c.down = showDown;
      const sp = spriteOf(c); c.down = save;
      ctx.save(); ctx.translate(sx, sy); ctx.scale(Math.max(0.04, Math.abs(Math.cos(p * Math.PI))), 1);
      drawCoinSprite(sp, 0, 0, half * (1 + 0.15 * Math.sin(p * Math.PI)), showDown ? 0 : c.ang || 0);
      ctx.restore();
      return true;
    }
    return false;
  }

  // ───────────────────────── 모드 1: 타로 운세 (내부 번호 3) ─────────────────────────
  const fortuneEl = document.getElementById('fortune');
  let keyCoin = null;
  // 타로: 흔들기가 끝나면 화면 안 동전 중 하나를 직접 고른다.
  // 고른 동전은 가운데로 와서 깜빡이고(다른 동전을 누르면 바꿈), 한 번 더 누르면 깨지면서 카드가 나온다.
  // 깨진 동전은 판에서 사라진다. 3장 보기는 과거 → 현재 → 미래 차례로 고른다.
  let reveal = null;   // { sx, sy, t, opened, ot, shards, played }
  let tarot = null;    // { need: 1|3, at: 몇 번째 카드, vis: 멈췄을 때 화면 안 동전 수, phase: 'pick'|'card' }
  let returning = [];  // 바꿔 고를 때 제자리로 돌아가는 동전들 { c, fx, fy, tx, ty, t }
  const REV = { move: 0.5, shatter: 0.95, cardAt: 0.28, cardIn: 0.5 };
  const SPREAD_POS_KO = ['과거', '현재', '미래'], SPREAD_POS_EN = ['Past', 'Present', 'Future'];
  const SPREAD_POS = new Proxy([], { get: (t, k) => (/^\d+$/.test(k) ? tr(SPREAD_POS_KO[k], SPREAD_POS_EN[k]) : t[k]) });
  const spreadPos = () => (tarot && tarot.need > 1 ? SPREAD_POS[tarot.at] : '');
  const TAROT_TIP = 2.5;   // 고르기 안내를 가운데에 보여 주는 시간(초)
  const tarotPicking = () => mode === 3 && state === 'stopped' && tarot && tarot.phase === 'pick';
  // 타로: 카드를 고르기 전에는 흔들어서 동전(카드)을 섞을 수 있다. 시간 제한도, 멈추면 끝나는 것도 없다
  const tarotShakable = () => tarotPicking() && !reveal && !settle;
  // 타로 섞기: 로또와 같은 방식. 흔들면 동전이 화면 안의 새 무작위 자리로 휙 흩어지고, 흔들지 않으면 그 자리에 그대로 있다
  let tarotCool = 0;
  function tarotShake(dt) {
    // 동전을 누른 채 가만히 0.4초 넘게 있으면 '집기'가 아니라 '잡고 흔들기'로 바뀐다 (빈 곳을 누른 것과 같음)
    if (pointerDownNow && tapCoin && coinDrag && !moved && performance.now() - downTime > 400) {
      coinDrag = null; tapCoin = null; pointerHeld = true;
      if (frameMode && input.name === 'space') { phoneDrag = { x: downX, y: downY }; input.drag = { x: 0, y: 0 }; }
    }
    tarotCool -= dt;
    const a = input.getAcceleration();
    if (Math.hypot(a.x, a.y) > 4 && tarotCool <= 0) {
      tarotCool = 0.45;
      for (const c of coins) {
        if (!isOnScreen(c) || (coinDrag && coinDrag.coin === c)) continue;
        const q = { x: viewX + R * 0.6 + Math.random() * (W - R * 1.2), y: viewY + R * 0.6 + Math.random() * (H - R * 1.2) };
        if (blocksMenu()) keepOutOfMenu(q, false);
        c.mx = q.x; c.my = q.y; c.ang = Math.random() * Math.PI * 2;
      }
      for (let i = 0; i < 7; i++) setTimeout(() => playClink(0.18 + Math.random() * 0.4, false), i * 45 + Math.random() * 40);   // 짤랑짤랑
      if (settings.vibrate && navigator.vibrate) { try { navigator.vibrate(25); } catch (e) { /* 무시 */ } }
    }
    const k = Math.min(1, dt * 7);
    for (const c of coins) {
      if (c.mx === undefined) continue;
      if (coinDrag && coinDrag.coin === c) { delete c.mx; delete c.my; continue; }
      c.x += (c.mx - c.x) * k; c.y += (c.my - c.y) * k; c.vx = 0; c.vy = 0;
      if (Math.hypot(c.mx - c.x, c.my - c.y) < 0.5) { c.x = c.mx; c.y = c.my; delete c.mx; delete c.my; }
    }
  }
  function showFortune() {
    const vis = coins.filter(isOnScreen);
    const need = settings.tarotSpread === 3 ? 3 : 1;
    // 화면 안 동전이 필요한 장수보다 적으면 밖에서 끌어오지 않고, 고르기 전에 미리 다시 하도록 안내한다
    if (vis.length < need) { showMissing(need); return; }
    tarot = { need, at: 0, vis: vis.length, phase: 'pick', tipUntil: performance.now() / 1000 + TAROT_TIP };
    hudCache = ''; updateHud();
  }
  function showMissing(need) {
    const text = tr(`화면 안에 남은 동전이 ${need}개보다 적어서<br>카드를 고를 수 없어요.<br>다시 시작해 주세요.`,
      `Fewer than ${need} coin${need > 1 ? 's are' : ' is'} left on screen,<br>so there is no card to pick.<br>Please play again.`);
    fortuneEl.classList.remove('art-bg', 'full');
    fortuneEl.innerHTML = `
      <div class="fc-scroll fc-missing">
        <div class="fc-pos">${tr('카드가 없어요', 'No card')}</div>
        <p class="f-text">${text}</p>
      </div>
      <div class="fc-btns">
        <button type="button" class="btn primary" data-end="again">${tr('다시 시작하기', 'Play again')}</button>
        <button type="button" class="btn" data-end="title">${tr('처음 화면', 'Home')}</button>
      </div>`;
    fortuneEl.hidden = false;
    jingle('draw');
  }
  // 누른 곳의 (화면 안) 동전: 가운데에 와 있는 동전이 맨 위
  function tarotCoinAt(p) {
    if (keyCoin && Math.hypot(p.x - keyCoin.x, p.y - keyCoin.y) <= R * 1.5) return keyCoin;
    for (let i = coins.length - 1; i >= 0; i--) {
      const c = coins[i];
      if (c !== keyCoin && isOnScreen(c) && Math.hypot(c.x - p.x, c.y - p.y) <= R * 1.05) return c;
    }
    return null;
  }
  function selectTarotCoin(c) {
    if (!tarotPicking() || (reveal && reveal.opened)) return;
    if (c === keyCoin) { if (reveal && reveal.t >= REV.move) openReveal(); return; }
    // 먼저 고른 동전은 제자리로
    if (keyCoin && reveal) returning.push({ c: keyCoin, fx: keyCoin.x, fy: keyCoin.y, tx: reveal.sx, ty: reveal.sy, t: 0 });
    returning = returning.filter(r => r.c !== c);
    keyCoin = c;
    cardImg(c.card);   // 깨뜨리기 전에 카드 그림을 미리 불러 둔다
    if (c.reversed === undefined) c.reversed = Math.random() < 0.5;   // 정방향·역방향은 무작위 (같은 동전을 다시 골라도 그대로)
    coins.splice(coins.indexOf(c), 1); coins.push(c);   // 맨 위에 그려지도록
    reveal = { sx: c.x, sy: c.y, t: 0, opened: false };
    beep(520, 0.05, 0.05);
    hudCache = ''; updateHud();
  }
  // 가운데 동전을 한 번 더 눌렀을 때: 깨지면서 카드가 나온다
  function openReveal() {
    if (!reveal || reveal.opened) return;
    reveal.opened = true; reveal.ot = 0;
    // 폭발: 크기가 제각각인 조각(안쪽·바깥쪽) + 불티 + 충격파
    const rnd = (a, b) => a + Math.random() * (b - a);
    const shards = [], sec = 12;
    for (let i = 0; i < sec; i++) {
      const a0 = (i / sec) * Math.PI * 2 + rnd(-0.12, 0.12), a1 = ((i + 1) / sec) * Math.PI * 2 + rnd(-0.12, 0.12);
      const cut = rnd(0.35, 0.6);
      for (const [r0, r1, fast] of [[0, cut, 0.6], [cut, 1.05, 1]]) {
        const am = (a0 + a1) / 2 + rnd(-0.2, 0.2), sp = R * rnd(14, 30) * fast;
        shards.push({ a0, a1, r0, r1, vx: Math.cos(am) * sp, vy: Math.sin(am) * sp - R * rnd(2, 6), w: rnd(-14, 14), life: rnd(0.6, 0.95) });
      }
    }
    const bits = [];
    for (let i = 0; i < 46; i++) {
      const a = rnd(0, Math.PI * 2), sp = R * rnd(14, 42);
      bits.push({ vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rnd(0.35, 0.8), hue: rnd(35, 55), star: Math.random() < 0.3 });
    }
    reveal.shards = shards; reveal.bits = bits;
    playClink(1, true); beep(880, 0.06, 0.07);
    if (settings.vibrate && navigator.vibrate) { try { navigator.vibrate(40); } catch (e) { /* 무시 */ } }
    hudCache = ''; updateHud();
  }
  // 풀이를 보고 "다음"을 누르면: 깨진 동전은 치우고 다음 카드를 고르는 차례
  function nextCard() {
    if (!tarot || tarot.at >= tarot.need - 1) return;
    fortuneEl.hidden = true;
    removeBroken();
    tarot.at++; tarot.phase = 'pick'; tarot.tipUntil = performance.now() / 1000 + TAROT_TIP;
    hudCache = ''; updateHud();
  }
  function removeBroken() {
    if (keyCoin) { const i = coins.indexOf(keyCoin); if (i >= 0) coins.splice(i, 1); }
    keyCoin = null; reveal = null;
  }

  function updateReveal(dt) {
    for (const r of returning) {
      r.t = Math.min(1, r.t + dt / 0.35);
      const e = 1 - Math.pow(1 - r.t, 3);
      r.c.x = r.fx + (r.tx - r.fx) * e; r.c.y = r.fy + (r.ty - r.fy) * e;
    }
    returning = returning.filter(r => r.t < 1);
    if (!reveal) return;
    reveal.t += dt;
    const k = Math.min(1, reveal.t / REV.move);
    const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    keyCoin.x = reveal.sx + (viewX + W / 2 - reveal.sx) * e;
    keyCoin.y = reveal.sy + (viewY + H * 0.4 - reveal.sy) * e;
    if (reveal.t >= REV.move && !reveal.waiting && !reveal.opened) { reveal.waiting = true; hudCache = ''; updateHud(); }
    if (reveal.opened) {
      reveal.ot += dt;
      if (!reveal.played && reveal.ot >= Math.max(REV.shatter, REV.cardAt + REV.cardIn)) {
        reveal.played = true;
        tarot.phase = 'card';
        fillFortune(tarot.vis);
        jingle('win');
      }
    }
  }

  // 카드 한 장의 글 (지금 언어로)
  const cardText = idx => {
    const pk = hasPack() && LANG_PACKS[settings.lang].tarot && LANG_PACKS[settings.lang].tarot[idx];   // 그 밖의 언어: 번역 파일의 타로 풀이
    if (pk) { const d = pk; return Object.assign({}, TAROT78[idx], { ko: d.name, en: d.name, key: d.key, text: d.text, keyRev: d.keyRev, textRev: d.textRev, pic: d.pic || TAROT78[idx].pic }); }
    const t = Object.assign({}, TAROT78[idx], settings.lang === 'ko' ? {} : window.TAROT_DATA_EN.list[idx]);
    const pic = (window.TAROT_PICS || [])[idx];   // 실제 카드 그림을 보고 쓴 설명
    if (pic) t.pic = settings.lang === 'ko' ? pic[0] : pic[1];
    return t;
  };
  // 행운 지수: 한 번 볼 때마다 무작위 (별 1~5개, 3~4개가 흔함). 정한 값은 그 풀이 동안 그대로
  const LUCK_WEIGHTS = [0.1, 0.2, 0.3, 0.25, 0.15];
  function rollLuck() {
    let k = Math.random();
    for (let i = 0; i < 5; i++) if ((k -= LUCK_WEIGHTS[i]) < 0) return i + 1;
    return 3;
  }
  function luckOf() {
    if (!tarot.lv) tarot.lv = rollLuck();
    const lv = tarot.lv;
    const name = tr(['', '잔잔한 운', '작은 행운', '좋은 운', '큰 행운', '대박 행운'], ['', 'Quiet luck', 'A little luck', 'Good luck', 'Great luck', 'Jackpot luck'])[lv];
    return { lv, name, stars: '★'.repeat(lv) + '☆'.repeat(5 - lv) };
  }
  // 조언과 행운의 색·숫자·물건 (한 번 정하면 언어를 바꿔도 같은 것을 보여 주도록 번호로 기억)
  function luckyExtra(lv) {
    if (!tarot.extra) tarot.extra = { a: Math.floor(Math.random() * 3), c: Math.floor(Math.random() * 10), n: 1 + Math.floor(Math.random() * 9), i: Math.floor(Math.random() * 10) };
    const x = tarot.extra;
    const adviceKo = {
      1: ['오늘은 무리하지 말고 기본에 충실하면 충분해요.', '작은 일부터 하나씩 정리해 보세요.', '쉬어 가는 것도 운을 모으는 방법이에요.'],
      2: ['작은 친절이 뜻밖의 행운으로 돌아와요.', '가까운 사람에게 먼저 연락해 보세요.', '오후로 갈수록 기운이 좋아져요.'],
      3: ['미뤄 둔 일을 시작하기 좋은 타이밍이에요.', '새로운 사람과의 대화에서 힌트를 얻어요.', '평소와 다른 길로 가 보면 좋은 일이 생겨요.'],
      4: ['자신 있게 의견을 말해 보세요. 귀 기울여 줄 거예요.', '작은 도전이 큰 성과로 이어지는 날이에요.', '기다리던 소식이 들려올 수 있어요.'],
      5: ['무엇을 해도 잘 풀리는 날! 큰 결정을 해도 좋아요.', '행운이 활짝 열렸어요. 하고 싶던 일을 바로 해 보세요.', '주변에 좋은 기운을 나눠 주면 두 배로 돌아와요.'],
    }[lv];
    const adviceEn = {
      1: ['Take it easy today; sticking to the basics is enough.', 'Tidy up small things one at a time.', 'Resting is also a way to gather luck.'],
      2: ['A small kindness comes back as unexpected luck.', 'Reach out to someone close first.', 'Your energy gets better as the afternoon goes on.'],
      3: ['A good time to start what you put off.', 'A chat with someone new gives you a hint.', 'Take a different route than usual and something good happens.'],
      4: ['Share your opinion with confidence. People will listen.', 'A small challenge leads to a big result today.', 'The news you were waiting for may arrive.'],
      5: ['Everything goes your way today! Even big decisions are fine.', 'Luck is wide open. Do what you have wanted to do right now.', 'Share your good energy and it comes back double.'],
    }[lv];
    const colors = tr(['빨강', '주황', '노랑', '초록', '하늘색', '파랑', '보라', '분홍', '흰색', '금색'], ['red', 'orange', 'yellow', 'green', 'sky blue', 'blue', 'purple', 'pink', 'white', 'gold']);
    const items = tr(['동전', '손수건', '열쇠고리', '향기 좋은 차', '노트', '이어폰', '사탕', '거울', '연필', '꽃'], ['a coin', 'a handkerchief', 'a key ring', 'fragrant tea', 'a notebook', 'earphones', 'candy', 'a mirror', 'a pencil', 'a flower']);
    return `<p class="f-advice">💬 ${tr(adviceKo, adviceEn)[x.a]}</p>
      <p class="f-lucky">${tr('행운의 색', 'Lucky color')} <b>${colors[x.c]}</b> · ${tr('숫자', 'number')} <b>${x.n}</b> · ${tr('물건', 'item')} <b>${items[x.i]}</b></p>`;
  }
  // 깨뜨린 동전의 카드 풀이 (3장 보기는 뽑은 카드를 차례로 기억해 둔다)
  function fillFortune(visCount) {
    if (!tarot.drawn) tarot.drawn = [];
    tarot.drawn[tarot.at] = { idx: keyCoin.card, rev: !!keyCoin.reversed };
    showCard(tarot.at, false);
  }
  // at번째 카드 풀이 보여 주기. review: 전체 풀이에서 다시 보는 중
  function showCard(at, review) {
    const { idx, rev } = tarot.drawn[at];
    const card = cardText(idx);
    const pos = tarot.need > 1 ? SPREAD_POS[at] : '';
    const last = at >= tarot.need - 1;
    const luck = luckOf();
    const home = `<button type="button" class="btn" data-end="title">${tr('처음 화면', 'Home')}</button>`;
    const btns = review ? `<button type="button" class="btn primary" data-end="summary">${tr('전체 풀이로 돌아가기', 'Back to overall reading')}</button>`
      : tarot.need === 1 ? `<button type="button" class="btn primary" data-end="again">${tr('다시 시작하기', 'Play again')}</button>${home}`
      : last ? `<button type="button" class="btn primary" data-end="summary">${tr('전체 풀이 보기', 'See the overall reading')}</button>${home}`
      : `<button type="button" class="btn primary" data-end="next">${tr(`다음: ${SPREAD_POS[at + 1]} 카드`, `Next: ${SPREAD_POS[at + 1]} card`)}</button>${home}`;
    // 카드 그림을 화면 전체에 깔고 글씨는 검은 테두리로 그 위에 (그림이 없으면 예전 모양)
    const im = cardImg(idx, () => { if (!fortuneEl.hidden && tarot.drawn[at] && !fortuneEl.querySelector('.fc-bg')) showCard(at, review); });
    fortuneEl.classList.toggle('art-bg', !!im);
    fortuneEl.classList.remove('full');
    const posHtml = pos ? `<div class="fc-pos">${pos} <small>${at + 1} / ${tarot.need}</small></div>` : '';
    const body = `
        <div class="fc-name"><b>${im ? `<i class="fc-num">${card.roman}</i> ` : ''}${tr(card.ko, card.en)}${rev ? ` <em class="fc-rev">${tr('역방향', 'Reversed')}</em>` : ''}</b><small>${tr(card.en + ' · ', '')}${rev ? card.keyRev : card.key}</small></div>
        <p class="fc-pic">🖼 ${card.pic}</p>
        ${tarot.need === 1 ? `<div class="fc-luck"><span>${tr('행운 지수', 'Luck')}</span><b>${luck.stars}</b><small>${luck.name}</small></div>` : ''}
        <p class="f-text">${rev ? card.textRev : card.text}</p>
        ${tarot.need === 1 ? luckyExtra(luck.lv) : ''}`;
    fortuneEl.innerHTML = im
      ? `<div class="fc-bg${rev ? ' rev' : ''}"><img src="${im.src}" alt=""></div>
      ${posHtml}
      <div class="fc-scroll"><div class="fc-gap"></div><div class="fc-text">${body}</div><div class="fc-tail"></div></div>
      <div class="fc-btns">${btns}</div>`
      : `<div class="fc-scroll">
        ${posHtml}
        <div class="fc-roman">${card.roman}</div>
        <canvas class="fc-art${rev ? ' rev' : ''}"></canvas>
        ${body}
      </div>
      <div class="fc-btns">${btns}</div>`;
    fortuneEl.hidden = false;
    fitArtScroll();
    paintFortuneArt(idx, rev);
  }
  // 그림 풀이: 글은 처음에 화면 아래에 두고, 짧아도 위로 밀어 올릴 수 있게. 글 맨 위가 화면 위에 닿으면 멈춤
  function fitArtScroll() {
    const sc = fortuneEl.querySelector('.art-bg .fc-scroll');
    if (!sc) return;
    const gap = sc.querySelector('.fc-gap'), tail = sc.querySelector('.fc-tail'), txt = sc.querySelector('.fc-text');
    // 가로 화면은 그림이 왼쪽에 따로 있으니 글을 처음부터 위에 둠
    const room = hud.classList.contains('land') ? 0 : Math.max(0, sc.clientHeight - txt.offsetHeight);
    gap.style.height = room + 'px';
    tail.style.height = room + 'px';
    sc.scrollTop = 0;
  }
  // 화면을 돌리면 가로/세로 배치가 바뀐 다음(다음다음 프레임)에 다시 맞춤
  window.addEventListener('resize', () => requestAnimationFrame(() => requestAnimationFrame(() => { if (fortuneEl && !fortuneEl.hidden) fitArtScroll(); })));

  // ── 3장 보기 전체 풀이: 세 장을 나란히 놓고 흐름·주제·결론을 정리 (카드 조합에 따른 규칙) ──
  const SUIT_THEME = {
    wands: ['열정과 일', '하고 싶은 일과 도전에 힘이 실려 있어요. 망설이기보다 움직일 때 운이 따라와요.', 'passion and work', 'Your energy is on goals and challenges. Luck follows when you act rather than hesitate.'],
    cups: ['마음과 관계', '사람과 감정이 이야기의 중심이에요. 가까운 사람과 마음을 나누는 데서 답을 찾게 돼요.', 'feelings and relationships', 'People and emotions are at the heart of it. You will find answers by sharing your heart with those close to you.'],
    swords: ['생각과 결단', '머릿속 고민과 선택이 중심이에요. 생각을 정리하고 분명하게 결정하면 길이 열려요.', 'thoughts and decisions', 'Worries and choices are at the center. Sort out your thoughts and decide clearly, and the way opens.'],
    pentacles: ['돈과 현실', '돈, 일, 생활 같은 현실적인 문제가 중심이에요. 꾸준히 쌓아 가는 것이 가장 큰 힘이에요.', 'money and daily life', 'Practical matters like money, work and daily life are central. Steady effort is your greatest strength.'],
  };
  function readingSummary() {
    const d = tarot.drawn.map(x => ({ ...x, c: cardText(x.idx) }));
    const kw = x => (x.rev ? x.c.keyRev : x.c.key);
    const [p, c, f] = d;
    const nRev = d.filter(x => x.rev).length;
    // 흐름
    let flow;
    if (nRev === 0) flow = tr('세 장 모두 정방향이에요. 과거부터 미래까지 기운이 막힘없이 이어지는 흐름이니, 지금의 방향을 믿고 그대로 나아가세요.', 'All three cards are upright. Energy flows freely from past to future, so trust your direction and keep going.');
    else if (nRev === 3) flow = tr('세 장 모두 역방향이에요. 지금은 기운이 잠시 막혀 있는 때라 서두르기보다 정리하고 점검하는 게 좋아요. 막힌 만큼 풀릴 때는 시원하게 풀려요.', 'All three cards are reversed. Energy is blocked for now, so review and tidy up rather than rush. When it opens, it will open wide.');
    else if (c.rev && !p.rev && !f.rev) flow = tr('지금이 고비예요. 순조롭던 흐름이 잠시 걸려 있지만, 미래 카드가 바로 서 있어 이 시기만 넘기면 다시 잘 풀려요.', 'You are at a hurdle right now. The flow is briefly snagged, but the upright future card says it smooths out once you get past this.');
    else if (f.rev) flow = tr('좋은 흐름이 이어지다 앞날에 걸림돌이 하나 보여요. 미리 알고 대비하면 충분히 넘을 수 있어요.', 'Things go along well, but a stumbling block shows up ahead. Knowing it in advance, you can get past it.');
    else flow = tr('어려움을 지나 점점 나아지는 흐름이에요. 지난 일은 털어 내고 앞을 보면 좋은 일이 기다려요.', 'A flow that improves after hard times. Let go of the past and look ahead; something good is waiting.');
    const story = tr(`과거의 「${kw(p)}」에서 현재의 「${kw(c)}」를 지나 미래의 「${kw(f)}」로 이어져요.`, `From "${kw(p)}" in the past, through "${kw(c)}" now, toward "${kw(f)}" ahead.`);
    // 중심 주제
    const majors = d.filter(x => x.c.major).length;
    const count = {}; d.forEach(x => { if (!x.c.major) count[x.c.suit] = (count[x.c.suit] || 0) + 1; });
    const top = Object.keys(count).sort((a, b) => count[b] - count[a])[0];
    let theme;
    if (majors >= 2) theme = tr(`메이저 카드가 ${majors}장이나 나왔어요. 작은 일보다 인생의 큰 흐름이 움직이는 중요한 시기예요.`, `${majors} Major Arcana cards appeared. This is an important time when the big currents of your life are moving.`);
    else if (top && count[top] >= 2) { const t = SUIT_THEME[top]; theme = tr(`중심 주제는 「${t[0]}」이에요. ${t[1]}`, `The main theme is ${t[2]}. ${t[3]}`); }
    else theme = tr('일, 마음, 생각, 현실이 고르게 섞여 있어요. 한쪽에 치우치지 않고 균형을 지키는 것이 중요해요.', 'Work, feelings, thoughts and daily life are evenly mixed. Keeping your balance matters most.');
    const conclusion = f.rev ? f.c.textRev : f.c.text;
    return { flow, story, theme, conclusion, nRev };
  }
  function showSummary() {
    const luck = luckOf();
    const r = readingSummary();
    fortuneEl.classList.remove('art-bg');
    fortuneEl.classList.add('full');   // 전체 풀이: 화면 가득
    const cards = tarot.drawn.map((x, i) => {
      const c = cardText(x.idx);
      return `<button type="button" class="sum-card" data-end="review" data-at="${i}">
        <span class="sum-pos">${SPREAD_POS[i]}</span>
        <span class="sum-face"><i>${c.roman}</i><canvas></canvas></span>
        <b>${tr(c.ko, c.en)}</b>${x.rev ? `<em class="fc-rev">${tr('역방향', 'Reversed')}</em>` : ''}</button>`;
    }).join('');
    fortuneEl.innerHTML = `
      <div class="fc-scroll">
        <div class="fc-pos">${tr('전체 풀이', 'Overall reading')}</div>
        <div class="sum-row">${cards}</div>
        <p class="sum-tip">${tr('카드를 누르면 그 카드의 풀이를 다시 볼 수 있어요', 'Tap a card to read it again')}</p>
        <div class="fc-luck"><span>${tr('행운 지수', 'Luck')}</span><b>${luck.stars}</b><small>${luck.name} · ${tr(`정방향 ${3 - r.nRev}장 · 역방향 ${r.nRev}장`, `${3 - r.nRev} upright · ${r.nRev} reversed`)}</small></div>
        <div class="sum-sec"><h4>${tr('흐름', 'The flow')}</h4><p>${r.story}<br>${r.flow}</p></div>
        <div class="sum-sec"><h4>${tr('중심 주제', 'Main theme')}</h4><p>${r.theme}</p></div>
        <div class="sum-sec"><h4>${tr('앞으로', 'Looking ahead')}</h4><p>${r.conclusion}</p></div>
        ${luckyExtra(luck.lv)}
      </div>
      <div class="fc-btns">
        <button type="button" class="btn primary" data-end="again">${tr('다시 시작하기', 'Play again')}</button>
        <button type="button" class="btn" data-end="title">${tr('처음 화면', 'Home')}</button>
      </div>`;
    fortuneEl.hidden = false;
    fortuneEl.querySelector('.fc-scroll').scrollTop = 0;
    // 작은 카드 그림
    fortuneEl.querySelectorAll('.sum-card canvas').forEach((cv, i) => {
      const { idx, rev } = tarot.drawn[i];
      const cw = Math.max(10, cv.clientWidth), ch = Math.max(10, cv.clientHeight);
      cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
      const g = cv.getContext('2d');
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const im = cardImg(idx, () => { if (cv.isConnected) showSummary(); });
      if (im) {
        const face = cv.parentElement; face.classList.add('pic');
        const fw = face.clientWidth, fh = face.clientHeight;
        cv.width = Math.round(fw * dpr); cv.height = Math.round(fh * dpr);
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        drawCardPicture(g, im, idx, 0, 0, fw, fh, rev, false, false);
        return;
      }
      g.translate(cw / 2, ch / 2);
      if (rev) g.rotate(Math.PI);
      drawTarotArt(idx, Math.min(cw, ch) * 0.4, g);
    });
  }

  // 운세 카드 안의 그림 칸 그리기
  function paintFortuneArt(idx, rev) {
    const cv = fortuneEl.querySelector('.fc-art');
    if (!cv) return;
    const cw = Math.max(10, cv.clientWidth), ch = Math.max(10, cv.clientHeight);
    cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
    const c = cv.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const im = cardImg(idx, () => { if (cv.isConnected) paintFortuneArt(idx, rev); });
    if (im) {
      cv.classList.remove('rev');
      const pad = 6, h = ch - pad * 2, w = Math.min(cw - pad * 2, h * 2 / 3), hh = w * 1.5;
      drawCardPicture(c, im, idx, (cw - w) / 2, (ch - hh) / 2, w, hh, rev, true);
      const ro = fortuneEl.querySelector('.fc-roman'); if (ro) ro.hidden = true;
      return;
    }
    let seed = idx * 97 + 13;
    const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
    c.fillStyle = 'rgba(255,240,200,0.55)';
    for (let i = 0; i < 30; i++) { c.beginPath(); c.arc(cw * rnd(), ch * rnd(), Math.min(cw, ch) * (0.004 + rnd() * 0.008), 0, Math.PI * 2); c.fill(); }
    c.translate(cw / 2, ch / 2);
    if (rev) c.rotate(Math.PI);   // 역방향: 그림이 거꾸로
    drawTarotArt(idx, Math.min(cw, ch) * 0.36, c);
  }

  // 타로 카드 그리기 (가운데 cx, cy / 가로 w)
  function drawTarotCard(cx, cy, w, idx, h = w * 1.62, rev = false) {
    const im = cardImg(idx);
    if (im) { drawCardPicture(ctx, im, idx, cx - w / 2, cy - h / 2, w, h, rev, true); return; }
    if (rev) { ctx.save(); ctx.translate(cx, cy); ctx.rotate(Math.PI); ctx.translate(-cx, -cy); drawTarotCard(cx, cy, w, idx, h); ctx.restore(); return; }
    const x = cx - w / 2, y = cy - h / 2;
    const card = TAROT78[idx];
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = w * 0.12; ctx.shadowOffsetY = w * 0.04;
    roundRectPath(ctx, x, y, w, h, w * 0.07);
    const bg = ctx.createLinearGradient(x, y, x, y + h);
    bg.addColorStop(0, '#2a1a63'); bg.addColorStop(0.55, '#1b0f45'); bg.addColorStop(1, '#0e0828');
    ctx.fillStyle = bg; ctx.fill();
    ctx.restore();
    // 금색 테두리 두 줄
    ctx.save();
    ctx.strokeStyle = '#d9b45a'; ctx.lineWidth = Math.max(1.5, w * 0.018);
    roundRectPath(ctx, x + w * 0.04, y + w * 0.04, w * 0.92, h - w * 0.08, w * 0.05); ctx.stroke();
    ctx.lineWidth = Math.max(1, w * 0.006);
    roundRectPath(ctx, x + w * 0.07, y + w * 0.07, w * 0.86, h - w * 0.14, w * 0.04); ctx.stroke();
    // 배경 별빛
    let seed = idx * 97 + 13;
    const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
    ctx.fillStyle = 'rgba(255,240,200,0.55)';
    for (let i = 0; i < 26; i++) {
      ctx.beginPath();
      ctx.arc(x + w * (0.12 + rnd() * 0.76), y + h * (0.16 + rnd() * 0.62), w * (0.004 + rnd() * 0.008), 0, Math.PI * 2);
      ctx.fill();
    }
    // 위: 로마 숫자, 아래: 이름
    ctx.fillStyle = '#f6d77a';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `700 ${w * 0.11}px Georgia, "Times New Roman", serif`;
    ctx.fillText(card.roman, cx, y + h * 0.085);
    ctx.fillStyle = 'rgba(217,180,90,0.25)';
    ctx.fillRect(x + w * 0.1, y + h * 0.53, w * 0.8, Math.min(h * 0.085, w * 0.14));
    ctx.fillStyle = '#f6d77a';
    const cardName = tr(card.ko, card.en);
    let fs = w * 0.1;
    ctx.font = `800 ${fs}px system-ui, -apple-system, "Malgun Gothic", sans-serif`;
    const tw = ctx.measureText(cardName).width;
    if (tw > w * 0.76) { fs *= (w * 0.76) / tw; ctx.font = `800 ${fs}px system-ui, -apple-system, "Malgun Gothic", sans-serif`; }   // 긴 영어 이름은 줄여서
    ctx.fillText(cardName, cx, y + h * 0.53 + Math.min(h * 0.085, w * 0.14) / 2);
    // 그림
    ctx.translate(cx, y + h * 0.3);
    drawTarotArt(idx, Math.min(w, h / 1.62) * 0.3);
    ctx.restore();
  }

  // 그림 카드: 그림을 둥근 카드 모양에 꽉 채우고(역방향이면 그림만 거꾸로) 금색 테두리, 아래 띠에 번호·이름
  function drawCardPicture(c, im, idx, x, y, w, h, rev, shadow, band = true) {
    const card = TAROT78[idx];
    const r = w * 0.06;
    c.save();
    if (shadow) { c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = w * 0.12; c.shadowOffsetY = w * 0.04; }
    roundRectPath(c, x, y, w, h, r); c.fillStyle = '#140b33'; c.fill();
    c.restore();
    c.save();
    roundRectPath(c, x, y, w, h, r); c.clip();
    // 그림 비율(2:3)을 지키며 카드를 꽉 채움
    const s = Math.max(w / im.naturalWidth, h / im.naturalHeight);
    const iw = im.naturalWidth * s, ih = im.naturalHeight * s;
    c.save();
    c.translate(x + w / 2, y + h / 2);
    if (rev) c.rotate(Math.PI);   // 역방향: 그림만 거꾸로, 이름 띠는 바로
    c.drawImage(im, -iw / 2, -ih / 2, iw, ih);
    c.restore();
    if (band) {
      const bh = Math.max(h * 0.1, 14);
      const gr = c.createLinearGradient(0, y + h - bh * 1.6, 0, y + h);
      gr.addColorStop(0, 'rgba(10,5,30,0)'); gr.addColorStop(0.45, 'rgba(10,5,30,0.78)'); gr.addColorStop(1, 'rgba(10,5,30,0.92)');
      c.fillStyle = gr; c.fillRect(x, y + h - bh * 1.6, w, bh * 1.6);
      const label = `${card.roman} · ${tr(card.ko, card.en)}`;
      let fs = Math.min(bh * 0.5, w * 0.075);
      const font = () => `800 ${fs}px system-ui, -apple-system, "Malgun Gothic", sans-serif`;
      c.font = font();
      const tw = c.measureText(label).width;
      if (tw > w * 0.84) { fs *= (w * 0.84) / tw; c.font = font(); }
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.shadowColor = 'rgba(0,0,0,0.8)'; c.shadowBlur = fs * 0.4;
      c.fillStyle = '#f6d77a';
      c.fillText(label, x + w / 2, y + h - bh * 0.55);
      c.shadowBlur = 0;
    }
    c.restore();
    // 금색 테두리
    c.save();
    c.strokeStyle = '#d9b45a'; c.lineWidth = Math.max(1.5, w * 0.016);
    roundRectPath(c, x + c.lineWidth / 2, y + c.lineWidth / 2, w - c.lineWidth, h - c.lineWidth, r); c.stroke();
    c.strokeStyle = 'rgba(246,215,122,0.45)'; c.lineWidth = Math.max(1, w * 0.005);
    roundRectPath(c, x + w * 0.035, y + w * 0.035, w * 0.93, h - w * 0.07, r * 0.7); c.stroke();
    c.restore();
  }

  // 카드 그림 (가운데 0,0, 크기 단위 u). 금색 선 그림.
  function drawTarotArt(idx, u, c = ctx) {
    const G = '#f6d77a', G2 = '#ffb347', W = '#fff3d6', B = '#8fd3ff';
    const lw = Math.max(1.2, u * 0.06);
    c.lineWidth = lw; c.lineJoin = 'round'; c.lineCap = 'round';
    const circle = (x, y, r, fill, stroke) => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.stroke(); } };
    const line = (pts, col, close) => { c.beginPath(); pts.forEach(([px, py], i) => (i ? c.lineTo(px * u, py * u) : c.moveTo(px * u, py * u))); if (close) c.closePath(); c.strokeStyle = col || G; c.stroke(); };
    const poly = (pts, fill) => { c.beginPath(); pts.forEach(([px, py], i) => (i ? c.lineTo(px * u, py * u) : c.moveTo(px * u, py * u))); c.closePath(); c.fillStyle = fill; c.fill(); };
    const star = (x, y, r, n, inner, fill) => { c.beginPath(); for (let i = 0; i < n * 2; i++) { const rr = i % 2 ? r * inner : r; const a = -Math.PI / 2 + (i * Math.PI) / n; const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr; i ? c.lineTo(px, py) : c.moveTo(px, py); } c.closePath(); c.fillStyle = fill; c.fill(); };
    const sun = (x, y, r, rays) => { for (let i = 0; i < rays; i++) { const a = (i / rays) * Math.PI * 2; c.beginPath(); c.moveTo(x + Math.cos(a) * r * 1.2, y + Math.sin(a) * r * 1.2); c.lineTo(x + Math.cos(a) * r * (i % 2 ? 1.55 : 1.8), y + Math.sin(a) * r * (i % 2 ? 1.55 : 1.8)); c.strokeStyle = G2; c.stroke(); } circle(x, y, r, G2, G); };
    const crescent = (x, y, r, fill) => { c.save(); c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.arc(x + r * 0.45, y - r * 0.15, r * 0.85, 0, Math.PI * 2, true); c.fillStyle = fill; c.fill('evenodd'); c.restore(); };
    const heart = (x, y, s, fill) => { c.beginPath(); c.moveTo(x, y + s * 0.35); c.bezierCurveTo(x - s * 1.1, y - s * 0.35, x - s * 0.45, y - s * 1.05, x, y - s * 0.45); c.bezierCurveTo(x + s * 0.45, y - s * 1.05, x + s * 1.1, y - s * 0.35, x, y + s * 0.35); c.fillStyle = fill; c.fill(); };
    const infinity = (x, y, s) => { c.beginPath(); for (let i = 0; i <= 60; i++) { const t = (i / 60) * Math.PI * 2; const d = 1 + Math.sin(t) ** 2; const px = x + (s * Math.cos(t)) / d, py = y + (s * Math.sin(t) * Math.cos(t)) / d; i ? c.lineTo(px, py) : c.moveTo(px, py); } c.strokeStyle = G; c.stroke(); };
    const figure = (x, y, s, up) => { const d = up ? -1 : 1; circle(x, y - d * s * 0.9, s * 0.28, W); line([[(x) / u, (y - d * s * 0.6) / u], [x / u, (y + d * s * 0.3) / u]], W); line([[(x - s * 0.45) / u, (y - d * s * 0.35) / u], [x / u, (y - d * s * 0.45) / u], [(x + s * 0.45) / u, (y - d * s * 0.35) / u]], W); line([[(x - s * 0.3) / u, (y + d * s * 0.95) / u], [x / u, (y + d * s * 0.3) / u], [(x + s * 0.3) / u, (y + d * s * 0.95) / u]], W); };
    const crown = (x, y, s) => poly([[x / u - s, y / u + s * 0.5], [x / u - s, y / u - s * 0.4], [x / u - s * 0.5, y / u + s * 0.05], [x / u, y / u - s * 0.6], [x / u + s * 0.5, y / u + s * 0.05], [x / u + s, y / u - s * 0.4], [x / u + s, y / u + s * 0.5]], G);

    switch (idx) {
      case 0: // 바보: 해, 절벽 끝의 여행자
        sun(u * 0.8, -u * 0.95, u * 0.28, 12);
        poly([[-1.3, 1.3], [-1.3, 0.55], [0.35, 0.55], [0.55, 1.3]], 'rgba(246,215,122,0.35)');
        figure(-0.15 * u, 0.0, u * 0.5);
        line([[0.05, -0.15], [0.7, -0.75]], G); circle(0.75 * u, -0.8 * u, u * 0.14, G2);
        break;
      case 1: // 마법사: 무한대, 지팡이, 탁자
        infinity(0, -u * 1.05, u * 0.55);
        line([[0, -0.6], [0, 0.6]], G); star(0, -u * 0.62, u * 0.2, 4, 0.4, W);
        line([[-1.1, 0.8], [1.1, 0.8]], G);
        circle(-u * 0.6, u * 0.55, u * 0.15, null, G); star(u * 0.6, u * 0.55, u * 0.18, 5, 0.45, G2);
        break;
      case 2: // 여사제: 두 기둥과 초승달
        c.fillStyle = '#3b2a6e'; c.fillRect(-u * 1.1, -u * 0.9, u * 0.4, u * 2); c.strokeStyle = G; c.strokeRect(-u * 1.1, -u * 0.9, u * 0.4, u * 2);
        c.fillStyle = W; c.fillRect(u * 0.7, -u * 0.9, u * 0.4, u * 2);
        crescent(0, -u * 0.25, u * 0.55, G);
        break;
      case 3: // 여황제: 금성 기호와 하트
        circle(0, -u * 0.35, u * 0.6, null, G);
        line([[0, 0.25], [0, 1.15]], G); line([[-0.4, 0.7], [0.4, 0.7]], G);
        heart(-u * 0.95, -u * 0.9, u * 0.28, '#ff8fb1'); heart(u * 0.95, -u * 0.9, u * 0.28, '#ff8fb1');
        star(0, -u * 0.35, u * 0.22, 6, 0.5, G2);
        break;
      case 4: // 황제: 왕관과 구슬
        crown(0, -u * 0.55, 0.75);
        circle(0, u * 0.55, u * 0.5, G2, G); line([[0, 0.05], [0, -0.15]], G);
        line([[-0.5, 0.55], [0.5, 0.55]], '#7a4a00');
        break;
      case 5: { // 교황: 엇갈린 두 열쇠
        for (const s of [-1, 1]) {
          c.save(); c.rotate(s * 0.6);
          line([[0, -1.1], [0, 0.9]], G); circle(0, -u * 1.1, u * 0.25, null, G);
          line([[0, 0.6], [0.3 * s, 0.6]], G); line([[0, 0.85], [0.3 * s, 0.85]], G);
          c.restore();
        }
        star(0, u * 0.1, u * 0.2, 8, 0.45, W);
        break;
      }
      case 6: // 연인: 겹친 하트와 빛
        for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; line([[Math.cos(a) * 1.0, Math.sin(a) * 1.0 - 0.1], [Math.cos(a) * 1.3, Math.sin(a) * 1.3 - 0.1]], G2); }
        heart(-u * 0.3, u * 0.05, u * 0.62, '#ff7fa6'); heart(u * 0.3, u * 0.05, u * 0.62, 'rgba(255,190,210,0.85)');
        break;
      case 7: // 전차: 수레와 바퀴, 별 지붕
        poly([[-0.9, -0.2], [0.9, -0.2], [0.7, 0.55], [-0.7, 0.55]], 'rgba(246,215,122,0.35)');
        line([[-0.9, -0.2], [0.9, -0.2], [0.7, 0.55], [-0.7, 0.55]], G, true);
        line([[-0.9, -0.2], [-0.9, -0.9], [0.9, -0.9], [0.9, -0.2]], G);
        for (const x of [-0.6, 0, 0.6]) star(x * u, -u * 0.65, u * 0.12, 5, 0.45, W);
        for (const x of [-0.6, 0.6]) { circle(x * u, u * 0.85, u * 0.33, '#1b0f45', G); line([[x - 0.33, 0.85], [x + 0.33, 0.85]], G); line([[x, 0.52], [x, 1.18]], G); }
        break;
      case 8: // 힘: 무한대 아래 하트
        infinity(0, -u * 1.0, u * 0.5);
        heart(0, u * 0.25, u * 0.85, '#ff9a5a');
        heart(0, u * 0.25, u * 0.5, '#ffd0a0');
        break;
      case 9: // 은둔자: 등불과 지팡이
        line([[0.55, -1.2], [0.55, 1.2]], G);
        line([[-0.25, -0.45], [0.55, -0.6]], G);
        poly([[-0.55, -0.35], [0.05, -0.35], [0.15, 0.45], [-0.65, 0.45]], 'rgba(255,220,120,0.25)');
        line([[-0.55, -0.35], [0.05, -0.35], [0.15, 0.45], [-0.65, 0.45]], G, true);
        star(-u * 0.25, u * 0.05, u * 0.25, 6, 0.45, W);
        break;
      case 10: // 운명의 수레바퀴
        circle(0, 0, u * 1.0, null, G); circle(0, 0, u * 0.7, null, G); circle(0, 0, u * 0.2, G2, G);
        for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; line([[Math.cos(a) * 0.2, Math.sin(a) * 0.2], [Math.cos(a) * 1.0, Math.sin(a) * 1.0]], G); }
        for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + Math.PI / 4; star(Math.cos(a) * u * 0.85, Math.sin(a) * u * 0.85, u * 0.1, 4, 0.4, W); }
        break;
      case 11: // 정의: 저울
        line([[0, -1.1], [0, 1.0]], G); line([[-0.5, 1.0], [0.5, 1.0]], G);
        line([[-1.0, -0.7], [1.0, -0.7]], G);
        for (const s of [-1, 1]) { line([[s * 1.0, -0.7], [s * 0.7, 0.05]], G); line([[s * 1.0, -0.7], [s * 1.3, 0.05]], G); c.beginPath(); c.arc(s * u * 1.0, u * 0.05, u * 0.32, 0, Math.PI); c.fillStyle = G2; c.fill(); }
        star(0, -u * 1.1, u * 0.18, 5, 0.45, W);
        break;
      case 12: // 매달린 사람: 들보에 거꾸로, 머리 둘레 후광
        line([[-0.9, -1.1], [0.9, -1.1]], G); line([[0, -1.1], [0, -0.75]], G);
        circle(0, u * 0.55, u * 0.42, 'rgba(255,215,110,0.35)');
        figure(0, -u * 0.15, u * 0.6, true);
        break;
      case 13: // 죽음 → 새 시작: 두 탑 사이로 떠오르는 해
        c.save(); c.beginPath(); c.rect(-u * 1.3, -u * 1.3, u * 2.6, u * 1.55); c.clip(); sun(0, u * 0.25, u * 0.5, 14); c.restore();
        line([[-1.3, 0.25], [1.3, 0.25]], G);
        for (const x of [-1.0, 0.75]) { c.fillStyle = '#3b2a6e'; c.fillRect(x * u, -u * 0.35, u * 0.28, u * 0.6); c.strokeStyle = G; c.strokeRect(x * u, -u * 0.35, u * 0.28, u * 0.6); }
        line([[-0.9, 0.55], [-0.3, 0.75], [0.3, 0.6], [0.9, 0.8]], B);
        break;
      case 14: // 절제: 두 잔 사이로 흐르는 물
        for (const s of [-1, 1]) { const x = s * 0.7, y = s < 0 ? -0.45 : 0.45; poly([[x - 0.35, y - 0.3], [x + 0.35, y - 0.3], [x + 0.2, y + 0.3], [x - 0.2, y + 0.3]], G2); }
        c.beginPath(); c.moveTo(-u * 0.45, -u * 0.6); c.quadraticCurveTo(0, -u * 0.9, u * 0.55, u * 0.15); c.strokeStyle = B; c.lineWidth = lw * 1.6; c.stroke(); c.lineWidth = lw;
        star(0, u * 1.0, u * 0.15, 4, 0.4, W);
        break;
      case 15: // 악마(유혹): 두 개의 사슬 고리와 뿔
        for (const [x, y] of [[-0.35, 0.2], [0.35, 0.2]]) { c.beginPath(); c.ellipse(x * u, y * u, u * 0.45, u * 0.3, 0, 0, Math.PI * 2); c.strokeStyle = G; c.lineWidth = lw * 1.5; c.stroke(); }
        c.lineWidth = lw;
        line([[-0.6, -0.5], [-0.9, -1.15], [-0.25, -0.65]], '#ff7a7a'); line([[0.6, -0.5], [0.9, -1.15], [0.25, -0.65]], '#ff7a7a');
        break;
      case 16: // 탑: 번개 맞는 탑
        poly([[-0.45, 1.2], [-0.35, -0.5], [0.35, -0.5], [0.45, 1.2]], '#3b2a6e');
        line([[-0.45, 1.2], [-0.35, -0.5], [0.35, -0.5], [0.45, 1.2]], G);
        crown(0, -u * 0.72, 0.4);
        poly([[0.9, -1.25], [0.25, -0.45], [0.55, -0.45], [0.05, 0.25], [0.95, -0.75], [0.6, -0.75]], W);
        for (const [x, y] of [[-0.1, 0.1], [0.1, 0.6]]) { c.fillStyle = G; c.fillRect(x * u, y * u, u * 0.15, u * 0.2); }
        break;
      case 17: // 별: 큰 별과 작은 별 일곱, 물결
        star(0, -u * 0.35, u * 0.7, 8, 0.35, G);
        for (let i = 0; i < 7; i++) { const a = -Math.PI + (i / 6) * Math.PI; star(Math.cos(a) * u * 1.15, -u * 0.35 + Math.sin(a) * u * 0.8, u * 0.13, 8, 0.4, W); }
        line([[-1.1, 0.75], [-0.6, 0.6], [-0.1, 0.75], [0.4, 0.6], [0.9, 0.75]], B);
        line([[-0.9, 1.0], [-0.4, 0.85], [0.1, 1.0], [0.6, 0.85], [1.1, 1.0]], B);
        break;
      case 18: // 달: 초승달과 물방울, 두 탑
        crescent(0, -u * 0.55, u * 0.6, G);
        for (const [x, y] of [[-0.5, 0.25], [0, 0.4], [0.5, 0.25]]) { c.beginPath(); c.arc(x * u, y * u, u * 0.07, 0, Math.PI * 2); c.fillStyle = B; c.fill(); }
        for (const x of [-1.05, 0.8]) { c.fillStyle = '#3b2a6e'; c.fillRect(x * u, u * 0.5, u * 0.25, u * 0.7); c.strokeStyle = G; c.strokeRect(x * u, u * 0.5, u * 0.25, u * 0.7); }
        line([[-0.4, 1.2], [0, 0.65], [0.4, 1.2]], G);
        break;
      case 19: // 태양
        sun(0, -u * 0.1, u * 0.6, 16);
        circle(-u * 0.2, -u * 0.2, u * 0.06, '#7a4a00'); circle(u * 0.2, -u * 0.2, u * 0.06, '#7a4a00');
        c.beginPath(); c.arc(0, -u * 0.05, u * 0.25, 0.2, Math.PI - 0.2); c.strokeStyle = '#7a4a00'; c.stroke();
        break;
      case 20: // 심판: 빛을 내는 나팔
        for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + (i - 3) * 0.25; line([[0.3 + Math.cos(a) * 0.6, -0.3 + Math.sin(a) * 0.6], [0.3 + Math.cos(a) * 1.05, -0.3 + Math.sin(a) * 1.05]], G2); }
        poly([[-0.9, 0.55], [0.15, -0.35], [0.55, 0.05], [-0.75, 0.75]], G);
        c.beginPath(); c.ellipse(u * 0.35, -u * 0.15, u * 0.3, u * 0.12, -0.75, 0, Math.PI * 2); c.fillStyle = G2; c.fill();
        line([[-0.3, 0.25], [-0.3, 1.0]], W); line([[-0.55, 0.5], [-0.05, 0.5]], W);
        break;
      case 21: // 세계: 월계관과 별
        for (let i = 0; i < 18; i++) {
          const a = (i / 18) * Math.PI * 2;
          c.save(); c.translate(Math.cos(a) * u * 0.62, Math.sin(a) * u * 0.95); c.rotate(a + Math.PI / 2);
          c.beginPath(); c.ellipse(0, 0, u * 0.08, u * 0.2, 0.5, 0, Math.PI * 2); c.fillStyle = i % 2 ? G : '#9be3a0'; c.fill(); c.restore();
        }
        star(0, 0, u * 0.38, 5, 0.45, W);
        for (const [x, y] of [[-1.05, -1.05], [1.05, -1.05], [-1.05, 1.05], [1.05, 1.05]]) star(x * u, y * u, u * 0.12, 4, 0.4, G2);
        break;
      default: { // 마이너 56장: 무늬 × 숫자, 인물 카드는 무늬 + 인물 표시
        const m = idx - 22, suit = Math.floor(m / 14), rank = m % 14;
        const sym = (x, y, s) => {
          c.save(); c.translate(x, y); c.lineWidth = Math.max(1, s * 0.1);
          if (suit === 0) { // 완드: 잎이 돋은 막대
            c.lineWidth = Math.max(1.2, s * 0.16); c.strokeStyle = '#c98b4a';
            c.beginPath(); c.moveTo(0, s); c.lineTo(0, -s); c.stroke();
            for (const d of [-1, 1]) { c.beginPath(); c.ellipse(d * s * 0.2, -s * 0.55 + d * s * 0.15, s * 0.1, s * 0.22, d * 0.8, 0, Math.PI * 2); c.fillStyle = '#9be3a0'; c.fill(); }
            circle(0, -s, s * 0.12, G2);
          } else if (suit === 1) { // 컵: 잔
            c.beginPath(); c.moveTo(-s * 0.6, -s * 0.7); c.lineTo(s * 0.6, -s * 0.7);
            c.quadraticCurveTo(s * 0.6, s * 0.1, 0, s * 0.15); c.quadraticCurveTo(-s * 0.6, s * 0.1, -s * 0.6, -s * 0.7);
            c.fillStyle = B; c.fill(); c.strokeStyle = G; c.stroke();
            c.beginPath(); c.moveTo(0, s * 0.15); c.lineTo(0, s * 0.75); c.stroke();
            c.beginPath(); c.ellipse(0, s * 0.8, s * 0.38, s * 0.12, 0, 0, Math.PI * 2); c.fillStyle = G; c.fill();
          } else if (suit === 2) { // 소드: 칼
            c.beginPath(); c.moveTo(0, -s); c.lineTo(s * 0.13, -s * 0.8); c.lineTo(s * 0.13, s * 0.35); c.lineTo(-s * 0.13, s * 0.35); c.lineTo(-s * 0.13, -s * 0.8); c.closePath();
            c.fillStyle = '#dfe8f5'; c.fill();
            c.strokeStyle = G; c.lineWidth = Math.max(1.2, s * 0.14);
            c.beginPath(); c.moveTo(-s * 0.4, s * 0.38); c.lineTo(s * 0.4, s * 0.38); c.stroke();
            c.strokeStyle = '#c98b4a'; c.beginPath(); c.moveTo(0, s * 0.42); c.lineTo(0, s * 0.85); c.stroke();
            circle(0, s * 0.92, s * 0.1, G);
          } else { // 펜타클: 별을 새긴 금화
            circle(0, 0, s * 0.62, G2, G);
            star(0, 0, s * 0.48, 5, 0.38, '#7a4a00');
          }
          c.restore();
        };
        if (rank === 0) { // 에이스: 빛나는 하나
          for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; line([[Math.cos(a) * 0.95, Math.sin(a) * 0.95], [Math.cos(a) * (i % 2 ? 1.15 : 1.3), Math.sin(a) * (i % 2 ? 1.15 : 1.3)]], G2); }
          sym(0, 0, u * 0.85);
        } else if (rank <= 9) { // 2~10: 개수만큼 줄지어
          const rows = [[1, 1], [1, 1, 1], [2, 2], [2, 1, 2], [2, 2, 2], [2, 3, 2], [3, 2, 3], [3, 3, 3], [3, 4, 3]][rank - 1];
          const cw = (2.6 * u) / Math.max(...rows), rh = (2.6 * u) / rows.length;
          const sz = Math.min(cw * 0.42, rh * 0.42);
          rows.forEach((k, r) => {
            for (let j = 0; j < k; j++) sym((j - (k - 1) / 2) * cw, (r - (rows.length - 1) / 2) * rh, sz);
          });
        } else { // 인물 카드: 위에 인물 표시, 아래에 무늬
          sym(0, u * 0.4, u * 0.72);
          const by = -u * 0.85;
          if (rank === 10) figure(0, by + u * 0.25, u * 0.42);
          else if (rank === 11) { // 기사: 방패
            c.beginPath(); c.moveTo(-u * 0.4, by - u * 0.35); c.lineTo(u * 0.4, by - u * 0.35); c.lineTo(u * 0.4, by + u * 0.05);
            c.quadraticCurveTo(u * 0.35, by + u * 0.35, 0, by + u * 0.5); c.quadraticCurveTo(-u * 0.35, by + u * 0.35, -u * 0.4, by + u * 0.05); c.closePath();
            c.fillStyle = 'rgba(246,215,122,0.35)'; c.fill(); c.strokeStyle = G; c.stroke();
            line([[0, by / u - 0.25], [0, by / u + 0.38]], G); line([[-0.28, by / u - 0.02], [0.28, by / u - 0.02]], G);
          } else if (rank === 12) { // 여왕: 둥근 왕관
            c.beginPath(); c.moveTo(-u * 0.5, by + u * 0.25); c.lineTo(-u * 0.5, by - u * 0.05);
            for (let i = 0; i < 4; i++) { const x0 = -0.5 + i * 0.25; c.quadraticCurveTo((x0 + 0.125) * u, by - u * 0.45, (x0 + 0.25) * u, by - u * 0.05); }
            c.lineTo(u * 0.5, by + u * 0.25); c.closePath(); c.fillStyle = G; c.fill();
            for (const x of [-0.25, 0, 0.25]) circle(x * u, by + u * 0.08, u * 0.06, '#ff8fb1');
          } else crown(0, by, 0.55); // 왕: 뾰족한 왕관
        }
        break;
      }
    }
  }

  fortuneEl.addEventListener('pointerdown', e => e.stopPropagation());
  // 끝난 뒤 버튼: 다시 시작하기 / 처음 화면
  function onEndButton(e) {
    const b = e.target.closest('[data-end]');
    e.stopPropagation();
    if (!b) return;
    if (b.dataset.end === 'next') nextCard();
    else if (b.dataset.end === 'summary') { if (tarot && tarot.drawn) { removeBroken(); showSummary(); } }
    else if (b.dataset.end === 'review') { if (tarot && tarot.drawn) showCard(Number(b.dataset.at), true); }
    else if (b.dataset.end === 'final') { if (finalPending) { finalists = finalPending.slice(); startDrop(); } }
    else if (b.dataset.end === 'again') { finalists = null; startDrop(); }   // 다시 시작하기: 처음 고른 동물 전체로
    else openTitle();
  }
  resultEl.addEventListener('pointerdown', e => { if (e.target.closest('[data-end]')) e.stopPropagation(); });
  resultEl.addEventListener('click', onEndButton);
  fortuneEl.addEventListener('click', onEndButton);
  const endBar = document.getElementById('endBar');
  endBar.addEventListener('pointerdown', e => e.stopPropagation());
  endBar.addEventListener('click', onEndButton);

  // 결과 효과음
  // 북 치는 소리 하나: 낮은 음이 살짝 높게 시작해 금방 내려앉음 (휴대폰 스피커에서도 들리게 세모파 + 저역 통과)
  function thump(freq, dur, vol) {
    if (!settings.sound || !actx || actx.state !== 'running') return;
    const out = audioChain(), now = actx.currentTime;
    const o = actx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(freq * 1.5, now);
    o.frequency.exponentialRampToValueAtTime(freq, now + 0.06);
    const f = actx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 900;
    const g = actx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(vol, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    o.connect(f).connect(g).connect(out);
    o.start(now); o.stop(now + dur + 0.02);
  }
  function jingle(tone) {
    // 결과 소리 = 시작 소리와 같은 소리 (낮은 같은 음 두 번). 누가 이겼든 같은 소리
    goSound();
  }



  function drawFloorCount() {
    if (mode === 1 || mode === 2) return;   // 동전 대결은 결과 글씨로 동물별 개수를 보여 줌
    if (mode === 3 || isNewMode()) return;   // 운세 모드는 아래 풀이 카드로 보여 줌
    // 가로 화면: 아래 '다시 시작하기' 버튼과 겹치지 않게 조금 작고 위로
    const land = hud.classList.contains('land');
    const size = land ? H * 0.32 : Math.min(W * 0.6, H * 0.4);
    const cx = W / 2, cy = land ? H * 0.47 : H / 2;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `800 ${size}px system-ui, -apple-system, "Malgun Gothic", sans-serif`;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillText(String(finalCount), cx + size * 0.015, cy + size * 0.02);
    ctx.fillStyle = 'rgba(210,255,230,0.28)';
    ctx.fillText(String(finalCount), cx, cy);
    ctx.font = `700 ${size * 0.22}px system-ui, -apple-system, "Malgun Gothic", sans-serif`;
    ctx.fillText(mode === 1 ? tr(`개 · 평균 ${settings.coins / 2}`, `coins · avg ${settings.coins / 2}`) : tr('개', 'coins'), cx, cy + size * 0.62);
    ctx.restore();
  }


  function renderDev() {
    ctx.save();
    ctx.font = `bold ${Math.max(10, R * 0.5)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    coins.forEach((c, i) => {
      ctx.fillStyle = 'rgba(0,0,0,0.8)';
      ctx.fillText(String(i), c.x - viewX, c.y - viewY);
    });

    // 상자 전체 미니맵 (오른쪽 아래)
    const mapW = Math.min(W * 0.4, 260);
    const scale = mapW / BW;
    const mapH = BH * scale;
    const mx = W - mapW - 10, my = H - mapH - 54;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(mx, my, mapW, mapH);
    ctx.strokeStyle = '#ff5a5a';
    ctx.lineWidth = 2;
    ctx.strokeRect(mx, my, mapW, mapH);
    ctx.strokeStyle = '#7fd7ff';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(mx + viewX * scale, my + viewY * scale, W * scale, H * scale);
    ctx.fillStyle = '#ffd34d';
    for (const c of coins) {
      ctx.beginPath();
      ctx.arc(mx + c.x * scale, my + c.y * scale, Math.max(1.5, R * scale), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // ───────────────────────── 터치 / 마우스 ─────────────────────────
  let lastTapTime = 0, lastTapX = 0, lastTapY = 0;
  let downTime = 0, downX = 0, downY = 0, moved = false;
  let phoneDrag = null;   // PC: 휴대폰 모형을 잡고 흔들기
  let coinDrag = null;    // 끝난 뒤 동전 치우기

  function toGame(e) {
    const { ox, oy } = phoneOffset();
    return { x: e.clientX - screenRect.x - ox + viewX, y: e.clientY - screenRect.y - oy + viewY };
  }

  function pointInPhone(e) {
    const { ox, oy } = phoneOffset();
    const x = e.clientX - ox, y = e.clientY - oy;
    return x >= bodyRect.x && x <= bodyRect.x + bodyRect.w && y >= bodyRect.y && y <= bodyRect.y + bodyRect.h;
  }

  let tapCoin = null;   // 타로: 누르기 시작한 동전
  let pointerDownNow = false;
  const shakeTrack = { x: 0, y: 0, dir: 0, flips: 0, t0: 0 };
  canvas.addEventListener('pointerdown', e => {
    e.preventDefault();
    initAudio();
    downTime = performance.now(); downX = e.clientX; downY = e.clientY; moved = false; pointerDownNow = true; shakeTrack.x = e.clientX; shakeTrack.y = e.clientY; shakeTrack.dir = 0; shakeTrack.flips = 0;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* 무시 */ }

    if (state === 'shaking') {
      if (frameMode && input.name === 'space') {
        if (pointInPhone(e)) {
          phoneDrag = { x: e.clientX, y: e.clientY };
          input.drag = { x: 0, y: 0 };
        }
      }
      pointerHeld = true;   // PC도 휴대폰처럼 누르고 있는 동안 흔들림
    } else if (state === 'play') {
      if (mode !== 7) playDown(e);
    } else if (tarotPicking()) {
      // 타로: 짧게 누르면 고르기(손을 뗄 때), 끌면 동전을 옮겨 아래 동전을 꺼낼 수 있음 (가운데 동전은 끌 수 없음)
      tapCoin = tarotCoinAt(toGame(e));
      // 동전이 없는 곳(또는 틀)을 잡고 끌면 휴대폰을 잡고 흔드는 것 (PC): 코인이 섞인다
      if (!tapCoin && !reveal) {
        if (frameMode && input.name === 'space' && pointInPhone(e)) { phoneDrag = { x: e.clientX, y: e.clientY }; input.drag = { x: 0, y: 0 }; }
        pointerHeld = true;   // 빈 곳을 누르고 있는 동안 계속 흔들림
      }
      if (tapCoin && tapCoin !== keyCoin && !(reveal && reveal.opened)) {
        const p = toGame(e);
        coinDrag = { coin: tapCoin, dx: tapCoin.x - p.x, dy: tapCoin.y - p.y, samples: [{ t: downTime, x: tapCoin.x, y: tapCoin.y }] };
      }
    } else if ((state === 'stopped' && !settle && !reveal) || state === 'ready') {
      const p = toGame(e);
      for (let i = coins.length - 1; i >= 0; i--) {
        const c = coins[i];
        if (Math.hypot(c.x - p.x, c.y - p.y) <= R * 1.15) {
          coins.splice(i, 1); coins.push(c);   // 맨 위로
          c.fly = false; c.vx = 0; c.vy = 0;
          coinDrag = { coin: c, dx: c.x - p.x, dy: c.y - p.y, samples: [{ t: downTime, x: c.x, y: c.y }] };
          break;
        }
      }
    }
  });

  canvas.addEventListener('pointermove', e => {
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 12) moved = true;
    if (phoneDrag) {
      const k = phonePxPerM * PHONE_VISUAL;
      const lim = 0.09;
      input.drag = {
        x: Math.max(-lim, Math.min(lim, (e.clientX - phoneDrag.x) / k)),
        y: Math.max(-lim, Math.min(lim, (e.clientY - phoneDrag.y) / k)),
      };
    }
    if (state === 'play' && mode !== 7) playMove(e);
    // 타로: 동전을 잡고 좌우·상하로 빠르게 휙휙 흔들면, 동전 하나 옮기기가 아니라 '폰을 잡고 흔들기'로 바뀐다
    if (coinDrag && tarotPicking() && !phoneDrag) {
      const nowT = performance.now(), sp = shakeTrack;
      const dx = e.clientX - sp.x, dy = e.clientY - sp.y;
      if (Math.hypot(dx, dy) > 14) {
        const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : -1) : (dy > 0 ? 2 : -2);
        if (sp.dir && dir === -sp.dir) { sp.flips = nowT - sp.t0 < 700 ? sp.flips + 1 : 1; sp.t0 = nowT; }
        else if (!sp.dir) sp.t0 = nowT;
        sp.dir = dir; sp.x = e.clientX; sp.y = e.clientY;
        if (sp.flips >= 2) {
          coinDrag = null; tapCoin = null; pointerHeld = true; sp.flips = 0;
          if (frameMode && input.name === 'space') { phoneDrag = { x: e.clientX, y: e.clientY }; input.drag = { x: 0, y: 0 }; }
        }
      }
    }
    if (coinDrag) {
      const p = toGame(e);
      const c = coinDrag.coin;
      // 끌어도 화면 밖으로는 못 나간다
      c.x = Math.min(Math.max(p.x + coinDrag.dx, viewX + R), viewX + W - R);
      c.y = Math.min(Math.max(p.y + coinDrag.dy, viewY + R), viewY + H - R);
      keepOutOfMenu(c, false);
      const now = performance.now();
      coinDrag.samples.push({ t: now, x: c.x, y: c.y });
      while (coinDrag.samples.length > 2 && now - coinDrag.samples[0].t > 100) coinDrag.samples.shift();
    }
  });

  const endPointer = e => {
    pointerDownNow = false;
    const wasHeld = pointerHeld;
    pointerHeld = false;
    if (phoneDrag) { phoneDrag = null; if (input.name === 'space') input.drag = null; }
    const tapped = coinDrag && coinDrag.tapped;
    if (coinDrag) {
      const c = coinDrag.coin;
      const s = coinDrag.samples;
      const a = s[0], b = s[s.length - 1];
      const dt = (b.t - a.t) / 1000;
      if (dt > 0.01) {
        const vx = (b.x - a.x) / dt, vy = (b.y - a.y) / dt;
        if (Math.hypot(vx, vy) > minDim * 0.8) { c.vx = vx; c.vy = vy; c.fly = true; }
      }
      coinDrag = null;
    }
    if (e.type !== 'pointerup') return;
    const now = performance.now();
    const isTap = now - downTime < 350 && !moved;
    if (state === 'play') { lastTapTime = 0; if (mode === 7) { if (!moved) lottoTap(e); } else playUp(e, isTap, tapped); return; }
    if (tarotPicking()) {   // 타로 고르는 중에는 두 번 눌러 새로 떨어뜨리기를 쓰지 않는다
      const c = tapCoin; tapCoin = null; lastTapTime = 0;
      if (c && !moved) selectTarotCoin(c);   // 천천히 눌러도 고름
      return;
    }
    if (state === 'shaking' && mode === 1 && isTap) { startToss(); lastTapTime = 0; return; }
    if (state === 'shaking' && mode === 4 && isTap && !shakenOnce && autoShake <= 0) { autoShake = 1.5; lastTapTime = 0; return; }
    if (!isTap || (wasHeld && state === 'shaking')) { lastTapTime = 0; return; }
    if (state === 'ready') { lastTapTime = 0; if (canStartRound()) startRound(); return; }   // 시작은 한 번 클릭/터치
    if (now - lastTapTime < DOUBLE_TAP_MS && Math.hypot(e.clientX - lastTapX, e.clientY - lastTapY) < 60) {
      lastTapTime = 0;
      if (state === 'ready' || state === 'stopped') startRound();
    } else {
      lastTapTime = now; lastTapX = e.clientX; lastTapY = e.clientY;
    }
  };
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);

  // iOS 센서 권한은 click/touchend 안에서 요청해야 한다
  const askMotion = () => { if (input.name === 'motion') input.requestPermission(); initAudio(); };
  window.addEventListener('touchend', askMotion, { passive: true });
  window.addEventListener('click', askMotion);

  // 확대/메뉴/스크롤 막기
  document.addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('gesturestart', e => e.preventDefault());
  document.addEventListener('dblclick', e => e.preventDefault());
  document.addEventListener('touchmove', e => { if (!e.target.closest || !e.target.closest('#helpList, .scroll, .fc-scroll, .zod-grid, #tossList, input[type=range]')) e.preventDefault(); }, { passive: false });

  window.addEventListener('keydown', e => {
    if (isTyping(e)) return;   // 코인·세트 이름을 적는 중
    initAudio();
    if (e.repeat) return;
    if (e.code === 'KeyD') { devMode = !devMode; hudCache = ''; updateHud(); }
    else if (e.code === 'KeyF') toggleFullscreen();
    else if (e.code === 'Enter' && ((state === 'ready' && canStartRound()) || state === 'stopped')) startRound();
    else if (e.code === 'Enter' && state === 'title' && !panels.title.hidden) enterGame();
    else if (e.code === 'Escape') { if (state === 'title') showPanel('title'); else if (state === 'ready' || state === 'stopped' || state === 'play') openTitle(); }
  });

  // ───────────────────────── 전체 화면 / 화면 꺼짐 방지 ─────────────────────────
  // 세로 화면 고정 (설정). 브라우저가 화면 방향 잠금을 지원하면 잠그고(안드로이드: 전체 화면이나 홈 화면 앱일 때),
  // 지원하지 않으면(아이폰 등) 가로로 돌렸을 때 '세로로 돌려 주세요' 안내로 막는다
  var orientLocked = false;   // var: 화면 크기 계산(맨 처음)에서도 쓰므로
  function applyOrientationLock(fromTap) {
    const so = screen.orientation;
    if (!settings.portrait) {
      orientLocked = false;
      if (so && so.unlock) { try { so.unlock(); } catch (e) { /* 무시 */ } }
      updateRotateTip();
      return;
    }
    const tryLock = () => {
      if (!so || !so.lock) { updateRotateTip(); return; }
      try {
        so.lock('portrait').then(() => { orientLocked = true; updateRotateTip(); }).catch(() => { orientLocked = false; updateRotateTip(); });
      } catch (e) { orientLocked = false; updateRotateTip(); }
    };
    // 안드로이드 브라우저는 전체 화면일 때만 잠글 수 있어서, 누른 순간이면 전체 화면을 먼저 요청
    if (fromTap && input.name === 'motion' && !document.fullscreenElement && document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(tryLock, tryLock);
    } else tryLock();
  }
  function updateRotateTip() {
    const tip = document.getElementById('rotateTip');
    if (!tip) return;
    tip.hidden = !(settings.portrait && !orientLocked && !frameMode && W > H);
  }
  // 전체 화면은 브라우저가 화면을 누른 순간에만 허용한다. 처음 누를 때, 그리고 다른 창(인터넷 사진 선택 등)에 다녀와서 풀렸을 때 다음 누름에서 다시 들어간다
  let wantFs = true;   // 휴대폰에서는 처음 화면을 누를 때부터 전체 화면 (사용자가 직접 끈 경우만 예외)
  document.addEventListener('fullscreenchange', () => { if (document.fullscreenElement) wantFs = true; if (settings.portrait) applyOrientationLock(false); });
  document.addEventListener('pointerup', () => {
    if (!wantFs || input.name !== 'motion' || document.fullscreenElement || document.webkitFullscreenElement) return;
    const el = document.documentElement, fn = el.requestFullscreen || el.webkitRequestFullscreen;
    if (fn) { try { const pr = fn.call(el, { navigationUI: 'hide' }); if (pr && pr.catch) pr.catch(() => {}); } catch (e) { /* 지원 안 함 */ } }
  }, true);

  function requestFullscreenIfMobile() {
    if (input.name !== 'motion') return;
    const el = document.documentElement;
    if (document.fullscreenElement || document.webkitFullscreenElement) return;
    const fn = el.requestFullscreen || el.webkitRequestFullscreen;
    if (fn) { try { const p = fn.call(el, { navigationUI: 'hide' }); if (p && p.then) p.then(() => { if (settings.portrait) applyOrientationLock(false); }, () => {}); } catch (e) { /* 지원 안 함 */ } }
  }

  function toggleFullscreen() {
    if (document.fullscreenElement) { wantFs = false; document.exitFullscreen().catch(() => {}); return; }
    const el = document.documentElement;
    if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
  }

  let wakeLock = null;
  async function requestWakeLock() {
    try {
      if ('wakeLock' in navigator && !wakeLock) {
        wakeLock = await navigator.wakeLock.request('screen');
        wakeLock.addEventListener('release', () => { wakeLock = null; });
      }
    } catch (e) { wakeLock = null; }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && state !== 'ready') requestWakeLock();
  });

  // ───────────────────────── 크기 변화 감지 ─────────────────────────
  let resizeQueued = false;
  const queueResize = () => {
    if (resizeQueued) return;
    resizeQueued = true;
    requestAnimationFrame(() => { resizeQueued = false; resize(); });
  };
  window.addEventListener('resize', queueResize);
  // 키보드가 올라오면: 레이아웃은 그대로 두고, 가려지는 만큼 아래 여백을 늘려 입력칸이 보이게 스크롤한다
  const kbPad = () => {
    const vv = window.visualViewport;
    const kb = typingNow() && vv ? Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)) : 0;
    document.documentElement.style.setProperty('--kb', kb + 'px');
    return kb;
  };
  const revealInput = () => {
    kbPad();
    const e = document.activeElement;
    if (typingNow() && e.scrollIntoView) e.scrollIntoView({ block: 'center', behavior: 'smooth' });
    if (window.scrollX || window.scrollY) window.scrollTo(0, 0);
  };
  document.addEventListener('focusin', () => { document.documentElement.classList.toggle('typing', typingNow()); setTimeout(revealInput, 250); setTimeout(revealInput, 600); });
  document.addEventListener('focusout', () => setTimeout(() => { document.documentElement.classList.toggle('typing', typingNow()); kbPad(); if (window.scrollX || window.scrollY) window.scrollTo(0, 0); queueResize(); }, 150));
  if (window.visualViewport) window.visualViewport.addEventListener('resize', () => { if (typingNow()) revealInput(); });
  window.addEventListener('orientationchange', () => setTimeout(queueResize, 150));
  if (window.visualViewport) window.visualViewport.addEventListener('resize', queueResize);
  if (screen.orientation && screen.orientation.addEventListener) screen.orientation.addEventListener('change', queueResize);

  // ───────────────────────── 메인 루프 ─────────────────────────
  let lastFrame = performance.now();
  let accumulator = 0;
  let frameCount = 0;

  function frame(now) {
    let dt = (now - lastFrame) / 1000;
    lastFrame = now;
    if (dt > 0.1) dt = 0.1;     // 탭 전환 등으로 멈췄다 돌아온 경우

    update(now / 1000, dt);
    updateSparks(dt);

    if (state === 'countdown' || state === 'shaking') {
      accumulator += dt;
      while (accumulator >= DT) {
        physicsStep(lastAccel.x, lastAccel.y);
        accumulator -= DT;
      }
    } else {
      accumulator = 0;
    }

    if (devMode && (frameCount++ % 6 === 0)) { hudCache = ''; updateHud(); }
    // 타로 풀이가 화면을 다 덮고 있으면 뒤의 동전은 안 보이므로 그리지 않음 (휴대폰에서 버튼·스크롤이 굼뜨지 않게)
    const covered = !frameMode && !fortuneEl.hidden && (fortuneEl.classList.contains('art-bg') || fortuneEl.classList.contains('full'));
    if (!covered) render();
    requestAnimationFrame(frame);
  }

  // ───────────────────────── 초기 화면 / 설정 / 도움말 ─────────────────────────
  let coinReturn = null;   // '내 코인'을 '선택항목 고르기'에서 열었으면 'zodiac' (이전 화면이 그리로 돌아온다)
  function showPanel(name) {
    if (name !== 'coin') coinReturn = null;
    for (const k in panels) panels[k].hidden = k !== name;
    if (name === 'settings') refreshSettings();
  }

  function openTitle() {
    finalists = null;
    stopMusic();
    clearResult();
    state = 'title';
    coinDrag = null; settle = null; drop = null;
    mem = null; hid = null; lotto = null; autoShake = 0; nextStage = false;   // 새 게임의 과녁·표시가 첫 화면 배경에 남지 않게
    coins = [];   // 초기 화면은 빈 바닥
    menu.hidden = false;
    showPanel('title');
    updateHud();
  }

  // 동전 대결: 쓸 동전 고르기 (고른 개수 = 사람 수)
  // 선택항목 고르기는 두 단계: 첫 화면은 내가 만든 선택세트의 제목만, 제목을 누르면 다음 화면에서 그 세트의 코인을 고른다
  let zodView = null;   // null = 선택세트 목록 · 'user:세트id' = 그 세트의 코인 고르기
  function refreshZodiac(rebuild) {
    const all = custom.sets.map(userSetOf);
    const set = zodView ? all.find(b => b.key === zodView) || null : null;
    if (zodView && !set) zodView = null;
    const items = set ? set.items() : [];
    const mine = new Set(items.map(String));
    settings.zodiac = settings.zodiac.filter(z => mine.has(String(z)));   // 이 세트의 코인만 고를 수 있다
    document.getElementById('setTabs').innerHTML = '';
    document.getElementById('zodTitle').textContent = set ? (set.user && userSetById(set.user) && userSetById(set.user).name ? userSetById(set.user).name : nm(set)) : tr('선택항목 고르기', 'Choose items');
    document.querySelector('#zodiacPanel .zod-tip').textContent = set ? tr('코인을 눌러 고르세요. 2~12개를 고를 수 있어요.', 'Tap coins to pick them. You can pick 2 to 12.') : tr('선택세트를 고르세요. 제목을 누르면 코인을 고르는 화면이 열려요.', 'Pick a set. Tap its title to choose coins.');
    const grid = document.getElementById('zodiacGrid');
    const gkey = (set ? set.key : 'list') + ':' + items.join(',') + ':' + all.map(b => b.key + b.name).join(',');
    if (rebuild || grid.dataset.set !== gkey) {
      grid.dataset.set = gkey;
      grid.classList.toggle('sets', !set);
      if (!set) {
        grid.innerHTML = `<h3 class="pick-head">${tr('내가 만든 선택세트', 'My sets')}</h3><div class="set-list">` + all.map(b => {
          const its = b.items(), f = its[0];
          return `<button type="button" class="btn sub set-btn" data-act="zodOpen" data-set="${esc(b.key)}"><span class="set-ic">${f === undefined ? '<em class="zi ic empty">＋</em>' : playerIcon(f)}</span><b>${esc(nm(b))}</b><small>${tr(`${its.length}개`, `${its.length} coins`)} ›</small></button>`;
        }).join('') + `<button type="button" class="btn primary wide" data-act="zodAddSet">${tr('＋ 새 선택세트 만들기', '＋ New set')}</button></div>`;
      } else {
        grid.innerHTML = items.length ? items.map(id => {
          const v = coinVisual(id);
          const icon = typeof v === 'string' && v.startsWith('pack:') ? liveFaceIcon(v.slice(5), esc(playerName(id))) : playerIcon(id);
          return `<button type="button" class="zod" data-act="zod" data-zod="${esc(id)}" style="--zc:${coinColor(id)}"><i>${icon}</i><span>${esc(playerName(id))}</span></button>`;
        }).join('') : `<p class="pick-note">${tr('이 선택세트에는 코인이 없어요. "코인 편집"에서 코인을 넣어 주세요.', 'This set has no coins. Add some with "Edit coins".')}</p>`;
      }
    }
    startFaceIcons();
    const sel = settings.zodiac, n = sel.length;
    grid.querySelectorAll('.zod').forEach(b => b.classList.toggle('on', sel.map(String).includes(b.dataset.zod)));
    const dBtn = document.getElementById('zodDelBtn'), eBtn = document.getElementById('zodEditBtn'), go = document.getElementById('zodiacGo'), cnt = document.getElementById('zodiacCount');
    dBtn.hidden = eBtn.hidden = go.hidden = cnt.hidden = !set;
    document.getElementById('zodSetBtns').hidden = !set; document.getElementById('zodListBtns').hidden = !!set;
    if (set) {
      if (zodDelArm !== set.user) zodDelArm = null;
      dBtn.querySelector('b').textContent = zodDelArm ? tr('한 번 더 누르면 지워요', 'Tap again to delete') : tr('삭제하기', 'Delete');
      const [lo] = pickRange();
      go.disabled = n < lo;
      cnt.textContent = n < lo ? tr('2개 이상 골라 주세요', 'Pick 2 or more') : tr(`${n}개 골랐어요 · ${n}인용`, `${n} picked · ${n} players`);
    }
  }

  // 코인 고르는 화면: 몇 개까지 고를 수 있는지 [최소, 최대]
  const pickRange = () => [2, 12];
  let zodDelArm = null;
  // 짝 맞추기 설정 화면
  function refreshMemo() {
    const locked = settings.memStage > memMaxStage();
    document.getElementById('memStageVal').textContent = (locked ? '🔒 ' : '') + tr(`${settings.memStage}단계 · ${settings.memPairs}짝`, `Stage ${settings.memStage} · ${settings.memPairs} pairs`);
    document.querySelectorAll('#memoPanel [data-act="memStage"]').forEach(b => { b.disabled = Number(b.dataset.d) < 0 ? settings.memStage <= 1 : settings.memStage >= MEM_STAGE_MAX; });
    const go = document.querySelector('#memoPanel [data-act="memGo"]');
    go.disabled = locked;
    const note = document.getElementById('memLock');
    note.hidden = !locked;
    note.textContent = memMaxStage() < 1
      ? tr(`짝 맞추기는 코인이 6종 이상 필요해요. 지금 쓸 수 있는 코인은 ${allCoinIds().length}종이에요. 내 코인에서 내가 만든 선택세트에 코인을 늘리면 할 수 있어요.`,
        `Memory Match needs at least 6 kinds of coins. You have ${allCoinIds().length}. Add coins to your own set in My coins.`)
      : tr(`이 단계는 코인이 ${settings.memPairs}종 필요해요. 지금 쓸 수 있는 코인은 ${allCoinIds().length}종이라 ${memMaxStage()}단계까지 할 수 있어요. 내가 만든 선택세트에 코인을 늘리면 단계가 올라가요.`,
        `This stage needs ${settings.memPairs} kinds of coins. You have ${allCoinIds().length}, enough for stage ${memMaxStage()}. Add coins to your own set to unlock more.`);
    document.querySelectorAll('#memoPanel [data-act="memPlayers"]').forEach(b => b.classList.toggle('on', Number(b.dataset.v) === settings.memPlayers));
  }
  function refreshHide() {
    const hm = hideMaxStage();
    if (hm >= 1 && settings.hideStage > hm) settings.hideStage = hm;
    const hl = document.getElementById('hideLock'), hg = document.querySelector('#hidePanel [data-act="hideGo"]');
    if (hg) hg.disabled = hm < 1;
    if (hl) {
      hl.hidden = !(hm < HIDE_MAX_STAGE);
      hl.textContent = hm < 1 ? tr(`숨은 코인 찾기는 코인이 2종 이상 필요해요. 지금 쓸 수 있는 코인은 ${allCoinIds().length}종이에요.`, `This game needs at least 2 kinds of coins. You have ${allCoinIds().length}.`)
        : tr(`지금 쓸 수 있는 코인은 ${allCoinIds().length}종이라 ${hm}단계까지 할 수 있어요. 내가 만든 선택세트에 코인을 늘리면 단계가 올라가요.`, `You have ${allCoinIds().length} kinds of coins, enough for stage ${hm}. Add coins to your own set to unlock more.`);
    }
    document.getElementById('hideStageVal').textContent = tr(`${settings.hideStage}단계 · ${settings.hideStage}개`, `Stage ${settings.hideStage} · ${settings.hideStage} coin${settings.hideStage > 1 ? 's' : ''}`);
    document.querySelectorAll('#hidePanel [data-act="hideStage"]').forEach(b => { b.disabled = Number(b.dataset.d) < 0 ? settings.hideStage <= 1 : settings.hideStage >= Math.max(1, hm); });
  }
  function enterGame() {
    initAudio();
    if (input.name === 'motion') input.requestPermission();
    menu.hidden = true;
    requestFullscreenIfMobile();
    startDrop();
  }

  // 물리 옵션 조절 막대 만들기
  const coinsInput = document.getElementById('coinsInput');
  const coinsVal = document.getElementById('coinsVal');
  coinsInput.addEventListener('input', () => {
    settings.coins = Number(coinsInput.value);
    coinsVal.textContent = settings.coins + tr('개', '');
  });
  coinsInput.addEventListener('change', saveSettings);

  // 순서: 동전 크기 → 동전 개수(HTML 쪽 항목) → 대기 시간 → 나머지
  function buildPhysControls() {
    const groups = { physRowsA: ['coinSize'], physRowsB: ['idle'], physRows: PHYS_DEFS.map(d => d.key).filter(k => k !== 'coinSize' && k !== 'idle') };
    for (const [id, keys] of Object.entries(groups)) {
      const box = document.getElementById(id);
      box.innerHTML = keys.map(k => PHYS_DEFS.find(x => x.key === k)).map(d => `
      <div class="row slider" data-key="${d.key}">
        <div class="sl-head"><span>${tr(d.label, d.en)}</span><b class="sl-val"></b></div>
        <input type="range" min="${d.min}" max="${d.max}" step="${d.step}" aria-label="${tr(d.label, d.en)}">
        <small>${tr(d.tip, d.tipEn)} · ${tr('기본값', 'default')} ${d.fmt(d.def)}</small>
      </div>`).join('');
      box.querySelectorAll('.slider').forEach(row => {
        const d = PHYS_DEFS.find(x => x.key === row.dataset.key);
        const inp = row.querySelector('input');
        inp.addEventListener('input', () => {
          P[d.key] = Number(inp.value);
          row.querySelector('.sl-val').textContent = d.fmt(P[d.key]);
          applyPhysChange(d.key);
        });
        inp.addEventListener('change', saveSettings);
      });
    }
  }

  function applyPhysChange(key) {
    if (key === 'coinSize') updateCoinRadius(true);
  }

  // 배경화면 고르기: 작은 미리보기
  const bgThumbs = {};
  function refreshBgShop() {
    const grid = document.getElementById('bgGrid');
    grid.innerHTML = `<button type="button" class="btn sub wide bg-motion" data-act="bgMotion"><b>${tr('움직이는 배경', 'Moving background')}: ${settings.bgMotion === false ? tr('꺼짐', 'Off') : tr('켜짐', 'On')}</b></button>` + BACKGROUNDS.map(b => {
      let th;
      if (b.seasons) th = `<span class="bg4">${SEASON_ORDER.map(k => `<img src="bg/${k}.jpg" alt="">`).join('')}</span>`;
      else if (b.photo) th = `<img src="${b.photo}" alt="">`;
      else { if (!bgThumbs[b.key]) bgThumbs[b.key] = makeBackground(b.key, 90, 150, 2).toDataURL(); th = `<img src="${bgThumbs[b.key]}" alt="">`; }
      return `<button type="button" class="pick${b.key === settings.bg ? ' on' : ''}" data-act="pickBg" data-bg="${b.key}">${th}<span>${nm(b)}</span></button>`;
    }).join('');
  }
  // 내 코인: 모은 코인은 고를 수 있고, 아직 못 모은 코인은 그림자와 남은 판 수
  const coinThumbs = {};
  function coinThumb(key) {
    // 얼굴 코인은 그림 파일을 그대로 보여 준다 (file://에서는 그림을 캔버스로 옮겨 저장할 수 없어서)
    if (packOf(key)) return `faces/${key.slice(5)}/idle.png`;
    if (!coinThumbs[key]) {
      const sp = makeCoinSprite(40, 2, key), cv = document.createElement('canvas');
      cv.width = cv.height = sp.canvas.width;
      const g = cv.getContext('2d'); g.drawImage(sp.canvas, 0, 0); g.drawImage(sp.sym, 0, 0); g.drawImage(sp.gloss, 0, 0);
      coinThumbs[key] = cv.toDataURL();
    }
    return coinThumbs[key];
  }
  // 내 코인: 기본 코인(고르기) / 세트 코인(구경) / 내가 만든 세트(만들기·고치기)
  // coinView: null = 목록 · 'set:key' = 세트 구경 · 'edit:세트id' = 내 세트 고치기
  //           'add:세트id' = 코인 넣기 (from: 가져오기 · icon: 아이콘 · emoji: 글자 · photo: 사진) · 'coin:세트id:코인id' = 코인 이름 바꾸기
  let coinView = null, addTab = 'auto', coinTab = 'web', delArm = null;
  const coinTile = (id, act, extra = '') => {
    const v = coinVisual(id);
    const icon = typeof v === 'string' && v.startsWith('pack:') ? liveFaceIcon(v.slice(5), esc(playerName(id))) : playerIcon(id);
    return `<${act ? 'button type="button"' : 'div'} class="pick coin view${act ? ' act' : ''}"${act ? ` ${act}` : ''}>${icon}<span>${esc(playerName(id))}</span>${extra}</${act ? 'button' : 'div'}>`;
  };
  const backBtn = () => '';   // 위쪽 '← 내 코인' 버튼은 없앰: 아래 '이전 화면' 버튼이 바로 이전 화면으로 돌아감
  // 이전 화면: 코인 고치기 → 세트 고치기(또는 코인 더하기 → 세트 고치기) → 목록 → 설정
  const coinParentView = v => {
    const [kind, a] = (v || '').split(':');
    if (!kind) return undefined;   // 목록: 설정으로
    if (kind === 'add' || kind === 'coin') return 'edit:' + a;
    return null;                   // 세트 구경·세트 고치기: 목록으로
  };
  const userSetById = id => custom.sets.find(s => s.id === id);
  // 화면(보기)이 바뀌면 스크롤을 맨 위로 되돌린다 (안 하면 짧은 화면에서 빈 화면으로 보임)
  let lastCoinViewKey = null;
  function refreshCoinShop() {
    refreshCoinShopInner();
    if (coinView !== lastCoinViewKey) {
      lastCoinViewKey = coinView;
      const top = () => document.querySelectorAll('#coinPanel .rows.scroll, #coinPanel #coinGrid').forEach(el => { el.scrollTop = 0; });
      top(); requestAnimationFrame(top);
    }
  }
  function refreshCoinShopInner() {
    const n = settings.rounds || 0;
    const grid = document.getElementById('coinGrid'), tip = document.getElementById('coinTip');
    const head = document.getElementById('coinHead');   // 위에 고정되는 줄 (돌아가기·탭 등). 아래 코인 칸만 스크롤
    head.innerHTML = '';
    requestAnimationFrame(startFaceIcons);
    const [view, a, b] = (coinView || '').split(':');
    const pickNote = tr('코인을 누르면 기본 코인으로 설정돼요 (동전 던지기·잔돈 맞추기에 나오는 동전)', 'Tap a coin to set it as your default coin (used in Coin Toss and Make Change)');
    if (view === 'set' && a === 'basic') {
      const next = COIN_SKINS.find(c => c.unlock > n);
      const cur0 = mySetCoin(), extraTotal = classicExtra().reduce((t, b2) => t + b2.items().length, 0);
      tip.innerHTML = tr(`클래식 코인 · ${COIN_SKINS.length + extraTotal}개<br>`, `Classic coins · ${COIN_SKINS.length + extraTotal}<br>`) + pickNote +
        (next ? tr(` · ${next.unlock - n}판 더 하면 새 코인이 열려요`, ` · Play ${next.unlock - n} more rounds to unlock a new coin`) : '');
      head.innerHTML = backBtn('coinSetBack', tr('← 내 코인', '← My coins'));
      grid.innerHTML = COIN_SKINS.map(c => {
        const open = n >= c.unlock;
        return `<button type="button" class="pick coin${mySetCoin() === null && c.key === skinKey() ? ' on' : ''}${open ? '' : ' locked'}" data-act="pickCoin" data-coin="${c.key}"${open ? '' : ' disabled'}>` +
          `<img src="${coinThumb(c.key)}" alt=""><span>${open ? nm(c) : `🔒 ${c.unlock}${tr('판', ' rounds')}`}</span></button>`;
      }).join('') + classicExtra().filter(b2 => b2.items().length).map(b2 => `<h3 class="pick-head">${esc(nm(b2))}</h3>` +
        b2.items().map(id => coinTile(id, `data-act="pickCoin" data-coin="${esc(String(id))}"`).replace('class="pick coin view act"', `class="pick coin view act${id === cur0 ? ' on' : ''}"`)).join('')).join('');
      return;
    }
    if (view === 'set') {
      const set = battleSets().find(x => x.key === coinView.slice(4));
      if (set) {
        const items = set.items(), cur = mySetCoin();
        tip.innerHTML = tr(`${esc(nm(set))} · ${items.length}개<br>`, `${esc(nm(set))} · ${items.length} coins<br>`) + pickNote;
        head.innerHTML = backBtn('coinSetBack', tr('← 내 코인', '← My coins'));
        grid.innerHTML = items.map(id => coinTile(id, `data-act="pickCoin" data-coin="${esc(String(id))}"`).replace('class="pick coin view act"', `class="pick coin view act${id === cur ? ' on' : ''}"`)).join('');
        return;
      }
    }
    const us = (view === 'edit' || view === 'add' || view === 'coin') && userSetById(a);
    if (view === 'edit' && us) {
      tip.innerHTML = tr('선택세트 이름과 코인 이름을 마음대로 정해요. 코인을 누르면 이름을 바꾸거나 뺄 수 있어요.<br>이 휴대폰(브라우저)에만 저장돼요.',
        'Name the set and its coins as you like. Tap a coin to rename or remove it.<br>Saved only on this device (browser).');
      head.innerHTML = backBtn('coinSetBack', tr('← 내 코인', '← My coins')) +
        `<label class="name-row"><span>${tr('선택세트 이름', 'Set name')}</span><input type="text" maxlength="20" data-inp="setName" data-set="${us.id}" value="${esc(us.name || '')}" placeholder="${tr('예: 점심 메뉴', 'e.g. Lunch menu')}"></label>` +
        `<h3 class="pick-head">${tr(`코인 ${us.coins.length}개`, `${us.coins.length} coins`)}</h3>`;
      grid.innerHTML = us.coins.filter(c => custom.coins[c]).map(c => coinTile('u:' + c, `data-act="coinEdit" data-set="${us.id}" data-coin="${c}"`).replace('class="pick coin view act"', `class="pick coin view act${mySetCoin() === 'u:' + c ? ' on' : ''}"`)).join('') +
        `<button type="button" class="pick coin add" data-act="coinAdd" data-set="${us.id}"><b>＋</b><span>${tr('코인 넣기', 'Add coins')}</span></button>` +
        `<button type="button" class="btn sub set-del" data-act="setDel" data-set="${us.id}"><b>${delArm === 'set:' + us.id ? tr('한 번 더 누르면 선택세트를 지워요', 'Tap again to delete the set') : tr('선택세트 지우기', 'Delete set')}</b></button>`;
      return;
    }
    if (view === 'coin' && us && custom.coins[b]) {
      const c = custom.coins[b];
      tip.innerHTML = tr('코인 이름을 정해요. 코인의 선택 결과에도 이 이름이 나와요.', 'Name this coin. The result shows this name too.');
      head.innerHTML = backBtn('coinEditBack', tr(`← ${esc(us.name || tr('내 선택세트', 'My set'))}`, `← ${esc(us.name || 'My set')}`), ` data-set="${us.id}"`);
      if (coinTab !== 'web' && coinTab !== 'photo' && coinTab !== 'classic') coinTab = 'web';
      const ctabs = [['web', tr('인터넷 사진', 'Online photo')], ['photo', tr('내 사진', 'My photo')], ['classic', tr('코인 선택', 'Pick a coin')]];
      let cbody = '';
      if (coinTab === 'web') {
        cbody = `<div class="g-row"><button type="button" class="btn sub" data-act="gSearch" data-coin="${b}"><b>${tr('인터넷 사진 선택', 'Pick a photo online')}</b></button>` +
          `<button type="button" class="btn sub" data-act="gPaste" data-coin="${b}"><b>${tr('사진 붙여넣기', 'Paste photo')}</b></button></div>` +
          `<p class="pick-note">${tr('구글에서 사진을 길게 눌러(PC는 오른쪽 클릭) "이미지 복사"를 누르고 이 앱으로 돌아오면 그 사진으로 바로 바뀌어요. 아이폰처럼 안 바뀌면 "사진 붙여넣기"를 눌러 주세요. 사진은 이 휴대폰에만 저장돼요.', 'On Google, long-press a photo (right-click on PC) and choose "Copy image", then come back: the coin changes right away. If not (e.g. iPhone), tap "Paste photo". Saved only on this device.')}</p>`;
      } else if (coinTab === 'photo') {
        cbody = `<label class="btn primary wide file-btn">${tr('사진 고르기', 'Choose a photo')}<input type="file" accept="image/*" data-inp="cphoto" data-coin="${b}" hidden></label>` +
          `<p class="pick-note">${tr('사진은 작게 줄여서 이 휴대폰(브라우저)에만 저장돼요. 어디로도 보내지 않아요.', 'Photos are shrunk and saved only on this device. They are never uploaded.')}</p>`;
      } else {
        const curBase = c.base !== undefined && c.base !== null ? String(c.base) : '';
        const onC = id => (curBase === String(id) ? ' on' : '');
        cbody = `<p class="pick-note">${tr('누르면 이 코인의 그림이 그 코인으로 바뀌어요. 이름은 그대로예요. 클래식 코인과 내가 만든 코인 중에서 고를 수 있어요.', 'Tap a coin to use its picture for this coin. The name stays. Pick from classic coins or coins you made.')}</p>` +
          COIN_SKINS.map(k => `<button type="button" class="pick coin view act${onC('skin:' + k.key)}" data-act="coinBase" data-coin="${b}" data-src="skin:${k.key}"><img class="zi" src="${coinThumb(k.key)}" alt=""><span>${esc(nm(k))}</span></button>`).join('') +
          classicExtra().filter(b2 => b2.items().length).map(b2 => `<h3 class="pick-head">${esc(nm(b2))}</h3>` + b2.items().map(id => coinTile(id, `data-act="coinBase" data-coin="${b}" data-src="${esc(String(id))}"`).replace('class="pick coin view act"', `class="pick coin view act${onC(id)}"`)).join('')).join('') +
          battleSets().filter(st => st.user).map(st => [st, st.items().filter(id => id !== 'u:' + b)]).filter(x => x[1].length).map(([st, ids]) => `<h3 class="pick-head">${esc(nm(st))}</h3>` + ids.map(id => coinTile(id, `data-act="coinBase" data-coin="${b}" data-src="${esc(String(id))}"`)).join('')).join('');
      }
      grid.innerHTML = `<div class="coin-big">${playerIcon('u:' + b)}</div>` +
        `<label class="name-row"><span>${tr('코인 이름', 'Coin name')}</span><input type="text" maxlength="16" data-inp="coinName" data-coin="${b}" value="${esc(c.name || '')}" placeholder="${tr('예: 짜장면', 'e.g. Noodles')}"></label>` +
        `<button type="button" class="btn sub wide${mySetCoin() === 'u:' + b ? ' on' : ''}" data-act="pickCoin" data-coin="u:${b}"><b>${mySetCoin() === 'u:' + b ? tr('✓ 기본 코인으로 설정됨', '✓ Set as default coin') : tr('기본 코인으로 설정', 'Set as default coin')}</b></button>` +
        `<div class="set-tabs add-tabs">${ctabs.map(([k, l]) => `<button type="button" class="set-tab${k === coinTab ? ' on' : ''}" data-act="coinTab" data-tab="${k}" data-coin="${b}">${l}</button>`).join('')}</div>` +
        cbody +
        `<button type="button" class="btn sub set-del" data-act="coinDel" data-set="${us.id}" data-coin="${b}"><b>${delArm === 'coin:' + b ? tr('한 번 더 누르면 이 코인을 빼요', 'Tap again to remove') : tr('이 코인 빼기', 'Remove this coin')}</b></button>`;
      return;
    }
    if (view === 'add' && us) {
      // 첫 화면: 이름 목록만 적어 글자 코인으로 만든다. 그림은 코인 하나씩 누른 둘째 화면에서 바꾼다
      tip.innerHTML = tr(`<b>${esc(us.name || tr('내 선택세트', 'My set'))}</b>에 코인을 넣어요 · 지금 ${us.coins.length}개`, `Add coins to <b>${esc(us.name || 'My set')}</b> · ${us.coins.length} now`);
      head.innerHTML = backBtn('coinEditBack', tr(`← ${esc(us.name || tr('내 선택세트', 'My set'))}`, `← ${esc(us.name || 'My set')}`), ` data-set="${us.id}"`) +
        `<p class="pick-note">${tr('코인 이름을 띄어쓰기나 쉼표로 나눠 적어요(띄어 쓴 이름은 쉼표로 나눠 주세요). 이름이 적힌 글자 코인으로 만들어지고, 만든 코인을 누르면 인터넷 사진·내 사진·클래식 코인으로 그림을 바꿀 수 있어요.', 'Type coin names separated by spaces or commas (use commas for names with spaces). They are made as text coins; tap a coin afterwards to change its picture to an online photo, your own photo or a classic coin.')}</p>`;
      grid.innerHTML = `<label class="name-row"><span>${tr('이름들', 'Names')}</span><textarea id="autoNames" rows="4" maxlength="400" placeholder="${tr('짜장면 짬뽕 탕수육', 'Noodles Pizza Burger')}"></textarea></label>` +
        `<button type="button" class="btn primary wide" data-act="addText" data-set="${us.id}">${tr('글자 코인으로 만들기', 'Make text coins')}</button>`;
      return;
    }
    coinView = null;
    tip.innerHTML = '';
    const setBtn = (b2, act, first0) => {
      const items = b2.items(), first = first0 !== undefined ? first0 : items[0];
      return `<button type="button" class="btn sub set-btn" ${act}><span class="set-ic">${first === undefined ? '<em class="zi ic empty">＋</em>' : first0 !== undefined ? first0 : playerIcon(first)}</span><b>${esc(nm(b2))}</b><small>${tr(`${items.length}개`, `${items.length} coins`)} ›</small></button>`;
    };
    const cur = mySetCoin(), curName = cur !== null ? coinName(cur) : nm(COIN_SKINS.find(c => c.key === skinKey()));
    const curIcon = cur !== null ? playerIcon(cur) : `<img class="zi" src="${coinThumb(skinKey())}" alt="">`;
    const basic = { name: '클래식 코인', en: 'Classic coins', items: () => COIN_SKINS.concat(classicExtra().flatMap(b2 => b2.items())) };
    grid.innerHTML = `<div class="my-coin"><span class="set-ic">${curIcon}</span><span><small>${tr('기본 코인 (동전 던지기·잔돈 맞추기에 나와요)', 'Default coin (used in Coin Toss & Make Change)')}</small><b>${esc(curName)}</b></span></div>` +
      `<div class="set-list">` + setBtn(basic, `data-act="coinSet" data-key="basic"`, `<img class="zi" src="${coinThumb('gold')}" alt="">`) +
      `</div>` +
      `<h3 class="pick-head">${tr('내가 만든 선택세트', 'My sets')}</h3>` +
      `<div class="set-list">` + custom.sets.map(st => setBtn(userSetOf(st), `data-act="setEdit" data-set="${st.id}"`)).join('') +
      `<button type="button" class="btn primary wide" data-act="setNew">${tr('＋ 새 선택세트 만들기', '＋ New set')}</button></div>`;
  }
  // 사진: 가운데를 정사각형으로 잘라 192px JPEG로 줄인다 (기기에만 저장)
  function photoToDataUrl(file) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file), im = new Image();
      im.onload = () => {
        const s = Math.min(im.naturalWidth, im.naturalHeight), px = 192, cv = document.createElement('canvas');
        cv.width = cv.height = px;
        cv.getContext('2d').drawImage(im, (im.naturalWidth - s) / 2, (im.naturalHeight - s) / 2, s, s, 0, 0, px, px);
        URL.revokeObjectURL(url);
        res(cv.toDataURL('image/jpeg', 0.82));
      };
      im.onerror = () => { URL.revokeObjectURL(url); rej(new Error('bad image')); };
      im.src = url;
    });
  }
  // ── 이름으로 아이콘 찾아 만들기: 무료 아이콘 검색 서비스(Iconify)에서 찾는다 ──
  // 먼저 인터넷에서 찾고, 못 찾거나 인터넷이 안 되면 앱 안의 한국어 이름표(음식 세트)와 맞춘다. 라이선스가 넉넉한 세트(Fluent MIT, Noto Apache 2.0)만 쓴다.
  const WEB_API = 'https://api.iconify.design', WEB_SETS = 'fluent-emoji-flat,noto';
  const KO_EN = {
    짜장: 'steaming bowl', 짬뽕: 'steaming bowl', 탕수육: 'cut of meat', 볶음밥: 'fried rice', 비빔밥: 'bibimbap', 냉면: 'steaming bowl', 칼국수: 'steaming bowl', 우동: 'steaming bowl', 국수: 'steaming bowl', 파스타: 'spaghetti', 스파게티: 'spaghetti',
    국밥: 'pot of food', 찌개: 'pot of food', 김치: 'leafy green', 삼겹살: 'cut of meat', 고기: 'meat', 족발: 'cut of meat', 보쌈: 'cut of meat', 곱창: 'cut of meat', 회: 'sushi', 초밥: 'sushi', 돈까스: 'cutlet', 돈가스: 'cutlet',
    치킨: 'chicken', 피자: 'pizza', 햄버거: 'hamburger', 샌드위치: 'sandwich', 샐러드: 'salad', 떡볶이: 'rice cake', 떡: 'rice cake', 순대: 'sausage', 어묵: 'fish cake', 만두: 'dumpling', 라면: 'ramen', 밥: 'cooked rice',
    커피: 'coffee', 아메리카노: 'coffee', 라떼: 'coffee', 차: 'teacup', 우유: 'milk', 맥주: 'beer', 소주: 'sake', 와인: 'wine', 주스: 'juice', 콜라: 'cup with straw', 물: 'droplet',
    빵: 'bread', 케이크: 'cake', 쿠키: 'cookie', 아이스크림: 'ice cream', 초콜릿: 'chocolate', 도넛: 'doughnut', 사과: 'apple', 바나나: 'banana', 딸기: 'strawberry', 포도: 'grapes', 수박: 'watermelon', 귤: 'tangerine', 복숭아: 'peach',
    영화: 'clapper board', 책: 'books', 게임: 'video game', 운동: 'soccer ball', 산책: 'person walking', 등산: 'mountain', 여행: 'airplane', 쇼핑: 'shopping bags', 청소: 'broom', 빨래: 'soap', 요리: 'cooking', 낮잠: 'sleeping face', 잠: 'bed', 공부: 'books', 일: 'briefcase',
    집: 'house', 회사: 'office building', 학교: 'school', 병원: 'hospital', 카페: 'hot beverage', 식당: 'fork and knife', 공원: 'national park', 바다: 'water wave', 산: 'mountain', 해: 'sun', 달: 'crescent moon', 별: 'star', 눈: 'snowflake', 비: 'umbrella with rain drops',
    엄마: 'woman', 아빠: 'man', 아이: 'child', 친구: 'handshake', 강아지: 'dog face', 개: 'dog face', 고양이: 'cat face', 토끼: 'rabbit face', 곰: 'bear', 돼지: 'pig face',
    파랑: 'blue circle', 빨강: 'red circle', 노랑: 'yellow circle', 초록: 'green circle', 보라: 'purple circle', 검정: 'black circle', 하양: 'white circle',
  };
  const webFetch = async (url, ms = 8000) => {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), ms);
    try { const r = await fetch(url, { signal: ctl.signal }); if (!r.ok) throw new Error(r.status); return r; } finally { clearTimeout(t); }
  };
  const normName = t => String(t).toLowerCase().replace(/\s+/g, '');
  const LOCAL_ALIAS = { 짜장면: '라면', 짬뽕: '라면', 냉면: '라면', 칼국수: '라면', 우동: '라면', 국수: '라면', 쌀국수: '라면', 스파게티: '파스타', 볶음국수: '라면' };   // 같은 그림을 쓰는 이름
  function localEntryFor(name) {   // 앱 안의 한국어·영어 이름표와 맞추기 → [파일, 한국어, 영어]
    const n = normName(LOCAL_ALIAS[String(name).trim()] || name), food = (ICON_SETS.find(x => x.key === 'food') || { coins: [] }).coins;
    return food.find(([, ko, en]) => normName(ko) === n || normName(en) === n) || food.find(([, ko]) => n.length >= 2 && normName(ko).length >= 2 && (normName(ko).includes(n) || n.includes(normName(ko))));
  }
  const localIconFor = name => { const e = localEntryFor(name); return e ? e[0] : null; };
  function webQueries(name) {
    const out = [], n = String(name).trim();
    const le = localEntryFor(n); if (le) out.push(le[2].toLowerCase());   // 앱 안 이름표의 영어 이름도 검색어로
    for (const k of Object.keys(KO_EN)) if (n.includes(k)) out.push(KO_EN[k]);
    if (/^[\x00-\x7f]+$/.test(n)) out.push(n);   // 영어로 적으면 그대로 검색
    return [...new Set(out)];
  }
  let webWhy = '';   // 마지막 검색이 실패한 이유 (화면에 보여 주기)
  async function webSearch(name) {
    const ids = [], qs = webQueries(name);
    webWhy = qs.length ? '' : tr('검색어로 바꿀 영어 낱말을 몰라요', 'no English keyword known');
    for (const q of qs) {
      try {
        const r = await webFetch(`${WEB_API}/search?query=${encodeURIComponent(q)}&prefixes=${WEB_SETS}&limit=8`);
        const j = await r.json();
        if (!(j.icons || []).length) webWhy = tr(`"${q}" 검색 결과가 없어요`, `no results for "${q}"`);
        for (const id of (j.icons || [])) if (!ids.includes(id)) ids.push(id);
      } catch (e) { webWhy = tr(`인터넷 검색 서비스에 연결하지 못했어요 (${e && e.message ? e.message : e})`, `could not reach the icon service (${e && e.message ? e.message : e})`); }
      if (ids.length >= 6) break;
    }
    return ids.slice(0, 8);
  }
  async function webSvg(id) {   // 'prefix:name' → 이 휴대폰에 저장할 SVG 데이터 주소
    const [pre, nm2] = id.split(':');
    if (!/^[a-z0-9-]+$/.test(pre) || !/^[a-z0-9-]+$/.test(nm2 || '')) throw new Error('id');
    let r;
    try { r = await webFetch(`${WEB_API}/${pre}/${nm2}.svg`); } catch (e) { webWhy = tr(`인터넷에서 그림을 받지 못했어요: ${e && e.message ? e.message : e}`, `download failed: ${e && e.message ? e.message : e}`); throw e; }
    let t = await r.text();
    if (!/^\s*<svg[\s>]/.test(t) || t.length > 60000) throw new Error('svg');
    t = t.replace(/\swidth="[^"]*"/, ' width="256"').replace(/\sheight="[^"]*"/, ' height="256"');
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(t);
  }
  // ── 사진 검색: 위키미디어 공용(Wikimedia Commons). API 열쇠 없이 브라우저에서 바로 쓸 수 있고, 적은 말 그대로(한국어·영어·중국어 …) 찾는다 ──
  const PHOTO_API = 'https://commons.wikimedia.org/w/api.php';
  async function photoSearch(name) {
    const q = String(name).trim() + ' filetype:bitmap';
    const url = `${PHOTO_API}?action=query&format=json&origin=*&generator=search&gsrnamespace=6&gsrlimit=8&gsrsearch=${encodeURIComponent(q)}&prop=imageinfo&iiprop=url&iiurlwidth=256`;
    try {
      const j = await (await webFetch(url)).json();
      const pages = Object.values((j.query && j.query.pages) || {}).sort((a, b) => (a.index || 0) - (b.index || 0));
      const urls = pages.map(pg => pg.imageinfo && pg.imageinfo[0] && (pg.imageinfo[0].thumburl || pg.imageinfo[0].url)).filter(u => u && /^https:\/\/upload\.wikimedia\.org\//.test(u));
      if (!urls.length) webWhy = tr(`"${name}" 사진 검색 결과가 없어요`, `no photos for "${name}"`);
      return urls.map(u => 'photo:' + u);
    } catch (e) { webWhy = tr(`사진 검색 서비스에 연결하지 못했어요 (${e && e.message ? e.message : e})`, `could not reach the photo service (${e && e.message ? e.message : e})`); return []; }
  }
  async function photoFromUrl(u) {   // 받은 사진을 사진 코인처럼 192px로 줄여 이 휴대폰에 저장
    const blob = await (await webFetch(u, 12000)).blob();
    if (!/^image\//.test(blob.type)) throw new Error('not image');
    return photoToDataUrl(blob);
  }

  // ── 한국어 이모지 이름표로 찾기 (emoji-ko.js: 유니코드 CLDR 한국어 이름·연관어, 인터넷 없이 찾음) ──
  let emojiIdx = null;
  function emojiIndex() {
    if (emojiIdx) return emojiIdx;
    emojiIdx = String(window.EMOJI_KO || '').split('\n').filter(Boolean).map(l => {
      const [n, k] = l.split('|');
      return { n, kws: (k || '').split(',').map(normName).filter(Boolean) };
    });
    return emojiIdx;
  }
  // 같은 음식을 다르게 부르는 이름 → 이름표에 있는 말
  const KO_ALIAS = { 자장면: '짜장면', 짜장면: '국수', 짬뽕: '국수', 냉면: '국수', 칼국수: '국수', 우동: '국수', 잔치국수: '국수', 비빔국수: '국수', 라멘: '라면',
    돈까스: '돈가스', 탕수육: '고기', 삼겹살: '베이컨', 제육: '고기', 불고기: '고기', 갈비: '고기', 순대: '소시지', 김밥: '김밥', 떡볶이: '떡', 아메리카노: '커피', 라떼: '커피' };
  function koIconsFor(name) {   // 이름과 비슷한 이모지 파일 이름들 (점수 순)
    const q0 = normName(name), qs = [q0];
    for (let k = 0, q = q0; k < 3 && KO_ALIAS[q]; k++) { q = normName(KO_ALIAS[q]); qs.push(q); }
    const out = [];
    for (const e of emojiIndex()) {
      let best = 0;
      e.kws.forEach((kw, i) => {
        for (const [qi, q] of qs.entries()) {
          const pen = qi * 5;   // 다른 이름으로 바꿔 찾은 것은 조금 낮게
          let sc = 0;
          if (q === kw) sc = (i === 0 ? 100 : 90) - pen;
          else if (kw.length >= 2 && q.includes(kw)) sc = 60 + kw.length - pen;
          else if (q.length >= 2 && kw.includes(q)) sc = 50 - pen;
          else if (kw.length === 1 && q.length >= 2 && q.endsWith(kw) && '면밥국탕빵떡차술'.includes(kw)) sc = 20 - pen;   // 짜장면 → 면, 볶음밥 → 밥처럼 음식 끝말만
          if (sc > best) best = sc;
        }
      });
      if (best > 0) out.push([best, e.n]);
    }
    return out.sort((x, y) => y[0] - x[0]).slice(0, 8).map(x => 'fluent-emoji-flat:' + x[1]);
  }
  const LOCAL_FILES = new Set([].concat(...ICON_LIB.map(c => c.items), ...ICON_SETS.map(st => st.coins.map(c => c[0]))));
  // 후보 하나의 그림: 앱 안에 있으면 그 파일, 없으면 인터넷에서 받아 이 휴대폰에 저장
  async function iconData(id) {
    if (id.startsWith('photo:')) return { photo: await photoFromUrl(id.slice(6)) };
    const [pre, n] = id.split(':');
    if (pre === 'fluent-emoji-flat' && LOCAL_FILES.has(n)) return { icon: n };
    try { return { web: await webSvg(id) }; }
    catch (e) {   // 피부색이 있는 이모지는 서비스에 따라 '-default' 없이 올라 있기도 함
      if (n && n.endsWith('-default')) return { web: await webSvg(id.replace(/-default$/, '')) };
      throw e;
    }
  }
  let autoBusy = false;
  const parseNames = raw => [...new Set(String(raw || '').split(/[,，、]/.test(raw) ? /[,\n，、]+/ : /\s+/).map(x => x.trim()).filter(Boolean))].slice(0, 40);
  // 적은 이름마다 글자 코인을 먼저 만들고 첫 코인의 편집 화면으로 간다 (사진은 거기서 붙는다)
  function makeNamedCoins(setId) {
    const ta = document.getElementById('autoNames');
    const names = parseNames(ta && ta.value);
    if (!names.length) { showCoinToast(tr('이름을 적어 주세요.', 'Type some names.')); return null; }
    const ids = [];
    for (const name of names) { const id = addUserCoin(setId, { name, emoji: [...name].slice(0, 3).join('') }); if (!id) break; ids.push(id); }
    return ids.length ? ids : null;
  }
  function dropCoins(setId, ids) {
    const st = userSetById(setId);
    for (const id of ids) { delete custom.coins[id]; if (st) st.coins = st.coins.filter(c => c !== id); }
    saveCustom(); iconSprites = {};
  }
  async function makeFromNames(setId) {
    if (autoBusy) return;
    const ta = document.getElementById('autoNames'), st = document.getElementById('autoStatus'), go = document.getElementById('autoGo');
    // 쉼표가 있으면 쉼표·줄바꿈으로만 나눠 '김치 찌개'처럼 띄어 쓴 이름을 지키고, 쉼표가 없으면 띄어쓰기·줄바꿈으로 나눈다
    const names = parseNames(ta.value);
    if (!names.length) { showCoinToast(tr('이름을 적어 주세요.', 'Type some names.')); return; }
    autoBusy = true; go.disabled = true;
    const miss = [], netFail = []; let made = 0, viaWeb = 0;
    for (let i = 0; i < names.length; i++) {
      const name = names[i];
      st.textContent = tr(`찾는 중… ${i + 1}/${names.length} · ${name}`, `Searching… ${i + 1}/${names.length} · ${name}`);
      let cand = await photoSearch(name);          // 1) 인터넷 사진 검색 (적은 말 그대로)
      const emo = koIconsFor(name);                 // 2) 못 받으면 이모지 그림 (한국어 이름표)
      cand = cand.concat(emo.length ? emo : await webSearch(name));
      let data = null;
      for (let k = 0; k < cand.length && !data; k++) {
        try { data = Object.assign({ name, cand, ci: k }, await iconData(cand[k])); if (data.web || data.photo) viaWeb++; }
        catch (e) { if (!netFail.includes(name)) netFail.push(name); }
      }
      if (!data) { data = { name, emoji: [...name].slice(0, 3).join('') }; miss.push(name); }   // 못 찾으면 글자 코인
      if (addUserCoin(setId, data)) made++; else break;
    }
    autoBusy = false;
    refreshCoinShop();
    const note = document.getElementById('autoStatus');
    if (note) note.textContent = tr(`${made}개를 만들었어요 (인터넷에서 받은 사진·그림 ${viaWeb}개).`, `Made ${made} coins (${viaWeb} photos/icons downloaded).`)
      + (miss.length ? tr(` 그림을 못 찾아 글자 코인으로 만든 것: ${miss.join(', ')}.`, ` No icon, made as text: ${miss.join(', ')}.`) : '')
      + (netFail.length ? tr(` 인터넷에서 그림을 받지 못한 이름: ${netFail.join(', ')} (${webWhy || '연결 실패'}).`, ` Could not download for: ${netFail.join(', ')}.`) : '')
      + tr(' 코인을 누르면 다른 그림으로 바꿀 수 있어요.', ' Tap a coin to try another icon.');
  }
  // 코인 하나의 이름으로 사진·그림을 자동으로 찾아 바꾼다
  async function findForCoin(id) {
    const c = custom.coins[id];
    if (autoBusy || !c) return;
    const name = (c.name || '').trim();
    if (!name) { showCoinToast(tr('코인 이름을 먼저 적어 주세요.', 'Type a coin name first.')); return; }
    autoBusy = true;
    showCoinToast(tr('찾는 중…', 'Searching…'));
    let data = null;
    try {
      let cand = await photoSearch(name);
      const emo = koIconsFor(name);
      cand = cand.concat(emo.length ? emo : await webSearch(name));
      for (let k = 0; k < cand.length && !data; k++) {
        try { data = Object.assign({ cand, ci: k }, await iconData(cand[k])); } catch (e) { /* 다음 후보 */ }
      }
    } catch (e) { webWhy = String(e && e.message || e); }
    autoBusy = false;
    if (!data) { showCoinToast(tr(`사진을 찾지 못했어요 (${webWhy || '연결 실패'})`, `No photo found (${webWhy || 'no connection'})`)); return; }
    delete c.icon; delete c.web; delete c.emoji; delete c.photo; delete c.base; Object.assign(c, data);
    saveCustom(); iconSprites = {}; refreshCoinShop();
  }
  // ── 구글에서 찾기 + 붙여넣기: 구글 이미지 검색(사용 권한: 크리에이티브 커먼즈)을 새 탭으로 열고, 사람이 고른 사진을 복사해 붙여 넣는다 ──
  function googleSearch(coinId) {
    const c = custom.coins[coinId]; if (!c) return;
    const q = (c.name || '').trim() || tr('코인', 'coin');
    window.open(`https://www.google.com/search?tbm=isch&tbs=il:cl&hl=${settings.lang}&q=${encodeURIComponent(q)}`, '_blank', 'noopener');
    gPending = { coin: coinId, at: Date.now() };
  }
  // 구글 탭에서 이 앱으로 돌아오면 복사해 둔 사진을 읽어 바로 반영한다 (크롬·안드로이드·PC: 처음 한 번 권한 허용 필요, 아이폰 사파리는 막혀 있어 붙여넣기로 대신)
  let gPending = null, gBusy = false;
  const blobSig = async b => { const a = new Uint8Array(await b.slice(0, 256).arrayBuffer()); let h = b.size; for (const x of a) h = (h * 31 + x) >>> 0; return b.type + ':' + h; };
  async function applyCopiedOnReturn() {
    if (!gPending || gBusy || document.visibilityState !== 'visible') return;
    if (Date.now() - gPending.at > 30 * 60 * 1000) { gPending = null; return; }
    const m = /^coin:[^:]+:(.+)$/.exec(coinView || '');
    if (!m || m[1] !== gPending.coin || document.getElementById('coinPanel').hidden) return;
    if (!navigator.clipboard || !navigator.clipboard.read) { gPending = null; return; }
    gBusy = true;
    const pend = gPending; gPending = null;   // 돌아올 때 딱 한 번만 읽는다 (권한 창이 계속 뜨지 않게)
    try {
      if (navigator.permissions && navigator.permissions.query) {
        try { if ((await navigator.permissions.query({ name: 'clipboard-read' })).state === 'denied') { gBusy = false; return; } } catch (e) { /* 이 브라우저는 확인 못 함 */ }
      }
      for (const item of await navigator.clipboard.read()) {
        const t = item.types.find(x => x.startsWith('image/'));
        if (!t) continue;
        const blob = await item.getType(t), sig = await blobSig(blob);
        let last = ''; try { last = localStorage.getItem('coinshake.lastClipSig') || ''; } catch (e) {}
        if (sig === last) break;   // 예전에 이미 쓴 사진이면 무시 (새로 복사한 게 아님)
        if (await setCoinPhoto(pend.coin, blob)) {
          try { localStorage.setItem('coinshake.lastClipSig', sig); } catch (e) {}
          refreshCoinShop();
        }
        break;
      }
    } catch (e) { /* 권한 거부·포커스 없음 등: 길게 눌러 붙여넣기로 대신 */ }
    gBusy = false;
  }
  window.addEventListener('focus', () => setTimeout(applyCopiedOnReturn, 150));
  document.addEventListener('visibilitychange', () => setTimeout(applyCopiedOnReturn, 400));
  async function setCoinPhoto(coinId, blob) {
    const c = custom.coins[coinId]; if (!c || !blob) return false;
    try {
      const photo = await photoToDataUrl(blob);
      const old = { icon: c.icon, web: c.web, emoji: c.emoji, photo: c.photo, base: c.base };
      delete c.icon; delete c.web; delete c.emoji; delete c.base; c.photo = photo;
      if (!saveCustom()) { Object.assign(c, old); showCoinToast(tr('저장 공간이 모자라요. 사진 코인을 몇 개 빼 주세요.', 'Not enough storage.')); return false; }
      iconSprites = {}; showCoinToast(tr('사진으로 바꿨어요', 'Photo set')); return true;
    } catch (e) { showCoinToast(tr('이 사진은 쓸 수 없어요. 다른 사진을 복사해 주세요.', 'This image cannot be used. Try another.')); return false; }
  }
  async function pasteFromClipboard(coinId) {
    if (navigator.clipboard && navigator.clipboard.read) {
      try {
        for (const item of await navigator.clipboard.read()) {
          const t = item.types.find(x => x.startsWith('image/'));
          if (t) return setCoinPhoto(coinId, await item.getType(t));
        }
        showCoinToast(tr('복사한 사진이 없어요. 구글에서 사진을 길게 눌러 "이미지 복사"를 해 주세요.', 'No copied image. Copy an image first.'));
        return false;
      } catch (e) { /* 권한이 없으면 아래 안내 */ }
    }
    showCoinToast(tr('이 브라우저에서는 버튼으로 붙여넣기가 안 돼요. 이 화면에서 길게 눌러 붙여넣기(PC는 Ctrl+V)를 해 주세요.', 'Paste with Ctrl+V (or long-press → Paste) on this screen.'));
    return false;
  }
  // 코인 편집 화면에서는 Ctrl+V(휴대폰은 길게 눌러 붙여넣기)로도 사진을 넣을 수 있음
  document.addEventListener('paste', e => {
    const am = /^add:(.+)$/.exec(coinView || '');
    if (am && !document.getElementById('coinPanel').hidden) {
      // 이름 입력 화면에서 사진을 붙여 넣으면 그 이름으로 코인을 만들고 사진을 넣는다
      const f0 = [...((e.clipboardData && e.clipboardData.files) || [])].find(x => /^image\//.test(x.type));
      if (!f0) return;
      e.preventDefault();
      const ids = makeNamedCoins(am[1]); if (!ids) return;
      setCoinPhoto(ids[0], f0).then(ok => { if (ok) coinView = `coin:${am[1]}:${ids[0]}`; else dropCoins(am[1], ids); refreshCoinShop(); });
      return;
    }
    const m = /^coin:[^:]+:(.+)$/.exec(coinView || '');
    if (!m || document.getElementById('coinPanel').hidden) return;
    const f = [...((e.clipboardData && e.clipboardData.files) || [])].find(x => /^image\//.test(x.type));
    if (!f) return;
    e.preventDefault();
    setCoinPhoto(m[1], f).then(async ok => { if (ok) { gPending = null; try { localStorage.setItem('coinshake.lastClipSig', await blobSig(f)); } catch (err) {} refreshCoinShop(); } });
  });
  async function nextWebIcon(coinId) {
    const c = custom.coins[coinId];
    if (!c || !c.cand || c.cand.length < 2) return;
    for (let k = 1; k < c.cand.length; k++) {
      const i = ((c.ci || 0) + k) % c.cand.length;
      try { const d = await iconData(c.cand[i]); delete c.icon; delete c.web; delete c.emoji; delete c.photo; Object.assign(c, d); c.ci = i; saveCustom(); iconSprites = {}; return; }
      catch (e) { webWhy = String(e && e.message || e); }
    }
    showCoinToast(tr(`다른 그림을 가져오지 못했어요 (${webWhy}).`, `Could not get another icon (${webWhy}).`));
  }

  function addUserCoin(setId, data) {
    const st = userSetById(setId);
    if (!st) return null;
    const id = newCustomId();
    custom.coins[id] = data;
    st.coins.push(id);
    if (!saveCustom()) {   // 저장 공간이 모자람
      st.coins.pop(); delete custom.coins[id];
      showCoinToast(tr('저장 공간이 모자라요. 사진 코인을 몇 개 빼 주세요.', 'Not enough storage. Remove some photo coins.'));
      return null;
    }
    iconSprites = {};
    return id;
  }
  let toastTimer = 0;
  function showCoinToast(msg) {
    const tip = document.getElementById('coinTip');
    tip.dataset.toast = msg;
    let el = document.getElementById('coinToast');
    if (!el) { el = document.createElement('div'); el.id = 'coinToast'; document.getElementById('coinPanel').appendChild(el); }
    el.textContent = msg; el.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 1600);
  }
  // 내 세트 화면의 글 입력 (세트 이름·코인 이름·사진)
  menu.addEventListener('input', e => {
    const el = e.target;
    if (el.dataset.inp === 'setName') { const st = userSetById(el.dataset.set); if (st) { st.name = el.value.trim(); saveCustom(); } }
    if (el.dataset.inp === 'coinName') { const c = custom.coins[el.dataset.coin]; if (c) { c.name = el.value.trim(); saveCustom(); } }
  });
  menu.addEventListener('change', async e => {
    const el = e.target;
    if (el.dataset.inp === 'cphoto' && el.files && el.files[0]) { if (await setCoinPhoto(el.dataset.coin, el.files[0])) refreshCoinShop(); return; }
    if (el.dataset.inp !== 'photo' || !el.files || !el.files[0]) return;
    try {
      const data = await photoToDataUrl(el.files[0]);
      const id = addUserCoin(el.dataset.set, { name: '', photo: data });
      if (id) { coinView = `coin:${el.dataset.set}:${id}`; refreshCoinShop(); focusName(); }
    } catch (err) { showCoinToast(tr('사진을 읽지 못했어요.', 'Could not read the photo.')); }
  });
  const focusName = () => setTimeout(() => { const i = document.querySelector('#coinGrid [data-inp="coinName"]'); if (i) i.focus(); }, 50);
  function coinShopAct(act, btn) {
    const sc = () => { const el = document.querySelector('#coinPanel .rows.scroll'); if (el) el.scrollTop = 0; };
    if (act !== 'setDel' && act !== 'coinDel') delArm = null;
    if (act === 'coinPrev' && coinReturn && /^edit:/.test(coinView || '')) { showPanel('zodiac'); refreshZodiac(true); return; }
    if (act === 'coinPrev') {
      const up = coinParentView(coinView);
      if (up === undefined) { showPanel('settings'); return; }
      coinView = up; sc();
    }
    else if (act === 'coinSet') { coinView = 'set:' + btn.dataset.key; sc(); }
    else if (act === 'coinSetBack') coinView = null;
    else if (act === 'setNew') {
      const st = { id: newCustomId(), name: '', coins: [] };
      custom.sets.push(st); saveCustom();
      coinView = 'edit:' + st.id; sc();
      refreshCoinShop();
      setTimeout(() => { const i = document.querySelector('#coinGrid [data-inp="setName"]'); if (i) i.focus(); }, 50);
      return;
    }
    else if (act === 'setEdit' || act === 'coinEditBack') { coinView = 'edit:' + btn.dataset.set; sc(); }
    else if (act === 'setDel') {
      const id = btn.dataset.set;
      if (delArm !== 'set:' + id) delArm = 'set:' + id;
      else {
        const st = userSetById(id);
        custom.sets = custom.sets.filter(x => x.id !== id);
        // 다른 세트에서 쓰지 않는 코인은 함께 지운다
        if (st) for (const c of st.coins) if (!custom.sets.some(x => x.coins.includes(c))) delete custom.coins[c];
        settings.zodiac = settings.zodiac.filter(z => !(typeof z === 'string' && z.startsWith('u:') && !custom.coins[z.slice(2)]));
        if (settings.battleSet === 'user:' + id) settings.battleSet = 'face';
        saveCustom(); saveSettings(); delArm = null; coinView = null; sc();
      }
    }
    else if (act === 'coinEdit') { coinTab = 'web'; coinView = `coin:${btn.dataset.set}:${btn.dataset.coin}`; sc(); refreshCoinShop(); focusName(); return; }
    else if (act === 'coinDel') {
      const c = btn.dataset.coin;
      if (delArm !== 'coin:' + c) delArm = 'coin:' + c;
      else {
        const st = userSetById(btn.dataset.set);
        if (st) st.coins = st.coins.filter(x => x !== c);
        if (!custom.sets.some(x => x.coins.includes(c))) delete custom.coins[c];
        settings.zodiac = settings.zodiac.filter(z => z !== 'u:' + c);
        saveCustom(); saveSettings(); delArm = null; coinView = 'edit:' + btn.dataset.set;
      }
    }
    else if (act === 'coinAdd') { coinView = 'add:' + btn.dataset.set; sc(); }
    else if (act === 'addTab') { addTab = btn.dataset.tab; sc(); }
    else if (act === 'addFrom') {
      const raw = btn.dataset.src, src = /^\d+$/.test(raw) ? Number(raw) : raw, su = userCoin(src);
      // 내가 만든 코인을 가져오면 그 그림(사진·아이콘·글자)을 그대로 복사
      const data = su ? Object.assign({}, su) : { name: coinName(src), base: src };
      if (!su) data.name = coinName(src);
      if (addUserCoin(btn.dataset.set, data)) showCoinToast(tr(`${coinName(src)} 넣었어요`, `Added ${coinName(src)}`));
    }
    else if (act === 'addIcon') {
      const id = addUserCoin(btn.dataset.set, { name: '', icon: btn.dataset.icon });
      if (id) { coinView = `coin:${btn.dataset.set}:${id}`; sc(); refreshCoinShop(); focusName(); return; }
    }
    else if (act === 'addAuto') { makeFromNames(btn.dataset.set); return; }
    else if (act === 'addText') {
      const ids = makeNamedCoins(btn.dataset.set); if (!ids) return;
      showCoinToast(tr(`${ids.length}개 만들었어요. 코인을 눌러 그림을 바꿔 보세요.`, `Made ${ids.length} text coins. Tap one to change its picture.`));
      coinView = 'edit:' + btn.dataset.set; sc();
    }
    else if (act === 'coinTab') { coinTab = btn.dataset.tab; sc(); }
    else if (act === 'coinBase') {
      const c = custom.coins[btn.dataset.coin]; if (!c) return;
      const raw = btn.dataset.src, src = /^\d+$/.test(raw) ? Number(raw) : raw;
      const su = userCoin(src);   // 내 코인이면 그 그림(사진·아이콘·글자)을 복사
      delete c.icon; delete c.web; delete c.emoji; delete c.photo; delete c.cand; delete c.ci; delete c.base;
      if (su) { for (const k of ['icon', 'web', 'emoji', 'photo', 'base']) if (su[k] !== undefined && su[k] !== null) c[k] = su[k]; } else c.base = src;
      if (!saveCustom()) showCoinToast(tr('저장 공간이 모자라요. 사진 코인을 몇 개 빼 주세요.', 'Not enough storage.'));
 iconSprites = {}; showCoinToast(tr('그림을 바꿨어요', 'Picture changed'));
    }
    else if (act === 'autoPhoto') { findForCoin(btn.dataset.coin); return; }
    else if (act === 'gNew') {
      const ids = makeNamedCoins(btn.dataset.set); if (!ids) return;
      coinView = `coin:${btn.dataset.set}:${ids[0]}`; refreshCoinShop(); googleSearch(ids[0]); return;
    }
    else if (act === 'pNew') {
      const setId = btn.dataset.set, ids = makeNamedCoins(setId); if (!ids) return;
      pasteFromClipboard(ids[0]).then(ok => {
        if (ok) { coinView = `coin:${setId}:${ids[0]}`; } else { dropCoins(setId, ids); }
        refreshCoinShop();
      }); return;
    }
    else if (act === 'gSearch') { googleSearch(btn.dataset.coin); return; }
    else if (act === 'gPaste') { pasteFromClipboard(btn.dataset.coin).then(ok => { if (ok) { gPending = null; refreshCoinShop(); } }); return; }
    else if (act === 'altIcon') { nextWebIcon(btn.dataset.coin).then(() => { sc(); refreshCoinShop(); }); return; }
    else if (act === 'addEmoji') {
      const v = (document.getElementById('emojiInp').value || '').trim();
      if (!v) { showCoinToast(tr('이모지나 글자를 넣어 주세요.', 'Type an emoji or text.')); return; }
      const id = addUserCoin(btn.dataset.set, { name: v, emoji: v });
      if (id) { coinView = `coin:${btn.dataset.set}:${id}`; sc(); refreshCoinShop(); focusName(); return; }
    }
    refreshCoinShop();
  }

  function refreshSettings() {
    document.getElementById('bgNow').textContent = nm(bgOf(settings.bg));
    document.getElementById('coinNow').textContent = mySetCoin() !== null ? coinName(mySetCoin()) : nm(COIN_SKINS.find(c => c.key === skinKey()));
    document.querySelectorAll('#physRowsA .slider, #physRowsB .slider, #physRows .slider').forEach(row => {
      const d = PHYS_DEFS.find(x => x.key === row.dataset.key);
      row.querySelector('input').value = P[d.key];
      row.querySelector('.sl-val').textContent = d.fmt(P[d.key]);
    });
    menu.querySelector('[data-set="sound"]').classList.toggle('on', settings.sound);
    menu.querySelector('[data-set="sound"]').textContent = settings.sound ? tr('켜짐', 'On') : tr('꺼짐', 'Off');
    for (const k of ['music', 'sparks']) {
      const el = menu.querySelector(`[data-set="${k}"]`);
      el.classList.toggle('on', settings[k]);
      el.textContent = settings[k] ? tr('켜짐', 'On') : tr('꺼짐', 'Off');
    }
    const por = menu.querySelector('[data-set="portrait"]');
    por.classList.toggle('on', !!settings.portrait);
    por.textContent = settings.portrait ? tr('켜짐', 'On') : tr('꺼짐', 'Off');
    const vib = menu.querySelector('[data-set="vibrate"]');
    vib.classList.toggle('on', settings.vibrate);
    vib.textContent = navigator.vibrate ? (settings.vibrate ? tr('켜짐', 'On') : tr('꺼짐', 'Off')) : tr('지원 안 함', 'N/A');
    vib.disabled = !navigator.vibrate;
    coinsInput.value = settings.coins;
    coinsVal.textContent = settings.coins + tr('개', '');
    const flipRow = document.getElementById('flipRow');
    flipRow.hidden = input.name !== 'motion';
    if (input.name === 'motion') {
      const f = menu.querySelector('[data-set="flip"]');
      f.textContent = tr(FLIP_MODES[input.flipMode], FLIP_MODES_EN[input.flipMode]);
      f.classList.toggle('on', input.flipMode !== 0);
    }
  }

  function fillHelp() {
    const pc = false;   // 도움말도 휴대폰과 똑같이 (PC 조작법은 화면 아래 줄에)
    const koItems = [
      '화면 밖에는 보이지 않는 큰 상자가 있어요. 화면은 그 상자의 한가운데만 보여 줘요.',
      '게임을 시작하면 동전이 화면 위로 쏟아져요. 동전이 다 떨어지면 바로 흔들 수 있어요.',
      pc ? '스페이스바를 누르고 있거나, 휴대폰을 마우스로 잡고 흔드세요.' : '휴대폰을 뒤집어 들고 마음껏 흔드세요. 동전이 부딪치며 화면 밖으로 나갔다 들어와요.',
      '흔드는 동안 배경 음악이 나와요. 설정에서 끌 수 있어요.',
      '타로 운세: 동전 78개에 타로 카드 78장이 하나씩 숨어 있어요. 흔들 필요 없이, 동전이 다 떨어지면 바로 동전을 눌러 고르세요. 고른 동전이 가운데로 와서 깜빡이고, 한 번 더 누르면 깨지면서 카드가 나와요. 다른 동전을 누르면 바꿀 수 있어요. 3장 보기는 과거, 현재, 미래 차례로 골라요. 정방향·역방향과 행운 지수는 무작위로 정해져요.',
'동전 던지기 (2항 선택운): 앞면/뒷면, 로우/하이 중에서 고르거나, "추가하기"로 직접 두 가지를 써서 목록에 넣어요(이 휴대폰에만 저장돼요). 고른 뒤 "시작하기"를 눌러요. 앞면/뒷면은 내 기본 코인과 별로 고정이고(내 코인에서 바꿔요), 나머지 쌍은 양옆 동전을 눌러 앞쪽·뒤쪽 동전을 바꿀 수 있어요(로우/하이는 처음부터 Low/High 코인이고, 추가한 쌍은 내 기본 코인과 별이에요). 직접 추가한 항목은 고른 뒤 "삭제하기"로 지울 수 있어요. 그다음 큰 동전 하나를 클릭해서 던지면 앞쪽 동전이 나오면 앞의 말, 뒤쪽 동전이 나오면 뒤의 말이 결과로 나와요. 반반이에요.',
      '잔돈 맞추기 (3항 선택운): 세 사람이 1, 2, 3번을 나눠 가져요. 남은 동전 수를 3으로 나눈 나머지가 1이면 1번, 2면 2번, 나누어떨어지면 3번이 이겨요.',
      '코인의 로또 선택: 1~45 숫자 코인 45개가 뒤집혀 있어요. 하나를 누르면 뒤집혀 번호가 나오고, 왼쪽 위 자리로 가면서 판에서 빠져요. 모두 6개를 뽑으면 작은 숫자부터 정리해서 보여 줘요. 흔들면 남은 코인이 섞여요. 시간 제한은 없어요.',
      '코인의 선택 (다항 선택운): 먼저 내가 만든 선택세트를 고르고, 그 안에서 코인을 2~12개 골라요. 처음에는 "점심메뉴 정하기(샘플)" 세트가 들어 있어요. 선택세트와 코인은 이 화면에서도 만들고 지울 수 있어요. 모두 같은 개수씩 섞여 있고, 화면에 가장 많이 남은 코인이 이겨요. 둘 이상이 같으면 공동 우승이고, 결승전을 할 수 있어요. 메뉴나 할 일, 당번을 정할 때 써 보세요.',
      '내가 만든 선택세트: 설정 › 내 코인에서 새 선택세트를 만들고 이름을 정해요. 메뉴 이름을 띄어쓰기나 쉼표로 나눠 적으면 인터넷에서 사진을 찾아 코인을 만들어 줘요(적은 이름만 사진 검색 서비스로 전달돼요). 내 사진으로 만들 수도 있고, 코인을 눌러 \'인터넷 사진 선택\'으로 사진을 바꿀 수도 있어요. 코인 수 제한은 없고, 이 휴대폰(브라우저)에만 저장돼요.',
      '짝 맞추기 게임 (1~4인용): 단계를 골라요. 1단계 6짝, 2단계 8짝처럼 단계마다 2짝씩 늘어요. 쓰는 코인은 인물 코인과 내가 만든 선택세트의 코인이라서, 코인이 많을수록 높은 단계를 할 수 있어요(1단계는 6종 필요). 처음 3초 동안 동전 앞면을 기억하세요. 동전이 모두 뒤집히면 휴대폰을 흔들거나 화면을 눌러 자리를 섞어요. 멈춘 뒤 두 개씩 눌러 뒤집고, 같은 짝이면 사라져요. 동전을 끌어 옮길 수도 있어요. 다 맞히면 오른쪽 위 다음 단계 버튼으로 넘어가요. 혼자 하면 뒤집은 횟수와 시간이 기록되고, 여럿이 할 때는 맞히면 한 번 더 하며 가장 많이 맞힌 사람이 이겨요.',
      '숨은 코인 찾기 게임: 단계를 골라요. 1단계는 1개, 5단계는 5개를 찾아요. 동전이 쏟아지면 찾을 코인이 가운데에 크게 나왔다가 왼쪽 위로 줄어들고, 다른 동전 밑에 숨어요. 동전을 밀어 치우며 찾아서 누르세요. 시간은 언제나 60초이고, 다 찾으면 오른쪽 위 다음 단계 버튼으로 넘어가요.',
      '대기 시간(기본 2초) 동안 흔들지 않으면 동전이 멈춰요.' + (pc ? '' : ' 멈출 때 진동이 울려요.'),
      '화면에 절반 이상 들어온 동전은 화면 안으로 들어오고, 절반보다 적게 걸친 동전은 밖으로 사라져요.',
      (pc ? '' : '휴대폰을 뒤집어 ') + '화면 안의 동전을 세어 보세요.',
      '동전을 옆으로 밀면 바닥에 적힌 정답 개수를 확인할 수 있어요.',
      (pc ? '더블클릭' : '두 번 터치') + '하면 동전을 새로 떨어뜨려요. 오른쪽 위 메뉴 버튼으로 이 화면에 돌아올 수 있어요.',
    ];
    const enItems = [
      'Beyond the screen there is a big invisible box. The screen shows only the middle of it.',
      'When the game starts, coins pour onto the screen. Once they have all landed you can shake right away.',
      pc ? 'Hold the space bar, or grab the phone with the mouse and shake it.' : 'Turn your phone over and shake it as hard as you like. Coins collide and slide off and back onto the screen.',
      'Music plays while you shake. You can turn it off in Settings.',
      'Tarot Fortune: each of the 78 coins hides one of the 78 tarot cards. No shaking: once the coins land, tap one to pick it. It moves to the center and blinks; tap it again to break it open and see your card, or tap another coin to switch. With three cards you pick your past, present and future in turn. Upright or reversed, and your luck, are decided at random.',
      'Coin Toss (2-way pick): pick Heads/Tails or Low/High, or tap "Add" to write your own two choices into the list (saved only on this device). After picking, tap "Start". Heads/Tails always uses your default coin and the star (change the coin in My coins); for the other pairs tap the coins beside them to change front and back (Low/High start as the Low and High coins; pairs you add start as your default coin and the star). Pairs you added can be removed with "Delete" after you pick them. Then click to toss one big coin: the front coin gives the first word, the back coin the second, 50/50.',
      'Make Change (3-way pick): players take numbers 1, 2 and 3. Divide the coins left by 3: remainder 1 means player 1 wins, 2 means player 2, and no remainder means player 3.',
      'Coin Lotto Pick: 45 number coins (1–45) lie face down. Tap one to flip it and draw its number; it moves to the top-left and leaves the board. Draw 6 in all, then the numbers are shown in order. Shake to mix up the remaining coins. No time limit.',
      'Coin Choice (multi-way pick): first pick one of your own sets, then pick 2 to 12 coins in it. A sample set, "점심메뉴 정하기(샘플)" (lunch menu), is there to start with. You can also make and delete sets and coins on these screens. Everyone gets the same number of coins, and the coin with the most left on screen wins. If two or more tie, you can play a final. Handy for picking a menu, a task or who pays.',
      'My sets: in Settings › My coins, make a new set and name it. Type names separated by spaces or commas and photos are found online (only the typed names go to the photo search service). You can also use your own photo, or tap a coin and use \'Pick a photo online\'. There is no limit, and everything is saved only on this device (browser).',
      'Memory Match Game (1–4 players): pick a stage. Stage 1 has 6 pairs, stage 2 has 8, and each stage adds 2 more. Remember the coin faces for 3 seconds. When they all flip over, shake the phone or tap the screen to mix them up. Then flip two at a time; matching pairs disappear. You can drag coins around too. Clear a stage and use the Next button at the top right. Solo play records your tries and time; with friends, a match gives you another turn and the most pairs wins.',
      'Find the Hidden Coin Game: pick a stage. Stage 1 hides 1 coin, stage 5 hides 5. When the coins pour down, the coins to find are shown big in the middle, then shrink to the top left and get buried. Push coins aside and tap each one when you find it. You always have 60 seconds; clear a stage and use the Next button at the top right.',
      'If you stop shaking for the wait time (2 seconds by default), the coins stop.' + (pc ? '' : ' Your phone vibrates when they stop.'),
      'Coins at least half inside the screen slide in; coins less than half inside disappear off screen.',
      (pc ? '' : 'Turn your phone back and ') + 'count the coins on screen.',
      'Push coins aside to see the answer written on the floor.',
      (pc ? 'Double-click' : 'Double-tap') + ' to drop new coins. Use the menu button at the top right to come back here.',
    ];
    const items = tr(koItems, enItems);
    if (input.name === 'motion') items.push(tr('흔드는 방향과 동전 움직임이 반대로 느껴지면 설정에서 축 반전을 바꿔 보세요.', 'If the coins seem to move the wrong way, change Flip axes in Settings.'));
    document.getElementById('helpList').innerHTML = items.map(t => `<li>${t}</li>`).join('');
  }

  // 언어 목록 화면: 번역 파일이 더해진 언어가 저절로 목록에 나온다
  function buildLangList() {
    const box = document.getElementById('langList');
    if (box) box.innerHTML = LANGS.map(l => `<button type="button" class="btn mode${l.code === settings.lang ? ' on' : ''}" data-act="lang" data-lang="${l.code}"><b>${esc(l.name)}</b></button>`).join('');
    const now = document.getElementById('langNow');
    if (now) now.textContent = (LANGS.find(l => l.code === settings.lang) || LANGS[1]).name;
  }
  // 언어 바꾸기: data-en이 있는 글씨는 영어/한국어를 바꿔 끼우고, 화면마다 다시 그린다
  function applyLang() {
    document.documentElement.lang = settings.lang;
    document.title = tr('코인 오라클', 'Coin Oracle');
    document.querySelectorAll('[data-en]').forEach(el => {
      if (el.dataset.ko === undefined) el.dataset.ko = el.innerHTML;
      el.innerHTML = tr(el.dataset.ko, el.dataset.en);
    });
    buildLangList();
    buildPhysControls();
    refreshSettings();
    if (!panels.zodiac.hidden) refreshZodiac(true);
    if (!panels.coin.hidden) refreshCoinShop();
    if (!panels.tosspair.hidden || !panels.tossadd.hidden) refreshToss();
    if (!panels.bg.hidden) refreshBgShop();
    fillHelp();
    hudCache = ''; updateHud();
  }

  menu.addEventListener('pointerdown', e => e.stopPropagation());
  menu.addEventListener('click', e => {
    const btn = e.target.closest('button');
    if (!btn) return;
    initAudio();
    const act = btn.dataset.act;
    if (act === 'start') showPanel('mode');
    else if (act === 'mode') {
      mode = Number(btn.dataset.mode);
      if (mode === 2) { settings.zodiac = []; zodView = null; showPanel('zodiac'); refreshZodiac(true); }   // 고르는 화면은 늘 아무것도 안 고른 채로 시작
      else if (mode === 3) showPanel('spread');
      else if (mode === 1) { tossNew = {}; tossDraft = { a: '', b: '' }; document.getElementById('tossA').value = ''; document.getElementById('tossB').value = ''; showPanel('tosspair'); refreshToss(); }
      else if (mode === 4) { showPanel('memo'); refreshMemo(); }
      else if (mode === 6) { showPanel('hide'); refreshHide(); }
      else enterGame();
    }
    else if (act === 'zod') {
      const raw = btn.dataset.zod, z = /^\d+$/.test(raw) ? Number(raw) : raw, sel = settings.zodiac;
      const order = battleSets().flatMap(b => b.items());   // 고른 순서와 상관없이 목록 순서대로
      if (!sel.includes(z) && sel.length >= pickRange()[1]) return;   // 12개까지
      settings.zodiac = sel.includes(z) ? sel.filter(x => x !== z) : sel.concat(z).sort((a, b) => order.indexOf(a) - order.indexOf(b));
      saveSettings(); refreshZodiac();
    }
    else if (act === 'lang') { if (LANGS.some(l => l.code === btn.dataset.lang)) { settings.lang = btn.dataset.lang; saveSettings(); applyLang(); } }
    else if (act === 'langMenu') { showPanel('lang'); buildLangList(); }
    else if (act === 'battleSet') {   // 종류를 바꾸면 고른 것은 비운다
      if (settings.battleSet !== btn.dataset.set) { zodDelArm = null; settings.battleSet = btn.dataset.set; saveSettings(); refreshZodiac(true); }   // 고른 코인은 그대로 (세트를 섞어 고를 수 있음)
    }
    else if (act === 'zodGo') { if (settings.zodiac.length >= pickRange()[0]) { finalists = null; enterGame(); } }
    else if (act === 'memStage') { setMemStage(settings.memStage + Number(btn.dataset.d)); saveSettings(); refreshMemo(); }
    else if (act === 'hideStage') { settings.hideStage = Math.min(Math.max(1, hideMaxStage()), Math.max(1, settings.hideStage + Number(btn.dataset.d))); saveSettings(); refreshHide(); }
    else if (act === 'hideGo') { if (hideMaxStage() >= 1) enterGame(); }
    else if (act === 'memPlayers') { settings.memPlayers = Number(btn.dataset.v); saveSettings(); refreshMemo(); }
    else if (act === 'memGo') { if (settings.memStage <= memMaxStage()) enterGame(); }
    else if (act === 'spread') { settings.tarotSpread = Number(btn.dataset.spread) === 3 ? 3 : 1; saveSettings(); enterGame(); }
    else if (act === 'tossCoin') { tossDraft = { a: document.getElementById('tossA').value, b: document.getElementById('tossB').value }; tossEdit = { pk: btn.dataset.pair, side: btn.dataset.side }; showPanel('tosscoin'); refreshTossCoin(); }
    else if (act === 'tossSet') {
      if (tossEdit) { setPairCfg(tossEdit.pk, tossEdit.side, btn.dataset.v); saveSettings(); tossSprites = {}; }
      tossBackTo();
    }
    else if (act === 'tossCoinBack') tossBackTo();
    else if (act === 'tossPick') { settings.tossPick = btn.dataset.pair; tossDelArm = false; saveSettings(); refreshToss(); }   // 고르기만 한다. 시작은 '시작하기'
    else if (act === 'tossStart') enterGame();
    else if (act === 'tossOpenAdd') { showPanel('tossadd'); refreshToss(); }
    else if (act === 'tossAddBack') { showPanel('tosspair'); refreshToss(); }
    else if (act === 'tossDelSel') {
      const m = /^c(\d+)$/.exec(settings.tossPick || '');
      if (!m || !settings.tossCustom[Number(m[1])]) return;
      if (!tossDelArm) { tossDelArm = true; refreshToss(); return; }   // 한 번 더 누르면 지운다
      settings.tossCustom.splice(Number(m[1]), 1);
      settings.tossPick = 'p0'; tossDelArm = false; saveSettings(); refreshToss();
    }
    else if (act === 'tossAdd') {
      const a = document.getElementById('tossA').value.trim(), b2 = document.getElementById('tossB').value.trim();
      if (!a || !b2) { showCoinToast(tr('두 칸 모두 적어 주세요.', 'Fill in both boxes.')); return; }
      if (a === b2) { showCoinToast(tr('두 가지는 서로 달라야 해요.', 'The two choices must differ.')); return; }
      let i = settings.tossCustom.findIndex(q => q.a === a && q.b === b2);
      if (i < 0) { settings.tossCustom.push({ a, b: b2, f: tossNew.f, bk: tossNew.b }); if (settings.tossCustom.length > 12) settings.tossCustom.shift(); i = settings.tossCustom.findIndex(q => q.a === a && q.b === b2); }
      settings.tossPick = 'c' + i; tossNew = {}; tossDraft = { a: '', b: '' }; document.getElementById('tossA').value = ''; document.getElementById('tossB').value = ''; saveSettings(); showPanel('tosspair'); refreshToss(); showCoinToast(tr('추가했어요', 'Added'));
    }
    else if (act === 'toMode') showPanel('mode');
    else if (act === 'settings') showPanel('settings');
    else if (act === 'phys') showPanel('phys');
    else if (act === 'bgShop') { showPanel('bg'); refreshBgShop(); }
    else if (act === 'coinShop') { coinView = null; showPanel('coin'); refreshCoinShop(); }
    else if (act === 'zodOpen') { zodView = btn.dataset.set; zodDelArm = null; settings.zodiac = []; saveSettings(); refreshZodiac(true); }
    else if (act === 'zodBack') { if (zodView) { zodView = null; zodDelArm = null; settings.zodiac = []; saveSettings(); refreshZodiac(true); } else showPanel('mode'); }
    else if (act === 'zodAddSet' || act === 'zodEditSet') {
      let st;
      if (act === 'zodAddSet') { st = { id: newCustomId(), name: '', coins: [] }; custom.sets.push(st); saveCustom(); }
      else { st = zodView && userSetById(zodView.slice(5)); if (!st) return; }
      showPanel('coin'); coinReturn = 'zodiac'; coinView = 'edit:' + st.id; refreshCoinShop();
      if (act === 'zodAddSet') setTimeout(() => { const i = document.querySelector('[data-inp="setName"]'); if (i) i.focus(); }, 50);
    }
    else if (act === 'zodDelSet') {
      const st = zodView && userSetById(zodView.slice(5)); if (!st) return;
      if (zodDelArm !== st.id) { zodDelArm = st.id; refreshZodiac(); return; }   // 한 번 더 누르면 지운다
      custom.sets = custom.sets.filter(x => x.id !== st.id);
      for (const c of st.coins) if (!custom.sets.some(x => x.coins.includes(c))) delete custom.coins[c];
      settings.zodiac = []; zodView = null; zodDelArm = null; saveCustom(); saveSettings(); iconSprites = {}; refreshZodiac(true);
    }
    else if (['coinPrev', 'coinSet', 'coinSetBack', 'setNew', 'setEdit', 'coinEditBack', 'setDel', 'coinEdit', 'coinDel', 'coinAdd', 'addTab', 'addFrom', 'addIcon', 'addEmoji', 'addAuto', 'addText', 'coinTab', 'coinBase', 'autoPhoto', 'altIcon', 'gSearch', 'gPaste', 'gNew', 'pNew'].includes(act)) coinShopAct(act, btn);
    else if (act === 'pickBg') { settings.bg = btn.dataset.bg; saveSettings(); rebuildBg(); refreshBgShop(); }
    else if (act === 'bgMotion') { settings.bgMotion = settings.bgMotion === false; saveSettings(); refreshBgShop(); }
    else if (act === 'pickCoin') {   // 기본 코인이든 세트 코인이든 누른 코인을 동전 던지기·잔돈 맞추기에 씀
      const raw = btn.dataset.coin, c = COIN_SKINS.find(x => x.key === raw);
      if (c) { if ((settings.rounds || 0) < c.unlock) return; settings.coin = c.key; }
      else settings.coin = /^\d+$/.test(raw) ? Number(raw) : raw;
      saveSettings(); coinSprite = makeCoinSprite(R, dpr, skinKey()); faceSprites = {}; refreshCoinShop();
      if (mySetCoin() !== null) spriteOf({ zod: mySetCoin(), x: 0, y: 0, vx: 0, vy: 0 });   // 그림을 미리 불러 둠
      showCoinToast(tr(`${c ? nm(c) : coinName(settings.coin)}을(를) 기본 코인으로 설정했어요`, `${c ? nm(c) : coinName(settings.coin)} is now your default coin`));
    }
    else if (act === 'help') { fillHelp(); showPanel('help'); }
    else if (act === 'back') showPanel('title');

    const set = btn.dataset.set || (btn.parentElement && btn.parentElement.dataset.set);
    if (set === 'sound') settings.sound = !settings.sound;
    else if (set === 'music') { settings.music = !settings.music; if (!settings.music) stopMusic(); }
    else if (set === 'sparks') settings.sparks = !settings.sparks;
    else if (set === 'vibrate') { settings.vibrate = !settings.vibrate; if (settings.vibrate && navigator.vibrate) navigator.vibrate(60); }
    else if (set === 'portrait') { settings.portrait = !settings.portrait; applyOrientationLock(true); }
    else if (act === 'resetPhys') {
      for (const d of PHYS_DEFS) P[d.key] = d.def;
      applyPhysChange('coinSize');
      saveSettings(); refreshSettings();
    }
    else if (set === 'flip' && input.name === 'motion') input.cycleFlip();
    if (set) { saveSettings(); refreshSettings(); if (set === 'sound' && settings.sound) playClink(0.6, false); }
  });

  menuBtn.addEventListener('pointerdown', e => e.stopPropagation());
  menuBtn.addEventListener('click', e => { e.stopPropagation(); openTitle(); });

  resize();
  buildPhysControls();
  fillHelp();
  openTitle();
  applyLang();
  if (settings.portrait) applyOrientationLock(false);   // 홈 화면 앱이면 처음부터 잠김
  requestAnimationFrame(frame);

  // 테스트용 (콘솔에서 확인 가능)
  window.__coinShake = {
    get menuZone() { return menuZone; },
    get state() { return state; },
    get coins() { return coins; },
    get lotto() { return lotto; },
    get finalCount() { return finalCount; },
    get sparks() { return sparks.length; },
    get spriteCount() { return Object.keys(faceSprites).length; },
    get hitLoaded() { return !!(hitBufs.normal && hitBufs.tarot); },
    get view() { return { W, H, BW, BH, viewX, viewY, R, screenRect, bodyRect }; },
    fair: (n, size) => fairBoxScale(n, size),
    _result: () => showResult(),   // 시험용
    start: () => { if (state === 'ready' || state === 'stopped') startRound(); },
    // 확률 시험: 실제 물리로 여러 판을 빠르게 돌려 화면 안에 남은 개수를 센다
    sim(opts) {
      const { rounds = 100, scale = 0, n = 10, size = 1, shake = [2, 5], simMode = 1, phys = {}, style = 'normal', mix = {} } = opts || {};
      const mixSave = Object.assign({}, MIX); Object.assign(MIX, mix);
      const physSave = {}; for (const k in phys) { physSave[k] = P[k]; P[k] = phys[k]; }
      const save = { coins, state, mode, coinSize: P.coinSize, sparks: settings.sparks, coinsSet: settings.coins };
      P.coinSize = size; settings.sparks = false; settings.coins = n; mode = simMode; boxOverride = scale;
      R = minDim / 9 * effCoinSize(); applyBox();
      const counts = [], battle = [];
      for (let r = 0; r < rounds; r++) {
        // 떨어뜨린 직후처럼 화면 안에 흩어 놓기
        coins = [];
        for (let i = 0; i < n; i++) {
          let x, y, tries = 0;
          do { x = viewX + R + Math.random() * (W - 2 * R); y = viewY + R + Math.random() * (H - 2 * R); }
          while (tries++ < 50 && coins.some(o => Math.hypot(o.x - x, o.y - y) < 2 * R));
          coins.push({ x, y, vx: 0, vy: 0, ang: 0, w: 0, fric: randFric(), kind: i % 2 ? 'silver' : 'gold' });
        }
        const body = new PhoneBody(), hand = new HumanShaker();
        newFloor();
        // 흔드는 버릇 흉내: snap = 손목을 한쪽으로 세게 꺾는 버릇(방향 고정), gentle = 살살
        const th = Math.random() * Math.PI * 2, sgn = Math.random() < 0.5 ? -1 : 1;
        if (style === 'snap' || style === 'gentle') {
          const ns = hand.newStroke.bind(hand), np = hand.newPattern.bind(hand);
          const fix = () => {
            if (style === 'snap') { hand.theta = th; hand.asym = 0.7 * sgn; hand.nextAmp = Math.max(hand.nextAmp, 0.05); }
            if (style === 'gentle') { hand.nextAmp = 0.012 + Math.random() * 0.01; }
          };
          hand.newStroke = () => { ns(); fix(); };
          hand.newPattern = () => { np(); fix(); };
          fix(); hand.amp = hand.nextAmp;
        }
        const T = shake[0] + Math.random() * (shake[1] - shake[0]);
        state = 'shaking';
        for (let t = 0; t < T + 1.5; t += DT) {
          // endsnap: 평소처럼 흔들다가 마지막 0.4초에 한쪽으로 세게 휙
          if (style === 'endsnap' && t > T - 0.4 && t < T) { hand.nextAmp = 0.09; hand.asym = 0.7 * sgn; hand.theta = th; }
          body.step(hand.target(DT, t < T), DT);
          physicsStep(body.acc.x * P.shake, body.acc.y * P.shake);
        }
        counts.push(coins.filter(isOnScreen).length);
        const vis = coins.filter(isOnScreen), g = vis.filter(c => c.kind === 'gold').length;
        battle.push(Math.sign(g - (vis.length - g)));
      }
      coins = save.coins; state = save.state; mode = save.mode; P.coinSize = save.coinSize; settings.sparks = save.sparks; settings.coins = save.coinsSet;
      for (const k in physSave) P[k] = physSave[k];
      Object.assign(MIX, mixSave); floorBumps = [];
      boxOverride = 0; R = minDim / 9 * effCoinSize(); applyBox(); sparks.length = 0;
      const half = n / 2;
      const m3 = [0, 1, 2].map(r => counts.filter(c => c > 0 && c % 3 === r).length / rounds);
      const hist = Array.from({ length: n + 1 }, (_, k) => counts.filter(c => c === k).length / rounds);
      const vs = { gold: battle.filter(x => x > 0).length / rounds, silver: battle.filter(x => x < 0).length / rounds, tie: battle.filter(x => x === 0).length / rounds };
      return { vs, hist, zero: hist[0], m3, box: scale, mean: counts.reduce((x, y) => x + y, 0) / rounds, low: counts.filter(c => c > 0 && c < half).length / rounds, high: counts.filter(c => c > half).length / rounds };
    },
  };

  // ───────────────────────── 스크롤 바 ─────────────────────────
  // 설정·도움말·운세 카드: 스크롤하는 동안만 얇은 막대가 보였다가 잠시 뒤 사라진다 (휴대폰과 같은 방식)
  document.addEventListener('scroll', e => {
    const el = e.target;
    if (!(el instanceof HTMLElement) || !el.matches('.rows.scroll, .fc-scroll, #helpList, .zod-grid, #tossList')) return;
    let th = el.querySelector(':scope > .sb-thumb');
    if (!th) { th = document.createElement('div'); th.className = 'sb-thumb'; el.appendChild(th); }
    const ch = el.clientHeight, sh = el.scrollHeight;
    if (sh <= ch + 1) return;
    const h = Math.max(24, ch * ch / sh);
    th.style.height = h + 'px';
    th.style.top = el.scrollTop + (el.scrollTop / (sh - ch)) * (ch - h) + 'px';
    th.classList.add('on');
    clearTimeout(th._t);
    th._t = setTimeout(() => th.classList.remove('on'), 800);
  }, true);
  // PC: 손 모양 커서로 잡아 끌면 스크롤 (휴대폰에서 손가락으로 끄는 것처럼). 버튼·조절 막대에서 시작하면 그대로 그 조작
  let scrollDrag = null;
  document.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    const el = e.target.closest && e.target.closest('.rows.scroll, .fc-scroll, #helpList, .zod-grid, #tossList');
    if (!el || e.target.closest('button:not(.zod):not(#tossList button), input, select, a')) return;   // 동전 고르기 칸은 동전 위에서 끌어도 스크롤
    scrollDrag = { el, y: e.clientY, top: el.scrollTop, moved: false };
  }, true);
  window.addEventListener('pointermove', e => {
    if (!scrollDrag) return;
    const dy = e.clientY - scrollDrag.y;
    if (Math.abs(dy) > 4) { scrollDrag.moved = true; scrollDrag.el.classList.add('dragging'); }
    if (scrollDrag.moved) scrollDrag.el.scrollTop = scrollDrag.top - dy;
  });
  window.addEventListener('pointerup', () => {
    if (!scrollDrag) return;
    scrollDrag.el.classList.remove('dragging');
    if (scrollDrag.moved) window.addEventListener('click', ev => { ev.stopPropagation(); ev.preventDefault(); }, { capture: true, once: true });
    scrollDrag = null;
  });

  // ───────────────────────── PWA ─────────────────────────
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    });
  }
})();
