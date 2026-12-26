import { useEffect, useRef, useState } from "react";
import { useVenueMovement } from "./use-house-movement";
import {
  CLINIC_SPAWN,
  clinicPath,
  type ClinicPoint,
} from "@/game/clinic-navigation";
import { clinicRoomAt } from "@/game/community-clinic-layout";

export function useClinicWalkthrough(resetKey: string) {
  const movement = useVenueMovement(resetKey, [CLINIC_SPAWN[0], 0.06, CLINIC_SPAWN[1]]);
  const position: ClinicPoint = [movement.position[0], movement.position[2]];
  const [message, setMessage] = useState("Tap a room or clear floor area to walk.");
  const operation = useRef(0);

  useEffect(() => {
    operation.current++;
    return () => {
      operation.current++;
    };
  }, [resetKey]);

  const walkTo = (target: ClinicPoint) => {
    const ticket = ++operation.current;
    movement.cancel();
    const from = movement.positionRef.current;
    const path = clinicPath([from[0], from[2]], target);
    if (!path) {
      setMessage("That spot is blocked. Choose a clear room entrance or corridor.");
      return;
    }

    setMessage("Walking…");
    void movement.walk(path.map((point) => [point[0], 0.06, point[1]])).then((arrived) => {
      if (arrived && ticket === operation.current) {
        setMessage(
          (clinicRoomAt(target[0], target[1])?.name ?? "Clinic corridor") +
            " · Select the room actions or clinic visit controls when available.",
        );
      }
    });
  };

  return {
    ...movement,
    position,
    walkTo,
    message,
    room: clinicRoomAt(position[0], position[1])?.id,
  };
}
