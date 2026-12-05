import { validate } from "../../packages/scheduler-core/src/validate.ts";
export function encodeScenario(s, index) {
  const bytes = new TextEncoder().encode(JSON.stringify(validate(s)));
  return (
    "#s=" +
    btoa(String.fromCharCode(...bytes))
      .replaceAll("+", "-")
      .replaceAll("/", "_")
      .replaceAll("=", "") +
    "&e=" +
    index
  );
}
export function decodeScenario(hash) {
  if (hash.length > 16384) throw Error("Scenario link is too large.");
  const p = new URLSearchParams(hash.slice(1)),
    v = p.get("s");
  if (!v) return null;
  const bytes = Uint8Array.from(
    atob(v.replaceAll("-", "+").replaceAll("_", "/")),
    (c) => c.charCodeAt(0),
  );
  const index = Number(p.get("e") || 0);
  return {
    scenario: validate(JSON.parse(new TextDecoder().decode(bytes))),
    index: Number.isSafeInteger(index) && index > 0 ? index : 0,
  };
}
