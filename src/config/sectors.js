// One place that defines every listing type. Add a new type here and in the database category check.
export const DB_CATS = {
  "Independent Houses": "independent_house", Plots: "plot", Apartments: "apartment", Commercial: "commercial",
  Villas: "villa", "Under Construction": "under_construction", "Completed Apartments": "completed_apartment",
};
export const SECTORS = {
  property: { label: "Properties", request: "ENQUIRE", post: "Post your property/service" },
  interior: { label: "Interior Decorations", category: "interior_decoration", request: "REQUEST QUOTE", post: "Add your interior service", icon: "✦", subtitle: "Designers and decorators" },
  movers: { label: "Packers & Movers", category: "packers_movers", request: "REQUEST QUOTE", post: "Add your packers & movers service", icon: "▣", subtitle: "Home and office shifting" },
  legal: { label: "Legal Advice", category: "legal_advice", request: "REQUEST ADVICE", post: "Add your legal advice service", icon: "⚖", subtitle: "Property and document advice" },
};
export const SERVICE_CATEGORIES = ["interior_decoration", "packers_movers", "legal_advice"];
export const sectorOf = (category) => Object.keys(SECTORS).find((k) => SECTORS[k].category === category) || "property";
export const searchCategories = (sector, name) => sector !== "property" ? [SECTORS[sector].category]
  : name === "All" ? Object.values(DB_CATS)
  : name === "Apartments" ? ["apartment", "under_construction", "completed_apartment"] : [DB_CATS[name]];

// What the person posting wants to do. Services have no buy/rent split, only provide or need.
export const POST_OPTIONS = {
  property: { "Sell": ["for_sale", "offer"], "Rent out": ["for_rent", "offer"], "Want to buy": ["for_sale", "need"], "Want to rent": ["for_rent", "need"] },
  service: { "I provide this service": ["for_sale", "offer"], "I need this service": ["for_sale", "need"] },
};
export const postOptions = (sector) => POST_OPTIONS[sector === "property" ? "property" : "service"];
export const resolvePost = (sector, mode) => {
  const options = postOptions(sector);
  const chosen = options[mode] ? mode : Object.keys(options)[0];
  return { mode: chosen, listing_status: options[chosen][0], offer_type: options[chosen][1] };
};
