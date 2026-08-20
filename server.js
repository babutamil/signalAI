const express = require("express");
const cors = require("cors");

const {
  getCryptoCandles,
  getGoldCandles,
  analyzeMarket,
  analyzeMultiTimeframe
} = require("./signalEngine");


const app = express();

app.use(cors());

app.use(express.json());


const PORT = 3000;


/* ==========================================
   HEALTH
========================================== */

app.get(
  "/api/health",
  (req, res) => {

    res.json({
      status: "ok",
      service: "SignalAI",
      stage: 7,
      time: Date.now()
    });

  }
);


/* ==========================================
   SINGLE TIMEFRAME
========================================== */

app.get(
  "/api/market/:symbol",
  async (req, res) => {

    try {

      const symbol =
        req.params.symbol;

      const interval =
        req.query.interval ||
        "15m";


      let candles;


      if (
        symbol === "GOLD"
      ) {

        candles =
          await getGoldCandles(
            interval
          );

      }

      else {

        candles =
          await getCryptoCandles(
            symbol,
            interval
          );

      }


      const analysis =
        analyzeMarket(
          candles
        );


      res.json({

        success: true,

        symbol,

        interval,

        candles,

        analysis

      });

    }

    catch (error) {

      console.error(
        error
      );

      res.status(500).json({

        success: false,

        error:
          error.message

      });

    }

  }
);


/* ==========================================
   MULTI-TIMEFRAME
========================================== */

app.get(
  "/api/mtf/:symbol",
  async (req, res) => {

    try {

      const symbol =
        req.params.symbol;


      const intervals = [
        "5m",
        "15m",
        "1h",
        "4h",
        "1d"
      ];


      const isGold =
        symbol === "GOLD";


      const mtf =
        await analyzeMultiTimeframe(
          isGold
            ? "GC=F"
            : symbol,
          intervals,
          isGold
        );


      res.json({

        success: true,

        symbol,

        ...mtf

      });

    }

    catch (error) {

      console.error(
        error
      );

      res.status(500).json({

        success: false,

        error:
          error.message

      });

    }

  }
);


/* ==========================================
   START
========================================== */

app.listen(
  PORT,
  () => {

    console.log(
      `SignalAI Stage 7 backend running on port ${PORT}`
    );

  }
);
