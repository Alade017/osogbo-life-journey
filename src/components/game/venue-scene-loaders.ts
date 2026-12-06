import { createPreloadableLoader } from "@/lib/preloadable-loader";
import type { VenueSceneKind } from "@/lib/venue-scene-resolver";

const loaders = {
  bukaCompound: createPreloadableLoader(() =>
    import("./BukaCompoundVenue").then((m) => ({ default: m.BukaCompoundVenue })),
  ),
  artCraftGallery: createPreloadableLoader(() =>
    import("./ArtCraftGalleryVenue").then((m) => ({ default: m.ArtCraftGalleryVenue })),
  ),
  uniosunCampus: createPreloadableLoader(() =>
    import("./UniosunCampusVenue").then((m) => ({ default: m.UniosunCampusVenue })),
  ),
  civicHq: createPreloadableLoader(() =>
    import("./OkeBaaleHqVenue").then((m) => ({ default: m.OkeBaaleHqVenue })),
  ),
  eleganceTechHub: createPreloadableLoader(() =>
    import("./EleganceTechHubVenue").then((m) => ({ default: m.EleganceTechHubVenue })),
  ),
  electronicsWorld: createPreloadableLoader(() =>
    import("./ElectronicsWorldVenue").then((m) => ({ default: m.ElectronicsWorldVenue })),
  ),
  ataojaStation: createPreloadableLoader(() =>
    import("./AtaojaStationVenue").then((m) => ({ default: m.AtaojaStationVenue })),
  ),
  salonTailor: createPreloadableLoader(() =>
    import("./SalonTailorVenue").then((m) => ({ default: m.SalonTailorVenue })),
  ),
  civic: createPreloadableLoader(() =>
    import("@/components/3d/CivicServiceScene").then((m) => ({ default: m.CivicServiceScene })),
  ),
  fireRescueHq: createPreloadableLoader(() =>
    import("./FireRescueHqVenue").then((m) => ({ default: m.FireRescueHqVenue })),
  ),
  osunHighCourt: createPreloadableLoader(() =>
    import("./OsunHighCourtVenue").then((m) => ({ default: m.OsunHighCourtVenue })),
  ),
  bank: createPreloadableLoader(() =>
    import("@/components/3d/BankInteriorScene").then((m) => ({ default: m.BankInteriorScene })),
  ),
  transport: createPreloadableLoader(() =>
    import("@/components/3d/TransitParkScene").then((m) => ({ default: m.TransitParkScene })),
  ),
  pulsePlayPark: createPreloadableLoader(() =>
    import("./PulsePlayParkVenue").then((m) => ({ default: m.PulsePlayParkVenue })),
  ),
  eastTransitTerminal: createPreloadableLoader(() =>
    import("./EastTransitTerminalVenue").then((m) => ({ default: m.EastTransitTerminalVenue })),
  ),
  healthcare: createPreloadableLoader(() =>
    import("@/components/3d/HealthcareScene").then((m) => ({ default: m.HealthcareScene })),
  ),
  workplace: createPreloadableLoader(() =>
    import("@/components/3d/WorkplaceScene").then((m) => ({ default: m.WorkplaceScene })),
  ),
  retail: createPreloadableLoader(() =>
    import("@/components/3d/RetailInteriorScene").then((m) => ({ default: m.RetailInteriorScene })),
  ),
  riversideFoodCourt: createPreloadableLoader(() =>
    import("./RiversideFoodCourtVenue").then((m) => ({ default: m.RiversideFoodCourtVenue })),
  ),
  food: createPreloadableLoader(() =>
    import("@/components/3d/BukaInteriorScene").then((m) => ({ default: m.BukaInteriorScene })),
  ),
  market: createPreloadableLoader(() =>
    import("@/components/3d/MarketTradingScene").then((m) => ({ default: m.MarketTradingHall })),
  ),
  communityEventCentre: createPreloadableLoader(() =>
    import("./CommunityEventCentreVenue").then((m) => ({ default: m.CommunityEventCentreVenue })),
  ),
  artsCentre: createPreloadableLoader(() =>
    import("./YouthArtsCentreVenue").then((m) => ({ default: m.YouthArtsCentreVenue })),
  ),
  ojaObaMarket: createPreloadableLoader(() =>
    import("./OjaObaMarketVenue").then((m) => ({ default: m.OjaObaMarketVenue })),
  ),
  hardwareDepot: createPreloadableLoader(() =>
    import("./HardwareDepotVenue").then((m) => ({ default: m.HardwareDepotVenue })),
  ),
  electronicsDepot: createPreloadableLoader(() =>
    import("./ElectronicsDepotVenue").then((m) => ({ default: m.ElectronicsDepotVenue })),
  ),
  drinksDepot: createPreloadableLoader(() =>
    import("./DrinksDepotVenue").then((m) => ({ default: m.DrinksDepotVenue })),
  ),
  fabricMill: createPreloadableLoader(() =>
    import("./FabricMillVenue").then((m) => ({ default: m.FabricMillVenue })),
  ),
  fishMarket: createPreloadableLoader(() =>
    import("./FishMarketVenue").then((m) => ({ default: m.FishMarketVenue })),
  ),
  stadium: createPreloadableLoader(() =>
    import("./StadiumVenue").then((m) => ({ default: m.StadiumVenue })),
  ),
  sportsGround: createPreloadableLoader(() =>
    import("./CommunitySportsGroundVenue").then((m) => ({ default: m.CommunitySportsGroundVenue })),
  ),
  nightclub: createPreloadableLoader(() =>
    import("./LanternClubVenue").then((m) => ({ default: m.LanternClubVenue })),
  ),
  fuelStation: createPreloadableLoader(() =>
    import("./FuelAndGoVenue").then((m) => ({ default: m.FuelAndGoVenue })),
  ),
  dealership: createPreloadableLoader(() =>
    import("./DealershipVenue").then((m) => ({ default: m.default })),
  ),
  hotel: createPreloadableLoader(() =>
    import("./LagoonHotelVenue").then((m) => ({ default: m.LagoonHotelVenue })),
  ),
  cinema: createPreloadableLoader(() =>
    import("./CinemaStarVenue").then((m) => ({ default: m.CinemaStarVenue })),
  ),
  postOffice: createPreloadableLoader(() =>
    import("./PostOfficeVenue").then((m) => ({ default: m.PostOfficeVenue })),
  ),
  library: createPreloadableLoader(() =>
    import("./OldTownLibraryVenue").then((m) => ({ default: m.OldTownLibraryVenue })),
  ),
  pharmacy: createPreloadableLoader(() =>
    import("./CommunityPharmacyVenue").then((m) => ({ default: m.CommunityPharmacyVenue })),
  ),
  veterinaryClinic: createPreloadableLoader(() =>
    import("./VeterinaryClinicVenue").then((m) => ({ default: m.VeterinaryClinicVenue })),
  ),
  specialistHospital: createPreloadableLoader(() =>
    import("./SpecialistHospitalVenue").then((m) => ({ default: m.SpecialistHospitalVenue })),
  ),
  beautySpa: createPreloadableLoader(() =>
    import("./BeautySpaVenue").then((m) => ({ default: m.BeautySpaVenue })),
  ),
  clinic: createPreloadableLoader(() =>
    import("./ClinicVenue").then((m) => ({ default: m.ClinicVenue })),
  ),
  mall: createPreloadableLoader(() =>
    import("./OsunMallVenue").then((m) => ({ default: m.OsunMallVenue })),
  ),
  worship: createPreloadableLoader(() =>
    import("./WorshipVenue").then((m) => ({ default: m.WorshipVenue })),
  ),
  campus: createPreloadableLoader(() =>
    import("./SchoolCampusVenue").then((m) => ({ default: m.SchoolCampusVenue })),
  ),
};

// Check coverage after inference so each lazy loader retains its component's props.
export const venueSceneLoaders = loaders satisfies Record<
  Exclude<VenueSceneKind, "environment" | "generic">,
  () => Promise<unknown>
>;
