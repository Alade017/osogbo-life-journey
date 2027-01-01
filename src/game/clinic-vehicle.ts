/** The clinic's rescue ambulance model and the parts of it that light up during an accident. */
export const CLINIC_AMBULANCE = {
  url: "/models/clinic-vehicles/ambulance.glb",
  /** Mesh names in the model: the red and blue roof strobes, the headlights, and the brake lights. */
  roofRed: "lightbar_and_strobe_red",
  roofBlue: "lightbar_and_strobe_blue",
  headlights: "headlights_takedown_scene",
  brakeLights: "taillights_and_3rd_brake",
} as const;
