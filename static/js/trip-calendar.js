(function () {
  "use strict";

  var grid = document.getElementById("tripCalendarGrid");
  var monthLabel = document.getElementById("tripCalendarMonth");
  var emptyMessage = document.getElementById("tripCalendarEmpty");
  var monthEmptyMessage = document.getElementById("tripCalendarMonthEmpty");
  if (!grid || !monthLabel || !emptyMessage || !monthEmptyMessage) return;

  var today = new Date();
  var displayedMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  var items = Array.prototype.slice.call(document.querySelectorAll("[data-trip-item]"));
  var weekdays = ["星期日", "星期一", "星期二", "星期三", "星期四", "星期五", "星期六"];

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

  function makeEvent(event) {
    var details = document.createElement("details");
    details.className = "trip-calendar-event";
    var summary = document.createElement("summary");
    summary.textContent = event.name;
    summary.title = event.name;

    var detailPanel = document.createElement("div");
    detailPanel.className = "trip-calendar-event-details";
    detailPanel.appendChild(makeTextElement("strong", "", event.name));
    detailPanel.appendChild(makeTextElement("p", "", event.location));
    detailPanel.appendChild(makeTextElement("p", "", "備註：" + (event.note || "尚未填寫")));
    var link = document.createElement("a");
    link.href = event.href;
    link.textContent = "查看景點詳情";
    detailPanel.appendChild(link);

    details.appendChild(summary);
    details.appendChild(detailPanel);
    return details;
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
      day.setAttribute("role", "group");
      day.setAttribute(
        "aria-label",
        date.getFullYear() + " 年 " + (date.getMonth() + 1) + " 月 " + date.getDate() + " 日，" + weekdays[date.getDay()]
      );

      let dayNumber;
      if (dayEvents.length) {
        dayNumber = document.createElement("button");
        dayNumber.type = "button";
        dayNumber.className = "trip-calendar-day-number trip-calendar-day-toggle";
        dayNumber.textContent = String(date.getDate());
        dayNumber.setAttribute("aria-expanded", "false");
        dayNumber.setAttribute(
          "aria-label",
          "展開或收合 " + date.getFullYear() + " 年 " + (date.getMonth() + 1) + " 月 " + date.getDate() + " 日的行程"
        );
      } else {
        dayNumber = makeTextElement("span", "trip-calendar-day-number", String(date.getDate()));
      }
      day.appendChild(dayNumber);
      dayEvents.forEach(function (event) {
        day.appendChild(makeEvent(event));
      });
      if (dayEvents.length) {
        const setEventsOpen = function (open) {
          Array.prototype.forEach.call(day.querySelectorAll("details"), function (details) {
            details.open = open;
          });
          dayNumber.setAttribute("aria-expanded", String(open));
        };
        dayNumber.addEventListener("click", function () {
          var details = Array.prototype.slice.call(day.querySelectorAll("details"));
          setEventsOpen(details.some(function (item) { return !item.open; }));
        });
        Array.prototype.forEach.call(day.querySelectorAll("details"), function (details) {
          details.addEventListener("toggle", function () {
            var allOpen = Array.prototype.every.call(day.querySelectorAll("details"), function (item) { return item.open; });
            dayNumber.setAttribute("aria-expanded", String(allOpen));
          });
        });
        day.addEventListener("mouseenter", function () {
          setEventsOpen(true);
        });
        day.addEventListener("mouseleave", function () {
          if (!this.contains(document.activeElement)) {
            setEventsOpen(false);
          }
        });
      }
      grid.appendChild(day);
    }
  }

  document.getElementById("tripCalendarPrevious").addEventListener("click", function () {
    displayedMonth.setMonth(displayedMonth.getMonth() - 1);
    render();
  });
  document.getElementById("tripCalendarNext").addEventListener("click", function () {
    displayedMonth.setMonth(displayedMonth.getMonth() + 1);
    render();
  });
  document.getElementById("tripCalendarToday").addEventListener("click", function () {
    displayedMonth = new Date(today.getFullYear(), today.getMonth(), 1);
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
