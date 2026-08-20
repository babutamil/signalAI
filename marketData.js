const https = require("https");

function getJSON(url) {
  return new Promise((resolve, reject) => {
    https
      .get(
        url,
        {
          headers: {
            "User-Agent": "SignalAI/1.0"
          }
        },
        (res) => {
          let data = "";

          res.on("data", (chunk) => {
            data += chunk;
          });

          res.on("end", () => {
            if (res.statusCode < 200 || res.statusCode >= 300) {
              return reject(
                new Error(`API returned status ${res.statusCode}`)
              );
            }

            try {
              resolve(JSON.parse(data));
            } catch (err) {
              reject(new Error("Invalid JSON response"));
            }
          });
        }
      )
      .on("error", reject);
  });
}

/*
  Binance interval conversion
*/
function normalizeInterval(interval) {
  const allowed = {
    "5m": "5m",
    "15m": "15m",
    "1h": "1h",
    "4h": "4h",
    "1d": "1d"
  };

  return allowed[interval] || "15m";
}

/*
  Get cryptocurrency candles
*/
async function getCryptoCandles(symbol, interval = "15m", limit = 250) {
  const cleanSymbol = String(symbol)
    .toUpperCase()
    .replace("/", "");

  const binanceInterval = normalizeInterval(interval);

  const url =
    `https://api.binance.com/api/v3/klines` +
    `?symbol=${encodeURIComponent(cleanSymbol)}` +
    `&interval=${encodeURIComponent(binanceInterval)}` +
    `&limit=${limit}`;

  const rows = await getJSON(url);

  if (!Array.isArray(rows)) {
    throw new Error("Invalid Binance candle data");
  }

  return rows.map((row) => ({
    time: Number(row[0]),
    open: Number(row[1]),
    high: Number(row[2]),
    low: Number(row[3]),
    close: Number(row[4]),
    volume: Number(row[5])
  }));
}

/*
  Gold data

  Gold does not exist as a normal Binance spot symbol.
  This function provides a compatible fallback.

  If your project already has a gold provider,
  you can replace this function later.
*/
async function getGoldCandles(interval = "15m", limit = 250) {
  throw new Error(
    "Gold data provider is not configured yet. Crypto candles are working."
  );
}

module.exports = {
  getCryptoCandles,
  getGoldCandles
};
