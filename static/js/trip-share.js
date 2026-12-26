(function () {
  "use strict";

  var button = document.getElementById("copyTrip");
  var status = document.getElementById("tripShareStatus");
  if (!button || !status) return;

  function buildTripText() {
    var items = Array.prototype.map.call(document.querySelectorAll("[data-trip-item]"), function (item, index) {
      var name = item.querySelector("[data-trip-name]").textContent.trim();
      var location = item.querySelector("[data-trip-location]").textContent.replace("所在地", "").trim();
      var date = item.querySelector("[data-trip-date]").value || "未設定";
      var note = item.querySelector("[data-trip-note]").value.trim() || "無";
      return [
        (index + 1) + ". " + name,
        "   地點：" + location,
        "   預計出遊日：" + date,
        "   備註：" + note
      ].join("\n");
    });
    return "我的臺灣景點行程\n\n" + items.join("\n\n");
  }

  function copyWithFallback(text) {
    return new Promise(function (resolve, reject) {
      try {
        var textarea = document.createElement("textarea");
        textarea.value = text;
        textarea.setAttribute("readonly", "");
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        var copied;
        try {
          textarea.select();
          copied = document.execCommand("copy");
      } catch (error) {
          reject(error);
          return;
        } finally {
          textarea.remove();
      }
        if (copied) resolve();
        else reject(new Error("瀏覽器無法存取剪貼簿"));
    });
  }

  button.addEventListener("click", function () {
    var text = buildTripText();
    var copyPromise = Promise.resolve().then(function () {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        return navigator.clipboard.writeText(text).catch(function () { return copyWithFallback(text); });
      }
      return copyWithFallback(text);
    });

    copyPromise.then(function () {
      status.textContent = "已複製！可直接貼到 LINE 分享";
    }).catch(function () {
      status.textContent = "複製失敗，請確認瀏覽器剪貼簿權限後再試。";
    });
  });
})();
