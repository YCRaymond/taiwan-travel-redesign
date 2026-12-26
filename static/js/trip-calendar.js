(function () {
  "use strict";

  var grid = document.getElementById("tripCalendarGrid");
  var monthLabel = document.getElementById("tripCalendarMonth");
  var emptyMessage = document.getElementById("tripCalendarEmpty");
  var monthEmptyMessage = document.getElementById("tripCalendarMonthEmpty");
  var detailPanel = document.getElementById("tripCalendarDetailPanel");
  var previousButton = document.getElementById("tripCalendarPrevious");
  var nextButton = document.getElementById("tripCalendarNext");
  var todayButton = document.getElementById("tripCalendarToday");
  if (!grid || !monthLabel || !emptyMessage || !monthEmptyMessage || !detailPanel ||
      !previousButton || !nextButton || !todayButton) return;

  var today = new Date();
  var displayedMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  var items = Array.prototype.slice.call(document.querySelectorAll("[data-trip-item]"));
  var weekdays = ["星期日", "星期一", "星期二", "星期三", "星期四", "星期五", "星期六"];
  var selectedDate = null;

  function readEvents() {
    return items.reduce(function (events, item) {
      var dateInput = item.querySelector("[data-trip-date]");
      var nameLink = item.querySelector("[data-trip-name]");
      var location = item.querySelector("[data-trip-location]");
      var noteInput = item.querySelector("[data-trip-note]");
      var parts = dateInput && dateInput.value ? dateInput.value.split("-").map(Number) : [];
      if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) return events;

      var date = new Date(parts[0], parts[1] - 1, parts[2]);
      if (date.getFullYear() !== parts[0] || date.getMonth() !== parts[1] - 1 || date.getDate() !== parts[2]) {
        return events;
      }
      var key = dateInput.value;
      events.push({
        date: date,
        key: key,
        name: nameLink ? nameLink.textContent.trim() : "",
        location: location ? location.textContent.replace("所在地", "").trim() : "",
        note: noteInput ? noteInput.value.trim() : "",
        href: nameLink ? nameLink.getAttribute("href") : "#"
      });
      return events;
    }, []);
  }

  function makeTextElement(tagName, className, text) {
    var element = document.createElement(tagName);
    element.className = className;
    element.textContent = text;
    return element;
  }

  function formatDate(date) {
    return date.getFullYear() + " 年 " + (date.getMonth() + 1) + " 月 " + date.getDate() + " 日";
  }

  function previewDate(key) {
    selectedDate = key;
    Array.prototype.forEach.call(grid.querySelectorAll(".trip-calendar-day"), function (day) {
      var selected = day.getAttribute("data-date-key") === key;
      day.classList.toggle("is-selected", selected);
      var button = day.querySelector(".trip-calendar-day-toggle");
      if (button) button.setAttribute("aria-pressed", String(selected));
    });
    renderDetails(readEvents().filter(function (event) { return event.key === key; }));
  }

  function renderDetails(events) {
    detailPanel.replaceChildren();
    if (!selectedDate || !events.length) {
      detailPanel.appendChild(makeTextElement(
        "p",
        "trip-calendar-detail-placeholder",
        "選擇或移到有行程的日期，即可查看景點與備註。"
      ));
      return;
    }

    var date = events[0].date;
    detailPanel.appendChild(makeTextElement("h3", "trip-calendar-detail-date", formatDate(date) + " 行程"));
    var list = document.createElement("div");
    list.className = "trip-calendar-detail-list";
    events.forEach(function (event) {
      var card = document.createElement("article");
      card.className = "trip-calendar-detail-card";
      card.appendChild(makeTextElement("strong", "trip-calendar-detail-name", event.name));
      card.appendChild(makeTextElement("p", "trip-calendar-detail-date", "預計出遊日：" + formatDate(event.date)));
      card.appendChild(makeTextElement("p", "trip-calendar-detail-location", event.location));
      card.appendChild(makeTextElement("p", "trip-calendar-detail-note", "備註：" + (event.note || "尚未填寫")));
      var link = document.createElement("a");
      link.href = event.href;
      link.textContent = "查看景點詳情 →";
      card.appendChild(link);
      list.appendChild(card);
    });
    detailPanel.appendChild(list);
  }

  function render() {
    var events = readEvents();
    var eventsByDate = events.reduce(function (groups, event) {
      if (!groups[event.key]) groups[event.key] = [];
      groups[event.key].push(event);
      return groups;
    }, {});
    var year = displayedMonth.getFullYear();
    var month = displayedMonth.getMonth();
    var firstWeekday = new Date(year, month, 1).getDay();
    var daysInMonth = new Date(year, month + 1, 0).getDate();
    var cellCount = Math.ceil((firstWeekday + daysInMonth) / 7) * 7;
    var monthHasEvents = events.some(function (event) {
      return event.date.getFullYear() === year && event.date.getMonth() === month;
    });

    monthLabel.textContent = year + " 年 " + (month + 1) + " 月";
    emptyMessage.hidden = events.length > 0;
    monthEmptyMessage.hidden = events.length === 0 || monthHasEvents;

    if (selectedDate && !eventsByDate[selectedDate]) selectedDate = null;
    if (!selectedDate && monthHasEvents) {
      var todayKey = [
        today.getFullYear(),
        String(today.getMonth() + 1).padStart(2, "0"),
        String(today.getDate()).padStart(2, "0")
      ].join("-");
      selectedDate = eventsByDate[todayKey] ? todayKey :
        events.find(function (event) {
          return event.date.getFullYear() === year && event.date.getMonth() === month;
        }).key;
    }

    grid.replaceChildren();

    for (let index = 0; index < cellCount; index += 1) {
      const date = new Date(year, month, index - firstWeekday + 1);
      const key = [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, "0"),
        String(date.getDate()).padStart(2, "0")
      ].join("-");
      const dayEvents = eventsByDate[key] || [];
      const day = document.createElement("div");
      day.className = "trip-calendar-day";
      if (date.getMonth() !== month) day.classList.add("is-outside");
      if (dayEvents.length) day.classList.add("has-events");
      if (date.getDay() === 0) day.classList.add("is-sunday");
      if (date.getDay() === 6) day.classList.add("is-saturday");
      if (
        date.getFullYear() === today.getFullYear() &&
        date.getMonth() === today.getMonth() &&
        date.getDate() === today.getDate()
      ) day.classList.add("is-today");
      if (key === selectedDate) day.classList.add("is-selected");
      day.setAttribute("data-date-key", key);
      day.setAttribute("role", "group");
      day.setAttribute(
        "aria-label",
        formatDate(date) + "，" + weekdays[date.getDay()] +
          (dayEvents.length ? "，" + dayEvents.length + " 個行程" : "")
      );

      let dayNumber;
      if (dayEvents.length) {
        dayNumber = document.createElement("button");
        dayNumber.type = "button";
        dayNumber.className = "trip-calendar-day-number trip-calendar-day-toggle";
        dayNumber.textContent = String(date.getDate());
        dayNumber.setAttribute("data-track", "出遊日程表：查看日期");
        dayNumber.setAttribute("aria-pressed", String(key === selectedDate));
        dayNumber.setAttribute(
          "aria-label",
          "查看 " + formatDate(date) + "的行程"
        );
        dayNumber.addEventListener("click", function () { previewDate(key); });
      } else {
        dayNumber = makeTextElement("span", "trip-calendar-day-number", String(date.getDate()));
      }
      if (day.classList.contains("is-today")) {
        dayNumber.classList.add("trip-calendar-today-badge");
        dayNumber.title = "今天";
      }
      day.appendChild(dayNumber);
      if (dayEvents.length) {
        day.appendChild(makeTextElement("span", "trip-calendar-day-dot", ""));
        dayEvents.slice(0, 2).forEach(function (event) {
          var badge = document.createElement("button");
          badge.type = "button";
          badge.className = "trip-calendar-event";
          badge.textContent = event.name;
          badge.setAttribute("data-track", "出遊日程表：查看景點");
          badge.title = event.name + "；" + (event.note || "尚未填寫備註");
          badge.setAttribute("aria-label", event.name + "，" + (event.note || "尚未填寫備註"));
          badge.addEventListener("click", function () { previewDate(key); });
          badge.addEventListener("mouseenter", function () { previewDate(key); });
          badge.addEventListener("focus", function () { previewDate(key); });
          day.appendChild(badge);
        });
        if (dayEvents.length > 2) {
          var more = document.createElement("button");
          more.type = "button";
          more.className = "trip-calendar-more";
          more.textContent = "+" + (dayEvents.length - 2) + " 筆";
          more.setAttribute("data-track", "出遊日程表：查看更多行程");
          more.setAttribute("aria-label", "查看其餘 " + (dayEvents.length - 2) + " 個行程");
          more.addEventListener("click", function () { previewDate(key); });
          day.appendChild(more);
        }
        day.addEventListener("mouseenter", function () { previewDate(key); });
        day.addEventListener("focusin", function () { previewDate(key); });
      }
      grid.appendChild(day);
    }
    renderDetails(selectedDate ? eventsByDate[selectedDate] || [] : []);
  }

  previousButton.addEventListener("click", function () {
    displayedMonth.setMonth(displayedMonth.getMonth() - 1);
    selectedDate = null;
    render();
  });
  nextButton.addEventListener("click", function () {
    displayedMonth.setMonth(displayedMonth.getMonth() + 1);
    selectedDate = null;
    render();
  });
  todayButton.addEventListener("click", function () {
    displayedMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    selectedDate = null;
    render();
  });

  items.forEach(function (item) {
    ["input", "change"].forEach(function (eventName) {
      item.addEventListener(eventName, function (event) {
        if (event.target.matches("[data-trip-date], [data-trip-note]")) render();
      });
    });
  });

  render();
})();
