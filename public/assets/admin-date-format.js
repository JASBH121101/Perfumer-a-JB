const DAY_FIRST_DATE_PATTERN = /^(\d{2})\/(\d{2})\/(\d{4})$/;

export function parseDayFirstDate(value) {
  const match = DAY_FIRST_DATE_PATTERN.exec(String(value ?? "").trim());
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  if (year < 1 || month < 1 || month > 12 || day < 1) return null;
  const date = new Date(0);
  date.setFullYear(year, month - 1, day);
  date.setHours(12, 0, 0, 0);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return String(year).padStart(4, "0") + "-" + String(month).padStart(2, "0") + "-" + String(day).padStart(2, "0");
}

export function parseDateSegments(dayValue, monthValue, yearValue) {
  const day = String(dayValue ?? "").trim();
  const month = String(monthValue ?? "").trim();
  const year = String(yearValue ?? "").trim();
  if (!/^\d{1,2}$/u.test(day) || !/^\d{1,2}$/u.test(month) || !/^\d{4}$/u.test(year)) return null;
  return parseDayFirstDate(day.padStart(2, "0") + "/" + month.padStart(2, "0") + "/" + year);
}

export function formatDayFirstDate(value) {
  const raw = String(value ?? "").trim();
  if (!raw) return "";
  const iso = /^(\d{4})-(\d{2})-(\d{2})(?:$|T)/.exec(raw);
  if (iso) {
    const formatted = iso[3] + "/" + iso[2] + "/" + iso[1];
    return parseDayFirstDate(formatted) ? formatted : "";
  }
  return parseDayFirstDate(raw) ? raw : "";
}

export function maskDayFirstDate(value) {
  const digits = String(value ?? "").replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return digits.slice(0, 2) + "/" + digits.slice(2);
  return digits.slice(0, 2) + "/" + digits.slice(2, 4) + "/" + digits.slice(4);
}

function datePartsFromIso(value) {
  const formatted = formatDayFirstDate(value);
  const match = DAY_FIRST_DATE_PATTERN.exec(formatted);
  return match ? { day: match[1], month: match[2], year: match[3] } : { day: "", month: "", year: "" };
}

function formatUtcCalendarDate(date) {
  return new Intl.DateTimeFormat("es-NI", {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(date);
}

/**
 * Formats SQL DATE values without shifting their calendar day, and formats
 * real timestamps in Nicaragua's local time zone.
 */
export function formatFinanceEventDate(value) {
  if (value === null || value === undefined || value === "") return "Fecha no disponible";
  const raw = value instanceof Date ? "" : String(value).trim();
  if (!raw) {
    const date = value instanceof Date ? value : new Date(value);
    if (!Number.isFinite(date.getTime())) return "Fecha no disponible";
    if (date.getUTCHours() === 0 && date.getUTCMinutes() === 0 &&
        date.getUTCSeconds() === 0 && date.getUTCMilliseconds() === 0) {
      return formatUtcCalendarDate(date);
    }
    return new Intl.DateTimeFormat("es-NI", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "America/Managua",
    }).format(date);
  }

  if (/^\d{4}-\d{2}-\d{2}$/u.test(raw)) {
    const date = new Date(raw + "T12:00:00.000Z");
    return Number.isFinite(date.getTime()) ? formatUtcCalendarDate(date) : "Fecha no disponible";
  }

  const date = new Date(raw);
  if (!Number.isFinite(date.getTime())) return raw;
  const explicitUtcMidnight = /(?:T| )00:00(?::00(?:\.000)?)?(?:Z| GMT\+0000\b|\+00:00)$/u.test(raw);
  const utcMidnight = date.getUTCHours() === 0 && date.getUTCMinutes() === 0 &&
    date.getUTCSeconds() === 0 && date.getUTCMilliseconds() === 0;
  if (utcMidnight && (explicitUtcMidnight || /GMT\+0000/u.test(raw))) {
    return formatUtcCalendarDate(date);
  }
  return new Intl.DateTimeFormat("es-NI", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/Managua",
  }).format(date);
}

function validateDateInput(input) {
  const controls = input?._dateSegmentControls;
  if (!controls) return true;
  const { day, month, year } = controls;
  const dayValue = day.value.trim();
  const monthValue = month.value.trim();
  const yearValue = year.value.trim();
  const anyValue = Boolean(dayValue || monthValue || yearValue);
  const complete = Boolean(dayValue && monthValue && yearValue.length === 4);

  year.setCustomValidity("");
  year.removeAttribute("aria-invalid");
  input.value = "";

  if (!anyValue) return !controls.required;
  if (!complete) {
    if (!controls.required) {
      year.setCustomValidity("Completá día, mes y año para guardar la fecha.");
      year.setAttribute("aria-invalid", "true");
    }
    return false;
  }

  const iso = parseDateSegments(dayValue, monthValue, yearValue);
  if (!iso) {
    year.setCustomValidity("La fecha no existe. Revisá el día, el mes y el año.");
    year.setAttribute("aria-invalid", "true");
    return false;
  }

  const minimum = String(input.dataset.minimumDate ?? "").slice(0, 10);
  if (minimum && iso < minimum) {
    year.setCustomValidity("La fecha no puede ser anterior a " + formatDayFirstDate(minimum) + ".");
    year.setAttribute("aria-invalid", "true");
    return false;
  }

  input.value = iso;
  return true;
}

function writeDateParts(input, value) {
  const controls = input?._dateSegmentControls;
  if (!controls) return;
  const parts = datePartsFromIso(value);
  controls.day.value = parts.day;
  controls.month.value = parts.month;
  controls.year.value = parts.year;
  validateDateInput(input);
}

export function bindDayFirstDateInput(input) {
  if (!input || input.dataset.dateFormatReady === "true") return input;
  input.dataset.dateFormatReady = "true";
  const required = input.required;
  const label = input.closest("label");
  const title = input.getAttribute("title") || "Fecha";
  const stem = input.id || "admin-date-" + Math.random().toString(36).slice(2, 8);
  const group = document.createElement("div");
  group.className = "date-segment-group";
  group.dataset.dateSegmentGroup = stem;
  group.setAttribute("role", "group");
  group.setAttribute("aria-label", title);

  const createSegment = (part, labelText, maxLength, widthClass) => {
    const field = document.createElement("input");
    field.type = "text";
    field.id = stem + "-" + part;
    field.className = "date-segment-field date-segment-" + widthClass;
    field.dataset.dateSegment = part;
    field.inputMode = "numeric";
    field.autocomplete = "off";
    field.maxLength = maxLength;
    field.pattern = "[0-9]*";
    field.required = required;
    field.setAttribute("aria-label", labelText);
    field.setAttribute("placeholder", part === "year" ? "AAAA" : part === "day" ? "DD" : "MM");
    field.title = labelText;
    return field;
  };

  const day = createSegment("day", title + " · día", 2, "day");
  const month = createSegment("month", title + " · mes", 2, "month");
  const year = createSegment("year", title + " · año", 4, "year");
  group.append(day, document.createTextNode("/"), month, document.createTextNode("/"), year);
  input.type = "hidden";
  input.required = false;
  input.removeAttribute("pattern");
  input.removeAttribute("maxlength");
  input.removeAttribute("title");
  input.tabIndex = -1;
  input.insertAdjacentElement("afterend", group);
  if (label) label.htmlFor = day.id;
  input._dateSegmentControls = { day, month, year, required };

  const fields = [day, month, year];
  fields.forEach((field, index) => {
    field.addEventListener("input", () => {
      const clean = field.value.replace(/\D/g, "").slice(0, field.maxLength);
      if (field.value !== clean) field.value = clean;
      validateDateInput(input);
      if (clean.length === field.maxLength && index < fields.length - 1) {
        fields[index + 1].focus();
        fields[index + 1].select();
      }
    });
    field.addEventListener("keydown", event => {
      const atStart = field.selectionStart === 0 && field.selectionEnd === 0;
      const atEnd = field.selectionStart === field.value.length &&
        field.selectionEnd === field.value.length;
      if ((event.key === "ArrowLeft" && atStart) ||
          (event.key === "Backspace" && !field.value && index > 0)) {
        if (index > 0) {
          event.preventDefault();
          fields[index - 1].focus();
          fields[index - 1].setSelectionRange(fields[index - 1].value.length, fields[index - 1].value.length);
        }
      } else if (event.key === "ArrowRight" && atEnd && index < fields.length - 1) {
        event.preventDefault();
        fields[index + 1].focus();
        fields[index + 1].setSelectionRange(0, 0);
      }
    });
    field.addEventListener("blur", () => validateDateInput(input));
  });

  const reset = () => writeDateParts(input, input.value || input.defaultValue);
  reset();
  input.form?.addEventListener("reset", () => queueMicrotask(() => {
    writeDateParts(input, input.value || input.defaultValue);
  }));
  return input;
}

export function setDayFirstDateInputValue(input, value) {
  if (!input) return;
  const formatted = formatDayFirstDate(value);
  if (input._dateSegmentControls) {
    writeDateParts(input, formatted);
    return;
  }
  input.value = formatted;
  validateDateInput(input);
}

export function readDayFirstDateInputValue(input) {
  if (!input) return "";
  if (input._dateSegmentControls) {
    return validateDateInput(input) ? input.value : "";
  }
  validateDateInput(input);
  return parseDayFirstDate(input.value) || "";
}

export function setDayFirstDateMinimum(input, value) {
  if (!input) return;
  const raw = String(value ?? "").slice(0, 10);
  input.dataset.minimumDate = /^\d{4}-\d{2}-\d{2}$/u.test(raw)
    ? raw
    : (parseDayFirstDate(raw) || "");
  validateDateInput(input);
}
