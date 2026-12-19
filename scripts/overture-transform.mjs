// Overture Places only: no Google data, personal emails, social handles or invented contacts.
export const release = "2026-12-16.0";
export const bbox = "108.02,11.40,108.75,12.18";
export const zones = [
  { area: "Đà Lạt", lat: 11.94646, lon: 108.44193, radius: 25 },
  { area: "Đức Trọng", lat: 11.69722, lon: 108.31611, radius: 30 },
];
export const normalize = (s) => String(s ?? "").trim().toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/g, "d").replace(/\s+/g, " ");
const clean = (s, n = 250) => typeof s === "string" ? s.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, n) : "";
function distance(lat, lon, zone) {
  const r = Math.PI / 180;
  const dLat = (lat - zone.lat) * r, dLon = (lon - zone.lon) * r;
  const a = Math.sin(dLat/2)**2 + Math.cos(zone.lat*r)*Math.cos(lat*r)*Math.sin(dLon/2)**2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
}
export function classify(p, name) {
  const tax = p.taxonomy ?? {};
  const keys = [p.basic_category, tax.primary, ...(Array.isArray(tax.hierarchy) ? tax.hierarchy : [])].filter(Boolean);
  const has = (...list) => list.some(k => keys.includes(k));
  const text = normalize(name);
  // Name-based refinements are approximate; use on business/agricultural candidates only.
  const agri = has("agriculture","agricultural_service","farm","agricultural_cooperative","nursery_and_gardening_store") || keys.some(k => /farm|agricultur/.test(k));
  const retail = keys.some(k => /store|shopping|retail|wholesale/.test(k));
  const service = keys.some(k => /service|business/.test(k));
  if (has("agricultural_cooperative") || ((agri || service) && /\b(hop tac xa|htx)\b/.test(text))) return "Hợp tác xã";
  if ((agri || retail || service) && /\b(vat tu nong nghiep|phan bon|thuoc bao ve thuc vat|thuoc tru sau|hat giong|giong cay|phan thuoc)\b/.test(text)) return "Vật tư nông nghiệp";
  if ((agri || retail || service) && /\b(thu mua nong san|thu mua rau|thu mua ca phe|thu mua trai cay)\b/.test(text)) return "Thu mua nông sản";
  if (has("nursery_and_gardening_store")) return "Vật tư nông nghiệp";
  if (agri) return "Nông nghiệp";
  if (has("dental_clinic","cosmetic_dentistry","dentist","orthodontist") || keys.some(k => /dentist|dentistry|dental/.test(k))) return "Nha khoa";
  if (has("coffee_shop","cafe")) return "Cafe";
  if (has("bubble_tea_shop","tea_room","non_alcoholic_beverage_venue","juice_bar")) return "Trà sữa / Đồ uống";
  if (has("restaurant","casual_eatery","fast_food_restaurant","food_and_drink","bakery","ice_cream_shop","diner") || keys.some(k => /restaurant/.test(k))) return "F&B / Nhà hàng";
  if (has("fashion_and_apparel_store","clothing_store","shoe_store")) return "Cửa hàng thời trang";
  if (retail && /\b(dac san|nong san|rau sach|trai cay)\b/.test(text)) return "Đặc sản";
  if (retail || has("farmers_market","produce_store","grocery_store","convenience_store","food_and_beverage_store")) return "Tạp hóa / Bán lẻ";
  if (has("hotel","resort","hostel")) return "Khách sạn";
  if (has("lodging","private_lodging","holiday_rental_home","lodge")) return "Homestay";
  if (has("professional_service","personal_or_beauty_service","home_service","automotive_service","b2b_service","technical_service")) return "Dịch vụ";
  return null;
}
function phoneValue(list) {
  if (!Array.isArray(list)) return null;
  for (const x of list) {
    const s = clean(x, 32);
    if (/^\+?[\d][\d ().-]{6,30}$/.test(s) && s.replace(/\D/g,"").length >= 8 && s.replace(/\D/g,"").length <= 15) return s;
  }
  return null;
}
function websiteValue(list) {
  if (!Array.isArray(list)) return null;
  for (const value of list) {
    const s = clean(value, 300);
    try { const u = new URL(s); if (["http:","https:"].includes(u.protocol) && !u.username && !u.password && u.href.length <= 300) return u.href; } catch { /* invalid source field */ }
  }
  return null;
}
export function transform(features) {
  const seen = new Set(), out = [];
  for (const f of features) {
    const p = f?.properties ?? {}, id = clean(f?.id ?? p.id, 100);
    const [lon, lat] = f?.geometry?.type === "Point" && Array.isArray(f.geometry.coordinates) ? f.geometry.coordinates : [];
    if (!id || seen.has(id) || !Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    const businessName = clean(p.names?.primary, 200);
    if (businessName.length < 2 || (typeof p.confidence === "number" && p.confidence < 0.35) || /closed/i.test(String(p.operating_status ?? ""))) continue;
    const industry = classify(p, businessName);
    if (!industry) continue;
    const a = Array.isArray(p.addresses) ? p.addresses.find(x => x && (!x.country || x.country === "VN")) : null;
    if (Array.isArray(p.addresses) && p.addresses.length && !a) continue;
    const address = clean([a?.freeform,a?.locality,a?.region].filter(Boolean).filter((v,i,arr)=>arr.indexOf(v)===i).join(", "), 250);
    const text = normalize(address);
    const candidates = zones.map(z => ({...z,km:distance(lat,lon,z)})).filter(z => z.km <= z.radius).sort((a,b)=>a.km-b.km);
    const explicit = candidates.find(z => text.includes(normalize(z.area)));
    if (!candidates.length || (!explicit && /\b(lam ha|don duong|lac duong|di linh|bao loc)\b/.test(text))) continue;
    const zone = explicit ?? candidates[0];
    const phone = phoneValue(p.phones), websiteUrl = websiteValue(p.websites);
    const providers = [...new Set((Array.isArray(p.sources) ? p.sources : []).map(s=>clean(s?.dataset,60)).filter(Boolean))].sort().join(", ");
    // Reject records without known open-license provenance rather than inherit unknown terms.
    const licenses=(Array.isArray(p.sources)?p.sources:[]).map(s=>s?.license);
    if (!providers || !licenses.length || licenses.some(l=>l!=="CDLA-Permissive-2.0")) continue;
    seen.add(id);
    out.push({id,businessName,nameNormalized:normalize(businessName),area:zone.area,areaMatch:explicit?"address":"proximity",industry,address:address||null,
      phone,phoneSearch:phone?phone.replace(/\D/g,""):null,hasPhone:!!phone,websiteUrl,confidence:typeof p.confidence==="number"?p.confidence:null,sourceRelease:release,sourceProviders:providers});
  }
  return out;
}
