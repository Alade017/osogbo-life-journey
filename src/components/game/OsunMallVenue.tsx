import { useEffect } from "react";
import { OsunMallComplex } from "./OsunMallComplex";
import { reportMallZone } from "@/lib/osun-mall-presence";

export function OsunMallVenue({
  locationId,
  locationName,
}: {
  locationId: string;
  locationName: string;
}) {
  useEffect(() => {
    reportMallZone("mall").catch(() => undefined);
  }, [locationId]);

  return <OsunMallComplex name={locationName} locationId={locationId} />;
}
