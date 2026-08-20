/* ==========================================
   SIGNALAI STAGE 7
   MULTI-TIMEFRAME SIGNAL ENGINE
========================================== */


/* ==========================================
   CRYPTO DATA
========================================== */

async function getCryptoCandles(symbol, interval = "15m") {

  const url =
    `https://api.binance.com/api/v3/klines` +
    `?symbol=${symbol}` +
    `&interval=${interval}` +
    `&limit=250`;

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(
      `Crypto data request failed: ${response.status}`
    );
  }

  const data = await response.json();

  return data.map(k => ({
    time: Number(k[0]),
    open: Number(k[1]),
    high: Number(k[2]),
    low: Number(k[3]),
    close: Number(k[4]),
    volume: Number(k[5])
  }));
}


/* ==========================================
   GOLD DATA
========================================== */

async function getGoldCandles(interval = "15m") {

  let range = "5d";
  let yahooInterval = "15m";

  if (interval === "5m") {
    range = "5d";
    yahooInterval = "5m";
  }

  if (interval === "15m") {
    range = "5d";
    yahooInterval = "15m";
  }

  if (interval === "1h") {
    range = "1mo";
    yahooInterval = "1h";
  }

  if (interval === "4h") {
    range = "3mo";
    yahooInterval = "1h";
  }

  if (interval === "1d") {
    range = "1y";
    yahooInterval = "1d";
  }

  const url =
    "https://query1.finance.yahoo.com/v8/finance/chart/GC=F" +
    `?range=${range}` +
    `&interval=${yahooInterval}`;

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(
      `Gold data request failed: ${response.status}`
    );
  }

  const json = await response.json();

  const result =
    json.chart.result[0];

  const quote =
    result.indicators.quote[0];

  const candles = [];

  result.timestamp.forEach((timestamp, i) => {

    if (
      quote.open[i] == null ||
      quote.high[i] == null ||
      quote.low[i] == null ||
      quote.close[i] == null
    ) {
      return;
    }

    candles.push({
      time: timestamp * 1000,
      open: Number(quote.open[i]),
      high: Number(quote.high[i]),
      low: Number(quote.low[i]),
      close: Number(quote.close[i]),
      volume: Number(
        quote.volume?.[i] || 0
      )
    });

  });

  return candles;
}


/* ==========================================
   EMA
========================================== */

function ema(candles, period) {

  if (candles.length < period) {
    return null;
  }

  let value =
    candles
      .slice(0, period)
      .reduce(
        (sum, c) => sum + c.close,
        0
      ) / period;

  const multiplier =
    2 / (period + 1);

  for (
    let i = period;
    i < candles.length;
    i++
  ) {

    value =
      candles[i].close *
        multiplier +
      value *
        (1 - multiplier);

  }

  return value;
}


/* ==========================================
   RSI
========================================== */

function rsi(candles, period = 14) {

  if (candles.length < period + 1) {
    return 50;
  }

  let gain = 0;
  let loss = 0;

  for (
    let i = 1;
    i <= period;
    i++
  ) {

    const change =
      candles[i].close -
      candles[i - 1].close;

    if (change >= 0) {
      gain += change;
    } else {
      loss -= change;
    }

  }

  gain /= period;
  loss /= period;

  for (
    let i = period + 1;
    i < candles.length;
    i++
  ) {

    const change =
      candles[i].close -
      candles[i - 1].close;

    const currentGain =
      Math.max(change, 0);

    const currentLoss =
      Math.max(-change, 0);

    gain =
      (
        gain * (period - 1) +
        currentGain
      ) / period;

    loss =
      (
        loss * (period - 1) +
        currentLoss
      ) / period;

  }

  if (loss === 0) {
    return 100;
  }

  const rs =
    gain / loss;

  return 100 -
    100 / (1 + rs);
}


/* ==========================================
   ATR
========================================== */

function atr(candles, period = 14) {

  if (
    candles.length <
    period + 1
  ) {
    return 0;
  }

  const ranges = [];

  for (
    let i = 1;
    i < candles.length;
    i++
  ) {

    const current =
      candles[i];

    const previous =
      candles[i - 1];

    ranges.push(
      Math.max(
        current.high -
          current.low,

        Math.abs(
          current.high -
          previous.close
        ),

        Math.abs(
          current.low -
          previous.close
        )
      )
    );

  }

  const recent =
    ranges.slice(-period);

  return recent.reduce(
    (a, b) => a + b,
    0
  ) / recent.length;
}


/* ==========================================
   SINGLE TIMEFRAME ANALYSIS
========================================== */

function analyzeMarket(candles) {

  if (candles.length < 50) {
    throw new Error(
      "Not enough market data"
    );
  }

  const data =
    candles.slice(-220);

  const current =
    data[data.length - 1];

  const currentPrice =
    current.close;

  const ema20 =
    ema(data, 20);

  const ema50 =
    ema(data, 50);

  const ema200 =
    ema(data, 200);

  const RSI =
    rsi(data, 14);

  const ATR =
    atr(data, 14);


  const recent =
    data.slice(-50);

  const support =
    Math.min(
      ...recent.map(
        c => c.low
      )
    );

  const resistance =
    Math.max(
      ...recent.map(
        c => c.high
      )
    );


  let buyScore = 0;
  let sellScore = 0;

  const reasons = [];


  /* TREND */

  if (
    currentPrice > ema20 &&
    ema20 > ema50
  ) {

    buyScore += 3;

    reasons.push(
      "Bullish EMA structure"
    );

  }

  else if (
    currentPrice < ema20 &&
    ema20 < ema50
  ) {

    sellScore += 3;

    reasons.push(
      "Bearish EMA structure"
    );

  }


  /* LONG TERM */

  if (
    ema50 &&
    ema200
  ) {

    if (
      ema50 > ema200
    ) {

      buyScore += 2;

      reasons.push(
        "Long-term trend bullish"
      );

    }

    else if (
      ema50 < ema200
    ) {

      sellScore += 2;

      reasons.push(
        "Long-term trend bearish"
      );

    }

  }


  /* RSI */

  if (
    RSI >= 52 &&
    RSI <= 70
  ) {

    buyScore += 2;

    reasons.push(
      "Bullish RSI momentum"
    );

  }

  else if (
    RSI >= 30 &&
    RSI <= 48
  ) {

    sellScore += 2;

    reasons.push(
      "Bearish RSI momentum"
    );

  }


  /* BREAKOUT */

  const previous =
    data.slice(-21, -1);

  const previousHigh =
    Math.max(
      ...previous.map(
        c => c.high
      )
    );

  const previousLow =
    Math.min(
      ...previous.map(
        c => c.low
      )
    );


  if (
    currentPrice >
    previousHigh
  ) {

    buyScore += 3;

    reasons.push(
      "Bullish breakout"
    );

  }

  else if (
    currentPrice <
    previousLow
  ) {

    sellScore += 3;

    reasons.push(
      "Bearish breakdown"
    );

  }


  /* CANDLE */

  const previousCandle =
    data[data.length - 2];


  const bullishEngulfing =
    previousCandle.close <
      previousCandle.open &&
    current.close >
      current.open &&
    current.close >=
      previousCandle.open &&
    current.open <=
      previousCandle.close;


  const bearishEngulfing =
    previousCandle.close >
      previousCandle.open &&
    current.close <
      current.open &&
    current.open >=
      previousCandle.close &&
    current.close <=
      previousCandle.open;


  if (
    bullishEngulfing
  ) {

    buyScore += 2;

    reasons.push(
      "Bullish engulfing candle"
    );

  }


  if (
    bearishEngulfing
  ) {

    sellScore += 2;

    reasons.push(
      "Bearish engulfing candle"
    );

  }


  /* SIGNAL */

  let signal =
    "WAIT";


  if (
    buyScore >= 7 &&
    buyScore >
      sellScore + 2
  ) {

    signal =
      "BUY";

  }

  else if (
    sellScore >= 7 &&
    sellScore >
      buyScore + 2
  ) {

    signal =
      "SELL";

  }


  /* TREND */

  let trend =
    "NEUTRAL";


  if (
    buyScore >
      sellScore + 1
  ) {

    trend =
      "BULLISH";

  }

  else if (
    sellScore >
      buyScore + 1
  ) {

    trend =
      "BEARISH";

  }


  /* CONFIDENCE */

  const difference =
    Math.abs(
      buyScore -
      sellScore
    );

  const total =
    buyScore +
    sellScore +
    1;

  let confidence =
    50 +
    (
      difference /
      total
    ) * 50;


  if (
    signal === "WAIT"
  ) {

    confidence =
      Math.min(
        confidence,
        68
      );

  }


  confidence =
    Math.round(
      Math.min(
        confidence,
        94
      )
    );


  /* TRADE PLAN */

  let stopLoss;
  let target1;
  let target2;


  if (
    signal === "BUY"
  ) {

    stopLoss =
      Math.min(
        support,
        currentPrice -
          ATR * 1.3
      );

    target1 =
      currentPrice +
      Math.max(
        ATR * 1.5,
        resistance -
          currentPrice
      );

    target2 =
      currentPrice +
      ATR * 3;

  }

  else if (
    signal === "SELL"
  ) {

    stopLoss =
      Math.max(
        resistance,
        currentPrice +
          ATR * 1.3
      );

    target1 =
      currentPrice -
      Math.max(
        ATR * 1.5,
        currentPrice -
          support
      );

    target2 =
      currentPrice -
      ATR * 3;

  }

  else {

    stopLoss =
      currentPrice -
      ATR * 1.3;

    target1 =
      currentPrice +
      ATR * 1.5;

    target2 =
      currentPrice +
      ATR * 3;

  }


  const risk =
    Math.abs(
      currentPrice -
      stopLoss
    );

  const reward =
    Math.abs(
      target1 -
      currentPrice
    );

  const riskReward =
    risk > 0
      ? reward / risk
      : 0;


  return {

    signal,

    trend,

    confidence,

    scores: {
      buy: buyScore,
      sell: sellScore
    },

    price: currentPrice,

    indicators: {
      ema20,
      ema50,
      ema200,
      rsi: RSI,
      atr: ATR
    },

    levels: {
      support,
      resistance
    },

    tradePlan: {
      entry: currentPrice,
      stopLoss,
      target1,
      target2,
      riskReward
    },

    reasons

  };

}


/* ==========================================
   MULTI-TIMEFRAME ANALYSIS
========================================== */

async function analyzeMultiTimeframe(
  symbol,
  intervals,
  isGold = false
) {

  const results = {};


  for (
    const interval of intervals
  ) {

    try {

      const candles =
        isGold
          ? await getGoldCandles(
              interval
            )
          : await getCryptoCandles(
              symbol,
              interval
            );


      results[interval] =
        analyzeMarket(
          candles
        );

    }

    catch (error) {

      console.error(
        `MTF ${interval} error:`,
        error.message
      );

      results[interval] = {
        signal: "WAIT",
        trend: "NEUTRAL",
        confidence: 0,
        error: true
      };

    }

  }


  /* ======================================
     WEIGHTED MTF SCORE

     Higher timeframes have more weight.
  ====================================== */

  const weights = {

    "5m": 1,

    "15m": 2,

    "1h": 3,

    "4h": 4,

    "1d": 5

  };


  let buy = 0;
  let sell = 0;


  for (
    const interval of intervals
  ) {

    const analysis =
      results[interval];

    if (
      !analysis ||
      analysis.error
    ) {
      continue;
    }


    const weight =
      weights[interval] || 1;


    if (
      analysis.trend ===
      "BULLISH"
    ) {

      buy += weight;

    }

    if (
      analysis.trend ===
      "BEARISH"
    ) {

      sell += weight;

    }

  }


  let overall =
    "NEUTRAL";


  if (
    buy >
      sell + 2
  ) {

    overall =
      "BULLISH";

  }

  else if (
    sell >
      buy + 2
  ) {

    overall =
      "BEARISH";

  }


  let overallSignal =
    "WAIT";


  const shortTerm =
    results["15m"];


  const mediumTerm =
    results["1h"];


  const higherTerm =
    results["4h"];


  /*
    Only generate a stronger signal
    when multiple timeframes agree.
  */

  if (
    overall === "BULLISH" &&
    shortTerm?.signal === "BUY" &&
    (
      mediumTerm?.trend ===
        "BULLISH" ||
      higherTerm?.trend ===
        "BULLISH"
    )
  ) {

    overallSignal =
      "BUY";

  }


  if (
    overall === "BEARISH" &&
    shortTerm?.signal === "SELL" &&
    (
      mediumTerm?.trend ===
        "BEARISH" ||
      higherTerm?.trend ===
        "BEARISH"
    )
  ) {

    overallSignal =
      "SELL";

  }


  /* CONFIDENCE */

  const totalWeight =
    buy + sell;


  let confidence =
    totalWeight > 0
      ? Math.round(
          (
            Math.max(
              buy,
              sell
            ) /
            totalWeight
          ) * 100
        )
      : 50;


  confidence =
    Math.min(
      confidence,
      94
    );


  if (
    overallSignal ===
    "WAIT"
  ) {

    confidence =
      Math.min(
        confidence,
        75
      );

  }


  return {

    intervals,

    timeframes:
      results,

    overall: {

      bias: overall,

      signal:
        overallSignal,

      confidence,

      buyScore:
        buy,

      sellScore:
        sell

    }

  };

}


/* ==========================================
   EXPORTS
========================================== */

module.exports = {

  getCryptoCandles,

  getGoldCandles,

  analyzeMarket,

  analyzeMultiTimeframe

};
