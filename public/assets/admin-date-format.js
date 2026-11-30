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

function validateDateInput(input) {
  const raw = String(input.value ?? "").trim();
  if (!raw) {
    input.setCustomValidity("");
    return true;
  }
  const iso = parseDayFirstDate(raw);
  if (!iso) {
    input.setCustomValidity("Ingresá una fecha válida en formato DD/MM/AAAA.");
    return false;
  }
  const minimum = String(input.dataset.minimumDate ?? "").slice(0, 10);
  if (minimum && iso < minimum) {
    input.setCustomValidity("La fecha no puede ser anterior a " + formatDayFirstDate(minimum) + ".");
    return false;
  }
  input.setCustomValidity("");
  return true;
}

export function bindDayFirstDateInput(input) {
  if (!input || input.dataset.dateFormatReady === "true") return input;
  input.dataset.dateFormatReady = "true";
  input.inputMode = "numeric";
  input.autocomplete = "off";
  input.addEventListener("input", () => {
    input.value = maskDayFirstDate(input.value);
    validateDateInput(input);
  });
  input.addEventListener("blur", () => validateDateInput(input));
  input.addEventListener("change", () => validateDateInput(input));
  validateDateInput(input);
  return input;
}

export function setDayFirstDateInputValue(input, value) {
  if (!input) return;
  input.value = formatDayFirstDate(value);
  validateDateInput(input);
}

export function readDayFirstDateInputValue(input) {
  if (!input) return "";
  validateDateInput(input);
  return parseDayFirstDate(input.value) || "";
}

export function setDayFirstDateMinimum(input, value) {
  if (!input) return;
  const raw = String(value ?? "").slice(0, 10);
  input.dataset.minimumDate = /^\d{4}-\d{2}-\d{2}$/.test(raw)
    ? raw
    : (parseDayFirstDate(raw) || "");
  validateDateInput(input);
}
