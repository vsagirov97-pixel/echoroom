/**
 * Equipment the studio owner listed (December 2026). Seeded only into an empty equipment list,
 * so later edits in the admin panel are never overwritten. Add nothing here that the owner did not name.
 */
export const seedEquipment = [
  { title: { ru: "Студийные мониторы", lv: "Studijas monitori", en: "Studio monitors" }, items: ["Genelec 8040B"] },
  { title: { ru: "Микрофоны", lv: "Mikrofoni", en: "Microphones" }, items: ["Telefunken TF11 FET"] },
];

/**
 * Photos the owner supplied for their own equipment, bundled with the site. Shown until a photo
 * is uploaded for that item in the admin (an uploaded photo always wins).
 */
export const bundledEquipmentPhotos: Record<string, string> = {
  "Genelec 8040B": "/equipment/genelec-8040b.jpg",
  "Telefunken TF11 FET": "/equipment/telefunken-tf11-fet.jpg",
};
