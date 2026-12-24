/**
 * 攤種設定（共用）
 * 從試算表「攤種設定」「空間設定」讀取攤種、金額、設備、報名表題目等設定。
 * 報名表（localapplication / overseaapplication）與 dashboard 都用這支。
 *
 * 試算表欄位說明請看 Apps Script 裡的註解，或「攤種設定」表頭。
 */
(function () {
  var BOOTH_CONFIG_URL =
    "https://script.google.com/macros/s/AKfycbwQAsYnHvvX2LKitwAcWRkfrOeHLYYJQ385aL2eOk1WwnEKf3GyrX6eNzU2IqX9D9Du/exec?action=booth_config";

  var loadPromise = null;

  // 核取方塊 / Y / 是 / 1 都算勾選
  function isOn(v) {
    if (v === true) return true;
    var s = String(v == null ? "" : v).trim().toUpperCase();
    return s === "TRUE" || s === "Y" || s === "YES" || s === "V" || s === "1" || s === "是";
  }

  function str(v) {
    return String(v == null ? "" : v).trim();
  }

  async function fetchOnce() {
    var res = await fetch(BOOTH_CONFIG_URL, { redirect: "follow", cache: "no-store" });
    var data = await res.json();
    if (!data || !data.success) throw new Error((data && data.error) || "booth_config failed");
    return {
      booths: Array.isArray(data.booths) ? data.booths : [],
      spaces: Array.isArray(data.spaces) ? data.spaces : [],
    };
  }

  // 讀設定（同一頁只抓一次；失敗會重試一次）
  function load() {
    if (!loadPromise) {
      loadPromise = fetchOnce().catch(function () {
        return fetchOnce();
      });
      loadPromise.catch(function () {
        loadPromise = null; // 讓下次呼叫可以再試
      });
    }
    return loadPromise;
  }

  // 報名編號 → 攤種代碼，例如 "26-LB001" → "LB"
  function codeFromAppNo(appNo, booths) {
    appNo = str(appNo);
    var m = appNo.match(/-([A-Za-z]+)\d/);
    if (m) return m[1].toUpperCase();
    // 舊格式備援：找編號裡出現的最長代碼
    var best = "";
    (booths || []).forEach(function (b) {
      var p = str(b.prefix).toUpperCase();
      if (p && appNo.toUpperCase().indexOf(p) !== -1 && p.length > best.length) best = p;
    });
    return best;
  }

  function findByCode(config, code) {
    code = str(code).toUpperCase();
    if (!code) return null;
    return (
      config.booths.find(function (b) {
        return str(b.prefix).toUpperCase() === code;
      }) || null
    );
  }

  function findByValue(config, value) {
    value = str(value);
    return (
      config.booths.find(function (b) {
        return str(b.value) === value;
      }) || null
    );
  }

  function findSpace(config, value) {
    value = str(value);
    if (!value) return null;
    return (
      config.spaces.find(function (s) {
        return str(s.value) === value;
      }) || null
    );
  }

  // 設備欄位：用換行（Alt+Enter）或 | 分隔，每行一項
  function splitLines(v) {
    return str(v)
      .split(/\r?\n|\|/)
      .map(function (s) {
        return s.trim();
      })
      .filter(Boolean);
  }

  // 攤種 + 空間 → 實際金額 / 設備 / 通行證數
  // 有選空間、且空間設定有填的欄位，會蓋過攤種的設定
  function resolvePlan(booth, space) {
    booth = booth || {};
    space = space || {};
    var price = str(space.price) !== "" ? space.price : booth.price;
    var equipment = str(space.equipment) !== "" ? space.equipment : booth.equipment;
    var badges = str(space.badges) !== "" ? space.badges : booth.badges;
    var priceNum = Number(String(price == null ? "" : price).replace(/[^\d.]/g, ""));
    var badgesNum = parseInt(badges, 10);
    return {
      price: str(price) === "" || isNaN(priceNum) ? null : priceNum,
      equipment: splitLines(equipment),
      badges: isNaN(badgesNum) ? null : badgesNum,
    };
  }

  function isEnglish(booth) {
    return !!booth && str(booth.lang).toLowerCase() === "en";
  }

  function formatPrice(num, english) {
    if (num == null) return "";
    var n = Number(num).toLocaleString("en-US");
    return english
      ? "NTD$" + n + ' <span style="font-size:1.3rem;">incl. tax</span>'
      : n + " 元 <small>(含稅)</small>";
  }

  // 括號內文字自動變小字：桌面(120×60cm) → 桌面<small>(120×60cm)</small>
  function smallParens(text) {
    return String(text).replace(/[（(]([^）)]*)[）)]/g, "<small>($1)</small>");
  }

  window.BoothConfig = {
    load: load,
    isOn: isOn,
    str: str,
    codeFromAppNo: codeFromAppNo,
    findByCode: findByCode,
    findByValue: findByValue,
    findSpace: findSpace,
    resolvePlan: resolvePlan,
    isEnglish: isEnglish,
    formatPrice: formatPrice,
    smallParens: smallParens,
    splitLines: splitLines,
  };
})();
