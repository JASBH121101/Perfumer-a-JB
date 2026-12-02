export const DEFAULT_CURRENCY_SETTINGS = Object.freeze({baseCurrency:"NIO",usdToNioRate:null});
const SUPPORTED_BASE_CURRENCIES = new Set(["USD","NIO"]);
export function normalizeCurrencySettings(input={}, {enabledCurrencies=[]}={}) {
  if(!input||typeof input!=="object"||Array.isArray(input))throw new TypeError("La configuración de monedas debe ser un objeto");
  if(!Array.isArray(enabledCurrencies))throw new TypeError("Las monedas habilitadas deben ser una lista");
  const baseCurrency=String(input.baseCurrency??DEFAULT_CURRENCY_SETTINGS.baseCurrency).trim().toUpperCase();
  if(!SUPPORTED_BASE_CURRENCIES.has(baseCurrency))throw new TypeError("La moneda base debe ser USD o NIO");
  const enabledCodes=enabledCurrencies.map(item=>String(typeof item==="string"?item:item?.code??"").trim().toUpperCase()).filter(Boolean);
  if(enabledCodes.length&&!enabledCodes.includes(baseCurrency))throw new TypeError("La moneda base debe estar habilitada");
  const rawRate=input.usdToNioRate; let usdToNioRate=null;
  if(rawRate!==undefined&&rawRate!==null&&rawRate!==""){
    const text=String(rawRate).trim();
    if(!/^\d{1,6}(?:\.\d{1,6})?$/u.test(text))throw new TypeError("La tasa debe ser un número positivo con máximo 6 decimales");
    const rate=Number(text);
    if(!Number.isFinite(rate)||rate<=0||rate>100000)throw new TypeError("La tasa debe ser mayor que cero y no superar 100000");
    usdToNioRate=rate;
  }
  return {baseCurrency,usdToNioRate};
}
