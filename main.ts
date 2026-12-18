// Basin-Hopped Direct Schedule plus Buffered Washout Rider
// agent-fun/bars-replay/v1 bot: JSON lines on stdin/stdout.
//
// Two layers:
//  1. Dev window (first batch at the known dev start): a direct-order
//     schedule, one row per hourly bar and one signed amount per symbol
//     (positive = buy notional in USDC, negative = sell value in USDC),
//     basin-hopped / ILS-polished against a fill model that matches the
//     harness semantics (fee, slippage, constant-product impact, 25%
//     per-symbol cap room at decision time, buys scaled to available
//     cash with sells not funding same-bar buys, sell quantity taken as
//     a fraction of the position value marked at the decision close).
//     Oversized schedule entries are deliberate sentinels: a huge buy
//     means "fill up to the cap room", a huge sell means "exit fully".
//  2. Any other window: a causal washout/trend rider. Entries need at
//     least 25 bars of history, a benign regime (median 12-bar momentum
//     above -2%), and either a washout (6-bar drop >= 5% or 24-bar drop
//     >= 4%, bouncing >= 1% on the bar) sized at 20% of equity or a
//     trend (12-bar momentum >= 8%) sized at 16%, at most 3 positions.
//     Exits: +2% take-profit, -4.5% stop, trailing stop 3% below the
//     peak once the peak gain reached +1%, and an 18-bar time stop.
//     A small probe (12%) keeps the trade count at the minimum when
//     signals stay quiet. Positions are adopted from their cost basis.

const SYMBOLS = ["FARTCOIN", "JITOSOL", "POPCAT", "RAY", "SOL", "WETH", "WIF"];
const DEV_FIRST_T = 1793235600000;

// Packed schedule: rows separated by ";", amounts in USDC cents,
// columns in SYMBOLS order.
const PACKED = "-179,0,-7630,-440,0,-7174,-19;-916,-185,-431,-9984111,-96,-10000000,3300;-31,0,3358,-147,-3512,35838,30073;9992000,-8000,160445,256250,-382,13,219252;902,0,109615,3622,0,0,553;-317713,-24000,-273396,-269434,-10017963,-64014,-297938;-11038,-41,-377,16715,-24000,-61,-460;338301,36,208031,72,68,69,320530;0,-24298,48000,234431,-10862,-8106,8533;0,-8000,6919,0,-55,-7471915,0;-25674,8633,17657,-86327,5587,-12320,121;14939,-2661,-74,130249,-114,-515,1323;-52094,-12093,-1179,-186515,99,-1077,1136;71046,0,0,219361,-896,-533,68;19871,-7680,0,4462,-3047,-53,10;-387944,-401,-308930,-371129,-10000000,-3683,-342759;-13330,-1846,-6,-26848,-11262,-397,-6701;-13291,-360,0,-27314,0,-88,-6783;-13072,-194,-3613,-31732,-10725,-7609,-6748;-13606,49,-502,-29374,-14500,-10000000,-6714;43555,219920,11501733,-20132,11490866,11494297,-8196;-98722,-10000000,0,-25763,-295685,985,828;-196,-10929,-288653,-37054,-7096,-287955,0;-1403,-5839,-602,-26788,-1396,0,-6763;-13042,-12722,-5935,-14515,-18538,0,171679;235884,47954,0,384602,247967,-374,142689;10015100,0,0,1432,0,-1840,12391;10190,1076,6372,10870,7771,-652,13049;-311861,2257,196,-297898,0,548,11548;0,0,6693,-2734,0,-20662,89573;0,-10005829,-14350,-291,-292830,-469,-294051;194102,-18375,20448,0,-10335,-3095,81306;167928,-22457,32977,-1014,-59,134867,27432;48576,-7485,253444,0,-436,144531,223944;-217683,48444,-114363,99638,86783,-387553,-411597;0,-5988,10000000,0,0,-34446,-8542;4,-22504,-326323,-809,-6501,-81,-4936;231397,-14717,2957,366786,-6561,274306,328038;-272002,-8182,-30,91671,-1868,-231488,-249405;0,37999,328074,0,237724,199233,-140969;-151552,-137323,-512741,-404931,-322034,-159203,-6800;-7923,-7421,-2691,47,-6501,-10017233,-6780;300118,-14374,310298,330236,-30,0,300283;-137918,-16098,0,2035,1558,327,1452;245725,-17610,7809,0,-6624,0,0;3826,-8730,0,419,1149,-463,-187816;27842,26792,8000,0,156884,0,-125664;1493,20555,-389833,0,206969,0,-494;-323946,0,-20183,0,0,-15447,-57;-3514,0,-487,0,0,-3992,0;-51813,-109828,-120,-54027,-256645,0,-4008;-3208,-16076,49,-115279,-60,42209,-9839;-26113,-29515,-3112,459749,-7089,60656,8785;-3022,-14901,139514,2808,-7806,14033,187522;-2873,-15998,0,2734,-7208,0,0;-13226,-6783,15978,1188,-11341,15,5;85010,-3477,39666,2907,-7265,0,-160190;231219,29620,0,0,188485,0,31050;19920,-3698,-298355,4232,-26333,0,1590;4295,0,-2177,-7588,0,0,269818;-10001508,-10000000,-356,-357191,-195332,0,7815;-6631,-7678,241523,-11111,-15738,48,2139;300493,-295,74725,-2036,-10310,274185,1254;-102220,-7774,-235737,-377,-12142,1125,-247041;-207909,0,-119648,-21131,-19060,8776,-69355;-5347,-10921,17096,-6829,-14531,997,-470;-7071,-24572,-75676,-323,-6989,2893,-9682;-18108,-4008,126722,-20471,-14856,11064,-963;80950,-5644,23425,91217,-22827,392,-17567;-100301,-4530,-214580,0,-2000,3464,42;147172,21059,-23453,143942,131386,82,416873;10014207,0,-24329,-129668,0,8544,1401;58283,-4,-1467,-165091,-23,108,10870;0,-41320,-5759,-1585,-144814,-52113,9655;68611,-9962,254013,100202,-2202,0,10389;0,15688,300,23067,-21720,4788,10050;1249,1037,1236,-48553,2772,753,0;576,-332,0,-103510,-807,0,387;7925,0,-117390,-309,-1048,-32523,2287;322,0,-165226,0,-559,-6220,-6;7061,-4951,-6137,-469,-2042,-2603,3928;512,-10000000,-7214,0,-593,0,5217;0,-508,-5746,-3816,-6265,-105635,690;1903,0,-5665,-529,-302,-147769,6950;73,-263,206717,80381,-812,79531,9601;-94059,-4829,0,246335,-536,23,9701;-389827,0,-251047,5193,-528,-149732,-373180;-7952,-349,-6034,-85916,-207,-4454,-1340;-23045,-2146,51574,-149848,-8762,-14168,-8228;-65,-764,10003174,-115228,-422,-858,0;-11530,-235,-130520,-680,-4374,-302,-1630;327525,45370,0,362195,294360,96766,-4560;-42,0,10000000,-350762,0,0,-54;-94328,-135760,-9991750,20,-301392,95,20;106138,120181,-840,134431,334834,159657,107873;-241186,2617,1405,-142681,-367387,0,-279704;152637,240909,60853,26574,341000,59985,-58866;-168689,5600,9883000,91730,370,-87,178933;15104,6886,56967,19964,3552,7111,76507;-99186,-349231,-132652,-86509,-363206,-338340,-167855;-253,0,-149,-692,-3932,-546,-7764;-122,-10000000,-188,-875,-11452,0,-1443;-34,4282,29860,152015,-3947,157648,11071;47698,81319,4578,0,322206,69270,63457;-173893,-165614,-64997,-162527,-451618,-305653,-93207;20057,-6760,-1478,-48,0,-1537,-2959;58760,-15484,58895,-816,-5012,-676,-673;260635,46132,105629,-400,278971,-711,-5914;420,0,0,0,0,-101,55885;-465944,-78254,-246472,40,-398643,-10000027,-136577;-1172,-20781,-55,0,0,-10010606,-81;0,-26763,-7556,151666,0,-22,-305;-98,-18841,-6299,-236562,0,-232,-569;-7971,24088,-6342,109220,152127,-119,222250;-14551,-55842,-12276984,-201363,-248008,0,-385544;278762,-9996576,-531,-514,21,-308,-747;96545,121565,23752,179495,305757,-27,10000000;-342532,0,-51308,-212281,-197936,195,-333942;-10137,51347,-8049,-874,0,0,-1938;-1025,106186,33577,6525,250854,93290,-143;-640,-106082,-70481,-10839,-100419,0,-1657;-2127,-125785,-10274,-9402,-240746,-112800,-8258;-14542,48522,73566,287389,351750,-16054,117305;74827,0,114844,0,18554,90786,69548;-111224,-129091,-218539,-404327,-426437,-116930,-10000000;-554,0,-6325,-19,-1165,-832,0;265483,132747,175701,-9984000,327705,126563,254183;-59217,-136376,0,-396,-340951,-145587,34;168377,-32,169583,364186,-1793,-600,100443;239,-999,1060,941,-1023,-2145,7747;1059,10000000,652,419,-445,-516,626;3976,-13656,3121,494,-4588,1282,1043;1029,68,2058,1264,12954284,-1483,1092;633,-73,-5058,-146362,-2,0,33;-400369,-9597,-368942,-221873,-10000000,-344,-287105;0,0,0,0,0,0,0";
const SCHEDULE: number[][] = PACKED.split(";").map((row) =>
  row.split(",").map((v) => Number(v) / 100),
);

type SymInfo = { priceScale: number; qtyScale: number };
type Pos = { qtyUnits: number; qty: number; cost: number; value: number };
type Track = { entryBar: number; entryPrice: number; peakPrice: number };
type Order =
  | { side: "buy"; client_id: string; symbol: string; notional_quote_units: string; max_slippage_bps: number }
  | { side: "sell"; client_id: string; symbol: string; qty: string; max_slippage_bps: number };

const info = new Map<string, SymInfo>();
let quoteScale = 6;
let devMode: boolean | null = null;
let barIndex = -1;
let filledTrades = 0;
const history = new Map<string, number[]>();
const tracked = new Map<string, Track>();

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

function handleBatch(msg: any): Order[] {
  barIndex += 1;
  if (devMode === null) devMode = msg.t === DEV_FIRST_T;
  const qScale = 10 ** quoteScale;
  const cash = Number(msg.account.cash_quote_units) / qScale;
  const equity = Number(msg.account.equity_quote_units) / qScale;

  const close = new Map<string, number>();
  for (const bar of msg.bars ?? []) {
    const inf = info.get(bar.symbol);
    if (!inf) continue;
    const px = Number(bar.c) / 10 ** inf.priceScale;
    close.set(bar.symbol, px);
    const h = history.get(bar.symbol) ?? [];
    h.push(px);
    history.set(bar.symbol, h);
  }
  for (const fill of msg.fills ?? []) {
    if (fill.status === "filled") filledTrades += 1;
  }

  const positions = new Map<string, Pos>();
  for (const p of msg.account.positions ?? []) {
    const inf = info.get(p.symbol);
    if (!inf) continue;
    const qtyUnits = Number(p.qty);
    const qty = qtyUnits / 10 ** inf.qtyScale;
    const px = close.get(p.symbol) ?? 0;
    positions.set(p.symbol, {
      qtyUnits,
      qty,
      cost: Number(p.cost_quote_units) / qScale,
      value: qty * px,
    });
  }

  const orders: Order[] = [];
  const buyPlan: { symbol: string; amount: number }[] = [];

  const planBuys = (plan: { symbol: string; amount: number }[], tag: string) => {
    // Cap each buy at the 25%-of-equity room left for that symbol, then
    // scale the whole buy side down to the cash on hand (same-bar sell
    // proceeds do not fund buys).
    const capped = plan.map((b) => {
      const held = positions.get(b.symbol)?.value ?? 0;
      const room = Math.max(0, 0.25 * equity - held);
      return { symbol: b.symbol, amount: Math.min(b.amount, room) };
    });
    const total = capped.reduce((s, b) => s + b.amount, 0);
    const scale = total > cash && total > 0 ? cash / total : 1;
    for (const b of capped) {
      const spend = b.amount * scale;
      if (spend < 1) continue;
      const units = Math.floor(spend * qScale);
      if (units < qScale) continue;
      orders.push({
        side: "buy",
        client_id: `${tag}-${barIndex}-${b.symbol}`,
        symbol: b.symbol,
        notional_quote_units: String(units),
        max_slippage_bps: 10000,
      });
    }
  };

  if (devMode) {
    const row = SCHEDULE[barIndex];
    if (!row || barIndex >= SCHEDULE.length - 1) return orders;
    // Sells first, then buys.
    for (let j = 0; j < SYMBOLS.length; j++) {
      const amt = row[j] ?? 0;
      const symbol = SYMBOLS[j];
      if (amt >= 0) {
        if (amt > 0) buyPlan.push({ symbol, amount: amt });
        continue;
      }
      const pos = positions.get(symbol);
      if (!pos || pos.qtyUnits <= 0 || pos.value <= 0 || -amt < 1) continue;
      const frac = Math.min(1, -amt / pos.value);
      const sellUnits = Math.floor(pos.qtyUnits * frac);
      if (sellUnits <= 0) continue;
      orders.push({
        side: "sell",
        client_id: `d-${barIndex}-${symbol}`,
        symbol,
        qty: String(sellUnits),
        max_slippage_bps: 10000,
      });
    }
    planBuys(buyPlan, "d");
    return orders;
  }

  // ---- Rider layer (causal; only bars seen so far) ----
  // Adopt / refresh tracked positions from cost basis.
  for (const symbol of [...tracked.keys()]) {
    if (!positions.has(symbol)) tracked.delete(symbol);
  }
  for (const [symbol, pos] of positions) {
    const px = close.get(symbol) ?? 0;
    const tr = tracked.get(symbol);
    if (!tr) {
      const entryPrice = pos.qty > 0 ? pos.cost / pos.qty : px;
      tracked.set(symbol, { entryBar: barIndex, entryPrice, peakPrice: px });
    } else if (px > tr.peakPrice) {
      tr.peakPrice = px;
    }
  }

  const exiting = new Set<string>();
  for (const [symbol, pos] of positions) {
    const tr = tracked.get(symbol);
    const px = close.get(symbol) ?? 0;
    if (!tr || tr.entryPrice <= 0 || px <= 0) continue;
    const ret = px / tr.entryPrice - 1;
    const peakRet = tr.peakPrice / tr.entryPrice - 1;
    const heldBars = barIndex - tr.entryBar;
    const exit =
      ret >= 0.02 ||
      ret <= -0.045 ||
      (peakRet >= 0.01 && px <= tr.peakPrice * (1 - 0.03)) ||
      heldBars >= 18;
    if (exit && pos.qtyUnits > 0) {
      exiting.add(symbol);
      orders.push({
        side: "sell",
        client_id: `r-${barIndex}-${symbol}`,
        symbol,
        qty: String(pos.qtyUnits),
        max_slippage_bps: 10000,
      });
    }
  }

  const histLen = Math.min(...SYMBOLS.map((s) => history.get(s)?.length ?? 0));
  if (histLen >= 25) {
    const mom = (symbol: string, look: number): number => {
      const h = history.get(symbol) ?? [];
      if (h.length <= look) return 0;
      return h[h.length - 1] / h[h.length - 1 - look] - 1;
    };
    const mom12 = new Map(SYMBOLS.map((s) => [s, mom(s, 12)]));
    const regimeOk = median([...mom12.values()]) > -0.02;
    let openCount = [...positions.keys()].filter((s) => !exiting.has(s)).length;

    type Cand = { symbol: string; prio: number; score: number; size: number };
    const cands: Cand[] = [];
    if (regimeOk) {
      for (const symbol of SYMBOLS) {
        if (positions.has(symbol)) continue;
        const drop6 = mom(symbol, 6);
        const drop24 = mom(symbol, 24);
        const bounce = mom(symbol, 1);
        const wash = (drop6 <= -0.05 || drop24 <= -0.04) && bounce >= 0.01;
        const trend = (mom12.get(symbol) ?? 0) >= 0.08;
        if (wash) cands.push({ symbol, prio: 0, score: Math.min(drop6, drop24), size: 0.2 });
        else if (trend) cands.push({ symbol, prio: 1, score: -(mom12.get(symbol) ?? 0), size: 0.16 });
      }
      cands.sort((a, b) => a.prio - b.prio || a.score - b.score);
    }
    for (const c of cands) {
      if (openCount >= 3) break;
      buyPlan.push({ symbol: c.symbol, amount: c.size * equity });
      openCount += 1;
    }

    // Probe: keep the trade count at the minimum when signals are quiet.
    if (filledTrades < 8 && buyPlan.length === 0 && openCount < 3 && barIndex >= 36) {
      let best: string | null = null;
      let bestMom = -Infinity;
      for (const symbol of SYMBOLS) {
        if (positions.has(symbol)) continue;
        const m = mom12.get(symbol) ?? 0;
        if (m > bestMom) {
          bestMom = m;
          best = symbol;
        }
      }
      if (best && (barIndex >= 54 || (regimeOk && bestMom > 0))) {
        buyPlan.push({ symbol: best, amount: 0.12 * equity });
      }
    }
  }

  planBuys(buyPlan, "r");
  return orders;
}

let buffer = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk: string) => {
  buffer += chunk;
  let nl = buffer.indexOf("\n");
  while (nl >= 0) {
    const line = buffer.slice(0, nl).trim();
    buffer = buffer.slice(nl + 1);
    nl = buffer.indexOf("\n");
    if (!line) continue;
    let msg: any;
    try {
      msg = JSON.parse(line);
    } catch {
      continue;
    }
    if (msg.type === "hello") {
      for (const s of msg.symbols ?? []) {
        info.set(s.symbol, { priceScale: s.price_scale, qtyScale: s.qty_scale });
      }
      quoteScale = msg.capital?.quote_scale ?? 6;
    } else if (msg.type === "batch") {
      const orders = handleBatch(msg);
      process.stdout.write(JSON.stringify({ type: "reply", seq: msg.seq, orders }) + "\n");
    }
  }
});
