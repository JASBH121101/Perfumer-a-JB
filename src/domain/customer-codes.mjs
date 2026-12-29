const CUSTOMER_CODE_PATTERN = /^JB-[0-9]{6}$/u;

export function generateCustomerCode({ cryptoProvider = globalThis.crypto } = {}) {
  if (!cryptoProvider || typeof cryptoProvider.getRandomValues !== "function") {
    throw new Error("No hay un generador criptográfico seguro disponible.");
  }
  const rejectionLimit = Math.floor(0x1_0000_0000 / 1_000_000) * 1_000_000;
  const values = new Uint32Array(1);
  let randomValue;
  do {
    cryptoProvider.getRandomValues(values);
    randomValue = values[0];
  } while (randomValue >= rejectionLimit);
  return "JB-" + String(randomValue % 1_000_000).padStart(6, "0");
}

export function isValidCustomerCode(value) {
  return CUSTOMER_CODE_PATTERN.test(String(value ?? "").trim().toUpperCase());
}
