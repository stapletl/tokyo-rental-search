import { TEMPLATES } from "../../src/domain/plans/templates.ts";

/** Spreads the templates evenly across homes with the same layout: home id to template name, such as "1LDK#2". */
export function assignTemplates(listings) {
  const turns = {};
  const names = new Map();
  for (const home of listings) {
    const unitBath = !home.features.includes("separate bath and toilet");
    const kind = home.home_type === "house" ? (home.floors_inside === 3 ? "-3" : "-h") : home.floors_inside > 1 ? "-2" : "";
    const list = TEMPLATES[home.layout + kind] ? home.layout + kind : home.layout;
    const all = TEMPLATES[list].map((template, i) => ({ template, name: `${list}#${i}` }));
    const fitting = all.filter(({ template }) => !!template.ub === unitBath);
    const pool = fitting.length ? fitting : all;
    const key = home.layout + kind + (pool.some(({ template }) => template.ub) ? "u" : "");
    turns[key] = (turns[key] ?? -1) + 1;
    names.set(home.id, pool[turns[key] % pool.length].name);
  }
  return names;
}
