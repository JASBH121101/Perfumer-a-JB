const CUSTOMER_CODE_PATTERN = /^JB-[0-9]{6}$/u;

export function generateCustomerCode({ cryptoProvider = globalThis.crypto } = {}) {
  if (!cryptoProvider || typeof cryptoProvider.getRandomValues !== "function") {
    throw new Error("No hay un generador criptográfico seguro disponible.");
  }
  const values = new Uint32Array(1);
  cryptoProvider.getRandomValues(values);
  return "JB-" + String(values[0] % 1_000_000).padStart(6, "0");
}

export function isValidCustomerCode(value) {
  return CUSTOMER_CODE_PATTERN.test(String(value ?? "").trim().toUpperCase());
}
