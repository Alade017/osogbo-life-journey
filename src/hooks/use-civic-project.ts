import { useEffect, useState } from "react";
import { readCivicProject, type CivicProject } from "@/game/oke-baale-hq";

export function useCivicProject(
  characterId: string | undefined,
  destination: CivicProject["destination"],
) {
  const [project, setProject] = useState<CivicProject>();

  useEffect(() => {
    setProject(characterId ? readCivicProject(characterId) : undefined);
  }, [characterId, destination]);

  return project?.destination === destination ? project : undefined;
}
