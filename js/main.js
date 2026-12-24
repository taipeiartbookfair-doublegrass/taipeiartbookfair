// 報名表：攤種選項、空間選項、選了攤種之後要顯示哪些題目
// 全部由試算表「攤種設定」「空間設定」控制（透過 js/booth-config.js 讀取）
//
// ▸ 攤種選項畫在 #booth-type-options（data-form="local" 或 "oversea"）
// ▸ 空間選項畫在 #booth-space-options
// ▸ 題目區塊加上 data-q="xxx"，攤種設定的「q_xxx」欄有勾才會顯示
//   例：<div data-q="product"> ↔ 欄位 q_product
//   新增題目：HTML 加區塊並標 data-q="新名字"，試算表加一欄 q_新名字 即可
(function () {
  var BOOTH_NAME = "entry.133172086";
  var SPACE_NAME = "entry.20030810";
  var config = null;
  var inited = false;

  function $(id) {
    return document.getElementById(id);
  }

  function escapeAttr(s) {
    return String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  }

  // 儲存格內容：換行轉 <br />，其餘照原樣（可以寫 HTML）
  function cellHtml(s) {
    return BoothConfig.str(s).replace(/\r?\n/g, "<br />");
  }

  function forThisForm(row, form) {
    return (
      BoothConfig.isOn(row.active) &&
      BoothConfig.str(row.form).toLowerCase() === form
    );
  }

  function renderBooths(container, form, english) {
    var booths = config.booths.filter(function (b) {
      return forThisForm(b, form);
    });
    var html =
      '<span class="from-description-header-ness">' +
      (english ? "Required Question" : "必填問題") +
      "</span>";

    booths.forEach(function (b, i) {
      var id = "PreferredBoothType_" + i;
      var plan = BoothConfig.resolvePlan(b, null);
      // 有空間選項的攤種，金額顯示在空間選項上；沒有的才顯示在攤種上
      var sub =
        !BoothConfig.isOn(b.space) && plan.price != null
          ? BoothConfig.formatPrice(plan.price, english)
          : "";
      html +=
        '<span class="from-description-header">' + cellHtml(b.intro) + "</span>" +
        '<input type="radio" class="form-input-radio" name="' + BOOTH_NAME +
        '" id="' + id + '" value="' + escapeAttr(BoothConfig.str(b.value)) + '" required />' +
        '<label for="' + id + '" class="form-label">' +
        '<span class="from-label-header">' + cellHtml(b.label || b.value) + "</span>" +
        (sub ? '<span class="from-label-sub-header">' + sub + "</span>" : "") +
        "<br />" +
        (BoothConfig.str(b.desc)
          ? '<span class="from-label-description-header">' + cellHtml(b.desc) + "</span>"
          : "") +
        "</label>";
    });

    if (!booths.length) {
      html += english
        ? "<span>Applications are currently closed.</span>"
        : "<span>目前沒有開放報名的攤種。</span>";
    }
    container.innerHTML = html;
  }

  function renderSpaces(container, form, english) {
    if (!container) return;
    var spaces = config.spaces.filter(function (s) {
      return forThisForm(s, form);
    });
    var html =
      '<span class="from-description-header-ness">' +
      (english ? "Required Question" : "必填問題") +
      "</span>";

    spaces.forEach(function (s, i) {
      var id = "BoothSpace_" + i;
      var plan = BoothConfig.resolvePlan(null, s);
      html +=
        '<input type="radio" class="form-input-radio" name="' + SPACE_NAME +
        '" id="' + id + '" value="' + escapeAttr(BoothConfig.str(s.value)) + '" />' +
        '<label for="' + id + '" class="form-label">' +
        '<span class="from-label-header">' + cellHtml(s.label || s.value) + "</span>" +
        (plan.price != null
          ? '<span class="from-label-sub-header">' + BoothConfig.formatPrice(plan.price, english) + "</span>"
          : "") +
        "<br />" +
        (BoothConfig.str(s.desc)
          ? '<span class="from-label-description-header">' + cellHtml(s.desc) + "</span>"
          : "") +
        (BoothConfig.str(s.note)
          ? '<span class="from-description-header">' + cellHtml(s.note) + "</span>"
          : "") +
        "</label>";
    });
    container.innerHTML = html;
  }

  function selectedBooth() {
    if (!config) return null;
    var checked = document.querySelector('input[name="' + BOOTH_NAME + '"]:checked');
    return checked ? BoothConfig.findByValue(config, checked.value) : null;
  }

  function updateSpaceDisplay(show) {
    var category = $("booth-space-category");
    var options = $("booth-space-options");
    if (category) category.style.display = show ? "block" : "none";
    if (options) options.style.display = show ? "grid" : "none";
    document.querySelectorAll('input[name="' + SPACE_NAME + '"]').forEach(function (radio) {
      radio.required = show;
      if (!show) radio.checked = false;
    });
  }

  function updateFormDisplay() {
    var booth = selectedBooth();

    document.querySelectorAll("[data-q]").forEach(function (block) {
      var show = !!booth && BoothConfig.isOn(booth["q_" + block.dataset.q]);
      block.style.display = show ? "block" : "none";
      // 隱藏的題目不能是必填，不然會擋住送出
      block.querySelectorAll("input, textarea, select").forEach(function (field) {
        if (field.dataset.wasRequired === undefined) {
          field.dataset.wasRequired = field.required ? "1" : "";
        }
        field.required = show && field.dataset.wasRequired === "1";
      });
    });

    updateSpaceDisplay(!!booth && BoothConfig.isOn(booth.space));
  }

  function init() {
    if (inited) return;
    var container = $("booth-type-options");
    if (!container || !window.BoothConfig) return;
    inited = true;

    var form = (container.dataset.form || "local").toLowerCase();
    var english = form === "oversea";

    updateFormDisplay(); // 先把所有條件題目藏起來

    BoothConfig.load()
      .then(function (c) {
        config = c;
        renderBooths(container, form, english);
        renderSpaces($("booth-space-options"), form, english);
        updateFormDisplay();
        document.dispatchEvent(new CustomEvent("boothconfig:ready"));
      })
      .catch(function (err) {
        console.error("攤種設定載入失敗:", err);
        container.innerHTML = english
          ? "<span>Failed to load booth types. Please reload the page.</span>"
          : "<span>攤種載入失敗，請重新整理頁面。</span>";
      });

    document.addEventListener("change", function (e) {
      if (e.target && e.target.name === BOOTH_NAME) updateFormDisplay();
    });
  }

  // 給 identity.js / upload.js 用
  window.BoothForm = {
    selectedBooth: selectedBooth,
    BOOTH_NAME: BOOTH_NAME,
  };

  document.addEventListener("DOMContentLoaded", init);
  if (document.readyState !== "loading") init();
})();
